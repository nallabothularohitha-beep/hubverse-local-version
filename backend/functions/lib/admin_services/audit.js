const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin } = require("../helpers");
const admin = require("firebase-admin");

/**
 * Internal utility to log structured audit events.
 * Used by other Cloud Functions.
 */
const logAuditEvent = async (action, moduleName, performedBy, performedFor, oldData = null, newData = null, ip = null) => {
  try {
    await db.collection("audit_logs").add({
      action,
      module: moduleName,
      performedBy, // { uid, email, role }
      performedFor, // { id, type } e.g., { id: "inst_123", type: "institute" }
      oldData,
      newData,
      ip,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error("Failed to log audit event:", error);
  }
};

/**
 * Fetch paginated audit logs (Callable API for frontend)
 */
exports.getAuditLogs = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  const { limit = 50, startAfter = null, moduleFilter = null } = request.data || {};
  
  let query = db.collection("audit_logs").orderBy("timestamp", "desc");
  
  if (moduleFilter) {
    query = query.where("module", "==", moduleFilter);
  }

  if (startAfter) {
    // Note: To use startAfter with timestamp, client must pass the exact timestamp or doc ID.
    // In a robust setup, client passes the last document's ID and we fetch it first.
    const lastDoc = await db.collection("audit_logs").doc(startAfter).get();
    if (lastDoc.exists) {
      query = query.startAfter(lastDoc);
    }
  }

  query = query.limit(limit);

  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
});

exports.logAuditEvent = logAuditEvent;
