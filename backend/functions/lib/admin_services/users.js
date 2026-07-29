const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin, enrichUserProfile } = require("../helpers");
const { logAuditEvent } = require("./audit");

/**
 * Fetch paginated users (with role filtering)
 */
exports.listUsers = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  const { limit = 50, startAfter = null, role = null } = request.data;
  
  let query = db.collection("users").orderBy("created_at", "desc");
  
  if (role && role !== "ALL") {
    // Requires composite index: role ASC, created_at DESC
    query = db.collection("users").where("role", "==", role).orderBy("created_at", "desc");
  }

  if (startAfter) {
    const lastDoc = await db.collection("users").doc(startAfter).get();
    if (lastDoc.exists) {
      query = query.startAfter(lastDoc);
    }
  }

  query = query.limit(limit);
  const snapshot = await query.get();

  const users = await Promise.all(
    snapshot.docs.map(doc => enrichUserProfile(doc.id, doc.data()))
  );

  return users;
});

/**
 * Update User Role
 */
exports.updateUserRole = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  // Double lock: Check caller role
  const callerDoc = await db.collection('users').doc(request.auth.uid).get();
  const callerData = callerDoc.data() || {};
  const callerRole = (callerData.role || "").toUpperCase();
  if (callerRole !== "MASTER" && callerRole !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Master/SuperAdmin can change roles.");
  }

  const { uid, newRole } = request.data;
  if (!uid || !newRole) throw new HttpsError("invalid-argument", "UID and newRole required.");

  const targetDoc = await db.collection("users").doc(uid).get();
  if (!targetDoc.exists) throw new HttpsError("not-found", "User not found.");

  const targetData = targetDoc.data() || {};
  
  // Organization enforcement for SUPERADMIN
  if (callerRole === "SUPERADMIN") {
    const getInstitute = (u) => (u.institute || u.institute_name || u.university || u.college || "").trim().toUpperCase();
    const callerInst = getInstitute(callerData);
    const targetInst = getInstitute(targetData);
    
    if (!callerInst || callerInst !== targetInst) {
      throw new HttpsError("permission-denied", "Super Admins can only change roles of users within their own organization.");
    }
  }

  const oldRole = targetData.role || "USER";

  await db.collection("users").doc(uid).update({ role: newRole });

  await logAuditEvent(
    "ROLE_UPDATED",
    "users",
    { uid: request.auth.uid, role: callerRole },
    { id: uid, type: "user" },
    { role: oldRole },
    { role: newRole }
  );

  return { success: true };
});
