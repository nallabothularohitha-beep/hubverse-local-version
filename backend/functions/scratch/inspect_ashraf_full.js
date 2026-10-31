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
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch(e) { resolve({ status: res.statusCode, body }); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function httpsPost(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData), ...headers }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch(e) { resolve({ status: res.statusCode, body }); }
      });
    });
    req.on('error', reject);
    req.write(postData);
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

function unwrapValue(v) {
  if (!v) return null;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.integerValue !== undefined) return parseInt(v.integerValue, 10);
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.timestampValue !== undefined) return v.timestampValue;
  if (v.nullValue !== undefined) return null;
  if (v.mapValue !== undefined) {
    const res = {};
    if (v.mapValue.fields) {
      for (const [mk, mv] of Object.entries(v.mapValue.fields)) {
        res[mk] = unwrapValue(mv);
      }
    }
    return res;
  }
  if (v.arrayValue !== undefined) {
    return (v.arrayValue.values || []).map(unwrapValue);
  }
  return v;
}

function unwrapFirestoreDoc(doc) {
  if (!doc || !doc.fields) return doc;
  const res = {
    _id: doc.name ? doc.name.split('/').pop() : undefined,
    _name: doc.name
  };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = unwrapValue(v);
  }
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const uid = "Ek637NGs2hdvMP5YNmD8mXChryN2";

  // Check Auth
  const authRes = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:lookup`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ localId: [uid] })
  );
  console.log('Firebase Auth Account:', JSON.stringify(authRes.body, null, 2));

  // Check Firestore user doc
  const userDocRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log('\nFirestore User Doc RAW:');
  console.log(JSON.stringify(userDocRes.body, null, 2));

  const unwrappedUser = unwrapFirestoreDoc(userDocRes.body);
  const decryptedUser = {};
  for (const [k, v] of Object.entries(unwrappedUser)) {
    if (typeof v === 'string') decryptedUser[k] = decrypt(v);
    else decryptedUser[k] = v;
  }
  console.log('\nFirestore User Doc DECRYPTED:');
  console.log(JSON.stringify(decryptedUser, null, 2));

  // Check subcollection registrations
  const subRegRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}/registrations`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log('\nSubcollection Registrations:');
  console.log(JSON.stringify(subRegRes.body, null, 2));
}

main().catch(console.error);
