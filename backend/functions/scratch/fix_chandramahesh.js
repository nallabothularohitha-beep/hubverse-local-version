const fs = require('fs');
const https = require('https');
const PROJECT_ID = 'hubverse-8d4e2';

function getStoredAccessToken() {
  const config = JSON.parse(fs.readFileSync('C:/Users/dheer/.config/configstore/firebase-tools.json', 'utf8'));
  return config.tokens.access_token;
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

function httpsGet(hostname, path, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'GET',
      headers: { ...headers }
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
    req.end();
  });
}

function encrypt(message) {
  if (!message) return "";
  const buf = Buffer.from(String(message), 'utf8');
  const scrambled = Buffer.from(Array.from(buf).map(b => b ^ 0x42)).toString('base64');
  return `v2:${scrambled}`;
}

async function fixRegistration() {
  const token = getStoredAccessToken();
  const regId = "JAGd3Gseb5ZXaBod7GqiJRv8wNV2_yiHzbruzed4p3WdkrHFb";
  const posterUrl = "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/posters%2F1790634761872_2b0afbaa-9066-4664-b2a4-c31c10c5215b.webp?alt=media&token=794e4b98-4efd-4c18-ad36-13c3174bcc84";
  const customImg = "https://firebasestorage.googleapis.com/v0/b/hubverse-8d4e2.firebasestorage.app/o/custom_registrations%2F1791021136128_adc0350c-7db0-46c2-822c-213e6493c79c.webp?alt=media&token=6d705537-1bd1-4b98-b06e-efcf91354ed7";

  const fields = {
    uid: { stringValue: "JAGd3Gseb5ZXaBod7GqiJRv8wNV2" },
    eventId: { stringValue: "yiHzbruzed4p3WdkrHFb" },
    name: { stringValue: "GangaChandra Mahesh Yadapalli" },
    email: { stringValue: "chandramahesh0804@gmail.com" },
    phone: { stringValue: "7702550922" },
    institute: { stringValue: "NBKR Institute Of Science and Technology" },
    roll_no: { stringValue: "23KB1A3355" },
    branch: { stringValue: "Artificial Intelligence & Machine Learning (AIML / CSM)" },
    year: { stringValue: "4th Year" },
    status: { stringValue: "approved" },
    approvalStatus: { stringValue: "approved" },
    paid: { booleanValue: true },
    paymentId: { stringValue: "pay_TjOdEaSE0asYpS" },
    orderId: { nullValue: null },
    basePrice: { integerValue: "750" },
    amount: { doubleValue: 770.25 },
    finalPrice: { doubleValue: 770.25 },
    couponDiscount: { integerValue: "0" },
    couponCode: { nullValue: null },
    foodChoice: { nullValue: null },
    teamName: { nullValue: null },
    teamRole: { nullValue: null },
    vehicleEntry: { nullValue: null },
    event_title: { stringValue: "Section Student Congress'26" },
    event_date: { stringValue: "" },
    image: { stringValue: posterUrl },
    imageUrl: { stringValue: posterUrl },
    poster: { stringValue: posterUrl },
    posterUrl: { stringValue: posterUrl },
    banner_url: { stringValue: posterUrl },
    event_poster: { stringValue: posterUrl },
    timestamp: { timestampValue: "2026-10-03T09:52:30.560Z" },
    formData: {
      mapValue: {
        fields: {
          custom_1790586199312: { stringValue: "Yes" },
          custom_1790586223062: { stringValue: "100069144" },
          custom_1790586262925: { stringValue: customImg },
          custom_1790612167350: { stringValue: "Accommodation Required" }
        }
      }
    },
    registration_data: {
      mapValue: {
        fields: {
          custom_1790586199312: { stringValue: encrypt("Yes") },
          custom_1790586223062: { stringValue: encrypt("100069144") },
          custom_1790586262925: { stringValue: encrypt(customImg) },
          custom_1790612167350: { stringValue: encrypt("Accommodation Required") }
        }
      }
    }
  };

  const postData = JSON.stringify({ fields });
  const url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/${regId}`;
  console.log("Updating registration document:", regId);
  const patchRes = await httpsPatch('firestore.googleapis.com', url, { 'Authorization': `Bearer ${token}` }, postData);
  console.log("Patch response status:", patchRes.status);

  // Read back to verify
  const getRes = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${token}` });
  console.log("Updated document status in DB:", getRes.body.fields?.status, "paid:", getRes.body.fields?.paid, "paymentId:", getRes.body.fields?.paymentId);
}

fixRegistration().catch(console.error);
