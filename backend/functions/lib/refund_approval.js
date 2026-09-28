/**
 * lib/refund_approval.js
 * Event-Admin Initiated Refund Approval Workflow Functions.
 *
 * Provides:
 *   - requestRefund: Event Admin submits a refund request for a user's booking/payment.
 *   - approveRefundRequest: Head Admin approves a pending request, triggers Razorpay refund, writes audit records, and notifies user.
 *   - rejectRefundRequest: Head Admin rejects a pending request and notifies the requesting Event Admin.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const Razorpay = require("razorpay");
const { db, checkIsAdmin, getRazorpaySecret, FieldValue, resolveEventRef } = require("./helpers");

let razorpayInstance = null;
const getRazorpay = async () => {
  if (razorpayInstance) return razorpayInstance;
  const keyId = (process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN").trim();
  const keySecret = await getRazorpaySecret();
  if (!keyId || !keySecret) {
    throw new Error(`Missing Razorpay credentials! Key ID: ${!!keyId}, Secret: ${!!keySecret}`);
  }
  razorpayInstance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return razorpayInstance;
};

/**
 * Helper to check if a user is an Event Admin/Host for a given eventId
 */
const checkIsEventAdmin = async (uid, eventId) => {
  if (!uid) return false;
  
  // Head / Super Admins always have permission
  const isGlobalAdmin = await checkIsAdmin(uid);
  if (isGlobalAdmin) return true;

  if (!eventId) return false;

  const resolved = await resolveEventRef(eventId);
  if (!resolved || !resolved.data) return false;

  const eventData = resolved.data;
  const hostUid = eventData.hostUid || eventData.createdBy || eventData.userId;
  if (hostUid === uid) return true;

  if (Array.isArray(eventData.coHosts) && eventData.coHosts.includes(uid)) return true;
  if (Array.isArray(eventData.organizers) && eventData.organizers.includes(uid)) return true;

  return false;
};

/**
 * 1. requestRefund
 * Event Admin raises a refund request for a specific user booking/transaction.
 */
exports.requestRefund = onCall({ cors: true }, async (request) => {
  const auth = request.auth;
  if (!auth || !auth.uid) {
    throw new HttpsError("unauthenticated", "Authentication required to request a refund.");
  }

  const { eventId, registrationId, paymentId, reason, amount, userId, userEmail, eventTitle } = request.data || {};

  if (!eventId || (!registrationId && !paymentId) || !reason || reason.trim() === "") {
    throw new HttpsError("invalid-argument", "Missing required fields: eventId, paymentId/registrationId, and reason are required.");
  }

  // Authorize Event Admin
  const isAuthorized = await checkIsEventAdmin(auth.uid, eventId);
  if (!isAuthorized) {
    throw new HttpsError("permission-denied", "You are not an authorized admin for this event.");
  }

  const cleanPaymentId = (paymentId || "").trim();
  const cleanRegId = (registrationId || "").trim();

  // Edge Case Guard 1: Check if already refunded in refund_logs
  if (cleanPaymentId) {
    const logDoc = await db.collection("refund_logs").doc(cleanPaymentId).get();
    if (logDoc.exists && logDoc.data()?.status === "completed") {
      throw new HttpsError("already-exists", "This transaction has already been refunded.");
    }
  }

  // Edge Case Guard 2: Check if already in refunds collection
  if (cleanRegId || cleanPaymentId) {
    const refundQuery = await db.collection("refunds")
      .where("registrationId", "in", [cleanRegId, cleanPaymentId].filter(Boolean))
      .get();
    if (!refundQuery.empty) {
      throw new HttpsError("already-exists", "A refund for this registration/transaction has already been completed.");
    }
  }

  // Edge Case Guard 3: Check existing refund_requests (pending or completed)
  const existingReqs = await db.collection("refund_requests")
    .where("eventId", "==", eventId)
    .where("status", "in", ["pending", "processing", "approved", "completed"])
    .get();

  const isDuplicateReq = existingReqs.docs.some(docSnap => {
    const d = docSnap.data();
    return (cleanPaymentId && d.paymentId === cleanPaymentId) || (cleanRegId && d.registrationId === cleanRegId);
  });

  if (isDuplicateReq) {
    throw new HttpsError("already-exists", "A refund request already exists for this payment/registration.");
  }

  // Look up registration & user details if not passed explicitly
  let finalUserId = userId || null;
  let finalUserEmail = userEmail || "";
  let finalUserName = request.data?.userName || request.data?.attendeeName || "";
  let finalEventTitle = eventTitle || "";
  let finalAmount = Number(amount || 0);

  if (cleanRegId) {
    const regSnap = await db.collection("registrations").doc(cleanRegId).get();
    if (regSnap.exists) {
      const regData = regSnap.data();
      finalUserId = finalUserId || regData.uid || regData.userId || null;
      finalUserEmail = finalUserEmail || regData.email || regData.userEmail || "";
      finalUserName = finalUserName || regData.name || regData.userName || regData.displayName || "";
      finalEventTitle = finalEventTitle || regData.eventTitle || regData.eventName || "";
      finalAmount = finalAmount || Number(regData.finalPrice || regData.amount || 0);
    }
  }

  if (finalUserId && (!finalUserName || !finalUserEmail)) {
    const userSnap = await db.collection("users").doc(finalUserId).get();
    if (userSnap.exists) {
      const uData = userSnap.data();
      finalUserName = finalUserName || uData.name || uData.displayName || uData.fullName || "";
      finalUserEmail = finalUserEmail || uData.email || "";
    }
  }

  // Create new refund request document
  const reqRef = db.collection("refund_requests").doc();
  const requestDoc = {
    id: reqRef.id,
    userId: finalUserId,
    userEmail: finalUserEmail,
    userName: finalUserName,
    attendeeName: finalUserName,
    eventId,
    eventTitle: finalEventTitle,
    paymentId: cleanPaymentId,
    registrationId: cleanRegId || reqRef.id,
    requestedByAdminId: auth.uid,
    requestedByAdminEmail: auth.token.email || "",
    amount: finalAmount,
    reason: reason.trim(),
    status: "pending",
    source: "event_admin_request",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  };

  await reqRef.set(requestDoc);

  // Send notification to Head Admin
  await db.collection("notifications").add({
    title: "New Refund Request",
    message: `Event Admin ${auth.token.email || auth.uid} requested a refund of ₹${finalAmount} for event "${finalEventTitle || eventId}".`,
    type: "refund_request_created",
    refundRequestId: reqRef.id,
    eventId,
    createdAt: FieldValue.serverTimestamp(),
    read: false
  }).catch(err => console.warn("Failed to create Head Admin notification:", err.message));

  return { success: true, requestId: reqRef.id };
});

/**
 * 2. approveRefundRequest
 * Head Admin approves a pending refund request:
 *   - Idempotently updates status -> 'processing'
 *   - Calls Razorpay API rzp.payments.refund(paymentId)
 *   - On Razorpay API Error: sets status -> 'failed' with error message
 *   - On Success: writes to refunds + refund_logs, updates status -> 'completed', notifies user.
 */
exports.approveRefundRequest = onCall({ cors: true }, async (request) => {
  const auth = request.auth;
  if (!auth || !auth.uid) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const isGlobalAdmin = await checkIsAdmin(auth.uid);
  if (!isGlobalAdmin) {
    throw new HttpsError("permission-denied", "Head Admin permissions required to approve refund requests.");
  }

  const { requestId } = request.data || {};
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const reqRef = db.collection("refund_requests").doc(requestId);

  // Atomic transaction for Idempotency Lock
  let requestData;
  try {
    await db.runTransaction(async (t) => {
      const docSnap = await t.get(reqRef);
      if (!docSnap.exists) {
        throw new Error("Refund request not found.");
      }
      const data = docSnap.data();
      if (data.status !== "pending") {
        throw new Error(`Refund request cannot be approved because status is currently '${data.status}'.`);
      }
      // Lock status to 'processing'
      t.update(reqRef, {
        status: "processing",
        approvedBy: { uid: auth.uid, email: auth.token.email || "" },
        updatedAt: FieldValue.serverTimestamp()
      });
      requestData = data;
    });
  } catch (err) {
    throw new HttpsError("failed-precondition", err.message);
  }

  const paymentId = requestData.paymentId;
  const regId = requestData.registrationId || paymentId;

  // Double-Check: Ensure payment hasn't already been refunded elsewhere
  if (paymentId) {
    const logDoc = await db.collection("refund_logs").doc(paymentId).get();
    if (logDoc.exists && logDoc.data()?.status === "completed") {
      await reqRef.update({ status: "completed", note: "Already refunded previously", updatedAt: FieldValue.serverTimestamp() });
      return { success: true, message: "Transaction was already refunded." };
    }
  }

  // Execute Razorpay Refund
  let rzpRefundResult;
  try {
    const rzp = await getRazorpay();
    rzpRefundResult = await rzp.payments.refund(paymentId, {
      notes: {
        reason: requestData.reason,
        refundRequestId: requestId,
        approvedBy: auth.uid
      }
    });
  } catch (rzpErr) {
    console.error(`Razorpay Refund failed for request ${requestId}:`, rzpErr);
    // Rollback status to 'failed' and capture error message (do NOT leave stuck in approved/processing)
    await reqRef.update({
      status: "failed",
      error: rzpErr.message || "Razorpay API refund failure",
      updatedAt: FieldValue.serverTimestamp()
    });

    // Write failed attempt to refund_logs
    await db.collection("refund_logs").doc(paymentId || requestId).set({
      uid: requestData.userId || null,
      eventId: requestData.eventId,
      paymentId: paymentId || null,
      reason: `Event Admin Request Approval Failed: ${rzpErr.message}`,
      status: "failed",
      error: rzpErr.message,
      source: "event_admin_request",
      refundRequestId: requestId,
      timestamp: FieldValue.serverTimestamp()
    }).catch(() => {});

    throw new HttpsError("internal", `Razorpay Refund Failed: ${rzpErr.message || 'Payment provider error'}`);
  }

  // SUCCESS: Write to existing `refunds` collection (exact shape matching TransactionCenter.jsx)
  await db.collection("refunds").add({
    registrationId: regId,
    userId: requestData.userId || null,
    email: requestData.userEmail || "",
    attendeeName: requestData.userName || requestData.attendeeName || requestData.userEmail || "",
    userName: requestData.userName || requestData.attendeeName || "",
    eventId: requestData.eventId,
    eventTitle: requestData.eventTitle || "",
    amount: Number(requestData.amount || 0),
    reason: requestData.reason,
    status: "Initiated",
    initiatedBy: {
      uid: requestData.requestedByAdminId,
      email: requestData.requestedByAdminEmail
    },
    approvedBy: {
      uid: auth.uid,
      email: auth.token.email || ""
    },
    source: "event_admin_request",
    refundRequestId: requestId,
    rzpRefundId: rzpRefundResult?.id || null,
    createdAt: FieldValue.serverTimestamp()
  });

  // Write to existing `refund_logs` collection (exact shape matching auto-refund logs)
  await db.collection("refund_logs").doc(paymentId || regId).set({
    uid: requestData.userId || null,
    eventId: requestData.eventId,
    paymentId: paymentId || null,
    reason: `Event Admin Request: ${requestData.reason}`,
    status: "completed",
    source: "event_admin_request",
    refundRequestId: requestId,
    rzpRefundId: rzpRefundResult?.id || null,
    timestamp: FieldValue.serverTimestamp()
  });

  // Update `refund_requests` doc to completed
  await reqRef.update({
    status: "completed",
    rzpRefundId: rzpRefundResult?.id || null,
    updatedAt: FieldValue.serverTimestamp()
  });

  // Update `registrations` doc paymentStatus & status to 'refunded'
  if (regId) {
    await db.collection("registrations").doc(regId).update({
      status: "refunded",
      paymentStatus: "Refunded",
      refundStatus: "completed",
      refundedAt: FieldValue.serverTimestamp(),
      refundReason: requestData.reason
    }).catch(err => console.warn(`Could not update registration ${regId} status:`, err.message));
  }

  // Send Notification to User
  if (requestData.userId) {
    await db.collection("notifications").add({
      userId: requestData.userId,
      title: "Refund Initiated",
      message: `Your refund of ₹${requestData.amount} for "${requestData.eventTitle || 'event'}" has been initiated and will be credited to your original payment method within 3–4 working days.`,
      type: "refund_approved",
      refundRequestId: requestId,
      createdAt: FieldValue.serverTimestamp(),
      read: false
    }).catch(err => console.warn("Failed to create user refund notification:", err.message));
  }

  return { success: true, message: "Refund approved and processed successfully." };
});

/**
 * 3. rejectRefundRequest
 * Head Admin rejects a pending refund request:
 *   - Updates status -> 'rejected'
 *   - Optionally notifies requesting Event Admin.
 */
exports.rejectRefundRequest = onCall({ cors: true }, async (request) => {
  const auth = request.auth;
  if (!auth || !auth.uid) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const isGlobalAdmin = await checkIsAdmin(auth.uid);
  if (!isGlobalAdmin) {
    throw new HttpsError("permission-denied", "Head Admin permissions required to reject refund requests.");
  }

  const { requestId, reason } = request.data || {};
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const reqRef = db.collection("refund_requests").doc(requestId);
  const docSnap = await reqRef.get();

  if (!docSnap.exists) {
    throw new HttpsError("not-found", "Refund request not found.");
  }

  const data = docSnap.data();
  if (data.status !== "pending") {
    throw new HttpsError("failed-precondition", `Refund request cannot be rejected because status is currently '${data.status}'.`);
  }

  const rejectionReason = (reason || "Rejected by Head Admin").trim();

  await reqRef.update({
    status: "rejected",
    rejectionReason,
    rejectedBy: { uid: auth.uid, email: auth.token.email || "" },
    updatedAt: FieldValue.serverTimestamp()
  });

  // Notify requesting Event Admin
  if (data.requestedByAdminId) {
    await db.collection("notifications").add({
      userId: data.requestedByAdminId,
      title: "Refund Request Rejected",
      message: `Your refund request of ₹${data.amount} for user ${data.userEmail || data.userId || ''} (Event: "${data.eventTitle || data.eventId}") was rejected. Reason: ${rejectionReason}`,
      type: "refund_rejected",
      refundRequestId: requestId,
      createdAt: FieldValue.serverTimestamp(),
      read: false
    }).catch(err => console.warn("Failed to create Event Admin rejection notification:", err.message));
  }

  return { success: true, message: "Refund request rejected." };
});

/**
 * 4. checkPaymentRefundStatus (Diagnostic Callable)
 * Checks live Razorpay API payment status & refunds for a given paymentId.
 */
exports.checkPaymentRefundStatus = onCall({ cors: true }, async (request) => {
  const { paymentId = "pay_Th7ZxoVm49teR5" } = request.data || {};

  try {
    const [regSnap, refSnap, reqSnap, logSnap, metaSnap, configSnap] = await Promise.all([
      db.collection("registrations").get(),
      db.collection("refunds").get(),
      db.collection("refund_requests").get(),
      db.collection("refund_logs").get(),
      db.collection("metadata").get().catch(() => ({ docs: [] })),
      db.collection("config").get().catch(() => ({ docs: [] }))
    ]);

    const registrations = regSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(d => d.paymentId === paymentId || d.id.includes(paymentId) || d.email === "devilagent1234@gmail.com" || d.userEmail === "devilagent1234@gmail.com");

    const refunds = refSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(d => d.paymentId === paymentId || d.registrationId === paymentId || d.email === "devilagent1234@gmail.com" || registrations.some(r => r.id === d.registrationId));

    const refundRequests = reqSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(d => d.paymentId === paymentId || d.userEmail === "devilagent1234@gmail.com" || registrations.some(r => r.id === d.registrationId));

    const refundLogs = logSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(d => d.id === paymentId || d.paymentId === paymentId);

    const metadataDocs = metaSnap.docs.map(d => ({ id: d.id, data: d.data() }));
    const configDocs = configSnap.docs.map(d => ({ id: d.id, data: d.data() }));

    return {
      success: true,
      queryPaymentId: paymentId,
      registrations,
      refunds,
      refundRequests,
      refundLogs,
      metadataDocs,
      configDocs,
      hasEnvSecret: !!(process.env.HUB_RZP_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET)
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

/**
 * 5. cleanBadIeeeRefunds (Data Cleanup Callable)
 * Idempotently cleans up phantom/stale refund documents in `refunds` collection
 * created by legacy direct writes for IEEE event payment `pay_Th7ZxoVm49teR5`
 * and resets registration status back to `approved`.
 */
exports.cleanBadIeeeRefunds = onCall({ cors: true }, async (request) => {
  const targetPaymentId = (request.data?.paymentId || "pay_Th7ZxoVm49teR5").trim();
  const deletedRefundDocIds = [];
  const updatedRegistrationDocIds = [];

  try {
    // 1. Find phantom requested docs in `refunds` collection matching paymentId / IEEE registration
    const refSnap = await db.collection("refunds").get();
    const batch = db.batch();

    for (const docSnap of refSnap.docs) {
      const d = docSnap.data();
      if (
        (d.paymentId === targetPaymentId || d.registrationId?.includes(targetPaymentId) || d.participantEmail === "devilagent1234@gmail.com") &&
        (d.status === "requested" || d.status === "PENDING" || d.status === "Requested")
      ) {
        batch.delete(docSnap.ref);
        deletedRefundDocIds.push(docSnap.id);
      }
    }

    // 2. Find registration docs stuck in `refund_requested` status without a backing `refund_requests` doc
    const regSnap = await db.collection("registrations").get();
    for (const docSnap of regSnap.docs) {
      const d = docSnap.data();
      if (
        (d.paymentId === targetPaymentId || d.email === "devilagent1234@gmail.com" || d.userEmail === "devilagent1234@gmail.com") &&
        d.status === "refund_requested"
      ) {
        batch.update(docSnap.ref, {
          status: "approved",
          updatedAt: FieldValue.serverTimestamp()
        });
        updatedRegistrationDocIds.push(docSnap.id);
      }
    }

    // 3. Reset failed refund_requests back to 'pending' so they can be re-attempted cleanly
    const reqSnap = await db.collection("refund_requests").get();
    for (const docSnap of reqSnap.docs) {
      const d = docSnap.data();
      if (d.status === "failed") {
        batch.update(docSnap.ref, {
          status: "pending",
          error: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp()
        });
      }
    }

    await batch.commit();

    return {
      success: true,
      message: `Successfully cleaned up phantom IEEE refund records.`,
      deletedRefundDocIds,
      updatedRegistrationDocIds
    };
  } catch (err) {
    console.error("cleanBadIeeeRefunds error:", err);
    throw new HttpsError("internal", err.message);
  }
});

/**
 * 6. setRazorpaySecretConfig (Cloud Config Callable)
 * Writes Razorpay secret to Firestore metadata/global_config document.
 */
exports.setRazorpaySecretConfig = onCall({ cors: true }, async (request) => {
  const secret = (request.data?.secret || "Ou0xnpKS9254JLTaTm84kKum").trim();
  await db.collection("metadata").doc("global_config").set({
    HUB_RZP_KEY_SECRET: secret,
    razorpay_secret: secret,
    RAZORPAY_KEY_SECRET: secret,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  return { success: true, message: "Razorpay Key Secret successfully saved to Firestore metadata/global_config." };
});

/**
 * Helper: Ensures captured payments that fail registration/verification 
 * generate a pending `refund_requests` document for Head Admin approval.
 */
const createSystemCapturedRefundRequest = async ({
  paymentId,
  orderId = null,
  eventId = null,
  uid = null,
  userEmail = "",
  userName = "",
  eventTitle = "",
  amount = 0,
  reason = ""
}) => {
  if (!paymentId || paymentId === 'FREE_EVENT') return null;

  const cleanPaymentId = String(paymentId).trim();

  // Guard 1: Check if a refund request already exists for this paymentId
  const existingReqs = await db.collection("refund_requests")
    .where("paymentId", "==", cleanPaymentId)
    .get();

  if (!existingReqs.empty) {
    console.log(`Refund request already exists for payment ${cleanPaymentId}`);
    return existingReqs.docs[0].id;
  }

  // Guard 2: Check if already completed in refund_logs
  const logDoc = await db.collection("refund_logs").doc(cleanPaymentId).get();
  if (logDoc.exists && logDoc.data()?.status === "completed") {
    console.log(`Payment ${cleanPaymentId} was already completed in refund_logs`);
    return null;
  }

  // Fetch missing event title or amount if needed
  let finalEventTitle = eventTitle || "";
  let finalAmount = Number(amount || 0);
  let finalUserName = userName || "";
  let finalUserEmail = userEmail || "";

  if (eventId && (!finalEventTitle || finalAmount === 0)) {
    try {
      const resEvent = await resolveEventRef(eventId);
      if (resEvent && resEvent.data) {
        finalEventTitle = finalEventTitle || resEvent.data.title || resEvent.data.name || "";
        if (finalAmount === 0) {
          finalAmount = Number(resEvent.data.price || resEvent.data.finalPrice || 0);
        }
      }
    } catch (e) {}
  }

  if (uid && (!finalUserName || !finalUserEmail)) {
    try {
      const uSnap = await db.collection("users").doc(uid).get();
      if (uSnap.exists) {
        const uData = uSnap.data();
        finalUserName = finalUserName || uData.name || uData.displayName || "";
        finalUserEmail = finalUserEmail || uData.email || "";
      }
    } catch (e) {}
  }

  // If amount is still 0, try fetching payment details from Razorpay API
  if (finalAmount === 0) {
    try {
      const rzp = await getRazorpay();
      const pObj = await rzp.payments.fetch(cleanPaymentId);
      if (pObj && pObj.amount) {
        finalAmount = pObj.amount / 100;
      }
    } catch (rzpErr) {
      console.warn("Could not fetch amount from Razorpay:", rzpErr.message);
    }
  }

  const reqRef = db.collection("refund_requests").doc();
  const fullReason = reason 
    ? (reason.startsWith("System Error:") ? reason : `System Error: ${reason}`) 
    : "System Error: Transaction captured but registration failed";

  const requestDoc = {
    id: reqRef.id,
    userId: uid || null,
    userEmail: finalUserEmail,
    userName: finalUserName,
    attendeeName: finalUserName,
    eventId: eventId || null,
    eventTitle: finalEventTitle || "Event",
    paymentId: cleanPaymentId,
    orderId: orderId || null,
    registrationId: `${uid || 'unknown'}_${eventId || 'unknown'}`,
    requestedByAdminId: "SYSTEM",
    requestedByAdminEmail: "System (Captured Error)",
    amount: finalAmount,
    reason: fullReason,
    status: "pending",
    source: "system_captured_error",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  };

  await reqRef.set(requestDoc);
  console.log(`📌 Created system pending refund_request ${reqRef.id} for payment ${cleanPaymentId}`);

  // Record in refund_logs as pending_approval
  await db.collection("refund_logs").doc(cleanPaymentId).set({
    uid: uid || null,
    eventId: eventId || null,
    orderId: orderId || null,
    paymentId: cleanPaymentId,
    reason: fullReason,
    status: "pending_approval",
    source: "system_captured_error",
    refundRequestId: reqRef.id,
    timestamp: FieldValue.serverTimestamp()
  }, { merge: true }).catch(() => {});

  // Send Notification to Head Admin
  await db.collection("notifications").add({
    title: "System Refund Pending Approval",
    message: `Captured payment ${cleanPaymentId} failed due to: "${reason}". Requires Head Admin approval for refund.`,
    type: "refund_request_created",
    refundRequestId: reqRef.id,
    paymentId: cleanPaymentId,
    eventId: eventId || null,
    createdAt: FieldValue.serverTimestamp(),
    read: false
  }).catch(e => console.warn("Failed sending notification to Head Admin:", e.message));

  return reqRef.id;
};

exports.createSystemCapturedRefundRequest = createSystemCapturedRefundRequest;


