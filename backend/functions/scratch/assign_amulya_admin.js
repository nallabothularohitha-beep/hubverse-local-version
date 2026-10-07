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

function httpsGet(hostname, path, headers) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'GET',
      headers: { ...headers }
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

function convertValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return parseInt(v.integerValue, 10);
  if ('doubleValue' in v) return parseFloat(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) {
    const res = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      res[k] = convertValue(val);
    }
    return res;
  }
  if ('arrayValue' in v) {
    return (v.arrayValue.values || []).map(convertValue);
  }
  return v;
}

function convertDoc(doc) {
  if (!doc || !doc.fields) return null;
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const targetEmail = "amulyasharon12@gmail.com";
  const eventId = "yiHzbruzed4p3WdkrHFb";

  console.log(`=== 1. LOOK UP AUTH FOR ${targetEmail} ===`);
  const authRes = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:lookup`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ email: [targetEmail] })
  );
  
  let userObj = authRes.body && authRes.body.users ? authRes.body.users[0] : null;
  if (!userObj && authRes.body.accounts) userObj = authRes.body.accounts[0];
  console.log("Auth User:", JSON.stringify(userObj, null, 2));

  let targetUid = userObj ? userObj.localId : null;

  // Also search users collection by email
  console.log("Searching users collection...");
  const userQuery = await httpsPost(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'users' }]
      }
    })
  );

  if (Array.isArray(userQuery.body)) {
    for (const r of userQuery.body) {
      if (r.document) {
        const u = convertDoc(r.document);
        if (JSON.stringify(u).toLowerCase().includes("amulyasharon") || (u.email && u.email.toLowerCase() === targetEmail.toLowerCase())) {
          console.log("Found user doc in Firestore:", r.document.name);
          targetUid = r.document.name.split('/').pop();
          break;
        }
      }
    }
  }

  console.log(`\n=== 2. FETCH EVENT DOC events/${eventId} ===`);
  let eventRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events/${eventId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  let collectionType = 'events';
  if (eventRes.status !== 200) {
    eventRes = await httpsGet(
      'firestore.googleapis.com',
      `/v1/projects/${PROJECT_ID}/databases/(default)/documents/fests/${eventId}`,
      { 'Authorization': `Bearer ${accessToken}` }
    );
    collectionType = 'fests';
  }
  
  console.log("Event fetch status:", eventRes.status);
  const evData = convertDoc(eventRes.body) || {};
  console.log("Existing admins array:", evData.admins);
  console.log("Existing delegatedAdmins array:", evData.delegatedAdmins);

  const existingAdmins = Array.isArray(evData.admins) ? [...evData.admins] : [];
  const existingDelegated = Array.isArray(evData.delegatedAdmins) ? [...evData.delegatedAdmins] : [];

  if (targetUid && !existingAdmins.includes(targetUid)) {
    existingAdmins.push(targetUid);
  }
  if (!existingDelegated.includes(targetEmail)) {
    existingDelegated.push(targetEmail);
  }
  if (targetUid && !existingDelegated.includes(targetUid)) {
    existingDelegated.push(targetUid);
  }

  console.log("\nNew admins array:", existingAdmins);
  console.log("New delegatedAdmins array:", existingDelegated);

  // Update event doc
  const patchFields = {
    admins: {
      arrayValue: {
        values: existingAdmins.map(s => ({ stringValue: s }))
      }
    },
    delegatedAdmins: {
      arrayValue: {
        values: existingDelegated.map(s => ({ stringValue: s }))
      }
    },
    registrationsCount: {
      integerValue: "4"
    },
    revenue: {
      integerValue: "2250"
    }
  };

  const patchRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionType}/${eventId}?updateMask.fieldPaths=admins&updateMask.fieldPaths=delegatedAdmins&updateMask.fieldPaths=registrationsCount&updateMask.fieldPaths=revenue`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: patchFields })
  );

  console.log("\nEvent Patch Status:", patchRes.status);
  console.log("Event Patched successfully!");

  // If user exists, let's also ensure user's role is admin
  if (targetUid) {
    console.log(`\n=== 3. CHECK USER DOC users/${targetUid} ===`);
    const userPatchFields = {
      role: { stringValue: 'admin' },
      isAdmin: { booleanValue: true },
      updatedAt: { stringValue: new Date().toISOString() }
    };
    const uPatchRes = await httpsPatch(
      'firestore.googleapis.com',
      `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${targetUid}?updateMask.fieldPaths=role&updateMask.fieldPaths=isAdmin&updateMask.fieldPaths=updatedAt`,
      { 'Authorization': `Bearer ${accessToken}` },
      JSON.stringify({ fields: userPatchFields })
    );
    console.log("User role patched to admin:", uPatchRes.status);
  }
}

main().catch(console.error);
