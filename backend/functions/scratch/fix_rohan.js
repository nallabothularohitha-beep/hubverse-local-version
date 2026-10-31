const auth = require('C:/Users/dheer/AppData/Roaming/npm/node_modules/firebase-tools/lib/auth');

const PROJECT_ID = 'hubverse-8d4e2';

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
  const data = await res.json();
  return { status: res.status, data };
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
  const data = await res.json();
  return { status: res.status, data };
}

async function main() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  const eventId = "yiHzbruzed4p3WdkrHFb";
  const uid = "CfWdgEDzZNNuhseE4ejEP63iu1c2";
  const paymentId = "pay_Tm5Bj7AvOxAAU7";
  const orderId = "order_Tm5BSlBYPQ0yRo";
  const regId = `${uid}_${eventId}`;

  console.log(`=== Patching root registration: registrations/${regId} ===`);
  const regPayload = {
    paid: { booleanValue: true },
    status: { stringValue: "approved" },
    approvalStatus: { stringValue: "approved" },
    paymentStatus: { stringValue: "Success" },
    paymentId: { stringValue: paymentId },
    orderId: { stringValue: orderId },
    amount: { doubleValue: 770.25 },
    finalPrice: { doubleValue: 770.25 },
    basePrice: { doubleValue: 750 },
    platformGstRate: { doubleValue: 2.7 },
    gstAmount: { doubleValue: 20.25 },
    name: { stringValue: "rohan bandaru" },
    email: { stringValue: "rohanbandaru346@gmail.com" },
    phone: { stringValue: "9154705825" },
    institute: { stringValue: "SREENIDHI INSTITUTE OF SCIENCE & TECHNOLOGY" },
    branch: { stringValue: "Electronics & Communication Engineering (ECE)" },
    roll_no: { stringValue: "24311A04BH" },
    eventId: { stringValue: eventId },
    event_title: { stringValue: "Section Student Congress'26" },
    event_poster: { stringValue: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84" },
    uid: { stringValue: uid },
    membershipType: { stringValue: "Standard Public / Non-IEEE" },
    updatedAt: { timestampValue: new Date().toISOString() },
    confirmedAt: { timestampValue: "2026-10-10T05:01:28.443Z" },
    createdAt: { timestampValue: "2026-10-10T05:01:28.443Z" }
  };

  const updateMask = [
    "paid", "status", "approvalStatus", "paymentStatus", "paymentId",
    "orderId", "amount", "finalPrice", "basePrice", "platformGstRate",
    "gstAmount", "name", "email", "phone", "institute", "branch", "roll_no",
    "eventId", "event_title", "event_poster", "uid", "membershipType",
    "updatedAt", "confirmedAt", "createdAt"
  ];

  const patchRes = await firestorePatch(token, `registrations/${regId}`, regPayload, updateMask);
  console.log("Root patch result status:", patchRes.status);

  console.log(`=== Updating subcollection: users/${uid}/registrations/${regId} ===`);
  const subPayload = {
    eventId: { stringValue: eventId },
    regId: { stringValue: regId },
    type: { stringValue: "event" },
    title: { stringValue: "Section Student Congress'26" },
    event_title: { stringValue: "Section Student Congress'26" },
    date: { stringValue: "2026-10-10T05:30:00.000Z" },
    event_date: { stringValue: "2026-10-10T05:30:00.000Z" },
    poster: { stringValue: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84" },
    event_poster: { stringValue: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84" },
    name: { stringValue: "rohan bandaru" },
    email: { stringValue: "rohanbandaru346@gmail.com" },
    phone: { stringValue: "9154705825" },
    institute: { stringValue: "SREENIDHI INSTITUTE OF SCIENCE & TECHNOLOGY" },
    branch: { stringValue: "Electronics & Communication Engineering (ECE)" },
    roll_no: { stringValue: "24311A04BH" },
    paid: { booleanValue: true },
    status: { stringValue: "approved" },
    approvalStatus: { stringValue: "approved" },
    paymentStatus: { stringValue: "Success" },
    paymentId: { stringValue: paymentId },
    orderId: { stringValue: orderId },
    amount: { doubleValue: 770.25 },
    finalPrice: { doubleValue: 770.25 },
    timestamp: { stringValue: "2026-10-10T05:01:28.443Z" }
  };

  const subRes = await firestoreSet(token, `users/${uid}/registrations/${regId}`, subPayload);
  console.log("Subcollection update status:", subRes.status);

  console.log(`=== Creating / updating payment doc: payments/${paymentId} ===`);
  const paymentRecord = {
    paymentId: { stringValue: paymentId },
    orderId: { stringValue: orderId },
    uid: { stringValue: uid },
    eventId: { stringValue: eventId },
    amount: { doubleValue: 770.25 },
    currency: { stringValue: "INR" },
    status: { stringValue: "SUCCESS" },
    eventTitle: { stringValue: "Section Student Congress'26" },
    userName: { stringValue: "rohan bandaru" },
    userEmail: { stringValue: "rohanbandaru346@gmail.com" },
    timestamp: { timestampValue: "2026-10-10T05:01:49.000Z" }
  };
  const payRes = await firestoreSet(token, `payments/${paymentId}`, paymentRecord);
  console.log("Payment doc status:", payRes.status);

  console.log("\nDone! Rohan Bandaru's registration is fully synced.");
}

main().catch(console.error);
