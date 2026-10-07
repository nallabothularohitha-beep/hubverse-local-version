const https = require('https');
const fs = require('fs');

const PROJECT_ID = 'hubverse-8d4e2';

function getStoredAccessToken() {
  const config = JSON.parse(fs.readFileSync('C:/Users/dheer/.config/configstore/firebase-tools.json', 'utf8'));
  return config.tokens.access_token;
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
  const res = { _id: doc.name ? doc.name.split('/').pop() : undefined, _fullPath: doc.name };
  for (const [k, v] of Object.entries(doc.fields)) {
    res[k] = convertValue(v);
  }
  return res;
}

async function runQuery(accessToken, collectionId) {
  const query = {
    structuredQuery: {
      from: [{ collectionId }]
    }
  };
  const res = await httpsPost(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify(query)
  );
  const list = [];
  if (Array.isArray(res.body)) {
    for (const r of res.body) {
      if (r.document) {
        list.push(convertDoc(r.document));
      }
    }
  } else {
    console.error("Query error:", res.body);
  }
  return list;
}

async function listDocuments(accessToken, collectionPath) {
  let docs = [];
  let pageToken = '';
  do {
    const url = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionPath}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await httpsGet('firestore.googleapis.com', url, { 'Authorization': `Bearer ${accessToken}` });
    if (res.body && res.body.documents) {
      docs.push(...res.body.documents.map(convertDoc));
    }
    pageToken = res.body?.nextPageToken;
  } while (pageToken);
  return docs;
}

async function main() {
  const accessToken = getStoredAccessToken();
  const targetPaymentId = "pay_TjOdEaSE0asYpS";
  const targetEmail = "chandramahesh0804@gmail.com";
  const targetPhone = "7702550922";

  console.log("=== 1. SEARCH USERS ===");
  const users = await listDocuments(accessToken, 'users');
  console.log(`Total users in DB: ${users.length}`);
  const matchedUsers = users.filter(u => {
    const s = JSON.stringify(u).toLowerCase();
    return s.includes("chandramahesh") || s.includes("7702550922");
  });
  console.log(`Matched users (${matchedUsers.length}):`, JSON.stringify(matchedUsers, null, 2));

  console.log("\n=== 2. SEARCH EVENTS ===");
  const events = await listDocuments(accessToken, 'events');
  console.log(`Total events in DB: ${events.length}`);
  const sscEvents = events.filter(e => {
    const t = (e.title || e.name || "").toLowerCase();
    return t.includes("student") || t.includes("congress") || t.includes("section");
  });
  console.log(`Matched SSC events (${sscEvents.length}):`);
  sscEvents.forEach(e => {
    console.log(`- Event ID: ${e._id} | Title: "${e.title || e.name}" | HostId: ${e.hostId || e.creatorId} | TicketPrice: ${e.ticketPrice || e.price || e.fee}`);
  });

  const eventId = sscEvents.length > 0 ? sscEvents[0]._id : null;

  console.log("\n=== 3. SEARCH REGISTRATIONS ===");
  const registrations = await listDocuments(accessToken, 'registrations');
  console.log(`Total registrations in DB: ${registrations.length}`);
  
  const matchedRegs = registrations.filter(r => {
    const s = JSON.stringify(r).toLowerCase();
    return s.includes("chandramahesh") || 
           s.includes("7702550922") || 
           s.includes(targetPaymentId.toLowerCase()) ||
           (matchedUsers.length > 0 && matchedUsers.some(u => r.userId === u._id || r.uid === u._id));
  });

  console.log(`Matched registrations for Chandramahesh (${matchedRegs.length}):`);
  console.log(JSON.stringify(matchedRegs, null, 2));

  if (eventId) {
    const sscRegs = registrations.filter(r => r.eventId === eventId);
    console.log(`\n=== 4. ALL REGISTRATIONS FOR EVENT ${eventId} (${sscEvents[0].title}) ===`);
    console.log(`Total attendees registered for this event: ${sscRegs.length}`);
    sscRegs.forEach((r, idx) => {
      console.log(`[${idx+1}] ID: ${r._id} | Name: ${r.name || r.userName || r.fullName} | Email: ${r.email || r.userEmail} | Status: ${r.status} | Paid: ${r.paid} | PaymentStatus: ${r.paymentStatus} | PaymentId: ${r.paymentId} | Amount: ${r.amount || r.finalPrice}`);
    });
  }
}

main().catch(console.error);
