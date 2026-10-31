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
    JSON.stringify({ email })
  );
  if (res.body.accounts && res.body.accounts.length > 0) return res.body.accounts[0];
  return null;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  console.log('✅ Access token obtained');

  // Search Auth by old email
  const authUser = await searchAuth(accessToken, 'aliashraf13054@gmail.com');
  console.log('Auth user search for aliashraf13054@gmail.com:', authUser ? JSON.stringify(authUser, null, 2) : 'Not found');

  // Search Auth by new email
  const authUserNew = await searchAuth(accessToken, 'jogipoornasai@gmail.com');
  console.log('Auth user search for jogipoornasai@gmail.com:', authUserNew ? JSON.stringify(authUserNew, null, 2) : 'Not found');

  // Fetch users collection docs
  let pageSize = 300;
  let pageToken = '';
  let allUsers = [];

  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        const unwrapped = unwrapFirestoreDoc(d);
        allUsers.push({ raw: d, data: unwrapped });
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  console.log(`Fetched total ${allUsers.length} users from Firestore.`);

  // Find matching users by decrypted fields
  const matches = allUsers.filter(u => {
    const d = u.data;
    const decName = decrypt(d.name) || d.name || '';
    const decEmail = decrypt(d.email) || d.email || '';
    const decPhone = decrypt(d.phone) || decrypt(d.contact) || decrypt(d.phone_number) || d.phone || d.contact || '';
    const decRoll = decrypt(d.roll_no) || decrypt(d.rollNumber) || d.roll_no || d.rollNumber || '';

    return (
      decEmail.toLowerCase().includes('aliashraf') ||
      decEmail.toLowerCase().includes('ashraf') ||
      decEmail.toLowerCase().includes('jogipoornasai') ||
      decName.toLowerCase().includes('ashraf') ||
      decName.toLowerCase().includes('poorna') ||
      decRoll.toLowerCase().includes('24095a0204') ||
      String(decPhone).includes('6302539544') ||
      String(decPhone).includes('7093029381')
    );
  });

  console.log(`\nFound ${matches.length} matching user(s) in Firestore:`);
  for (const m of matches) {
    console.log('UID / Doc ID:', m.data._id);
    const decryptedSummary = {};
    for (const [k, v] of Object.entries(m.data)) {
      if (typeof v === 'string') decryptedSummary[k] = decrypt(v);
      else decryptedSummary[k] = v;
    }
    console.log('Decrypted Data:', JSON.stringify(decryptedSummary, null, 2));
    console.log('Raw Doc fields:', JSON.stringify(m.raw.fields, null, 2));
  }

  // Also check registrations collection
  console.log('\nChecking registrations collection...');
  pageToken = '';
  let allRegs = [];
  do {
    let url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations?pageSize=${pageSize}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body.documents) {
      for (const d of res.body.documents) {
        const unwrapped = unwrapFirestoreDoc(d);
        allRegs.push({ raw: d, data: unwrapped });
      }
    }
    pageToken = res.body.nextPageToken || '';
  } while (pageToken);

  console.log(`Fetched total ${allRegs.length} registrations.`);
  const regMatches = allRegs.filter(r => {
    const d = r.data;
    const decName = decrypt(d.name || d.userName || d.fullName) || '';
    const decEmail = decrypt(d.email || d.userEmail) || '';
    const decPhone = decrypt(d.phone || d.contact || d.mobile) || '';
    const decRoll = decrypt(d.roll_no || d.rollNumber || d.rollNo) || '';
    return (
      decEmail.toLowerCase().includes('aliashraf') ||
      decEmail.toLowerCase().includes('jogipoornasai') ||
      decName.toLowerCase().includes('ashraf') ||
      decName.toLowerCase().includes('poorna') ||
      decRoll.toLowerCase().includes('24095a0204') ||
      String(decPhone).includes('6302539544') ||
      String(decPhone).includes('7093029381')
    );
  });
  console.log(`Found ${regMatches.length} matching registrations:`);
  for (const r of regMatches) {
    console.log('Reg Doc ID:', r.data._id);
    const decryptedSummary = {};
    for (const [k, v] of Object.entries(r.data)) {
      if (typeof v === 'string') decryptedSummary[k] = decrypt(v);
      else decryptedSummary[k] = v;
    }
    console.log('Decrypted Reg:', JSON.stringify(decryptedSummary, null, 2));
  }
}

main().catch(console.error);
