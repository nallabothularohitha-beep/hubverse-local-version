const fs = require('fs');
const Razorpay = require('razorpay');
const auth = require('C:/Users/dheer/AppData/Roaming/npm/node_modules/firebase-tools/lib/auth');

function parseFirestoreValue(val) {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('mapValue' in val) {
    const res = {};
    const fields = val.mapValue.fields || {};
    for (const k in fields) {
      res[k] = parseFirestoreValue(fields[k]);
    }
    return res;
  }
  if ('arrayValue' in val) {
    const values = val.arrayValue.values || [];
    return values.map(parseFirestoreValue);
  }
  return val;
}

function parseFirestoreDoc(doc) {
  if (!doc) return null;
  const id = doc.name ? doc.name.split('/').pop() : '';
  const fields = doc.fields || {};
  const data = { _id: id, _createTime: doc.createTime, _updateTime: doc.updateTime };
  for (const k in fields) {
    data[k] = parseFirestoreValue(fields[k]);
  }
  return data;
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

function decryptObject(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const res = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string") {
      res[k] = decrypt(v);
    } else if (typeof v === "object" && v !== null) {
      res[k] = decryptObject(v);
    } else {
      res[k] = v;
    }
  }
  return res;
}

async function fetchAllCollection(token, collectionId) {
  let docs = [];
  let pageToken = null;
  do {
    let url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/${collectionId}?pageSize=300`;
    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }
    const res = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token }
    });
    const data = await res.json();
    if (data.documents) {
      docs = docs.concat(data.documents.map(parseFirestoreDoc));
    }
    pageToken = data.nextPageToken;
  } while (pageToken);
  return docs;
}

async function fetchDoc(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/${path}`;
  const res = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token }
  });
  if (!res.ok) return { status: res.status, error: await res.text() };
  const data = await res.json();
  return { status: res.status, doc: parseFirestoreDoc(data) };
}

async function checkRohan() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  const keyId = "rzp_live_SnKtVKMptFKVlN";
  const keySecret = "GDi1CWvDoohKDELwOBRYBdz3";
  const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

  const paymentId = "pay_Tm5Bj7AvOxAAU7";
  const targetEmail = "rohanbandaru346@gmail.com";
  const targetPhone = "9154705825";

  console.log("================ 1. RAZORPAY PAYMENT DETAILS ================");
  const p = await rzp.payments.fetch(paymentId);
  console.log("Razorpay Payment:", {
    id: p.id,
    order_id: p.order_id,
    status: p.status,
    amount: p.amount / 100,
    email: p.email,
    contact: p.contact,
    notes: p.notes,
    created_at: new Date(p.created_at * 1000).toLocaleString()
  });

  const uid = p.notes ? p.notes.uid : null;
  const eventId = p.notes ? p.notes.eventId : null;

  console.log(`\nUID from notes: ${uid}`);
  console.log(`Event ID from notes: ${eventId}`);

  console.log("\n================ 2. EVENT DETAILS ================");
  if (eventId) {
    const eventRes = await fetchDoc(token, `events/${eventId}`);
    if (eventRes.status === 200) {
      console.log("Event Doc:", {
        _id: eventRes.doc._id,
        title: eventRes.doc.title || eventRes.doc.name,
        category: eventRes.doc.category,
        organizer: eventRes.doc.organizer || eventRes.doc.hostName,
        tickets: eventRes.doc.tickets,
        pricing: eventRes.doc.pricing
      });
    } else {
      console.log(`Event doc fetch error:`, eventRes);
    }
  }

  console.log("\n================ 3. USER DETAILS ================");
  if (uid) {
    const userRes = await fetchDoc(token, `users/${uid}`);
    if (userRes.status === 200) {
      console.log("User doc:", JSON.stringify(decryptObject(userRes.doc), null, 2));
    } else {
      console.log("User fetch error:", userRes);
    }
  }

  console.log("\n================ 4. CHECK COMPOSITE REGISTRATION (uid_eventId) ================");
  if (uid && eventId) {
    const compRes = await fetchDoc(token, `registrations/${uid}_${eventId}`);
    console.log(`registrations/${uid}_${eventId} status:`, compRes.status);
    if (compRes.status === 200) {
      console.log("Found composite registration:", JSON.stringify(decryptObject(compRes.doc), null, 2));
    }
  }

  console.log("\n================ 5. SCANNING ALL REGISTRATIONS ================");
  const allRegs = await fetchAllCollection(token, 'registrations');
  console.log(`Total registrations fetched: ${allRegs.length}`);

  const matchedRegs = allRegs.filter(r => {
    const decR = decryptObject(r);
    const jsonStr = (JSON.stringify(r) + JSON.stringify(decR)).toLowerCase();
    return jsonStr.includes(paymentId.toLowerCase()) ||
           (p.order_id && jsonStr.includes(p.order_id.toLowerCase())) ||
           (uid && jsonStr.includes(uid.toLowerCase())) ||
           jsonStr.includes("rohan") ||
           jsonStr.includes("bandaru") ||
           jsonStr.includes(targetPhone);
  });

  console.log(`Matched registrations (${matchedRegs.length}):`);
  matchedRegs.forEach(r => {
    console.log(JSON.stringify(decryptObject(r), null, 2));
  });

  console.log("\n================ 6. CHECK ORDERS / PAYMENTS IN DB ================");
  const allPayments = await fetchAllCollection(token, 'payments');
  const matchedPayments = allPayments.filter(pay => {
    const decPay = decryptObject(pay);
    const s = (JSON.stringify(pay) + JSON.stringify(decPay)).toLowerCase();
    return s.includes(paymentId.toLowerCase()) || (uid && s.includes(uid.toLowerCase()));
  });
  console.log(`Matched DB Payments (${matchedPayments.length}):`);
  matchedPayments.forEach(pay => {
    console.log(JSON.stringify(decryptObject(pay), null, 2));
  });

  const allOrders = await fetchAllCollection(token, 'orders');
  const matchedOrders = allOrders.filter(ord => {
    const decOrd = decryptObject(ord);
    const s = (JSON.stringify(ord) + JSON.stringify(decOrd)).toLowerCase();
    return (p.order_id && s.includes(p.order_id.toLowerCase())) || (uid && s.includes(uid.toLowerCase()));
  });
  console.log(`Matched DB Orders (${matchedOrders.length}):`);
  matchedOrders.forEach(ord => {
    console.log(JSON.stringify(decryptObject(ord), null, 2));
  });
}

checkRohan().catch(err => {
  console.error("Execution error:", err);
  process.exit(1);
});
