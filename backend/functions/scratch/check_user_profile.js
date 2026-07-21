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
  const userDoc = await db.collection('users').doc(uid).get();
  if (userDoc.exists) {
    console.log("USER DATA:", JSON.stringify(userDoc.data(), null, 2));
  } else {
    console.log("User doc not found!");
  }
}

run();
