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

async function main() {
  const accessToken = getStoredAccessToken();
  const res = await httpsGet(
    'firestore.googleapis.com',
    `/v1/projects/${PROJECT_ID}/databases/(default)/documents/events`,
    { 'Authorization': `Bearer ${accessToken}` }
  );
  console.log("Status:", res.status);
  console.log("Body:", JSON.stringify(res.body, null, 2).slice(0, 500));
}

main().catch(console.error);
