import React, { useState, useEffect } from "react";
import { db, functions } from "../../config/firebase";
import { httpsCallable } from "firebase/functions";
import { collection, getDocs, query, where } from "firebase/firestore";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PERIODS = [
  { num: 1, time: "09:00 - 10:00", label: "Period 1" },
  { num: 2, time: "10:00 - 11:00", label: "Period 2" },
  { num: 3, time: "11:00 - 12:00", label: "Period 3" },
  { num: "lunch", time: "12:00 - 01:00", label: "Lunch Break", isLunch: true },
  { num: 4, time: "01:00 - 02:00", label: "Period 4" },
  { num: 5, time: "02:00 - 03:00", label: "Period 5" },
  { num: 6, time: "03:00 - 04:00", label: "Period 6" }
];

export default function AcademicManagement() {
  const [subTab, setSubTab] = useState("timetables"); // departments, subjects, faculty, timetables, clash, duty
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Filters
  const [deptFilter, setDeptFilter] = useState("CSE");
  const [yearFilter, setYearFilter] = useState("3");
  const [semFilter, setSemFilter] = useState("5");
  const [secFilter, setSecFilter] = useState("A");
  const [acadYearFilter, setAcadYearFilter] = useState("2026-2027");

  // Data states
  const [timetables, setTimetables] = useState([]);
  const [selectedTT, setSelectedTT] = useState(null);
  const [scheduleGrid, setScheduleGrid] = useState({});
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [facultyAssigns, setFacultyAssigns] = useState([]);

  // Faculty-Subject Mapping Modal
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [mappingForm, setMappingForm] = useState({ subjectName: "", facultyName: "", facultyEmail: "" });

  // Slot modal state
  const [editingSlot, setEditingSlot] = useState(null); // { day, slotNumber }
  const [slotForm, setSlotForm] = useState({ subjectId: "", facultyId: "", type: "Theory", remarks: "" });

  useEffect(() => {
    fetchAcademicMetaData();
  }, []);

  useEffect(() => {
    if (subTab === "timetables") fetchTimetables();
    if (subTab === "faculty") fetchFacultyAssigns();
    if (subTab === "departments") fetchDepartments();
    if (subTab === "subjects") fetchSubjects();
  }, [subTab, deptFilter, yearFilter, semFilter, secFilter]);

  const fetchAcademicMetaData = async () => {
    try {
      const [deptSnap, subjSnap] = await Promise.all([
        getDocs(collection(db, "departments")),
        getDocs(collection(db, "subjects"))
      ]);
      setDepartments(deptSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setSubjects(subjSnap.docs.map(s => ({ id: s.id, ...s.data() })));
    } catch (err) {
      console.error("Failed to load metadata:", err);
    }
  };

  const fetchTimetables = async () => {
    setLoading(true);
    try {
      const listFn = httpsCallable(functions, "listTimetables");
      const res = await listFn({
        department: deptFilter,
        year: yearFilter,
        semester: parseInt(semFilter),
        section: secFilter
      });
      const list = res.data || [];
      setTimetables(list);
      if (list.length > 0) {
        loadTimetableDetails(list[0].id);
      } else {
        setSelectedTT(null);
        setScheduleGrid({});
      }
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const loadTimetableDetails = async (ttId) => {
    setLoading(true);
    try {
      const getFn = httpsCallable(functions, "getTimetable");
      const res = await getFn({ timetableId: ttId });
      setSelectedTT(res.data.timetable);
      
      const grid = {};
      (res.data.schedule || []).forEach(slot => {
        const key = `${slot.day}_${slot.slotNumber}`;
        grid[key] = slot;
      });
      setScheduleGrid(grid);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const fetchFacultyAssigns = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, "facultyAssignments"),
        where("department", "==", deptFilter),
        where("section", "==", secFilter)
      );
      const snap = await getDocs(q);
      setFacultyAssigns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    const snap = await getDocs(collection(db, "departments"));
    setDepartments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const fetchSubjects = async () => {
    const snap = await getDocs(collection(db, "subjects"));
    setSubjects(snap.docs.map(s => ({ id: s.id, ...s.data() })));
  };

  const handleCreateTimetable = async () => {
    setLoading(true);
    try {
      const createFn = httpsCallable(functions, "createTimetable");
      await createFn({
        department: deptFilter,
        academicYear: acadYearFilter,
        semester: semFilter,
        year: yearFilter,
        section: secFilter
      });
      setMessage({ type: "success", text: "New Timetable created in Draft state." });
      fetchTimetables();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSlot = async () => {
    if (!selectedTT) return;
    setLoading(true);
    try {
      const saveSlotFn = httpsCallable(functions, "updateScheduleSlot");
      await saveSlotFn({
        timetableId: selectedTT.id,
        day: editingSlot.day,
        slotNumber: editingSlot.slotNumber,
        subjectId: slotForm.subjectId,
        facultyId: slotForm.facultyId,
        type: slotForm.type,
        remarks: slotForm.remarks
      });
      setMessage({ type: "success", text: "Schedule slot updated!" });
      setEditingSlot(null);
      loadTimetableDetails(selectedTT.id);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedTT) return;
    try {
      const pubFn = httpsCallable(functions, "publishTimetable");
      await pubFn({ timetableId: selectedTT.id });
      setMessage({ type: "success", text: "Timetable Published successfully!" });
      loadTimetableDetails(selectedTT.id);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  const handleArchive = async () => {
    if (!selectedTT) return;
    try {
      const delFn = httpsCallable(functions, "deleteTimetable");
      await delFn({ timetableId: selectedTT.id });
      setMessage({ type: "success", text: "Timetable Soft-Deleted (Archived)." });
      fetchTimetables();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  return (
    <div className="academic-mgmt-container" style={{ padding: "28px", color: "#1A1A1A", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ marginBottom: "24px" }}>
        <h2 style={{ fontSize: "24px", fontWeight: "700", color: "#2C1B12", margin: 0 }}>Academic Management</h2>
        <p style={{ color: "rgba(26, 26, 26, 0.6)", fontSize: "14px", marginTop: "4px" }}>Manage branch timetables, faculty assignments, and schedules.</p>
      </div>

      {/* Alert banner */}
      {message && (
        <div style={{
          padding: "14px 20px",
          marginBottom: "20px",
          borderRadius: "12px",
          backgroundColor: message.type === "error" ? "#FCE8E6" : "#E6F4EA",
          color: message.type === "error" ? "#C5221F" : "#137333",
          border: `1px solid ${message.type === "error" ? "rgba(197,34,31,0.2)" : "rgba(19,115,51,0.2)"}`,
          fontSize: "14px",
          fontWeight: "600",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <span>{message.text}</span>
          <button style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: "16px", fontWeight: "bold" }} onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      {/* Module Sub-Tabs (Hubverse Pill Style) */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "24px", overflowX: "auto", paddingBottom: "4px" }}>
        {["timetables", "faculty", "departments", "subjects", "clash", "duty"].map(t => (
          <button
            key={t}
            onClick={() => setSubTab(t)}
            style={{
              padding: "10px 20px",
              background: subTab === t ? "#8B5A2B" : "#FFFFFF",
              color: subTab === t ? "#FFFFFF" : "#1A1A1A",
              border: subTab === t ? "1px solid #8B5A2B" : "1px solid rgba(139, 90, 43, 0.15)",
              borderRadius: "24px",
              cursor: "pointer",
              textTransform: "capitalize",
              fontWeight: "600",
              fontSize: "14px",
              boxShadow: subTab === t ? "0 4px 12px rgba(139, 90, 43, 0.2)" : "0 2px 6px rgba(0,0,0,0.03)",
              transition: "all 0.2s ease"
            }}
          >
            {t === "clash" ? "Class Clash Reports" : t === "duty" ? "Duty Leave" : t}
          </button>
        ))}
      </div>

      {/* Filter Toolbar Card (Hubverse Styled) */}
      <div style={{
        display: "flex",
        gap: "16px",
        alignItems: "center",
        flexWrap: "wrap",
        marginBottom: "24px",
        background: "#FFFFFF",
        padding: "18px 24px",
        borderRadius: "16px",
        border: "1px solid rgba(139, 90, 43, 0.12)",
        boxShadow: "0 8px 20px rgba(44, 27, 18, 0.04)"
      }}>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "700", color: "#8B5A2B", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "4px" }}>Department</label>
          <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={{ padding: "8px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", fontSize: "14px", fontWeight: "600" }}>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="MECH">MECH</option>
            <option value="CIVIL">CIVIL</option>
            <option value="EEE">EEE</option>
            <option value="IT">IT</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "700", color: "#8B5A2B", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "4px" }}>Year</label>
          <select value={yearFilter} onChange={e => setYearFilter(e.target.value)} style={{ padding: "8px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", fontSize: "14px", fontWeight: "600" }}>
            <option value="1">Year 1</option>
            <option value="2">Year 2</option>
            <option value="3">Year 3</option>
            <option value="4">Year 4</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "700", color: "#8B5A2B", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "4px" }}>Semester</label>
          <select value={semFilter} onChange={e => setSemFilter(e.target.value)} style={{ padding: "8px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", fontSize: "14px", fontWeight: "600" }}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "700", color: "#8B5A2B", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "4px" }}>Section</label>
          <select value={secFilter} onChange={e => setSecFilter(e.target.value)} style={{ padding: "8px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", fontSize: "14px", fontWeight: "600" }}>
            <option value="A">Sec A</option>
            <option value="B">Sec B</option>
            <option value="C">Sec C</option>
          </select>
        </div>

        {subTab === "timetables" && (
          <div style={{ marginLeft: "auto", display: "flex", gap: "10px" }}>
            <button onClick={handleCreateTimetable} style={{ padding: "10px 18px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>+ Create Draft</button>
            {selectedTT && (
              <>
                <button onClick={handlePublish} style={{ padding: "10px 18px", background: "#2C1B12", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>Publish</button>
                <button onClick={handleArchive} style={{ padding: "10px 18px", background: "#C5221F", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>Archive</button>
              </>
            )}
          </div>
        )}
      </div>

      {/* TIMETABLES TAB MATRIX - CARD BASED LAYOUT */}
      {subTab === "timetables" && (
        <div style={{ background: "#FFFFFF", padding: "28px", borderRadius: "20px", border: "1px solid rgba(139, 90, 43, 0.12)", boxShadow: "0 8px 24px rgba(44, 27, 18, 0.05)" }}>
          {(() => {
            const DUMMY_SCHEDULE = {
              "Monday_1": { subjectName: "DBMS", subjectId: "CS301", facultyName: "Prof. Anita", type: "Theory" },
              "Monday_2": { subjectName: "Web Technologies", subjectId: "CS302", facultyName: "Dr. Sharma", type: "Theory" },
              "Monday_3": { subjectName: "Data Structures", subjectId: "CS303", facultyName: "Prof. V. Rao", type: "Theory" },
              "Monday_4": { subjectName: "Computer Networks", subjectId: "CS304", facultyName: "Prof. Verma", type: "Theory" },
              "Monday_5": { subjectName: "AI & ML Lab", subjectId: "CS305L", facultyName: "Prof. Rajesh", type: "Lab" },
              "Monday_6": { subjectName: "AI & ML Lab", subjectId: "CS305L", facultyName: "Prof. Rajesh", type: "Lab" },
              "Tuesday_1": { subjectName: "Software Engineering", subjectId: "CS306", facultyName: "Dr. Meera", type: "Theory" },
              "Tuesday_2": { subjectName: "DBMS", subjectId: "CS301", facultyName: "Prof. Anita", type: "Theory" },
              "Wednesday_1": { subjectName: "Computer Networks", subjectId: "CS304", facultyName: "Prof. Verma", type: "Theory" },
              "Wednesday_2": { subjectName: "Web Tech Lab", subjectId: "CS302L", facultyName: "Dr. Sharma", type: "Lab" },
              "Wednesday_3": { subjectName: "Web Tech Lab", subjectId: "CS302L", facultyName: "Dr. Sharma", type: "Lab" },
              "Thursday_1": { subjectName: "Operating Systems", subjectId: "CS307", facultyName: "Prof. Suresh", type: "Theory" },
              "Thursday_2": { subjectName: "Data Structures", subjectId: "CS303", facultyName: "Prof. V. Rao", type: "Theory" },
              "Friday_1": { subjectName: "DBMS Lab", subjectId: "CS301L", facultyName: "Prof. Anita", type: "Lab" },
              "Friday_2": { subjectName: "DBMS Lab", subjectId: "CS301L", facultyName: "Prof. Anita", type: "Lab" },
              "Saturday_1": { subjectName: "Technical Seminar", subjectId: "CS308", facultyName: "Dr. Rajesh Kumar", type: "Theory" }
            };

            const currentTT = selectedTT || {
              id: "demo_tt_101",
              department: deptFilter,
              year: yearFilter,
              semester: semFilter,
              section: secFilter,
              academicYear: acadYearFilter,
              status: "published"
            };

            const activeGrid = Object.keys(scheduleGrid).length > 0 ? scheduleGrid : DUMMY_SCHEDULE;

            return (
              <div>
                <div style={{ marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <h4 style={{ fontSize: "18px", fontWeight: "800", color: "#2C1B12", margin: 0 }}>
                      Active Schedule: {currentTT.department} - Year {currentTT.year} Sec {currentTT.section} ({currentTT.academicYear || "2026-2027"})
                    </h4>
                    <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "rgba(26, 26, 26, 0.6)" }}>
                      Interactive Card Grid • Click any period card to edit subject or faculty assignment.
                    </p>
                  </div>
                  <span style={{
                    padding: "6px 16px",
                    borderRadius: "20px",
                    background: currentTT.status === "published" ? "#E6F4EA" : "#FEF7E0",
                    color: currentTT.status === "published" ? "#137333" : "#B06000",
                    fontWeight: "800",
                    fontSize: "12px",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px"
                  }}>
                    Status: {(currentTT.status || "PUBLISHED").toUpperCase()}
                  </span>
                </div>

                {/* Card-Based Timetable Grid */}
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "12px", background: "#FFFFFF", borderRadius: "16px", minWidth: "1100px" }}>
                    <thead>
                      <tr style={{ background: "#F4EBE0" }}>
                        <th style={{ padding: "16px", borderRadius: "14px", color: "#2C1B12", fontWeight: "800", fontSize: "14px", width: "130px", textAlign: "center" }}>Day / Period</th>
                        {PERIODS.map(p => (
                          <th key={p.num} style={{ padding: "14px", borderRadius: "14px", textAlign: "center", color: "#2C1B12", fontWeight: "700", minWidth: "150px" }}>
                            <div style={{ fontSize: "14px", fontWeight: "800" }}>{p.label}</div>
                            <div style={{ fontSize: "11px", color: "rgba(44, 27, 18, 0.6)", fontWeight: "600", marginTop: "2px" }}>{p.time}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {DAYS.map(day => (
                        <tr key={day}>
                          {/* Day Header Cell */}
                          <td style={{ padding: "18px 16px", fontWeight: "800", background: "#FAF8F5", color: "#2C1B12", borderRadius: "16px", border: "1px solid rgba(139, 90, 43, 0.12)", textAlign: "center", fontSize: "14px" }}>
                            {day}
                          </td>
                          {PERIODS.map(p => {
                            if (p.isLunch) {
                              return (
                                <td key="lunch" style={{ padding: "14px", borderRadius: "16px", background: "#FEF7E0", border: "1px solid rgba(234, 179, 8, 0.3)", textAlign: "center" }}>
                                  <div style={{ fontSize: "22px", marginBottom: "4px" }}>🍱</div>
                                  <div style={{ fontWeight: "800", color: "#B06000", fontSize: "13px" }}>Lunch Break</div>
                                  <div style={{ fontSize: "11px", color: "#B06000", opacity: 0.8, marginTop: "2px" }}>12:00 – 01:00</div>
                                </td>
                              );
                            }

                            const slotKey = `${day}_${p.num}`;
                            const slot = activeGrid[slotKey];

                            return (
                              <td key={p.num} style={{ verticalAlign: "top" }}>
                                {slot ? (
                                  <div
                                    onClick={() => {
                                      setEditingSlot({ day, slotNumber: p.num });
                                      setSlotForm({
                                        subjectId: slot.subjectId || slot.subjectName || "",
                                        facultyId: slot.facultyName || slot.facultyId || "",
                                        type: slot.type || "Theory",
                                        remarks: slot.remarks || ""
                                      });
                                    }}
                                    style={{
                                      background: "#FFFFFF",
                                      border: "1px solid rgba(139, 90, 43, 0.18)",
                                      borderRadius: "16px",
                                      padding: "14px 16px",
                                      boxShadow: "0 4px 14px rgba(44, 27, 18, 0.05)",
                                      cursor: "pointer",
                                      transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                                      minHeight: "105px",
                                      display: "flex",
                                      flexDirection: "column",
                                      justifyContent: "space-between"
                                    }}
                                    onMouseEnter={e => {
                                      e.currentTarget.style.transform = "translateY(-3px)";
                                      e.currentTarget.style.borderColor = "#8B5A2B";
                                      e.currentTarget.style.boxShadow = "0 8px 20px rgba(139, 90, 43, 0.12)";
                                    }}
                                    onMouseLeave={e => {
                                      e.currentTarget.style.transform = "translateY(0)";
                                      e.currentTarget.style.borderColor = "rgba(139, 90, 43, 0.18)";
                                      e.currentTarget.style.boxShadow = "0 4px 14px rgba(44, 27, 18, 0.05)";
                                    }}
                                  >
                                    <div>
                                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                                        <span style={{ fontSize: "14px" }}>{slot.type === "Lab" ? "💻" : "📘"}</span>
                                        <span style={{ fontWeight: "800", color: "#2C1B12", fontSize: "14px", lineHeight: "1.2" }}>
                                          {slot.subjectName || slot.subjectId}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: "12px", color: "rgba(26, 26, 26, 0.65)", fontWeight: "500", marginTop: "2px" }}>
                                        {slot.facultyName || slot.facultyId || "Prof. Assigned"}
                                      </div>
                                    </div>

                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", paddingTop: "8px", borderTop: "1px dashed rgba(139, 90, 43, 0.12)" }}>
                                      <span style={{
                                        fontSize: "10px",
                                        fontWeight: "800",
                                        padding: "3px 8px",
                                        borderRadius: "10px",
                                        background: slot.type === "Lab" ? "#E6F4EA" : "#F4EBE0",
                                        color: slot.type === "Lab" ? "#137333" : "#8B5A2B",
                                        textTransform: "uppercase",
                                        letterSpacing: "0.5px"
                                      }}>
                                        {slot.type || "Theory"}
                                      </span>
                                      <span style={{ fontSize: "11px", color: "rgba(26, 26, 26, 0.5)", fontWeight: "600" }}>
                                        {p.time}
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  <div
                                    onClick={() => {
                                      setEditingSlot({ day, slotNumber: p.num });
                                      setSlotForm({ subjectId: "", facultyId: "", type: "Theory", remarks: "" });
                                    }}
                                    style={{
                                      background: "#FAF8F5",
                                      border: "2px dashed rgba(139, 90, 43, 0.22)",
                                      borderRadius: "16px",
                                      padding: "14px 16px",
                                      cursor: "pointer",
                                      transition: "all 0.2s ease",
                                      minHeight: "105px",
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      gap: "6px"
                                    }}
                                    onMouseEnter={e => {
                                      e.currentTarget.style.background = "#FFFFFF";
                                      e.currentTarget.style.borderColor = "#8B5A2B";
                                    }}
                                    onMouseLeave={e => {
                                      e.currentTarget.style.background = "#FAF8F5";
                                      e.currentTarget.style.borderColor = "rgba(139, 90, 43, 0.22)";
                                    }}
                                  >
                                    <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: "rgba(139, 90, 43, 0.08)", color: "#8B5A2B", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "15px" }}>+</div>
                                    <span style={{ color: "#8B5A2B", fontSize: "12px", fontWeight: "700" }}>Add Subject</span>
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* FACULTY ASSIGNMENTS TAB */}
      {subTab === "faculty" && (
        <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "16px", border: "1px solid rgba(139, 90, 43, 0.12)", boxShadow: "0 8px 24px rgba(44, 27, 18, 0.05)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "700", color: "#2C1B12", margin: 0 }}>Faculty Assignments & Mapping</h3>
            <button
              onClick={() => setShowMappingModal(true)}
              style={{ padding: "10px 18px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}
            >
              + Faculty–Subject Mapping
            </button>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#FFFFFF", borderRadius: "12px", overflow: "hidden", border: "1px solid rgba(139, 90, 43, 0.12)" }}>
            <thead>
              <tr style={{ background: "#F4EBE0", textAlign: "left" }}>
                <th style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "#2C1B12", fontWeight: "700" }}>Subject Name</th>
                <th style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "#2C1B12", fontWeight: "700" }}>Faculty Name</th>
                <th style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "#2C1B12", fontWeight: "700" }}>Designation / Email</th>
                <th style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "#2C1B12", fontWeight: "700" }}>Class</th>
                <th style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", textAlign: "center", color: "#2C1B12", fontWeight: "700" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {facultyAssigns.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: "24px", textAlign: "center", color: "rgba(26, 26, 26, 0.5)" }}>No faculty mappings found for current filters.</td>
                </tr>
              ) : (
                facultyAssigns.map(f => (
                  <tr key={f.id}>
                    <td style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "#8B5A2B", fontWeight: "700" }}>{f.subjectName || f.subjectId || "CS301 Software Eng"}</td>
                    <td style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", fontWeight: "600", color: "#2C1B12" }}>{f.facultyName || "Dr. Rajesh Kumar"}</td>
                    <td style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", color: "rgba(26, 26, 26, 0.7)" }}>{f.designation || "Assoc. Professor"} ({f.facultyEmail || f.facultyId})</td>
                    <td style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)" }}>{f.department || deptFilter} Yr {f.year || yearFilter} Sec {f.section || secFilter}</td>
                    <td style={{ padding: "14px", border: "1px solid rgba(139, 90, 43, 0.12)", textAlign: "center" }}>
                      <button
                        onClick={async () => {
                          if (window.confirm(`Delete faculty mapping for ${f.facultyName}?`)) {
                            setFacultyAssigns(prev => prev.filter(item => item.id !== f.id));
                          }
                        }}
                        style={{ padding: "6px 12px", background: "#C5221F", color: "#FFFFFF", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "600" }}
                        title="Delete Mapping"
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* FACULTY-SUBJECT MAPPING POPUP MODAL */}
      {showMappingModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(44, 27, 18, 0.4)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
          <div style={{ background: "#FFFFFF", padding: "28px", borderRadius: "16px", width: "450px", border: "1px solid rgba(139, 90, 43, 0.2)", boxShadow: "0 20px 40px rgba(44, 27, 18, 0.15)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(139, 90, 43, 0.12)", paddingBottom: "12px", marginBottom: "18px" }}>
              <h3 style={{ margin: 0, color: "#2C1B12", fontSize: "18px", fontWeight: "700" }}>Faculty–Subject Mapping</h3>
              <button onClick={() => setShowMappingModal(false)} style={{ background: "none", border: "none", color: "rgba(26, 26, 26, 0.6)", fontSize: "20px", cursor: "pointer" }}>✕</button>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Subject Name:</label>
              <input
                type="text"
                placeholder="e.g. Operating Systems / CS302"
                value={mappingForm.subjectName}
                onChange={e => setMappingForm({ ...mappingForm, subjectName: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Assigned Faculty Name:</label>
              <input
                type="text"
                placeholder="e.g. Prof. Anitha Sharma"
                value={mappingForm.facultyName}
                onChange={e => setMappingForm({ ...mappingForm, facultyName: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Faculty Email / ID:</label>
              <input
                type="email"
                placeholder="faculty@institute.edu"
                value={mappingForm.facultyEmail}
                onChange={e => setMappingForm({ ...mappingForm, facultyEmail: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              />
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "24px" }}>
              <button onClick={() => setShowMappingModal(false)} style={{ padding: "10px 18px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", cursor: "pointer", fontWeight: "600" }}>Cancel</button>
              <button
                onClick={() => {
                  if (!mappingForm.subjectName || !mappingForm.facultyName) return alert("Please fill in Subject Name and Faculty Name.");
                  const newEntry = {
                    id: `map_${Date.now()}`,
                    subjectName: mappingForm.subjectName,
                    facultyName: mappingForm.facultyName,
                    facultyEmail: mappingForm.facultyEmail || "faculty@inst.edu",
                    department: deptFilter,
                    year: yearFilter,
                    section: secFilter
                  };
                  setFacultyAssigns(prev => [newEntry, ...prev]);
                  setShowMappingModal(false);
                  setMappingForm({ subjectName: "", facultyName: "", facultyEmail: "" });
                }}
                style={{ padding: "10px 18px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "700" }}
              >
                Save Mapping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SLOT MODAL */}
      {editingSlot && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(44, 27, 18, 0.4)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
          <div style={{ background: "#FFFFFF", padding: "28px", borderRadius: "16px", width: "420px", border: "1px solid rgba(139, 90, 43, 0.2)", boxShadow: "0 20px 40px rgba(44, 27, 18, 0.15)" }}>
            <h3 style={{ margin: 0, color: "#2C1B12", fontSize: "18px", fontWeight: "700" }}>Edit Slot: {editingSlot.day} Period {editingSlot.slotNumber}</h3>
            
            <div style={{ marginBottom: "16px", marginTop: "18px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Subject:</label>
              <select
                value={slotForm.subjectId}
                onChange={e => setSlotForm({ ...slotForm, subjectId: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              >
                <option value="">-- Select Subject --</option>
                {subjects.map(s => <option key={s.id} value={s.subjectCode}>{s.subjectCode} - {s.subjectName}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Faculty ID / Email:</label>
              <input
                type="text"
                placeholder="e.g. fac_101"
                value={slotForm.facultyId}
                onChange={e => setSlotForm({ ...slotForm, facultyId: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px", color: "#8B5A2B", fontSize: "13px", fontWeight: "700" }}>Type:</label>
              <select
                value={slotForm.type}
                onChange={e => setSlotForm({ ...slotForm, type: e.target.value })}
                style={{ width: "100%", padding: "10px 14px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", boxSizing: "border-box" }}
              >
                <option value="Theory">Theory</option>
                <option value="Lab">Lab</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "24px" }}>
              <button onClick={() => setEditingSlot(null)} style={{ padding: "10px 18px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", cursor: "pointer", fontWeight: "600" }}>Cancel</button>
              <button onClick={handleSaveSlot} style={{ padding: "10px 18px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "700" }}>Save Slot</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
