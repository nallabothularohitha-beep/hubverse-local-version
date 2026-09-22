import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { db, auth } from "../../config/firebase";
import { signOut } from "firebase/auth";
import { useAuth } from "../../context/AuthContext";
import {
  collection, query, getDocs, doc, updateDoc,
  orderBy, limit, serverTimestamp, addDoc,
} from "firebase/firestore";
import { getRoleHomeRoute, getRoleEventsRoute, getRoleHubRoute, getRoleProfileRoute } from "../../utils/navigation";
import "./TransactionCenter.css";
import HubverseLogo from "../../assets/Fotter_logo.png";

// Logo now uses the real asset (see import above) instead of the old
// figma.com/api/mcp/asset/... URL, which only resolved during a local
// Figma Dev-Mode MCP session and 404'd everywhere else.

// ── Nav icons — inline SVGs (stable, no expiring Figma links) ──
// Kept in sync with HostManage.jsx / AdminConsole.jsx / Hub.jsx so every page's navbar matches exactly.
const NavIcon = ({ size = 22, className, style, children }) => (
  <svg
    className={className}
    style={style}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);
const NavSearchIcon = (p) => <NavIcon {...p}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></NavIcon>;
const NavBellIcon = (p) => <NavIcon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></NavIcon>;
const NavProfileIcon = (p) => <NavIcon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-7 8-7s8 3 8 7" /></NavIcon>;

// ── Firestore collections ─────────────────────────────────────────────────────
const REGISTRATIONS_COL = "registrations";
const REFUNDS_COL = "refunds";

// ── Formatters ────────────────────────────────────────────────────────────────
const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const fmtShort = (n) => {
  const v = Number(n || 0);
  if (v >= 10_00_000) return `₹${(v / 10_00_000).toFixed(1)}L`;
  if (v >= 1_000) return `₹${(v / 1_000).toFixed(1)}K`;
  return `₹${v.toFixed(2)}`;
};

const fmtDate = (ts) => {
  if (!ts) return "—";
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const fmtTime = (ts) => {
  if (!ts) return "";
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
};
const fmtDateTime = (ts) => {
  if (!ts) return "—";
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// ── Status helpers ────────────────────────────────────────────────────────────
const STATUS_META = {
  Success: { label: "Completed", color: "#1C6F00", bg: "rgba(28,111,0,0.09)", dot: "#1C6F00" },
  Pending: { label: "Pending", color: "#C97A00", bg: "rgba(201,122,0,0.09)", dot: "#C97A00" },
  Failed: { label: "Failed", color: "#C93030", bg: "rgba(201,48,48,0.09)", dot: "#C93030" },
  Refunded: { label: "Refunded", color: "#6B7280", bg: "rgba(107,114,128,0.09)", dot: "#6B7280" },
  Free: { label: "Free", color: "#8B5A2B", bg: "rgba(139,90,43,0.09)", dot: "#8B5A2B" },
  Expense: { label: "Expense", color: "#C93030", bg: "rgba(201,48,48,0.09)", dot: "#C93030" },
};

const PAYMENT_LABELS = {
  upi: "UPI", UPI: "UPI",
  card: "Card", Card: "Card",
  netbanking: "Net Banking", "Net Banking": "Net Banking", NetBanking: "Net Banking",
  online: "Online", Online: "Online",
  free: "Free", Free: "Free",
};
const getMethodLabel = (r) => {
  if (r.fromLedger || r.txType === "expense") return r.category ? `Ledger (${r.category})` : "Budget Ledger";
  const m = r.paymentMethod || (Number(r.finalPrice || 0) === 0 ? "Free" : "Online");
  return PAYMENT_LABELS[m] || m;
};
const getStatus = (r) => {
  if (r.fromLedger || r.txType === "expense") return "Expense";
  if (!r.finalPrice || Number(r.finalPrice) === 0) return "Free";
  return r.paymentStatus || "Pending";
};

// ── Sub-components ────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.Pending;
  return (
    <span className="tc-status-badge" style={{ color: m.color, background: m.bg }}>
      <span className="tc-status-dot" style={{ background: m.dot }} />
      {m.label}
    </span>
  );
};

const MethodBadge = ({ label }) => (
  <span className="tc-method-badge">{label}</span>
);

// ═════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
export default function TransactionCenter({ embedded = false }) {
  const navigate = useNavigate();
  const currentUser = auth.currentUser;
  const { userData } = useAuth();

  const role = (userData?.role || localStorage.getItem("userRole") || "").toLowerCase();
  const homeRoute = getRoleHomeRoute(role);
  const hostRoute = getRoleEventsRoute(role);
  const hubRoute = getRoleHubRoute(role);

  // ── Nav state ──────────────────────────────────────────────────────────────
  const [openMenu, setOpenMenu] = useState(null);
  const [navSearch, setNavSearch] = useState("");
  const navRef = useRef(null);
  const filterRef = useRef(null);

  // ── Data ───────────────────────────────────────────────────────────────────
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const [kpi, setKpi] = useState({
    totalRevenue: 0, totalExpenses: 0, netProfit: 0,
    completedTx: 0, pendingTx: 0, failedTx: 0,
    totalRefunds: 0, freeTx: 0, avgOrderValue: 0,
  });

  // ── Filters ────────────────────────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("date_desc");
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  // ── Detail / Refund modal ──────────────────────────────────────────────────
  const [selectedTx, setSelectedTx] = useState(null);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [processingRefund, setProcessingRefund] = useState(false);

  // ── Export ─────────────────────────────────────────────────────────────────
  const [exporting, setExporting] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState(null);
  const [eventsMapState, setEventsMapState] = useState({});

  // ── Outside click handlers & Body Scroll Lock ──────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpenMenu(null);
      if (filterRef.current && !filterRef.current.contains(e.target)) setShowFilterMenu(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (selectedTx || showRefundModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [selectedTx, showRefundModal]);

  // ── Auto-clear toasts ──────────────────────────────────────────────────────
  useEffect(() => {
    if (success) { const t = setTimeout(() => setSuccess(""), 4000); return () => clearTimeout(t); }
  }, [success]);
  useEffect(() => {
    if (error) { const t = setTimeout(() => setError(""), 4000); return () => clearTimeout(t); }
  }, [error]);

  // ── Logout ─────────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    try { await signOut(auth); } catch (_) { }
    navigate("/login");
  };

  // ── FETCH TRANSACTIONS FROM FIRESTORE ──────────────────────────────────────
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // 1. Fetch events & fests to build an accurate eventId -> eventName lookup map
      const eventsMap = {};
      try {
        const eventsSnap = await getDocs(query(collection(db, "events"), limit(300)));
        eventsSnap.forEach(d => {
          const data = d.data();
          eventsMap[d.id] = { title: data.title || data.eventName || data.name || `Event (${d.id.slice(0, 6)})`, college: data.college || "", hostUid: data.hostUid || "" };
        });
        const festsSnap = await getDocs(query(collection(db, "fests"), limit(300)));
        festsSnap.forEach(d => {
          const data = d.data();
          eventsMap[d.id] = { title: data.title || data.eventName || data.name || `Fest (${d.id.slice(0, 6)})`, college: data.college || "", hostUid: data.hostUid || "" };
        });
      } catch (e) {
        console.warn("Could not load events/fests map:", e);
      }

      // 2. Fetch registrations (ticket sales / revenue)
      let regDocs = [];
      try {
        let snap;
        try {
          snap = await getDocs(query(collection(db, REGISTRATIONS_COL), orderBy("createdAt", "desc"), limit(500)));
        } catch {
          snap = await getDocs(query(collection(db, REGISTRATIONS_COL), limit(500)));
        }
        regDocs = snap.docs.map((d) => {
          const data = d.data();
          const evTitle = data.eventTitle || data.eventName || eventsMap[data.eventId]?.title || (data.eventId ? `Event (${data.eventId.slice(0, 6)})` : "Event Registration");
          return {
            id: d.id,
            ...data,
            eventTitle: evTitle,
            txType: "revenue",
            fromLedger: false,
          };
        });
      } catch (err) {
        console.error("Registrations fetch error:", err);
      }

      // 3. Fetch event_ledger (budget expenses / captured transactions)
      let ledgerDocs = [];
      try {
        const snap = await getDocs(query(collection(db, "event_ledger"), limit(500)));
        ledgerDocs = snap.docs.map((d) => {
          const data = d.data();
          const evTitle = data.eventTitle || data.eventName || eventsMap[data.eventId]?.title || (data.eventId ? `Event (${data.eventId.slice(0, 6)})` : "Event Budget Item");
          const amt = Number(data.amount || 0);
          return {
            id: d.id,
            ...data,
            eventTitle: evTitle,
            name: data.purpose || data.category || "Expense Item",
            email: data.category ? `Category: ${data.category}` : (data.memo || "Budget Expenditure"),
            finalPrice: amt,
            amount: amt,
            txnId: d.id,
            txType: "expense",
            fromLedger: true,
          };
        });
      } catch (err) {
        console.warn("Event ledger fetch error:", err);
      }

      const userCollege = userData?.institute || userData?.college || userData?.institute_name || userData?.university || "";
      if (userData?.role === 'superadmin' && userCollege) {
        regDocs = regDocs.filter(d => eventsMap[d.eventId]?.college === userCollege);
        ledgerDocs = ledgerDocs.filter(d => eventsMap[d.eventId]?.college === userCollege);
      } else if (userData?.role === 'admin' || userData?.role === 'host') {
        regDocs = regDocs.filter(d => eventsMap[d.eventId]?.hostUid === currentUser?.uid);
        ledgerDocs = ledgerDocs.filter(d => eventsMap[d.eventId]?.hostUid === currentUser?.uid);
      }

      const raw = [...regDocs, ...ledgerDocs];

      // In-memory sort by createdAt desc
      raw.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      setTransactions(raw);
      setEventsMapState(eventsMap);
      computeKpi(raw);
    } catch (err) {
      console.error("Transaction fetch error:", err);
      setError("Failed to load transactions. Check Firestore permissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  // ── COMPUTE KPIs ───────────────────────────────────────────────────────────
  const computeKpi = (raw) => {
    let totalRevenue = 0, totalExpenses = 0, totalRefunds = 0;
    let completedTx = 0, pendingTx = 0, failedTx = 0, freeTx = 0;

    raw.forEach((r) => {
      const status = getStatus(r);
      const amount = Number(r.finalPrice || r.amount || 0);

      if (r.fromLedger || r.txType === "expense" || status === "Expense") {
        totalExpenses += amount;
      } else {
        if (status === "Success") { totalRevenue += amount; completedTx++; }
        if (status === "Pending") { pendingTx++; }
        if (status === "Failed") { failedTx++; }
        if (status === "Refunded") { totalRefunds += amount; }
        if (status === "Free") { freeTx++; }
        totalExpenses += Number(r.expenseAmount || 0);
      }
    });

    const successAmount = raw
      .filter((r) => !r.fromLedger && getStatus(r) === "Success")
      .reduce((s, r) => s + Number(r.finalPrice || 0), 0);

    setKpi({
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses - totalRefunds,
      completedTx,
      pendingTx,
      failedTx,
      totalRefunds,
      freeTx,
      avgOrderValue: completedTx > 0 ? Math.round(successAmount / completedTx) : 0,
    });
  };

  // ── FILTERED & SORTED LIST ─────────────────────────────────────────────────
  const filteredTx = (() => {
    let arr = [...transactions];

    if (statusFilter !== "ALL") {
      arr = arr.filter((r) => getStatus(r) === statusFilter);
    }

    if (dateFilter !== "ALL") {
      const now = Date.now();
      const days = { "7D": 7, "30D": 30, "90D": 90 }[dateFilter];
      if (days) {
        arr = arr.filter((r) => {
          const t = r.createdAt?.seconds ? r.createdAt.seconds * 1000 : 0;
          return now - t <= days * 86_400_000;
        });
      }
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      arr = arr.filter((r) =>
        r.email?.toLowerCase().includes(q) ||
        r.name?.toLowerCase().includes(q) ||
        r.eventTitle?.toLowerCase().includes(q) ||
        r.id?.toLowerCase().includes(q) ||
        r.txnId?.toLowerCase().includes(q) ||
        r.orderId?.toLowerCase().includes(q) ||
        r.purpose?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.memo?.toLowerCase().includes(q)
      );
    }

    arr.sort((a, b) => {
      if (sortBy === "date_desc") return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      if (sortBy === "date_asc") return (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
      if (sortBy === "amount_desc") return Number(b.finalPrice || 0) - Number(a.finalPrice || 0);
      if (sortBy === "amount_asc") return Number(a.finalPrice || 0) - Number(b.finalPrice || 0);
      return 0;
    });

    return arr;
  })();

  // ── GROUPED LIST ─────────────────────────────────────────────────
  const groupedTx = (() => {
    const groups = {};
    const unassigned = [];

    filteredTx.forEach(r => {
      const eid = r.eventId;
      if (!eid) {
        unassigned.push(r);
      } else {
        if (!groups[eid]) groups[eid] = [];
        groups[eid].push(r);
      }
    });

    const groupArr = Object.keys(groups).map(eid => {
      const txList = groups[eid];
      txList.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      return {
        eventId: eid,
        eventTitle: eventsMapState[eid]?.title || `Event (${eid.slice(0, 6)})`,
        transactions: txList,
        latestDate: txList[0]?.createdAt?.seconds || 0,
      };
    });

    groupArr.sort((a, b) => b.latestDate - a.latestDate);

    if (unassigned.length > 0) {
      unassigned.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      groupArr.push({
        eventId: 'unassigned',
        eventTitle: 'Global / Unassigned Events',
        transactions: unassigned,
        latestDate: unassigned[0]?.createdAt?.seconds || 0
      });
    }

    return groupArr;
  })();

  // ── INITIATE REFUND ────────────────────────────────────────────────────────
  const handleRefund = async () => {
    if (!selectedTx || !refundReason.trim()) {
      setError("Please provide a refund reason.");
      return;
    }
    setProcessingRefund(true);
    try {
      // Log to dedicated refunds collection
      await addDoc(collection(db, REFUNDS_COL), {
        registrationId: selectedTx.id,
        userId: selectedTx.uid || selectedTx.userId || null,
        email: selectedTx.email,
        eventId: selectedTx.eventId,
        eventTitle: selectedTx.eventTitle,
        amount: Number(selectedTx.finalPrice || 0),
        reason: refundReason,
        status: "Initiated",
        initiatedBy: { uid: currentUser?.uid, email: currentUser?.email },
        createdAt: serverTimestamp(),
      });

      // Update the registration's payment status
      await updateDoc(doc(db, REGISTRATIONS_COL, selectedTx.id), {
        paymentStatus: "Refunded",
        refundedAt: serverTimestamp(),
        refundReason: refundReason,
      });

      // Optimistic local update
      const updated = transactions.map((t) =>
        t.id === selectedTx.id ? { ...t, paymentStatus: "Refunded" } : t
      );
      setTransactions(updated);
      computeKpi(updated);

      setSuccess(`Refund of ${fmt(selectedTx.finalPrice)} initiated for ${selectedTx.email}`);
      setShowRefundModal(false);
      setSelectedTx(null);
      setRefundReason("");
    } catch (err) {
      console.error("Refund error:", err);
      setError("Failed to process refund: " + err.message);
    } finally {
      setProcessingRefund(false);
    }
  };

  // ── EXPORT CSV ─────────────────────────────────────────────────────────────
  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const header = "Txn ID,Order ID,Date,Time,Name,Email,Event,Amount,Status,Payment Method,GST\n";
      const rows = filteredTx.map((r) => {
        const amt = Number(r.finalPrice || 0);
        const gst = r.gstAmount || (amt * 0.18).toFixed(2);
        return [
          r.txnId || r.id || "—",
          r.orderId || "—",
          fmtDate(r.createdAt),
          fmtTime(r.createdAt),
          `"${(r.name || "—").replace(/"/g, '""')}"`,
          r.email || "—",
          `"${(r.eventTitle || "—").replace(/"/g, '""')}"`,
          amt,
          getStatus(r),
          getMethodLabel(r),
          gst,
        ].join(",");
      });

      const csv = header + rows.join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HUBVERSE_Transactions_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess("CSV exported successfully.");
    } catch (err) {
      setError("Export failed: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className={`tc-page ${embedded ? "tc-page--embedded" : ""}`}>

      {/* ── TOAST ── */}
      {(success || error) && (
        <div className={`tc-toast${error ? " tc-toast--error" : ""}`}>
          {error || success}
        </div>
      )}

      {/* ════════════════════ NAVBAR ════════════════════ */}
      {!embedded && (
        <nav className="tc-navbar" ref={navRef}>
          {/* Brand */}
          <div className="tc-nav-brand" onClick={() => navigate(homeRoute)}>
            <img
              src={HubverseLogo} alt="Hubverse"
              className="tc-nav-logo"
            />
            <span className="tc-nav-wordmark">HUBVERSE</span>
          </div>

          {/* Links */}
          <div className="tc-nav-links">
            <span className="tc-nav-link" onClick={() => navigate(homeRoute)}>Home</span>
            <span className="tc-nav-link" onClick={() => navigate(hostRoute)}>Host</span>
            <span className="tc-nav-link tc-nav-link--active">Transactions</span>
            <span className="tc-nav-link" onClick={() => navigate(hubRoute)}>Hub</span>
          </div>

          {/* Icons */}
          <div className="tc-nav-actions">
            {/* Search */}
            <div className="tc-nav-action-wrap">
              <button
                type="button"
                className="tc-nav-icon-btn"
                aria-label="Search"
                aria-expanded={openMenu === "search"}
                onClick={() => setOpenMenu(openMenu === "search" ? null : "search")}
              >
                <NavSearchIcon className="tc-nav-icon" />
              </button>
              {openMenu === "search" && (
                <div className="tc-nav-dropdown tc-nav-search-box">
                  <input
                    autoFocus
                    value={navSearch}
                    onChange={(e) => setNavSearch(e.target.value)}
                    placeholder="Search…"
                  />
                </div>
              )}
            </div>

            {/* Bell */}
            <div className="tc-nav-action-wrap">
              <button
                type="button"
                className="tc-nav-icon-btn tc-nav-bell-wrap"
                aria-label="Notifications"
                aria-expanded={openMenu === "bell"}
                onClick={() => setOpenMenu(openMenu === "bell" ? null : "bell")}
              >
                <NavBellIcon className="tc-nav-icon" />
                <span className="tc-nav-dot" />
              </button>
              {openMenu === "bell" && (
                <div className="tc-nav-dropdown">
                  <p className="tc-nav-dropdown-empty">No new notifications</p>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="tc-nav-action-wrap">
              <button
                type="button"
                className="tc-nav-icon-btn"
                aria-label="Account menu"
                aria-expanded={openMenu === "profile"}
                onClick={() => setOpenMenu(openMenu === "profile" ? null : "profile")}
              >
                <NavProfileIcon className="tc-nav-icon tc-nav-icon--profile" />
              </button>
              {openMenu === "profile" && (
                <div className="tc-nav-dropdown">
                  <p className="tc-nav-dropdown-email">
                    {currentUser?.email || "admin@hubverse.in"}
                  </p>
                  <button
                    className="tc-nav-dropdown-item"
                    onClick={() => { setOpenMenu(null); navigate(getRoleProfileRoute(userRole)); }}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      color: '#8B5A2B',
                      fontWeight: '600',
                      fontSize: '13px',
                      cursor: 'pointer',
                      borderRadius: '6px',
                      marginBottom: '6px'
                    }}
                  >
                    My Profile
                  </button>
                  <button className="tc-nav-dropdown-logout" onClick={handleLogout}>
                    Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      )}

      {/* ════════════════════ PAGE BODY ════════════════════ */}
      <div className="tc-body">

        {/* Eyebrow */}
        <div className="tc-page-eyebrow">
          <span className="tc-page-eyebrow-dot" />
          <span className="tc-page-eyebrow-text">FINANCIAL OVERVIEW</span>
        </div>

        {/* Title */}
        <h1 className="tc-page-title">Transactions</h1>
        <p className="tc-page-subtitle">Unified view of Revenue and Expenses</p>

        {/* ── FINANCIAL CARDS ── */}
        <div className="tc-financial-grid">

          {/* Revenue */}
          <div className="tc-fin-card">
            <div className="tc-fin-card-top">
              <div className="tc-fin-icon">₹</div>
            </div>
            <span className="tc-fin-label">REVENUE</span>
            <span className="tc-fin-value">{fmtShort(kpi.totalRevenue)}</span>
          </div>

          {/* Expenses */}
          <div className="tc-fin-card">
            <div className="tc-fin-card-top">
              <div className="tc-fin-icon">₹</div>
            </div>
            <span className="tc-fin-label">EXPENSES</span>
            <span className="tc-fin-value">{fmtShort(kpi.totalExpenses)}</span>
          </div>

          {/* Net Profit — green accent */}
          <div className="tc-fin-card tc-fin-card--accent">
            <div className="tc-fin-card-top">
              <div className="tc-fin-icon tc-fin-icon--white">
                {/* Trend-up icon */}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M2 11L6 7L9 10L14 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M11 5H14V8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            <span className="tc-fin-label tc-fin-label--white">NET PROFIT</span>
            <span className="tc-fin-value tc-fin-value--white">{fmtShort(kpi.netProfit)}</span>
          </div>
        </div>

        {/* ── STATUS COUNT CARDS ── */}
        <div className="tc-status-grid">

          {/* Completed */}
          <div className="tc-stat-card">
            <div className="tc-stat-card-header">
              <span className="tc-stat-icon tc-stat-icon--green">
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                  <circle cx="6.5" cy="6.5" r="5.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M3.5 6.5L5.5 8.5L9.5 4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="tc-stat-label">COMPLETED</span>
            </div>
            <span className="tc-stat-value">{kpi.completedTx}</span>
          </div>

          {/* Pending */}
          <div className="tc-stat-card">
            <div className="tc-stat-card-header">
              <span className="tc-stat-icon tc-stat-icon--orange">
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                  <circle cx="6.5" cy="6.5" r="5.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M6.5 3.5V7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  <circle cx="6.5" cy="9.2" r="0.6" fill="currentColor" />
                </svg>
              </span>
              <span className="tc-stat-label">PENDING</span>
            </div>
            <span className="tc-stat-value">{kpi.pendingTx}</span>
          </div>

          {/* Failed */}
          <div className="tc-stat-card">
            <div className="tc-stat-card-header">
              <span className="tc-stat-icon tc-stat-icon--red">
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                  <circle cx="6.5" cy="6.5" r="5.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M4.5 4.5L8.5 8.5M8.5 4.5L4.5 8.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
              </span>
              <span className="tc-stat-label">FAILED</span>
            </div>
            <span className="tc-stat-value">{kpi.failedTx}</span>
          </div>
        </div>

        {/* ── TRANSACTION LIST ── */}
        <div className="tc-list-container">

          {/* Toolbar */}
          <div className="tc-toolbar">
            <div className="tc-search-wrap">
              <svg className="tc-search-svg" width="15" height="15" viewBox="0 0 15 15" fill="none">
                <circle cx="6" cy="6" r="4.5" stroke="#9B8B7A" strokeWidth="1.3" />
                <path d="M9.5 9.5L13 13" stroke="#9B8B7A" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <input
                className="tc-search-input"
                placeholder="Search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button className="tc-search-clear" onClick={() => setSearchTerm("")}>×</button>
              )}
            </div>

            <div className="tc-toolbar-right">
              {/* Filter */}
              <div className="tc-filter-wrap" ref={filterRef}>
                <button
                  className="tc-filter-btn"
                  onClick={() => setShowFilterMenu(!showFilterMenu)}
                >
                  Filter
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ marginLeft: 5 }}>
                    <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </button>

                {showFilterMenu && (
                  <div className="tc-filter-dropdown">
                    {/* Status */}
                    <div className="tc-filter-section">
                      <span className="tc-filter-section-label">Status</span>
                      {["ALL", "Success", "Expense", "Pending", "Failed", "Refunded", "Free"].map((s) => (
                        <button
                          key={s}
                          className={`tc-filter-option${statusFilter === s ? " tc-filter-option--active" : ""}`}
                          onClick={() => { setStatusFilter(s); setShowFilterMenu(false); }}
                        >
                          {s === "ALL" ? "All Status" : STATUS_META[s]?.label || s}
                        </button>
                      ))}
                    </div>
                    {/* Date */}
                    <div className="tc-filter-section">
                      <span className="tc-filter-section-label">Date Range</span>
                      {[["ALL", "All Time"], ["7D", "Last 7 Days"], ["30D", "Last 30 Days"], ["90D", "Last 90 Days"]].map(([val, lbl]) => (
                        <button
                          key={val}
                          className={`tc-filter-option${dateFilter === val ? " tc-filter-option--active" : ""}`}
                          onClick={() => { setDateFilter(val); setShowFilterMenu(false); }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {/* Sort */}
                    <div className="tc-filter-section">
                      <span className="tc-filter-section-label">Sort By</span>
                      {[
                        ["date_desc", "Newest First"],
                        ["date_asc", "Oldest First"],
                        ["amount_desc", "Highest Amount"],
                        ["amount_asc", "Lowest Amount"],
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          className={`tc-filter-option${sortBy === val ? " tc-filter-option--active" : ""}`}
                          onClick={() => { setSortBy(val); setShowFilterMenu(false); }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Export */}
              <button className="tc-export-btn" onClick={handleExportCSV} disabled={exporting}>
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" style={{ marginRight: 5 }}>
                  <path d="M6.5 1V8.5M6.5 8.5L4 6M6.5 8.5L9 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M1 10.5H12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
                {exporting ? "Exporting…" : "Export"}
              </button>
            </div>
          </div>

          {/* List body */}
          {loading ? (
            <div className="tc-loading">
              <div className="tc-spinner" />
              <span>Loading transactions…</span>
            </div>
          ) : (
            <div className="tc-tx-list">
              {groupedTx.length === 0 ? (
                <div className="tc-empty-state">No transactions match your filters.</div>
              ) : (
                groupedTx.map((group) => (
                  <div key={group.eventId} className="tc-event-group">
                    <div
                      className="tc-event-group-header"
                      onClick={() => setExpandedEventId(expandedEventId === group.eventId ? null : group.eventId)}
                      style={{
                        padding: "16px 20px", background: "#FAF6F0", borderRadius: expandedEventId === group.eventId ? "12px 12px 0 0" : "12px", border: "1px solid #E2D7C8", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", marginBottom: expandedEventId === group.eventId ? 0 : 12, transition: "all 0.2s ease"
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span style={{ fontSize: 15, fontWeight: 700, color: "#2C1B12" }}>{group.eventTitle}</span>
                        <span style={{ fontSize: 13, color: "#8B7B6B" }}>{group.transactions.length} transaction{group.transactions.length !== 1 ? 's' : ''}</span>
                      </div>
                      <div>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ transform: expandedEventId === group.eventId ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
                          <path d="M6 9L12 15L18 9" stroke="#8B7B6B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                    </div>
                    {expandedEventId === group.eventId && (
                      <div className="tc-event-group-body" style={{ background: "#fff", border: "1px solid #E2D7C8", borderTop: "none", borderRadius: "0 0 12px 12px", padding: "12px", marginBottom: 12 }}>
                        {group.transactions.map((r) => {
                          const status = getStatus(r);
                          const method = getMethodLabel(r);
                          return (
                            <div
                              key={r.id}
                              className="tc-tx-row"
                              onClick={() => setSelectedTx(r)}
                            >
                              <div className="tc-tx-row-left">
                                {/* Card/Expense icon */}
                                <div className="tc-tx-card-icon" style={r.fromLedger || r.txType === "expense" ? { background: "rgba(201,48,48,0.08)", borderColor: "#C93030" } : {}}>
                                  {r.fromLedger || r.txType === "expense" ? (
                                    <span style={{ fontSize: 13 }}>💸</span>
                                  ) : (
                                    <svg width="22" height="16" viewBox="0 0 22 16" fill="none">
                                      <rect x="0.5" y="0.5" width="21" height="15" rx="3" stroke="#B8A898" strokeWidth="1" />
                                      <rect x="0.5" y="4" width="21" height="3" fill="#B8A898" opacity="0.4" />
                                    </svg>
                                  )}
                                </div>

                                <div className="tc-tx-info">
                                  <div className="tc-tx-row-title-line">
                                    <span className="tc-tx-title">
                                      {r.eventTitle || r.eventName || (r.eventId ? `Event (${r.eventId.slice(0, 6)})` : "Platform Transaction")}
                                    </span>
                                    <span style={{
                                      fontSize: 10,
                                      fontWeight: 800,
                                      padding: "2px 6px",
                                      borderRadius: 4,
                                      background: r.fromLedger || r.txType === "expense" ? "rgba(201,48,48,0.12)" : "rgba(28,111,0,0.12)",
                                      color: r.fromLedger || r.txType === "expense" ? "#C93030" : "#1C6F00",
                                      letterSpacing: 0.3
                                    }}>
                                      {r.fromLedger || r.txType === "expense" ? "BUDGET EXPENSE" : "TICKET REVENUE"}
                                    </span>
                                    <StatusBadge status={status} />
                                    <MethodBadge label={method} />
                                  </div>
                                  <div className="tc-tx-meta">
                                    {r.fromLedger || r.txType === "expense" ? (
                                      <>
                                        <span>Item: <strong style={{ color: "#2C1B12" }}>{r.purpose || r.name || "—"}</strong></span>
                                        <span className="tc-tx-meta-sep">•</span>
                                        <span>Category: {r.category || "General"}</span>
                                        {r.memo && (
                                          <>
                                            <span className="tc-tx-meta-sep">•</span>
                                            <span>{r.memo}</span>
                                          </>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <span>{r.name || "—"}</span>
                                        <span className="tc-tx-meta-sep">•</span>
                                        <span>{r.email || "—"}</span>
                                        <span className="tc-tx-meta-sep">•</span>
                                        <span>ID: {r.txnId || r.orderId || r.id?.slice(0, 8) || "—"}</span>
                                      </>
                                    )}
                                    <span className="tc-tx-meta-sep">•</span>
                                    <span>{fmtDateTime(r.createdAt)}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="tc-tx-amount" style={r.fromLedger || r.txType === "expense" ? { color: "#C93030" } : {}}>
                                {r.fromLedger || r.txType === "expense"
                                  ? `−₹${Number(r.amount || r.finalPrice || 0).toLocaleString("en-IN")}`
                                  : Number(r.finalPrice || 0) === 0
                                    ? <span className="tc-free-tag">FREE</span>
                                    : `+₹${Number(r.finalPrice).toLocaleString("en-IN")}`
                                }
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════ DETAIL MODAL ════════════════════ */}
      {selectedTx && !showRefundModal && createPortal(
        <div className="tc-overlay" onClick={() => setSelectedTx(null)}>
          <div className="tc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tc-modal-header">
              <div>
                <span className="tc-modal-eyebrow">Transaction Detail</span>
                <h2 className="tc-modal-title">
                  {selectedTx.eventTitle || "Event Registration"}
                </h2>
              </div>
              <button className="tc-modal-close" onClick={() => setSelectedTx(null)}>×</button>
            </div>

            <div className="tc-modal-body">
              <div className="tc-detail-hero">
                <span className="tc-detail-amount" style={selectedTx.fromLedger || selectedTx.txType === "expense" ? { color: "#C93030" } : {}}>
                  {selectedTx.fromLedger || selectedTx.txType === "expense"
                    ? `−${fmt(selectedTx.amount || selectedTx.finalPrice || 0)}`
                    : Number(selectedTx.finalPrice || 0) === 0
                      ? "FREE"
                      : fmt(selectedTx.finalPrice)}
                </span>
                <StatusBadge status={getStatus(selectedTx)} />
              </div>

              {selectedTx.fromLedger || selectedTx.txType === "expense" ? (
                <div className="tc-detail-grid">
                  {[
                    { label: "Transaction Type", value: "Budget Expense (Expenditure)" },
                    { label: "Event Name", value: selectedTx.eventTitle || selectedTx.eventName || "—" },
                    { label: "Event ID", value: selectedTx.eventId || "—" },
                    { label: "Purpose / Item", value: selectedTx.purpose || selectedTx.name || "—" },
                    { label: "Category", value: selectedTx.category || "—" },
                    { label: "Expense Amount", value: fmt(selectedTx.amount || selectedTx.finalPrice || 0) },
                    { label: "Memo / Notes", value: selectedTx.memo || "—" },
                    { label: "Date Recorded", value: `${fmtDate(selectedTx.createdAt)} at ${fmtTime(selectedTx.createdAt)}` },
                    { label: "Ledger Record ID", value: selectedTx.id },
                  ].map(({ label, value }) => (
                    <div key={label} className="tc-detail-row">
                      <span className="tc-detail-label">{label}</span>
                      <span className="tc-detail-value">{value}</span>
                    </div>
                  ))}
                  {selectedTx.receiptUrl && (
                    <div className="tc-detail-row" style={{ gridColumn: "1 / -1", marginTop: 8, background: "#FAF6F0", padding: "10px 14px", borderRadius: 8, border: "1px solid #E2D7C8" }}>
                      <span className="tc-detail-label" style={{ display: "block", marginBottom: 4, color: "#5C3A21" }}>Attached Evidence / Receipt</span>
                      <a
                        href={selectedTx.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "#8B5A2B", fontWeight: 700, textDecoration: "underline", display: "inline-flex", alignItems: "center", gap: 6 }}
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                          <path d="M13 1H6C4.89543 1 4 1.89543 4 3V10C4 11.1046 4.89543 12 6 12H13C14.1046 12 15 11.1046 15 10V3C15 1.89543 14.1046 1 13 1Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M1 4V13C1 14.1046 1.89543 15 3 15H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        View Receipt Document
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="tc-detail-grid">
                  {[
                    { label: "Transaction Type", value: "Ticket Registration (Revenue)" },
                    { label: "Name", value: selectedTx.name || "—" },
                    { label: "Email", value: selectedTx.email || "—" },
                    { label: "Phone", value: selectedTx.phone || "—" },
                    { label: "Event Title", value: selectedTx.eventTitle || selectedTx.eventName || "—" },
                    { label: "Date", value: `${fmtDate(selectedTx.createdAt)} at ${fmtTime(selectedTx.createdAt)}` },
                    { label: "Payment Status", value: selectedTx.paymentStatus || "—" },
                    { label: "Subtotal", value: fmt(selectedTx.subtotal || 0) },
                    { label: "Tax / GST", value: fmt(selectedTx.gstAmount || ((selectedTx.finalPrice || 0) * 0.18)) },
                    { label: "Final Paid", value: fmt(selectedTx.finalPrice || 0) },
                    { label: "Gateway Txn ID", value: selectedTx.txnId || selectedTx.orderId || "—" },
                    { label: "Ledger ID", value: selectedTx.id },
                  ].map(({ label, value }) => (
                    <div key={label} className="tc-detail-row">
                      <span className="tc-detail-label">{label}</span>
                      <span className="tc-detail-value">{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="tc-modal-footer" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", gap: 10 }}>
                {!selectedTx.fromLedger && selectedTx.txType !== "expense" && getStatus(selectedTx) === "Success" && (
                  <button className="tc-modal-btn tc-modal-btn--danger" onClick={() => setShowRefundModal(true)}>
                    Refund
                  </button>
                )}
              </div>
              <button className="tc-modal-btn tc-modal-btn--primary" onClick={() => setSelectedTx(null)}>
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ════════════════════ REFUND MODAL ════════════════════ */}
      {showRefundModal && selectedTx && createPortal(
        <div className="tc-overlay" onClick={() => setShowRefundModal(false)}>
          <div className="tc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tc-modal-header">
              <div>
                <span className="tc-modal-eyebrow tc-modal-eyebrow--danger">⚠ Initiate Refund</span>
                <h2 className="tc-modal-title">Confirm Refund</h2>
              </div>
              <button className="tc-modal-close" onClick={() => setShowRefundModal(false)}>×</button>
            </div>

            <div className="tc-modal-body">
              <div className="tc-refund-summary">
                <div className="tc-refund-icon">↩</div>
                <div>
                  <p className="tc-refund-who">{selectedTx.name || selectedTx.email}</p>
                  <p className="tc-refund-event">{selectedTx.eventTitle}</p>
                </div>
                <span className="tc-refund-amount">{fmt(selectedTx.finalPrice)}</span>
              </div>

              <div className="tc-form-group">
                <label className="tc-form-label">
                  Refund Reason <span style={{ color: "#C93030" }}>*</span>
                </label>
                <textarea
                  className="tc-form-textarea"
                  placeholder="Provide a clear reason for this refund (visible in audit logs)…"
                  rows={4}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                />
              </div>

              <p className="tc-refund-warning">
                This action will mark the registration as <strong>Refunded</strong> and log an
                entry in the refund ledger. Actual payment gateway reversal must be done separately.
              </p>
            </div>

            <div className="tc-modal-footer">
              <button
                className="tc-modal-btn tc-modal-btn--cancel"
                onClick={() => { setShowRefundModal(false); setRefundReason(""); }}
              >
                Cancel
              </button>
              <button
                className="tc-modal-btn tc-modal-btn--danger"
                onClick={handleRefund}
                disabled={processingRefund || !refundReason.trim()}
              >
                {processingRefund
                  ? "Processing…"
                  : `Confirm Refund of ${fmt(selectedTx.finalPrice)}`}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}