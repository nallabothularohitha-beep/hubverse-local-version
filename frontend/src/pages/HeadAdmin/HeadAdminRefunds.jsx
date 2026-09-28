import React, { useState, useEffect } from "react";
import { DollarSign, Search, CheckCircle, XCircle, Clock, RefreshCw, AlertCircle, Loader2 } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminRefunds() {
  const [activeTab, setActiveTab] = useState("pending"); // "pending" | "completed"
  const [pendingRequests, setPendingRequests] = useState([]);
  const [completedRefunds, setCompletedRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message }

  const fetchAllData = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      // Pre-fetch registrations & users map to resolve actual attendee names and emails
      const [regSnap, userSnap] = await Promise.all([
        getDocs(collection(db, "registrations")).catch(() => ({ docs: [] })),
        getDocs(collection(db, "users")).catch(() => ({ docs: [] }))
      ]);

      const regMap = {};
      regSnap.docs.forEach((d) => { regMap[d.id] = d.data(); });

      const userMap = {};
      userSnap.docs.forEach((d) => { userMap[d.id] = d.data(); });

      const resolveInfo = (data, docId) => {
        const regId = data.registrationId || data.paymentId || docId;
        const uid = data.userId || data.uid || (regId && regId.includes("_") ? regId.split("_")[0] : null);
        const regData = regMap[regId] || regMap[docId] || {};
        const userData = uid ? (userMap[uid] || {}) : {};

        const name =
          data.attendeeName ||
          data.userName ||
          data.name ||
          regData.userName ||
          regData.name ||
          regData.displayName ||
          userData.name ||
          userData.displayName ||
          userData.fullName ||
          (userData.email ? userData.email.split("@")[0] : null) ||
          (regData.email ? regData.email.split("@")[0] : null) ||
          (data.email ? data.email.split("@")[0] : null) ||
          "Attendee";

        const email =
          data.email ||
          data.userEmail ||
          data.attendeeEmail ||
          regData.email ||
          regData.userEmail ||
          userData.email ||
          "—";

        return { name, email, regId, uid };
      };

      // 1. Fetch Event-Admin Refund Requests (refund_requests)
      const reqSnap = await getDocs(collection(db, "refund_requests")).catch(() => ({ docs: [] }));
      const pendingItems = [];

      reqSnap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const info = resolveInfo(data, docSnap.id);
        const item = {
          id: docSnap.id,
          registrationId: info.regId,
          txnId: data.paymentId || info.regId || "—",
          attendeeName: info.name,
          attendeeEmail: info.email,
          eventName: data.eventTitle || data.eventId || "Event",
          amount: data.amount ? `₹${data.amount}` : "₹0",
          rawAmount: data.amount || 0,
          reason: data.reason || "Event Admin initiated refund request",
          requestedByAdminEmail: data.requestedByAdminEmail || data.requestedByAdminId || "Event Admin",
          status: (data.status || "pending").toLowerCase(),
          createdAt: data.createdAt ? new Date(data.createdAt.seconds * 1000).toLocaleDateString() : "—",
          source: "event_admin_request"
        };
        if (item.status === "pending") {
          pendingItems.push(item);
        }
      });

      setPendingRequests(pendingItems);

      // 2. Fetch Completed Refunds (refunds collection)
      const completedItems = [];
      const refundsSnap = await getDocs(collection(db, "refunds")).catch(() => ({ docs: [] }));
      refundsSnap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const rawStatus = (data.status || "").toLowerCase();
        // Ignore unhandled legacy 'requested' records so phantom direct writes aren't displayed as completed refunds
        if (rawStatus === "requested" || rawStatus === "pending") return;

        const info = resolveInfo(data, docSnap.id);
        completedItems.push({
          id: docSnap.id,
          txnId: info.regId,
          attendeeName: info.name,
          attendeeEmail: info.email,
          eventName: data.eventTitle || data.eventName || "Event",
          amount: data.amount ? `₹${data.amount}` : "₹0",
          reason: data.reason || "Refund completed",
          gateway: data.source === "event_admin_request" ? "Event Admin Request" : "Razorpay / Manual",
          status: (data.status || "COMPLETED").toUpperCase(),
          createdAt: data.createdAt ? new Date(data.createdAt.seconds * 1000).toLocaleDateString() : "—"
        });
      });

      setCompletedRefunds(completedItems);
    } catch (err) {
      console.error("Error fetching refunds:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleApprove = async (requestId) => {
    setActionLoading(requestId);
    setFeedback(null);
    try {
      const approveFn = httpsCallable(functions, "approveRefundRequest");
      const res = await approveFn({ requestId });
      if (res.data?.success) {
        setFeedback({ type: "success", message: "Refund approved & executed successfully via Razorpay!" });
        await fetchAllData();
      } else {
        throw new Error(res.data?.message || "Approval failed.");
      }
    } catch (err) {
      console.error("Approve error:", err);
      setFeedback({ type: "error", message: "Failed to approve refund: " + (err.message || "Server error") });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (requestId) => {
    const reason = window.prompt("Enter reason for rejection (optional):", "Criteria not met");
    if (reason === null) return; // User cancelled prompt

    setActionLoading(requestId);
    setFeedback(null);
    try {
      const rejectFn = httpsCallable(functions, "rejectRefundRequest");
      const res = await rejectFn({ requestId, reason });
      if (res.data?.success) {
        setFeedback({ type: "success", message: "Refund request rejected." });
        await fetchAllData();
      } else {
        throw new Error(res.data?.message || "Rejection failed.");
      }
    } catch (err) {
      console.error("Reject error:", err);
      setFeedback({ type: "error", message: "Failed to reject request: " + (err.message || "Server error") });
    } finally {
      setActionLoading(null);
    }
  };

  const listToFilter = activeTab === "pending" ? pendingRequests : completedRefunds;

  const filtered = listToFilter.filter(
    (r) =>
      (r.attendeeName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.attendeeEmail || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.txnId || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.eventName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.reason || "").toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1 className="ha-header-title">Platform Refunds & Approvals</h1>
          <p className="ha-header-subtitle">
            Review Event-Admin-initiated refund requests, authorize Razorpay payout rollbacks, and inspect settled transaction records.
          </p>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            style={{
              padding: "14px 18px",
              borderRadius: 8,
              marginBottom: 20,
              fontSize: 14,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: feedback.type === "success" ? "#EDFCF2" : "#FEE2E2",
              color: feedback.type === "success" ? "#166534" : "#991B1B",
              border: `1px solid ${feedback.type === "success" ? "#BBF7D0" : "#FCA5A5"}`
            }}
          >
            {feedback.type === "success" ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <button
            onClick={() => setActiveTab("pending")}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: "none",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              background: activeTab === "pending" ? "#2C1B12" : "#F3EFEA",
              color: activeTab === "pending" ? "#FFFFFF" : "#6B5B52",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "all 0.2s ease"
            }}
          >
            <Clock size={16} /> Pending Approvals ({pendingRequests.length})
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: "none",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              background: activeTab === "completed" ? "#2C1B12" : "#F3EFEA",
              color: activeTab === "completed" ? "#FFFFFF" : "#6B5B52",
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "all 0.2s ease"
            }}
          >
            <CheckCircle size={16} /> Settled Refunds ({completedRefunds.length})
          </button>
        </div>

        {/* Toolbar */}
        <div className="ha-toolbar">
          <div className="ha-search-box">
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search by student email, transaction ID, or event title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions">
            <button className="ha-secondary-btn" onClick={fetchAllData}>
              <RefreshCw size={16} /> Refresh Queue
            </button>
          </div>
        </div>

        {/* Table Card */}
        <div className="ha-table-card">
          {loading ? (
            <div style={{ padding: "64px 20px", textAlign: "center", color: "#8C7B72" }}>
              <Loader2 size={36} className="animate-spin" style={{ margin: "0 auto 12px auto", color: "#8E5945" }} />
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Loading refund request queue...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "56px 20px", textAlign: "center", color: "#8C7B72" }}>
              <CheckCircle size={44} color="#2D9B4F" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: "0 0 4px 0", color: "#2C1B12", fontSize: 18, fontWeight: 800 }}>
                {activeTab === "pending" ? "No Pending Refund Requests" : "No Settled Refunds Found"}
              </h3>
              <p style={{ margin: 0, fontSize: 14 }}>
                {activeTab === "pending"
                  ? "All Event Admin refund requests have been reviewed."
                  : "No completed refund records found in audit logs."}
              </p>
            </div>
          ) : activeTab === "pending" ? (
            /* PENDING APPROVALS TABLE */
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Attendee & Payment ID</th>
                  <th>Event</th>
                  <th>Amount</th>
                  <th>Requested By</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ref) => (
                  <tr key={ref.id}>
                    <td>
                      <div>
                        <div style={{ fontWeight: 700, color: "#2C1B12" }}>{ref.attendeeEmail}</div>
                        <div style={{ fontSize: 12, color: "#8C7B72", fontFamily: "monospace" }}>
                          Payment ID: {ref.txnId}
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
                      <span style={{ fontSize: 13, color: "#4E3E34", fontWeight: 600 }}>{ref.requestedByAdminEmail}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: 13, color: "#8C7B72" }}>{ref.reason}</span>
                    </td>
                    <td>
                      <span className="ha-badge ha-badge--warning">
                        <Clock size={12} /> Pending Approval
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          className="ha-primary-btn"
                          disabled={actionLoading === ref.id}
                          style={{ padding: "6px 14px", fontSize: 12, background: "#2D9B4F" }}
                          onClick={() => handleApprove(ref.id)}
                        >
                          {actionLoading === ref.id ? <Loader2 size={12} className="animate-spin" /> : "Approve & Refund"}
                        </button>
                        <button
                          className="ha-secondary-btn"
                          disabled={actionLoading === ref.id}
                          style={{ padding: "6px 14px", fontSize: 12, color: "#DC2626" }}
                          onClick={() => handleReject(ref.id)}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            /* COMPLETED REFUNDS TABLE */
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Attendee & Transaction</th>
                  <th>Event</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Source</th>
                  <th>Status</th>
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
                      <span className="ha-badge ha-badge--success">
                        <CheckCircle size={12} /> SETTLED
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
