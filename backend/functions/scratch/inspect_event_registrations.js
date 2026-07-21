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

  console.log(`Found ${snap.size} registrations for event ${eventId}`);
  const list = [];
  snap.forEach(doc => {
    const data = doc.data();
    list.push({
      id: doc.id,
      name: data.name,
      email: data.email,
      membershipType: data.membershipType,
      basePrice: data.basePrice,
      finalPrice: data.finalPrice,
      registration_data: data.registration_data
    });
  });

  // Group by membershipType and price
  const groups = {};
  list.forEach(item => {
    const price = item.basePrice || item.finalPrice || 0;
    const type = item.membershipType || "Standard Public";
    const key = `${type}|${price}`;
    groups[key] = (groups[key] || 0) + 1;
  });

  console.log("Pricing Breakdown in DB:", JSON.stringify(groups, null, 2));
}

run();
