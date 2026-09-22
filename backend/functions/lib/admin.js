/**
 * lib/admin.js
 * Admin Cloud Functions: Profile enrichment, user exploration, promotion, email dispatch.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const nodemailer = require("nodemailer");
const { db, checkIsAdmin, enrichUserProfile, getInstituteConfig } = require("./helpers");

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

// ─── Enrich Profile ────────────────────────────────────────────────

exports.enrichProfile = onCall({ secrets: ["DATA_ENCRYPTION_KEY"], cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in.");
  const uid = request.data?.uid || request.auth.uid;
  const userDoc = await db.collection('users').doc(uid).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "User not found.");
  return await enrichUserProfile(userDoc.id, userDoc.data());
});

// ─── Fetch Institute Config ────────────────────────────────────────

exports.fetchInstituteConfig = onCall({ secrets: ["DATA_ENCRYPTION_KEY"], cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in.");
  const { instituteId } = request.data || {};
  const config = await getInstituteConfig(instituteId || "1");
  if (!config) throw new HttpsError("not-found", "Config not found.");
  return config;
});

// ─── Send Email (Admin Only) ───────────────────────────────────────

exports.sendEmail = onCall({ secrets: ["EMAIL_PASS"], cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  // 🛡️ ADVERSARIAL FIX: Prevent Open Mail Relay
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) {
    throw new HttpsError("permission-denied", "Only administrators can send platform emails.");
  }

  const { to, subject, text, html } = request.data || {};
  if (!to || !subject) throw new HttpsError("invalid-argument", "Recipient and subject are required.");
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Hubverse Support" <${process.env.EMAIL_USER}>`,
    to, subject, text, html,
  });
  return { success: true };
});

// ─── Explore Users (Admin Only) ────────────────────────────────────

exports.exploreUsers = onCall({ secrets: ["DATA_ENCRYPTION_KEY"], cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  // 🛡️ ADVERSARIAL FIX: Prevent Mass PII Leak
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) {
    throw new HttpsError("permission-denied", "Unauthorized access to user database.");
  }

  const limitCount = request.data?.limit || 100;
  const snapshot = await db.collection('users').limit(limitCount).get();
  const safeUsers = await Promise.all(
    snapshot.docs.map(async (doc) => await enrichUserProfile(doc.id, doc.data()))
  );
  return safeUsers;
});

// ─── Admin Promotion (Secret-Based) ───────────────────────────────

exports.promoteAdmin = onCall({ cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { email, secret } = request.data || {};
  if (!email || !secret) {
    throw new HttpsError("invalid-argument", "Email and secret are required.");
  }
  
  // 🛡️ DOUBLE LOCK: Check caller role AND Secret
  const callerUid = request.auth.uid;
  const callerDoc = await db.collection('users').doc(callerUid).get();
  const callerRole = (callerDoc.data()?.role || "").toUpperCase();

  const envSecret = process.env.ADMIN_PROMOTION_SECRET || "fallback_only_if_not_set";
  
  if (secret !== envSecret || (callerRole !== "MASTER" && callerRole !== "HEADADMIN")) {
    console.warn("Unauthorized admin promotion attempt by:", callerUid, "for:", email);
    throw new HttpsError("permission-denied", "Only Head Admin or Master accounts can promote users using a valid secret.");
  }

  const snapshot = await db.collection('users').where('email', '==', email).limit(1).get();
  if (snapshot.empty) throw new HttpsError("not-found", "User not found.");
  
  const targetRole = (request.data?.role || "HOST").toUpperCase();
  const finalRole = ["ADMIN", "HOST"].includes(targetRole) ? targetRole : "HOST";

  await snapshot.docs[0].ref.update({ 
    role: finalRole, 
    isAdmin: finalRole === "ADMIN" || finalRole === "HOST" 
  });
  return { success: true, role: finalRole };
});

// ─── Decrypt Batch (Admin Only - High Security) ───────────────────

exports.decryptBatch = onCall({ secrets: ["DATA_ENCRYPTION_KEY"], cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");
  
  // 🛡️ ADVERSARIAL FIX: Prevent PII access by standard users
  const isAdmin = await checkIsAdmin(request.auth.uid);
  if (!isAdmin) {
    throw new HttpsError("permission-denied", "Unauthorized. Only administrators can decrypt identity data.");
  }

  const { tokens } = request.data || {};
  if (!Array.isArray(tokens)) throw new HttpsError("invalid-argument", "Tokens must be an array.");

  const { DataCipher } = require("./helpers");
  
  // Decrypt in parallel for performance
  const results = tokens.map(token => {
    if (!token) return "N/A";
    // If not encrypted, return as is (to avoid breaking unencrypted legacy data)
    if (typeof token === 'string' && (token.startsWith('v1:') || token.startsWith('v2:'))) {
        return DataCipher.decrypt(token);
    }
    return token;
  });

  return { results };
});
