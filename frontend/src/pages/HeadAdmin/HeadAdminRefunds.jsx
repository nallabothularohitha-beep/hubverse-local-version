import React, { useState, useEffect } from "react";
import { DollarSign, Search, CheckCircle, XCircle, Clock, RefreshCw, AlertCircle, Loader2 } from "lucide-react";
import { collection, getDocs, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminRefunds() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchRefunds = async () => {
    setLoading(true);
    try {
      const items = [];
      const refundsSnap = await getDocs(collection(db, "refunds")).catch(() => ({ docs: [] }));
      refundsSnap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          id: docSnap.id,
          txnId: data.txnId || data.transactionId || docSnap.id,
          attendeeName: data.attendeeName || data.userName || data.name || "Attendee",
          attendeeEmail: data.attendeeEmail || data.userEmail || data.email || "—",
          eventName: data.eventName || data.eventTitle || "Event",
          amount: data.amount ? `₹${data.amount}` : "₹0",
          reason: data.reason || "Refund requested by attendee",
          gateway: data.gateway || data.paymentGateway || "Online",
          status: (data.status || "PENDING_APPROVAL").toUpperCase()
        });
      });

      // Also check registrations with refund requested
      const regSnap = await getDocs(collection(db, "registrations")).catch(() => ({ docs: [] }));
      regSnap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.refundStatus || data.refundRequested) {
          items.push({
            id: docSnap.id,
            txnId: data.paymentId || data.transactionId || docSnap.id,
            attendeeName: data.userName || data.name || "Attendee",
            attendeeEmail: data.userEmail || data.email || "—",
            eventName: data.eventTitle || data.eventName || "Event",
            amount: data.amount ? `₹${data.amount}` : "₹0",
            reason: data.refundReason || "Cancellation requested",
            gateway: data.gateway || "Razorpay",
            status: (data.refundStatus || "PENDING_APPROVAL").toUpperCase()
          });
        }
      });

      setRefunds(items);
    } catch (err) {
      console.error("Error fetching refunds:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, []);

  const handleAction = async (id, newStatus) => {
    try {
      await updateDoc(doc(db, "refunds", id), {
        status: newStatus,
        reviewedAt: serverTimestamp()
      }).catch(async () => {
        await updateDoc(doc(db, "registrations", id), {
          refundStatus: newStatus,
          updatedAt: serverTimestamp()
        });
      });

      setRefunds((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
      );
    } catch (err) {
      console.error("Failed to update refund status:", err);
    }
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
          {loading ? (
            <div style={{ padding: "64px 20px", textAlign: "center", color: "#8C7B72" }}>
              <Loader2 size={36} className="animate-spin" style={{ margin: "0 auto 12px auto", color: "#8E5945" }} />
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Loading refunds queue...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "56px 20px", textAlign: "center", color: "#8C7B72" }}>
              <CheckCircle size={44} color="#2D9B4F" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: "0 0 4px 0", color: "#2C1B12", fontSize: 18, fontWeight: 800 }}>No Pending Refunds</h3>
              <p style={{ margin: 0, fontSize: 14 }}>All dispute settlements and cancellation requests have been processed.</p>
            </div>
          ) : (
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
          )}
        </div>
      </main>
    </div>
  );
}
