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
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const eventId = "yiHzbruzed4p3WdkrHFb";

  console.log("=== INSPECT ALL REGISTRATIONS FOR EVENT " + eventId + " ===");
  const queryRes = await httpsPost(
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

  const list = [];
  if (Array.isArray(queryRes.body)) {
    for (const r of queryRes.body) {
      if (r.document) {
        list.push(convertDoc(r.document));
      }
    }
  }

  console.log(`Found ${list.length} registration(s):`);
  list.forEach((reg, i) => {
    console.log(`\n--- [${i+1}] ${reg.name} (${reg.email}) ---`);
    console.log("Status:", reg.status, "| Paid:", reg.paid);
    console.log("Amount:", reg.amount, "| BasePrice:", reg.basePrice, "| FinalPrice:", reg.finalPrice);
    console.log("Company:", reg.company, "| JobTitle:", reg.job_title, "| Institute:", reg.institute, "| Branch:", reg.branch, "| Year:", reg.year);
    console.log("Registration Data:", JSON.stringify(reg.registration_data, null, 2));
  });
}

main().catch(console.error);
