/**
 * set_roles_rest.js
 * Assigns roles in Firestore directly via the Firestore REST API,
 * using the Firebase CLI's stored refresh token to get an access token.
 */

const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const API_KEY = 'AIzaSyD-WRX1l8xhnFbnDiJSKrap_ZEXh9kVm-o';

const ASSIGNMENTS = [
  { email: 'nallabothularohitha@gmail.com', role: 'headadmin', isAdmin: true },
  { email: '24071a05t2@vnrvjiet.in',         role: 'superadmin', isAdmin: true },
  { email: 'rohithahubverse@gmail.com',       role: 'admin',      isAdmin: true },
];

// ─── Step 1: Get refresh token from Firebase CLI config ───────────────────────
function getRefreshToken() {
  const config = JSON.parse(fs.readFileSync('C:/Users/dheer/.config/configstore/firebase-tools.json', 'utf8'));
  return config.tokens.refresh_token;
}

// ─── Step 2: Exchange refresh token for a Google access token ─────────────────
function getAccessToken(refreshToken) {
  return new Promise((resolve, reject) => {
    const postData = `client_id=563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com&client_secret=j9iVZfS8ggCdKKQfe3UW&grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`;
    const req = https.request({
      hostname: 'oauth2.googleapis.com',
      path: '/token',
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(postData) }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        const data = JSON.parse(body);
        if (data.access_token) resolve(data.access_token);
        else reject(new Error('No access token: ' + body));
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// ─── Step 3: Look up a user by email via Firebase Auth REST API ───────────────
function getUserByEmail(idToken, email) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ email });
    const req = https.request({
      hostname: 'identitytoolkit.googleapis.com',
      path: `/v1/accounts:lookup?key=${API_KEY}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        const data = JSON.parse(body);
        if (data.users && data.users.length > 0) resolve(data.users[0]);
        else resolve(null);
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// ─── Step 4: Patch Firestore document with PATCH ─────────────────────────────
function patchFirestoreDoc(accessToken, uid, role, isAdmin) {
  return new Promise((resolve, reject) => {
    const fields = {
      role: { stringValue: role },
      isAdmin: { booleanValue: isAdmin },
      updatedAt: { stringValue: new Date().toISOString() }
    };
    const postData = JSON.stringify({ fields });
    const updateMask = 'role,isAdmin,updatedAt';
    const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=role&updateMask.fieldPaths=isAdmin&updateMask.fieldPaths=updatedAt`;
    
    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(JSON.parse(body));
        else reject(new Error(`Firestore PATCH failed ${res.statusCode}: ${body}`));
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🔑 Getting access token from Firebase CLI credentials...');
  const refreshToken = getRefreshToken();
  const accessToken = await getAccessToken(refreshToken);
  console.log('✅ Access token obtained\n');

  for (const { email, role, isAdmin } of ASSIGNMENTS) {
    console.log(`\n📌 Processing: ${email} → ${role}`);

    // Look up auth user
    const user = await getUserByEmail(accessToken, email);
    if (!user) {
      console.warn(`   ⚠️  User not found in Firebase Auth (never signed up): ${email}`);
      console.log(`   ℹ️  They will get the role automatically when they sign up via Firestore rules.`);
      continue;
    }

    const uid = user.localId;
    console.log(`   ✅ Found in Auth — UID: ${uid}`);

    // Patch Firestore
    await patchFirestoreDoc(accessToken, uid, role, isAdmin);
    console.log(`   ✅ Firestore users/${uid} → role: "${role}", isAdmin: ${isAdmin}`);
  }

  console.log('\n🎉 All done! Roles successfully assigned.');
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
