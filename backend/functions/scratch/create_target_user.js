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

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const targetEmail = "vjstartups25@gmail.com";

  // Check if exists
  const checkRes = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:lookup`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ email: [targetEmail] })
  );

  let uid;
  if (checkRes.body.users && checkRes.body.users.length > 0) {
    uid = checkRes.body.users[0].localId;
    console.log('Target user already exists in Auth, UID:', uid);
  } else {
    console.log('Creating user in Auth...');
    const createRes = await httpsPost(
      'identitytoolkit.googleapis.com',
      `/v1/projects/${PROJECT_ID}/accounts`,
      { 'Authorization': `Bearer ${accessToken}` },
      JSON.stringify({
        email: targetEmail,
        displayName: "VJ Startups",
        emailVerified: true
      })
    );
    console.log('Create Auth result:', JSON.stringify(createRes.body, null, 2));
    uid = createRes.body.localId;
  }

  console.log('Target UID:', uid);

  // Check / Create Firestore user doc
  const userDocRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );

  if (userDocRes.status === 200) {
    console.log('Firestore user doc exists:', JSON.stringify(userDocRes.body, null, 2));
  } else {
    console.log('Creating Firestore user doc...');
    const userDocData = {
      fields: {
        uid: { stringValue: uid },
        name: { stringValue: "VJ Startups" },
        email: { stringValue: targetEmail },
        role: { stringValue: "HOST" },
        isAdmin: { booleanValue: true },
        institute: { stringValue: "VNR VIGNANA JYOTHI INSTITUTE OF ENGINEERING & TECHNOLOGY" },
        is_active: { booleanValue: true },
        setup_completed: { booleanValue: true },
        created_at: { timestampValue: new Date().toISOString() },
        updated_at: { timestampValue: new Date().toISOString() }
      }
    };
    const createUserDocRes = await httpsPatch(
      'firestore.googleapis.com',
      `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`,
      { 'Authorization': `Bearer ${accessToken}` },
      JSON.stringify(userDocData)
    );
    console.log('Create user doc status:', createUserDocRes.status);
  }
}

main().catch(console.error);
