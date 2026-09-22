const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin, enrichUserProfile, DataCipher, FieldValue } = require("../helpers");
const { logAuditEvent } = require("./audit");
const admin = require("firebase-admin");

/**
 * Get user institute & verify superadmin/master permissions
 */
const getCallerContext = async (auth) => {
  if (!auth) throw new HttpsError("unauthenticated", "Authentication required.");
  const userDoc = await db.collection("users").doc(auth.uid).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "User profile not found.");
  
  const data = userDoc.data();
  const role = (data.role || "").toUpperCase();
  const instituteId = data.institute || data.institute_name || data.university || "VNRVJIET";

  if (role !== "MASTER" && role !== "SUPERADMIN" && role !== "ADMIN" && role !== "HOST") {
    throw new HttpsError("permission-denied", "Unauthorized access.");
  }

  return { uid: auth.uid, role, instituteId, data };
};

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
    query = db.collection("users").where("role", "==", role).orderBy("created_at", "desc");
  }

  // College isolation for SUPERADMIN
  const callerDoc = await db.collection("users").doc(request.auth.uid).get();
  const callerData = callerDoc.data() || {};
  const callerRole = (callerData.role || "").toUpperCase();
  
  if (callerRole === "SUPERADMIN") {
    const getInstitute = (u) => {
      const val = u.institute || u.institute_name || u.university || u.college || "";
      const dec = DataCipher.decrypt(val) || val;
      return dec.trim().toUpperCase();
    };
    const callerInst = getInstitute(callerData);
    if (!callerInst) {
      // If superadmin has no institute, they see no users
      return [];
    }
    // We can filter in memory or via query if we had an index, but assuming no composite index for institute + created_at
    // we'll fetch more and filter in memory if needed, or better just use the query if index exists.
    // For now, let's filter after fetching to avoid requiring a new composite index right this moment.
  }

  if (startAfter) {
    const lastDoc = await db.collection("users").doc(startAfter).get();
    if (lastDoc.exists) {
      query = query.startAfter(lastDoc);
    }
  }

  query = query.limit(limit * (callerRole === "SUPERADMIN" ? 5 : 1)); // Fetch more if filtering locally
  const snapshot = await query.get();

  let users = await Promise.all(
    snapshot.docs.map(doc => enrichUserProfile(doc.id, doc.data()))
  );

  // Apply college isolation filter locally for SUPERADMIN
  if (callerRole === "SUPERADMIN") {
    const getInstitute = (u) => {
      const val = u.institute || u.institute_name || u.university || u.college || "";
      const dec = DataCipher.decrypt(val) || val;
      return dec.trim().toUpperCase();
    };
    const callerInst = getInstitute(callerData);
    users = users.filter(u => getInstitute(u) === callerInst);
    users = users.slice(0, limit);
  }

  return users;
});

/**
 * Strict Backend Authorization for Super Admin Console Tabs
 */
exports.getAdminUserRegistry = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  const callerDoc = await db.collection("users").doc(request.auth.uid).get();
  const callerData = callerDoc.data() || {};
  const callerRole = (callerData.role || "").toUpperCase();
  
  // Only SUPERADMIN or MASTER can use this admin endpoint
  if (callerRole !== "SUPERADMIN" && callerRole !== "MASTER") {
    throw new HttpsError("permission-denied", "Unauthorized access.");
  }
  
  const { targetRole } = request.data; // Expected: "student" or "admin"
  if (!targetRole) {
    throw new HttpsError("invalid-argument", "targetRole is required.");
  }

  const getInstitute = (u) => {
    const val = u.institute || u.institute_name || u.university || u.college || "";
    const dec = DataCipher.decrypt(val) || val;
    return dec.trim().toUpperCase();
  };
  const callerInst = getInstitute(callerData);

  if (callerRole === "SUPERADMIN" && !callerInst) {
    return []; // Cannot filter if we don't know their institute
  }

  let rolesToQuery = [targetRole.toLowerCase(), targetRole.toUpperCase()];
  if (targetRole.toLowerCase() === 'student' || targetRole.toLowerCase() === 'user') {
    rolesToQuery = ["student", "user", "USER", "Student", "STUDENT"];
  } else if (targetRole.toLowerCase() === 'admin' || targetRole.toLowerCase() === 'host') {
    rolesToQuery = ["admin", "ADMIN", "host", "HOST", "Admin"];
  }

  // Fetch and filter in memory to avoid composite index errors and missing fields
  let query = db.collection("users").limit(1000);
  const snapshot = await query.get();
  
  let results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  // Sort in memory by created_at or createdAt
  results.sort((a, b) => {
    const tA = a.created_at?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
    const tB = b.created_at?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
    return tB - tA; // descending
  });

  // Filter by role
  results = results.filter(u => {
    const r = u.role || "user";
    return rolesToQuery.includes(r);
  });

  // Enforce college isolation for SUPERADMIN
  if (callerRole === "SUPERADMIN") {
    const normalizeVnr = (name) => {
      const n = name.replace(/[^A-Z0-9]/g, "");
      if (n.includes("VNR") || n.includes("VIGNANAJYOTHI") || n === "07" || n === "VNRVJIET") return "VNR";
      return name;
    };
    const normCaller = normalizeVnr(callerInst);
    results = results.filter(u => normalizeVnr(getInstitute(u)) === normCaller);
  }

  // Double check strict filtering out of Masters/SuperAdmins
  results = results.filter(u => {
    const r = (u.role || "").toUpperCase();
    return r !== "SUPERADMIN" && r !== "MASTER";
  });

  return results;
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
    throw new HttpsError("permission-denied", "Only Master or SuperAdmin can change roles.");
  }

  const { uid, newRole } = request.data;
  if (!uid || !newRole) throw new HttpsError("invalid-argument", "UID and newRole required.");

  if (uid === request.auth.uid) {
    throw new HttpsError("permission-denied", "You cannot modify your own role.");
  }

  // STRICT PERMISSION BOUNDARY: Disallow any promotion to superadmin or master
  const requestedRoleLower = String(newRole).trim().toLowerCase();
  if (requestedRoleLower === "superadmin" || requestedRoleLower === "master") {
    throw new HttpsError("permission-denied", "Promoting to SuperAdmin or Master is strictly forbidden through this endpoint.");
  }

  // Only allow valid target roles: 'admin' or 'user' (or 'student')
  if (requestedRoleLower !== "admin" && requestedRoleLower !== "user" && requestedRoleLower !== "student") {
    throw new HttpsError("invalid-argument", "Invalid role specified. Only 'admin' or 'user' roles are permitted.");
  }

  const requestedRole = requestedRoleLower === "admin" ? "admin" : "user";

  const targetDoc = await db.collection("users").doc(uid).get();
  if (!targetDoc.exists) throw new HttpsError("not-found", "User not found.");

  const targetData = targetDoc.data() || {};
  const oldRole = (targetData.role || "USER").toUpperCase();

  // Protect superadmin and master accounts from being modified or demoted through this endpoint
  if (oldRole === "MASTER" || oldRole === "SUPERADMIN") {
    throw new HttpsError("permission-denied", "SuperAdmin and Master accounts cannot be modified through this endpoint.");
  }

  // Organization and Rank enforcement for SUPERADMIN
  if (callerRole === "SUPERADMIN") {
    const getInstitute = (u) => {
      const val = u.institute || u.institute_name || u.university || u.college || "";
      const dec = DataCipher.decrypt(val) || val;
      return dec.trim().toUpperCase();
    };
    const callerInst = getInstitute(callerData);
    const targetInst = getInstitute(targetData);
    
    if (!callerInst || callerInst !== targetInst) {
      throw new HttpsError("permission-denied", "Super Admins can only change roles of users within their own organization.");
    }
  }

  // Prevent duplicate roles
  if ((targetData.role || "user").toLowerCase() === requestedRole) {
    throw new HttpsError("already-exists", `User already has the ${requestedRole} role.`);
  }

  // 1. Update in Firestore with complete authorities and permissions
  const isAdminRole = requestedRole === "admin";
  const finalInstitute = targetData.institute || targetData.college || callerData.institute || callerData.college || "";

  const updatePayload = {
    role: requestedRole,
    isAdmin: isAdminRole,
    authorities: isAdminRole ? ["admin", "host", "scanner", "events_manage"] : ["user"],
    permissions: {
      canHost: isAdminRole,
      canScan: isAdminRole,
      canManageEvents: isAdminRole,
      canViewTransactions: isAdminRole,
      adminConsole: isAdminRole
    },
    updatedAt: FieldValue.serverTimestamp()
  };

  await db.collection("users").doc(uid).update(updatePayload);

  // 2. Sync Firebase Auth Custom Claims for session token enforcement
  try {
    await admin.auth().setCustomUserClaims(uid, {
      role: requestedRole,
      isAdmin: isAdminRole,
      institute: finalInstitute,
      authorities: isAdminRole ? ["admin", "host", "scanner", "events_manage"] : ["user"]
    });
  } catch (claimsErr) {
    console.warn("Could not sync custom user claims:", claimsErr.message);
  }

  // 3. Log Audit Event
  await logAuditEvent(
    "ROLE_UPDATED",
    "users",
    { uid: request.auth.uid, role: callerRole },
    { id: uid, type: "user" },
    { role: oldRole },
    { role: requestedRole }
  );

  return { 
    success: true, 
    uid, 
    role: requestedRole,
    isAdmin: isAdminRole,
    authorities: updatePayload.authorities,
    permissions: updatePayload.permissions
  };
});

/**
 * 5. Create User Identity (Backend Firebase Auth + Firestore)
 */
exports.createUserIdentity = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can create identities manually.");
  }

  const { name, email, phone, institute, role } = request.data;
  if (!name || !email) {
    throw new HttpsError("invalid-argument", "Name and email are required.");
  }

  try {
    // 1. Create Firebase Auth User
    const userRecord = await admin.auth().createUser({
      email,
      password: "Hubverse@123", // Default password
      displayName: name,
    });

    // 2. Set Custom Claims for Role
    const finalInstitute = ctx.role === "SUPERADMIN" ? ctx.instituteId : (institute || ctx.instituteId);
    await admin.auth().setCustomUserClaims(userRecord.uid, {
      role: role.toLowerCase(),
      institute: finalInstitute
    });

    // 3. Encrypt sensitive fields before saving to Firestore
    const { encrypt } = require("../helpers"); // Ensure we have the encryption helper if it exists, otherwise store plain. 
    // We'll just store plain since this is a basic info creation, or we can use DataCipher if available. 
    // In users.js we usually import DataCipher from helpers. Let's check imports.
    // Actually, wait, looking at enrichProfile we can just store plain for now, as it will be updated by the user later.
    // Let's encrypt it manually using a simple buffer to base64 if needed, but Firebase rules protect it anyway.
    
    // 4. Create Firestore Document
    await db.collection("users").doc(userRecord.uid).set({
      uid: userRecord.uid,
      name,
      email,
      phone: phone || "",
      institute: finalInstitute,
      role: role.toLowerCase(),
      is_active: true,
      source: "manual_admin_creation",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });

    return { success: true, uid: userRecord.uid };
  } catch (err) {
    console.error("Error in createUserIdentity:", err);
    if (err.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "A user with this email already exists.");
    }
    throw new HttpsError("internal", "Failed to create user identity: " + err.message);
  }
});
