const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function firestoreQuery(accessToken, structuredQuery) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ structuredQuery });
    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
      method: 'POST',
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
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error(body));
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function checkSample() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  // Let's query registrations where paymentId == 'pay_StZug9v0iiHbNj'
  const queryObj = {
    from: [{ collectionId: 'registrations' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'paymentId' },
        op: 'EQUAL',
        value: { stringValue: 'pay_StZug9v0iiHbNj' }
      }
    }
  };

  const results = await firestoreQuery(accessToken, queryObj);
  console.log("Query results by paymentId:", JSON.stringify(results, null, 2));

  // Let's also query by doc ID: W1PmE4Rh5qRFU47QKfZjlMmsXlv2_AQkCxvvKNMZZ6C1diUZ4
  const req = https.request({
    hostname: 'firestore.googleapis.com',
    path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/W1PmE4Rh5qRFU47QKfZjlMmsXlv2_AQkCxvvKNMZZ6C1diUZ4`,
    method: 'GET',
    headers: { 'Authorization': `Bearer ${accessToken}` }
  }, (res) => {
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
      console.log("\nDirect Doc fetch:", body);
    });
  });
  req.end();
}

checkSample().catch(console.error);
