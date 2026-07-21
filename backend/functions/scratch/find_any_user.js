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
  const uids = ["n3sElapO5fYiX8aAefGsR4jmWhs1", "qGyLXQZhBhV84iIlUAZ7jgAvDl53"];
  for (const uid of uids) {
    const doc = await db.collection('users').doc(uid).get();
    if (doc.exists) {
      const data = doc.data();
      const dec = {
        id: doc.id,
        ...data,
        email: decrypt(data.email),
        name: decrypt(data.name),
        institute: decrypt(data.institute),
        roll_no: decrypt(data.roll_no),
        branch: decrypt(data.branch),
        year: decrypt(data.year)
      };
      console.log(`UID ${uid} FOUND:`, JSON.stringify(dec, null, 2));
    } else {
      console.log(`UID ${uid} NOT FOUND`);
    }
  }
}

run();
