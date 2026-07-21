const admin = require("firebase-admin");
const path = require("path");
const serviceAccount = require("./hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json");

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: "hubverse-8d4e2.firebasestorage.app"
  });
}

const bucket = admin.storage().bucket();

async function setCors() {
  console.log("🛠️ Setting CORS for bucket:", bucket.name);
  await bucket.setCorsConfiguration([
    {
      origin: ["*"],
      method: ["GET", "PUT", "POST", "DELETE", "HEAD", "OPTIONS"],
      responseHeader: ["Content-Type", "Access-Control-Allow-Origin", "Authorization", "x-goog-resumable"],
      maxAgeSeconds: 3600
    }
  ]);
  console.log("✅ CORS Policy Applied successfully.");
}

setCors().catch(console.error);
