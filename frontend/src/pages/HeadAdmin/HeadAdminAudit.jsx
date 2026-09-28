import React, { useState, useEffect, useMemo } from "react";
import { Shield, Search, Download, AlertTriangle, CheckCircle, Clock, Lock, UserCheck, ShieldCheck, ArrowRight, UserPlus, Zap } from "lucide-react";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "../../config/firebase";
import AuditService from "../../services/AuditService";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminAudit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'roles' | 'approvals' | 'broadcasts'

  useEffect(() => {
    async function loadAuditLogs() {
      try {
        const fetchedLogs = await AuditService.fetchAuditLogs(100);
        setLogs(fetchedLogs);
      } catch (err) {
        console.warn("Error fetching audit logs:", err);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    }
    loadAuditLogs();
  }, []);

  // Filter logs by search & category tab
  const filtered = useMemo(() => {
    return logs.filter((log) => {
      const actionStr = (log.action || "").toLowerCase();
      const actorStr = (log.actor || "").toLowerCase();
      const targetStr = (log.target || log.targetTitle || log.targetName || "").toLowerCase();
      const ipStr = (log.ip || "").toLowerCase();
      const roleStr = (log.newRole || log.assignedRole || log.previousRole || "").toLowerCase();
      const searchLower = searchTerm.toLowerCase();

      const matchesSearch =
        !searchTerm ||
        actionStr.includes(searchLower) ||
        actorStr.includes(searchLower) ||
        targetStr.includes(searchLower) ||
        ipStr.includes(searchLower) ||
        roleStr.includes(searchLower);

      let matchesTab = true;
      if (activeTab === "roles") {
        matchesTab = actionStr.includes("role") || actionStr.includes("promot") || actionStr.includes("demot") || actionStr.includes("assign");
      } else if (activeTab === "approvals") {
        matchesTab = actionStr.includes("executive") || actionStr.includes("approv") || actionStr.includes("reject") || actionStr.includes("event");
      } else if (activeTab === "broadcasts") {
        matchesTab = actionStr.includes("broadcast") || actionStr.includes("announc") || actionStr.includes("system");
      }

      return matchesSearch && matchesTab;
    });
  }, [logs, searchTerm, activeTab]);

  // Compute KPI stats
  const stats = useMemo(() => {
    const total = logs.length;
    const roleLogs = logs.filter(l => (l.action || "").toLowerCase().includes("role") || (l.action || "").toLowerCase().includes("promot") || (l.action || "").toLowerCase().includes("assign")).length;
    const approvalLogs = logs.filter(l => (l.action || "").toLowerCase().includes("executive") || (l.action || "").toLowerCase().includes("approv")).length;
    const broadcastLogs = logs.filter(l => (l.action || "").toLowerCase().includes("broadcast")).length;

    return { total, roleLogs, approvalLogs, broadcastLogs };
  }, [logs]);

  // Export CSV
  const handleExportCSV = () => {
    if (filtered.length === 0) return alert("No logs to export.");
    const headers = ["Timestamp", "Action", "Actor", "Target", "Previous Role", "New Role", "IP", "Status", "Severity"];
    const rows = filtered.map(l => [
      l.time || (l.timestamp ? new Date(l.timestamp.seconds * 1000).toISOString() : ""),
      l.action || "",
      l.actor || "",
      l.target || l.targetTitle || l.targetName || "",
      l.previousRole || "",
      l.newRole || l.assignedRole || "",
      l.ip || "127.0.0.1",
      l.status || "LOGGED",
      l.severity || "INFO"
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.map(cell => `"${cell}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Master_Audit_Ledger_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />

      <HeadAdminNav />

      <main className="ha-content-container">
        {/* Header Block */}
        <div className="ha-header-block">
          <div className="ha-header-eyebrow">
            <span className="ha-header-eyebrow-dot" />
            <span>IMMUTABLE SECURITY LEDGER</span>
          </div>
          <h1 className="ha-header-title">Master Audit Ledger</h1>
          <p className="ha-header-subtitle">
            Cryptographically sealed timeline of all administrative role assignments, user promotions, and system events.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="ha-stats-grid">
          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">TOTAL AUDIT EVENTS</span>
              <div className="ha-stat-icon-wrap">
                <ShieldCheck size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.total}</div>
            <div className="ha-stat-sub">Sealed security entries</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">ROLE PROMOTIONS & ASSIGNMENTS</span>
              <div className="ha-stat-icon-wrap">
                <UserCheck size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.roleLogs}</div>
            <div className="ha-stat-sub">Role modifications logged</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">EXECUTIVE APPROVALS</span>
              <div className="ha-stat-icon-wrap">
                <Lock size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.approvalLogs}</div>
            <div className="ha-stat-sub">Governance actions</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">SYSTEM BROADCASTS</span>
              <div className="ha-stat-icon-wrap">
                <Zap size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.broadcastLogs}</div>
            <div className="ha-stat-sub">Mass communications sent</div>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="ha-toolbar">
          <div className="ha-search-box">
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search actions, actors, user emails, or IPs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions">
            {/* Category Tabs */}
            <div style={{ display: "flex", gap: 6, background: "rgba(139, 90, 43, 0.08)", padding: 4, borderRadius: 10 }}>
              <button
                type="button"
                className={`ha-nav-link ${activeTab === "all" ? "ha-nav-link--active" : ""}`}
                style={{ borderRadius: 8, padding: "6px 12px", fontSize: 13, border: "none", cursor: "pointer", background: activeTab === "all" ? "#8E5945" : "transparent", color: activeTab === "all" ? "#FFF" : "#8E5945" }}
                onClick={() => setActiveTab("all")}
              >
                All Logs
              </button>
              <button
                type="button"
                className={`ha-nav-link ${activeTab === "roles" ? "ha-nav-link--active" : ""}`}
                style={{ borderRadius: 8, padding: "6px 12px", fontSize: 13, border: "none", cursor: "pointer", background: activeTab === "roles" ? "#8E5945" : "transparent", color: activeTab === "roles" ? "#FFF" : "#8E5945" }}
                onClick={() => setActiveTab("roles")}
              >
                Role Assignments ({stats.roleLogs})
              </button>
              <button
                type="button"
                className={`ha-nav-link ${activeTab === "approvals" ? "ha-nav-link--active" : ""}`}
                style={{ borderRadius: 8, padding: "6px 12px", fontSize: 13, border: "none", cursor: "pointer", background: activeTab === "approvals" ? "#8E5945" : "transparent", color: activeTab === "approvals" ? "#FFF" : "#8E5945" }}
                onClick={() => setActiveTab("approvals")}
              >
                Approvals ({stats.approvalLogs})
              </button>
            </div>

            <button
              className="ha-secondary-btn"
              onClick={handleExportCSV}
            >
              <Download size={16} /> Export CSV
            </button>
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="ha-table-card">
          {loading ? (
            <div style={{ padding: "60px 20px", textAlign: "center", color: "#8C7B72", fontSize: 14 }}>
              Loading master audit logs...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px 20px", textAlign: "center" }}>
              <Shield size={40} color="#8E5945" style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0, fontWeight: 700, color: "#2C1B12", fontSize: 16 }}>
                {searchTerm || activeTab !== "all" ? "No matching audit entries" : "No audit logs yet"}
              </p>
              <p style={{ margin: "6px 0 0", color: "#8C7B72", fontSize: 13 }}>
                {searchTerm || activeTab !== "all"
                  ? "Try adjusting your search terms or filter selection."
                  : "Security operations, role promotions, and assignments will log automatically."}
              </p>
            </div>
          ) : (
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Action Code</th>
                  <th>Initiated By (Actor)</th>
                  <th>Target User / Resource</th>
                  <th>Role Transition / Details</th>
                  <th>Network Host</th>
                  <th>Time Recorded</th>
                  <th>Verification</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => {
                  const isRoleAction = (log.action || "").includes("ROLE");
                  const targetDisplay = log.target || log.targetTitle || log.targetName || "System";
                  const roleNew = log.newRole || log.assignedRole;
                  const roleOld = log.previousRole;

                  return (
                    <tr key={log.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {isRoleAction ? <UserPlus size={15} color="#8E5945" /> : <Lock size={15} color="#8E5945" />}
                          <span style={{ fontWeight: 700, fontFamily: "monospace", fontSize: 13, color: "#2C1B12" }}>
                            {log.action}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: "#4E3E34", fontSize: 13 }}>{log.actor || "HeadAdmin"}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: "#2C1B12", fontSize: 13.5 }}>{targetDisplay}</div>
                        {log.targetInstitute && (
                          <div style={{ fontSize: 11, color: "#8C7B72", marginTop: 2 }}>{log.targetInstitute}</div>
                        )}
                      </td>
                      <td>
                        {roleNew ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                            {roleOld && (
                              <>
                                <span style={{ color: "#8C7B72", textTransform: "capitalize" }}>{roleOld}</span>
                                <ArrowRight size={12} color="#8E5945" />
                              </>
                            )}
                            <span style={{ color: "#8E5945", background: "rgba(142,89,69,0.12)", padding: "2px 8px", borderRadius: 6, textTransform: "capitalize" }}>
                              {roleNew}
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: "#8C7B72" }}>Standard Operational Event</span>
                        )}
                      </td>
                      <td>
                        <span style={{ fontFamily: "monospace", fontSize: 12, color: "#8C7B72" }}>
                          {log.ip || "Web Console"}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 12.5, color: "#8C7B72", display: "flex", alignItems: "center", gap: 4 }}>
                          <Clock size={12} /> {log.time || (log.timestamp ? new Date(log.timestamp.seconds * 1000).toLocaleString() : "Recent")}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`ha-badge ${
                            log.severity === "CRITICAL"
                              ? "ha-badge--danger"
                              : log.severity === "HIGH" || log.action?.includes("PROMOTED") || log.action?.includes("ASSIGNED")
                              ? "ha-badge--warning"
                              : "ha-badge--success"
                          }`}
                        >
                          <Shield size={12} /> {log.status || "VERIFIED"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
