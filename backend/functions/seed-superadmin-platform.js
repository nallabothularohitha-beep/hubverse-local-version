const admin = require('firebase-admin');

// Since we are running against local emulator, we set the environment variable
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'; // Make sure this matches your emulator port


// Initialize Firebase Admin with a mock project ID
admin.initializeApp({
  projectId: 'demo-hubverse'
});

const db = admin.firestore();

async function seed() {
  console.log("Seeding Super Admin Platform Data...");

  // 1. Seed Metadata (Dashboard Stats)
  await db.collection("metadata").doc("dashboardStats").set({
    totalUsers: 1540,
    totalEvents: 42,
    totalInstitutes: 5,
    totalRegistrations: 3820,
    totalRevenue: 450000,
    lastUpdated: new Date().toISOString()
  });
  console.log("✅ Dashboard Stats seeded");

  // 2. Seed Audit Logs
  const auditLogs = [
    { action: "INSTITUTE_ADDED", module: "institutes", performedBy: { uid: "superadmin_uid", email: "admin@hubverse.com" }, timestamp: new Date(Date.now() - 1000 * 60 * 15) },
    { action: "ROLE_UPDATED", module: "users", performedBy: { uid: "superadmin_uid", email: "admin@hubverse.com" }, timestamp: new Date(Date.now() - 1000 * 60 * 60) },
    { action: "EVENT_PUBLISHED", module: "events", performedBy: { uid: "host123", email: "host@vnrvjiet.in" }, timestamp: new Date(Date.now() - 1000 * 60 * 120) }
  ];
  
  for (const log of auditLogs) {
    await db.collection("audit_logs").add(log);
  }
  console.log("✅ Audit Logs seeded");

  // 3. Seed Institutes
  const institutes = [
    { name: "VNR Vignana Jyothi Institute", code: "VNRVJIET", short: "VNR", type: "JNTUH", featureFlags: { hasPayments: true, hasQR: true }, subscription: { plan: "enterprise", status: "active", expiryDate: new Date(Date.now() + 1000*60*60*24*365) } },
    { name: "CBIT", code: "CBIT", short: "CBIT", type: "OU", featureFlags: { hasPayments: false, hasQR: true }, subscription: { plan: "pro", status: "active", expiryDate: new Date(Date.now() + 1000*60*60*24*30) } }
  ];

  for (const inst of institutes) {
    await db.collection("institutes").add(inst);
  }
  console.log("✅ Institutes seeded");

  // 4. Seed Superadmin User
  await db.collection("users").doc("superadmin_uid").set({
    name: "Master Admin",
    email: "admin@hubverse.com",
    role: "MASTER",
    is_active: true,
    created_at: new Date()
  });
  console.log("✅ Superadmin seeded");

  // Seed normal users
  for (let i = 1; i <= 20; i++) {
    await db.collection("users").doc(`user_${i}`).set({
      name: `Student ${i}`,
      email: `student${i}@vnrvjiet.in`,
      role: "STUDENT",
      institute: "VNRVJIET",
      is_active: true,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * i)
    });
  }
  console.log("✅ Users seeded");

  // 5. Seed Departments
  const departments = [
    { code: "CSE", name: "Computer Science & Engineering", hod: "Dr. Ramesh", instituteId: "VNRVJIET", status: "active", createdAt: new Date() },
    { code: "ECE", name: "Electronics & Communication Engg", hod: "Dr. Suresh", instituteId: "VNRVJIET", status: "active", createdAt: new Date() },
    { code: "MECH", name: "Mechanical Engineering", hod: "Dr. Verma", instituteId: "VNRVJIET", status: "active", createdAt: new Date() }
  ];
  for (const d of departments) {
    await db.collection("departments").doc(d.code).set(d);
  }
  console.log("✅ Departments seeded");

  // 6. Seed Subjects
  const subjects = [
    { subjectCode: "CS301", subjectName: "Database Management Systems", department: "CSE", semester: 5, credits: 4, instituteId: "VNRVJIET", status: "active" },
    { subjectCode: "CS302", subjectName: "Web Technologies", department: "CSE", semester: 5, credits: 3, instituteId: "VNRVJIET", status: "active" },
    { subjectCode: "CS303", subjectName: "Operating Systems", department: "CSE", semester: 5, credits: 4, instituteId: "VNRVJIET", status: "active" }
  ];
  for (const s of subjects) {
    await db.collection("subjects").doc(`CSE_${s.subjectCode}`).set(s);
  }
  console.log("✅ Subjects seeded");

  // 7. Seed Faculty Assignments
  await db.collection("facultyAssignments").doc("assign_1").set({
    facultyId: "fac_101",
    facultyName: "Prof. Anita",
    facultyEmail: "anita@vnrvjiet.in",
    designation: "Assistant Professor",
    department: "CSE",
    year: "3",
    semester: 5,
    section: "A",
    academicYear: "2026-2027",
    instituteId: "VNRVJIET",
    status: "active",
    createdAt: new Date()
  });
  console.log("✅ Faculty Assignments seeded");

  // 8. Seed Timetable & Schedule
  const ttRef = await db.collection("timetables").add({
    instituteId: "VNRVJIET",
    department: "CSE",
    academicYear: "2026-2027",
    semester: 5,
    year: "3",
    section: "A",
    status: "published",
    effectiveFrom: "2026-08-01",
    effectiveTo: "2026-12-31",
    createdBy: "superadmin_uid",
    createdAt: new Date()
  });

  const slots = [
    { day: "Monday", slotNumber: 1, startTime: "09:00", endTime: "10:00", subjectId: "CS301", facultyId: "fac_101", type: "Theory", remarks: "" },
    { day: "Monday", slotNumber: 2, startTime: "10:00", endTime: "11:00", subjectId: "CS302", facultyId: "fac_101", type: "Lab", remarks: "Lab 3" },
    { day: "Tuesday", slotNumber: 1, startTime: "09:00", endTime: "10:00", subjectId: "CS303", facultyId: "fac_101", type: "Theory", remarks: "" }
  ];
  for (const slot of slots) {
    await ttRef.collection("schedule").doc(`${slot.day}_${slot.slotNumber}`).set(slot);
  }
  console.log("✅ Timetables & Schedules seeded");

  console.log("🎉 Seeding Complete!");
  process.exit(0);
}


seed().catch(console.error);
