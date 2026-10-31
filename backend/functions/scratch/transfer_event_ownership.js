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

function httpsPatch(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'PATCH',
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

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const eventId = "MIMIc67ESs5xYxIoamqM";
  const newHostUid = "lZ04bddTerM6lxEwjZHMcCfIWE82";
  const newHostEmail = "vjstartups25@gmail.com";

  console.log(`Transferring ownership of Event ${eventId} ("MONTHLY CONNECT - VJ STARTUPS") to ${newHostEmail} (${newHostUid})...`);

  // 1. Fetch current event doc
  const eventRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );

  console.log('Current hostUid:', eventRes.body.fields.hostUid);

  // 2. Patch event doc with new hostUid and hostEmail
  const eventFields = {
    hostUid: { stringValue: newHostUid },
    hostEmail: { stringValue: newHostEmail },
    lastUpdated: { stringValue: new Date().toISOString() }
  };

  const updateMask = 'updateMask.fieldPaths=hostUid&updateMask.fieldPaths=hostEmail&updateMask.fieldPaths=lastUpdated';
  const patchRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}?${updateMask}`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: eventFields })
  );

  console.log('Event PATCH status:', patchRes.status);
  if (patchRes.status === 200) {
    console.log('✅ Event successfully updated with new hostUid!');
  } else {
    console.error('❌ Error updating event:', JSON.stringify(patchRes.body, null, 2));
  }

  // 3. Verification
  console.log('\n--- VERIFYING EVENT UPDATE ---');
  const verifyRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );

  console.log('Event Title:', verifyRes.body.fields.title.stringValue);
  console.log('New hostUid in Firestore:', verifyRes.body.fields.hostUid.stringValue);
  console.log('New hostEmail in Firestore:', verifyRes.body.fields.hostEmail ? verifyRes.body.fields.hostEmail.stringValue : 'N/A');
}

main().catch(console.error);
