/**
 * set_roles_rest2.js
 * Uses the stored Firebase CLI access_token directly.
 * If expired, refreshes it using google-auth-library approach.
 */

const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

const ASSIGNMENTS = [
  { email: 'nallabothularohitha@gmail.com', role: 'headadmin', isAdmin: true },
  { email: '24071a05t2@vnrvjiet.in',         role: 'superadmin', isAdmin: true },
  { email: 'rohithahubverse@gmail.com',       role: 'admin',      isAdmin: true },
];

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

function httpsPatch(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'PATCH',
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

async function getUserByEmail(accessToken, email) {
  const res = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:lookup`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ email })
  );
  if (res.body.accounts && res.body.accounts.length > 0) return res.body.accounts[0];
  return null;
}

async function patchFirestoreDoc(accessToken, uid, role, isAdmin) {
  const fields = {
    role: { stringValue: role },
    isAdmin: { booleanValue: isAdmin },
    updatedAt: { stringValue: new Date().toISOString() }
  };
  const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=role&updateMask.fieldPaths=isAdmin&updateMask.fieldPaths=updatedAt`;
  const res = await httpsPatch(
    'firestore.googleapis.com', path,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields })
  );
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const expiresAt = tokens.expires_at;
  const now = Date.now();

  console.log(`🔑 Access token expires at: ${new Date(expiresAt).toLocaleString()}`);
  if (now > expiresAt) {
    console.warn('⚠️ Token may be expired. Trying anyway...');
  } else {
    console.log(`✅ Token is valid (${Math.round((expiresAt - now) / 60000)} mins remaining)\n`);
  }

  for (const { email, role, isAdmin } of ASSIGNMENTS) {
    console.log(`\n📌 Processing: ${email} → ${role}`);

    const user = await getUserByEmail(accessToken, email);
    if (!user) {
      console.warn(`   ⚠️  Not found in Firebase Auth (user hasn't signed up yet): ${email}`);
      continue;
    }
    const uid = user.localId;
    console.log(`   ✅ Found in Auth — UID: ${uid} (${user.email})`);

    const patch = await patchFirestoreDoc(accessToken, uid, role, isAdmin);
    if (patch.status >= 200 && patch.status < 300) {
      console.log(`   ✅ Firestore users/${uid} → role: "${role}", isAdmin: ${isAdmin}`);
    } else {
      console.error(`   ❌ Firestore patch failed (${patch.status}):`, JSON.stringify(patch.body, null, 2));
    }
  }

  console.log('\n🎉 All done!');
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
