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
  const snap = await db.collection('registrations').get();
  let found = [];
  snap.forEach(doc => {
    const data = doc.data();
    const email = decrypt(data.email || data.registration_data?.email);
    if (email && email.toLowerCase() === 'prasanna.yeluri@gmail.com') {
      const dec = {
        id: doc.id,
        ...data,
        email: email,
        name: decrypt(data.name || data.registration_data?.name),
        phone: decrypt(data.phone || data.registration_data?.phone),
        membershipType: decrypt(data.membershipType),
        registration_data: {}
      };
      if (data.registration_data) {
        for (const [k, v] of Object.entries(data.registration_data)) {
          dec.registration_data[k] = decrypt(v);
        }
      }
      found.push(dec);
    }
  });

  console.log("FOUND REGISTRATIONS:", JSON.stringify(found, null, 2));
}

run();
