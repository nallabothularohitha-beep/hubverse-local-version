import React, { useState, useEffect, useRef } from "react";
import "../Host/HostCreate.css";
import { createPortal } from "react-dom";
import { db, functions } from "../../config/firebase";
import { httpsCallable } from "firebase/functions";
import { collection, getDocs, query, where } from "firebase/firestore";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Test Day"];

const BRANCH_OPTIONS = [
  "Computer Science Engineering (CSE)",
  "Information Technology (IT)",
  "Electronics & Communication Engineering (ECE)",
  "Electrical & Electronics Engineering (EEE)",
  "Mechanical Engineering (ME)",
  "Civil Engineering (CE)",
  "Artificial Intelligence & Machine Learning (AIML / CSM)",
  "Artificial Intelligence & Data Science (AIDS)",
  "Data Science (CSD)",
  "Computer Science & Business Systems (CSBS)",
  "Information Security (CSG)",
  "Cyber Security (CSC / CYBER)",
  "Electronics & Instrumentation Engineering (EIE)",
  "Automobile Engineering (AE)",
  "Chemical Engineering",
  "Aeronautical / Aerospace Engineering",
  "Bio-Technology",
  "BBA / MBA",
  "BCA / MCA",
  "B.Com / M.Com",
  "B.Sc / M.Sc",
  "Other / Non-Engineering"
];

const generatePeriods = (startTime) => {
  let [hours, mins] = startTime.split(":").map(Number);
  if (isNaN(hours)) hours = 9;
  if (isNaN(mins)) mins = 0;

  const formatTime = (h, m) => {
    const hh = String(h > 12 ? h - 12 : (h === 0 ? 12 : h)).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const addTime = (h, m, addMins) => {
    let newM = m + addMins;
    let newH = h + Math.floor(newM / 60);
    newM = newM % 60;
    return [newH, newM];
  };

  const periods = [];
  let currentH = hours, currentM = mins;

  for (let i = 1; i <= 3; i++) {
    let [endH, endM] = addTime(currentH, currentM, 60);
    periods.push({ num: i, time: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)}`, label: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)}` });
    currentH = endH; currentM = endM;
  }

  let [endH, endM] = addTime(currentH, currentM, 40); // Lunch 40 mins
  periods.push({ num: "lunch", time: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)} (LUNCH)`, label: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)}\n(LUNCH)`, isLunch: true });
  currentH = endH; currentM = endM;

  for (let i = 4; i <= 6; i++) {
    let [endH, endM] = addTime(currentH, currentM, 60);
    periods.push({ num: i, time: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)}`, label: `${formatTime(currentH, currentM)} - ${formatTime(endH, endM)}` });
    currentH = endH; currentM = endM;
  }

  return periods;
};

const pad2 = (n) => String(n).padStart(2, '0');

const formatDisplayTime = (str) => {
  if (!str) return '';
  const [hStr, mStr] = str.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return `${h}:${mStr} ${ampm}`;
};

const useHcClickOutside = (ref, onOutside) => {
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
};

const HcTimePicker = ({ value, onChange, placeholder = 'Select time' }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const hourListRef = useRef(null);
  const minListRef = useRef(null);
  useHcClickOutside(wrapRef, () => setOpen(false));

  let h24 = 9, m = 0;
  if (value) { const [hs, ms] = value.split(':'); h24 = parseInt(hs, 10); m = parseInt(ms, 10); }
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  let h12 = h24 % 12; if (h12 === 0) h12 = 12;

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        hourListRef.current?.querySelector('.active')?.scrollIntoView({ block: 'center' });
        minListRef.current?.querySelector('.active')?.scrollIntoView({ block: 'center' });
      }, 0);
    }
  }, [open]);

  const commit = (nh12, nm, nAmpm) => {
    let hh = nh12 % 12;
    if (nAmpm === 'PM') hh += 12;
    onChange(`${pad2(hh)}:${pad2(nm)}`);
  };

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minuteOptions = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!minuteOptions.includes(m)) { minuteOptions.push(m); minuteOptions.sort((a, b) => a - b); }

  return (
    <div className="hc-dt-wrap" ref={wrapRef} style={{ width: "100%" }}>
      <button type="button" className="hc-dt-field" onClick={() => setOpen(o => !o)} style={{ width: "100%", padding: "16px 20px", borderRadius: "12px", border: "1px solid rgba(139, 90, 43, 0.15)", outline: "none", fontSize: "15px", color: "#2C1B12", fontWeight: "600", boxSizing: "border-box", background: "#FAF8F5", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className={value ? '' : 'hc-dt-placeholder'} style={{ color: value ? "#2C1B12" : "#A0A0A0" }}>{value ? formatDisplayTime(value) : placeholder}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
      </button>
      {open && (
        <div className="hc-dt-popover hc-dt-time-popover" style={{ zIndex: 100 }}>
          <div className="hc-time-cols">
            <div className="hc-time-col" ref={hourListRef}>
              {hours.map(hh => (
                <button type="button" key={hh} className={`hc-time-item ${hh === h12 ? 'active' : ''}`} onClick={() => commit(hh, m, ampm)}>{hh}</button>
              ))}
            </div>
            <div className="hc-time-col" ref={minListRef}>
              {minuteOptions.map(mm => (
                <button type="button" key={mm} className={`hc-time-item ${mm === m ? 'active' : ''}`} onClick={() => commit(h12, mm, ampm)}>{pad2(mm)}</button>
              ))}
            </div>
          </div>
          <div className="hc-time-ampm">
            <button type="button" className={`hc-ampm-btn ${ampm === 'AM' ? 'active' : ''}`} onClick={() => commit(h12, m, 'AM')}>AM</button>
            <button type="button" className={`hc-ampm-btn ${ampm === 'PM' ? 'active' : ''}`} onClick={() => commit(h12, m, 'PM')}>PM</button>
          </div>
        </div>
      )}
    </div>
  );
};

const HcDropdown = ({
  value,
  onChange,
  options = [],
  placeholder = "Select option",
  style = {},
  minWidth = "200px",
  maxWidth = "360px",
  width,
  dropdownWidth
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  useHcClickOutside(wrapRef, () => setOpen(false));

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        listRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
      }, 0);
    }
  }, [open]);

  const normalizedOptions = options.map(opt =>
    typeof opt === 'object' && opt !== null ? opt : { value: opt, label: opt }
  );

  const selectedOption = normalizedOptions.find(o => o.value === value);
  const displayLabel = selectedOption ? selectedOption.label : (value || placeholder);

  return (
    <div
      ref={wrapRef}
      style={{
        position: "relative",
        width: width || "auto",
        minWidth: minWidth,
        maxWidth: maxWidth,
        ...style
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%",
          padding: "13px 18px",
          borderRadius: "12px",
          border: open ? "1.5px solid #8B5A2B" : "1.5px solid rgba(139, 90, 43, 0.18)",
          outline: "none",
          fontSize: "14.5px",
          color: "#2C1B12",
          fontWeight: "600",
          boxSizing: "border-box",
          background: "#FAF8F5",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          boxShadow: open
            ? "0 0 0 3px rgba(139, 90, 43, 0.12), 0 4px 12px rgba(44, 24, 16, 0.06)"
            : "0 2px 6px rgba(139, 90, 43, 0.04)",
          transition: "all 0.18s ease"
        }}
      >
        <span
          style={{
            color: value ? "#2C1B12" : "#A0A0A0",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            textAlign: "left"
          }}
        >
          {displayLabel}
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#8B5A2B"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease"
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          ref={listRef}
          className="hc-dt-popover"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            width: dropdownWidth || "max-content",
            minWidth: "100%",
            maxWidth: "440px",
            maxHeight: "300px",
            overflowY: "auto",
            scrollbarWidth: "thin",
            background: "#FAF8F5",
            border: "1px solid rgba(139, 90, 43, 0.18)",
            borderRadius: "14px",
            boxShadow: "0 16px 36px rgba(44, 24, 16, 0.16)",
            padding: "6px",
            zIndex: 9999,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "2px"
          }}
        >
          {normalizedOptions.map(opt => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`hc-time-item ${isSelected ? "active" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "13.5px",
                  fontWeight: isSelected ? "700" : "500",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  background: isSelected ? "#8B5A2B" : "transparent",
                  color: isSelected ? "#FFFFFF" : "#2C1B12",
                  transition: "all 0.12s ease"
                }}
                onMouseEnter={e => {
                  if (!isSelected) {
                    e.currentTarget.style.background = "rgba(139, 90, 43, 0.08)";
                    e.currentTarget.style.color = "#8B5A2B";
                  }
                }}
                onMouseLeave={e => {
                  if (!isSelected) {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = "#2C1B12";
                  }
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {opt.label}
                </span>
                {isSelected && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const MapIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', verticalAlign: 'text-bottom' }}>
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"></polygon>
    <line x1="9" y1="3" x2="9" y2="18"></line>
    <line x1="15" y1="6" x2="15" y2="21"></line>
  </svg>
);

export default function AcademicManagement() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Filters
  const [instFilter, setInstFilter] = useState("Non-Institute (Inst 4)");
  const [deptFilter, setDeptFilter] = useState("Computer Science Engineering (CSE)");
  const [yearFilter, setYearFilter] = useState("Year 2");
  const [semFilter, setSemFilter] = useState("5"); // kept for backward logic compatibility
  const [secFilter, setSecFilter] = useState("Section A");
  const [acadYearFilter, setAcadYearFilter] = useState("2026-2027");

  // Config State
  const [year1Start, setYear1Start] = useState("09:00");
  const [year2Start, setYear2Start] = useState("10:00");
  const [hodEmail, setHodEmail] = useState("events@vnrvjiet.in");

  // Data states
  const [timetables, setTimetables] = useState([]);
  const [selectedTT, setSelectedTT] = useState(null);
  const [scheduleGrid, setScheduleGrid] = useState({});
  const [subjects, setSubjects] = useState([]);
  const [facultyAssigns, setFacultyAssigns] = useState([]);

  // Modals
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [mappingForm, setMappingForm] = useState({ subjectName: "", facultyName: "", facultyEmail: "" });
  const [editingSlot, setEditingSlot] = useState(null);
  const [slotForm, setSlotForm] = useState({
    subjectId: "",
    customSubject: "",
    isLab: false,
    mergeNext: false,
    break10m: false,
    facultyName: "",
    facultyEmail: "",
    type: "Theory",
    remarks: ""
  });

  const activeStartTime = yearFilter === "Year 1" ? year1Start : year2Start;
  const PERIODS = generatePeriods(activeStartTime || "09:00");

  useEffect(() => {
    fetchAcademicMetaData();
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const getConf = httpsCallable(functions, "getAcademicConfig");
      const res = await getConf();
      if (res.data) {
        if (res.data.year1Start) setYear1Start(res.data.year1Start);
        if (res.data.year2Start) setYear2Start(res.data.year2Start);
        if (res.data.hodEmail) setHodEmail(res.data.hodEmail);
      }
    } catch (err) {
      console.error("Failed to load config", err);
    }
  };

  const handleSaveConfig = async () => {
    setLoading(true);
    try {
      const updateConf = httpsCallable(functions, "updateAcademicConfig");
      await updateConf({ year1Start, year2Start, hodEmail });
      setMessage({ type: "success", text: "Settings Saved Successfully!" });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  useEffect(() => {
    fetchTimetables();
    fetchFacultyAssigns();
  }, [deptFilter, yearFilter, semFilter, secFilter]);

  const fetchAcademicMetaData = async () => {
    try {
      const subjSnap = await getDocs(collection(db, "subjects"));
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
        year: yearFilter.replace("Year ", ""),
        semester: parseInt(semFilter),
        section: secFilter.replace("Section ", "")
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
      console.error(err);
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
      console.error(err);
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
        where("section", "==", secFilter.replace("Section ", ""))
      );
      const snap = await getDocs(q);
      setFacultyAssigns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error(err);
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
        subjectId: slotForm.subjectId || slotForm.customSubject,
        isLab: slotForm.isLab,
        mergeNext: slotForm.mergeNext,
        break10m: slotForm.break10m,
        facultyName: slotForm.facultyName,
        facultyEmail: slotForm.facultyEmail,
        facultyId: slotForm.facultyName, // For backward compatibility
        type: slotForm.isLab ? "Lab" : "Theory",
      });
      setMessage({ type: "success", text: "Schedule slot updated!" });
      setEditingSlot(null);
      loadTimetableDetails(selectedTT.id);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const currentTT = selectedTT || {
    id: "demo_tt_101",
    department: deptFilter,
    year: yearFilter.replace("Year ", ""),
    section: secFilter.replace("Section ", ""),
    status: "published"
  };

  const activeGrid = Object.keys(scheduleGrid).length > 0 ? scheduleGrid : {};

  // STYLES
  const containerStyle = { padding: "40px", color: "#1A1A1A", fontFamily: "'Inter', sans-serif", background: "transparent", minHeight: "100vh" };
  const headerStyle = {
    display: "flex",
    flexDirection: "column",
    rowGap: "8px",
    columnGap: "20px",
    marginBottom: "40px",
    position: "relative",
    zIndex: 10,
    boxSizing: "border-box",
    fontFamily: "'Inter', sans-serif",
    color: "#3F2E29"
  };
  const titleStyle = { fontSize: "32px", fontWeight: "800", color: "#4E3E34", margin: "0", letterSpacing: "-0.5px", lineHeight: "1.2" };
  const subtitleStyle = { fontSize: "16px", fontWeight: "500", color: "#927262", margin: "0", lineHeight: "24px" };

  const toolbarStyle = {
    background: "#FFFFFF",
    padding: "24px",
    borderRadius: "20px",
    display: "flex",
    flexWrap: "wrap",
    gap: "20px",
    alignItems: "center",
    boxShadow: "0 4px 20px rgba(0,0,0,0.02)",
    marginBottom: "32px"
  };

  const inputStyle = {
    background: "#FAF8F5",
    border: "1px solid rgba(139, 90, 43, 0.15)",
    padding: "12px 16px",
    borderRadius: "12px",
    fontSize: "15px",
    color: "#2C1B12",
    fontWeight: "600",
    outline: "none",
    cursor: "pointer"
  };

  const yearPillContainer = {
    display: "flex",
    background: "#FAF8F5",
    padding: "4px",
    borderRadius: "12px",
    border: "1px solid rgba(139, 90, 43, 0.1)"
  };

  const mapFacultyBtnStyle = {
    background: "#F4EBE0",
    color: "#8B5A2B",
    border: "none",
    padding: "12px 20px",
    borderRadius: "12px",
    fontWeight: "600",
    fontSize: "15px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center"
  };

  return (
    <div style={containerStyle}>
      {message && (
        <div style={{ padding: "12px 20px", marginBottom: "20px", borderRadius: "12px", backgroundColor: message.type === "error" ? "#FCE8E6" : "#E6F4EA", color: message.type === "error" ? "#C5221F" : "#137333", fontSize: "14px", fontWeight: "600" }}>
          {message.text}
        </div>
      )}

      {/* HEADER */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>Timetable Management</h1>
        <p style={subtitleStyle}>Manage class schedules and notifications</p>
      </div>

      {/* TOOLBAR */}
      <div style={toolbarStyle}>
        {/* Row 1 */}
        <HcDropdown
          value={instFilter}
          onChange={val => setInstFilter(val)}
          options={["Non-Institute (Inst 4)"]}
          minWidth="240px"
          maxWidth="350px"
        />

        <div style={yearPillContainer}>
          {["Year 1", "Year 2", "Year 3", "Year 4"].map(y => (
            <button
              key={y}
              onClick={() => setYearFilter(y)}
              style={{
                background: yearFilter === y ? "#8B5A2B" : "transparent",
                color: yearFilter === y ? "#FFFFFF" : "#A0A0A0",
                border: "none",
                padding: "8px 24px",
                borderRadius: "10px",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              {y}
            </button>
          ))}
        </div>

        <HcDropdown
          value={deptFilter}
          onChange={val => setDeptFilter(val)}
          options={BRANCH_OPTIONS}
          minWidth="240px"
          maxWidth="380px"
        />

        <div style={{ width: "100%", height: "0" }}></div>

        {/* Row 2 */}
        <HcDropdown
          value={secFilter}
          onChange={val => setSecFilter(val)}
          options={["Section A", "Section B", "Section C"]}
          minWidth="160px"
          maxWidth="200px"
        />

        <button onClick={() => setShowMappingModal(true)} style={mapFacultyBtnStyle}>
          <MapIcon /> Map Faculty
        </button>
      </div>

      {/* TIMETABLE GRID */}
      <div style={{ background: "#FFFFFF", borderRadius: "24px", padding: "32px", boxShadow: "0 8px 30px rgba(0,0,0,0.03)", marginBottom: "32px", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "12px", minWidth: "1100px" }}>
          <thead>
            <tr>
              <th style={{ padding: "0 16px 20px 16px", textAlign: "left", color: "#666", fontSize: "12px", fontWeight: "700", letterSpacing: "1px", textTransform: "uppercase", width: "120px" }}>
                DAY / TIME
              </th>
              {PERIODS.map(p => (
                <th key={p.num} style={{ padding: "0 10px 20px 10px", textAlign: "center", color: p.isLunch ? "#8B5A2B" : "#8B5A2B", fontSize: "14px", fontWeight: "700", width: p.isLunch ? "100px" : "150px" }}>
                  {p.label.split('\n').map((line, i) => (
                    <div key={i} style={{ marginTop: i > 0 ? "4px" : "0" }}>{line}</div>
                  ))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map(day => (
              <tr key={day}>
                <td style={{ padding: "16px", fontWeight: "700", color: "#4E3E34", fontSize: "15px", position: "relative" }}>
                  {day === "Tuesday" && <div style={{ position: "absolute", left: "-4px", top: "50%", transform: "translateY(-50%)", height: "20px", width: "3px", background: "#8B5A2B", borderRadius: "2px" }}></div>}
                  <span style={{ marginLeft: day === "Tuesday" ? "12px" : "0" }}>{day}</span>
                </td>

                {PERIODS.map(p => {
                  if (p.isLunch) {
                    return (
                      <td key="lunch" style={{ padding: "0" }}>
                        <div style={{
                          background: "#FFF9F2",
                          border: "1px solid #FADCB3",
                          borderRadius: "16px",
                          height: "90px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#E58B3C",
                          fontWeight: "800",
                          fontSize: "14px",
                          letterSpacing: "2px"
                        }}>
                          LUNCH
                        </div>
                      </td>
                    );
                  }

                  const slotKey = `${day}_${p.num}`;
                  const slot = activeGrid[slotKey];
                  const isActive = editingSlot?.day === day && editingSlot?.slotNumber === p.num;

                  return (
                    <td key={p.num} style={{ padding: "0" }}>
                      {slot ? (
                        <div
                          onClick={() => {
                            setEditingSlot({ day, slotNumber: p.num });
                            setSlotForm({
                              subjectId: slot.subjectId || "",
                              customSubject: "",
                              isLab: slot.isLab || false,
                              mergeNext: slot.mergeNext || false,
                              break10m: slot.break10m || false,
                              facultyName: slot.facultyName || "",
                              facultyEmail: slot.facultyEmail || "",
                              type: slot.type || "Theory",
                              remarks: slot.remarks || ""
                            });
                          }}
                          style={{
                            background: isActive ? "#FAF8F5" : "#FFFFFF",
                            border: `1px solid ${isActive ? "#8B5A2B" : "rgba(139, 90, 43, 0.2)"}`,
                            borderRadius: "16px",
                            height: "90px",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            alignItems: "center",
                            cursor: "pointer",
                            transition: "all 0.2s"
                          }}
                        >
                          <div style={{ color: "#4E3E34", fontWeight: "700", fontSize: "14px" }}>{slot.subjectId}</div>
                          <div style={{ color: "#8B5A2B", fontSize: "12px", marginTop: "4px" }}>{slot.facultyName || "Assigned"}</div>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            setEditingSlot({ day, slotNumber: p.num });
                            setSlotForm({
                              subjectId: "",
                              customSubject: "",
                              isLab: false,
                              mergeNext: false,
                              break10m: false,
                              facultyName: "",
                              facultyEmail: "",
                              type: "Theory",
                              remarks: ""
                            });
                          }}
                          style={{
                            background: isActive ? "#FFFFFF" : "#FAF8F5",
                            border: `2px ${isActive ? "dashed" : "dashed"} ${isActive ? "#8B5A2B" : "rgba(139, 90, 43, 0.15)"}`,
                            borderRadius: "16px",
                            height: "90px",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            alignItems: "center",
                            cursor: "pointer",
                            transition: "all 0.2s"
                          }}
                        >
                          <div style={{ color: "#8B5A2B", fontSize: "12px", fontWeight: "700" }}>{p.time.split(' - ')[0]} - {p.time.split(' - ')[1]}</div>
                          <div style={{ color: "#A0A0A0", fontSize: "12px", marginTop: "6px", fontWeight: "600" }}>+ Add</div>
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

      {/* CONFIGURATION SECTIONS */}
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>

        <div style={{ background: "#FFFFFF", borderRadius: "24px", padding: "32px", boxShadow: "0 8px 30px rgba(0,0,0,0.02)" }}>
          <h3 style={{ margin: "0 0 24px 0", fontSize: "18px", fontWeight: "800", color: "#4E3E34" }}>Time Configuration (Head Admin Only)</h3>
          <div style={{ display: "flex", gap: "32px", flexWrap: "wrap", alignItems: "flex-end" }}>

            <div style={{ flex: "1", minWidth: "250px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#A0A0A0", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "1px" }}>
                YEAR 1 START TIME
              </label>
              <div style={{ position: "relative" }}>
                <HcTimePicker value={year1Start} onChange={setYear1Start} />
              </div>
            </div>

            <div style={{ flex: "1", minWidth: "250px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#A0A0A0", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "1px" }}>
                YEAR 2-4 START TIME
              </label>
              <div style={{ position: "relative" }}>
                <HcTimePicker value={year2Start} onChange={setYear2Start} />
              </div>
            </div>

            <button
              onClick={handleSaveConfig}
              style={{ background: "#8B5A2B", color: "#FFFFFF", border: "none", padding: "16px 32px", borderRadius: "30px", fontWeight: "700", fontSize: "15px", cursor: "pointer" }}
            >
              Update Times
            </button>
          </div>
        </div>

        <div style={{ background: "#FFFFFF", borderRadius: "24px", padding: "32px", boxShadow: "0 8px 30px rgba(0,0,0,0.02)" }}>
          <h3 style={{ margin: "0 0 24px 0", fontSize: "18px", fontWeight: "800", color: "#4E3E34" }}>HOD Emails (For Auto-Alerts)</h3>
          <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
            <input
              type="email"
              value={hodEmail}
              onChange={(e) => setHodEmail(e.target.value)}
              style={{ flex: "1", padding: "16px 20px", borderRadius: "12px", border: "1px solid rgba(139, 90, 43, 0.15)", outline: "none", fontSize: "15px", color: "#A0A0A0", fontWeight: "500", boxSizing: "border-box", background: "#FAF8F5" }}
            />
            <button
              onClick={handleSaveConfig}
              style={{ background: "#8B5A2B", color: "#FFFFFF", border: "none", padding: "16px 40px", borderRadius: "12px", fontWeight: "700", fontSize: "15px", cursor: "pointer" }}
            >
              Save
            </button>
          </div>
        </div>

      </div>

      {showMappingModal && createPortal(
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(44, 27, 18, 0.4)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 99999 }}>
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

            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "24px" }}>
              <button onClick={() => setShowMappingModal(false)} style={{ padding: "10px 18px", background: "#FAF8F5", color: "#1A1A1A", border: "1px solid rgba(139, 90, 43, 0.2)", borderRadius: "10px", cursor: "pointer", fontWeight: "600" }}>Cancel</button>
              <button
                onClick={() => {
                  if (!mappingForm.subjectName || !mappingForm.facultyName) return alert("Please fill in Subject Name and Faculty Name.");
                  const newEntry = {
                    id: `map_${Date.now()}`,
                    subjectName: mappingForm.subjectName,
                    facultyName: mappingForm.facultyName,
                    department: deptFilter,
                    year: yearFilter.replace("Year ", ""),
                    section: secFilter.replace("Section ", "")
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
        , document.body)}

      {editingSlot && createPortal(
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(44, 27, 18, 0.4)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 99999 }}>
          <div style={{ background: "#FFFFFF", padding: "40px", borderRadius: "24px", width: "480px", border: "1px solid rgba(139, 90, 43, 0.2)", boxShadow: "0 20px 50px rgba(44, 27, 18, 0.15)" }}>

            <div style={{ display: "flex", alignItems: "center", marginBottom: "32px", borderBottom: "1px solid rgba(139, 90, 43, 0.1)", paddingBottom: "24px" }}>
              <h3 style={{ margin: 0, color: "#4E3E34", fontSize: "32px", fontWeight: "900" }}>Edit Slot</h3>
              <span style={{ color: "#A06B3E", fontSize: "14px", fontWeight: "700", textTransform: "uppercase", marginLeft: "16px", marginTop: "8px" }}>
                {editingSlot.day} • {PERIODS.find(p => p.num === editingSlot.slotNumber)?.time.split(' (')[0]}
              </span>
            </div>

            <div style={{ marginBottom: "24px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Subject</label>
              <div style={{ marginBottom: "12px" }}>
                <HcDropdown
                  value={slotForm.subjectId}
                  onChange={val => setSlotForm({ ...slotForm, subjectId: val })}
                  options={[
                    { value: "", label: "-- Custom Subject --" },
                    ...subjects.map(s => ({ value: s.id, label: s.subjectName }))
                  ]}
                  width="100%"
                  minWidth="100%"
                  maxWidth="100%"
                  dropdownWidth="100%"
                />
              </div>

              <input
                type="text"
                placeholder="Enter subject name..."
                value={slotForm.customSubject}
                onChange={e => setSlotForm({ ...slotForm, customSubject: e.target.value })}
                style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
              />
            </div>

            <div style={{ marginBottom: "24px" }}>
              <label style={{ display: "flex", alignItems: "center", padding: "16px", background: "#FAF8F5", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={slotForm.isLab}
                  onChange={e => setSlotForm({ ...slotForm, isLab: e.target.checked })}
                  style={{ width: "20px", height: "20px", marginRight: "12px", accentColor: "#8B5A2B" }}
                />
                <span style={{ color: "#2C1B12", fontSize: "15px", fontWeight: "600" }}>Is Lab Session</span>
              </label>
            </div>

            <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
              <label style={{ display: "flex", alignItems: "center", padding: "16px", background: "#FAF8F5", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", cursor: "pointer", flex: 1 }}>
                <input
                  type="checkbox"
                  checked={slotForm.mergeNext}
                  onChange={e => setSlotForm({ ...slotForm, mergeNext: e.target.checked })}
                  style={{ width: "20px", height: "20px", marginRight: "12px", accentColor: "#8B5A2B" }}
                />
                <span style={{ color: "#2C1B12", fontSize: "15px", fontWeight: "600" }}>Merge Next Hour</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", padding: "16px", background: "#FAF8F5", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", cursor: "pointer", flex: 1 }}>
                <input
                  type="checkbox"
                  checked={slotForm.break10m}
                  onChange={e => setSlotForm({ ...slotForm, break10m: e.target.checked })}
                  style={{ width: "20px", height: "20px", marginRight: "12px", accentColor: "#8B5A2B" }}
                />
                <span style={{ color: "#2C1B12", fontSize: "15px", fontWeight: "600" }}>10m Break</span>
              </label>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <input
                type="text"
                placeholder="Faculty Name"
                value={slotForm.facultyName}
                onChange={e => setSlotForm({ ...slotForm, facultyName: e.target.value })}
                style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
              />
            </div>

            <div style={{ marginBottom: "32px" }}>
              <input
                type="email"
                placeholder="Faculty Email"
                value={slotForm.facultyEmail}
                onChange={e => setSlotForm({ ...slotForm, facultyEmail: e.target.value })}
                style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
              />
            </div>

            <div style={{ display: "flex", gap: "16px" }}>
              <button onClick={() => setEditingSlot(null)} style={{ flex: 1, padding: "16px", background: "#FAF8F5", color: "#8B5A2B", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "15px" }}>Cancel</button>
              <button onClick={handleSaveSlot} style={{ flex: 2, padding: "16px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "15px" }}>Save Changes</button>
            </div>
          </div>
        </div>
        , document.body)}
    </div>
  );
}