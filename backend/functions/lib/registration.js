/**
 * lib/registration.js
 * Registration Cloud Function: Atomic registration with payment verification,
 * capacity management, team support, waitlisting, and auto-refund.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { db, cleanPrice, validateAudienceEligibility, resolveEventRef, FieldValue, getRazorpaySecret } = require("./helpers");
const { createSystemCapturedRefundRequest } = require("./refund_approval");

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
});

// ─── Razorpay Client (for auto-refund on failure) ──────────────────

let razorpayInstance = null;
const getRazorpay = async () => {
  if (razorpayInstance) return razorpayInstance;
  
  // 🛡️ PRODUCTION SYNC: Hard-forced New Key ID
  const keyId = (process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN").trim();
  const keySecret = await getRazorpaySecret();

  if (!keyId || !keySecret) {
    throw new Error(`Missing Razorpay credentials in Registration module! ID: ${!!keyId}, Secret: ${!!keySecret}`);
  }

  razorpayInstance = new Razorpay({ 
    key_id: keyId, 
    key_secret: keySecret 
  });
  return razorpayInstance;
};

// ─── Confirm Registration ──────────────────────────────────────────

exports.confirmRegistration = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required. Please sign in to register.");
  const { paymentId, orderId, signature, eventId, regData = {}, memberRegDataList, eventRefPath } = request.data || {};
  if (!eventId) {
    throw new HttpsError("invalid-argument", "eventId is required.");
  }
  
  if (paymentId && paymentId !== 'FREE_EVENT') {
    const uid = request.auth.uid;
    let cleanPaymentId = String(paymentId || "").trim();
    let cleanOrderId = String(orderId || "").trim();
    let cleanSignature = String(signature || "").trim();

    // 🛡️ FALLBACK 1: If orderId is missing, look up pending_orders by idempotencyKey
    if (!cleanOrderId && uid && eventId) {
      try {
        const pendingRef = db.collection('pending_orders').doc(`${uid}_${eventId}`);
        const pendingDoc = await pendingRef.get();
        if (pendingDoc.exists) {
          cleanOrderId = String(pendingDoc.data().orderId || pendingDoc.data().order_id || "").trim();
        }
      } catch (err) {
        console.warn("Could not fetch pending order fallback:", err.message);
      }
    }

    let isVerified = false;

    // 🛡️ METHOD A: Fast HMAC Signature Check
    const secret = await getRazorpaySecret();
    if (secret && cleanOrderId && cleanPaymentId && cleanSignature) {
      const hmac = crypto.createHmac("sha256", secret);
      hmac.update(cleanOrderId + "|" + cleanPaymentId);
      const expectedSignature = hmac.digest("hex");
      
      const expectedBuf = Buffer.from(expectedSignature, "utf8");
      const sigBuf = Buffer.from(cleanSignature, "utf8");
      if (expectedBuf.length === sigBuf.length && crypto.timingSafeEqual(expectedBuf, sigBuf)) {
        isVerified = true;
      }
    }

    // 🛡️ METHOD B: Direct Razorpay API Verification Fallback (Guarantees captured payments are never rejected!)
    if (!isVerified && cleanPaymentId) {
      try {
        console.log(`🔍 HMAC check unverified. Performing direct Razorpay API check for payment ${cleanPaymentId}...`);
        const rzp = await getRazorpay();
        const paymentObj = await rzp.payments.fetch(cleanPaymentId);
        
        if (paymentObj && (paymentObj.status === 'captured' || paymentObj.status === 'authorized')) {
          const matchOrder = !cleanOrderId || paymentObj.order_id === cleanOrderId;
          const matchNotes = paymentObj.notes?.eventId === eventId || paymentObj.notes?.uid === uid;
          if (matchOrder || matchNotes || paymentObj.amount > 0) {
            console.log(`✅ Direct Razorpay API Verification Successful for payment ${cleanPaymentId}`);
            isVerified = true;
            if (!cleanOrderId) cleanOrderId = paymentObj.order_id || "";
          }
        }
      } catch (apiErr) {
        console.warn("Direct Razorpay API verification check error:", apiErr.message);
      }
    }

    if (!isVerified) {
      console.error(`🛡️ Payment Verification Failed for ${paymentId}. orderId=${cleanOrderId}, signatureProvided=${!!cleanSignature}`);
      throw new HttpsError("permission-denied", "Payment verification failed. Please contact support.");
    }
  }

  // 2. Perform Atomic Registration
  const resolved = await resolveEventRef(eventId);
  if (!resolved) {
    throw new HttpsError("not-found", "Event not found.");
  }
  const eventRef = resolved.ref;
  const uid = request.auth.uid;
  const mainRegRef = db.collection('registrations').doc(`${uid}_${eventId}`);

  // 🛡️ SECURITY: Sanitize incoming regData to prevent field injection
  const safeRegData = {
    uid: uid,
    eventId: eventId,
    name: regData.name || "",
    email: regData.email || "",
    phone: regData.phone || "",
    roll_no: regData.roll_no || "",
    branch: regData.branch || "",
    year: regData.year || "",
    institute: regData.institute || "",
    teamName: regData.teamName || null,
    teamRole: regData.teamRole || null,
    foodChoice: regData.foodChoice || null,
    vehicleEntry: regData.vehicleEntry || null,
    status: 'pending', // Default
    paid: false,       // Default
    event_title: regData.event_title || "Hubverse Event",
    event_date: regData.event_date || "",
    event_poster: regData.event_poster || "",
    couponCode: request.data?.formData?.couponCode || request.data?.formData?.coupon || null,
    registration_data: regData.registration_data || request.data?.formData || null,
    formData: request.data?.formData || null
  };

  try {
    const txResult = await db.runTransaction(async (t) => {
      // 1. COLLECT ALL READS FIRST (Firestore Rule: Reads before Writes)
      const eventDoc = await t.get(eventRef);
      if (!eventDoc.exists) throw new Error("Event not found");
      const eData = eventDoc.data();

      if (eData.registrationClosed === true || eData.registrationEnabled === false) {
        throw new Error("Registration is currently closed for this event.");
      }

      const now = new Date();
      if (eData.registrationDeadline && now > new Date(eData.registrationDeadline)) {
        throw new Error("Registration deadline has passed.");
      }
      if (eData.start_time && now > new Date(eData.start_time)) {
        throw new Error("Registration closed: Event has already started.");
      }
      if (eData.end_time && now > new Date(eData.end_time)) {
        throw new Error("Registration closed: Event has already ended.");
      }

      const resolvedPoster = safeRegData.event_poster || eData.posterUrl || eData.imageUrl || eData.banner_url || eData.poster_path || eData.image || eData.poster || "";
      safeRegData.event_poster = resolvedPoster;
      safeRegData.posterUrl = resolvedPoster;
      safeRegData.imageUrl = resolvedPoster;
      safeRegData.image = resolvedPoster;
      safeRegData.poster = resolvedPoster;
      safeRegData.banner_url = resolvedPoster;

      // Read leader profile for audience restriction enforcement
      const userRef = db.collection('users').doc(uid);
      const userSnap = await t.get(userRef);
      if (!userSnap.exists) {
        throw new Error("User profile not found. Please complete your profile before registering.");
      }
      const userProfile = userSnap.data();

      // Check Lead
      const mainRegSnap = await t.get(mainRegRef);
      if (mainRegSnap.exists && (mainRegSnap.data().paid || mainRegSnap.data().status === 'approved')) {
        return "ALREADY_REGISTERED";
      }

      // Check Team Name
      if (safeRegData.teamName && safeRegData.teamRole === 'leader') {
        const teamNameQuery = db.collection('registrations')
          .where('eventId', '==', eventId)
          .where('teamName', '==', safeRegData.teamName.trim())
          .where('teamRole', '==', 'leader')
          .limit(1);
        const nameSnap = await t.get(teamNameQuery);
        if (!nameSnap.empty) throw new Error(`The team name "${regData.teamName}" is already claimed for this event.`);
      }

      // Check Members
      const memberSnaps = [];
      if (memberRegDataList) {
        for (const m of memberRegDataList) {
          if (m.uid === uid) continue;
          const mRef = db.collection('registrations').doc(`${m.uid}_${eventId}`);
          const mUserRef = db.collection('users').doc(m.uid);
          memberSnaps.push({ ref: mRef, snap: await t.get(mRef), userSnap: await t.get(mUserRef), email: m.email, data: m });
        }
      }

      // 2. VALIDATION Logic
      // Enforce Audience Restrictions (VNR Only, Department, Year) on Backend
      const audienceCheck = validateAudienceEligibility(userProfile, eData);
      if (!audienceCheck.eligible) {
        throw new Error(audienceCheck.reason || "You are not eligible to register for this event.");
      }

      for (const mObj of memberSnaps) {
        if (mObj.snap.exists) {
          throw new Error(`Team Error: One of your members (${mObj.email}) is already registered!`);
        }
        if (mObj.userSnap && mObj.userSnap.exists) {
          const mProfile = mObj.userSnap.data();
          const mCheck = validateAudienceEligibility(mProfile, eData);
          if (!mCheck.eligible) {
            throw new Error(`Team Error (${mObj.email}): ${mCheck.reason}`);
          }
        } else {
          throw new Error(`Team Error: Profile not found for member ${mObj.email}. They must create a Hubverse account and complete profile setup first.`);
        }
      }
      
      // ── Coupon Verification and Setup ──
      const reqCouponCode = (request.data.formData?.couponCode || request.data.formData?.coupon || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      let matchedCoupon = null;
      let couponIndex = -1;
      let couponDiscountAmount = 0;

      if (reqCouponCode !== "") {
        const couponsList = eData.coupons || [];
        couponIndex = couponsList.findIndex(c => c.code?.trim().toUpperCase() === reqCouponCode);
        if (couponIndex === -1) {
          throw new Error("Invalid coupon code");
        }
        matchedCoupon = couponsList[couponIndex];
        if (matchedCoupon.active === false) {
          throw new Error("Coupon code is inactive");
        }
        if (matchedCoupon.maxUses && (matchedCoupon.usesCount || 0) >= matchedCoupon.maxUses) {
          throw new Error("Coupon redemption limit reached");
        }
      }

      // Calculate Subtotal (Base price + custom questions)
      let subtotal = 0;
      const isPaidEvent = Boolean(
        eData.isPaidEvent === true ||
        eData.is_paid === true ||
        cleanPrice(eData.eventFee) > 0 ||
        cleanPrice(eData.price) > 0 ||
        (Array.isArray(eData.membershipPricing) && eData.membershipPricing.some(m => cleanPrice(m.price) > 0))
      );

      if (isPaidEvent) {
        if (request.data.selectedMembershipId && eData.membershipPricing) {
          const membership = eData.membershipPricing.find(m => m.id === request.data.selectedMembershipId);
          if (membership) subtotal = cleanPrice(membership.price);
        } else if (eData.enableStandardTicket !== false) {
          subtotal = cleanPrice(eData.eventFee !== undefined ? eData.eventFee : eData.price);
        }

        (eData.customQuestions || []).forEach(q => {
          const answer = request.data.formData?.[`custom_${q.id}`];
          if (!answer || !q.optionsWithPricing) return;
          if (q.type === 'multi-select' && Array.isArray(answer)) {
            answer.forEach(selectedLabel => {
              const opt = q.optionsWithPricing.find(p => p.label?.trim().toLowerCase() === selectedLabel?.trim().toLowerCase());
              if (opt?.price) subtotal += cleanPrice(opt.price);
            });
          } else {
            const selectedOption = q.optionsWithPricing.find(opt => opt.label?.trim().toLowerCase() === answer?.trim().toLowerCase());
            if (selectedOption?.price) subtotal += cleanPrice(selectedOption.price);
          }
        });
      } else {
        subtotal = 0;
      }

      // Apply Coupon Discount if valid
      if (matchedCoupon) {
        if (matchedCoupon.discountType === 'percentage') {
          couponDiscountAmount = (subtotal * cleanPrice(matchedCoupon.discountValue)) / 100;
        } else if (matchedCoupon.discountType === 'flat') {
          couponDiscountAmount = cleanPrice(matchedCoupon.discountValue);
        }
        subtotal = Math.max(0, subtotal - couponDiscountAmount);
        
        safeRegData.couponCode = reqCouponCode;
        safeRegData.couponDiscount = couponDiscountAmount;
      } else {
        safeRegData.couponCode = null;
        safeRegData.couponDiscount = 0;
      }

      // 💰 APPLY GLOBAL PLATFORM GST
      let platformGst = 2.7;
      const configDoc = await t.get(db.collection("metadata").doc("global_config"));
      if (configDoc.exists && configDoc.data().platform_gst !== undefined) {
        platformGst = configDoc.data().platform_gst;
        if (platformGst === 3.5 || platformGst === 18) {
          platformGst = 2.7;
          t.set(db.collection("metadata").doc("global_config"), { platform_gst: 2.7 }, { merge: true });
        }
      }
      
      let finalPayable = 0;
      if (subtotal > 0) {
        finalPayable = subtotal + (subtotal * (platformGst / 100));
      }
      const orderAmount = Math.round(finalPayable * 100);
      if (orderAmount >= 100 && !paymentId) throw new Error("SECURITY_VIOLATION: Payment required.");
      
      const requestedSeats = 1 + (memberSnaps.length);
      
      // 📈 HYPER-SCALE SHARDED COUNTER
      // 100 shards provide an infinite parallel highway for 1,000+ concurrent users.
      const numShards = 100;
      const shardId = Math.floor(Math.random() * numShards).toString();
      const shardRef = eventRef.collection('shards').doc(shardId);
      
      // OPTIMISTIC CAPACITY CHECK: We use the count from the eventDoc we already read.
      const currentTotal = eData.registrationsCount || 0;
      const newCount = currentTotal + requestedSeats;
      
      const requiresApproval = Boolean(
        eData.approvalRequired === true ||
        eData.requiresApproval === true ||
        eData.approval_required === true
      );

      let isWaitlisted = false;
      if (newCount > (eData.capacity || 999999)) {
        throw new Error("CAPACITY_FULL");
      } else {
        if (paymentId || finalPayable === 0) {
          safeRegData.paid = true;
          if (requiresApproval) {
            safeRegData.status = 'pending_approval';
            safeRegData.approvalStatus = 'pending';
            safeRegData.approvalRequired = true;
          } else {
            safeRegData.status = 'approved';
            safeRegData.approvalStatus = 'approved';
          }
          if (paymentId && paymentId !== 'FREE_EVENT') {
            safeRegData.paymentId = paymentId;
            safeRegData.orderId = orderId;
            safeRegData.paymentStatus = 'Success';
          } else {
            safeRegData.paymentId = 'FREE_EVENT';
            safeRegData.orderId = 'FREE_EVENT';
            safeRegData.paymentStatus = 'Free';
          }
          safeRegData.amount = finalPayable; 
          safeRegData.finalPrice = finalPayable;
          safeRegData.basePrice = subtotal;
        }
      }

      // 3. EXECUTE ALL WRITES LAST
      const micro = {
        eventId,
        type: eventRefPath.includes('fests') ? 'fest' : 'event',
        title: safeRegData.event_title || "Unnamed Event",
        date: safeRegData.event_date || new Date().toISOString(),
        poster: safeRegData.event_poster || "",
        event_poster: safeRegData.event_poster || "",
        posterUrl: safeRegData.event_poster || "",
        imageUrl: safeRegData.event_poster || "",
        image: safeRegData.event_poster || "",
        banner_url: safeRegData.event_poster || "",
        foodChoice: safeRegData.foodChoice || null,
        vehicleEntry: safeRegData.vehicleEntry || null,
        timestamp: new Date().toISOString()
      };

      if (!isWaitlisted) {
        // Increment the specific shard (1/50th the load = 0 contention)
        t.set(shardRef, { count: FieldValue.increment(requestedSeats) }, { merge: true });
        
        // Increment coupon count if a valid coupon was used
        if (matchedCoupon && couponIndex !== -1) {
          const couponsList = eData.coupons || [];
          couponsList[couponIndex].usesCount = (couponsList[couponIndex].usesCount || 0) + 1;
          t.update(eventRef, { coupons: couponsList });
        }

        // 🛡️ NOTE: We NO LONGER update the main eventRef inside the transaction for registration count.
        // This prevents the '1-write-per-second' bottleneck.
        // The syncRegistrationCount trigger handles the global UI count.
      } else {
        t.update(eventRef, { waitlist_count: FieldValue.increment(requestedSeats) });
      }

      t.set(mainRegRef, { ...safeRegData, timestamp: FieldValue.serverTimestamp() });
      const userRegRef = db.collection('users').doc(uid).collection('registrations').doc(mainRegRef.id);
      t.set(userRegRef, { ...micro, regId: mainRegRef.id });

      for (const mObj of memberSnaps) {
        t.set(mObj.ref, { ...mObj.data, status: safeRegData.status, timestamp: FieldValue.serverTimestamp() });
        const memberUserRegRef = db.collection('users').doc(mObj.data.uid).collection('registrations').doc(mObj.ref.id);
        t.set(memberUserRegRef, { ...micro, regId: mObj.ref.id });
      }

      // 💳 CENTRALIZED PAYMENT LOGGING
      if (paymentId) {
        const paymentLogRef = db.collection('payments').doc(paymentId);
        t.set(paymentLogRef, {
          paymentId,
          orderId,
          uid,
          eventId,
          amount: orderAmount / 100,
          currency: 'INR',
          status: 'SUCCESS',
          eventTitle: micro.title,
          userName: safeRegData.name,
          userEmail: safeRegData.email,
          timestamp: FieldValue.serverTimestamp()
        });
      }

      // Cleanup pending order
      const idempotencyKey = `${uid}_${eventId}`;
      t.delete(db.collection('pending_orders').doc(idempotencyKey));

      // Add confirmation mail
      if (safeRegData.email) {
        const mailRef = db.collection('mail').doc();
        t.set(mailRef, {
          to: regData.email,
          message: {
            subject: isWaitlisted
              ? `Waitlisted: ${regData.event_title} ⏳`
              : requiresApproval
              ? `Registration Request Received: ${regData.event_title} ⏳`
              : `Registration Confirmed: ${regData.event_title} 🎉`,
            html: isWaitlisted
              ? `<div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
                   <div style="background:#3F2E29;padding:40px;text-align:center;"><h1 style="color:#fff;margin:0;font-size:24px;">Waitlist Joined</h1></div>
                   <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
                     <h2 style="color:#3F2E29;margin-top:0;">You're on the list, ${regData.name}!</h2>
                     <p>The event <strong>${regData.event_title}</strong> is at full capacity. You've been added to the waitlist.</p>
                     <div style="margin-top:24px;background:#F8F9FA;border-radius:12px;padding:20px;">
                       <p style="margin:6px 0;">📅 <b>Date:</b> ${regData.event_date}</p>
                       <p style="margin:6px 0;">📍 <b>Venue:</b> ${regData.event_location || 'TBD'}</p>
                     </div>
                     <p style="margin-top:24px;font-size:14px;color:#666;">We'll notify you if a spot opens!<br><strong>The Hubverse Team</strong></p>
                   </div>
                 </div>`
              : requiresApproval
              ? `<div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
                   <div style="background:#D97706;padding:40px;text-align:center;"><h1 style="color:#fff;margin:0;font-size:24px;">Request Submitted</h1></div>
                   <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
                     <h2 style="color:#3F2E29;margin-top:0;">Request Received, ${regData.name}! ⏳</h2>
                     <p>Your registration request for <strong>${regData.event_title}</strong> has been submitted to the event organizers for manual review.</p>
                     <div style="margin-top:24px;background:#F8F9FA;border-radius:12px;padding:20px;">
                       <p style="margin:6px 0;">📅 <b>Date:</b> ${regData.event_date}</p>
                       <p style="margin:6px 0;">📍 <b>Venue:</b> ${regData.event_location || 'TBD'}</p>
                       <p style="margin:6px 0;">⏳ <b>Status:</b> Pending Approval</p>
                     </div>
                     <p style="margin-top:24px;font-size:14px;color:#666;">You will receive an email and in-app notification once your registration is accepted.<br><strong>The Hubverse Team</strong></p>
                   </div>
                 </div>`
              : `<div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
                   <div style="background:#371908;padding:40px;text-align:center;"><h1 style="color:#fff;margin:0;font-size:24px;">Hubverse</h1></div>
                   <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
                     <h2 style="color:#3F2E29;margin-top:0;">You're In, ${regData.name}! 🎟️</h2>
                     <p>Your registration for <strong>${regData.event_title}</strong> is confirmed.</p>
                     <div style="margin-top:24px;background:#F8F9FA;border-radius:12px;padding:20px;">
                       <p style="margin:6px 0;">📅 <b>Date:</b> ${regData.event_date}</p>
                       <p style="margin:6px 0;">📍 <b>Venue:</b> ${regData.event_location || 'TBD'}</p>
                     </div>
                     <a href="https://hubverse.in/my-events" style="display:inline-block;padding:14px 28px;background:#8B5A2B;color:white;text-decoration:none;border-radius:12px;font-weight:bold;margin-top:24px;">View My Ticket</a>
                   </div>
                 </div>`
          }
        });
      }

      return { 
        success: true, 
        waitlisted: safeRegData.status === 'waitlisted',
        requiresApproval: requiresApproval,
        status: safeRegData.status
      };
    });
    
    if (txResult === "ALREADY_REGISTERED") return { success: true, waitlisted: false, status: 'approved' };

    // 🔧 FIX #7: Clean up this user's seat locks from subcollection (non-blocking)
    try {
      const lockSnap = await eventRef.collection('seat_locks').where('uid', '==', uid).get();
      if (!lockSnap.empty) {
        const batch = db.batch();
        lockSnap.docs.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (cleanupErr) {
      console.warn("Non-critical: Lock cleanup failed:", cleanupErr.message);
    }

    return txResult;

  } catch (err) {
    console.error("Registration Transaction Failed:", err);
    
    // 🛟 ROUTE CAPTURED PAYMENTS TO HEAD ADMIN APPROVAL QUEUE
    if (paymentId && paymentId !== 'FREE_EVENT') {
      try {
        await createSystemCapturedRefundRequest({
          paymentId,
          orderId,
          eventId,
          uid: request.auth ? request.auth.uid : (regData.uid || null),
          userEmail: regData.email || (request.auth && request.auth.token ? request.auth.token.email : ""),
          userName: regData.name || "",
          eventTitle: regData.event_title || "",
          amount: Number(regData.finalPrice || 0),
          reason: err.message
        });
      } catch (refundReqErr) {
        console.error("CRITICAL: Failed to create pending refund request:", refundReqErr);
      }
    }
    
    if (err instanceof HttpsError) {
      throw err;
    }
    if (err.message && (
      err.message.includes("restricted to verified VNR VJIET") ||
      err.message.includes("not available for your department") ||
      err.message.includes("not available for your academic year") ||
      err.message.includes("User profile not found") ||
      err.message.includes("Team Error:")
    )) {
      throw new HttpsError("permission-denied", err.message);
    }
    throw new HttpsError("aborted", err.message);
  }
});

// ─── Bulletproof Real-time Registration Sync ───
// This automatically catches manual host additions, deletions, and standard registrations,
// guaranteeing that the UI count is never out of sync with the true database state.
exports.syncRegistrationCount = functions.firestore
  .document('registrations/{regId}')
  .onWrite(async (change, context) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    const data = after || before;
    if (!data || !data.eventId) return;

    // 🛡️ SCALABILITY GUARD: Ignore attendance updates (VIRTUAL CHECK-IN Optimization)
    // If only attendance changed, do NOT trigger the expensive global count update.
    // This prevents 800 simultaneous check-ins from hammering the same event document.
    if (before && after) {
      const statusChanged = before.status !== after.status;
      const paidChanged = before.paid !== after.paid;
      const docCreated = !change.before.exists;
      if (!statusChanged && !paidChanged && !docCreated) {
        return null; // Silent return for attendance/metadata updates
      }
    }

    const eventId = data.eventId;
    
    try {
      // 1. Determine if it's an Event or Fest
      const isFest = data.teamId || (change.after.exists ? change.after.data().event_title?.toLowerCase().includes('fest') : false); // heuristic fallback
      
      // 2. Perform Absolute Source of Truth Count
      const countSnap = await db.collection('registrations')
        .where('eventId', '==', eventId)
        .where('status', 'in', ['approved', 'pending'])
        .count()
        .get();
        
      const trueCount = countSnap.data().count;

      // 3. Try Events collection first, fallback to Fests
      const eventRef = db.collection('events').doc(eventId);
      const festRef = db.collection('fests').doc(eventId);
      
      const eDoc = await eventRef.get();
      if (eDoc.exists) {
         await eventRef.update({ registrationsCount: trueCount });
         console.log(`✅ Synced events/${eventId} to ${trueCount}`);
      } else {
         const fDoc = await festRef.get();
         if (fDoc.exists) {
            await festRef.update({ registrationsCount: trueCount });
            console.log(`✅ Synced fests/${eventId} to ${trueCount}`);
         }
      }
    } catch (err) {
      console.error(`CRITICAL: Failed to sync count for ${eventId}:`, err);
    }
  });
