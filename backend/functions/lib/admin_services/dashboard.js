const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin } = require("../helpers");

/**
 * Fetch top-level dashboard statistics (using metadata cache in production, but computing for fallback)
 */
exports.getDashboardStats = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  // Check cached stats first
  const statsDoc = await db.collection("metadata").doc("dashboardStats").get();
  if (statsDoc.exists && !request.data?.forceRefresh) {
    return statsDoc.data();
  }

  // Fallback calculation if cache missing
  const [usersSnap, eventsSnap, festsSnap, institutesSnap, regsSnap] = await Promise.all([
    db.collection("users").count().get(),
    db.collection("events").count().get(),
    db.collection("fests").count().get(),
    db.collection("institutes").count().get(),
    db.collection("registrations").count().get()
  ]);

  const stats = {
    totalUsers: usersSnap.data().count,
    totalEvents: eventsSnap.data().count + festsSnap.data().count,
    totalInstitutes: institutesSnap.data().count,
    totalRegistrations: regsSnap.data().count,
    totalRevenue: 0, // This needs proper revenue aggregation
    lastUpdated: new Date().toISOString()
  };

  // Cache it
  await db.collection("metadata").doc("dashboardStats").set(stats, { merge: true });

  return stats;
});

/**
 * Fetch recent activity feed
 */
exports.getActivityFeed = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) throw new HttpsError("permission-denied", "Unauthorized.");

  const limitCount = request.data?.limit || 20;
  const snapshot = await db.collection("audit_logs")
    .orderBy("timestamp", "desc")
    .limit(limitCount)
    .get();

  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
});
