const https = require('https');
const fs = require('fs');
const Razorpay = require('razorpay');

const PROJECT_ID = 'hubverse-8d4e2';
const CONFIGSTORE_PATH = 'C:/Users/dheer/.config/configstore/firebase-tools.json';

function getStoredTokens() {
  const config = JSON.parse(fs.readFileSync(CONFIGSTORE_PATH, 'utf8'));
  return config.tokens;
}

function firestoreGet(accessToken, path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'firestore.googleapis.com',
      path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error(body));
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function convertValue(field) {
  if (!field) return null;
  if ('stringValue' in field) return field.stringValue;
  if ('booleanValue' in field) return field.booleanValue;
  if ('integerValue' in field) return parseInt(field.integerValue, 10);
  if ('doubleValue' in field) return field.doubleValue;
  if ('timestampValue' in field) return field.timestampValue;
  if ('nullValue' in field) return null;
  if ('mapValue' in field) {
    const res = {};
    for (const [k, v] of Object.entries(field.mapValue.fields || {})) {
      res[k] = convertValue(v);
    }
    return res;
  }
  if ('arrayValue' in field) {
    return (field.arrayValue.values || []).map(convertValue);
  }
  return null;
}

function convertDoc(doc) {
  const data = {};
  if (doc.fields) {
    for (const [k, v] of Object.entries(doc.fields)) {
      data[k] = convertValue(v);
    }
  }
  const id = doc.name ? doc.name.split('/').pop() : '';
  return { id, ...data };
}

async function inspectTwoPayments() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const keyId = "rzp_live_SnKtVKMptFKVlN";
  const keySecret = "GDi1CWvDoohKDELwOBRYBdz3";

  const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

  const targetPayments = ["pay_TjmHGHOXaVCNfH", "pay_TjmsyD0aNJZXik"];
  const targetEmails = ["nvishnupriya369@gmail.com", "bhashwinigoud789@gmail.com"];

  console.log("================ 1. RAZORPAY PAYMENT DETAILS ================");
  for (const pid of targetPayments) {
    try {
      const p = await rzp.payments.fetch(pid);
      console.log(`\nPayment [${pid}]:`);
      console.log({
        id: p.id,
        order_id: p.order_id,
        status: p.status,
        amount: p.amount / 100,
        currency: p.currency,
        email: p.email,
        contact: p.contact,
        method: p.method,
        notes: p.notes,
        created_at: new Date(p.created_at * 1000).toLocaleString()
      });

      if (p.order_id) {
        try {
          const ord = await rzp.orders.fetch(p.order_id);
          console.log(`Order details for [${p.order_id}]:`, {
            id: ord.id,
            amount: ord.amount / 100,
            status: ord.status,
            notes: ord.notes
          });
        } catch (oe) {
          console.log(`Error fetching order ${p.order_id}:`, oe.message);
        }
      }
    } catch (err) {
      console.error(`Error fetching ${pid}:`, err.message);
    }
  }

  console.log("\n================ 2. FIRESTORE USER LOOKUP ================");
  const usersListDoc = await firestoreGet(accessToken, 'users?pageSize=1000');
  const dbUsers = (usersListDoc.documents || []).map(convertDoc);

  for (const email of targetEmails) {
    const matched = dbUsers.filter(u => (u.email || '').toLowerCase() === email.toLowerCase());
    console.log(`\nUser for email [${email}]: found ${matched.length}`);
    console.log(JSON.stringify(matched, null, 2));
  }

  console.log("\n================ 3. FIRESTORE REGISTRATIONS LOOKUP ================");
  const regListDoc = await firestoreGet(accessToken, 'registrations?pageSize=1000');
  const dbRegs = (regListDoc.documents || []).map(convertDoc);

  for (const pid of targetPayments) {
    const byPid = dbRegs.filter(r => r.paymentId === pid || (r.paymentIds && r.paymentIds.includes(pid)));
    console.log(`Registrations with paymentId [${pid}]: found ${byPid.length}`);
    if (byPid.length > 0) console.log(JSON.stringify(byPid, null, 2));
  }

  for (const email of targetEmails) {
    const byEmail = dbRegs.filter(r => (r.email || '').toLowerCase() === email.toLowerCase());
    console.log(`Registrations with email [${email}]: found ${byEmail.length}`);
    if (byEmail.length > 0) console.log(JSON.stringify(byEmail, null, 2));
  }
}

inspectTwoPayments().catch(console.error);
