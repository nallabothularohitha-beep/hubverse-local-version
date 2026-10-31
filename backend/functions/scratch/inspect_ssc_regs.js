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

async function main() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  let pageToken = null;
  let sscRegs = [];
  do {
    let url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/registrations?pageSize=300`;
    if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    const data = await res.json();
    if (data.documents) {
      const parsed = data.documents.map(parseFirestoreDoc);
      const filtered = parsed.filter(d => d.eventId === 'yiHzbruzed4p3WdkrHFb');
      sscRegs.push(...filtered);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  console.log(`Total registrations for Section Student Congress'26: ${sscRegs.length}`);
  console.log("\nSample normal registration:");
  const sample = sscRegs.find(r => r.email && r.name);
  console.log(JSON.stringify(decryptObject(sample), null, 2));

  console.log("\nRohan registration in list:");
  const rohan = sscRegs.find(r => r._id.includes('CfWdgEDzZNNuhseE4ejEP63iu1c2'));
  console.log(JSON.stringify(decryptObject(rohan), null, 2));

  const withoutEmail = sscRegs.filter(r => !r.email || r.email.trim() === '');
  console.log(`\nRegistrations in SSC without top-level email: ${withoutEmail.length}`);
  withoutEmail.forEach(r => {
    console.log(`ID: ${r._id}, Name: ${r.name || r.formData?.name}, PaymentId: ${r.paymentId}, Paid: ${r.paid}`);
  });
}

main().catch(console.error);
