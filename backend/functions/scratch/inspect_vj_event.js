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
  const eventId = "MIMIc67ESs5xYxIoamqM";

  const eventRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );

  console.log('Event RAW:');
  console.log(JSON.stringify(eventRes.body, null, 2));

  console.log('\nEvent Unwrapped:');
  console.log(JSON.stringify(unwrapFirestoreDoc(eventRes.body), null, 2));
}

main().catch(console.error);
