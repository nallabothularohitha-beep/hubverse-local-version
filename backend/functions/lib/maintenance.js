const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

exports.cleanupLocalhostUrls = onCall(async (request) => {
  // 🛡️ SECURITY: Only allow Master Admins to run this
  const callerUid = request.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Please login first.");
  }

  const userDoc = await admin.firestore().collection("users").doc(callerUid).get();
  const role = userDoc.data()?.role?.toLowerCase();
  if (role !== "master" && role !== "headadmin" && request.auth.token.email !== 'mrpk@ieee.org') {
    throw new HttpsError("permission-denied", "Only Head Admins can perform maintenance.");
  }

  const collections = ['events', 'fests', 'institutes', 'users'];
  let totalFixed = 0;
  const db = admin.firestore();

  for (const colName of collections) {
    const snap = await db.collection(colName).get();
    for (const doc of snap.docs) {
      const data = doc.data();
      let updated = false;
      const newData = { ...data };

      const checkAndFix = (obj) => {
        for (const key in obj) {
          if (typeof obj[key] === 'string' && (obj[key].includes("localhost:7870") || obj[key].includes("localhost:37857"))) {
            obj[key] = ""; // Clear broken URLs
            updated = true;
          } else if (typeof obj[key] === 'object' && obj[key] !== null) {
            checkAndFix(obj[key]);
          }
        }
      };

      checkAndFix(newData);
      if (updated) {
        await doc.ref.update(newData);
        totalFixed++;
      }
    }
  }

  return { success: true, fixedCount: totalFixed };
});
