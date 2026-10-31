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
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch(e) { resolve({ status: res.statusCode, body }); }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function httpsPatch(hostname, path, headers, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname, path, method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData), ...headers }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch(e) { resolve({ status: res.statusCode, body }); }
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
        try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
        catch(e) { resolve({ status: res.statusCode, body }); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function encrypt(text) {
  if (!text) return "";
  const tokenStr = String(text);
  const encrypted = Array.from(tokenStr)
      .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
      .join('');
  const b64 = Buffer.from(encrypted, 'binary').toString('base64');
  return "v2:" + b64;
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

async function main() {
  const tokens = getStoredTokens();
  const accessToken = tokens.access_token;
  const uid = "Ek637NGs2hdvMP5YNmD8mXChryN2";

  const newName = "JOGI POORNA SAI AJAY";
  const newEmail = "jogipoornasai@gmail.com";
  const newPhone = "7093029381";
  const encryptedNewPhone = encrypt(newPhone);

  console.log(`Updating Profile for UID: ${uid}`);
  console.log(`New Name: ${newName}`);
  console.log(`New Email: ${newEmail}`);
  console.log(`New Phone: ${newPhone} (Encrypted: ${encryptedNewPhone})`);

  // 1. Update Firebase Auth Account
  console.log('\n1. Updating Firebase Auth...');
  const authUpdateRes = await httpsPost(
    'identitytoolkit.googleapis.com',
    `/v1/projects/${PROJECT_ID}/accounts:update`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({
      localId: uid,
      email: newEmail,
      displayName: newName,
      emailVerified: true
    })
  );
  console.log('Auth Update Result:', JSON.stringify(authUpdateRes.body, null, 2));

  // 2. Update Firestore User Document
  console.log('\n2. Updating Firestore users doc...');
  const userFields = {
    name: { stringValue: newName },
    email: { stringValue: newEmail },
    phone: { stringValue: encryptedNewPhone },
    updated_at: { timestampValue: new Date().toISOString() }
  };
  const updateMask = 'updateMask.fieldPaths=name&updateMask.fieldPaths=email&updateMask.fieldPaths=phone&updateMask.fieldPaths=updated_at';
  const userPatchRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}?${updateMask}`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: userFields })
  );
  console.log('User Doc Update Result Status:', userPatchRes.status);
  if (userPatchRes.status !== 200) {
    console.error('User Doc Update Error:', JSON.stringify(userPatchRes.body, null, 2));
  } else {
    console.log('User Doc successfully updated.');
  }

  // 3. Update Registrations Document
  console.log('\n3. Updating Firestore registrations doc...');
  const regId = "Ek637NGs2hdvMP5YNmD8mXChryN2_yiHzbruzed4p3WdkrHFb";
  const regFields = {
    name: { stringValue: newName },
    email: { stringValue: newEmail }
  };
  const regUpdateMask = 'updateMask.fieldPaths=name&updateMask.fieldPaths=email';
  const regPatchRes = await httpsPatch(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/${regId}?${regUpdateMask}`,
    { 'Authorization': `Bearer ${accessToken}` },
    JSON.stringify({ fields: regFields })
  );
  console.log('Reg Doc Update Result Status:', regPatchRes.status);
  if (regPatchRes.status !== 200) {
    console.error('Reg Doc Update Error:', JSON.stringify(regPatchRes.body, null, 2));
  } else {
    console.log('Reg Doc successfully updated.');
  }

  // 4. Also check payments collection for this order/payment
  console.log('\n4. Checking payments collection...');
  const paymentRes = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/payments/pay_TlNJow1PwPBZFi`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  if (paymentRes.status === 200) {
    console.log('Payment doc found: pay_TlNJow1PwPBZFi');
    console.log('Payment Doc fields:', JSON.stringify(paymentRes.body.fields, null, 2));
    // If payment doc has email/name/phone, let's update it as well
    const payFields = {};
    const payMasks = [];
    if (paymentRes.body.fields.email || paymentRes.body.fields.userEmail) {
      if (paymentRes.body.fields.email) { payFields.email = { stringValue: newEmail }; payMasks.push('updateMask.fieldPaths=email'); }
      if (paymentRes.body.fields.userEmail) { payFields.userEmail = { stringValue: newEmail }; payMasks.push('updateMask.fieldPaths=userEmail'); }
    }
    if (paymentRes.body.fields.name || paymentRes.body.fields.userName) {
      if (paymentRes.body.fields.name) { payFields.name = { stringValue: newName }; payMasks.push('updateMask.fieldPaths=name'); }
      if (paymentRes.body.fields.userName) { payFields.userName = { stringValue: newName }; payMasks.push('updateMask.fieldPaths=userName'); }
    }
    if (paymentRes.body.fields.contact || paymentRes.body.fields.phone) {
      if (paymentRes.body.fields.contact) { payFields.contact = { stringValue: newPhone }; payMasks.push('updateMask.fieldPaths=contact'); }
      if (paymentRes.body.fields.phone) { payFields.phone = { stringValue: newPhone }; payMasks.push('updateMask.fieldPaths=phone'); }
    }
    if (payMasks.length > 0) {
      const payPatch = await httpsPatch(
        'firestore.googleapis.com',
        `/v1/projects/${PROJECT_ID}/databases/(default)/documents/payments/pay_TlNJow1PwPBZFi?${payMasks.join('&')}`,
        { 'Authorization': `Bearer ${accessToken}` },
        JSON.stringify({ fields: payFields })
      );
      console.log('Payment doc update result:', payPatch.status);
    }
  } else {
    console.log('No direct payment doc with ID pay_TlNJow1PwPBZFi found (status: ' + paymentRes.status + ')');
  }

  // 5. Verification step
  console.log('\n================ VERIFICATION ================');
  const verifyUser = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log('Updated User Name in Firestore:', verifyUser.body.fields.name);
  console.log('Updated User Email in Firestore:', verifyUser.body.fields.email);
  console.log('Updated User Phone in Firestore (Decrypted):', decrypt(verifyUser.body.fields.phone.stringValue));

  const verifyReg = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/${regId}`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log('Updated Registration Name in Firestore:', verifyReg.body.fields.name);
  console.log('Updated Registration Email in Firestore:', verifyReg.body.fields.email);
}

main().catch(console.error);
