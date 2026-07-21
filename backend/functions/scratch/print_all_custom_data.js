const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const eventId = 'AQkCxvvKNMZZ6C1diUZ4';
  const snap = await db.collection('registrations')
    .where('eventId', '==', eventId)
    .get();

  snap.forEach(doc => {
    const a = doc.data();
    console.log(`Name: ${a.name}, membershipType: ${a.membershipType}, customData:`, JSON.stringify(a.registration_data || {}));
  });
}

run();
