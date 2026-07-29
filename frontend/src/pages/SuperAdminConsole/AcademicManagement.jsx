import React, { useState, useEffect } from "react";
import { db, functions } from "../../config/firebase";
import { httpsCallable } from "firebase/functions";
import { collection, getDocs, query, where, addDoc, serverTimestamp } from "firebase/firestore";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PERIODS = [
  { num: 1, time: "09:00 - 10:00" },
  { num: 2, time: "10:00 - 11:00" },
  { num: 3, time: "11:00 - 12:00" },
  { num: 4, time: "12:00 - 01:00" },
  { num: 5, time: "02:00 - 03:00" },
  { num: 6, time: "03:00 - 04:00" }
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
    setSubjects(snap.docs.map(d => ({ id: d.id, ...d.data() })));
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
    <div className="academic-mgmt-container" style={{ padding: "20px", color: "#fff" }}>
      <h2>Academic Management</h2>

      {/* Alert banner */}
      {message && (
        <div style={{ padding: "10px", marginBottom: "15px", borderRadius: "6px", backgroundColor: message.type === "error" ? "#721c24" : "#155724" }}>
          {message.text}
          <button style={{ float: "right", background: "none", border: "none", color: "#fff", cursor: "pointer" }} onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      {/* Module Tabs */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px", borderBottom: "1px solid #333", pb: "10px" }}>
        {["timetables", "faculty", "departments", "subjects", "clash", "duty"].map(t => (
          <button
            key={t}
            onClick={() => setSubTab(t)}
            style={{
              padding: "10px 18px",
              background: subTab === t ? "#3b82f6" : "#1e293b",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              textTransform: "capitalize",
              fontWeight: subTab === t ? "bold" : "normal"
            }}
          >
            {t === "clash" ? "Class Clash Reports" : t === "duty" ? "Duty Leave" : t}
          </button>
        ))}
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px", background: "#1e293b", padding: "15px", borderRadius: "8px" }}>
        <div>
          <label style={{ fontSize: "12px", color: "#94a3b8" }}>Dept:</label>
          <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={{ padding: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", borderRadius: "4px", display: "block" }}>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="MECH">MECH</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", color: "#94a3b8" }}>Year:</label>
          <select value={yearFilter} onChange={e => setYearFilter(e.target.value)} style={{ padding: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", borderRadius: "4px", display: "block" }}>
            <option value="1">Year 1</option>
            <option value="2">Year 2</option>
            <option value="3">Year 3</option>
            <option value="4">Year 4</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", color: "#94a3b8" }}>Semester:</label>
          <select value={semFilter} onChange={e => setSemFilter(e.target.value)} style={{ padding: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", borderRadius: "4px", display: "block" }}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: "12px", color: "#94a3b8" }}>Section:</label>
          <select value={secFilter} onChange={e => setSecFilter(e.target.value)} style={{ padding: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", borderRadius: "4px", display: "block" }}>
            <option value="A">Sec A</option>
            <option value="B">Sec B</option>
            <option value="C">Sec C</option>
          </select>
        </div>

        {subTab === "timetables" && (
          <div style={{ marginLeft: "auto", display: "flex", gap: "10px" }}>
            <button onClick={handleCreateTimetable} style={{ padding: "8px 16px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>+ Create Draft</button>
            {selectedTT && (
              <>
                <button onClick={handlePublish} style={{ padding: "8px 16px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>Publish</button>
                <button onClick={handleArchive} style={{ padding: "8px 16px", background: "#ef4444", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>Archive</button>
              </>
            )}
          </div>
        )}
      </div>

      {/* TIMETABLES TAB MATRIX */}
      {subTab === "timetables" && (
        <div>
          {selectedTT ? (
            <div>
              <div style={{ marginBottom: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4>Active Schedule: {selectedTT.department} - Year {selectedTT.year} Sec {selectedTT.section} ({selectedTT.academicYear})</h4>
                <span style={{ padding: "4px 10px", borderRadius: "12px", background: selectedTT.status === "published" ? "#10b981" : "#f59e0b", fontSize: "12px" }}>
                  Status: {selectedTT.status.toUpperCase()}
                </span>
              </div>

              {/* Grid Matrix */}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", background: "#0f172a", borderRadius: "8px" }}>
                  <thead>
                    <tr style={{ background: "#1e293b", textAlign: "left" }}>
                      <th style={{ padding: "12px", border: "1px solid #334155" }}>Day / Period</th>
                      {PERIODS.map(p => (
                        <th key={p.num} style={{ padding: "12px", border: "1px solid #334155", textAlign: "center" }}>
                          Period {p.num}<br/>
                          <span style={{ fontSize: "11px", color: "#94a3b8" }}>{p.time}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map(day => (
                      <tr key={day}>
                        <td style={{ padding: "12px", fontWeight: "bold", border: "1px solid #334155", background: "#1e293b" }}>{day}</td>
                        {PERIODS.map(p => {
                          const slotKey = `${day}_${p.num}`;
                          const slot = scheduleGrid[slotKey];
                          return (
                            <td
                              key={p.num}
                              onClick={() => {
                                setEditingSlot({ day, slotNumber: p.num });
                                setSlotForm({
                                  subjectId: slot?.subjectId || "",
                                  facultyId: slot?.facultyId || "",
                                  type: slot?.type || "Theory",
                                  remarks: slot?.remarks || ""
                                });
                              }}
                              style={{
                                padding: "10px",
                                border: "1px solid #334155",
                                textAlign: "center",
                                cursor: "pointer",
                                background: slot ? "#1e293b" : "transparent"
                              }}
                            >
                              {slot ? (
                                <div>
                                  <div style={{ fontWeight: "bold", color: "#38bdf8" }}>{slot.subjectName || slot.subjectId}</div>
                                  <span style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px", background: slot.type === "Lab" ? "#8b5cf6" : "#3b82f6", display: "inline-block", marginTop: "4px" }}>
                                    {slot.type}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ color: "#475569", fontSize: "12px" }}>+ Add Slot</span>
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
          ) : (
            <div style={{ padding: "40px", textAlign: "center", background: "#1e293b", borderRadius: "8px" }}>
              <p>No timetable found for the selected department & section filters.</p>
              <button onClick={handleCreateTimetable} style={{ padding: "10px 20px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", marginTop: "10px" }}>Create Timetable</button>
            </div>
          )}
        </div>
      )}

      {/* FACULTY ASSIGNMENTS TAB */}
      {subTab === "faculty" && (
        <div>
          <h3>Faculty Assignments</h3>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#0f172a", marginTop: "15px" }}>
            <thead>
              <tr style={{ background: "#1e293b", textAlign: "left" }}>
                <th style={{ padding: "12px", border: "1px solid #334155" }}>Faculty Name</th>
                <th style={{ padding: "12px", border: "1px solid #334155" }}>Designation</th>
                <th style={{ padding: "12px", border: "1px solid #334155" }}>Email</th>
                <th style={{ padding: "12px", border: "1px solid #334155" }}>Class</th>
              </tr>
            </thead>
            <tbody>
              {facultyAssigns.map(f => (
                <tr key={f.id}>
                  <td style={{ padding: "12px", border: "1px solid #334155" }}>{f.facultyName}</td>
                  <td style={{ padding: "12px", border: "1px solid #334155" }}>{f.designation}</td>
                  <td style={{ padding: "12px", border: "1px solid #334155" }}>{f.facultyEmail}</td>
                  <td style={{ padding: "12px", border: "1px solid #334155" }}>{f.department} Yr {f.year} Sec {f.section}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* EDIT SLOT MODAL */}
      {editingSlot && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
          <div style={{ background: "#1e293b", padding: "25px", borderRadius: "8px", width: "400px" }}>
            <h3>Edit Slot: {editingSlot.day} Period {editingSlot.slotNumber}</h3>
            
            <div style={{ marginBottom: "15px", marginTop: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>Subject:</label>
              <select
                value={slotForm.subjectId}
                onChange={e => setSlotForm({ ...slotForm, subjectId: e.target.value })}
                style={{ width: "100%", padding: "8px", background: "#0f172a", color: "#fff", border: "1px solid #334155" }}
              >
                <option value="">-- Select Subject --</option>
                {subjects.map(s => <option key={s.id} value={s.subjectCode}>{s.subjectCode} - {s.subjectName}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>Faculty ID / Email:</label>
              <input
                type="text"
                placeholder="e.g. fac_101"
                value={slotForm.facultyId}
                onChange={e => setSlotForm({ ...slotForm, facultyId: e.target.value })}
                style={{ width: "100%", padding: "8px", background: "#0f172a", color: "#fff", border: "1px solid #334155" }}
              />
            </div>

            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", marginBottom: "5px" }}>Type:</label>
              <select
                value={slotForm.type}
                onChange={e => setSlotForm({ ...slotForm, type: e.target.value })}
                style={{ width: "100%", padding: "8px", background: "#0f172a", color: "#fff", border: "1px solid #334155" }}
              >
                <option value="Theory">Theory</option>
                <option value="Lab">Lab</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "20px" }}>
              <button onClick={() => setEditingSlot(null)} style={{ padding: "8px 16px", background: "#475569", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>Cancel</button>
              <button onClick={handleSaveSlot} style={{ padding: "8px 16px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>Save Slot</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
