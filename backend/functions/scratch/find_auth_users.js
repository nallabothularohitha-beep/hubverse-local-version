const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function httpsPost(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData), ...headers }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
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

async function findUsersInAuth() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  const emails = ["nvishnupriya369@gmail.com", "bhashwinigoud789@gmail.com"];

  for (const email of emails) {
    console.log(`\nSearching Firebase Auth for: ${email}`);
    const res = await httpsPost(
      'identitytoolkit.googleapis.com',
      `/v1/projects/${PROJECT_ID}/accounts:lookup`,
      { 'Authorization': `Bearer ${accessToken}` },
      JSON.stringify({ email: [email] })
    );

    console.log(`Auth result for ${email}:`, JSON.stringify(res.body, null, 2));

    if (res.body.users && res.body.users.length > 0) {
      const uid = res.body.users[0].localId;
      console.log(`Found UID: ${uid}`);
      
      const userDoc = await firestoreGet(accessToken, `users/${uid}`);
      console.log(`Firestore user doc for ${uid}:`, JSON.stringify(userDoc, null, 2));
    }
  }

  // Also search events around 500 Rs (500 + 2.7% GST = 513.50)
  console.log("\nSearching for Event priced at ₹500 (total ₹513.50)...");
  const eventsDoc = await firestoreGet(accessToken, 'events?pageSize=300');
  const events = eventsDoc.documents || [];
  events.forEach(ed => {
    const fields = ed.fields || {};
    const price = fields.price || fields.eventFee || fields.fee;
    const title = fields.title?.stringValue || fields.name?.stringValue;
    const id = ed.name.split('/').pop();
    console.log(`Event [${id}] "${title}" price:`, JSON.stringify(price));
  });
}

findUsersInAuth().catch(console.error);
