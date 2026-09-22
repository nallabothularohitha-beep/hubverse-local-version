const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, checkIsAdmin } = require("../helpers");
const { logAuditEvent } = require("./audit");
const admin = require("firebase-admin");

/**
 * Get user institute & verify superadmin/master permissions
 */
const getCallerContext = async (auth) => {
  if (!auth) throw new HttpsError("unauthenticated", "Authentication required.");
  const userDoc = await db.collection("users").doc(auth.uid).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "User profile not found.");
  
  const data = userDoc.data();
  const role = (data.role || "").toUpperCase();
  const instituteId = data.institute || data.institute_name || data.university || "VNRVJIET";

  if (role !== "MASTER" && role !== "HEADADMIN" && role !== "SUPERADMIN" && role !== "ADMIN" && role !== "HOST") {
    throw new HttpsError("permission-denied", "Unauthorized access.");
  }

  return { uid: auth.uid, role, instituteId, data };
};

/**
 * 1. Create Timetable (Draft)
 */
exports.createTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can create timetables.");
  }

  const { department, academicYear, semester, year, section, effectiveFrom, effectiveTo } = request.data || {};
  if (!department || !academicYear || !semester || !year || !section) {
    throw new HttpsError("invalid-argument", "Department, Academic Year, Semester, Year, and Section are required.");
  }

  // Check for duplicate active/draft timetable
  const existing = await db.collection("timetables")
    .where("instituteId", "==", ctx.instituteId)
    .where("department", "==", department)
    .where("academicYear", "==", academicYear)
    .where("semester", "==", parseInt(semester))
    .where("section", "==", section)
    .where("status", "in", ["draft", "published"])
    .get();

  if (!existing.empty) {
    throw new HttpsError("already-exists", "An active or draft timetable already exists for this Class.");
  }

  const newTimetable = {
    instituteId: ctx.instituteId,
    department,
    academicYear,
    semester: parseInt(semester),
    year: String(year),
    section,
    status: "draft",
    effectiveFrom: effectiveFrom || null,
    effectiveTo: effectiveTo || null,
    createdBy: ctx.uid,
    updatedBy: ctx.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  const docRef = await db.collection("timetables").add(newTimetable);

  await logAuditEvent(
    "TIMETABLE_CREATED",
    "Timetable",
    { uid: ctx.uid, role: ctx.role },
    { id: docRef.id, type: "timetable" },
    null,
    newTimetable
  );

  return { id: docRef.id, success: true };
});

/**
 * 2. Update Timetable Metadata
 */
exports.updateTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can update timetables.");
  }

  const { timetableId, status, effectiveFrom, effectiveTo } = request.data || {};
  if (!timetableId) throw new HttpsError("invalid-argument", "Timetable ID required.");

  const docRef = db.collection("timetables").doc(timetableId);
  const doc = await docRef.get();
  if (!doc.exists) throw new HttpsError("not-found", "Timetable not found.");

  const oldData = doc.data();
  if (ctx.role === "SUPERADMIN" && oldData.instituteId !== ctx.instituteId) {
    throw new HttpsError("permission-denied", "Cross-institute access denied.");
  }

  const updatePayload = {
    updatedBy: ctx.uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  if (status) updatePayload.status = status;
  if (effectiveFrom !== undefined) updatePayload.effectiveFrom = effectiveFrom;
  if (effectiveTo !== undefined) updatePayload.effectiveTo = effectiveTo;

  await docRef.update(updatePayload);

  await logAuditEvent(
    "TIMETABLE_UPDATED",
    "Timetable",
    { uid: ctx.uid, role: ctx.role },
    { id: timetableId, type: "timetable" },
    oldData,
    updatePayload
  );

  return { success: true };
});

/**
 * 3. Update Schedule Slot (with Faculty Clash Validation)
 */
exports.updateScheduleSlot = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can edit slots.");
  }

  const { timetableId, day, slotNumber, startTime, endTime, subjectId, facultyId, type, remarks } = request.data || {};
  if (!timetableId || !day || !slotNumber || !subjectId) {
    throw new HttpsError("invalid-argument", "Timetable ID, Day, Slot Number, and Subject are required.");
  }

  const ttDoc = await db.collection("timetables").doc(timetableId).get();
  if (!ttDoc.exists) throw new HttpsError("not-found", "Timetable not found.");

  // Faculty Clash Detection if facultyId is provided
  if (facultyId) {
    const activeTTs = await db.collection("timetables")
      .where("instituteId", "==", ctx.instituteId)
      .where("status", "==", "published")
      .get();

    for (const tt of activeTTs.docs) {
      if (tt.id === timetableId) continue;
      const slotSnap = await tt.ref.collection("schedule")
        .where("day", "==", day)
        .where("slotNumber", "==", parseInt(slotNumber))
        .where("facultyId", "==", facultyId)
        .get();

      if (!slotSnap.empty) {
        throw new HttpsError(
          "failed-precondition",
          `Faculty clash detected! Faculty is already assigned to another class on ${day} Slot ${slotNumber}.`
        );
      }
    }
  }

  const slotId = `${day}_${slotNumber}`;
  const slotRef = db.collection("timetables").doc(timetableId).collection("schedule").doc(slotId);

  const slotData = {
    day,
    slotNumber: parseInt(slotNumber),
    startTime: startTime || "09:00",
    endTime: endTime || "10:00",
    subjectId,
    facultyId: facultyId || null,
    type: type || "Theory",
    remarks: remarks || "",
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await slotRef.set(slotData, { merge: true });

  await logAuditEvent(
    "TIMETABLE_SLOT_UPDATED",
    "Timetable",
    { uid: ctx.uid, role: ctx.role },
    { id: `${timetableId}_${slotId}`, type: "scheduleSlot" },
    null,
    slotData
  );

  return { success: true, slotId };
});

/**
 * 4. Soft Delete (Archive) Timetable
 */
exports.deleteTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can archive timetables.");
  }

  const { timetableId } = request.data || {};
  if (!timetableId) throw new HttpsError("invalid-argument", "Timetable ID required.");
  const docRef = db.collection("timetables").doc(timetableId);
  const doc = await docRef.get();
  if (!doc.exists) throw new HttpsError("not-found", "Timetable not found.");

  await docRef.update({
    status: "archived",
    updatedBy: ctx.uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await logAuditEvent(
    "TIMETABLE_ARCHIVED",
    "Timetable",
    { uid: ctx.uid, role: ctx.role },
    { id: timetableId, type: "timetable" },
    { status: doc.data().status },
    { status: "archived" }
  );

  return { success: true };
});

// Canonical alias for archiveTimetable (ensures backward compatibility and Cloud Function export)
exports.archiveTimetable = exports.deleteTimetable;

/**
 * 5. Publish Timetable
 */
exports.publishTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can publish timetables.");
  }

  const { timetableId } = request.data || {};
  if (!timetableId) throw new HttpsError("invalid-argument", "Timetable ID required.");
  const docRef = db.collection("timetables").doc(timetableId);
  await docRef.update({
    status: "published",
    updatedBy: ctx.uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await logAuditEvent(
    "TIMETABLE_PUBLISHED",
    "Timetable",
    { uid: ctx.uid, role: ctx.role },
    { id: timetableId, type: "timetable" },
    null,
    { status: "published" }
  );

  return { success: true };
});

/**
 * 6. Duplicate Timetable
 */
exports.duplicateTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Super Admin can duplicate timetables.");
  }

  const { sourceTimetableId, targetSection, targetAcademicYear } = request.data || {};
  if (!sourceTimetableId) throw new HttpsError("invalid-argument", "Source Timetable ID required.");
  const sourceRef = db.collection("timetables").doc(sourceTimetableId);
  const sourceDoc = await sourceRef.get();
  if (!sourceDoc.exists) throw new HttpsError("not-found", "Source timetable not found.");

  const data = sourceDoc.data();
  const newTimetable = {
    ...data,
    section: targetSection || `${data.section}_COPY`,
    academicYear: targetAcademicYear || data.academicYear,
    status: "draft",
    createdBy: ctx.uid,
    updatedBy: ctx.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  const newRef = await db.collection("timetables").add(newTimetable);

  // Copy slots
  const slotsSnap = await sourceRef.collection("schedule").get();
  const batch = db.batch();
  slotsSnap.forEach(slot => {
    const newSlotRef = newRef.collection("schedule").doc(slot.id);
    batch.set(newSlotRef, slot.data());
  });
  await batch.commit();

  return { id: newRef.id, success: true };
});

/**
 * 7. List Timetables
 */
exports.listTimetables = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);

  const { department, year, semester, section, status } = request.data || {};
  let query = db.collection("timetables").where("instituteId", "==", ctx.instituteId);

  if (department) query = query.where("department", "==", department);
  if (year) query = query.where("year", "==", String(year));
  if (semester) query = query.where("semester", "==", parseInt(semester));
  if (section) query = query.where("section", "==", section);
  if (status) query = query.where("status", "==", status);

  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
});

/**
 * 8. Get Single Timetable with Slots & Joined Subjects
 */
exports.getTimetable = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);

  const { timetableId } = request.data || {};
  if (!timetableId) throw new HttpsError("invalid-argument", "Timetable ID required.");
  const docRef = db.collection("timetables").doc(timetableId);
  const doc = await docRef.get();
  if (!doc.exists) throw new HttpsError("not-found", "Timetable not found.");

  const timetableData = { id: doc.id, ...doc.data() };
  const slotsSnap = await docRef.collection("schedule").get();

  // Fetch subjects for joining names
  const subjSnap = await db.collection("subjects").where("instituteId", "==", ctx.instituteId).get();
  const subjectMap = {};
  subjSnap.forEach(s => { subjectMap[s.id] = s.data(); subjectMap[s.data().subjectCode] = s.data(); });

  const slots = slotsSnap.docs.map(slotDoc => {
    const sData = slotDoc.data();
    const subj = subjectMap[sData.subjectId] || {};
    return {
      id: slotDoc.id,
      ...sData,
      subjectName: subj.subjectName || sData.subjectId,
      subjectCode: subj.subjectCode || sData.subjectId
    };
  });

  return { timetable: timetableData, schedule: slots };
});

/**
 * 9. Helper API: getFacultyByClass (Exposed for Event Notifications)
 */
exports.getFacultyByClass = onCall({ cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Authentication required.");
  const { department, year, semester, section, academicYear, instituteId } = request.data || {};
  if (!department || !year || !section) {
    throw new HttpsError("invalid-argument", "Department, Year, and Section required.");
  }

  const inst = instituteId || "VNRVJIET";
  let query = db.collection("facultyAssignments")
    .where("instituteId", "==", inst)
    .where("department", "==", department)
    .where("year", "==", String(year))
    .where("section", "==", section)
    .where("status", "==", "active");

  if (academicYear) query = query.where("academicYear", "==", academicYear);

  const snapshot = await query.get();
  if (snapshot.empty) return { found: false, faculty: null };

  const assign = snapshot.docs[0].data();
  return {
    found: true,
    faculty: {
      facultyId: assign.facultyId,
      facultyName: assign.facultyName,
      facultyEmail: assign.facultyEmail,
      designation: assign.designation || "Faculty"
    }
  };
});

/**
 * 10. Get Academic Config (Time Configuration, HOD Emails)
 */
exports.getAcademicConfig = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  
  const docRef = db.collection("academicConfigs").doc(ctx.instituteId);
  const doc = await docRef.get();
  
  if (!doc.exists) {
    return {
      year1Start: "09:00",
      year2Start: "10:00",
      hodEmail: "events@vnrvjiet.in"
    };
  }
  
  return doc.data();
});

/**
 * 11. Update Academic Config
 */
exports.updateAcademicConfig = onCall({ cors: true }, async (request) => {
  const ctx = await getCallerContext(request.auth);
  if (ctx.role !== "MASTER" && ctx.role !== "HEADADMIN" && ctx.role !== "SUPERADMIN") {
    throw new HttpsError("permission-denied", "Only Head Admin can update academic config.");
  }

  const { year1Start, year2Start, hodEmail } = request.data || {};
  
  const payload = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (year1Start) payload.year1Start = year1Start;
  if (year2Start) payload.year2Start = year2Start;
  if (hodEmail) payload.hodEmail = hodEmail;

  await db.collection("academicConfigs").doc(ctx.instituteId).set(payload, { merge: true });

  await logAuditEvent(
    "ACADEMIC_CONFIG_UPDATED",
    "Settings",
    { uid: ctx.uid, role: ctx.role },
    { id: ctx.instituteId, type: "academicConfig" },
    null,
    payload
  );

  return { success: true };
});
