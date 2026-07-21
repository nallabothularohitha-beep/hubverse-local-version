const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  console.log("Searching registrations...");
  const regs = await db.collection('registrations').get();
  for (const doc of regs.docs) {
    const data = doc.data();
    const str = JSON.stringify(data);
    if (str.toUpperCase().includes('STUDENT STUDENT')) {
      console.log("MATCH IN REGISTRATION:", doc.id, data.membershipType || data.membership);
    }
  }

  console.log("Searching users...");
  const users = await db.collection('users').get();
  for (const doc of users.docs) {
    const data = doc.data();
    const str = JSON.stringify(data);
    if (str.toUpperCase().includes('STUDENT STUDENT')) {
      console.log("MATCH IN USER:", doc.id, data.name, data.email);
    }
  }
  
  console.log("Done.");
}

run();
