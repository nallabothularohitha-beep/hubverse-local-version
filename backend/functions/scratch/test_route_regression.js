/**
 * test_route_regression.js
 * End-to-end regression test suite for Hubverse HTTP & Callable routes
 */

const http = require("http");

function makeRequest({ host = "127.0.0.1", port = 5001, path, method = "GET", headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const options = {
      host,
      port,
      path,
      method,
      headers: { ...headers }
    };
    if (body && typeof body === "object") {
      body = JSON.stringify(body);
      options.headers["Content-Type"] = "application/json";
    }
    if (body) {
      options.headers["Content-Length"] = Buffer.byteLength(body);
    }

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: data
        });
      });
    });

    req.on("error", (err) => reject(err));
    if (body) req.write(body);
    req.end();
  });
}

async function runTests() {
  console.log("=== HUBVERSE ROUTE REGRESSION TESTING ===");
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
    }
  }

  // 1. GET /health
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "GET" });
    const json = JSON.parse(res.data);
    assert(res.status === 200 && json.status === "ok", `GET /health returns 200 OK with status: 'ok'`);
  } catch (err) {
    assert(false, `GET /health threw error: ${err.message}`);
  }

  // 2. OPTIONS /health (CORS Preflight)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "OPTIONS" });
    assert(res.status === 204, `OPTIONS /health returns 204 No Content`);
  } catch (err) {
    assert(false, `OPTIONS /health threw error: ${err.message}`);
  }

  // 3. POST /health (Method Not Allowed)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "POST", body: {} });
    assert(res.status === 405, `POST /health returns 405 Method Not Allowed`);
  } catch (err) {
    assert(false, `POST /health threw error: ${err.message}`);
  }

  // 4. GET /events/:id/settings without auth (401)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/evt_test_123/settings", method: "GET" });
    assert(res.status === 401, `GET /events/:id/settings without auth returns 401 Unauthorized`);
  } catch (err) {
    assert(false, `GET /events/:id/settings threw error: ${err.message}`);
  }

  // 5. PATCH /events/:id/settings without auth (401)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/evt_test_123/settings", method: "PATCH", body: { registrationEnabled: true } });
    assert(res.status === 401, `PATCH /events/:id/settings without auth returns 401 Unauthorized`);
  } catch (err) {
    assert(false, `PATCH /events/:id/settings threw error: ${err.message}`);
  }

  // 6. POST /events/:id/settings without auth (401)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/evt_test_123/settings", method: "POST", body: { registrationEnabled: true } });
    assert(res.status === 401, `POST /events/:id/settings without auth returns 401 Unauthorized`);
  } catch (err) {
    assert(false, `POST /events/:id/settings threw error: ${err.message}`);
  }

  // 7. GET /api/events/:id/settings prefix test (401)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/api/events/evt_test_123/settings", method: "GET" });
    assert(res.status === 401, `GET /api/events/:id/settings prefix resolves and returns 401 Unauthorized`);
  } catch (err) {
    assert(false, `GET /api/events/:id/settings threw error: ${err.message}`);
  }

  // 8. GET /api/v1/events/:id/settings prefix test (401)
  try {
    const res = await makeRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/api/v1/events/evt_test_123/settings", method: "GET" });
    assert(res.status === 401, `GET /api/v1/events/:id/settings prefix resolves and returns 401 Unauthorized`);
  } catch (err) {
    assert(false, `GET /api/v1/events/:id/settings threw error: ${err.message}`);
  }

  // 9. POST /razorpayWebhook without signature (400)
  try {
    const res = await makeRequest({
      path: "/hubverse-8d4e2/us-central1/razorpayWebhook",
      method: "POST",
      body: { event: "payment.captured" }
    });
    assert(res.status === 400 && res.data.includes("Invalid signature"), `POST /razorpayWebhook without signature safely returns 400 Invalid signature without crashing`);
  } catch (err) {
    assert(false, `POST /razorpayWebhook threw error: ${err.message}`);
  }

  // 10. POST /razorpayWebhook with invalid signature (400)
  try {
    const res = await makeRequest({
      path: "/hubverse-8d4e2/us-central1/razorpayWebhook",
      method: "POST",
      headers: { "x-razorpay-signature": "bogus_signature_12345" },
      body: { event: "payment.captured" }
    });
    assert(res.status === 400 && res.data.includes("Invalid signature"), `POST /razorpayWebhook with fake signature safely returns 400 Invalid signature`);
  } catch (err) {
    assert(false, `POST /razorpayWebhook threw error: ${err.message}`);
  }

  // 11. GET /shareEvent
  try {
    const res = await makeRequest({
      path: "/hubverse-8d4e2/us-central1/shareEvent?event=fest_techno_2026",
      method: "GET",
      headers: { "user-agent": "WhatsApp/2.21.11.17 i" }
    });
    assert(res.status === 200 && res.data.includes("<html"), `GET /shareEvent returns 200 HTML with meta tags`);
  } catch (err) {
    assert(false, `GET /shareEvent threw error: ${err.message}`);
  }

  // 12. Check all Cloud Function exports
  const functions = require("../index.js");
  const expectedFunctions = [
    "sendOTP", "verifyOTP", "linkPasswordToExistingAccount",
    "createRazorpayOrder", "verifyRazorpayPayment", "razorpayWebhook", "syncMissedPayments", "verifyPayment",
    "confirmRegistration", "syncRegistrationCount",
    "enrichProfile", "fetchInstituteConfig", "sendEmail", "exploreUsers", "promoteAdmin", "decryptBatch",
    "cleanupLocalhostUrls", "shareEvent", "eventSettingsApi", "api",
    "getDashboardStats", "getActivityFeed", "getAuditLogs",
    "listInstitutes", "createInstitute",
    "listUsers", "getAdminUserRegistry", "updateUserRole", "createUserIdentity",
    "createTimetable", "updateTimetable", "updateScheduleSlot", "deleteTimetable",
    "duplicateTimetable", "publishTimetable", "archiveTimetable", "listTimetables",
    "getTimetable", "getFacultyByClass", "getAcademicConfig", "updateAcademicConfig",
    "notifyOnEventRequest", "notifyOnEventStatusChange"
  ];

  for (const fn of expectedFunctions) {
    assert(typeof functions[fn] === "function", `Exported Cloud Function '${fn}' is defined and is a function`);
  }

  console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error("Test suite fatal error:", err);
  process.exit(1);
});
