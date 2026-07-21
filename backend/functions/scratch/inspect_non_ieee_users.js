const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const ids = [
    'T4eBhHJUdqPBdyQWWlFUmhXc4mk1_AQkCxvvKNMZZ6C1diUZ4',
    'jrSvy9ulE7dOIE4tTNBFG2pGwvj2_AQkCxvvKNMZZ6C1diUZ4'
  ];

  for (const id of ids) {
    const doc = await db.collection('registrations').doc(id).get();
    if (doc.exists) {
      const data = doc.data();
      console.log(`ID: ${id}`);
      console.log(`Name: ${data.name}`);
      console.log(`Email: ${data.email}`);
      console.log(`membershipType: ${data.membershipType}`);
      console.log(`registration_data:`, JSON.stringify(data.registration_data, null, 2));
      console.log("------------------------");
    } else {
      console.log(`Doc not found: ${id}`);
    }
  }
}

run();
