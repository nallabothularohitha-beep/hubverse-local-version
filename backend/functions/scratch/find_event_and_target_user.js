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
  console.log('\n2. Searching events collection...');
  let pageSize = 300;
  let pageToken = '';
  let allEvents = [];

  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        const unwrapped = unwrapFirestoreDoc(d);
        allEvents.push({ raw: d, data: unwrapped });
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  console.log(`Total events found: ${allEvents.length}`);

  const matchingEvents = allEvents.filter(e => {
    const title = (e.data.title || e.data.name || e.data.event_title || '').toLowerCase();
    return title.includes('startup') || title.includes('connect') || title.includes('vj');
  });

  console.log(`Matching events count: ${matchingEvents.length}`);
  for (const ev of matchingEvents) {
    console.log('--- MATCHING EVENT ---');
    console.log('ID:', ev.data._id);
    console.log('Title:', ev.data.title || ev.data.name);
    console.log('Host/Owner/CreatedBy fields:');
    console.log('  created_by:', ev.data.created_by, 'createdBy:', ev.data.createdBy);
    console.log('  owner:', ev.data.owner, 'ownerId:', ev.data.ownerId);
    console.log('  host:', ev.data.host, 'hostId:', ev.data.hostId, 'hostEmail:', ev.data.hostEmail);
    console.log('  organizer:', ev.data.organizer, 'organizer_email:', ev.data.organizer_email);
    console.log('  club:', ev.data.club, 'organization:', ev.data.organization);
    console.log('Full Event Data:', JSON.stringify(ev.data, null, 2));
    console.log('Raw Doc fields:', JSON.stringify(ev.raw.fields, null, 2));
  }

  // 3. Search users for target email
  console.log('\n3. Searching users collection for target email or UID...');
  pageToken = '';
  let allUsers = [];
  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        allUsers.push(unwrapFirestoreDoc(d));
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  const targetUserDoc = allUsers.find(u => {
    const em = (u.email || '').toLowerCase();
    return em === targetEmail.toLowerCase();
  });
  console.log('Target User in Firestore:', JSON.stringify(targetUserDoc, null, 2));
}

main().catch(console.error);
