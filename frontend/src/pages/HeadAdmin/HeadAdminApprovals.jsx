import React, { useState } from "react";
import { CheckCircle2, XCircle, Clock, AlertCircle, FileText, Search, Eye } from "lucide-react";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminApprovals() {
  const [approvals, setApprovals] = useState([
    {
      id: "appr-101",
      type: "Inter-College Hackathon",
      title: "Convergence 2026: National Tech Symposium",
      submittedBy: "Prof. R. Narayana (VNR VJIET)",
      date: "Oct 15-17, 2026",
      expectedAttendees: "1,200",
      budgetRequested: "₹1,50,000",
      status: "Pending Review"
    },
    {
      id: "appr-102",
      type: "Host Certification",
      title: "CBIT E-Cell Organization Account Verification",
      submittedBy: "ecell@cbit.ac.in",
      date: "Permanent License",
      expectedAttendees: "—",
      budgetRequested: "—",
      status: "Pending Review"
    },
    {
      id: "appr-103",
      type: "Academic Shift Exception",
      title: "Curriculum Shift v5 Override: Section D Specialization",
      submittedBy: "Dr. K. Anuradha (CSE HoD)",
      date: "Academic Year 2026-27",
      expectedAttendees: "72 Students",
      budgetRequested: "—",
      status: "Pending Review"
    }
  ]);
  const [searchTerm, setSearchTerm] = useState("");

  const handleAction = (id, action) => {
    setApprovals(prev => prev.filter(item => item.id !== id));
    alert(`Request ${id} marked as ${action.toUpperCase()}`);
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

          <div className="ha-toolbar-actions">
            <span style={{ fontSize: 13.5, fontWeight: 700, color: "#8E5945" }}>
              {approvals.length} Requests Awaiting Clearance
            </span>
          </div>
        </div>

        {/* Approvals Table */}
        <div className="ha-table-card">
          {filtered.length === 0 ? (
            <div style={{ padding: "48px 20px", textAlign: "center", color: "#8C7B72" }}>
              <CheckCircle2 size={42} color="#2D9B4F" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: "0 0 4px 0", color: "#2C1B12" }}>Clearance Queue Empty</h3>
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
                          style={{ padding: "8px 14px", fontSize: 12.5, background: "#2D9B4F" }}
                          onClick={() => handleAction(item.id, "approved")}
                        >
                          <CheckCircle2 size={14} /> Approve
                        </button>
                        <button
                          className="ha-secondary-btn"
                          style={{ padding: "8px 14px", fontSize: 12.5, color: "#DC2626", borderColor: "rgba(220,38,38,0.2)" }}
                          onClick={() => handleAction(item.id, "rejected")}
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
