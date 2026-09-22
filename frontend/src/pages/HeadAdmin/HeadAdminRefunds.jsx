import React, { useState, useEffect } from "react";
import { DollarSign, Search, CheckCircle, XCircle, Clock, RefreshCw, AlertCircle } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminRefunds() {
  const [refunds, setRefunds] = useState([
    {
      id: "ref-501",
      txnId: "pay_Nqk19200aZ",
      attendeeName: "Rahul Varma",
      attendeeEmail: "rahul.v@gmail.com",
      eventName: "VNR Tech Fest 2026",
      amount: "₹450.00",
      reason: "Medical Emergency / Ticket Transfer Denied",
      gateway: "Razorpay",
      status: "PENDING_APPROVAL"
    },
    {
      id: "ref-502",
      txnId: "pay_Ksl29481bX",
      attendeeName: "Pooja Hegde",
      attendeeEmail: "pooja.h@cbit.org.in",
      eventName: "CyberSecurity Workshop",
      amount: "₹299.00",
      reason: "Event Rescheduled Overlap",
      gateway: "Razorpay",
      status: "PENDING_APPROVAL"
    },
    {
      id: "ref-503",
      txnId: "pay_Zmx10482cV",
      attendeeName: "Sai Kiran",
      attendeeEmail: "saikiran@jntuh.ac.in",
      eventName: "AI Robotics BootCamp",
      amount: "₹800.00",
      reason: "Duplicate Payment Transaction",
      gateway: "Cashfree",
      status: "APPROVED_SETTLED"
    }
  ]);
  const [searchTerm, setSearchTerm] = useState("");

  const handleAction = (id, newStatus) => {
    setRefunds((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
    );
    alert(`Refund ${id} is now ${newStatus}`);
  };

  const filtered = refunds.filter(
    (r) =>
      r.attendeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.txnId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.eventName.toLowerCase().includes(searchTerm.toLowerCase())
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
            <span>FINANCIAL DISPUTE & ESCROW DESK</span>
          </div>
          <h1 className="ha-header-title">Platform Refunds & Settlements</h1>
          <p className="ha-header-subtitle">
            Authorize ticket cancellation reversals, inspect payment gateway logs, and execute automated payout rollbacks.
          </p>
        </div>

        {/* Toolbar */}
        <div className="ha-toolbar">
          <div className="ha-search-box">
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search by student name, transaction ID, or event..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions">
            <button className="ha-secondary-btn" onClick={() => alert("Syncing with Payment Gateways...")}>
              <RefreshCw size={16} /> Sync Gateway Status
            </button>
          </div>
        </div>

        {/* Refunds Table */}
        <div className="ha-table-card">
          <table className="ha-table">
            <thead>
              <tr>
                <th>Attendee & Transaction</th>
                <th>Event</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Gateway</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ref) => (
                <tr key={ref.id}>
                  <td>
                    <div>
                      <div style={{ fontWeight: 700, color: "#2C1B12" }}>{ref.attendeeName}</div>
                      <div style={{ fontSize: 12, color: "#8C7B72", fontFamily: "monospace" }}>
                        {ref.txnId} • {ref.attendeeEmail}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: "#4E3E34" }}>{ref.eventName}</span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 800, color: "#2C1B12", fontSize: 15 }}>
                      {ref.amount}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: 13, color: "#8C7B72" }}>{ref.reason}</span>
                  </td>
                  <td>
                    <span className="ha-badge ha-badge--neutral">{ref.gateway}</span>
                  </td>
                  <td>
                    <span
                      className={`ha-badge ${
                        ref.status === "APPROVED_SETTLED"
                          ? "ha-badge--success"
                          : ref.status === "REJECTED"
                          ? "ha-badge--danger"
                          : "ha-badge--warning"
                      }`}
                    >
                      {ref.status === "APPROVED_SETTLED" ? (
                        <CheckCircle size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {ref.status}
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {ref.status === "PENDING_APPROVAL" ? (
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          className="ha-primary-btn"
                          style={{ padding: "6px 12px", fontSize: 12, background: "#2D9B4F" }}
                          onClick={() => handleAction(ref.id, "APPROVED_SETTLED")}
                        >
                          Approve
                        </button>
                        <button
                          className="ha-secondary-btn"
                          style={{ padding: "6px 12px", fontSize: 12, color: "#DC2626" }}
                          onClick={() => handleAction(ref.id, "REJECTED")}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 13, color: "#8C7B72", fontWeight: 600 }}>Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
