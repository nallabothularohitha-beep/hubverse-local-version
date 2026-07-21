const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();
const auth = admin.auth();

async function run() {
  const oldEmail = "sricharan15leo@gmail.com";
  const newEmail = "sricharan15ssharma@gmail.com";
  
  let uid = null;
  try {
    const userRecord = await auth.getUserByEmail(oldEmail);
    uid = userRecord.uid;
    console.log(`Found user in Auth: ${uid}`);
    
    await auth.updateUser(uid, { email: newEmail });
    console.log(`Auth email updated to ${newEmail}`);
  } catch (err) {
    console.error("Auth update error or user not found by old email:", err.message);
    try {
      const userRecordNew = await auth.getUserByEmail(newEmail);
      uid = userRecordNew.uid;
      console.log(`User already has new email in Auth: ${uid}`);
    } catch (e) {
      console.error("User not found by new email either.");
      return;
    }
  }

  const usersSnap = await db.collection('users').where('email', '==', oldEmail).get();
  if (!usersSnap.empty) {
    for (const doc of usersSnap.docs) {
      await doc.ref.update({ email: newEmail });
      console.log(`Updated email in users doc: ${doc.id}`);
    }
  } else {
    if (uid) {
      const userDoc = await db.collection('users').doc(uid).get();
      if (userDoc.exists) {
        await userDoc.ref.update({ email: newEmail });
        console.log(`Updated email in users doc (by uid): ${uid}`);
      }
    }
  }
  
  const regSnap = await db.collection('registrations').where('email', '==', oldEmail).get();
  let count = 0;
  for (const doc of regSnap.docs) {
    const data = doc.data();
    const updatePayload = { email: newEmail };
    if (data.registration_data && data.registration_data.email === oldEmail) {
      const updatedRegData = { ...data.registration_data, email: newEmail };
      updatePayload.registration_data = updatedRegData;
    }
    await doc.ref.update(updatePayload);
    count++;
    console.log(`Updated registration: ${doc.id}`);
  }
  console.log(`Updated ${count} registration documents.`);

  if (uid) {
    const subRegSnap = await db.collection('users').doc(uid).collection('registrations').get();
    let subCount = 0;
    for (const doc of subRegSnap.docs) {
      const data = doc.data();
      if (data.email === oldEmail) {
        await doc.ref.update({ email: newEmail });
        subCount++;
      }
    }
    console.log(`Updated ${subCount} subcollection registration documents.`);
  }

  console.log("Process complete.");
}

run();
