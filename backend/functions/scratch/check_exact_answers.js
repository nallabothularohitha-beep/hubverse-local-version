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
  const eventId = 'AQkCxvvKNMZZ6C1diUZ4';
  const snap = await db.collection('registrations')
    .where('eventId', '==', eventId)
    .get();

  const answers = {};
  snap.forEach(doc => {
    const data = doc.data();
    const isPaid = data.paid || data.status === 'approved' || data.paymentStatus === 'Success' || data.paymentStatus === 'cash';
    if (isPaid) {
      const qVal = data.registration_data?.custom_1778473220117;
      if (qVal) {
        const decrypted = decrypt(qVal);
        answers[decrypted] = (answers[decrypted] || 0) + 1;
      }
    }
  });

  console.log("EXACT DECRYPTED dropdown answers (PAID):", JSON.stringify(answers, null, 2));
}

run();
