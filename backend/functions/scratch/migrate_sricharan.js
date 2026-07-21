const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const oldUid = "GffzRGhKf8Q4gMMaHnhZaPtTmWC2";
  const newUid = "3hTofdpx3FXWfqAZv6dmdngCdCF3";
  const newEmail = "sricharan15ssharma@gmail.com";

  // 1. Move the user profile data
  const oldUserDoc = await db.collection('users').doc(oldUid).get();
  if (oldUserDoc.exists) {
    const data = oldUserDoc.data();
    data.email = newEmail;
    
    await db.collection('users').doc(newUid).set(data, { merge: true });
    console.log(`Copied profile data from ${oldUid} to ${newUid}`);
    
    // Optionally delete or disable old user doc so it doesn't conflict
    await db.collection('users').doc(oldUid).update({
      migratedTo: newUid,
      is_active: false
    });
    console.log(`Marked old user doc ${oldUid} as migrated`);
  }

  // 2. Move registrations to the new UID
  const regSnap = await db.collection('registrations').where('uid', '==', oldUid).get();
  for (const docSnap of regSnap.docs) {
    const regData = docSnap.data();
    regData.uid = newUid;
    regData.email = newEmail;
    
    if (regData.registration_data) {
      regData.registration_data.email = newEmail;
      regData.registration_data.uid = newUid;
    }

    // Since the document ID usually contains the UID (e.g. UID_EVENTID), we should create a new one and delete the old
    const eventId = regData.eventId;
    const newDocId = `${newUid}_${eventId}`;
    
    await db.collection('registrations').doc(newDocId).set(regData);
    await docSnap.ref.delete();
    
    console.log(`Moved registration for event ${eventId} to new UID ${newUid}`);
  }

  // 3. Move subcollection registrations if any
  const subRegSnap = await db.collection('users').doc(oldUid).collection('registrations').get();
  for (const docSnap of subRegSnap.docs) {
    const subData = docSnap.data();
    subData.uid = newUid;
    await db.collection('users').doc(newUid).collection('registrations').doc(docSnap.id).set(subData);
    await docSnap.ref.delete();
    console.log(`Moved subcollection registration ${docSnap.id} to new UID`);
  }

  console.log("Migration complete.");
}

run().catch(console.error);
