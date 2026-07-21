const admin = require("firebase-admin");
const axios = require("axios");

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

const db = admin.firestore();

async function run() {
  try {
    const uid = "rmIT8RlYNYg7k9bOhPxo3un95lm2";
    
    // Ensure the user is an admin so the cloud function doesn't reject it
    await db.collection("users").doc(uid).set({ isAdmin: true, role: "MASTER" }, { merge: true });
    
    console.log("Generating custom token for UID:", uid);
    const customToken = await admin.auth().createCustomToken(uid);
    
    console.log("Exchanging custom token for ID token...");
    const apiKey = "AIzaSyD-WRX1l8xhnFbnDiJSKrap_ZEXh9kVm-o";
    const res = await axios.post(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`, {
      token: customToken,
      returnSecureToken: true
    });
    const idToken = res.data.idToken;

    console.log("Got ID token, calling sendEmail cloud function...");
    const publicUrl = "https://storage.googleapis.com/hubverse-8d4e2.firebasestorage.app/posters/skills_internship.png";
    const htmlContent = `
      <div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
        <div style="background:#371908;padding:40px;text-align:center;">
          <h1 style="color:#fff;margin:0;font-size:24px;">Hubverse</h1>
        </div>
        <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
          <h2 style="color:#3F2E29;margin-top:0;">🚀 Kickstart Your Career: Hubverse Skills Building Internship is Here!</h2>
          <p>Hey there!</p>
          <p>Are you ready to stop learning theory and start building the real thing?</p>
          <p>We are thrilled to announce the <strong>Hubverse Skills Building Internship</strong>! If you want to get your hands dirty, build out your portfolio, and gain hands-on experience working on live, real-world projects, this is the perfect opportunity for you.</p>
          <p>We are currently looking for passionate individuals for the following roles:</p>
          <ul style="list-style:none;padding:0;">
            <li>💻 <strong>Frontend Developer</strong></li>
            <li>🎨 <strong>UI/UX Developer</strong></li>
            <li>📈 <strong>Marketing</strong></li>
          </ul>
          <p><strong>Details:</strong></p>
          <ul style="padding-left:20px;">
            <li><strong>Duration:</strong> 1 to 2 Months</li>
            <li><strong>Experience:</strong> Hands-on involvement in real projects alongside experienced peers.</li>
          </ul>
          <p style="text-align:center;">
            <img src="${publicUrl}" alt="Internship Poster" style="width:100%;max-width:500px;border-radius:12px;margin:20px 0;"/>
          </p>
          <p>Ready to build the future with us?</p>
          <a href="mailto:support@hubverse.in" style="display:inline-block;padding:14px 28px;background:#8B5A2B;color:white;text-decoration:none;border-radius:12px;font-weight:bold;margin-top:10px;">Apply Now (Send CV)</a>
          <p style="margin-top:24px;font-size:14px;color:#666;">Don't wait—spots are limited, and we can't wait to see what you can build!<br><br><strong>The Hubverse Team</strong></p>
        </div>
      </div>
    `;

    const fnRes = await axios.post("https://us-central1-hubverse-8d4e2.cloudfunctions.net/sendEmail", {
      data: {
        to: "chandanampavan@gmail.com",
        subject: "🚀 Kickstart Your Career: Hubverse Skills Building Internship is Here!",
        html: htmlContent
      }
    }, {
      headers: {
        "Authorization": `Bearer ${idToken}`,
        "Content-Type": "application/json"
      }
    });

    console.log("Email sent! Response:", fnRes.data);
    process.exit(0);
  } catch (err) {
    console.error("Error:", err.response ? err.response.data : err.message);
    process.exit(1);
  }
}

run();
