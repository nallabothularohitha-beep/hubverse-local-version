import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Users,
  GraduationCap,
  Briefcase,
  Shield,
  Search,
  RotateCw,
  LayoutGrid,
  List,
  Eye,
  Pencil,
  ArrowUp,
  ArrowDown,
  Flag,
  Ban,
  Trash2,
  ShieldOff,
  UserPlus,
  Plus,
  X,
  Mail,
  Phone,
  Building,
  CheckCircle2,
  RefreshCw
} from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  addDoc,
  serverTimestamp,
  query,
  limit
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import DataCipher from "../../utils/DataCipher";
import { getShortBranch, getShortInstitute } from "../../utils/DataNormalizer";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'superadmin' | 'admin' | 'faculty' | 'student'
  const [selectedInstFilter, setSelectedInstFilter] = useState("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL");
  const [userViewMode, setUserViewMode] = useState("grid"); // 'grid' | 'list'
  const [fetchingUsers, setFetchingUsers] = useState(false);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedUserForView, setSelectedUserForView] = useState(null);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState(null);

  // Add User Form
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    role: "student",
    institute: "",
    roll_no: "",
    phone: "",
    branch: "",
    year: ""
  });
  const [actionLoading, setActionLoading] = useState(false);

  // ── HELPER: DECRYPTION & STRING SANITIZATION ───────────────────────────────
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
    // Clean any non-printable ASCII, unicode replacement or control garbage
    str = str.replace(/[\x00-\x1F\x7F-\x9F\uFFFD]/g, "").trim();
    return str;
  };

  // ── LOAD LIVE USERS FROM FIRESTORE & DECRYPT BATCH ──────────────────────────
  const fetchUsers = useCallback(async () => {
    setFetchingUsers(true);
    try {
      const snap = await getDocs(collection(db, "users"));
      const rawList = snap.docs.map(d => ({ id: d.id, ...d.data() }));

      // Gather any encrypted tokens across all user documents
      const allTokens = [];
      rawList.forEach(u => {
        const profile = u.profile || {};
        [
          u.name, profile.name,
          u.phone, u.mobile, u.contact, profile.phone, profile.mobile, profile.contact,
          u.institute, u.college, u.university, u.institute_name, profile.institute, profile.college,
          u.roll_no, u.rollNumber, u.rollNo, profile.roll_no, profile.rollNumber, profile.rollNo,
          u.branch, u.department, profile.branch, profile.department,
          u.year, u.academic_year, profile.year, profile.academic_year,
          u.state, profile.state
        ].forEach(val => {
          if (val && typeof val === "string" && (val.startsWith("v1:") || val.startsWith("v2:") || val.startsWith("gAAAAA"))) {
            allTokens.push(val);
          }
        });
      });

      if (allTokens.length > 0) {
        await DataCipher.decryptBatch([...new Set(allTokens.filter(Boolean))]);
      }

      setUsers(rawList);
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setFetchingUsers(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // ── HELPER: ACADEMIC INFO ──────────────────────────────────────────────────
  const getUserAcademicInfo = (u) => {
    if (!u) return { roll: "—", phone: "—", branch: "—", year: "—", institute: "Global", rawBranch: "", rawInstitute: "" };
    const profile = u.profile || {};
    const roll = getCleanVal(u.roll_no || u.rollNo || u.rollNumber || profile.roll_no || profile.rollNo || profile.rollNumber) || "—";
    const phone = getCleanVal(u.phone || u.mobile || u.contact || profile.phone || profile.mobile || profile.contact) || "—";
    const rawBranch = getCleanVal(u.branch || u.department || profile.branch || profile.department) || "";
    let year = getCleanVal(u.year || u.academic_year || profile.year || profile.academic_year) || "—";
    const rawInstitute = getCleanVal(u.institute || u.college || u.university || u.institute_name || profile.institute || profile.college) || "";

    if (year && year !== "—") {
      const yearMatch = year.match(/([1-4])(?:st|nd|rd|th)?/i);
      if (yearMatch) {
        const num = yearMatch[1];
        const s = num === '1' ? '1st' : num === '2' ? '2nd' : num === '3' ? '3rd' : '4th';
        year = `${s} Year`;
      }
    }

    const branch = getShortBranch(rawBranch);
    const institute = getShortInstitute(rawInstitute);

    return { roll, phone, branch, year, institute, rawBranch, rawInstitute };
  };

  // ── DYNAMIC COUNTS ─────────────────────────────────────────────────────────
  const totalUsers = users.length;
  const studentsCount = users.filter(u => !u.role || u.role.toLowerCase() === "student" || u.role.toLowerCase() === "user").length;
  const facultyCount = users.filter(u => u.role?.toLowerCase() === "faculty").length;
  const adminsCount = users.filter(u => ["admin", "superadmin", "headadmin", "master", "host"].includes(u.role?.toLowerCase())).length;

  // Derive unique institutes for filter
  const instSummary = useMemo(() => {
    const map = {};
    users.forEach(u => {
      const info = getUserAcademicInfo(u);
      const raw = (info.institute || "Global").trim();
      const key = raw.toUpperCase();
      if (!map[key]) {
        map[key] = { name: raw, count: 0 };
      }
      map[key].count++;
    });
    return map;
  }, [users]);

  // ── FILTERING ──────────────────────────────────────────────────────────────
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const lower = userSearchTerm.toLowerCase();
      const info = getUserAcademicInfo(u);
      const displayName = getCleanVal(u.name) || u.name || "";
      const matchesSearch =
        !userSearchTerm.trim() ||
        displayName.toLowerCase().includes(lower) ||
        (u.email && u.email.toLowerCase().includes(lower)) ||
        (info.roll && info.roll.toLowerCase().includes(lower)) ||
        (info.institute && info.institute.toLowerCase().includes(lower)) ||
        (info.branch && info.branch.toLowerCase().includes(lower));

      // 2. Active Tab
      let matchesTab = true;
      const role = (u.role || "student").toLowerCase();
      if (activeTab === "superadmin") matchesTab = role === "superadmin" || role === "master" || role === "headadmin";
      else if (activeTab === "admin") matchesTab = role === "admin" || role === "host";
      else if (activeTab === "faculty") matchesTab = role === "faculty";
      else if (activeTab === "student") matchesTab = role === "student" || role === "user";

      // 3. Institute Filter
      let matchesInst = true;
      if (selectedInstFilter !== "ALL") {
        matchesInst = (info.institute || "Global").trim().toUpperCase() === selectedInstFilter;
      }

      // 4. Status Filter
      let matchesStatus = true;
      if (selectedStatusFilter === "ACTIVE") matchesStatus = !u.banned;
      else if (selectedStatusFilter === "INACTIVE") matchesStatus = !!u.banned;

      return matchesSearch && matchesTab && matchesInst && matchesStatus;
    });
  }, [users, userSearchTerm, activeTab, selectedInstFilter, selectedStatusFilter]);

  // ── USER ACTIONS ───────────────────────────────────────────────────────────
  const handleToggleRole = async (user) => {
    const currentRole = (user.role || "student").toLowerCase();
    const newRole = currentRole === "admin" ? "student" : "admin";

    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u));
    try {
      await updateDoc(doc(db, "users", user.id), {
        role: newRole,
        updated_at: serverTimestamp()
      });

      // Audit Log for Role Promotion / Demotion
      const actorEmail = auth.currentUser?.email || "HeadAdmin";
      const isPromotion = ["admin", "superadmin", "headadmin", "master", "host"].includes(newRole);
      await addDoc(collection(db, "security_audit"), {
        action: isPromotion ? "ROLE_PROMOTED" : "ROLE_DEMOTED",
        actor: actorEmail,
        target: user.email || user.name || user.id,
        targetUserId: user.id,
        targetName: user.name || "",
        previousRole: currentRole,
        newRole: newRole,
        status: isPromotion ? "PROMOTED" : "DEMOTED",
        severity: isPromotion ? "HIGH" : "INFO",
        timestamp: serverTimestamp(),
        time: new Date().toLocaleString(),
        ip: window.location.hostname || "127.0.0.1"
      }).catch((e) => console.warn("Audit log write warning:", e));
    } catch (err) {
      console.warn("Role update failed:", err);
    }
  };

  const handleBanUser = async (user) => {
    const newBannedState = !user.banned;
    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, banned: newBannedState } : u));
    try {
      await updateDoc(doc(db, "users", user.id), {
        banned: newBannedState,
        updated_at: serverTimestamp()
      });
    } catch (err) {
      console.warn("Ban update failed:", err);
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to delete ${user.name || user.email}?`)) return;
    setUsers(prev => prev.filter(u => u.id !== user.id));
    try {
      await deleteDoc(doc(db, "users", user.id));
    } catch (err) {
      console.warn("Delete user failed:", err);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.email.trim()) return alert("Email is required");
    setActionLoading(true);

    try {
      const newDocRef = doc(collection(db, "users"));
      const userPayload = {
        name: newUser.name.trim() || "New Member",
        email: newUser.email.trim().toLowerCase(),
        role: newUser.role,
        institute: newUser.institute.trim() || "Global",
        roll_no: newUser.roll_no.trim(),
        phone: newUser.phone.trim(),
        branch: newUser.branch.trim(),
        year: newUser.year.trim(),
        created_at: serverTimestamp()
      };

      await setDoc(newDocRef, userPayload);

      // Audit Log for Role Assignment
      await addDoc(collection(db, "security_audit"), {
        action: "ROLE_ASSIGNED",
        actor: auth.currentUser?.email || "HeadAdmin",
        target: newUser.email.trim().toLowerCase(),
        targetName: newUser.name.trim(),
        assignedRole: newUser.role,
        newRole: newUser.role,
        status: "ASSIGNED",
        severity: ["admin", "superadmin", "headadmin"].includes(newUser.role) ? "HIGH" : "INFO",
        timestamp: serverTimestamp(),
        time: new Date().toLocaleString(),
        ip: window.location.hostname || "127.0.0.1"
      }).catch((e) => console.warn("Audit log write warning:", e));

      setShowAddModal(false);
      setNewUser({ name: "", email: "", role: "student", institute: "", roll_no: "", phone: "", branch: "", year: "" });
      await fetchUsers();
      alert("User added successfully!");
    } catch (err) {
      console.error("Failed to add user:", err);
      alert("Error adding user: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!selectedUserForEdit) return;
    setActionLoading(true);

    try {
      const userRef = doc(db, "users", selectedUserForEdit.id);
      await updateDoc(userRef, {
        name: selectedUserForEdit.name,
        role: selectedUserForEdit.role,
        institute: selectedUserForEdit.institute,
        roll_no: selectedUserForEdit.roll_no || "",
        phone: selectedUserForEdit.phone || "",
        branch: selectedUserForEdit.branch || "",
        year: selectedUserForEdit.year || "",
        updated_at: serverTimestamp()
      });

      // Audit Log if role was changed
      const oldUser = users.find(u => u.id === selectedUserForEdit.id);
      const oldRole = (oldUser?.role || "student").toLowerCase();
      const newRole = (selectedUserForEdit.role || "student").toLowerCase();

      if (oldRole !== newRole) {
        const isPromotion = ["admin", "superadmin", "headadmin", "master", "host"].includes(newRole) && !["admin", "superadmin", "headadmin", "master"].includes(oldRole);
        await addDoc(collection(db, "security_audit"), {
          action: isPromotion ? "ROLE_PROMOTED" : "ROLE_UPDATED",
          actor: auth.currentUser?.email || "HeadAdmin",
          target: selectedUserForEdit.email || selectedUserForEdit.name || selectedUserForEdit.id,
          targetUserId: selectedUserForEdit.id,
          targetName: selectedUserForEdit.name || "",
          previousRole: oldRole,
          newRole: newRole,
          status: isPromotion ? "PROMOTED" : "ASSIGNED",
          severity: isPromotion ? "HIGH" : "INFO",
          timestamp: serverTimestamp(),
          time: new Date().toLocaleString(),
          ip: window.location.hostname || "127.0.0.1"
        }).catch((e) => console.warn("Audit log write warning:", e));
      }

      setUsers(prev => prev.map(u => u.id === selectedUserForEdit.id ? { ...u, ...selectedUserForEdit } : u));
      setSelectedUserForEdit(null);
      alert("User details updated.");
    } catch (err) {
      console.error("Failed to update user:", err);
      alert("Update failed: " + err.message);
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
        {/* ════════ HEADER & TAB CONTROLS (MATCHING SUPERADMIN CONSOLE) ════════ */}
        <div className="um-container">
          <div className="um-header">
            <h1 className="um-title">User Management</h1>
            <p className="um-subtitle">Manage directory, roles, and profiles</p>
          </div>

          {/* Category Tabs Row */}
          <div className="um-tabs-row">
            <div className="um-tabs-container">
              <button
                type="button"
                className={`um-tab ${activeTab === 'all' ? 'active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                All Directory
              </button>
              <button
                type="button"
                className={`um-tab ${activeTab === 'superadmin' ? 'active' : ''}`}
                onClick={() => setActiveTab('superadmin')}
              >
                Super Admins
              </button>
              <button
                type="button"
                className={`um-tab ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveTab('admin')}
              >
                Admins
              </button>
              <button
                type="button"
                className={`um-tab ${activeTab === 'faculty' ? 'active' : ''}`}
                onClick={() => setActiveTab('faculty')}
              >
                Faculty
              </button>
              <button
                type="button"
                className={`um-tab ${activeTab === 'student' ? 'active' : ''}`}
                onClick={() => setActiveTab('student')}
              >
                Students
              </button>
            </div>

            <button
              type="button"
              className="um-add-user-btn"
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={16} /> Add User
            </button>
          </div>

          {/* Control Bar */}
          <div className="um-control-bar">
            <div className="um-search-box">
              <Search size={16} className="um-search-icon" color="#845238" />
              <input
                type="text"
                placeholder="Search users by name, email, roll no..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
              />
            </div>

            <div className="um-controls-right">
              {/* Institute Filter */}
              <select
                className="um-filter-control"
                value={selectedInstFilter}
                onChange={(e) => setSelectedInstFilter(e.target.value)}
              >
                <option value="ALL">All Institutes</option>
                {Object.entries(instSummary)
                  .sort((a, b) => b[1].count - a[1].count)
                  .map(([key, data]) => (
                    <option key={key} value={key}>
                      {data.name} ({data.count})
                    </option>
                  ))}
              </select>

              {/* Status Filter */}
              <select
                className="um-filter-control"
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Blocked</option>
              </select>

              {/* Refresh Button */}
              <button
                type="button"
                className="um-refresh-btn"
                onClick={fetchUsers}
                disabled={fetchingUsers}
                title="Refresh Users"
              >
                <RotateCw size={16} color="#7D4C33" className={fetchingUsers ? "ha-spin" : ""} />
              </button>

              {/* View Toggle */}
              <div className="um-view-toggle">
                <button
                  type="button"
                  className={`um-view-toggle-btn ${userViewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setUserViewMode('grid')}
                  title="Grid View"
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  type="button"
                  className={`um-view-toggle-btn ${userViewMode === 'list' ? 'active' : ''}`}
                  onClick={() => setUserViewMode('list')}
                  title="List View"
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* ════════ STATS GRID (MATCHING SUPERADMIN CONSOLE) ════════ */}
          <div className="um-stats-grid">
            <div className="um-stat-card">
              <div className="um-stat-icon-wrap">
                <Users size={24} color="#7D4C33" strokeWidth={2} />
              </div>
              <div className="um-stat-info">
                <div className="um-stat-label">Total Users</div>
                <div className="um-stat-value">{totalUsers}</div>
                <div className="um-stat-sub">Across all roles</div>
              </div>
            </div>

            <div className="um-stat-card">
              <div className="um-stat-icon-wrap">
                <GraduationCap size={24} color="#7D4C33" strokeWidth={2} />
              </div>
              <div className="um-stat-info">
                <div className="um-stat-label">Students</div>
                <div className="um-stat-value">{studentsCount}</div>
                <div className="um-stat-sub">Active learners</div>
              </div>
            </div>

            <div className="um-stat-card">
              <div className="um-stat-icon-wrap">
                <Briefcase size={24} color="#7D4C33" strokeWidth={2} />
              </div>
              <div className="um-stat-info">
                <div className="um-stat-label">Faculty</div>
                <div className="um-stat-value">{facultyCount}</div>
                <div className="um-stat-sub">Staff & Coordinators</div>
              </div>
            </div>

            <div className="um-stat-card">
              <div className="um-stat-icon-wrap">
                <Shield size={24} color="#7D4C33" strokeWidth={2} />
              </div>
              <div className="um-stat-info">
                <div className="um-stat-label">Admins</div>
                <div className="um-stat-value">{adminsCount}</div>
                <div className="um-stat-sub">Campus leaders</div>
              </div>
            </div>
          </div>

          {/* ════════ USERS LIST OR GRID ════════ */}
          {loading ? (
            <div style={{ textAlign: "center", padding: "60px 20px", color: "#8C7B72" }}>
              <RefreshCw size={32} className="ha-spin" style={{ margin: "0 auto 12px auto", display: "block" }} />
              <p style={{ margin: 0, fontWeight: 600 }}>Loading user directory...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="um-empty-state">
              <div className="um-empty-icon">👥</div>
              <h3>No users found</h3>
              <p>Try adjusting your search or role filters.</p>
            </div>
          ) : userViewMode === 'list' ? (
            /* ── LIST / TABLE VIEW ── */
            <div className="um-table-container">
              <table className="um-users-table">
                <thead>
                  <tr>
                    <th>Identity</th>
                    <th>Roll Number</th>
                    <th>Contact</th>
                    <th>Branch & Year</th>
                    <th>Institute</th>
                    <th>Role</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(u => {
                    const info = getUserAcademicInfo(u);
                    const role = (u.role || "student").toLowerCase();
                    const displayName = getCleanVal(u.name) || u.name || "Unnamed User";

                    return (
                      <tr key={u.id} className="um-users-table-row">
                        <td>
                          <div className="um-user-cell">
                            <div className="um-avatar">
                              {u.google_picture || u.picture ? (
                                <img src={u.google_picture || u.picture} alt="" />
                              ) : (
                                <span>{(displayName || "U")[0].toUpperCase()}</span>
                              )}
                            </div>
                            <div className="um-user-details">
                              <div className="um-name">{displayName}</div>
                              <div className="um-email">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#7D4C33", background: "#F8F4F0", padding: "4px 8px", borderRadius: "6px", fontSize: "12px" }}>
                            {info.roll}
                          </span>
                        </td>
                        <td>{info.phone}</td>
                        <td>
                          {info.branch !== "—" ? (
                            <span>
                              <strong>{info.branch}</strong>
                              {info.year !== "—" ? ` • ${info.year}` : ''}
                            </span>
                          ) : "—"}
                        </td>
                        <td>{info.institute}</td>
                        <td>
                          <span className={`um-role-badge ${role}`}>
                            {role === 'master' || role === 'headadmin' ? 'Head Admin' :
                             role === 'superadmin' ? 'Super Admin' :
                             role === 'admin' ? 'Admin' : 'Student'}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div className="um-card-actions" style={{ justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="um-action-btn"
                              onClick={() => setSelectedUserForView({ ...u, name: displayName })}
                              title="View Activity"
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              type="button"
                              className="um-action-btn"
                              onClick={() => setSelectedUserForEdit({ ...u, name: displayName, ...getUserAcademicInfo(u) })}
                              title="Edit Profile"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              className={`um-action-btn ${role === 'admin' ? 'demote' : 'promote'}`}
                              onClick={() => handleToggleRole(u)}
                              title={role === 'admin' ? "Demote to Student" : "Promote to Admin"}
                            >
                              {role === 'admin' ? <ArrowDown size={16} color="#ef4444" /> : <ArrowUp size={16} color="#22c55e" />}
                            </button>
                            <button
                              type="button"
                              className="um-action-btn ban"
                              onClick={() => handleBanUser(u)}
                              title={u.banned ? "Unblock User" : "Block User"}
                            >
                              <Ban size={16} color="#ef4444" />
                            </button>
                            <button
                              type="button"
                              className="um-action-btn delete"
                              onClick={() => handleDeleteUser(u)}
                              title="Delete User"
                            >
                              <Trash2 size={16} color="#ef4444" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* ── GRID VIEW (CARDS) ── */
            <div className="um-users-grid">
              {filteredUsers.map(u => {
                const info = getUserAcademicInfo(u);
                const role = (u.role || "student").toLowerCase();
                const displayName = getCleanVal(u.name) || u.name || "Unnamed User";

                return (
                  <div key={u.id} className="um-user-card">
                    {/* Header: Avatar, Name, Email, Role */}
                    <div className="um-card-header">
                      <div className="um-user-cell">
                        <div className="um-avatar">
                          {u.google_picture || u.picture ? (
                            <img src={u.google_picture || u.picture} alt="" />
                          ) : (
                            <span>{(displayName || "U")[0].toUpperCase()}</span>
                          )}
                        </div>
                        <div className="um-user-details">
                          <div className="um-name">{displayName}</div>
                          <div className="um-email">{u.email}</div>
                          <span className={`um-role-badge ${role}`}>
                            {role === 'master' || role === 'headadmin' ? 'Head Admin' :
                             role === 'superadmin' ? 'Super Admin' :
                             role === 'admin' ? 'Admin' : 'Student'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Body: Roll, Phone, Branch, Institute */}
                    <div className="um-card-body">
                      <div className="um-stat-row">
                        <div className="um-stat-col">
                          <label>Roll Number</label>
                          <span>{info.roll}</span>
                        </div>
                        <div className="um-stat-col">
                          <label>Contact</label>
                          <span>{info.phone}</span>
                        </div>
                      </div>

                      <div className="um-stat-row">
                        <div className="um-stat-col">
                          <label>Branch & Year</label>
                          <span>
                            {info.branch !== "—" ? `${info.branch} ${info.year !== "—" ? `(${info.year})` : ""}` : "—"}
                          </span>
                        </div>
                        <div className="um-stat-col">
                          <label>Institute</label>
                          <span style={{ fontSize: "12px", wordBreak: "break-word" }}>{info.institute}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="um-card-actions">
                      <button
                        type="button"
                        className="um-action-btn"
                        onClick={() => setSelectedUserForView({ ...u, name: displayName })}
                        title="View Profile"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        className="um-action-btn"
                        onClick={() => setSelectedUserForEdit({ ...u, name: displayName, ...getUserAcademicInfo(u) })}
                        title="Edit User"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className={`um-action-btn ${role === 'admin' ? 'demote' : 'promote'}`}
                        onClick={() => handleToggleRole(u)}
                        title={role === 'admin' ? "Demote to Student" : "Promote to Admin"}
                      >
                        {role === 'admin' ? <ArrowDown size={16} color="#ef4444" /> : <ArrowUp size={16} color="#22c55e" />}
                      </button>
                      <button
                        type="button"
                        className="um-action-btn ban"
                        onClick={() => handleBanUser(u)}
                        title={u.banned ? "Unblock User" : "Block User"}
                      >
                        <Ban size={16} color="#ef4444" />
                      </button>
                      <button
                        type="button"
                        className="um-action-btn delete"
                        onClick={() => handleDeleteUser(u)}
                        title="Delete User"
                      >
                        <Trash2 size={16} color="#ef4444" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* ════════ ADD USER MODAL ════════ */}
      {showAddModal && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Add New Directory User</h3>
              <button className="im-modal-close" onClick={() => setShowAddModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddUser}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Kumar"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Email Address *</label>
                <input
                  type="email"
                  placeholder="user@institute.edu"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="admin">Admin</option>
                    <option value="superadmin">Super Admin</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Roll No</label>
                  <input
                    type="text"
                    placeholder="e.g. 21241A0501"
                    value={newUser.roll_no}
                    onChange={(e) => setNewUser({ ...newUser, roll_no: e.target.value })}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Institute / College</label>
                <input
                  type="text"
                  placeholder="e.g. VNR VJIET"
                  value={newUser.institute}
                  onChange={(e) => setNewUser({ ...newUser, institute: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="um-tab"
                  style={{ padding: "8px 18px" }}
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="um-add-user-btn"
                  style={{ padding: "8px 22px" }}
                >
                  {actionLoading ? "Saving..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════ VIEW USER PROFILE MODAL ════════ */}
      {selectedUserForView && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <div>
                <h3 className="im-modal-title">{selectedUserForView.name || "User Profile"}</h3>
                <p style={{ margin: "2px 0 0 0", fontSize: 13, color: "#8C7B72" }}>{selectedUserForView.email}</p>
              </div>
              <button className="im-modal-close" onClick={() => setSelectedUserForView(null)}>
                <X size={20} />
              </button>
            </div>
            {(() => {
              const info = getUserAcademicInfo(selectedUserForView);
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#FAF8F5", borderRadius: 10 }}>
                    <span style={{ fontWeight: 600, color: "#8C7B72", fontSize: 13 }}>Assigned Role</span>
                    <span style={{ fontWeight: 800, color: "#2C1B12", textTransform: "capitalize" }}>{selectedUserForView.role || "Student"}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#FAF8F5", borderRadius: 10 }}>
                    <span style={{ fontWeight: 600, color: "#8C7B72", fontSize: 13 }}>Institute</span>
                    <span style={{ fontWeight: 700, color: "#2C1B12" }}>{info.institute}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#FAF8F5", borderRadius: 10 }}>
                    <span style={{ fontWeight: 600, color: "#8C7B72", fontSize: 13 }}>Roll Number</span>
                    <span style={{ fontWeight: 700, fontFamily: "monospace", color: "#7D4C33" }}>{info.roll}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#FAF8F5", borderRadius: 10 }}>
                    <span style={{ fontWeight: 600, color: "#8C7B72", fontSize: 13 }}>Branch & Year</span>
                    <span style={{ fontWeight: 700, color: "#2C1B12" }}>{info.branch} • {info.year}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#FAF8F5", borderRadius: 10 }}>
                    <span style={{ fontWeight: 600, color: "#8C7B72", fontSize: 13 }}>Contact Phone</span>
                    <span style={{ fontWeight: 700, color: "#2C1B12" }}>{info.phone}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ════════ EDIT USER MODAL ════════ */}
      {selectedUserForEdit && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">Edit User Profile</h3>
              <button className="im-modal-close" onClick={() => setSelectedUserForEdit(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEditUser}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Full Name</label>
                <input
                  type="text"
                  value={selectedUserForEdit.name || ""}
                  onChange={(e) => setSelectedUserForEdit({ ...selectedUserForEdit, name: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  required
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Role</label>
                  <select
                    value={selectedUserForEdit.role || "student"}
                    onChange={(e) => setSelectedUserForEdit({ ...selectedUserForEdit, role: e.target.value })}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="admin">Admin</option>
                    <option value="superadmin">Super Admin</option>
                    <option value="headadmin">Head Admin</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Roll No</label>
                  <input
                    type="text"
                    value={selectedUserForEdit.roll_no || ""}
                    onChange={(e) => setSelectedUserForEdit({ ...selectedUserForEdit, roll_no: e.target.value })}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#8E5945", marginBottom: 4 }}>Institute</label>
                <input
                  type="text"
                  value={selectedUserForEdit.institute || ""}
                  onChange={(e) => setSelectedUserForEdit({ ...selectedUserForEdit, institute: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(139,90,43,0.2)", background: "#FAF8F5", fontSize: 14, boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="um-tab"
                  style={{ padding: "8px 18px" }}
                  onClick={() => setSelectedUserForEdit(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="um-add-user-btn"
                  style={{ padding: "8px 22px" }}
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
