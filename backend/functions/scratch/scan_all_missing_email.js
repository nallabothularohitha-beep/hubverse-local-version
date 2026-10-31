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
  const data = { _id: id };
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
    if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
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
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) return null;
  const data = await res.json();
  return parseFirestoreDoc(data);
}

async function scanAllAnomalousRegistrations() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  console.log("Fetching all registrations...");
  const allRegs = await fetchAllCollection(token, 'registrations');
  console.log(`Fetched ${allRegs.length} total registrations.`);

  // Filter for PAID registrations with MISSING or EMPTY top-level email
  const missingEmailPaid = [];

  for (const r of allRegs) {
    const isPaid = Boolean(
      r.paid === true ||
      r.paymentStatus === 'Success' ||
      r.paymentStatus === 'captured' ||
      (r.paymentId && r.paymentId.startsWith('pay_'))
    );

    const hasTopLevelEmail = Boolean(r.email && typeof r.email === 'string' && r.email.trim() !== "");

    if (isPaid && !hasTopLevelEmail) {
      missingEmailPaid.push(r);
    }
  }

  console.log(`\n======================================================`);
  console.log(`🚨 FOUND ${missingEmailPaid.length} PAID REGISTRATIONS WITH MISSING/EMPTY EMAIL!`);
  console.log(`======================================================\n`);

  const detailedCases = [];

  for (const r of missingEmailPaid) {
    const uid = r.uid || (r._id.includes('_') ? r._id.split('_')[0] : null);
    const eventId = r.eventId || (r._id.includes('_') ? r._id.split('_')[1] : null);

    let userDoc = null;
    if (uid) {
      userDoc = await fetchDoc(token, `users/${uid}`);
    }

    const decUser = userDoc ? decryptObject(userDoc) : {};
    const decReg = decryptObject(r);

    detailedCases.push({
      regId: r._id,
      uid: uid,
      eventId: eventId,
      event_title: r.event_title || "Unknown Event",
      paymentId: r.paymentId,
      orderId: r.orderId,
      amount: r.amount || r.finalPrice,
      status: r.status,
      recoveredVia: r.recoveredVia || r.recoveredBy || "none",
      // What data was missing in registration:
      missingInReg: {
        email: !r.email,
        name: !r.name,
        phone: !r.phone,
        institute: !r.institute
      },
      // What data exists in user profile:
      userProfile: {
        name: decUser.name || decUser.displayName || "(None)",
        email: decUser.email || "(None)",
        phone: decUser.phone || "(None)",
        institute: decUser.institute || "(None)"
      }
    });
  }

  console.log(JSON.stringify(detailedCases, null, 2));

  // Also group by Event Title
  const eventCounts = {};
  detailedCases.forEach(c => {
    eventCounts[c.event_title] = (eventCounts[c.event_title] || 0) + 1;
  });
  console.log("\nBreakdown by Event:");
  console.log(JSON.stringify(eventCounts, null, 2));
}

scanAllAnomalousRegistrations().catch(console.error);
