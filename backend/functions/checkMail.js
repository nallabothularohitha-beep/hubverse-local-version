const admin = require("firebase-admin");

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

const db = admin.firestore();

async function checkMail() {
  const snapshot = await db.collection("mail").where("to", "==", "chandanampavan@gmail.com").get();
  
  if (snapshot.empty) {
    console.log("No mail found in collection for this email.");
  } else {
    snapshot.forEach(doc => {
      console.log("Mail doc ID:", doc.id);
      console.log("Delivery info:", doc.data().delivery);
    });
  }
}

checkMail().catch(console.error);
