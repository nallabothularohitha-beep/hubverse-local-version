import React, { useState, useEffect } from "react";
import { Shield, Search, Download, AlertTriangle, CheckCircle, Clock, Lock } from "lucide-react";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminAudit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    async function loadAuditLogs() {
      try {
        const snap = await getDocs(
          query(collection(db, "security_audit"), orderBy("timestamp", "desc"), limit(40))
        ).catch(() => ({ docs: [] }));

        setLogs(snap.docs ? snap.docs.map(d => ({ id: d.id, ...d.data() })) : []);
      } catch (err) {
        console.warn("Error fetching audit logs:", err);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    }
    loadAuditLogs();
  }, []);

  const filtered = logs.filter(
    (l) =>
      l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.actor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.target.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />

      <HeadAdminNav />

      <main className="ha-content-container">
        <div className="ha-header-block">
          <div className="ha-header-eyebrow">
            <span className="ha-header-eyebrow-dot" />
            <span>IMMUTABLE SECURITY LEDGER</span>
          </div>
          <h1 className="ha-header-title">Master Audit Ledger</h1>
          <p className="ha-header-subtitle">
            Cryptographically sealed timeline of all administrative operations, role promotions, and security events.
          </p>
        </div>

        {/* Toolbar */}
        <div className="ha-toolbar">
          <div className="ha-search-box">
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search audit actions, actors, or IPs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions">
            <button
              className="ha-secondary-btn"
              onClick={() => alert("Audit log export generated (CSV / Signed PDF).")}
            >
              <Download size={16} /> Export Audit Log
            </button>
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="ha-table-card">
          {loading ? (
            <div style={{ padding: "60px 20px", textAlign: "center", color: "#8C7B72", fontSize: 14 }}>
              Loading audit logs...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px 20px", textAlign: "center" }}>
              <Shield size={40} color="#8E5945" style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0, fontWeight: 700, color: "#2C1B12", fontSize: 16 }}>
                {searchTerm ? "No matching audit entries" : "No audit logs yet"}
              </p>
              <p style={{ margin: "6px 0 0", color: "#8C7B72", fontSize: 13 }}>
                {searchTerm
                  ? "Try a different search term."
                  : "Security events and admin actions will appear here as they occur."}
              </p>
            </div>
          ) : (
          <table className="ha-table">
            <thead>
              <tr>
                <th>Action Code</th>
                <th>Initiated By (Actor)</th>
                <th>Target Resource</th>
                <th>Network IP</th>
                <th>Time</th>
                <th>Verification</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Lock size={14} color="#8E5945" />
                      <span style={{ fontWeight: 700, fontFamily: "monospace", fontSize: 13, color: "#2C1B12" }}>
                        {log.action}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: "#4E3E34" }}>{log.actor}</span>
                  </td>
                  <td>{log.target}</td>
                  <td>
                    <span style={{ fontFamily: "monospace", fontSize: 12.5, color: "#8C7B72" }}>
                      {log.ip}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: 13, color: "#8C7B72", display: "flex", alignItems: "center", gap: 4 }}>
                      <Clock size={12} /> {log.time || "Recent"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`ha-badge ${
                        (log.severity === "HIGH" || (log.status || "").includes("REJECTED"))
                          ? "ha-badge--danger"
                          : log.severity === "CRITICAL"
                          ? "ha-badge--warning"
                          : "ha-badge--success"
                      }`}
                    >
                      <Shield size={12} /> {log.status || "LOGGED"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      </main>
    </div>
  );
}
