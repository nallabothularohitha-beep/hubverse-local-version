/**
 * lib/payments.js
 * Payment Cloud Functions: Razorpay order creation, verification, webhook recovery.
 *
 * 🔧 FIX #7: Seat locks migrated from an array on the event document to a
 * subcollection `seat_locks/{lockId}`. This eliminates write contention —
 * concurrent payments no longer fight to modify the same array field.
 * Each lock is its own document; capacity checks read the event doc but
 * only write to the new lock doc, dramatically reducing transaction retries.
 */

const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { db, cleanPrice, FieldValue, getRazorpaySecret } = require("./helpers");
const { createSystemCapturedRefundRequest } = require("./refund_approval");

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
});

// ─── Razorpay Client (Lazy Singleton) ──────────────────────────────

let razorpayInstance = null;
const getRazorpay = async () => {
  if (razorpayInstance) return razorpayInstance;
  
  // 🛡️ PRODUCTION SYNC: Hard-forced New Key ID
  const keyId = (process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN").trim();
  let keySecret = await getRazorpaySecret();
  
  if (!keyId || !keySecret) {
    throw new Error(`Missing Razorpay credentials! ID: ${!!keyId}, Secret: ${!!keySecret}`);
  }

  razorpayInstance = new Razorpay({ 
    key_id: keyId, 
    key_secret: keySecret 
  });
  return razorpayInstance;
};

// ─── Helpers: Seat Lock Subcollection ──────────────────────────────

/**
 * Resolves the event reference from either 'events' or 'fests' collection.
 */
const resolveEventRef = async (eventId) => {
  const eventDoc = await db.collection('events').doc(eventId).get();
  if (eventDoc.exists) return { ref: eventDoc.ref, data: eventDoc.data(), path: `events/${eventId}` };
  const festDoc = await db.collection('fests').doc(eventId).get();
  if (festDoc.exists) return { ref: festDoc.ref, data: festDoc.data(), path: `fests/${eventId}` };
  return null;
};

/**
 * Returns the seat_locks subcollection reference for a given event.
 * Works with both events/{id} and fests/{id}.
 */
const getSeatLocksCol = (eventRef) => eventRef.collection('seat_locks');

/**
 * Counts currently valid (non-expired) seat locks for an event.
 */
const countValidLocks = async (eventRef) => {
  const now = Date.now();
  const locksSnap = await getSeatLocksCol(eventRef)
    .where('expiresAt', '>', now)
    .get();
  return locksSnap.docs.reduce((sum, d) => sum + (d.data().count || 1), 0);
};

/**
 * Cleans up expired seat locks for an event (fire-and-forget).
 */
const purgeExpiredLocks = async (eventRef) => {
  const now = Date.now();
  const expired = await getSeatLocksCol(eventRef)
    .where('expiresAt', '<=', now)
    .get();
  const batch = db.batch();
  expired.docs.forEach(d => batch.delete(d.ref));
  if (!expired.empty) await batch.commit();
};

/**
 * Removes all seat locks for a specific user on an event.
 */
const releaseLocksByUid = async (eventRef, uid) => {
  const locks = await getSeatLocksCol(eventRef)
    .where('uid', '==', uid)
    .get();
  const batch = db.batch();
  locks.docs.forEach(d => batch.delete(d.ref));
  if (!locks.empty) await batch.commit();
};

// ─── Create Razorpay Order ─────────────────────────────────────────

exports.createRazorpayOrder = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in.");
  
  try {
    const { currency, receipt, uid, eventId, formData = {}, selectedMembershipId = null } = request.data;
    const clientUid = request.auth.uid;
    const idempotencyKey = `${clientUid}_${eventId}`;
    
    // 🛡️ SECURITY: Rate Limiter (Max 3 attempts per 10 minutes)
    const rateLimitRef = db.collection('rate_limits').doc(clientUid);
    const rateLimitDoc = await rateLimitRef.get();
    const now = Date.now();
    const recentAttempts = (rateLimitDoc.data()?.paymentAttempts || []).filter(t => now - t < 10 * 60 * 1000);
    
    if (recentAttempts.length >= 3) {
      throw new HttpsError("resource-exhausted", "Too many payment attempts. Please wait 10 minutes.");
    }
    await rateLimitRef.set({ paymentAttempts: [...recentAttempts, now] }, { merge: true });

    // 🛡️ Server-Side Price Calculation
    if (!eventId) throw new HttpsError("invalid-argument", "eventId is required.");
    
    const resolved = await resolveEventRef(eventId);
    if (!resolved) throw new HttpsError("not-found", "Event not found.");
    const { ref: eventRef, data: eventData } = resolved;

    // Calculate dynamic total
    let total = 0;
    const isPaidEvent = Boolean(
      eventData.isPaidEvent === true ||
      eventData.is_paid === true ||
      cleanPrice(eventData.eventFee) > 0 ||
      cleanPrice(eventData.price) > 0 ||
      (Array.isArray(eventData.membershipPricing) && eventData.membershipPricing.some(m => cleanPrice(m.price) > 0))
    );

    if (isPaidEvent) {
      if (selectedMembershipId && eventData.membershipPricing) {
        const membership = eventData.membershipPricing.find(m => m.id === selectedMembershipId);
        if (membership) total = cleanPrice(membership.price);
      } else if (eventData.enableStandardTicket !== false) {
        total = cleanPrice(eventData.eventFee !== undefined ? eventData.eventFee : eventData.price);
      }

      (eventData.customQuestions || []).forEach(q => {
        const answer = formData[`custom_${q.id}`];
        if (!answer || !q.optionsWithPricing) return;

        if (q.type === 'multi-select' && Array.isArray(answer)) {
          answer.forEach(selectedLabel => {
            const opt = q.optionsWithPricing.find(p => p.label?.trim().toLowerCase() === selectedLabel?.trim().toLowerCase());
            if (opt?.price) total += cleanPrice(opt.price);
          });
        } else {
          const selectedOption = q.optionsWithPricing.find(opt => opt.label?.trim().toLowerCase() === answer?.trim().toLowerCase());
          if (selectedOption?.price) {
            total += cleanPrice(selectedOption.price);
          }
        }
      });
    } else {
      total = 0;
    }

    // 🛡️ Pre-Payment Capacity Validation
    const curCount = eventData.registrationsCount || 0;
    const capacity = eventData.capacity || 999999;
    const requestedSeats = (request.data.teamMembers?.length || 0) + 1;

    // Count valid locks from subcollection (NOT from the event doc array)
    const lockedSeatsCount = await countValidLocks(eventRef);

    if (curCount + lockedSeatsCount + requestedSeats > capacity) {
      throw new HttpsError("resource-exhausted", "Event has reached full capacity or all remaining seats are currently locked by other users paying.");
    }

    // 💰 APPLY GLOBAL PLATFORM GST
    let platformGst = 2.7; // default fallback
    const configSnap = await db.collection("metadata").doc("global_config").get();
    if (configSnap.exists && configSnap.data().platform_gst !== undefined) {
      platformGst = configSnap.data().platform_gst;
      if (platformGst === 3.5 || platformGst === 18) {
        platformGst = 2.7;
        db.collection("metadata").doc("global_config").set({ platform_gst: 2.7 }, { merge: true }).catch(() => {});
      }
    }
    
    const gstAmount = total * (platformGst / 100);
    const finalPayable = total + gstAmount;

    const orderAmount = Math.round(finalPayable * 100); // Amount in paise

    // 🛡️ IDEMPOTENCY: Re-enabled for production stability
    const pendingOrderRef = db.collection('pending_orders').doc(idempotencyKey);
    const existingOrder = await pendingOrderRef.get();
    if (existingOrder.exists) {
      const oData = existingOrder.data();
      // Reuse only if amount matches and order is fresh (< 2 hours)
      if (oData.amount === orderAmount && (now - (oData.createdAt?.toMillis?.() || 0) < 2 * 60 * 60 * 1000)) {
        console.log("♻️ Reusing existing valid order:", oData.order_id);
        return { order_id: oData.order_id, amount: oData.amount };
      }
    }

    if (orderAmount < 100) {
      throw new HttpsError("invalid-argument", "Calculated amount is less than ₹1 or ticket is free.");
    }

    // 🔧 FIX #7: Lock seats by writing to a SUBCOLLECTION instead of updating
    // an array on the event doc. This eliminates write contention because each
    // concurrent payment writes to its own independent document.
    await db.runTransaction(async (t) => {
      const snap = await t.get(eventRef);
      if (!snap.exists) throw new HttpsError("not-found", "Event vanished.");
      const currentData = snap.data();

      // Re-count locks inside transaction for consistency
      const locksSnap = await t.get(
        getSeatLocksCol(eventRef).where('expiresAt', '>', Date.now())
      );
      const currentLockedCount = locksSnap.docs.reduce((sum, d) => sum + (d.data().count || 1), 0);

      if ((currentData.registrationsCount || 0) + currentLockedCount + requestedSeats > (currentData.capacity || 999999)) {
        throw new HttpsError("resource-exhausted", "Capacity filled while processing.");
      }

      // Write lock to its own document (no contention with other payments)
      const lockRef = getSeatLocksCol(eventRef).doc(`${clientUid}_${Date.now()}`);
      t.set(lockRef, {
        uid: uid || clientUid,
        count: requestedSeats,
        expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
        createdAt: FieldValue.serverTimestamp()
      });
    });

    // Purge expired locks in the background (non-blocking cleanup)
    purgeExpiredLocks(eventRef).catch(() => {});

    const rzp = await getRazorpay();
    const order = await rzp.orders.create({
      amount: orderAmount,
      currency: currency || "INR",
      receipt: receipt || `rcpt_${Date.now()}`,
      payment_capture: 1, 
      notes: {
        uid: clientUid,
        eventId: eventId,
        platform: "Hubverse Web"
      }
    });

    // Save pending order for idempotency and fallback retrieval
    const orderPayload = {
      orderId: order.id,
      order_id: order.id,
      amount: orderAmount,
      currency: currency || "INR",
      uid: clientUid,
      eventId: eventId,
      status: 'created',
      createdAt: FieldValue.serverTimestamp()
    };
    await Promise.all([
      db.collection('orders').doc(order.id).set(orderPayload),
      db.collection('pending_orders').doc(idempotencyKey).set(orderPayload)
    ]);

    return {
      orderId: order.id,
      order_id: order.id,
      amount: orderAmount,
      currency: currency || "INR",
      keyId: process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN"
    };
  } catch (err) {
    console.error("Razorpay Order Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to create payment order.");
  }
});

// ─── Verify Razorpay Payment ───────────────────────────────────────

exports.verifyRazorpayPayment = onCall({ cors: true }, async (request) => {
  const { order_id, payment_id, signature } = request.data || {};
  if (!order_id || !payment_id || !signature) {
    throw new HttpsError("invalid-argument", "Missing payment verification parameters.");
  }
  const secret = await getRazorpaySecret();
  if (!secret) {
    throw new HttpsError("failed-precondition", "Server payment credentials not configured.");
  }
  const cleanOrderId = String(order_id).trim();
  const cleanPaymentId = String(payment_id).trim();
  const cleanSignature = String(signature).trim();

  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(cleanOrderId + "|" + cleanPaymentId);
  const expectedSignature = hmac.digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const sigBuf = Buffer.from(cleanSignature, "utf8");
  const isMatch = expectedBuf.length === sigBuf.length && crypto.timingSafeEqual(expectedBuf, sigBuf);

  if (!isMatch) {
    throw new HttpsError("permission-denied", "Verification failed.");
  }
  return { success: true };
});

// ─── Payment Recovery Core Logic ─────────────────────────────────────

const handleCapacityFullRefund = async (payment, uid, eventId) => {
  try {
    await createSystemCapturedRefundRequest({
      paymentId: payment.id,
      orderId: payment.order_id,
      eventId: eventId || payment.notes?.eventId || null,
      uid: uid || payment.notes?.uid || null,
      userEmail: payment.notes?.email || "",
      userName: payment.notes?.name || "",
      amount: payment.amount ? payment.amount / 100 : 0,
      reason: "Capacity Full"
    });
  } catch (refErr) {
    console.error("Refund Request Creation Failed:", refErr);
  }
};

const autoRecoverRegistration = async (payment, source = 'webhook') => {
  let { uid, eventId } = payment.notes || {};

  // 🛡️ FALLBACK: If notes are missing on payment entity, lookup from Firestore order or Razorpay API
  if ((!uid || !eventId) && payment.order_id) {
    try {
      const orderDoc = await db.collection('orders').doc(payment.order_id).get();
      if (orderDoc.exists) {
        const oData = orderDoc.data();
        uid = uid || oData.uid;
        eventId = eventId || oData.eventId;
      }
    } catch (e) {
      console.warn("Could not fetch order from Firestore:", e.message);
    }

    if (!uid || !eventId) {
      try {
        const rzp = await getRazorpay();
        const rzpOrder = await rzp.orders.fetch(payment.order_id);
        if (rzpOrder && rzpOrder.notes) {
          uid = uid || rzpOrder.notes.uid;
          eventId = eventId || rzpOrder.notes.eventId;
        }
      } catch (e) {
        console.warn("Could not fetch Razorpay order notes:", e.message);
      }
    }
  }

  if (!uid || !eventId) {
    console.warn(`[${source}] Payment ${payment.id} has no uid/eventId notes. Skipping.`);
    throw new Error("No metadata");
  }

  const regId = `${uid}_${eventId}`;
  const regRef = db.collection('registrations').doc(regId);
  const regSnap = await regRef.get();

  if (regSnap.exists && regSnap.data()?.paid && regSnap.data()?.status !== 'payment_pending') {
    console.log(`[${source}] Registration ${regId} already active. Ignoring.`);
    return;
  }

  console.log(`⚡ [${source}] Processing payment ${payment.id} for user ${uid}, event ${eventId}`);

  try {
    await db.runTransaction(async (t) => {
      const resolved = await resolveEventRef(eventId);
      if (!resolved) throw new Error("Event not found");
      const eRef = resolved.ref;

      const eDoc = await t.get(eRef);
      if (!eDoc.exists) throw new Error("Event not found");
      const eData = eDoc.data();

      // Read registration inside transaction to avoid race condition
      const rDoc = await t.get(regRef);
      if (rDoc.exists && rDoc.data()?.paid && rDoc.data()?.status !== 'payment_pending') {
        throw new Error("ALREADY_REGISTERED");
      }

      const currentCount = eData.registrationsCount || 0;
      const capacity = eData.capacity || 999999;
      
      // Calculate seats requested (default to 1)
      const requestedSeats = (rDoc.exists && rDoc.data()?.isTeam && Array.isArray(rDoc.data()?.teamMembers)) 
        ? (rDoc.data().teamMembers.length + 1) 
        : 1;

      if (currentCount + requestedSeats > capacity) {
        throw new Error("CAPACITY_FULL");
      }

      const newCount = currentCount + requestedSeats;
      const paidAmount = Number(payment.amount || 0) / 100;
      
      const payload = {
        paid: true,
        status: 'approved',
        approvalStatus: 'approved',
        paymentId: payment.id,
        orderId: payment.order_id,
        paymentStatus: 'Success',
        amount: paidAmount,
        finalPrice: paidAmount,
        recoveredVia: source,
        updatedAt: FieldValue.serverTimestamp()
      };

      if (!rDoc.exists) {
        payload.createdAt = FieldValue.serverTimestamp();
        payload.uid = uid;
        payload.eventId = eventId;
      }

      t.set(regRef, payload, { merge: true });

      const micro = {
        eventId: eventId,
        event_title: eData.title || eData.name || "Hubverse Event",
        event_date: eData.date || eData.start_time || "",
        event_poster: eData.banner_url || eData.posterUrl || eData.poster || "",
        name: rDoc.exists ? (rDoc.data().name || "") : "Attendee",
        email: rDoc.exists ? (rDoc.data().email || "") : "",
        phone: rDoc.exists ? (rDoc.data().phone || "") : "",
        roll_no: rDoc.exists ? (rDoc.data().roll_no || "") : "",
        branch: rDoc.exists ? (rDoc.data().branch || "") : "",
        year: rDoc.exists ? (rDoc.data().year || "") : "",
        institute: rDoc.exists ? (rDoc.data().institute || "") : "",
        paid: true,
        status: 'approved',
        approvalStatus: 'approved',
        paymentStatus: 'Success',
        teamName: null,
        teamRole: null,
        foodChoice: null,
        vehicleEntry: null,
        timestamp: new Date().toISOString()
      };
      
      const userRegRef = db.collection('users').doc(uid).collection('registrations').doc(regRef.id);
      t.set(userRegRef, { ...micro, regId: regRef.id }, { merge: true });

      t.update(eRef, { registrationsCount: newCount });
    });

    const resolved = await resolveEventRef(eventId);
    if (resolved) {
      releaseLocksByUid(resolved.ref, uid).catch(() => {});
      purgeExpiredLocks(resolved.ref).catch(() => {});
    }
  } catch (err) {
    console.error(`❌ Recovery Failed [${source}]:`, err);
    if (err.message === "CAPACITY_FULL") {
      await handleCapacityFullRefund(payment, uid, eventId);
    }
    throw err; // Re-throw to signal failure to caller if needed
  }
};

// ─── Razorpay Webhook (Primary Recovery Engine) ────────────────────

exports.razorpayWebhook = onRequest(async (req, res) => {
  const secret = process.env.HUB_RZP_WEBHOOK_SECRET || "hubverse_webhook_2026";
  const signature = req.headers["x-razorpay-signature"];

  if (!signature) {
    console.warn("🛡️ Missing Razorpay Webhook Signature");
    return res.status(400).send("Invalid signature");
  }

  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(JSON.stringify(req.body));
  const digest = hmac.digest("hex");
  
  if (digest.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature))) {
    console.warn("🛡️ Invalid Razorpay Webhook Signature");
    return res.status(400).send("Invalid signature");
  }

  const event = req.body.event;
  console.log(`📡 Razorpay Webhook received: ${event}`);

  if (event === "payment.captured") {
    const payment = req.body.payload.payment.entity;
    try {
      await autoRecoverRegistration(payment, 'webhook');
    } catch(err) {
      // Return 500 so Razorpay retries if it's a transient failure (excluding expected ones)
      if (err.message !== "CAPACITY_FULL" && err.message !== "ALREADY_REGISTERED" && err.message !== "No metadata") {
        return res.status(500).send("Internal Server Error");
      }
    }
  }

  res.status(200).send({ status: "ok" });
});

// ─── Scheduled Payment Synchronization (Fallback Engine) ─────────────

exports.syncMissedPayments = onSchedule("every 10 minutes", async (event) => {
  console.log("Starting scheduled payment reconciliation...");
  const rzp = await getRazorpay();
  
  // Look back 4 hours to catch any missed webhooks or delayed sessions
  const lookbackSeconds = 4 * 60 * 60; 
  const nowUnix = Math.floor(Date.now() / 1000);
  const fromUnix = nowUnix - lookbackSeconds;

  try {
    const response = await rzp.payments.all({
      from: fromUnix,
      to: nowUnix
    });

    const payments = response.items || [];
    let recoveredCount = 0;

    for (const payment of payments) {
      if (payment.status === 'captured') {
        const { uid, eventId } = payment.notes || {};
        if (uid && eventId) {
          const regId = `${uid}_${eventId}`;
          const regSnap = await db.collection("registrations").doc(regId).get();
          
          if (!regSnap.exists || !regSnap.data()?.paid || regSnap.data()?.status === 'payment_pending') {
            console.log(`[Reconciliation] Recovering missed/pending payment: ${payment.id}`);
            try {
              await autoRecoverRegistration(payment, 'scheduled_sync');
              recoveredCount++;
            } catch (err) {
              console.error(`Failed to reconcile ${payment.id}:`, err);
            }
          }
        }
      }
    }
    console.log(`Reconciliation complete. Recovered ${recoveredCount} missed payments.`);
  } catch (err) {
    console.error("Scheduled sync failed:", err);
  }
});

// ─── Manual Verification (User-Initiated Fallback) ───────────────────

exports.verifyPayment = onCall({ cors: true }, async (request) => {
  const { payment_id, order_id } = request.data;
  
  if (!payment_id && !order_id) {
    throw new HttpsError("invalid-argument", "payment_id or order_id is required");
  }

  try {
    const rzp = await getRazorpay();
    let payment = null;

    if (payment_id) {
      payment = await rzp.payments.fetch(payment_id);
    } else if (order_id) {
      const payments = await rzp.orders.fetchPayments(order_id);
      payment = payments.items.find(p => p.status === 'captured') || payments.items[0];
      if (!payment) return { success: false, status: 'no_payments_found' };
    }

    if (payment && payment.status === 'captured') {
      try {
        await autoRecoverRegistration(payment, 'manual_verification');
        return { success: true, status: 'paid', amount: payment.amount };
      } catch (err) {
        if (err.message === "ALREADY_REGISTERED") return { success: true, status: 'paid', amount: payment.amount };
        throw err;
      }
    } else {
      return { success: false, status: payment ? payment.status : 'not_found' };
    }
  } catch (err) {
    console.error("Verification error:", err);
    throw new HttpsError("internal", "Failed to verify payment with Razorpay");
  }
});
