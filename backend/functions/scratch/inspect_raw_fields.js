const fs = require('fs');
const https = require('https');
const PROJECT_ID = 'hubverse-8d4e2';

function getStoredAccessToken() {
  const config = JSON.parse(fs.readFileSync('C:/Users/dheer/.config/configstore/firebase-tools.json', 'utf8'));
  return config.tokens.access_token;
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
  const token = getStoredAccessToken();
  const doc2 = await httpsGet('firestore.googleapis.com', `/v1/projects/${PROJECT_ID}/databases/(default)/documents/registrations/5Ey2uexZGKQ3YpEsOQE9eUUZnXC2_yiHzbruzed4p3WdkrHFb`, { 'Authorization': `Bearer ${token}` });
  console.log("=== RAW FIELDS IN FIRESTORE FOR APPROVED REGISTRATION ===");
  console.log(JSON.stringify(doc2.body.fields, null, 2));
}

main().catch(console.error);
