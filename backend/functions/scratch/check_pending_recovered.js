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

async function checkPending() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const keyId = "rzp_live_SnKtVKMptFKVlN";
  const keySecret = "GDi1CWvDoohKDELwOBRYBdz3";

  const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

  // Fetch all registrations from Firestore
  const regListDoc = await firestoreGet(accessToken, 'registrations?pageSize=1000');
  const dbRegs = (regListDoc.documents || []).map(convertDoc);

  const pending = dbRegs.filter(r => r.status === 'payment_pending');
  console.log(`Checking ${pending.length} pending registrations against Razorpay...`);

  // Fetch last 100 payments from Razorpay
  const paymentsResponse = await rzp.payments.all({ count: 100 });
  const rzpPayments = paymentsResponse.items || [];

  const recoveredCandidates = [];

  for (const reg of pending) {
    const [uid, eventId] = reg.id.split('_');
    
    // Look for matching payment by notes or email
    const match = rzpPayments.find(p => {
      if (p.status !== 'captured') return false;
      const n = p.notes || {};
      if (n.uid === uid && n.eventId === eventId) return true;
      if (n.uid === uid) return true;
      if (reg.email && p.email && reg.email.toLowerCase() === p.email.toLowerCase()) return true;
      if (reg.paymentId && reg.paymentId === p.id) return true;
      return false;
    });

    if (match) {
      recoveredCandidates.push({
        regId: reg.id,
        userEmail: reg.email,
        paymentId: match.id,
        paymentAmount: match.amount / 100,
        paymentStatus: match.status,
        paymentEmail: match.email,
        paymentCreatedAt: new Date(match.created_at * 1000).toISOString()
      });
    }
  }

  console.log(`\nFound ${recoveredCandidates.length} registrations stuck in payment_pending that have captured Razorpay payments:`);
  console.log(JSON.stringify(recoveredCandidates, null, 2));
}

checkPending().catch(console.error);
