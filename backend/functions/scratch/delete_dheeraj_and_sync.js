const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function httpsDelete(hostname, path, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'DELETE',
      headers: { ...headers }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        resolve({ status: res.statusCode, body });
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

function httpsPost(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'POST',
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

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  const uid = "p2QuhWDontfMrSg6WFbzBg8mPLv1";
  const eventId = "yiHzbruzed4p3WdkrHFb";
  const regId = `${uid}_${eventId}`;

  console.log("=== 1. DELETING DHEERAJ REGISTRATION:", regId, "===");

  // 1. Delete from root registrations
  const delRoot = await httpsDelete(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/${regId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log("Deleted from root registrations:", delRoot.status);

  // 2. Delete from user subcollection
  const delSub = await httpsDelete(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}/registrations/${regId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log("Deleted from user subcollection:", delSub.status);

  // 3. Update event document
  const eventPatch = {
    registrationsCount: { integerValue: "3" },
    revenue: { integerValue: "1750" }
  };
  const patchEventRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}?updateMask.fieldPaths=registrationsCount&updateMask.fieldPaths=revenue`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: eventPatch })
  );
  console.log("Updated event document registrationsCount: 3, revenue: ₹1,750 (Status:", patchEventRes.status, ")");

  console.log("\n🎉 Deletion and count/revenue updates completed!");
}

main().catch(console.error);
