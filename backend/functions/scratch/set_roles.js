/**
 * set_roles.js
 * One-time script to assign roles to specific users in the live Firestore.
 * Runs against the PRODUCTION project (hubverse-8d4e2) using ADC.
 */

const admin = require('firebase-admin');

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: 'hubverse-8d4e2'
});

const db = admin.firestore();
const authAdmin = admin.auth();

const ASSIGNMENTS = [
  { email: 'nallabothularohitha@gmail.com', role: 'headadmin', isAdmin: true },
  { email: '24071a05t2@vnrvjiet.in',         role: 'superadmin', isAdmin: true },
  { email: 'rohithahubverse@gmail.com',       role: 'admin',      isAdmin: true },
];

async function setRole({ email, role, isAdmin }) {
  console.log(`\n🔍 Processing: ${email} → role: ${role}`);

  // 1. Lookup the user in Firebase Auth to get their UID
  let uid;
  try {
    const authUser = await authAdmin.getUserByEmail(email);
    uid = authUser.uid;
    console.log(`   ✅ Found in Auth — UID: ${uid}`);
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      console.warn(`   ⚠️  User NOT found in Firebase Auth (not signed up yet): ${email}`);
      console.log(`   📝  Creating a Firestore placeholder doc keyed by email...`);
      // Still create / update a doc in the users collection keyed by email
      // so that when they sign up, their role is ready.
      const placeholderRef = db.collection('pending_role_assignments').doc(email.toLowerCase());
      await placeholderRef.set({ email: email.toLowerCase(), role, isAdmin, setAt: new Date().toISOString() }, { merge: true });
      console.log(`   ✅  Pending role assignment saved for: ${email}`);
      return;
    }
    throw err;
  }

  // 2. Upsert the user's Firestore document
  const userRef = db.collection('users').doc(uid);
  await userRef.set(
    { role, isAdmin, email: email.toLowerCase(), updatedAt: new Date().toISOString() },
    { merge: true }
  );
  console.log(`   ✅  Firestore users/${uid} updated → role: ${role}, isAdmin: ${isAdmin}`);

  // 3. Set Firebase Auth Custom Claims (optional belt-and-suspenders)
  try {
    await authAdmin.setCustomUserClaims(uid, { role, isAdmin });
    console.log(`   ✅  Custom claims set on Auth user`);
  } catch (claimErr) {
    console.warn(`   ⚠️  Could not set custom claims (non-fatal): ${claimErr.message}`);
  }
}

async function main() {
  console.log('🚀 Setting roles on production Firestore (hubverse-8d4e2)...\n');
  for (const assignment of ASSIGNMENTS) {
    await setRole(assignment);
  }
  console.log('\n🎉 All done! Roles assigned successfully.');
  process.exit(0);
}

main().catch((err) => {
  console.error('\n❌ Fatal error:', err);
  process.exit(1);
});
