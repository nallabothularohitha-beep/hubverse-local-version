const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

function decrypt(token) {
  if (!token) return "";
  const tokenStr = String(token);
  if (!tokenStr.startsWith("v2:") || tokenStr.substring(3).includes(":")) return token;
  try {
    const scrambled = tokenStr.substring(3);
    const decoded = Buffer.from(scrambled, 'base64').toString('binary');
    const decrypted = Array.from(decoded)
        .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
        .join('');
    return decrypted;
  } catch (e) {
    return token;
  }
}

async function run() {
  const targetEmails = ["blessy_seelum@srmap.edu.in", "roi.p.nair@gmail.com"];
  
  // 1. Search in users collection
  const usersSnap = await db.collection('users').get();
  
  for (const emailStr of targetEmails) {
    let foundUid = null;
    usersSnap.forEach(doc => {
      const data = doc.data();
      const email = decrypt(data.email);
      if (email && email.toLowerCase() === emailStr.toLowerCase()) {
        foundUid = doc.id;
      }
    });

    if (foundUid) {
      console.log(`Found UID for ${emailStr}: ${foundUid}`);
      const userRef = db.collection('users').doc(foundUid);
      await userRef.update({
        setup_completed: false,
        profileComplete: false
      });
      console.log(`Successfully reset setup_completed and profileComplete to false for ${emailStr} (UID: ${foundUid})`);
    } else {
      console.log(`Could not find user with email: ${emailStr}`);
    }
  }
}

run();
