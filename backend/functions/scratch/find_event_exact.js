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

function decrypt(token) {
  if (!token) return "";
  const tokenStr = String(token);
  if (tokenStr.startsWith("v2:") && !tokenStr.substring(3).includes(":")) {
    try {
      const scrambled = tokenStr.substring(3);
      const decoded = Buffer.from(scrambled, 'base64').toString('binary');
      const decrypted = Array.from(decoded)
          .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
          .join('');
      return decrypted;
    } catch (e) {
      return token;
    }
  }
  return token;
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

async function searchAuth(accessToken, email) {
  const res = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:lookup`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ email: [email] })
  );
  if (res.body.accounts && res.body.accounts.length > 0) return res.body.accounts[0];
  return null;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const targetEmail = "vjstartups25@gmail.com";

  console.log('1. Checking Auth for target email:', targetEmail);
  const targetAuth = await searchAuth(accessToken, targetEmail);
  console.log('Target Auth:', JSON.stringify(targetAuth, null, 2));

  // 2. Fetch all events
  let pageSize = 300;
  let pageToken = '';
  let allEvents = [];

  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        allEvents.push({ raw: d, data: unwrapFirestoreDoc(d) });
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  console.log(`\n2. Total events found: ${allEvents.length}`);

  // List all event titles to be 100% sure we find the exact event
  allEvents.forEach((e, idx) => {
    const title = e.data.title || e.data.name || e.data.event_title || '(no title)';
    if (
      title.toLowerCase().includes('startup') ||
      title.toLowerCase().includes('connect') ||
      title.toLowerCase().includes('vj') ||
      title.toLowerCase().includes('monthly')
    ) {
      console.log(`[Event ${idx}] ID: ${e.data._id} | Title: "${title}" | Host: ${e.data.hostEmail || e.data.host || e.data.createdBy || e.data.organizer || e.data.club}`);
    }
  });

  // 3. Search users with decrypt
  console.log('\n3. Searching users collection...');
  pageToken = '';
  let allUsers = [];
  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        allUsers.push({ raw: d, data: unwrapFirestoreDoc(d) });
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  console.log(`Total users found: ${allUsers.length}`);
  const matchingUsers = allUsers.filter(u => {
    const decEmail = (decrypt(u.data.email) || u.data.email || '').toLowerCase();
    const decName = (decrypt(u.data.name) || u.data.name || '').toLowerCase();
    return (
      decEmail.includes('vjstartups') ||
      decEmail.includes('vjstartup') ||
      decName.includes('vj startup') ||
      decName.includes('vjstartup')
    );
  });

  console.log(`Matching users found: ${matchingUsers.length}`);
  for (const mu of matchingUsers) {
    console.log('User UID:', mu.data._id);
    const decryptedSummary = {};
    for (const [k, v] of Object.entries(mu.data)) {
      if (typeof v === 'string') decryptedSummary[k] = decrypt(v);
      else decryptedSummary[k] = v;
    }
    console.log('Decrypted User:', JSON.stringify(decryptedSummary, null, 2));
  }

  // Also check clubs / organizations / hubs / communities if any exist in Firestore root
  console.log('\n4. Checking other collections: clubs, organizations, communities, institutes...');
  for (const col of ['clubs', 'organizations', 'communities', 'hubs', 'institutes']) {
    const res = await httpsGet('firestore.googleapis.com', `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${col}?pageSize=100`, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      console.log(`Collection ${col}: ${res.body.documents.length} docs`);
      res.body.documents.forEach(doc => {
        const u = unwrapFirestoreDoc(doc);
        const name = u.name || u.title || u.clubName || u.orgName || doc.name;
        if (typeof name === 'string' && (name.toLowerCase().includes('startup') || name.toLowerCase().includes('vj'))) {
          console.log(`  Match in ${col}: [${u._id}] ${JSON.stringify(u)}`);
        }
      });
    }
  }
}

main().catch(console.error);
