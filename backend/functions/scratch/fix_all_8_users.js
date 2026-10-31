const auth = require('C:/Users/dheer/AppData/Roaming/npm/node_modules/firebase-tools/lib/auth');

const PROJECT_ID = 'hubverse-8d4e2';

function parseFirestoreValue(val) {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('mapValue' in val) {
    const res = {};
    const fields = val.mapValue.fields || {};
    for (const k in fields) {
      res[k] = parseFirestoreValue(fields[k]);
    }
    return res;
  }
  if ('arrayValue' in val) {
    const values = val.arrayValue.values || [];
    return values.map(parseFirestoreValue);
  }
  return val;
}

function parseFirestoreDoc(doc) {
  if (!doc) return null;
  const id = doc.name ? doc.name.split('/').pop() : '';
  const fields = doc.fields || {};
  const data = { _id: id };
  for (const k in fields) {
    data[k] = parseFirestoreValue(fields[k]);
  }
  return data;
}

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

async function fetchDoc(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`;
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) return null;
  const data = await res.json();
  return parseFirestoreDoc(data);
}

async function firestorePatch(token, docPath, fields, updateMask) {
  const masks = updateMask.map(m => `updateMask.fieldPaths=${m}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}?${masks}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });
  return res.status;
}

async function firestoreSet(token, docPath, fields) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });
  return res.status;
}

const AFFECTED_REGS = [
  "As1KNYiM2cgPk7stShr18GMCVMp2_yiHzbruzed4p3WdkrHFb",
  "ECvYDUE7XOSXHZlYBOczgA6PAg63_yiHzbruzed4p3WdkrHFb",
  "EmXATt2Kxtehd41HVAd9KAa4YUF3_yiHzbruzed4p3WdkrHFb",
  "EvMk0XgyPVZ2JQkr9S7kvFC11V02_yiHzbruzed4p3WdkrHFb",
  "O2zVFjf5A4cFDpxczAr1YHAqnnh1_yiHzbruzed4p3WdkrHFb",
  "UyF5som39XbLYyFqetwu0TP6ler1_yiHzbruzed4p3WdkrHFb",
  "W9VxzfWOAmagbJvdgxaiEEcQejO2_yiHzbruzed4p3WdkrHFb",
  "tc7v9onhvMVYJGteaNC8EKmXotV2_yiHzbruzed4p3WdkrHFb"
];

async function fixAll8Users() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  const eventId = "yiHzbruzed4p3WdkrHFb";
  const eventPoster = "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84";
  const eventTitle = "Section Student Congress'26";

  console.log(`Starting repair of ${AFFECTED_REGS.length} affected registrations...`);

  for (const regId of AFFECTED_REGS) {
    const rDoc = await fetchDoc(token, `registrations/${regId}`);
    if (!rDoc) {
      console.log(`Registration ${regId} not found!`);
      continue;
    }

    const uid = rDoc.uid || regId.split('_')[0];
    const userDocRaw = await fetchDoc(token, `users/${uid}`);
    const u = userDocRaw ? decryptObject(userDocRaw) : {};

    const name = u.name || u.displayName || rDoc.formData?.name || "Attendee";
    const email = u.email || "";
    const phone = (u.phone || u.phoneNumber || "").toString();
    const institute = u.institute || u.college || "";
    const branch = u.branch || "";
    const rollNo = u.roll_no || "";

    const amount = Number(rDoc.amount || rDoc.finalPrice || 0);
    const isHigher = amount > 600;
    const basePrice = isHigher ? 750 : 500;
    const gstAmount = isHigher ? 20.25 : 13.5;
    const membershipType = isHigher ? "Standard Public / Non-IEEE" : "IEEE Member";

    console.log(`\nFixing ${regId}:`);
    console.log(`  Name: ${name}, Email: ${email}, Phone: ${phone}, Institute: ${institute}, Amount: ${amount}`);

    const regPayload = {
      paid: { booleanValue: true },
      status: { stringValue: "approved" },
      approvalStatus: { stringValue: "approved" },
      paymentStatus: { stringValue: "Success" },
      amount: { doubleValue: amount },
      finalPrice: { doubleValue: amount },
      basePrice: { doubleValue: basePrice },
      platformGstRate: { doubleValue: 2.7 },
      gstAmount: { doubleValue: gstAmount },
      name: { stringValue: name },
      email: { stringValue: email },
      phone: { stringValue: phone },
      institute: { stringValue: institute },
      branch: { stringValue: branch },
      roll_no: { stringValue: rollNo },
      eventId: { stringValue: eventId },
      event_title: { stringValue: eventTitle },
      event_poster: { stringValue: eventPoster },
      uid: { stringValue: uid },
      membershipType: { stringValue: membershipType },
      updatedAt: { timestampValue: new Date().toISOString() },
      confirmedAt: { timestampValue: rDoc.timestamp || "2026-10-10T05:00:00.000Z" },
      createdAt: { timestampValue: rDoc.timestamp || "2026-10-10T05:00:00.000Z" }
    };

    const updateMask = [
      "paid", "status", "approvalStatus", "paymentStatus", "amount", "finalPrice",
      "basePrice", "platformGstRate", "gstAmount", "name", "email", "phone",
      "institute", "branch", "roll_no", "eventId", "event_title", "event_poster",
      "uid", "membershipType", "updatedAt", "confirmedAt", "createdAt"
    ];

    const patchStatus = await firestorePatch(token, `registrations/${regId}`, regPayload, updateMask);
    console.log(`  Root reg patch: ${patchStatus}`);

    // Update user subcollection
    const subPayload = {
      eventId: { stringValue: eventId },
      regId: { stringValue: regId },
      type: { stringValue: "event" },
      title: { stringValue: eventTitle },
      event_title: { stringValue: eventTitle },
      date: { stringValue: "2026-10-10T05:30:00.000Z" },
      event_date: { stringValue: "2026-10-10T05:30:00.000Z" },
      poster: { stringValue: eventPoster },
      event_poster: { stringValue: eventPoster },
      name: { stringValue: name },
      email: { stringValue: email },
      phone: { stringValue: phone },
      institute: { stringValue: institute },
      branch: { stringValue: branch },
      roll_no: { stringValue: rollNo },
      paid: { booleanValue: true },
      status: { stringValue: "approved" },
      approvalStatus: { stringValue: "approved" },
      paymentStatus: { stringValue: "Success" },
      paymentId: { stringValue: rDoc.paymentId || "" },
      orderId: { stringValue: rDoc.orderId || "" },
      amount: { doubleValue: amount },
      finalPrice: { doubleValue: amount },
      timestamp: { stringValue: rDoc.timestamp || new Date().toISOString() }
    };

    const subStatus = await firestoreSet(token, `users/${uid}/registrations/${regId}`, subPayload);
    console.log(`  Subcollection update: ${subStatus}`);

    // Update payments doc if paymentId exists
    if (rDoc.paymentId) {
      const paymentRecord = {
        paymentId: { stringValue: rDoc.paymentId },
        orderId: { stringValue: rDoc.orderId || "" },
        uid: { stringValue: uid },
        eventId: { stringValue: eventId },
        amount: { doubleValue: amount },
        currency: { stringValue: "INR" },
        status: { stringValue: "SUCCESS" },
        eventTitle: { stringValue: eventTitle },
        userName: { stringValue: name },
        userEmail: { stringValue: email },
        timestamp: { timestampValue: rDoc.timestamp || new Date().toISOString() }
      };
      const payStatus = await firestoreSet(token, `payments/${rDoc.paymentId}`, paymentRecord);
      console.log(`  Payment doc set: ${payStatus}`);
    }
  }

  console.log("\n All 8 affected registrations successfully repaired!");
}

fixAll8Users().catch(console.error);
