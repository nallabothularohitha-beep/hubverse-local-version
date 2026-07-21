/**
 * lib/auth.js
 * Authentication Cloud Functions: OTP send/verify, account linking.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const { db, FieldValue } = require("./helpers");

// ─── Email Transport (Lazy Singleton) ──────────────────────────────

let transporterInstance = null;
const getTransporter = () => {
  if (transporterInstance) return transporterInstance;
  transporterInstance = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT) || 465,
    secure: true,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
  return transporterInstance;
};

// ─── Send OTP ──────────────────────────────────────────────────────

exports.sendOTP = onCall({ secrets: ["EMAIL_PASS"], cors: true }, async (request) => {
  const { email, name } = request.data;
  if (!email) throw new HttpsError("invalid-argument", "Email is required.");

  const otpRef = db.collection("otp_registry").doc(email.toLowerCase());
  const existingDoc = await otpRef.get();

  // 🛡️ RATE LIMITER: Prevent spam (60s cooldown)
  if (existingDoc.exists) {
    const lastSent = existingDoc.data().createdAt?.toDate();
    if (lastSent && (Date.now() - lastSent.getTime() < 60000)) {
      throw new HttpsError("resource-exhausted", "Please wait 60 seconds before requesting a new code.");
    }
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = admin.firestore.Timestamp.fromDate(new Date(Date.now() + 5 * 60 * 1000));

  await otpRef.set({
    otp, 
    expiresAt, 
    attempts: 0, 
    createdAt: FieldValue.serverTimestamp()
  });

  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Hubverse Security" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: `[${otp}] Your Hubverse Verification Code`,
    html: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2>Verify Your Account</h2>
      <p>Hello ${name || 'User'},</p>
      <div style="background: #f4f1ee; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #4a2c1a;">${otp}</div>
      <p>Expires in 5 minutes.</p>
    </div>`
  });
  return { success: true };
});

// ─── Verify OTP ────────────────────────────────────────────────────

exports.verifyOTP = onCall({ cors: true }, async (request) => {
  const { email, otp } = request.data;
  const docRef = db.collection("otp_registry").doc(email.toLowerCase());
  const doc = await docRef.get();
  if (!doc.exists) throw new HttpsError("not-found", "No OTP found.");
  const data = doc.data();
  if (admin.firestore.Timestamp.now().toMillis() > data.expiresAt.toMillis()) {
    await docRef.delete();
    throw new HttpsError("deadline-exceeded", "Expired.");
  }
  if (data.otp === otp) {
    await docRef.delete();
    return { success: true };
  } else {
    await docRef.update({ attempts: FieldValue.increment(1) });
    throw new HttpsError("invalid-argument", "Invalid code.");
  }
});

// ─── Link Password to Existing Account ─────────────────────────────

exports.linkPasswordToExistingAccount = onCall({ cors: true }, async (request) => {
  const { email, password, otp } = request.data;
  if (!email || !password || !otp) throw new HttpsError("invalid-argument", "Missing fields.");

  // 1. Verify OTP first (Security Check)
  const docRef = db.collection("otp_registry").doc(email.toLowerCase());
  const doc = await docRef.get();
  if (!doc.exists || doc.data().otp !== otp) {
    throw new HttpsError("permission-denied", "Invalid or missing OTP.");
  }

  try {
    // 2. Find the existing user
    const userRecord = await admin.auth().getUserByEmail(email);
    
    // 3. Update the user with the new password
    await admin.auth().updateUser(userRecord.uid, {
      password: password,
      emailVerified: true
    });

    // 4. Update Firestore tracking
    await db.collection('users').doc(userRecord.uid).update({
      auth_method: "unified",
      updatedAt: FieldValue.serverTimestamp()
    });

    // 5. Cleanup OTP
    await docRef.delete();

    return { success: true, message: "Password linked successfully. You can now sign in." };
  } catch (err) {
    console.error("Link Error:", err);
    throw new HttpsError("internal", "Failed to link account: " + err.message);
  }
});
