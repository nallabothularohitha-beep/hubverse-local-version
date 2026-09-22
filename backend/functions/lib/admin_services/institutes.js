const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin } = require("../helpers");
const { logAuditEvent } = require("./audit");
const admin = require("firebase-admin");

/**
 * Fetch paginated institutes
 */
exports.listInstitutes = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  const { limit = 20, startAfter = null } = request.data || {};
  let query = db.collection("institutes").orderBy("name", "asc");

  if (startAfter) {
    const lastDoc = await db.collection("institutes").doc(startAfter).get();
    if (lastDoc.exists) {
      query = query.startAfter(lastDoc);
    }
  }

  query = query.limit(limit);
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
});

/**
 * Create a new Institute
 */
exports.createInstitute = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  const { name, code, short, type, featureFlags = {}, subscription = {} } = request.data || {};
  
  if (!name || !code) throw new HttpsError("invalid-argument", "Name and Code are required.");

  // Check for duplicates
  const existing = await db.collection("institutes").where("code", "==", code).get();
  if (!existing.empty) throw new HttpsError("already-exists", "Institute with this code already exists.");

  const newInstitute = {
    name,
    code,
    short: short || name,
    type: type || "OTHER",
    featureFlags,
    subscription: {
      plan: subscription.plan || "free",
      status: subscription.status || "active",
      expiryDate: subscription.expiryDate || null
    },
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: request.auth.uid
  };

  const docRef = await db.collection("institutes").add(newInstitute);

  await logAuditEvent(
    "INSTITUTE_CREATED",
    "institutes",
    { uid: request.auth.uid },
    { id: docRef.id, type: "institute" },
    null,
    newInstitute
  );

  return { id: docRef.id, success: true };
});
