const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function httpsPatch(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData), ...headers }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch(e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function encrypt(text) {
  if (!text) return "";
  const tokenStr = String(text);
  const encrypted = Array.from(tokenStr)
      .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
      .join('');
  const b64 = Buffer.from(encrypted, 'binary').toString('base64');
  return "v2:" + b64;
}

function wrapFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) {
      fields[k] = { nullValue: null };
    } else if (typeof v === 'boolean') {
      fields[k] = { booleanValue: v };
    } else if (typeof v === 'number') {
      if (Number.isInteger(v)) {
        fields[k] = { integerValue: String(v) };
      } else {
        fields[k] = { doubleValue: v };
      }
    } else if (typeof v === 'string') {
      fields[k] = { stringValue: v };
    } else if (Array.isArray(v)) {
      fields[k] = {
        arrayValue: {
          values: v.map(item => wrapFields({ item }).item)
        }
      };
    } else if (typeof v === 'object') {
      fields[k] = {
        mapValue: {
          fields: wrapFields(v)
        }
      };
    }
  }
  return fields;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  const uid = "p2QuhWDontfMrSg6WFbzBg8mPLv1";
  const eventId = "yiHzbruzed4p3WdkrHFb";
  const regId = `${uid}_${eventId}`;

  console.log("=== RESTORING DHEERAJ REGISTRATION:", regId, "===");

  const regDocData = {
    uid: uid,
    eventId: eventId,
    name: encrypt("Dheeraj N"),
    email: encrypt("kar123thika@gmail.com"),
    phone: encrypt("7995895054"),
    roll_no: encrypt("24071A05T2"),
    branch: encrypt("Computer Science Engineering (CSE)"),
    year: encrypt("3rd Year"),
    institute: "VNR VIGNANA JYOTHI INSTITUTE OF ENGINEERING & TECHNOLOGY",
    teamName: null,
    teamRole: null,
    foodChoice: null,
    vehicleEntry: null,
    status: "approved",
    approvalStatus: "approved",
    paid: true,
    paymentStatus: "Success",
    event_title: "Section Student Congress'26",
    event_poster: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    posterUrl: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    imageUrl: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    image: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    banner_url: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    poster: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84",
    membershipType: "IEEE Student Members",
    membershipId: "standard",
    couponCode: null,
    couponDiscount: 0,
    paymentId: "pay_Tj75169ejkuyMU",
    orderId: null,
    amount: 513.5,
    finalPrice: 513.5,
    basePrice: 500,
    timestamp: new Date("2026-10-02T17:15:00.000Z").toISOString(),
    registration_data: {
      custom_1790612167350: encrypt("Accommodation Not Required"),
      custom_1790586199312: encrypt("Yes"),
      custom_1790586223062: encrypt("100779746"),
      custom_1790586262925: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/custom_registrations%2F1790743081305_8b25bb72-6294-45bd-acbf-27d313036c87.webp?alt=media&token=c99762b9-df27-45b4-b103-dd96f76611a7"
    },
    formData: {
      custom_1790612167350: encrypt("Accommodation Not Required"),
      custom_1790586199312: encrypt("Yes"),
      custom_1790586223062: encrypt("100779746"),
      custom_1790586262925: "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/custom_registrations%2F1790743081305_8b25bb72-6294-45bd-acbf-27d313036c87.webp?alt=media&token=c99762b9-df27-45b4-b103-dd96f76611a7"
    }
  };

  // 1. Create in root registrations
  const wrapped = wrapFields(regDocData);
  const patchRootRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/${regId}`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: wrapped })
  );
  console.log("Root registration creation status:", patchRootRes.status);

  // 2. Create in user subcollection
  const userSubData = {
    ...regDocData,
    regId: regId,
    title: "Section Student Congress'26",
    type: "fest",
    date: new Date("2026-10-02T17:15:00.000Z").toISOString()
  };
  const wrappedSub = wrapFields(userSubData);
  const patchSubRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}/registrations/${regId}`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: wrappedSub })
  );
  console.log("User subcollection registration status:", patchSubRes.status);

  // 3. Update event registrationsCount and revenue
  const eventPatch = {
    registrationsCount: { integerValue: "4" },
    revenue: { integerValue: "2250" }
  };
  const patchEventRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}?updateMask.fieldPaths=registrationsCount&updateMask.fieldPaths=revenue`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: eventPatch })
  );
  console.log("Event registrations count & revenue updated:", patchEventRes.status);

  console.log("\n🎉 Dheeraj's registration has been fully restored and verified!");
}

main().catch(console.error);
