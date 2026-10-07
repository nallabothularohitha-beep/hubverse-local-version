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

async function runAudit() {
  console.log("=================== PAYMENT CAPTURE & DATABASE AUDIT ===================");
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;

  const keyId = "rzp_live_SnKtVKMptFKVlN";
  const keySecret = "GDi1CWvDoohKDELwOBRYBdz3";

  console.log("Razorpay Key ID:", keyId);
  const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

  // 1. Fetch Razorpay captured payments (last 100)
  console.log("\n1. Fetching Razorpay Payments...");
  const paymentsResponse = await rzp.payments.all({ count: 100 });
  const rzpPayments = paymentsResponse.items || [];
  console.log(`Fetched ${rzpPayments.length} payments from Razorpay.`);

  const capturedRzp = rzpPayments.filter(p => p.status === 'captured');
  console.log(`Captured Razorpay Payments: ${capturedRzp.length}`);

  // 2. Fetch all registrations from Firestore
  console.log("\n2. Fetching Registrations from Firestore...");
  const regListDoc = await firestoreGet(accessToken, 'registrations?pageSize=1000');
  const dbRegs = (regListDoc.documents || []).map(convertDoc);
  console.log(`Fetched ${dbRegs.length} registrations from Firestore.`);

  const regByPaymentId = new Map();
  const regByCompositeId = new Map();
  dbRegs.forEach(r => {
    if (r.paymentId) regByPaymentId.set(r.paymentId, r);
    regByCompositeId.set(r.id, r);
  });

  // 3. Compare each captured Razorpay payment
  console.log("\n3. Cross-Checking Captured Razorpay Payments against Firestore Registrations...");
  const missingInDb = [];
  const statusMismatches = [];
  let confirmedCount = 0;

  for (const p of capturedRzp) {
    const notes = p.notes || {};
    const compositeId = (notes.uid && notes.eventId) ? `${notes.uid}_${notes.eventId}` : null;
    const dbReg = regByPaymentId.get(p.id) || (compositeId ? regByCompositeId.get(compositeId) : null);

    if (!dbReg) {
      missingInDb.push({
        paymentId: p.id,
        orderId: p.order_id,
        amount: p.amount / 100,
        email: p.email,
        contact: p.contact,
        notes: notes,
        createdAt: new Date(p.created_at * 1000).toISOString()
      });
    } else {
      const isPaid = dbReg.paid === true;
      const isStatusGood = dbReg.status === 'approved' || dbReg.status === 'confirmed' || dbReg.status === 'pending_approval';
      const isPaymentStatusGood = dbReg.paymentStatus === 'Success' || dbReg.paymentStatus === 'captured';

      if (isPaid && isStatusGood && isPaymentStatusGood) {
        confirmedCount++;
      } else {
        statusMismatches.push({
          paymentId: p.id,
          orderId: p.order_id,
          amount: p.amount / 100,
          email: p.email,
          dbDocId: dbReg.id,
          dbStatus: dbReg.status,
          dbPaid: dbReg.paid,
          dbPaymentStatus: dbReg.paymentStatus
        });
      }
    }
  }

  console.log(`\n=================== AUDIT RESULTS ===================`);
  console.log(`✅ Fully Confirmed & Captured Registrations in DB: ${confirmedCount}`);
  console.log(`⚠️ Registrations with Status / Flag Mismatches: ${statusMismatches.length}`);
  console.log(`❌ Captured Razorpay Payments MISSING from DB: ${missingInDb.length}`);

  if (statusMismatches.length > 0) {
    console.log("\n--- STATUS MISMATCHES ---");
    console.log(JSON.stringify(statusMismatches, null, 2));
  }

  if (missingInDb.length > 0) {
    console.log("\n--- MISSING CAPTURED PAYMENTS ---");
    console.log(JSON.stringify(missingInDb, null, 2));
  }

  // Check any registrations in DB with status = payment_pending
  const pendingInDb = dbRegs.filter(r => r.status === 'payment_pending' || (!r.paid && r.paymentId && r.paymentId !== 'FREE_EVENT'));
  console.log(`\n⏳ Registrations in DB in 'payment_pending' / unpaid state: ${pendingInDb.length}`);
  if (pendingInDb.length > 0) {
    console.log(JSON.stringify(pendingInDb.map(r => ({ id: r.id, email: r.email, paymentId: r.paymentId, status: r.status, paid: r.paid })), null, 2));
  }
}

runAudit().catch(err => {
  console.error("Audit failed:", err);
  process.exit(1);
});
