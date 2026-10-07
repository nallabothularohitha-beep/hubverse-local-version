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

function convertValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return decrypt(v.stringValue);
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
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined, _path: doc.name };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const eventId = "yiHzbruzed4p3WdkrHFb";

  console.log("=== 1. SEARCH ALL REGISTRATIONS FOR DHEERAJ ===");
  const queryRes = await httpsPost(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'registrations', allDescendants: true }]
      }
    })
  );

  const dheerajRegs = [];
  if (Array.isArray(queryRes.body)) {
    for (const r of queryRes.body) {
      if (r.document) {
        const d = convertDoc(r.document);
        const str = JSON.stringify(d).toLowerCase() + " " + JSON.stringify(r.document).toLowerCase();
        if (str.includes("dheeraj") || str.includes("kar123thika") || str.includes("24071a05t2")) {
          dheerajRegs.push({ raw: r.document, parsed: d });
        }
      }
    }
  }

  console.log(`Found ${dheerajRegs.length} registration documents matching Dheeraj:`);
  console.log(JSON.stringify(dheerajRegs, null, 2));

  console.log("\n=== 2. SEARCH USERS FOR DHEERAJ ===");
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

  const dheerajUsers = [];
  if (Array.isArray(userQuery.body)) {
    for (const r of userQuery.body) {
      if (r.document) {
        const u = convertDoc(r.document);
        const str = JSON.stringify(u).toLowerCase() + " " + JSON.stringify(r.document).toLowerCase();
        if (str.includes("dheeraj") || str.includes("kar123thika") || str.includes("24071a05t2")) {
          dheerajUsers.push({ raw: r.document, parsed: u });
        }
      }
    }
  }

  console.log(`Found ${dheerajUsers.length} user documents matching Dheeraj:`);
  console.log(JSON.stringify(dheerajUsers, null, 2));

  console.log("\n=== 3. CURRENT REGISTRATIONS FOR EVENT " + eventId + " ===");
  const eventRegsQuery = await httpsPost(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'registrations' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'eventId' },
            op: 'EQUAL',
            value: { stringValue: eventId }
          }
        }
      }
    })
  );

  const currentEventRegs = [];
  if (Array.isArray(eventRegsQuery.body)) {
    for (const r of eventRegsQuery.body) {
      if (r.document) {
        currentEventRegs.push(convertDoc(r.document));
      }
    }
  }
  console.log(`Current event has ${currentEventRegs.length} registration(s):`);
  currentEventRegs.forEach((r, idx) => {
    console.log(`[${idx+1}] ID: ${r._id} | Name: ${r.name} | Email: ${r.email} | Status: ${r.status}`);
  });
}

main().catch(console.error);
