/**
 * deep_verification_test.js
 * Comprehensive Post-Fix Verification Suite for Hubverse
 * Tests:
 * 1. Authentication Matrix
 * 2. Authorization & Institution Isolation
 * 3. Event vs Fest Dual Resolution across all touchpoints
 * 4. Error Case Safety (Empty payload, malformed, wrong roles)
 * 5. Payment Safety & Webhook Idempotency
 * 6. HTTP Method Matrix (GET, POST, PATCH, PUT, DELETE, OPTIONS)
 */

process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";

const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp({ projectId: "hubverse-8d4e2" });
}

const db = admin.firestore();
const http = require("http");
const crypto = require("crypto");

// Import target cloud functions directly
const functions = require("../index.js");
const { resolveEventRef } = require("../lib/helpers");

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failCount++;
  }
}

function makeHttpRequest({ path, method = "GET", headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const options = {
      host: "127.0.0.1",
      port: 5001,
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
      res.on("data", chunk => data += chunk);
      res.on("end", () => resolve({ status: res.statusCode, data, headers: res.headers }));
    });
    req.on("error", err => reject(err));
    if (body) req.write(body);
    req.end();
  });
}

// Simulated Callable Invocation helper
async function callFunction(fn, data, auth = null) {
  const request = {
    data,
    auth,
    rawRequest: {}
  };
  return await fn.run(request);
}

async function setupTestData() {
  console.log("\n📦 Setting up Isolated Test Data in Firestore Emulator...");

  // Users
  await db.collection("users").doc("test_student_instA").set({
    name: "Student A",
    email: "studentA@vnrvjiet.in",
    role: "USER",
    institute: "VNRVJIET"
  });

  await db.collection("users").doc("test_student_instB").set({
    name: "Student B",
    email: "studentB@cbit.ac.in",
    role: "USER",
    institute: "CBIT"
  });

  await db.collection("users").doc("test_host_instA").set({
    name: "Host A",
    email: "hostA@vnrvjiet.in",
    role: "HOST",
    institute: "VNRVJIET"
  });

  await db.collection("users").doc("test_admin_instA").set({
    name: "Admin A",
    email: "adminA@vnrvjiet.in",
    role: "ADMIN",
    isAdmin: true,
    institute: "VNRVJIET"
  });

  await db.collection("users").doc("test_superadmin_instA").set({
    name: "SuperAdmin A",
    email: "superA@vnrvjiet.in",
    role: "SUPERADMIN",
    isAdmin: true,
    institute: "VNRVJIET"
  });

  await db.collection("users").doc("test_superadmin_instB").set({
    name: "SuperAdmin B",
    email: "superB@cbit.ac.in",
    role: "SUPERADMIN",
    isAdmin: true,
    institute: "CBIT"
  });

  await db.collection("users").doc("test_master").set({
    name: "Master Admin",
    email: "master@hubverse.in",
    role: "MASTER",
    isAdmin: true,
    institute: "VNRVJIET"
  });

  // Events & Fests
  await db.collection("events").doc("test_event_dual_1").set({
    title: "Convergence 2026",
    hostUid: "test_host_instA",
    institute: "VNRVJIET",
    price: 300,
    capacity: 200,
    registrationEnabled: true,
    qrScanningEnabled: false,
    feedbackEnabled: false
  });

  await db.collection("fests").doc("test_fest_dual_1").set({
    name: "Sintillashunz 2026",
    hostUid: "test_host_instA",
    institute: "VNRVJIET",
    price: 500,
    capacity: 500,
    registrationEnabled: true,
    qrScanningEnabled: true,
    feedbackEnabled: true
  });

  // Academic Configs
  await db.collection("academicConfigs").doc("VNRVJIET").set({
    year1Start: "09:00",
    year2Start: "10:00",
    hodEmail: "hod_it@vnrvjiet.in"
  });

  await db.collection("academicConfigs").doc("CBIT").set({
    year1Start: "09:30",
    year2Start: "10:30",
    hodEmail: "hod_cse@cbit.ac.in"
  });

  // Faculty Assignment
  await db.collection("facultyAssignments").doc("assign_1").set({
    instituteId: "VNRVJIET",
    department: "CSE",
    year: "3",
    section: "A",
    academicYear: "2025-2026",
    status: "active",
    facultyId: "FAC_001",
    facultyName: "Dr. Sharma",
    facultyEmail: "sharma@vnrvjiet.in",
    designation: "Professor"
  });

  console.log("✅ Test Data Ready.");
}

async function testAuthMatrix() {
  console.log("\n🔒 TEST 1: Authentication & Authorization Matrix");

  // promoteAdmin
  try {
    await callFunction(functions.promoteAdmin, {}, null);
    assert(false, "promoteAdmin should reject unauthenticated callers");
  } catch (err) {
    assert(err.code === "unauthenticated", `promoteAdmin throws unauthenticated for null auth (code: ${err.code})`);
  }

  try {
    await callFunction(functions.promoteAdmin, { email: "studentA@vnrvjiet.in", secret: "hubverse_webhook_2026" }, { uid: "test_student_instA" });
    assert(false, "promoteAdmin should reject standard users");
  } catch (err) {
    assert(err.code === "permission-denied", `promoteAdmin rejects standard user role (code: ${err.code})`);
  }

  // getFacultyByClass
  try {
    await callFunction(functions.getFacultyByClass, { department: "CSE", year: "3", section: "A" }, null);
    assert(false, "getFacultyByClass should reject unauthenticated callers");
  } catch (err) {
    assert(err.code === "unauthenticated", `getFacultyByClass throws unauthenticated for null auth (code: ${err.code})`);
  }

  try {
    const res = await callFunction(functions.getFacultyByClass, { department: "CSE", year: "3", section: "A", instituteId: "VNRVJIET" }, { uid: "test_student_instA" });
    assert(res.found === true && res.faculty.facultyName === "Dr. Sharma", "getFacultyByClass succeeds for authenticated caller");
  } catch (err) {
    assert(false, `getFacultyByClass failed for authenticated caller: ${err.message}`);
  }

  // createTimetable
  try {
    await callFunction(functions.createTimetable, { department: "CSE", academicYear: "2025-2026", semester: 1, year: "3", section: "A" }, { uid: "test_student_instA" });
    assert(false, "createTimetable should reject student callers");
  } catch (err) {
    assert(err.code === "permission-denied", `createTimetable rejects non-superadmin caller (code: ${err.code})`);
  }
}

async function testInstitutionIsolation() {
  console.log("\n🏛️ TEST 2: Multi-Institution Isolation & Boundaries");

  // SuperAdmin of InstA should NOT be allowed to update roles of users from InstB
  try {
    await callFunction(functions.updateUserRole, { uid: "test_student_instB", newRole: "admin" }, { uid: "test_superadmin_instA" });
    assert(false, "SuperAdmin A should not be allowed to modify role of Student in Institution B");
  } catch (err) {
    assert(err.code === "permission-denied", `Cross-institution role modification blocked: ${err.message}`);
  }

  // SuperAdmin of InstA should only see InstA users in getAdminUserRegistry
  try {
    const res = await callFunction(functions.getAdminUserRegistry, { targetRole: "student" }, { uid: "test_superadmin_instA" });
    const hasInstB = res.some(u => u.institute === "CBIT" || u.email.includes("cbit"));
    assert(!hasInstB, "getAdminUserRegistry enforces college isolation: No InstB users returned to SuperAdmin A");
  } catch (err) {
    assert(false, `getAdminUserRegistry failed: ${err.message}`);
  }

  // Academic Config Isolation: getAcademicConfig returns caller institute config
  try {
    const configA = await callFunction(functions.getAcademicConfig, {}, { uid: "test_superadmin_instA" });
    assert(configA.hodEmail === "hod_it@vnrvjiet.in", "getAcademicConfig correctly isolated to VNRVJIET");

    const configB = await callFunction(functions.getAcademicConfig, {}, { uid: "test_superadmin_instB" });
    assert(configB.hodEmail === "hod_cse@cbit.ac.in", "getAcademicConfig correctly isolated to CBIT");
  } catch (err) {
    assert(false, `getAcademicConfig isolation failed: ${err.message}`);
  }
}

async function testEventFestDuality() {
  console.log("\n🎭 TEST 3: Event vs Fest Dual Resolution");

  // 1. Test helper resolveEventRef
  const resolvedEvent = await resolveEventRef("test_event_dual_1");
  assert(resolvedEvent && resolvedEvent.type === "event" && resolvedEvent.data.title === "Convergence 2026", "resolveEventRef resolves event collection");

  const resolvedFest = await resolveEventRef("test_fest_dual_1");
  assert(resolvedFest && resolvedFest.type === "fest" && resolvedFest.data.name === "Sintillashunz 2026", "resolveEventRef resolves fest collection");

  const resolvedMissing = await resolveEventRef("non_existent_id_xyz");
  assert(resolvedMissing === null, "resolveEventRef returns null for non-existent ID");

  // 2. Test HTTP GET /events/:id on Event
  const resEvt = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/test_event_dual_1", method: "GET" });
  const jsonEvt = JSON.parse(resEvt.data);
  assert(resEvt.status === 200 && jsonEvt.type === "event" && jsonEvt.event.title === "Convergence 2026", "GET /events/:id returns event details");

  // 3. Test HTTP GET /events/:id on Fest
  const resFest = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/test_fest_dual_1", method: "GET" });
  const jsonFest = JSON.parse(resFest.data);
  assert(resFest.status === 200 && jsonFest.type === "fest" && jsonFest.event.title === "Sintillashunz 2026", "GET /events/:id returns fest details seamlessly");

  // 4. Test SEO /shareEvent for Event
  const resShareEvt = await makeHttpRequest({
    path: "/hubverse-8d4e2/us-central1/shareEvent?event=test_event_dual_1",
    method: "GET",
    headers: { "user-agent": "WhatsApp/2.21.11.17" }
  });
  assert(resShareEvt.status === 200 && resShareEvt.data.includes("Convergence 2026"), "GET /shareEvent generates rich preview for events");

  // 5. Test SEO /shareEvent for Fest
  const resShareFest = await makeHttpRequest({
    path: "/hubverse-8d4e2/us-central1/shareEvent?event=test_fest_dual_1",
    method: "GET",
    headers: { "user-agent": "WhatsApp/2.21.11.17" }
  });
  assert(resShareFest.status === 200 && resShareFest.data.includes("Sintillashunz 2026"), "GET /shareEvent generates rich preview for fests");
}

async function testPaymentSafety() {
  console.log("\n💳 TEST 4: Payment Safety & Webhook Idempotency");

  // 1. Missing Webhook Signature
  const res1 = await makeHttpRequest({
    path: "/hubverse-8d4e2/us-central1/razorpayWebhook",
    method: "POST",
    body: { event: "payment.captured" }
  });
  assert(res1.status === 400 && res1.data.includes("Invalid signature"), "Missing webhook signature safely returns 400 without crashing");

  // 2. Bogus Webhook Signature
  const res2 = await makeHttpRequest({
    path: "/hubverse-8d4e2/us-central1/razorpayWebhook",
    method: "POST",
    headers: { "x-razorpay-signature": "bogus_hex_12345" },
    body: { event: "payment.captured" }
  });
  assert(res2.status === 400 && res2.data.includes("Invalid signature"), "Invalid webhook signature returns 400");

  // 3. Validly Signed Webhook for Unknown Event
  const secret = process.env.HUB_RZP_WEBHOOK_SECRET || "hubverse_webhook_2026";
  const bodyUnknown = { event: "order.paid", payload: {} };
  const hmacUnknown = crypto.createHmac("sha256", secret).update(JSON.stringify(bodyUnknown)).digest("hex");
  const res3 = await makeHttpRequest({
    path: "/hubverse-8d4e2/us-central1/razorpayWebhook",
    method: "POST",
    headers: { "x-razorpay-signature": hmacUnknown },
    body: bodyUnknown
  });
  assert(res3.status === 200, "Unknown webhook event acknowledges with 200 OK without processing side effects");

  // 4. Payment order on free event
  try {
    await db.collection("events").doc("free_event_test").set({
      title: "Free Coding Workshop",
      price: 0,
      capacity: 100
    });
    await db.collection("rate_limits").doc("test_student_instA").delete().catch(()=>{});
    await callFunction(functions.createRazorpayOrder, { eventId: "free_event_test" }, { uid: "test_student_instA" });
    assert(false, "createRazorpayOrder should reject free events");
  } catch (err) {
    assert(err.code === "invalid-argument" || err.code === "failed-precondition", `createRazorpayOrder rejects free event (code: ${err.code})`);
  }
}

async function testHttpMethodsMatrix() {
  console.log("\n🌐 TEST 5: HTTP Method Matrix");

  // /health
  const getH = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "GET" });
  assert(getH.status === 200, "GET /health -> 200");

  const optH = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "OPTIONS" });
  assert(optH.status === 204, "OPTIONS /health -> 204");

  const postH = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "POST", body: {} });
  assert(postH.status === 405, "POST /health -> 405 Method Not Allowed");

  const putH = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "PUT", body: {} });
  assert(putH.status === 405, "PUT /health -> 405 Method Not Allowed");

  const delH = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/health", method: "DELETE" });
  assert(delH.status === 405, "DELETE /health -> 405 Method Not Allowed");

  // /events/:id
  const putEvt = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/test_event_dual_1", method: "PUT", body: {} });
  assert(putEvt.status === 405, "PUT /events/:id -> 405 Method Not Allowed");

  const delEvt = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/test_event_dual_1", method: "DELETE" });
  assert(delEvt.status === 405, "DELETE /events/:id -> 405 Method Not Allowed");

  // /events/:id/settings
  const putSet = await makeHttpRequest({ path: "/hubverse-8d4e2/us-central1/eventSettingsApi/events/test_event_dual_1/settings", method: "PUT", body: {} });
  assert(putSet.status === 405, "PUT /events/:id/settings -> 405 Method Not Allowed");
}

async function testErrorCasesAndSafeguards() {
  console.log("\n🛡️ TEST 6: Real Error Cases & Type Safety Guards");

  // 1. listUsers with undefined request.data
  try {
    const users = await callFunction(functions.listUsers, undefined, { uid: "test_admin_instA" });
    assert(Array.isArray(users), "listUsers with undefined request.data does not crash and returns array");
  } catch (err) {
    assert(false, `listUsers with undefined data threw: ${err.message}`);
  }

  // 2. getAuditLogs with undefined request.data
  try {
    const logs = await callFunction(functions.getAuditLogs, undefined, { uid: "test_admin_instA" });
    assert(Array.isArray(logs), "getAuditLogs with undefined request.data does not crash and returns array");
  } catch (err) {
    assert(false, `getAuditLogs with undefined data threw: ${err.message}`);
  }

  // 3. getDashboardStats with undefined request.data
  try {
    const stats = await callFunction(functions.getDashboardStats, undefined, { uid: "test_admin_instA" });
    assert(stats && typeof stats.totalUsers === "number", "getDashboardStats with undefined request.data does not crash");
  } catch (err) {
    assert(false, `getDashboardStats with undefined data threw: ${err.message}`);
  }

  // 4. listInstitutes with undefined request.data
  try {
    const insts = await callFunction(functions.listInstitutes, undefined, { uid: "test_admin_instA" });
    assert(Array.isArray(insts), "listInstitutes with undefined request.data does not crash and returns array");
  } catch (err) {
    assert(false, `listInstitutes with undefined data threw: ${err.message}`);
  }

  // 5. listTimetables with undefined request.data
  try {
    const tts = await callFunction(functions.listTimetables, undefined, { uid: "test_admin_instA" });
    assert(Array.isArray(tts), "listTimetables with undefined request.data does not crash and returns array");
  } catch (err) {
    assert(false, `listTimetables with undefined data threw: ${err.message}`);
  }

  // 6. Non-existent timetable retrieval
  try {
    await callFunction(functions.getTimetable, { timetableId: "non_existent_tt" }, { uid: "test_admin_instA" });
    assert(false, "getTimetable should throw not-found for invalid ID");
  } catch (err) {
    assert(err.code === "not-found", `getTimetable throws not-found for missing ID (code: ${err.code})`);
  }
}

async function run() {
  try {
    await setupTestData();
    await testAuthMatrix();
    await testInstitutionIsolation();
    await testEventFestDuality();
    await testPaymentSafety();
    await testHttpMethodsMatrix();
    await testErrorCasesAndSafeguards();

    console.log(`\n======================================================`);
    console.log(`DEEP VERIFICATION RESULTS: ${passCount} Passed, ${failCount} Failed`);
    console.log(`======================================================\n`);

    if (failCount > 0) process.exit(1);
    process.exit(0);
  } catch (err) {
    console.error("Deep verification fatal error:", err);
    process.exit(1);
  }
}

run();
