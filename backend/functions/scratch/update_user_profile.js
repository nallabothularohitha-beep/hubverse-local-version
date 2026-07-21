const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const uid = "h3WxJR3WkYYfKXZaGi7hQPFYmh43";
  const userRef = db.collection('users').doc(uid);
  
  await userRef.update({
    setup_completed: false,
    profileComplete: false
  });
  
  console.log("Successfully set setup_completed and profileComplete to false for user: " + uid);
}

run();
