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
  const doc = await db.collection('events').doc(eventId).get();
  if (doc.exists) {
    const data = doc.data();
    console.log("EVENT TITLE:", data.title);
    console.log("MEMBERSHIP PRICING:", JSON.stringify(data.membershipPricing, null, 2));
    console.log("CONFIG PRICING:", JSON.stringify(data.config?.membershipPricing, null, 2));
  } else {
    console.log("Event not found");
  }
}

run();
