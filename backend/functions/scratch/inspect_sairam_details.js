const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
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

function convertValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return decrypt(v.stringValue);
  if ('integerValue' in v) return parseInt(v.integerValue, 10);
  if ('doubleValue' in v) return parseFloat(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) {
    const res = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      res[k] = convertValue(val);
    }
    return res;
  }
  if ('arrayValue' in v) {
    return (v.arrayValue.values || []).map(convertValue);
  }
  return v;
}

function convertDoc(doc) {
  if (!doc || !doc.fields) return null;
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined, _path: doc.name };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const uid = "QS2fxOE98MbyakWz0KtGKpUTCrG3";

  console.log("=== USER DOC: users/" + uid + " ===");
  const userDocRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log("RAW USER DOC:", JSON.stringify(userDocRes.body, null, 2));
  console.log("\nPARSED & DECRYPTED USER DOC:", JSON.stringify(convertDoc(userDocRes.body), null, 2));

  console.log("\n=== EVENT DOC: fests/yiHzbruzed4p3WdkrHFb ===");
  const festDocRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/fests/yiHzbruzed4p3WdkrHFb`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  if (festDocRes.status === 200) {
    console.log("FEST DOC:", JSON.stringify(convertDoc(festDocRes.body), null, 2));
  } else {
    const evDocRes = await httpsGet(
      'firestore.googleapis.com',
      `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/yiHzbruzed4p3WdkrHFb`,
      { 'Authorization': `Bearer ${accessToken}` }
    );
    console.log("EVENT DOC:", JSON.stringify(convertDoc(evDocRes.body), null, 2));
  }
}

main().catch(console.error);
