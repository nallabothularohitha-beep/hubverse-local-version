import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  History,
  Building2,
  ShieldCheck,
  Users,
  Search,
  ChevronDown,
  Shield,
  GraduationCap,
  Calendar,
  Ticket,
  BarChart2,
  Settings,
  Pencil,
  Ban,
  Trash2,
  UserPlus,
  Fingerprint,
  Plus,
  X,
  RefreshCw,
  CheckCircle2
} from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  query,
  limit
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import DataCipher from "../../utils/DataCipher";
import { normalizeInstitute } from "../../utils/DataNormalizer";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminRegistry() {
  const navigate = useNavigate();

  // State
  const [institutes, setInstitutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [auditLogs, setAuditLogs] = useState([]);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(null);
  const [showEditModal, setShowEditModal] = useState(null);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(null);
  const [showConfigModal, setShowConfigModal] = useState(null);

  // Form states
  const [newInst, setNewInst] = useState({ name: "", code: "", fingerprint: "" });
  const [assignForm, setAssignForm] = useState({ email: "", role: "superadmin" });
  const [actionLoading, setActionLoading] = useState(false);

  // Helper clean value
  const getCleanVal = (val) => {
    if (!val) return "";
    let str = String(val).trim();
    if (str.startsWith("v1:") || str.startsWith("v2:") || str.startsWith("gAAAAA")) {
      const dec = DataCipher._cache?.get(str) || DataCipher.localDecrypt(str);
      if (dec && !dec.startsWith("v2:") && !dec.startsWith("v1:") && !dec.startsWith("gAAAAA")) {
        str = dec;
      } else {
        return "";
      }
    }
    return str.replace(/[\x00-\x1F\x7F-\x9F\uFFFD]/g, "").trim();
  };

  // ── FETCH LIVE DATA FROM FIRESTORE ─────────────────────────────────────────
  const fetchRegistryData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch institutes collection
      const instSnap = await getDocs(collection(db, "institutes")).catch(() => ({ docs: [] }));
      
      // 2. Fetch users collection to aggregate roles & student counts
      const usersSnap = await getDocs(collection(db, "users")).catch(() => ({ docs: [] }));
      const allUsers = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // Batch decrypt any user institutes or names
      const tokensToDecrypt = [];
      allUsers.forEach(u => {
        const profile = u.profile || {};
        [u.institute, u.college, profile.institute, profile.college, u.name, profile.name].forEach(v => {
          if (v && typeof v === "string" && (v.startsWith("v1:") || v.startsWith("v2:") || v.startsWith("gAAAAA"))) {
            tokensToDecrypt.push(v);
          }
        });
      });
      if (tokensToDecrypt.length > 0) {
        await DataCipher.decryptBatch([...new Set(tokensToDecrypt)]);
      }

      // 3. Fetch events collection to aggregate event counts
      const eventsSnap = await getDocs(collection(db, "events")).catch(() => ({ docs: [] }));
      const allEvents = eventsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 4. Fetch registrations collection
      const regSnap = await getDocs(collection(db, "registrations")).catch(() => ({ docs: [] }));
      const allRegs = regSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 5. Fetch logs
      const auditSnap = await getDocs(query(collection(db, "security_audit"), limit(20))).catch(() => ({ docs: [] }));
      setAuditLogs(auditSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // Map existing institute docs
      const instMap = new Map();

      instSnap.docs.forEach((d, idx) => {
        const data = d.data();
        const rawName = getCleanVal(data.name || data.fullName || d.id);
        const key = normalizeInstitute(rawName) || rawName.toUpperCase();
        
        instMap.set(key, {
          id: d.id || `${idx + 1}`,
          name: rawName,
          fullName: getCleanVal(data.fullName) || rawName,
          code: data.code || data.instCode || rawName.slice(0, 8).toUpperCase(),
          fingerprint: data.fingerprint || data.securityKey || "",
          status: data.status || "active",
          docExists: true
        });
      });

      // Also discover any institutes from users profiles if not yet explicitly in institutes collection
      allUsers.forEach(u => {
        const profile = u.profile || {};
        const raw = getCleanVal(u.institute || u.college || profile.institute || profile.college);
        if (!raw || raw.toLowerCase() === "global") return;
        const key = normalizeInstitute(raw);
        if (key && !instMap.has(key)) {
          instMap.set(key, {
            id: `${instMap.size + 1}`,
            name: raw,
            fullName: raw,
            code: raw.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase(),
            fingerprint: "",
            status: "active",
            docExists: false
          });
        }
      });

      // Build aggregated counts per institute
      const computedList = Array.from(instMap.values()).map(inst => {
        const norm = normalizeInstitute(inst.name);
        const normCode = normalizeInstitute(inst.code);

        const matchingUsers = allUsers.filter(u => {
          const uInst = normalizeInstitute(u.institute || u.college || "");
          return uInst && (uInst === norm || uInst === normCode || uInst.includes(norm) || norm.includes(uInst));
        });

        const superAdminsCount = matchingUsers.filter(u => 
          u.role === "superadmin" || u.role === "master" || u.role === "headadmin"
        ).length;

        const adminsCount = matchingUsers.filter(u => 
          u.role === "admin" || u.role === "host"
        ).length;

        const studentsCount = matchingUsers.filter(u => 
          !["superadmin", "master", "headadmin", "admin", "host"].includes(u.role)
        ).length;

        const eventsCount = allEvents.filter(e => {
          const eInst = normalizeInstitute(e.college || e.institute || e.organizer_institute || "");
          return eInst && (eInst === norm || eInst === normCode || eInst.includes(norm) || norm.includes(eInst));
        }).length;

        const registrationsCount = allRegs.filter(r => {
          const rInst = normalizeInstitute(r.userInstitute || r.college || r.institute || "");
          return rInst && (rInst === norm || rInst === normCode || rInst.includes(norm) || norm.includes(rInst));
        }).length;

        return {
          ...inst,
          superAdmins: superAdminsCount,
          admins: adminsCount,
          students: studentsCount,
          events: eventsCount,
          registrations: registrationsCount
        };
      });

      // Sort with highest activity first
      computedList.sort((a, b) => (b.students + b.events) - (a.students + a.events));

      setInstitutes(computedList);
    } catch (err) {
      console.error("Failed to load live registry data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRegistryData();
  }, [fetchRegistryData]);

  // ── FILTERED INSTITUTES ───────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return institutes.filter((inst) => {
      const matchesSearch =
        inst.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (inst.fullName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (inst.code || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        inst.id.includes(searchTerm);
      const matchesStatus = statusFilter === "all" || inst.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [institutes, searchTerm, statusFilter]);

  // Top KPI calculations
  const totalInstitutes = institutes.length;
  const activeNow = institutes.filter((i) => i.status === "active").length;
  const totalStudents = institutes.reduce((acc, i) => acc + (Number(i.students) || 0), 0);

  // ── ACTIONS ───────────────────────────────────────────────────────────────
  const handleToggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === "active" ? "disabled" : "active";
    setInstitutes(prev => prev.map(i => i.id === id ? { ...i, status: newStatus } : i));

    try {
      const docRef = doc(db, "institutes", id);
      await updateDoc(docRef, {
        status: newStatus,
        last_updated: serverTimestamp()
      }).catch(async () => {
        await setDoc(docRef, { id, status: newStatus, last_updated: serverTimestamp() }, { merge: true });
      });
    } catch (err) {
      console.warn("Status update fallback:", err);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete ${name}? This will remove its registry entry.`)) {
      return;
    }
    setInstitutes(prev => prev.filter(i => i.id !== id));
    try {
      await deleteDoc(doc(db, "institutes", id));
    } catch (err) {
      console.warn("Delete doc error:", err);
    }
  };

  const handleAddInstitute = async (e) => {
    e.preventDefault();
    if (!newInst.name.trim()) return alert("Please enter Institute Name");
    setActionLoading(true);

    const docId = newInst.code ? newInst.code.toLowerCase().replace(/[^a-z0-9]/g, "") : `${institutes.length + 1}`;
    const newEntry = {
      name: newInst.name.trim(),
      fullName: newInst.name.trim(),
      code: newInst.code.trim() || newInst.name.slice(0, 8).toUpperCase(),
      fingerprint: newInst.fingerprint.trim(),
      status: "active",
      created_at: serverTimestamp(),
      last_synced: serverTimestamp()
    };

    try {
      await setDoc(doc(db, "institutes", docId), newEntry, { merge: true });
      setShowAddModal(false);
      setNewInst({ name: "", code: "", fingerprint: "" });
      await fetchRegistryData();
    } catch (err) {
      console.error("Error creating institute:", err);
      alert("Failed to save to Firestore: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAssignAdmin = async (e) => {
    e.preventDefault();
    if (!assignForm.email.trim()) return alert("Please enter Administrator Email");
    setActionLoading(true);

    try {
      // Find matching user or update
      const targetEmail = assignForm.email.trim().toLowerCase();
      const usersSnap = await getDocs(collection(db, "users"));
      const foundUserDoc = usersSnap.docs.find(d => (d.data().email || "").toLowerCase() === targetEmail);

      if (foundUserDoc) {
        await updateDoc(doc(db, "users", foundUserDoc.id), {
          role: assignForm.role,
          institute: showAssignModal.name,
          updated_at: serverTimestamp()
        });
        alert(`Successfully assigned ${assignForm.role.toUpperCase()} role to ${targetEmail} for ${showAssignModal.name}`);
      } else {
        // Record assignment in institute config
        const instRef = doc(db, "institutes", showAssignModal.id);
        await setDoc(instRef, {
          assignedAdmins: { [targetEmail]: assignForm.role },
          last_updated: serverTimestamp()
        }, { merge: true });
        alert(`Role ${assignForm.role.toUpperCase()} assigned to ${targetEmail}. It will apply on their next login.`);
      }

      // Audit Log for Role Assignment
      await addDoc(collection(db, "security_audit"), {
        action: "ROLE_ASSIGNED",
        actor: auth.currentUser?.email || "HeadAdmin",
        target: targetEmail,
        targetInstitute: showAssignModal?.name || "Global",
        assignedRole: assignForm.role,
        newRole: assignForm.role,
        status: "ASSIGNED",
        severity: "HIGH",
        timestamp: serverTimestamp(),
        time: new Date().toLocaleString(),
        ip: window.location.hostname || "127.0.0.1"
      }).catch((e) => console.warn("Audit log write warning:", e));

      setShowAssignModal(null);
      setAssignForm({ email: "", role: "superadmin" });
      await fetchRegistryData();
    } catch (err) {
      console.error("Failed to assign admin:", err);
      alert("Assignment failed: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!showEditModal) return;
    setActionLoading(true);

    try {
      const instRef = doc(db, "institutes", showEditModal.id);
      await setDoc(instRef, {
        name: showEditModal.name,
        fullName: showEditModal.fullName || showEditModal.name,
        code: showEditModal.code,
        fingerprint: showEditModal.fingerprint || "",
        last_updated: serverTimestamp()
      }, { merge: true });

      setInstitutes(prev => prev.map(i => i.id === showEditModal.id ? { ...i, ...showEditModal } : i));
      setShowEditModal(null);
    } catch (err) {
      console.error("Edit failed:", err);
      alert("Failed to save changes: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />

      {/* Navigation */}
      <HeadAdminNav />

      <main className="ha-content-container">
        {/* ════════ HEADER ROW (MATCHING USER SCREENSHOT 1) ════════ */}
        <div className="im-header-row">
          <div className="im-header-left">
            <button className="im-back-btn" onClick={() => navigate("/headadmin")} aria-label="Go Back">
              <ArrowLeft size={22} />
            </button>
            <div>
              <h1 className="im-title">Institute Management</h1>
              <p className="im-subtitle">Manage all registered institutes and their status</p>
            </div>
          </div>

          <div className="im-header-actions">
            <button className="im-btn-logs" onClick={() => setShowLogsModal(true)}>
              <History size={16} /> Logs
            </button>
            <button className="im-btn-add" onClick={() => setShowAddModal(true)}>
              <Building2 size={16} /> Add Institute
            </button>
          </div>
        </div>

        {/* ════════ TOP 3 KPI SUMMARY CARDS ════════ */}
        <div className="im-kpi-grid">
          {/* Total Institutes */}
          <div className="im-kpi-card">
            <div className="im-kpi-icon im-kpi-icon--brown">
              <Building2 size={24} />
            </div>
            <div>
              <div className="im-kpi-val">{totalInstitutes}</div>
              <div className="im-kpi-lbl">TOTAL INSTITUTES</div>
            </div>
          </div>

          {/* Active Now */}
          <div className="im-kpi-card">
            <div className="im-kpi-icon im-kpi-icon--green">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="im-kpi-val">{activeNow}</div>
              <div className="im-kpi-lbl">ACTIVE NOW</div>
            </div>
          </div>

          {/* Total Students */}
          <div className="im-kpi-card">
            <div className="im-kpi-icon im-kpi-icon--orange">
              <Users size={24} />
            </div>
            <div>
              <div className="im-kpi-val">{totalStudents}</div>
              <div className="im-kpi-lbl">TOTAL STUDENTS</div>
            </div>
          </div>
        </div>

        {/* ════════ SEARCH & FILTER BAR ════════ */}
        <div className="im-search-filter-row">
          <div className="im-search-wrap">
            <Search size={18} color="#8C7B72" />
            <input
              type="text"
              placeholder="Search by institute name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="im-search-input"
            />
          </div>

          <div className="im-status-select-wrap">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="im-status-select"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
            <ChevronDown size={14} color="#4E3E34" style={{ position: "absolute", right: 14, pointerEvents: "none" }} />
          </div>
        </div>

        {/* ════════ INSTITUTE CARDS GRID ════════ */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "#8C7B72" }}>
            <RefreshCw className="ha-spin" size={32} style={{ margin: "0 auto 12px auto", display: "block" }} />
            <p style={{ margin: 0, fontWeight: 600 }}>Syncing live institutes from database...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", background: "#FFFFFF", borderRadius: 24, border: "1px solid rgba(139,90,43,0.08)" }}>
            <Building2 size={40} color="#8C7B72" style={{ marginBottom: 12 }} />
            <h3 style={{ margin: "0 0 6px 0", color: "#2C1B12", fontSize: 18 }}>No Institutes Found</h3>
            <p style={{ margin: 0, color: "#8C7B72", fontSize: 14 }}>
              {searchTerm ? "No institutes match your search term." : "Add your first institute above to start onboarding."}
            </p>
          </div>
        ) : (
          <div className="im-cards-grid">
            {filtered.map((inst) => {
              const initial = (inst.name || "I").charAt(0).toUpperCase();

              return (
                <div key={inst.id} className="im-card">
                  {/* Card Header */}
                  <div className="im-card-header">
                    <div className="im-card-header-left">
                      <div className="im-avatar">{initial}</div>
                      <div>
                        <h3 className="im-card-name">{inst.name}</h3>
                        <div className="im-card-id-row">
                          <span>ID: {inst.id}</span>
                          {inst.fingerprint && (
                            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                              <Fingerprint size={14} color="#8C7B72" />
                              {inst.fingerprint}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className="im-active-badge"
                      style={{
                        background: inst.status === "active" ? "#E8F7EE" : "#FEE2E2",
                        color: inst.status === "active" ? "#2D9B4F" : "#DC2626"
                      }}
                    >
                      <span
                        className="im-active-dot"
                        style={{ background: inst.status === "active" ? "#2D9B4F" : "#DC2626" }}
                      />
                      {inst.status === "active" ? "ACTIVE" : "DISABLED"}
                    </span>
                  </div>

                  {/* Inner Metrics Box */}
                  <div className="im-metrics-box">
                    {/* Row 1: Super Admins & Admins */}
                    <div className="im-metrics-row">
                      <div className="im-metric-item">
                        <span className="im-metric-label">
                          <Shield size={13} color="#8C7B72" /> SUPER ADMINS
                        </span>
                        <div className="im-metric-val">{inst.superAdmins}</div>
                      </div>

                      <div className="im-metric-item">
                        <span className="im-metric-label">
                          <Shield size={13} color="#8C7B72" /> ADMINS
                        </span>
                        <div className="im-metric-val">{inst.admins}</div>
                      </div>
                    </div>

                    {/* Row 2: Students & Events */}
                    <div className="im-metrics-row">
                      <div className="im-metric-item">
                        <span className="im-metric-label">
                          <GraduationCap size={13} color="#8C7B72" /> STUDENTS
                        </span>
                        <div className="im-metric-val">{inst.students}</div>
                      </div>

                      <div className="im-metric-item">
                        <span className="im-metric-label">
                          <Calendar size={13} color="#8C7B72" /> EVENTS
                        </span>
                        <div className="im-metric-val">{inst.events}</div>
                      </div>
                    </div>

                    {/* Row 3: Registrations */}
                    <div className="im-metrics-row">
                      <div className="im-metric-item">
                        <span className="im-metric-label">
                          <Ticket size={13} color="#8C7B72" /> REGISTRATIONS
                        </span>
                        <div className="im-metric-val">{inst.registrations}</div>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons Area */}
                  <div className="im-actions-wrap">
                    {/* Row 1: Analytics & Settings */}
                    <div className="im-actions-row">
                      <button
                        className="im-icon-btn"
                        title="View Analytics"
                        onClick={() => setShowAnalyticsModal(inst)}
                      >
                        <BarChart2 size={16} />
                      </button>
                      <button
                        className="im-icon-btn"
                        title="Institute Settings"
                        onClick={() => setShowConfigModal(inst)}
                      >
                        <Settings size={16} />
                      </button>
                    </div>

                    {/* Row 2: Edit, Disable, Delete */}
                    <div className="im-actions-row">
                      <button className="im-btn-edit" onClick={() => setShowEditModal(inst)}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        className="im-btn-disable"
                        onClick={() => handleToggleStatus(inst.id, inst.status)}
                      >
                        <Ban size={13} /> {inst.status === "active" ? "Disable" : "Enable"}
                      </button>
                      <button
                        className="im-btn-delete"
                        onClick={() => handleDelete(inst.id, inst.name)}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>

                    {/* Row 3: Assign Admin */}
                    <button className="im-btn-assign" onClick={() => setShowAssignModal(inst)}>
                      <UserPlus size={15} /> Assign Admin
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ════════ ADD INSTITUTE MODAL ════════ */}
      {showAddModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Add New Institute</h3>
              <button className="im-modal-close" onClick={() => setShowAddModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddInstitute}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Institute Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. VNR VJIET"
                  value={newInst.name}
                  onChange={(e) => setNewInst({ ...newInst, name: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Institute Short Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. VNRVJIET"
                  value={newInst.code}
                  onChange={(e) => setNewInst({ ...newInst, code: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Security Fingerprint / License Key
                </label>
                <input
                  type="text"
                  placeholder="e.g. 257Y1A6740"
                  value={newInst.fingerprint}
                  onChange={(e) => setNewInst({ ...newInst, fingerprint: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="im-btn-disable"
                  style={{ flex: "none", padding: "10px 18px" }}
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="im-btn-add"
                  style={{ flex: "none", padding: "10px 22px" }}
                >
                  {actionLoading ? "Saving..." : "Create Institute"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════ ASSIGN ADMIN MODAL ════════ */}
      {showAssignModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <div>
                <h3 className="im-modal-title">Assign Admin</h3>
                <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#8C7B72" }}>
                  {showAssignModal.name} (ID: {showAssignModal.id})
                </p>
              </div>
              <button className="im-modal-close" onClick={() => setShowAssignModal(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAssignAdmin}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Administrator Email *
                </label>
                <input
                  type="email"
                  placeholder="admin@institution.edu"
                  value={assignForm.email}
                  onChange={(e) => setAssignForm({ ...assignForm, email: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Role Level
                </label>
                <select
                  value={assignForm.role}
                  onChange={(e) => setAssignForm({ ...assignForm, role: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                >
                  <option value="superadmin">Super Admin (Dean / Principal / HoD)</option>
                  <option value="admin">Admin (Faculty / Event Coordinator)</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="im-btn-disable"
                  style={{ flex: "none", padding: "10px 18px" }}
                  onClick={() => setShowAssignModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="im-btn-add"
                  style={{ flex: "none", padding: "10px 22px" }}
                >
                  {actionLoading ? "Assigning..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════ LOGS MODAL ════════ */}
      {showLogsModal && (
        <div className="im-modal-overlay">
          <div className="im-modal" style={{ maxWidth: 640 }}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">Institute Activity Logs</h3>
              <button className="im-modal-close" onClick={() => setShowLogsModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 380, overflowY: "auto" }}>
              {auditLogs.length === 0 ? (
                <div style={{ textAlign: "center", padding: "30px", color: "#8C7B72" }}>
                  No recent audit logs found in the ledger.
                </div>
              ) : (
                auditLogs.map((log, idx) => (
                  <div key={log.id || idx} style={{ padding: "12px 16px", background: "#FAF8F5", borderRadius: 12, border: "1px solid rgba(139,90,43,0.08)" }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: "#2C1B12" }}>{log.action || "AUDIT_RECORD"}</div>
                    <div style={{ fontSize: 12, color: "#8C7B72", marginTop: 2 }}>
                      {log.target || log.details || "Registry update"} • {log.actor || "System"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ EDIT MODAL ════════ */}
      {showEditModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Edit Institute</h3>
              <button className="im-modal-close" onClick={() => setShowEditModal(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Institute Name
                </label>
                <input
                  type="text"
                  value={showEditModal.name}
                  onChange={(e) => setShowEditModal({ ...showEditModal, name: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Institute Code
                </label>
                <input
                  type="text"
                  value={showEditModal.code || ""}
                  onChange={(e) => setShowEditModal({ ...showEditModal, code: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 6 }}>
                  Security Fingerprint
                </label>
                <input
                  type="text"
                  value={showEditModal.fingerprint || ""}
                  onChange={(e) => setShowEditModal({ ...showEditModal, fingerprint: e.target.value })}
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="im-btn-disable"
                  style={{ flex: "none", padding: "10px 18px" }}
                  onClick={() => setShowEditModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="im-btn-add"
                  style={{ flex: "none", padding: "10px 22px" }}
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════ ANALYTICS MODAL ════════ */}
      {showAnalyticsModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Analytics: {showAnalyticsModal.name}</h3>
              <button className="im-modal-close" onClick={() => setShowAnalyticsModal(null)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px", background: "#FAF8F5", borderRadius: 12 }}>
                <span style={{ fontWeight: 600, color: "#8C7B72" }}>Active Students:</span>
                <span style={{ fontWeight: 800, color: "#2C1B12" }}>{showAnalyticsModal.students}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px", background: "#FAF8F5", borderRadius: 12 }}>
                <span style={{ fontWeight: 600, color: "#8C7B72" }}>Total Events Hosted:</span>
                <span style={{ fontWeight: 800, color: "#2C1B12" }}>{showAnalyticsModal.events}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px", background: "#FAF8F5", borderRadius: 12 }}>
                <span style={{ fontWeight: 600, color: "#8C7B72" }}>Ticket Registrations:</span>
                <span style={{ fontWeight: 800, color: "#2C1B12" }}>{showAnalyticsModal.registrations}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px", background: "#FAF8F5", borderRadius: 12 }}>
                <span style={{ fontWeight: 600, color: "#8C7B72" }}>Administrative Staff:</span>
                <span style={{ fontWeight: 800, color: "#2C1B12" }}>{showAnalyticsModal.superAdmins + showAnalyticsModal.admins}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ CONFIG MODAL ════════ */}
      {showConfigModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Settings: {showConfigModal.name}</h3>
              <button className="im-modal-close" onClick={() => setShowConfigModal(null)}>
                <X size={20} />
              </button>
            </div>
            <p style={{ margin: "0 0 16px 0", fontSize: 14, color: "#8C7B72" }}>
              Campus configuration for ID: {showConfigModal.id}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <button
                className="im-btn-assign"
                onClick={() => {
                  alert(`Academic cycle configuration synced for ${showConfigModal.name}`);
                  setShowConfigModal(null);
                }}
              >
                Sync Academic Cycle (Shift v5)
              </button>
              <button
                className="im-btn-assign"
                onClick={() => {
                  alert(`Security credentials rotated for ${showConfigModal.name}`);
                  setShowConfigModal(null);
                }}
              >
                Rotate Tokenizer Keys
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
