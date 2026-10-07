const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: "hubverse-8d4e2"
  });
}

const db = admin.firestore();

function decrypt(token) {
  if (!token) return "";
  const tokenStr = String(token);
  if (tokenStr.startsWith("v2:") && !tokenStr.substring(3).includes(":")) {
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
  return token;
}

function decryptObject(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const res = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string") {
      res[k] = decrypt(v);
    } else if (typeof v === "object" && v !== null) {
      res[k] = decryptObject(v);
    } else {
      res[k] = v;
    }
  }
  return res;
}

async function run() {
  const targetEmail = "sairamraopolsani@gmail.com";
  console.log(`\n=================== SEARCH FOR ${targetEmail} ===================\n`);

  // 1. Check all users
  console.log("Searching 'users' collection...");
  const usersSnap = await db.collection("users").get();
  let foundUsers = [];
  usersSnap.docs.forEach(doc => {
    const raw = doc.data();
    const decEmail = decrypt(raw.email);
    if (
      (raw.email && raw.email.toLowerCase().includes("sairam")) ||
      (decEmail && decEmail.toLowerCase().includes("sairam")) ||
      (raw.email && raw.email.toLowerCase().includes("polsani")) ||
      (decEmail && decEmail.toLowerCase().includes("polsani"))
    ) {
      foundUsers.push({
        id: doc.id,
        raw,
        decrypted: decryptObject(raw)
      });
    }
  });
  console.log(`Found ${foundUsers.length} user(s):`);
  console.log(JSON.stringify(foundUsers, null, 2));

  // 2. Check registrations
  console.log("\nSearching 'registrations' collection...");
  const regSnap = await db.collection("registrations").get();
  let foundRegs = [];
  regSnap.docs.forEach(doc => {
    const raw = doc.data();
    const decEmail = decrypt(raw.email || raw.userEmail);
    const rawEmail = (raw.email || raw.userEmail || "");
    const rawName = (raw.name || raw.userName || raw.fullName || "");
    const decName = decrypt(rawName);
    
    if (
      rawEmail.toLowerCase().includes("sairam") ||
      rawEmail.toLowerCase().includes("polsani") ||
      decEmail.toLowerCase().includes("sairam") ||
      decEmail.toLowerCase().includes("polsani") ||
      rawName.toLowerCase().includes("sairam") ||
      rawName.toLowerCase().includes("polsani") ||
      decName.toLowerCase().includes("sairam") ||
      decName.toLowerCase().includes("polsani") ||
      (foundUsers.length > 0 && (raw.userId === foundUsers[0].id || raw.uid === foundUsers[0].id))
    ) {
      foundRegs.push({
        id: doc.id,
        raw,
        decrypted: decryptObject(raw)
      });
    }
  });
  console.log(`Found ${foundRegs.length} registration(s):`);
  console.log(JSON.stringify(foundRegs, null, 2));

  process.exit(0);
}

run().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
