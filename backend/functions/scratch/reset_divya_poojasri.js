const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const uids = ["n3sElapO5fYiX8aAefGsR4jmWhs1", "qGyLXQZhBhV84iIlUAZ7jgAvDl53"];
  for (const uid of uids) {
    const userRef = db.collection('users').doc(uid);
    await userRef.update({
      setup_completed: false,
      profileComplete: false
    });
    console.log(`Successfully reset setup_completed and profileComplete to false for UID: ${uid}`);
  }
}

run();
