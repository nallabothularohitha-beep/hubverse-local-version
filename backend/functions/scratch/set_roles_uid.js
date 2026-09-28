/**
 * set_roles_uid.js  — Patches Firestore using known UIDs via the REST API
 */
const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

// UIDs confirmed from auth:export
const ASSIGNMENTS = [
  { uid: 'JEtTxpdQDbQPU2rrKl158FIYAgY2', email: 'nallabothularohitha@gmail.com', role: 'headadmin', isAdmin: true },
  { uid: 'K1IhcePj7TgGCxjSRF8e348S4fu1', email: '24071a05t2@vnrvjiet.in',         role: 'superadmin', isAdmin: true },
  // rohithahubverse@gmail.com not in Auth yet — will create a pending assignment
];

function getAccessToken() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens.access_token;
}

function httpsPatch(path, accessToken, body) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);
    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path, method: 'PATCH',
      headers: { 
        'Content-Type': 'application/json', 
        'Authorization': `Bearer ${accessToken}`,
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let resp = '';
      res.on('data', d => resp += d);
      res.on('end', () => resolve({ status: res.statusCode, body: resp }));
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function patchDoc(accessToken, uid, role, isAdmin) {
  const body = {
    fields: {
      role: { stringValue: role },
      isAdmin: { booleanValue: isAdmin },
      updatedAt: { stringValue: new Date().toISOString() }
    }
  };
  const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=role&updateMask.fieldPaths=isAdmin&updateMask.fieldPaths=updatedAt`;
  return httpsPatch(path, accessToken, body);
}

async function main() {
  const accessToken = getAccessToken();
  console.log('🔑 Using stored access token\n');

  for (const { uid, email, role, isAdmin } of ASSIGNMENTS) {
    console.log(`📌 ${email} (${uid}) → role: ${role}`);
    const res = await patchDoc(accessToken, uid, role, isAdmin);
    if (res.status >= 200 && res.status < 300) {
      console.log(`   ✅ Success — Firestore users/${uid} updated\n`);
    } else {
      console.error(`   ❌ Failed (HTTP ${res.status}): ${res.body}\n`);
    }
  }

  // rohithahubverse@gmail.com: create a pending_role_assignments doc
  console.log('📌 rohithahubverse@gmail.com → role: admin (pending — not in Auth yet)');
  const pendingPath = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/pending_role_assignments/rohithahubverse@gmail.com`;
  const pendingBody = {
    fields: {
      email: { stringValue: 'rohithahubverse@gmail.com' },
      role: { stringValue: 'admin' },
      isAdmin: { booleanValue: true },
      setAt: { stringValue: new Date().toISOString() }
    }
  };
  const pendingRes = await httpsPatch(pendingPath, accessToken, pendingBody);
  if (pendingRes.status >= 200 && pendingRes.status < 300) {
    console.log('   ✅ Pending role assignment saved — will apply on first login\n');
  } else {
    console.error(`   ❌ Failed (HTTP ${pendingRes.status}): ${pendingRes.body}\n`);
  }

  console.log('🎉 All done!');
}

main().catch(err => { console.error('❌', err.message); process.exit(1); });
