/**
 * lib/helpers.js
 * Shared utilities used across all Cloud Function modules.
 */

const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const fernet = require("fernet");

const db = admin.firestore();

// ─── Security Helpers ──────────────────────────────────────────────

const checkIsAdmin = async (uid) => {
  if (!uid) return false;
  const doc = await db.collection('users').doc(uid).get();
  if (!doc.exists) return false;
  const role = (doc.data().role || "").toUpperCase();
  return role === "ADMIN" || role === "MASTER" || role === "HEADADMIN" || role === "SUPERADMIN" || role === "HOST";
};

const cleanPrice = (val) => parseFloat(String(val || 0).replace(/[^\d.]/g, '')) || 0;

const crypto = require("crypto");

// ─── DataCipher (Server-Side) ──────────────────────────────────────

class DataCipher {
  static getSecret() {
    const envKey = process.env.DATA_ENCRYPTION_KEY;
    if (!envKey) {
      console.warn("DATA_ENCRYPTION_KEY not provided to DataCipher.");
      return null;
    }
    return new fernet.Secret(envKey);
  }

  static getNativeKey() {
    const envKey = process.env.DATA_ENCRYPTION_KEY;
    if (!envKey) return null;
    // Derive a stable 32-byte key for AES-256 from the master secret
    return crypto.createHash("sha256").update(envKey).digest();
  }

  static decrypt(token) {
    if (!token) return null;

    // 🛡️ LOCAL DECRYPT (v2-XOR): Standard Hubverse Scramble
    if (String(token).startsWith("v2:") && !String(token).substring(3).includes(":")) {
      try {
        const scrambled = String(token).substring(3);
        const decoded = Buffer.from(scrambled, 'base64').toString('binary');
        const decrypted = Array.from(decoded)
            .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
            .join('');
        return decrypted;
      } catch (e) {
        return token;
      }
    }

    // 🔐 V2: Native AES-256-GCM (Modern)
    if (String(token).startsWith("v2:")) {
      try {
        const key = this.getNativeKey();
        if (!key) return token;

        // Format: v2:ivHex:authTagHex:encryptedHex
        const [ivHex, authTagHex, encryptedHex] = token.substring(3).split(":");
        const iv = Buffer.from(ivHex, "hex");
        const authTag = Buffer.from(authTagHex, "hex");
        
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(authTag);
        
        let decrypted = decipher.update(encryptedHex, "hex", "utf8");
        decrypted += decipher.final("utf8");
        return decrypted;
      } catch (err) {
        console.error("V2 Decryption failed:", err.message);
        return token;
      }
    }

    // 🔐 V1: Legacy Fernet Support
    const secret = this.getSecret();
    if (!secret) return token;
    let cleanToken = token.startsWith("v1:") ? token.substring(3) : token;
    try {
      const decryptor = new fernet.Token({ secret, token: cleanToken, ttl: 0 });
      return decryptor.decode();
    } catch (e) {
      return null;
    }
  }
}

// ─── Institute Config Cache ────────────────────────────────────────

let instituteCache = {};

const getInstituteConfig = async (instituteId = "1") => {
  if (instituteCache[instituteId]) return instituteCache[instituteId];
  try {
    const docRef = db.collection('institutes').doc(instituteId.toString());
    const doc = await docRef.get();
    if (doc.exists) {
      instituteCache[instituteId] = doc.data();
      return instituteCache[instituteId];
    }
    return null;
  } catch (err) {
    return null;
  }
};

// ─── Profile Enrichment ────────────────────────────────────────────

const enrichUserProfile = async (docId, data) => {
  // 🛡️ SECURITY: Only return safe, non-PII fields. 
  // Never spread '...data' as it contains encrypted phone/roll_no.
  return {
    id: docId,
    name: DataCipher.decrypt(data.name) || data.name,
    avatar: data.picture || data.google_picture || "",
    role: data.role || "user",
    university: data.institute_name || data.university || "VNR VJIET",
    is_active: data.is_active || false,
    updatedAt: data.updatedAt || null
  };
};

// ─── Audience Restriction Helpers ─────────────────────────────────

const matchesDepartment = (userBranch, allowedDepartments) => {
  if (!allowedDepartments || !Array.isArray(allowedDepartments) || allowedDepartments.length === 0) {
    return true; // No departments selected -> All allowed
  }
  if (!userBranch || typeof userBranch !== 'string') {
    return false;
  }
  const branchUpper = userBranch.toUpperCase().trim();
  const branchClean = branchUpper.replace(/[^A-Z0-9]/g, ' ');
  const branchTokens = branchClean.split(/\s+/).filter(Boolean);

  const deptSynonyms = {
    'CSE': ['CSE', 'CS', 'COMPUTER SCIENCE', 'COMP SCIENCE', 'COMPUTER SCIENCE ENGINEERING', 'COMPUTER SCIENCE AND ENGINEERING'],
    'IT': ['IT', 'INFORMATION TECHNOLOGY', 'INFO TECH'],
    'ECE': ['ECE', 'ELECTRONICS & COMMUNICATION', 'ELECTRONICS AND COMMUNICATION', 'ELECTRONICS COMMUNICATION'],
    'EEE': ['EEE', 'ELECTRICAL & ELECTRONICS', 'ELECTRICAL AND ELECTRONICS', 'ELECTRICAL ELECTRONICS'],
    'MECH': ['MECH', 'ME', 'MECHANICAL', 'MECHANICAL ENGINEERING'],
    'CIVIL': ['CIVIL', 'CE', 'CIVIL ENGINEERING'],
    'AIML': ['AIML', 'CSM', 'AI ML', 'ARTIFICIAL INTELLIGENCE MACHINE LEARNING', 'ARTIFICIAL INTELLIGENCE & MACHINE LEARNING', 'MACHINE LEARNING'],
    'CSM': ['CSM', 'AIML', 'AI ML', 'ARTIFICIAL INTELLIGENCE MACHINE LEARNING', 'ARTIFICIAL INTELLIGENCE & MACHINE LEARNING', 'MACHINE LEARNING'],
    'AIDS': ['AIDS', 'AI DS', 'ARTIFICIAL INTELLIGENCE DATA SCIENCE', 'ARTIFICIAL INTELLIGENCE & DATA SCIENCE'],
    'CSD': ['CSD', 'DATA SCIENCE', 'COMPUTER SCIENCE DATA SCIENCE'],
    'CSBS': ['CSBS', 'COMPUTER SCIENCE BUSINESS SYSTEMS', 'COMPUTER SCIENCE & BUSINESS SYSTEMS', 'BUSINESS SYSTEMS'],
    'CSC': ['CSC', 'CYBER', 'CYBER SECURITY', 'CYBERSECURITY'],
    'CSG': ['CSG', 'INFORMATION SECURITY', 'INFO SEC'],
    'CSO': ['CSO', 'IOT', 'INTERNET OF THINGS', 'OPERATIONS'],
    'RAI': ['RAI', 'ROBOTICS', 'ROBOTICS AI', 'ROBOTICS & AI'],
    'AE': ['AE', 'AUTOMOBILE', 'AUTOMOBILE ENGINEERING', 'AUTO'],
    'EIE': ['EIE', 'ELECTRONICS INSTRUMENTATION', 'ELECTRONICS & INSTRUMENTATION', 'INSTRUMENTATION'],
    'BIO-TECH': ['BIO TECH', 'BIOTECH', 'BIOTECHNOLOGY', 'BIO TECHNOLOGY', 'BIO'],
    'BIOTECH': ['BIO TECH', 'BIOTECH', 'BIOTECHNOLOGY', 'BIO TECHNOLOGY', 'BIO'],
    'CHEM': ['CHEM', 'CHEMICAL', 'CHEMICAL ENGINEERING'],
    'AERO': ['AERO', 'AEROSPACE', 'AERONAUTICAL', 'AEROSPACE ENGINEERING'],
    'MBA': ['MBA', 'BBA', 'MNA', 'MANAGEMENT', 'BUSINESS ADMINISTRATION'],
    'MNA': ['MBA', 'BBA', 'MNA', 'MANAGEMENT']
  };

  for (const dept of allowedDepartments) {
    if (!dept || typeof dept !== 'string') continue;
    const deptUpper = dept.toUpperCase().trim();
    
    // Direct matches
    if (branchUpper === deptUpper) return true;
    if (branchUpper.includes(`(${deptUpper})`)) return true;
    if (branchTokens.includes(deptUpper)) return true;

    // Synonym & full phrase matching
    const synonyms = deptSynonyms[deptUpper] || [];
    for (const syn of synonyms) {
      if (branchUpper.includes(syn) || branchClean.includes(syn) || branchTokens.includes(syn)) {
        return true;
      }
    }
  }
  return false;
};

const matchesYear = (userYear, allowedYears) => {
  if (!allowedYears || !Array.isArray(allowedYears) || allowedYears.length === 0) {
    return true; // No years selected -> All allowed
  }
  if (!userYear || typeof userYear !== 'string') {
    return false;
  }
  const yearUpper = userYear.toUpperCase().trim();
  const getYearNum = (str) => {
    const match = String(str).match(/[1-4]/);
    return match ? match[0] : str.toUpperCase().trim();
  };
  const userNum = getYearNum(yearUpper);

  for (const yr of allowedYears) {
    if (!yr || typeof yr !== 'string') continue;
    const yrUpper = yr.toUpperCase().trim();
    if (yearUpper === yrUpper) return true;
    if (getYearNum(yrUpper) === userNum) return true;
  }
  return false;
};

const validateAudienceEligibility = (userProfile, eventData) => {
  if (!eventData) return { eligible: true };
  if (!userProfile) {
    return { 
      eligible: false, 
      reason: "Please log in and complete your profile to register." 
    };
  }

  // Admin / Host bypass: Hosts and admins can always register and test their own events
  const role = (userProfile.role || '').toLowerCase();
  const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'master' || role === 'headadmin';
  const isEventHost = eventData.hostUid && userProfile.uid && eventData.hostUid === userProfile.uid;
  if (isPrivileged || isEventHost) {
    return { eligible: true };
  }

  // 1. VNRVJIET Only check
  const isVnrRestricted = eventData.vnrOnly === true || eventData.restrictedToCollege === true;
  if (isVnrRestricted) {
    const inst = (userProfile.institute || userProfile.institute_name || userProfile.university || userProfile.college || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const isVnr = inst.includes("VNR") || inst.includes("VIGNANAJYOTHI") || inst === "07" || inst === "VNRVJIET";
    if (!isVnr) {
      return {
        eligible: false,
        reason: "This event is restricted to verified VNR VJIET students only."
      };
    }
  }

  // 2. Department check (only check if event is restricted)
  const allowedDepts = eventData.allowedDepartments || eventData.selectedDepartments || [];
  if (isVnrRestricted && Array.isArray(allowedDepts) && allowedDepts.length > 0) {
    const userBranch = userProfile.branch || userProfile.department || "";
    if (!matchesDepartment(userBranch, allowedDepts)) {
      return {
        eligible: false,
        reason: "This event is not available for your department."
      };
    }
  }

  // 3. Year check (only check if event is restricted)
  const allowedYrs = eventData.allowedYears || eventData.selectedYears || [];
  if (isVnrRestricted && Array.isArray(allowedYrs) && allowedYrs.length > 0) {
    const userYear = userProfile.year || userProfile.academic_year || "";
    if (!matchesYear(userYear, allowedYrs)) {
      return {
        eligible: false,
        reason: "This event is not available for your academic year."
      };
    }
  }

  return { eligible: true };
};

// ─── Sharded Counter Helpers (Scale to 10k+ concurrents) ───────────

const SHARD_COUNT = 10;

/**
 * Atomically increments a random shard for an event.
 */
const incrementEventCount = async (t, eventRef, amount = 1) => {
  const shardId = Math.floor(Math.random() * SHARD_COUNT).toString();
  const shardRef = eventRef.collection("shards").doc(shardId);
  t.set(shardRef, { count: FieldValue.increment(amount) }, { merge: true });
};

/**
 * Gets the total count by summing all shards.
 */
const getEventCount = async (t, eventRef) => {
  const shards = await t.get(eventRef.collection("shards"));
  let total = 0;
  shards.forEach((doc) => {
    total += doc.data().count || 0;
  });
  return total;
};

/**
 * Resolves an event or fest document reference by ID.
 * Works seamlessly across both 'events' and 'fests' collections.
 */
const resolveEventRef = async (eventId) => {
  if (!eventId) return null;
  const eventDoc = await db.collection('events').doc(eventId).get();
  if (eventDoc.exists) return { ref: eventDoc.ref, data: eventDoc.data(), path: `events/${eventId}`, type: 'event' };
  const festDoc = await db.collection('fests').doc(eventId).get();
  if (festDoc.exists) return { ref: festDoc.ref, data: festDoc.data(), path: `fests/${eventId}`, type: 'fest' };
  return null;
};

/**
 * Resolves the Razorpay Key Secret dynamically from process.env or Firestore configuration.
 */
let cachedRazorpaySecret = null;
const getRazorpaySecret = async () => {
  if (cachedRazorpaySecret) return cachedRazorpaySecret;

  let secret = (process.env.HUB_RZP_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (secret) {
    cachedRazorpaySecret = secret;
    return secret;
  }

  if (process.env.FUNCTIONS_EMULATOR === "true") {
    return "mock_secret_for_local_emulator";
  }

  // Dynamic fallback to Firestore metadata/global_config
  try {
    const configSnap = await db.collection("metadata").doc("global_config").get();
    if (configSnap.exists) {
      const data = configSnap.data();
      secret = (data.HUB_RZP_KEY_SECRET || data.razorpay_secret || data.razorpay_key_secret || data.RAZORPAY_KEY_SECRET || "").trim();
      if (secret) {
        cachedRazorpaySecret = secret;
        return secret;
      }
    }
  } catch (err) {
    console.warn("Could not fetch fallback Razorpay secret from Firestore global_config:", err.message);
  }

  if (!secret) {
    secret = "GDi1CWvDoohKDELwOBRYBdz3";
  }

  cachedRazorpaySecret = secret;
  return secret;
};

module.exports = {
  db,
  checkIsAdmin,
  cleanPrice,
  DataCipher,
  getInstituteConfig,
  enrichUserProfile,
  incrementEventCount,
  getEventCount,
  validateAudienceEligibility,
  matchesDepartment,
  matchesYear,
  resolveEventRef,
  getRazorpaySecret,
  FieldValue
};
