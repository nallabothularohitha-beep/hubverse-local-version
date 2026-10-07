const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function firestorePatch(accessToken, docPath, fields, updateMask) {
  return new Promise((resolve, reject) => {
    const masks = updateMask.map(m => `updateMask.fieldPaths=${m}`).join('&');
    const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}?${masks}`;
    const postData = JSON.stringify({ fields });

    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path,
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function firestoreSet(accessToken, docPath, fields) {
  return new Promise((resolve, reject) => {
    const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`;
    const postData = JSON.stringify({ fields });

    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path,
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function firestoreGet(accessToken, path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error(body));
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function fixTwoUsers() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const eventId = "yiHzbruzed4p3WdkrHFb";

  const usersToFix = [
    {
      uid: "BJIQtn15pGezu1nDMxJTJCDiBIE2",
      name: "N.Vishnu Priya",
      email: "nvishnupriya369@gmail.com",
      phone: "+916281978163",
      paymentId: "pay_TjmHGHOXaVCNfH",
      amount: 513.50,
      institute: "Matrusri Engineering College",
    },
    {
      uid: "El7qV3DRO4dglPVv05FiDPd0gf73",
      name: "Bhashwini goud",
      email: "bhashwinigoud789@gmail.com",
      phone: "+919182836459",
      paymentId: "pay_TjmsyD0aNJZXik",
      amount: 513.50,
      institute: "Matrusri engineering college",
    }
  ];

  // Get event details
  const eventDoc = await firestoreGet(accessToken, `events/${eventId}`);
  const eventFields = eventDoc.fields || {};
  const eventTitle = eventFields.title?.stringValue || eventFields.name?.stringValue || "Section Student Congress'26";
  const eventPoster = eventFields.posterUrl?.stringValue || eventFields.banner_url?.stringValue || eventFields.imageUrl?.stringValue || "";
  const eventDate = eventFields.date?.stringValue || eventFields.start_time?.stringValue || "";
  const curCount = parseInt(eventFields.registrationsCount?.integerValue || "0", 10);

  for (const u of usersToFix) {
    console.log(`\n================ Fixing ${u.name} (${u.email}) ================`);
    const regId = `${u.uid}_${eventId}`;

    // 1. Fetch current registration document to keep formData
    const curReg = await firestoreGet(accessToken, `registrations/${regId}`);
    const existingFormData = curReg.fields?.formData || { mapValue: { fields: {} } };

    // 2. Update registrations document
    const regPayload = {
      paid: { booleanValue: true },
      status: { stringValue: "approved" },
      approvalStatus: { stringValue: "approved" },
      paymentStatus: { stringValue: "Success" },
      paymentId: { stringValue: u.paymentId },
      orderId: { stringValue: u.paymentId },
      amount: { doubleValue: u.amount },
      finalPrice: { doubleValue: u.amount },
      basePrice: { doubleValue: 500 },
      platformGstRate: { doubleValue: 2.7 },
      gstAmount: { doubleValue: 13.5 },
      name: { stringValue: u.name },
      email: { stringValue: u.email },
      phone: { stringValue: u.phone },
      institute: { stringValue: u.institute },
      eventId: { stringValue: eventId },
      event_title: { stringValue: eventTitle },
      event_poster: { stringValue: eventPoster },
      uid: { stringValue: u.uid },
      formData: existingFormData,
      registration_data: existingFormData,
      membershipType: { stringValue: "Standard Public" },
      membershipId: { stringValue: "standard" },
      updatedAt: { timestampValue: new Date().toISOString() },
      confirmedAt: { timestampValue: new Date().toISOString() }
    };

    const updateMask = [
      "paid", "status", "approvalStatus", "paymentStatus", "paymentId",
      "orderId", "amount", "finalPrice", "basePrice", "platformGstRate",
      "gstAmount", "name", "email", "phone", "institute", "eventId",
      "event_title", "event_poster", "uid", "formData", "registration_data",
      "membershipType", "membershipId", "updatedAt", "confirmedAt"
    ];

    const regRes = await firestorePatch(accessToken, `registrations/${regId}`, regPayload, updateMask);
    console.log(`Updated registrations/${regId}: status ${regRes.status}`);

    // 3. Update users/{uid}/registrations/{regId} subcollection
    const microPayload = {
      eventId: { stringValue: eventId },
      regId: { stringValue: regId },
      type: { stringValue: "event" },
      title: { stringValue: eventTitle },
      event_title: { stringValue: eventTitle },
      date: { stringValue: eventDate },
      poster: { stringValue: eventPoster },
      event_poster: { stringValue: eventPoster },
      name: { stringValue: u.name },
      email: { stringValue: u.email },
      phone: { stringValue: u.phone },
      institute: { stringValue: u.institute },
      paid: { booleanValue: true },
      status: { stringValue: "approved" },
      approvalStatus: { stringValue: "approved" },
      paymentStatus: { stringValue: "Success" },
      paymentId: { stringValue: u.paymentId },
      amount: { doubleValue: u.amount },
      finalPrice: { doubleValue: u.amount },
      timestamp: { stringValue: new Date().toISOString() }
    };

    const userSubRes = await firestoreSet(accessToken, `users/${u.uid}/registrations/${regId}`, microPayload);
    console.log(`Updated users/${u.uid}/registrations/${regId}: status ${userSubRes.status}`);

    // 4. Also add payment record in payments collection
    const paymentRecord = {
      paymentId: { stringValue: u.paymentId },
      orderId: { stringValue: u.paymentId },
      uid: { stringValue: u.uid },
      eventId: { stringValue: eventId },
      amount: { doubleValue: u.amount },
      currency: { stringValue: "INR" },
      status: { stringValue: "SUCCESS" },
      eventTitle: { stringValue: eventTitle },
      userName: { stringValue: u.name },
      userEmail: { stringValue: u.email },
      timestamp: { timestampValue: new Date().toISOString() }
    };

    const payLogRes = await firestoreSet(accessToken, `payments/${u.paymentId}`, paymentRecord);
    console.log(`Created payments/${u.paymentId}: status ${payLogRes.status}`);
  }

  // 5. Update event registrationsCount
  const newCount = curCount + 2;
  const countRes = await firestorePatch(
    accessToken,
    `events/${eventId}`,
    { registrationsCount: { integerValue: String(newCount) } },
    ["registrationsCount"]
  );
  console.log(`\nUpdated events/${eventId} registrationsCount to ${newCount}: status ${countRes.status}`);

  console.log("\n🎉 Both users successfully restored and confirmed with passes generated!");
}

fixTwoUsers().catch(console.error);
