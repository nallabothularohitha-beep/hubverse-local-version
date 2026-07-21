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
  const emails = ["242ta04093@ashokacollege.in", "poojasribalaga@gmail.com"];
  
  // 1. Check registrations
  const regsSnap = await db.collection('registrations')
    .where('eventId', '==', 'AQkCxvvKNMZZ6C1diUZ4')
    .get();

  console.log("=== REGISTRATIONS ===");
  regsSnap.forEach(doc => {
    const data = doc.data();
    const email = decrypt(data.email || data.registration_data?.email);
    if (email && emails.some(e => e.toLowerCase() === email.toLowerCase())) {
      const dec = {
        id: doc.id,
        ...data,
        email,
        name: decrypt(data.name || data.registration_data?.name),
        institute: decrypt(data.institute || data.registration_data?.institute),
        roll_no: decrypt(data.roll_no || data.registration_data?.roll_no),
        branch: decrypt(data.branch || data.registration_data?.branch),
        year: decrypt(data.year || data.registration_data?.year)
      };
      console.log(JSON.stringify(dec, null, 2));
    }
  });

  // 2. Check users
  console.log("\n=== USERS ===");
  const usersSnap = await db.collection('users').get();
  usersSnap.forEach(doc => {
    const data = doc.data();
    const email = decrypt(data.email);
    if (email && emails.some(e => e.toLowerCase() === email.toLowerCase())) {
      const dec = {
        id: doc.id,
        ...data,
        email,
        name: decrypt(data.name),
        institute: decrypt(data.institute),
        roll_no: decrypt(data.roll_no),
        branch: decrypt(data.branch),
        year: decrypt(data.year)
      };
      console.log(JSON.stringify(dec, null, 2));
    }
  });
}

run();
