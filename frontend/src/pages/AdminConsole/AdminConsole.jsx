import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { db, auth } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { signOut } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  getCountFromServer,
  orderBy,
  limit,
} from "firebase/firestore";
import "./AdminConsole.css";
import HubverseLogo from "../../assets/Fotter_logo.png";
import searchIcon from "../../assets/search.svg";
import bellIcon from "../../assets/nav_noti.svg";
import bellIconNone from "../../assets/nav_noti_none.svg";
import profileIcon from "../../assets/profile-symbol.svg";

const Icon = ({ size = 22, className, style, children, strokeWidth = 1.8 }) => (
  <svg
    className={className}
    style={style}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const ICON_EVENTS    = (p) => <Icon {...p}><rect x="3" y="4.5" width="18" height="16" rx="2" /><line x1="3" y1="9.5" x2="21" y2="9.5" /><line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" /></Icon>;
const ICON_USERS_IC  = (p) => <Icon {...p}><circle cx="9" cy="8" r="3.25" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><path d="M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" /><path d="M18.5 13.8c2.15.7 3.75 2.75 4 5.2" /></Icon>;
const ICON_REVENUE   = (p) => <Icon {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" /><line x1="2.5" y1="9.5" x2="21.5" y2="9.5" /><line x1="6" y1="14.5" x2="10" y2="14.5" /></Icon>;
const ICON_CHECKIN   = (p) => <Icon {...p}><path d="M2.5 12.5h4l2-6 4 12 2.5-9 1.5 3h5.5" /></Icon>;
const ICON_ARROW     = (p) => <Icon {...p}><line x1="4" y1="12" x2="19" y2="12" /><polyline points="13 6 19 12 13 18" /></Icon>;
const ICON_HOST_ACT  = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const ICON_QR        = (p) => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><line x1="14.5" y1="14.5" x2="14.5" y2="14.51" /><line x1="18.5" y1="14.5" x2="18.5" y2="14.51" /><line x1="14.5" y1="18.5" x2="14.5" y2="18.51" /><line x1="18.5" y1="18.5" x2="21" y2="18.5" /><line x1="21" y1="14.5" x2="21" y2="21" /><line x1="14.5" y1="21" x2="18.5" y2="21" /></Icon>;
const ICON_TRANSACT  = (p) => <Icon {...p}><path d="M4 7h13l-3.5-3.5" /><path d="M20 17H7l3.5 3.5" /></Icon>;
const ICON_CHEVRON   = (p) => <Icon {...p}><polyline points="9 5 16 12 9 19" /></Icon>;
const ICON_ACT1      = (p) => <Icon {...p}><rect x="3" y="4.5" width="18" height="16" rx="2" /><line x1="3" y1="9.5" x2="21" y2="9.5" /><line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" /></Icon>;
const ICON_ACT2      = (p) => <Icon {...p}><circle cx="9" cy="8" r="3.25" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><path d="M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" /><path d="M18.5 13.8c2.15.7 3.75 2.75 4 5.2" /></Icon>;
const ICON_ACT3      = (p) => <Icon {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" /><line x1="2.5" y1="9.5" x2="21.5" y2="9.5" /><line x1="6" y1="14.5" x2="10" y2="14.5" /></Icon>;


// ── HELPERS ──────────────────────────────────────────────────────────
const timeAgo = (timestamp) => {
  if (!timestamp) return '';
  const now  = Date.now();
  const then = timestamp.seconds ? timestamp.seconds * 1000 : new Date(timestamp).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs  = Math.floor(mins / 60);
  if (hrs  < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs  / 24);
  return `${days}d ago`;
};

const ACTIVITY_META = {
  EVENT_CREATED : { icon: ICON_ACT1, title: 'New Event Created'        },
  EVENT_DELETED : { icon: ICON_ACT1, title: 'Event Deleted'            },
  REGISTRATION  : { icon: ICON_ACT2, title: 'New Registrations'        },
  REVENUE       : { icon: ICON_ACT3, title: 'Revenue Recorded'         },
  REPORT        : { icon: ICON_ACT1, title: 'Monthly Report Generated' },
  EMPLOYEE      : { icon: ICON_ACT2, title: 'Employee Access Updated'  },
};
const getActivityMeta = (action = '') => {
  const key = Object.keys(ACTIVITY_META).find(k => action.toUpperCase().includes(k));
  return ACTIVITY_META[key] || { icon: ICON_ACT2, title: action.replace(/_/g, ' ') };
};

function AdminConsole() {
  const { user: authContextUser, userData } = useAuth() || {};
  const navigate = useNavigate();
  const currentUser = auth.currentUser;

  // ── State ──
  const [recentActivity, setRecentActivity] = useState([]);
  const [dashStats, setDashStats]           = useState({ activeEvents: 0, registrations: 0, revenue: '₹0', checkinsToday: 0 });
  const [txOverview, setTxOverview]         = useState({ revenue: '₹0.00', expenses: '₹0.00', profit: '₹0.00' });
  const [dashLoading, setDashLoading]       = useState(true);

  // ── Nav UI state ──
  const [openMenu, setOpenMenu]             = useState(null);
  const [navSearch, setNavSearch]           = useState('');
  const navActionsRef                       = useRef(null);
  const [showMyActivityModal, setShowMyActivityModal] = useState(false);

  // ── QR Scanner State ──
  const [showQRScanner, setShowQRScanner]   = useState(false);
  const [qrStatus, setQrStatus]             = useState('');
  const videoRef                            = useRef(null);
  const canvasRef                           = useRef(null);
  const streamRef                           = useRef(null);
  const rafRef                              = useRef(null);

  const stopQRScanner = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setShowQRScanner(false);
    setQrStatus('');
  }, []);

  const scanFrame = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    try {
      if (window.jsQR) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(imageData.data, imageData.width, imageData.height);
        if (code) {
          setQrStatus('✓ Scanned: ' + code.data);
          stopQRScanner();
          return;
        }
      }
    } catch (_) {}
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopQRScanner]);

  const startQRScanner = useCallback(async () => {
    setShowQRScanner(true);
    setQrStatus('Starting camera…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          setQrStatus('Point camera at a QR code');
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      }, 100);
    } catch (_) {
      setQrStatus('Camera access denied — please allow camera permission');
    }
  }, [scanFrame]);

  const isMyAdminActivity = useCallback((item) => {
    const user = auth.currentUser || currentUser;
    if (!user) return false;
    const userRole = (userData?.role || '').toLowerCase();
    const isHead = userRole === 'headadmin' || userRole === 'master';
    if (isHead) return true;

    if (user.uid && (
      item.performed_by?.uid === user.uid ||
      item.performedBy?.uid === user.uid ||
      item.eventOwnerUid === user.uid ||
      item.targetUid === user.uid
    )) return true;

    if (user.email && (
      item.performed_by?.email?.toLowerCase() === user.email?.toLowerCase() ||
      item.performedBy?.email?.toLowerCase() === user.email?.toLowerCase() ||
      item.eventOwnerEmail?.toLowerCase() === user.email?.toLowerCase() ||
      item.targetEmail?.toLowerCase() === user.email?.toLowerCase()
    )) return true;

    return false;
  }, [currentUser, userData]);

  // Close nav dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (navActionsRef.current && !navActionsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    try { await signOut(auth); } catch (_) {}
    navigate('/login');
  };

  // Fetch Dashboard Stats & Activity (Scoped to Admin's own events)
  const fetchDashboardData = async () => {
    setDashLoading(true);
    try {
      const user = auth.currentUser || currentUser;
      const uid = user?.uid;
      const userRole = (userData?.role || '').toLowerCase();
      const isHead = userRole === 'headadmin' || userRole === 'master';

      let eventsTotal = 0;
      let regsTotal = 0;
      let totalRevenueVal = 0;
      let checkinsTodayCount = 0;
      let totalExpensesVal = 0;

      if (isHead) {
        // Platform leadership sees global platform stats
        const [regCount, statsSnap, eventCount, festCount] = await Promise.all([
          getCountFromServer(query(collection(db, "registrations"), where("status", "in", ["approved", "pending"]), where("email", ">=", " "))),
          getDoc(doc(db, "metadata", "stats")),
          getCountFromServer(collection(db, "events")),
          getCountFromServer(collection(db, "fests"))
        ]);
        eventsTotal = (eventCount.data?.()?.count || 0) + (festCount.data?.()?.count || 0);
        regsTotal = regCount.data?.()?.count || 0;
        totalRevenueVal = statsSnap.exists() ? (statsSnap.data().revenue || 0) : 0;
        checkinsTodayCount = statsSnap.exists() ? (statsSnap.data().checkinsToday || 0) : 0;
      } else if (uid) {
        // Regular Admin / Host: fetch ONLY stats for events/fests owned or co-managed by THIS admin
        const [qEventsOwnedSnap, qEventsDelSnap, qFestsOwnedSnap] = await Promise.all([
          getDocs(query(collection(db, "events"), where("hostUid", "==", uid))),
          getDocs(query(collection(db, "events"), where("admins", "array-contains", uid))),
          getDocs(query(collection(db, "fests"), where("hostUid", "==", uid)))
        ]);

        const myEventMap = new Map();
        qEventsOwnedSnap.docs.forEach(d => myEventMap.set(d.id, { id: d.id, ...d.data() }));
        qEventsDelSnap.docs.forEach(d => myEventMap.set(d.id, { id: d.id, ...d.data() }));
        qFestsOwnedSnap.docs.forEach(d => myEventMap.set(d.id, { id: d.id, ...d.data() }));

        const myEventIds = Array.from(myEventMap.keys());
        eventsTotal = myEventIds.length;

        if (myEventIds.length > 0) {
          // Chunk event IDs into batches of 30 for Firestore `in` queries
          const chunks = [];
          for (let i = 0; i < myEventIds.length; i += 30) {
            chunks.push(myEventIds.slice(i, i + 30));
          }

          for (const chunk of chunks) {
            // Registrations for this admin's events
            const regSnap = await getDocs(query(collection(db, "registrations"), where("eventId", "in", chunk))).catch(() => ({ docs: [] }));
            regSnap.docs?.forEach(docSnap => {
              const reg = docSnap.data();
              if (reg.status !== 'payment_pending' && reg.status !== 'cancelled' && reg.status !== 'rejected') {
                regsTotal++;
                const amt = Number(reg.finalPrice || reg.amount || reg.amountPaid || reg.ticketPrice || 0);
                totalRevenueVal += amt;
              }
              if (reg.checkedIn || reg.status === 'checked_in') {
                checkinsTodayCount++;
              }
            });

            // Ledger expenses for this admin's events
            const ledgerSnap = await getDocs(query(collection(db, "event_ledger"), where("eventId", "in", chunk))).catch(() => ({ docs: [] }));
            ledgerSnap.docs?.forEach(docSnap => {
              const item = docSnap.data();
              totalExpensesVal += Number(item.amount || 0);
            });
          }
        }
      }

      const formattedRevenue = `₹${totalRevenueVal.toLocaleString('en-IN')}`;
      const formattedExpenses = `₹${totalExpensesVal.toLocaleString('en-IN')}`;
      const formattedProfit = `₹${Math.max(0, totalRevenueVal - totalExpensesVal).toLocaleString('en-IN')}`;

      setDashStats({
        activeEvents  : eventsTotal,
        registrations : regsTotal,
        revenue       : formattedRevenue,
        checkinsToday : checkinsTodayCount,
      });

      setTxOverview({
        revenue : formattedRevenue,
        expenses: formattedExpenses,
        profit  : formattedProfit
      });

      // Capped Activity for Admin
      const actQ = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
      const actSnap = await getDocs(actQ).catch(() => ({ docs: [] }));
      setRecentActivity(actSnap.docs?.map(d => ({ id: d.id, ...d.data() })) || []);
    } catch (err) {
      console.error("Admin Dashboard Fetch Error:", err);
    } finally {
      setDashLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [currentUser, userData]);

  // ── Action cards for the Admin Dashboard ──
  const actionCards = [
    { icon: ICON_HOST_ACT, title: 'Host an Event',  sub: 'Launch new technical events',  cta: 'Get Started',  path: '/admin/host/create',  onCard: null           },
    { icon: ICON_QR,       title: 'QR Scanner',     sub: 'Verify attendees instantly',   cta: 'Open Scanner', path: null,                 onCard: startQRScanner },
    { icon: ICON_TRANSACT, title: 'Transactions',   sub: 'Track payment analytics',      cta: 'View All',     path: '/admin/transactions', onCard: null           },
    { icon: ICON_QR,       title: 'Hub',            sub: 'Generate Links and QR codes',  cta: 'Create',       path: '/admin/hub',          onCard: null           },
  ];

  const quickLinks = [
    { icon: ICON_EVENTS,   label: 'Manage Events',   path: '/admin/host' },
    { icon: ICON_TRANSACT, label: 'Transactions',    path: '/admin/transactions' },
    { icon: ICON_QR,       label: 'Hub & QR Codes',  path: '/admin/hub' },
  ];

  const statCards = [
    { icon: ICON_EVENTS,   label: 'Active Events',   value: dashLoading ? '...' : dashStats.activeEvents },
    { icon: ICON_USERS_IC, label: 'Registrations',   value: dashLoading ? '...' : dashStats.registrations.toLocaleString() },
    { icon: ICON_REVENUE,  label: 'Revenue',         value: dashLoading ? '...' : dashStats.revenue },
    { icon: ICON_CHECKIN,  label: 'Check-ins Today', value: dashLoading ? '...' : dashStats.checkinsToday },
  ];

  return (
    <div className="admin-console-wrapper ah-page">
      {/* Ambient background blobs */}
      <div className="ah-blob ah-blob-1" /><div className="ah-blob ah-blob-2" />
      <div className="ah-blob ah-blob-3" /><div className="ah-blob ah-blob-4" />
      <div className="ah-blob ah-blob-5" />

      {/* ════════ FIGMA ADMIN NAVBAR ════════ */}
      <nav className="ah-navbar">
        <div className="ah-nav-brand" onClick={() => navigate('/admin')}>
          <img src={HubverseLogo} alt="Hubverse" className="ah-nav-logo" />
          <span className="ah-nav-wordmark">HUBVERSE</span>
        </div>

        <div className="ah-nav-links">
          <span className="ah-nav-link ah-nav-link--active" onClick={() => navigate('/admin')}>Home</span>
          <span className="ah-nav-link" onClick={() => navigate('/admin/host')}>Host</span>
          <span className="ah-nav-link" onClick={() => navigate('/admin/transactions')}>Transactions</span>
          <span className="ah-nav-link" onClick={() => navigate('/admin/hub')}>Hub</span>
        </div>

        <div className="ah-nav-actions" ref={navActionsRef}>
          {/* Search */}
          <div className="ah-nav-action-wrap">
            <button
              type="button"
              className="ah-nav-icon-btn"
              aria-label="Search activity"
              aria-expanded={openMenu === 'search'}
              onClick={() => setOpenMenu(openMenu === 'search' ? null : 'search')}
            >
              <img src={searchIcon} alt="Search" className="ah-nav-icon" width="26" height="26" />
            </button>
            {openMenu === 'search' && (
              <div className="ah-nav-search-box">
                <input
                  autoFocus
                  value={navSearch}
                  onChange={e => setNavSearch(e.target.value)}
                  placeholder="Search recent activity…"
                  className="ah-nav-search-input"
                />
                {navSearch && (
                  <button className="ah-nav-search-clear" onClick={() => setNavSearch('')}>✕</button>
                )}
              </div>
            )}
          </div>

          {/* Bell */}
          <div className="ah-nav-action-wrap">
            <button
              type="button"
              className="ah-nav-icon-btn ah-nav-bell-wrap"
              aria-label="Notifications"
              aria-expanded={openMenu === 'bell'}
              onClick={() => setOpenMenu(openMenu === 'bell' ? null : 'bell')}
            >
              <img src={bellIconNone} alt="Notifications" className="ah-nav-icon" width="26" height="26" />
            </button>
            {openMenu === 'bell' && (
              <div className="ah-nav-dropdown">
                <p className="ah-nav-dropdown-empty">No new notifications</p>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="ah-nav-action-wrap">
            <button
              type="button"
              className="ah-nav-icon-btn"
              aria-label="Admin Profile"
              title="My Profile"
              onClick={() => navigate('/admin/profile')}
            >
              <img src={profileIcon} alt="Profile" className="ah-nav-icon ah-nav-icon--profile" width="25" height="26" />
            </button>
          </div>
        </div>
      </nav>

      {/* ════════ ADMIN BODY CONTAINER ════════ */}
      <div className="ah-body admin-content-area">
        {/* ── PAGE HEADER ── */}
        <header className="ah-header">
          <div className="ah-eyebrow">
            <div className="ah-eyebrow-dot" />
            <span className="ah-eyebrow-text">Dashboard</span>
          </div>
          <h1 className="ah-title">Admin Portal</h1>
          <p className="ah-subtitle">Manage your events and operations</p>
        </header>

        {/* ── STAT CARDS ── */}
        <section className="ah-stats-row">
          {statCards.map((s, i) => (
            <div key={i} className="ah-stat-card">
              <div className="ah-stat-top">
                <s.icon className="ah-stat-icon" />
              </div>
              <p className="ah-stat-value">{s.value}</p>
              <p className="ah-stat-label">{s.label}</p>
            </div>
          ))}
        </section>

        {/* ── ACTION CARDS ── */}
        <section className="ah-action-row">
          {actionCards.map((card, i) => (
            <div key={i} className="ah-action-card" onClick={() => card.onCard ? card.onCard() : navigate(card.path)}>
              {card.icon && (
                <div className="ah-action-icon-wrap">
                  <card.icon className="ah-action-icon" />
                </div>
              )}
              <h3 className="ah-action-title">{card.title}</h3>
              <p className="ah-action-sub">{card.sub}</p>
              <div className="ah-action-cta">
                <span>{card.cta}</span>
                <ICON_ARROW className="ah-action-cta-arrow" />
              </div>
            </div>
          ))}
        </section>

        {/* ── CONTENT GRID ── */}
        <div className="ah-content-grid">
          {/* Recent Activity Panel */}
          <div className="ah-activity-panel">
            <div className="ah-panel-header">
              <h2 className="ah-panel-title">Recent Activity</h2>
              <button className="ah-view-all" onClick={() => setShowMyActivityModal(true)}>VIEW ALL</button>
            </div>
            <div className="ah-activity-list">
              {(() => {
                const myActivities = recentActivity.filter(isMyAdminActivity);
                const listToShow = navSearch
                  ? myActivities.filter(item =>
                      item.action?.toLowerCase().includes(navSearch.toLowerCase()) ||
                      (typeof item.details === 'string' && item.details.toLowerCase().includes(navSearch.toLowerCase()))
                    )
                  : myActivities.slice(0, 5);

                if (listToShow.length === 0) {
                  return (
                    <p style={{ textAlign: 'center', color: 'rgba(26,26,26,0.4)', padding: '40px 0' }}>
                      {navSearch ? `No activity matched "${navSearch}"` : "No recent admin activity"}
                    </p>
                  );
                }

                return listToShow.map((item) => {
                  const meta = getActivityMeta(item.action);
                  return (
                    <div key={item.id} className="ah-activity-item">
                      <div className="ah-activity-icon-wrap">
                        <meta.icon className="ah-activity-icon" />
                      </div>
                      <div className="ah-activity-body">
                        <p className="ah-activity-title">{meta.title}</p>
                        <p className="ah-activity-desc">{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>
                        <p className="ah-activity-time">{timeAgo(item.timestamp)}</p>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* ── SIDEBAR ── */}
          <aside className="ah-sidebar">
            {/* Transaction Overview */}
            <div className="ah-sidebar-card ah-sidebar-card--glass" onClick={() => navigate('/admin/transactions')} style={{ cursor: 'pointer' }}>
              <h3 className="ah-sidebar-title">Transaction Overview</h3>
              <div className="ah-tx-list">
                <div className="ah-tx-item">
                  <div className="ah-tx-label-row">
                    <div className="ah-tx-dot" style={{ background: '#8B5A2B' }} />
                    <span className="ah-tx-label">REVENUE</span>
                  </div>
                  <span className="ah-tx-value">{txOverview.revenue}</span>
                </div>
                <div className="ah-tx-item">
                  <div className="ah-tx-label-row">
                    <div className="ah-tx-dot" style={{ background: 'rgba(26,26,26,0.2)' }} />
                    <span className="ah-tx-label">EXPENSES</span>
                  </div>
                  <span className="ah-tx-value">{txOverview.expenses}</span>
                </div>
                <div className="ah-tx-item">
                  <div className="ah-tx-label-row">
                    <div className="ah-tx-dot" style={{ background: 'rgba(26,26,26,0.1)' }} />
                    <span className="ah-tx-label ah-tx-label--profit">NET PROFIT</span>
                  </div>
                  <span className="ah-tx-value">{txOverview.profit}</span>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div className="ah-sidebar-card ah-sidebar-card--glass">
              <h3 className="ah-sidebar-title">Quick Links</h3>
              <div className="ah-quick-links">
                {quickLinks.map((link, i) => (
                  <div key={i} className="ah-quick-link" onClick={() => navigate(link.path)}>
                    <div className="ah-quick-link-left">
                      <link.icon className="ah-quick-link-icon" />
                      <span className="ah-quick-link-label">{link.label}</span>
                    </div>
                    <ICON_CHEVRON className="ah-quick-link-chevron" />
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ════════ QR SCANNER MODAL ════════ */}
      {showQRScanner && createPortal(
        <div className="ah-qr-overlay" onClick={(e) => { if (e.target === e.currentTarget) stopQRScanner(); }}>
          <div className="ah-qr-modal">
            <div className="ah-qr-icon-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3m0 4h4v-4m-4 0v-3h3"/>
              </svg>
            </div>
            <h2 className="ah-qr-title">QR Code Scanner</h2>
            <p className="ah-qr-subtitle">Position the QR code within the frame to scan</p>
            <div className="ah-qr-viewport">
              <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              <canvas ref={canvasRef} style={{ display: 'none' }} />
              <div className="ah-qr-frame">
                <div className="ah-qr-corner ah-qr-corner--tl" />
                <div className="ah-qr-corner ah-qr-corner--tr" />
                <div className="ah-qr-corner ah-qr-corner--bl" />
                <div className="ah-qr-corner ah-qr-corner--br" />
                <div className="ah-qr-scan-line" />
              </div>
            </div>
            {qrStatus && (
              <p className={`ah-qr-status ${qrStatus.startsWith('✓') ? 'ah-qr-status--success' : qrStatus.includes('denied') ? 'ah-qr-status--error' : ''}`}>
                {qrStatus}
              </p>
            )}
            <button className="ah-qr-close-btn" onClick={stopQRScanner}>Close Scanner</button>
          </div>
        </div>,
        document.body
      )}

      {/* ── MY ACTIVITY HISTORY MODAL ── */}
      {showMyActivityModal && createPortal(
        <div className="admin-modal-overlay ah-history-overlay" onClick={() => setShowMyActivityModal(false)}>
          <div className="admin-modal-container ah-history-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header ah-history-header">
              <div className="ah-history-header-text">
                <h3 className="admin-modal-title ah-history-title">My Admin Activity History</h3>
                <p className="ah-history-subtitle">Showing actions performed by your administrator account ({currentUser?.email || 'You'})</p>
              </div>
              <button className="admin-modal-close ah-history-close" onClick={() => setShowMyActivityModal(false)} aria-label="Close modal">×</button>
            </div>

            <div className="ah-history-content">
              {(() => {
                const myActivities = recentActivity.filter(isMyAdminActivity);
                if (myActivities.length === 0) {
                  return (
                    <div className="ah-history-empty">
                      <div className="ah-history-empty-icon">🕒</div>
                      <p>No activity history recorded for this admin account yet.</p>
                    </div>
                  );
                }
                return (
                  <div className="ah-activity-list ah-history-list">
                    {myActivities.map((item) => {
                      const meta = getActivityMeta(item.action);
                      return (
                        <div key={item.id} className="ah-activity-item ah-history-item">
                          <div className="ah-activity-icon-wrap ah-history-icon-wrap">
                            <meta.icon className="ah-activity-icon" />
                          </div>
                          <div className="ah-activity-body ah-history-body">
                            <div className="ah-history-item-top">
                              <p className="ah-activity-title ah-history-item-title">{meta.title}</p>
                              <span className="ah-history-item-time">{item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp)}</span>
                            </div>
                            <p className="ah-activity-desc ah-history-item-desc">{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="ah-history-footer">
              <button className="admin-modal-btn admin-modal-btn--cancel ah-history-close-btn" onClick={() => setShowMyActivityModal(false)}>Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default AdminConsole;