const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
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

function convertValue(field) {
  if (!field) return null;
  if ('stringValue' in field) return field.stringValue;
  if ('booleanValue' in field) return field.booleanValue;
  if ('integerValue' in field) return parseInt(field.integerValue, 10);
  if ('doubleValue' in field) return field.doubleValue;
  if ('timestampValue' in field) return field.timestampValue;
  if ('nullValue' in field) return null;
  if ('mapValue' in field) {
    const res = {};
    for (const [k, v] of Object.entries(field.mapValue.fields || {})) {
      res[k] = convertValue(v);
    }
    return res;
  }
  if ('arrayValue' in field) {
    return (field.arrayValue.values || []).map(convertValue);
  }
  return null;
}

function convertDoc(doc) {
  const data = {};
  if (doc.fields) {
    for (const [k, v] of Object.entries(doc.fields)) {
      data[k] = convertValue(v);
    }
  }
  const id = doc.name ? doc.name.split('/').pop() : '';
  return { id, ...data };
}

async function inspectEventAndRegistrations() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  const eventDoc = await firestoreGet(accessToken, 'events/yiHzbruzed4p3WdkrHFb');
  const event = convertDoc(eventDoc);
  console.log("=== EVENT DETAILS ===");
  console.log({
    id: event.id,
    title: event.title || event.name,
    price: event.price,
    eventFee: event.eventFee,
    isPaidEvent: event.isPaidEvent,
    capacity: event.capacity,
    registrationsCount: event.registrationsCount,
    audienceRestrictions: event.audienceRestrictions,
    customQuestions: event.customQuestions,
    membershipPricing: event.membershipPricing,
    enableStandardTicket: event.enableStandardTicket
  });

  // Check the two pending registrations:
  console.log("\n=== USER 1 REGISTRATION DOC ===");
  const reg1 = await firestoreGet(accessToken, 'registrations/BJIQtn15pGezu1nDMxJTJCDiBIE2_yiHzbruzed4p3WdkrHFb');
  console.log(JSON.stringify(convertDoc(reg1), null, 2));

  console.log("\n=== USER 2 REGISTRATION DOC ===");
  const reg2 = await firestoreGet(accessToken, 'registrations/El7qV3DRO4dglPVv05FiDPd0gf73_yiHzbruzed4p3WdkrHFb');
  console.log(JSON.stringify(convertDoc(reg2), null, 2));
}

inspectEventAndRegistrations().catch(console.error);
