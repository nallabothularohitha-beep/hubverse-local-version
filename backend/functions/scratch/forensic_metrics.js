const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

function decrypt(token) {
  if (!token) return "";
  const tokenStr = String(token);
  if (!tokenStr.startsWith("v2:") || tokenStr.substring(3).includes(":")) return token;
  try {
    const scrambled = tokenStr.substring(3);
    const decoded = Buffer.from(scrambled, 'base64').toString('binary');
    const decrypted = Array.from(decoded)
        .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
        .join('');
    return decrypted;
  } catch (e) {
    return token;
  }
}

async function run() {
  const usersSnap = await db.collection('users').get();
  
  let totalUsers = 0;
  let legacyEmailDocs = 0;
  let migratedUsers = 0;
  let migratedWithBlankAcademic = 0;
  let allBlankAcademicButCompleted = 0;

  const legacyEmailKeys = [];
  const blankAcademicUsers = [];

  usersSnap.forEach(doc => {
    totalUsers++;
    const id = doc.id;
    const data = doc.data();

    // Check if document ID is an email (legacy ID format)
    if (id.includes('@')) {
      legacyEmailDocs++;
      legacyEmailKeys.push(id);
    }

    const isMigrated = !!data.profile_migrated;
    if (isMigrated) {
      migratedUsers++;
    }

    // Decrypt academic fields to check for blanks
    const inst = decrypt(data.institute || "");
    const roll = decrypt(data.roll_no || "");
    const branch = decrypt(data.branch || "");
    const year = decrypt(data.year || "");

    const hasBlankAcademic = !inst || inst.trim() === "" || inst.toLowerCase() === "other" || !roll || roll.trim() === "";

    if (data.setup_completed === true) {
      if (hasBlankAcademic) {
        allBlankAcademicButCompleted++;
        if (isMigrated) {
          migratedWithBlankAcademic++;
          blankAcademicUsers.push({
            id: id,
            email: decrypt(data.email),
            name: decrypt(data.name),
            institute: inst,
            roll_no: roll
          });
        }
      }
    }
  });

  console.log("=== FORENSIC METRICS ===");
  console.log(`Total documents in 'users' collection: ${totalUsers}`);
  console.log(`Legacy plain-email documents remaining (ID contains '@'): ${legacyEmailDocs}`);
  if (legacyEmailKeys.length > 0) {
    console.log(`- Sample legacy IDs:`, legacyEmailKeys.slice(0, 10));
  }
  console.log(`Users with 'profile_migrated: true': ${migratedUsers}`);
  console.log(`Users with 'setup_completed: true' AND blank academic fields: ${allBlankAcademicButCompleted}`);
  console.log(`Migrated users with 'setup_completed: true' AND blank academic fields: ${migratedWithBlankAcademic}`);
  console.log(`- Sample affected migrated users:`, JSON.stringify(blankAcademicUsers.slice(0, 10), null, 2));
}

run();
