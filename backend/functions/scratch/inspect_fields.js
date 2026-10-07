const fs = require('fs');

function getStoredAccessToken() {
  const config = JSON.parse(fs.readFileSync('C:/Users/dheer/.config/configstore/firebase-tools.json', 'utf8'));
  return config.tokens.access_token;
}

const https = require('https');
const PROJECT_ID = 'hubverse-8d4e2';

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
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function main() {
  const token = getStoredAccessToken();
  // 1. Get Chandramahesh's registration
  const doc1 = await httpsGet('firestore.googleapis.com', `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/JAGd3Gseb5ZXaBod7GqiJRv8wNV2_yiHzbruzed4p3WdkrHFb`, { 'Authorization': `Bearer ${token}` });
  console.log("=== CHANDRAMAHESH CURRENT REGISTRATION DOC ===");
  console.log(JSON.stringify(convertDoc(doc1.body), null, 2));

  // 2. Get Saranya's registration (or Guravaiah Katta or Sai Ram) as reference
  const doc2 = await httpsGet('firestore.googleapis.com', `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/5Ey2uexZGKQ3YpEsOQE9eUUZnXC2_yiHzbruzed4p3WdkrHFb`, { 'Authorization': `Bearer ${token}` });
  console.log("\n=== REFERENCE APPROVED REGISTRATION DOC (Saranya Bellamkonda) ===");
  console.log(JSON.stringify(convertDoc(doc2.body), null, 2));

  // 3. Get User profile for Chandramahesh
  const userDoc = await httpsGet('firestore.googleapis.com', `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/JAGd3Gseb5ZXaBod7GqiJRv8wNV2`, { 'Authorization': `Bearer ${token}` });
  console.log("\n=== USER DOC ===");
  console.log(JSON.stringify(convertDoc(userDoc.body), null, 2));
}

main().catch(console.error);
