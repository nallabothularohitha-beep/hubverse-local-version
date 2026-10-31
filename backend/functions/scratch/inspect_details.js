const fs = require('fs');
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
  const data = { _id: id, _name: doc.name, _createTime: doc.createTime, _updateTime: doc.updateTime };
  for (const k in fields) {
    data[k] = parseFirestoreValue(fields[k]);
  }
  return data;
}

async function fetchDoc(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/${path}`;
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) return { status: res.status, error: await res.text() };
  const data = await res.json();
  return { status: res.status, doc: parseFirestoreDoc(data) };
}

async function fetchCollection(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/${path}`;
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) return { status: res.status, error: await res.text() };
  const data = await res.json();
  return { status: res.status, docs: (data.documents || []).map(parseFirestoreDoc) };
}

async function main() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  const eventId = "yiHzbruzed4p3WdkrHFb";
  const uid = "CfWdgEDzZNNuhseE4ejEP63iu1c2";
  const regId = `${uid}_${eventId}`;

  console.log("=== 1. EVENT yiHzbruzed4p3WdkrHFb ===");
  const ev = await fetchDoc(token, `events/${eventId}`);
  console.log(JSON.stringify(ev.doc, null, 2));

  console.log("\n=== 2. ROOT REGISTRATION registrations/" + regId + " ===");
  const reg = await fetchDoc(token, `registrations/${regId}`);
  console.log(JSON.stringify(reg.doc, null, 2));

  console.log("\n=== 3. USER SUBCOLLECTION users/" + uid + "/registrations ===");
  const userSub = await fetchCollection(token, `users/${uid}/registrations`);
  console.log(JSON.stringify(userSub, null, 2));
}

main().catch(console.error);
