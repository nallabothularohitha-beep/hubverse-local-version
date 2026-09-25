import React, { useState, useEffect } from "react";
import { CheckCircle2, XCircle, Clock, AlertCircle, FileText, Search, RefreshCw, Loader2 } from "lucide-react";
import { collection, getDocs, doc, updateDoc, query, where, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminApprovals() {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [message, setMessage] = useState(null);

  const fetchApprovals = async () => {
    setLoading(true);
    try {
      const items = [];

      // 1. Fetch pending events
      const eventsSnap = await getDocs(collection(db, "events")).catch(() => ({ docs: [] }));
      eventsSnap.docs.forEach(docSnap => {
        const data = docSnap.data();
        const status = (data.status || "").toLowerCase();
        const approvalStatus = (data.approvalStatus || "").toLowerCase();

        if (status === "pending" || status === "pending_approval" || approvalStatus === "pending") {
          let dateStr = "Upcoming";
          if (data.startDate) {
            dateStr = new Date(data.startDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
          } else if (data.date) {
            dateStr = data.date;
          }

          items.push({
            id: docSnap.id,
            collectionName: "events",
            type: data.category || data.type || "Event Approval",
            title: data.title || data.name || "Untitled Event",
            submittedBy: data.organizer || data.hostEmail || data.creatorEmail || data.submittedBy || "Event Organizer",
            date: dateStr,
            expectedAttendees: data.capacity || data.maxAttendees || data.expectedAttendees || "Open",
            status: "Pending Review"
          });
        }
      });

      // 2. Fetch any explicit approval queue items from 'approvals' collection if present
      const queueSnap = await getDocs(collection(db, "approvals")).catch(() => ({ docs: [] }));
      queueSnap.docs.forEach(docSnap => {
        const data = docSnap.data();
        if (!data.status || data.status.toLowerCase() === "pending") {
          items.push({
            id: docSnap.id,
            collectionName: "approvals",
            type: data.type || data.category || "Platform Request",
            title: data.title || "Clearance Request",
            submittedBy: data.submittedBy || data.email || "Platform User",
            date: data.date || "Recent",
            expectedAttendees: data.expectedAttendees || data.scope || "—",
            status: "Pending Review"
          });
        }
      });

      setApprovals(items);
    } catch (err) {
      console.error("Error fetching approvals:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
  }, []);

  const handleAction = async (item, action) => {
    setActionLoading(item.id);
    try {
      const targetCol = item.collectionName || "events";
      const newStatus = action === "approved" ? "approved" : "rejected";

      await updateDoc(doc(db, targetCol, item.id), {
        status: newStatus,
        approvalStatus: newStatus,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Log to security audit
      await addDoc(collection(db, "security_audit"), {
        action: `EXECUTIVE_${action.toUpperCase()}`,
        targetId: item.id,
        targetTitle: item.title,
        collection: targetCol,
        timestamp: serverTimestamp()
      }).catch(() => {});

      setApprovals(prev => prev.filter(i => i.id !== item.id));
      setMessage({ type: "success", text: `"${item.title}" successfully ${action}.` });
      setTimeout(() => setMessage(null), 4000);
    } catch (err) {
      console.error(`Error updating approval:`, err);
      setMessage({ type: "error", text: `Failed to ${action} request: ${err.message}` });
      setTimeout(() => setMessage(null), 4000);
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = approvals.filter(a =>
    a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.submittedBy.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.type.toLowerCase().includes(searchTerm.toLowerCase())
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
            <span>EXECUTIVE CLEARANCE QUEUE</span>
          </div>
          <h1 className="ha-header-title">Approvals & Moderation</h1>
          <p className="ha-header-subtitle">
            Review and grant platform clearance for high-capacity events, host credentials, and institutional overrides.
          </p>
        </div>

        {message && (
          <div
            style={{
              padding: "12px 18px",
              marginBottom: "20px",
              borderRadius: "12px",
              fontSize: "14px",
              fontWeight: 600,
              background: message.type === "success" ? "rgba(45, 155, 79, 0.12)" : "rgba(220, 38, 38, 0.12)",
              color: message.type === "success" ? "#2D9B4F" : "#DC2626",
              border: `1px solid ${message.type === "success" ? "rgba(45, 155, 79, 0.25)" : "rgba(220, 38, 38, 0.25)"}`
            }}
          >
            {message.text}
          </div>
        )}

        {/* Toolbar */}
        <div className="ha-toolbar">
          <div className="ha-search-box">
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search pending requests..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions" style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <button 
              className="ha-secondary-btn" 
              onClick={fetchApprovals} 
              disabled={loading}
              style={{ padding: "8px 14px", fontSize: 13 }}
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: "#8E5945" }}>
              {approvals.length} Requests Awaiting Clearance
            </span>
          </div>
        </div>

        {/* Approvals Table */}
        <div className="ha-table-card">
          {loading ? (
            <div style={{ padding: "64px 20px", textAlign: "center", color: "#8C7B72" }}>
              <Loader2 size={36} className="animate-spin" style={{ margin: "0 auto 12px auto", color: "#8E5945" }} />
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Loading clearance queue...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "56px 20px", textAlign: "center", color: "#8C7B72" }}>
              <CheckCircle2 size={44} color="#2D9B4F" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: "0 0 4px 0", color: "#2C1B12", fontSize: 18, fontWeight: 800 }}>Clearance Queue Empty</h3>
              <p style={{ margin: 0, fontSize: 14 }}>All pending submissions have been reviewed and approved.</p>
            </div>
          ) : (
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Request Details</th>
                  <th>Category</th>
                  <th>Submitted By</th>
                  <th>Attendees / Scope</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Decisions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div>
                        <div style={{ fontWeight: 700, color: "#2C1B12" }}>{item.title}</div>
                        <div style={{ fontSize: 12, color: "#8C7B72" }}>ID: {item.id} • {item.date}</div>
                      </div>
                    </td>
                    <td>
                      <span className="ha-badge ha-badge--neutral">
                        <FileText size={12} /> {item.type}
                      </span>
                    </td>
                    <td>{item.submittedBy}</td>
                    <td>{item.expectedAttendees}</td>
                    <td>
                      <span className="ha-badge ha-badge--warning">
                        <Clock size={12} /> {item.status}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          className="ha-primary-btn"
                          disabled={actionLoading === item.id}
                          style={{ padding: "8px 14px", fontSize: 12.5, background: "#2D9B4F" }}
                          onClick={() => handleAction(item, "approved")}
                        >
                          <CheckCircle2 size={14} /> Approve
                        </button>
                        <button
                          className="ha-secondary-btn"
                          disabled={actionLoading === item.id}
                          style={{ padding: "8px 14px", fontSize: 12.5, color: "#DC2626", borderColor: "rgba(220,38,38,0.2)" }}
                          onClick={() => handleAction(item, "rejected")}
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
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
