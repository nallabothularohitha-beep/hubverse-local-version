const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const snap = await db.collection('registrations')
    .where('eventId', '==', 'AQkCxvvKNMZZ6C1diUZ4')
    .get();

  let recoveredCount = 0;
  snap.forEach(doc => {
    const data = doc.data();
    if (data.recoveredBy) {
      recoveredCount++;
      console.log(`Recovered User: ${data.name || 'Unknown'} (UID: ${data.uid}) - Recovered by: ${data.recoveredBy}`);
      console.log(`- registration_data:`, JSON.stringify(data.registration_data || {}, null, 2));
    }
  });

  console.log(`\nTotal recovered registrations: ${recoveredCount}`);
}

run();
