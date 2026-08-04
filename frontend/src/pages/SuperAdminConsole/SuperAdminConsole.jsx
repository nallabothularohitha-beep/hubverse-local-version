import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { db, auth, functions } from "../../config/firebase";
import { signOut } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { collection, query, where, getDocs, doc, updateDoc, getDoc, setDoc, writeBatch, serverTimestamp, limit, getCountFromServer, orderBy, onSnapshot, deleteDoc, addDoc, getDocsFromServer, startAfter } from "firebase/firestore";
import { COLLEGES, PATTERNS, JNTUH_BRANCHES } from "../../data/colleges";
import DataCipher from "../../utils/DataCipher";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';
import "./SuperAdminConsole.css";
import HubverseLogo from "../../assets/Fotter_logo.png";
import AcademicManagement from "./AcademicManagement";
import { Eye, Pencil, ArrowUp, ArrowDown, Flag, Ban, Trash2, ShieldOff, Search, LayoutGrid, List, RotateCw, UserPlus, Plus, QrCode, Users, Receipt, CalendarClock, ChevronDown, Shield } from 'lucide-react';

// ── ICONS — inline SVGs (stable, no expiring Figma asset links) ──
// The old `figma.com/api/mcp/asset/...` URLs below only resolve while a local
// Figma Dev-Mode MCP session is running on the machine that generated them —
// they 404 everywhere else (that's why every icon was rendering blank). All
// icons are now plain inline SVG components, same approach as the navbar icons.
// The logo mark now uses the real Fotter_logo.png asset (imported above) to
// match the Host page navbar instead of a placeholder icon.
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
const ICON_ANALYTICS = (p) => <Icon {...p}><line x1="4" y1="21" x2="4" y2="12" /><line x1="10" y1="21" x2="10" y2="6" /><line x1="16" y1="21" x2="16" y2="14" /><line x1="21" y1="21" x2="21" y2="9" /></Icon>;
const ICON_CHEVRON   = (p) => <Icon {...p}><polyline points="9 5 16 12 9 19" /></Icon>;
const ICON_SETTINGS  = (p) => <Icon {...p}><circle cx="12" cy="12" r="3.25" /><path d="M19.4 13.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.98 1.47V19.4a2 2 0 1 1-4 0v-.09a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.98H4.6a2 2 0 1 1 0-4h.09a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H10.5a1.6 1.6 0 0 0 .98-1.47V4.6a2 2 0 1 1 4 0v.09a1.6 1.6 0 0 0 .98 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V10.5a1.6 1.6 0 0 0 1.47.98H19.4a2 2 0 1 1 0 4h-.09a1.6 1.6 0 0 0-1.47.98z" /></Icon>;
const ICON_ACT1      = (p) => <Icon {...p}><rect x="3" y="4.5" width="18" height="16" rx="2" /><line x1="3" y1="9.5" x2="21" y2="9.5" /><line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" /></Icon>;
const ICON_ACT2      = (p) => <Icon {...p}><circle cx="9" cy="8" r="3.25" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><path d="M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" /><path d="M18.5 13.8c2.15.7 3.75 2.75 4 5.2" /></Icon>;
const ICON_ACT3      = (p) => <Icon {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" /><line x1="2.5" y1="9.5" x2="21.5" y2="9.5" /><line x1="6" y1="14.5" x2="10" y2="14.5" /></Icon>;
// ── Nav icons — inline SVGs (stable, no expiring Figma links) ──
// Kept in sync with HostManage.jsx's icon set so every page's navbar matches exactly.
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
const NavSearchIcon  = (p) => <NavIcon {...p}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></NavIcon>;
const NavBellIcon    = (p) => <NavIcon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></NavIcon>;
const NavProfileIcon = (p) => <NavIcon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-7 8-7s8 3 8 7" /></NavIcon>;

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
  REGISTRATION  : { icon: ICON_ACT2, title: 'New Registrations'        },
  REVENUE       : { icon: ICON_ACT3, title: 'Revenue Recorded'         },
  REPORT        : { icon: ICON_ACT1, title: 'Monthly Report Generated' },
  EMPLOYEE      : { icon: ICON_ACT2, title: 'Employee Access Updated'  },
};
const getActivityMeta = (action = '') => {
  const key = Object.keys(ACTIVITY_META).find(k => action.toUpperCase().includes(k));
  return ACTIVITY_META[key] || { icon: ICON_ACT2, title: action.replace(/_/g, ' ') };
};

function SuperAdminConsole() {
  const [searchEmail, setSearchEmail] = useState("");
  const [foundUser, setFoundUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [institutes, setInstitutes] = useState([]);
  const [fetchingInst, setFetchingInst] = useState(false);
  const [instSearch, setInstSearch] = useState("");
  const [newInst, setNewInst] = useState({ name: "", code: "", short: "", type: "JNTUH" });
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingData, setEditingData] = useState([]); // [{code, name}, ...]
  const [activeTab, setActiveTab] = useState("pulse"); // pulse, users, institutes, rules, analytics
  const [activeGroup, setActiveGroup] = useState("dashboard"); // dashboard, events, academic, users, analytics, platform

  useEffect(() => {
    if (['pulse'].includes(activeTab)) setActiveGroup('dashboard');
    else if (['events', 'approvals'].includes(activeTab)) setActiveGroup('events');
    else if (['academic'].includes(activeTab)) setActiveGroup('academic');
    else if (['users', 'admins'].includes(activeTab)) setActiveGroup('users');
    else if (['analytics'].includes(activeTab)) setActiveGroup('analytics');
    else if (['institutes', 'audit', 'rules', 'feedback'].includes(activeTab)) setActiveGroup('platform');
  }, [activeTab]);
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [fetchingUsers, setFetchingUsers] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [decryptedProfiles, setDecryptedProfiles] = useState({}); // {userId: {data}}
  const [editingUserId, setEditingUserId] = useState(null);
  const [userRegistrations, setUserRegistrations] = useState({}); // {userId: [regs]}
  const [globalGst, setGlobalGst] = useState(18); // Default to 18%
  const [savingGst, setSavingGst] = useState(false);
  const [expandedRow, setExpandedRow] = useState(null);
  const [feedbackList, setFeedbackList] = useState([]);
  const [fetchingFeedback, setFetchingFeedback] = useState(false);
  const [pulseStats, setPulseStats] = useState({ users: 0, registrations: 0, hits: 0, revenue: 0 });
  const [fetchingPulse, setFetchingPulse] = useState(false);
  const [allEvents, setAllEvents] = useState([]);
  const [fetchingEvents, setFetchingEvents] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState("");
  const [adminSuggestions, setAdminSuggestions] = useState([]);
  const [searchingAdmins, setSearchingAdmins] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(null); // {eventId, admins: []}
  const [auditLogs, setAuditLogs] = useState([]);
  const [fetchingAudit, setFetchingAudit] = useState(false);
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const [recentActivity, setRecentActivity] = useState([]);
  const [fetchingActivity, setFetchingActivity] = useState(false);
  const [showMyActivityModal, setShowMyActivityModal] = useState(false);
  const [paginatedActivity, setPaginatedActivity] = useState([]);
  const [lastActivityDoc, setLastActivityDoc] = useState(null);
  const [loadingMoreActivity, setLoadingMoreActivity] = useState(false);
  const [hasMoreActivity, setHasMoreActivity] = useState(true);
  const [showAllActivityModal, setShowAllActivityModal] = useState(false);
  const [analyticsData, setAnalyticsData] = useState({ registrationTrend: [], revenueTrend: [], categoryShare: [] });
  const [fetchingAnalytics, setFetchingAnalytics] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUserManual, setNewUserManual] = useState({ name: "", email: "", phone: "", role: "student", institute: "" });
  const currentUser = auth.currentUser;
  const navigate = useNavigate();
  const localUser = JSON.parse(localStorage.getItem("user") || "{}");

  const isMyAdminActivity = useCallback((item) => {
    const user = auth.currentUser || currentUser;
    if (user?.uid && item.performed_by?.uid === user.uid) return true;
    if (user?.email && item.performed_by?.email?.toLowerCase() === user.email?.toLowerCase()) return true;
    if (item.performed_by?.name === "Master Admin" || item.performed_by?.email?.toLowerCase().includes("admin")) {
      if (!item.action?.startsWith("EVENT_") && item.action !== "EVENT_UPDATED" && item.action !== "EVENT_CREATED" && item.action !== "EVENT_DELETED") {
        return true;
      }
    }
    return false;
  }, [currentUser]);

  // ── Nav UI state ──
  const [openMenu, setOpenMenu]         = useState(null);
  const [navSearch, setNavSearch]       = useState('');
  const navActionsRef                   = useRef(null);

  // Dashboard stats for Figma landing panel
  const [dashStats, setDashStats]       = useState({ activeEvents: 0, registrations: 0, revenue: 'N/A', checkinsToday: 0 });
  const [txOverview, setTxOverview]     = useState({ revenue: '00.00', expenses: '00.00', profit: '00.00' });
  const [dashLoading, setDashLoading]   = useState(true);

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

  // New Filter States
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [selectedInstFilter, setSelectedInstFilter] = useState("ALL");
  const [userViewMode, setUserViewMode] = useState("grid");


  const fetchPulse = async () => {
    setFetchingPulse(true);
    setFetchingActivity(true);
    try {
      const localUser = JSON.parse(localStorage.getItem("user") || "{}");
      const college = localUser.institute || "Unknown";

      const qEvents = query(collection(db, "events"), where("college", "==", college));
      const qFests = query(collection(db, "fests"), where("college", "==", college));
      
      const [eventsSnap, festsSnap] = await Promise.all([
        getDocs(qEvents),
        getDocs(qFests)
      ]);

      let eventsTotal = eventsSnap.size + festsSnap.size;
      let regsTotal = 0;
      let revenueTotal = 0;

      const allCollegeEvents = [];

      eventsSnap.forEach(doc => {
        regsTotal += doc.data().registrationsCount || 0;
        allCollegeEvents.push({ id: doc.id, ...doc.data(), type: 'event' });
      });
      festsSnap.forEach(doc => {
        regsTotal += doc.data().registrationsCount || 0;
        allCollegeEvents.push({ id: doc.id, ...doc.data(), type: 'fest' });
      });

      // Update global events state for the dashboard if needed
      setAllEvents(allCollegeEvents);

      setPulseStats({
        users: "N/A", // Not fetching global users anymore
        registrations: regsTotal,
        events: eventsTotal,
        hits: "N/A",
        revenue: revenueTotal,
        env: db.app.options.projectId
      });

      // Also feed the Figma landing panel stats
      setDashStats({
        activeEvents  : eventsTotal,
        registrations : regsTotal,
        revenue       : 'N/A', 
        checkinsToday : 'N/A',
      });
      setDashLoading(false);

      // 🕒 Capped Activity: Fetch last 100 for accurate admin-specific filtering
      let actQ;
      if (localUser.role === 'master') {
        actQ = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
      } else {
        actQ = query(collection(db, "audit_logs"), where("college", "==", college), orderBy("timestamp", "desc"), limit(100));
      }
      const actSnap = await getDocs(actQ);
      setRecentActivity(actSnap.docs.map(d => ({ id: d.id, ...d.data() })));

    } catch (err) {
      console.error("Economic Pulse Error:", err);
    } finally {
      setFetchingPulse(false);
      setFetchingActivity(false);
    }
  };

  const fetchActivityBatch = async (loadMore = false) => {
    try {
      if (loadMore) setLoadingMoreActivity(true);
      else setFetchingActivity(true);

      const localUser = JSON.parse(localStorage.getItem('user') || "{}");
      const isMasterUser = localUser.role === 'master';
      const college = localUser.institute || "";

      let actQ;
      if (isMasterUser) {
        if (loadMore && lastActivityDoc) {
          actQ = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), startAfter(lastActivityDoc), limit(20));
        } else {
          actQ = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(20));
        }
      } else {
        if (loadMore && lastActivityDoc) {
          actQ = query(collection(db, "audit_logs"), where("college", "==", college), orderBy("timestamp", "desc"), startAfter(lastActivityDoc), limit(20));
        } else {
          actQ = query(collection(db, "audit_logs"), where("college", "==", college), orderBy("timestamp", "desc"), limit(20));
        }
      }

      const actSnap = await getDocs(actQ);
      const newDocs = actSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      if (loadMore) {
        setPaginatedActivity(prev => [...prev, ...newDocs]);
      } else {
        setPaginatedActivity(newDocs);
      }

      if (actSnap.docs.length > 0) {
        setLastActivityDoc(actSnap.docs[actSnap.docs.length - 1]);
      }
      setHasMoreActivity(actSnap.docs.length === 20);

    } catch (err) {
      console.error("Activity Fetch Error:", err);
    } finally {
      setLoadingMoreActivity(false);
      setFetchingActivity(false);
    }
  };

  useEffect(() => {
    // 📉 Economic Pulse: Only fetch summary metrics once on initial mount
    fetchPulse();
  }, []); 

  // 🕒 Lazy Loading: Fetch heavy lists only when the corresponding tab is active
  useEffect(() => {
    if (activeTab === 'users' && users.length === 0) fetchUsers();
    if (activeTab === 'admins' && admins.length === 0) fetchUsers();
    if (activeTab === 'institutes' && institutes.length === 0) fetchInstitutes();
    if (activeTab === 'analytics' && analyticsData.registrationTrend.length === 0) fetchAnalytics();
  }, [activeTab]);

  useEffect(() => {
    let unsubE = () => {};
    let unsubF = () => {};

    if (activeTab === 'events' || activeTab === 'approvals') {
      setFetchingEvents(true);
      let eList = [];
      let fList = [];
      let eLoaded = false;
      let fLoaded = false;

      unsubE = onSnapshot(collection(db, "events"), (snapE) => {
        eList = snapE.docs.map(d => ({ id: d.id, ...d.data(), type: 'event' }));
        eLoaded = true;
        if (fLoaded) { setAllEvents([...eList, ...fList]); setFetchingEvents(false); }
      });
      unsubF = onSnapshot(collection(db, "fests"), (snapF) => {
        fList = snapF.docs.map(d => ({ id: d.id, ...d.data(), type: 'fest' }));
        fLoaded = true;
        if (eLoaded) { setAllEvents([...eList, ...fList]); setFetchingEvents(false); }
      });
    }

    return () => {
      unsubE();
      unsubF();
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'audit') {
      setFetchingAudit(true);
      const q = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
      const unsub = onSnapshot(q, (snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setAuditLogs(list);
        setFetchingAudit(false);
      }, (err) => {
        console.error("Master Audit Stream Error:", err);
        const qFallback = query(collection(db, "audit_logs"), limit(100));
        getDocs(qFallback).then(snap => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a,b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
            setAuditLogs(list);
        }).finally(() => setFetchingAudit(false));
      });
      return () => unsub();
    }
  }, [activeTab, auditRefreshKey]);

  const fetchAuditLogs = () => {
    if (fetchingAudit) return; 
    setAuditRefreshKey(prev => prev + 1);
  };

  const createAuditLog = async (action, details) => {
    try {
      await addDoc(collection(db, "audit_logs"), {
        action,
        details,
        college: JSON.parse(localStorage.getItem('user') || "{}")?.institute || "",
        performed_by: {
            uid: currentUser?.uid,
            email: currentUser?.email,
            name: currentUser?.displayName || "Master Admin"
        },
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error("Failed to write audit log:", err);
    }
  };

  const fetchAnalytics = async () => {
    setFetchingAnalytics(true);
    try {
      // 1. Fetch Registrations (Last 500 for trend)
      const regQ = query(collection(db, "registrations"), limit(500)); // Remove orderby temporarily to bypass index need
      const regSnap = await getDocs(regQ);
      const regs = regSnap.docs.map(d => {
        const data = d.data();
        let dateObj = null;
        if (data.createdAt?.toDate) dateObj = data.createdAt.toDate();
        else if (data.timestamp?.toDate) dateObj = data.timestamp.toDate();
        else dateObj = new Date(); // Fallback to now for visualization
        
        return { 
          ...data, 
          date: dateObj.toLocaleDateString(),
          timestampVal: dateObj.getTime()
        };
      }).sort((a,b) => a.timestampVal - b.timestampVal); // Sort in memory

      // Process Registration Trend
      const trendMap = {};
      regs.forEach(r => {
        trendMap[r.date] = (trendMap[r.date] || 0) + 1;
      });
      const registrationTrend = Object.keys(trendMap).map(date => ({ date, count: trendMap[date] }));

      // Process Revenue Trend
      const revMap = {};
      regs.forEach(r => {
        if (!r.date || r.paymentStatus !== 'Success') return;
        revMap[r.date] = (revMap[r.date] || 0) + (Number(r.finalPrice) || 0);
      });
      const revenueTrend = Object.keys(revMap).map(date => ({ date, revenue: revMap[date] })).reverse();

      setAnalyticsData({ registrationTrend, revenueTrend, categoryShare: [] });
    } catch (err) {
      console.error("Analytics Fetch Error:", err);
    } finally {
      setFetchingAnalytics(false);
    }
  };

  // 🛡️ Note: renderData is no longer needed for table cells as we now decrypt during fetch.
  // We keep it as a fallback for ad-hoc strings if needed.
  const renderData = (val) => {
    return val || "N/A";
  };

  const fetchUsers = async () => {
    setFetchingUsers(true);
    setError(""); 
    try {
      const getAdminRegistry = httpsCallable(functions, "getAdminUserRegistry");
      
      // Determine which role to fetch based on active tab
      const targetRole = activeTab === 'admins' ? 'admin' : 'student';
      
      const response = await getAdminRegistry({ targetRole });
      const rawList = response.data || [];
      
      // 🔐 Batch Decrypt via Secure Cloud Tunnel
      const allTokens = [];
      rawList.forEach(u => {
        if (u.name) allTokens.push(u.name);
        if (u.phone) allTokens.push(u.phone);
        if (u.institute) allTokens.push(u.institute);
      });

      await DataCipher.decryptBatch(allTokens);

      const decryptedList = rawList.map(u => ({
        ...u,
        name: DataCipher._cache.get(u.name) || u.name,
        phone: DataCipher._cache.get(u.phone) || u.phone,
        institute: DataCipher._cache.get(u.institute) || u.institute
      }));
      
      if (activeTab === 'admins') {
        setAdmins(decryptedList);
      } else {
        setUsers(decryptedList);
      }
      
    } catch (err) {
      console.error("User Fetch Error:", err);
      setError("Failed to fetch users securely: " + err.message);
    } finally {
      setFetchingUsers(false);
    }
  };

  const triggerServerSearch = async () => {
    if (!userSearchTerm.trim()) return;
    const term = userSearchTerm.trim();
    setFetchingUsers(true);
    setError("");
    setSuccess("");
    try {
      const termLower = term.toLowerCase();
      const termUpper = term.toUpperCase();
      
      const encNormal = await DataCipher.encrypt(term);
      const encLower = await DataCipher.encrypt(termLower);
      const encUpper = await DataCipher.encrypt(termUpper);
      
      const queries = [];
      
      // 1. Direct Email Match (Plaintext)
      if (term.includes('@')) {
        queries.push(query(collection(db, "users"), where("email", "==", termLower)));
      } else {
        // 2. Direct UID Match
        if (term.length === 28) {
          queries.push(doc(db, "users", term));
        }
        
        // 3. Encrypted Roll Number Match
        queries.push(query(collection(db, "users"), where("roll_no", "in", [encNormal, encLower, encUpper])));
        
        // 4. Encrypted Phone Number Match
        queries.push(query(collection(db, "users"), where("phone", "in", [encNormal, encLower, encUpper])));

        // 5. Encrypted Name Match (Exact match)
        queries.push(query(collection(db, "users"), where("name", "in", [encNormal, encLower, encUpper])));
      }
      
      let foundList = [];
      
      // Execute all queries in parallel to ensure high speed
      const results = await Promise.all(
        queries.map(async (q) => {
          if (q.path) {
            // It's a DocumentReference (UID search)
            const docSnap = await getDoc(q);
            return docSnap.exists() ? [ { id: docSnap.id, ...docSnap.data() } ] : [];
          } else {
            // It's a Collection Query
            const snap = await getDocs(q);
            return snap.docs.map(d => ({ id: d.id, ...d.data() }));
          }
        })
      );
      
      // Flatten results and remove duplicates
      results.forEach(list => {
        list.forEach(u => {
          if (!foundList.some(item => item.id === u.id)) {
            foundList.push(u);
          }
        });
      });
      
      if (foundList.length > 0) {
        // Decrypt the found users
        const decryptedList = await Promise.all(foundList.map(async u => {
          const decrypted = { ...u };
          const sensitiveFields = [
            'phone', 'roll_no', 'branch', 'year', 'bio', 
            'linkedin', 'instagram', 'job_title', 'company', 'state', 'name', 'address', 'pincode'
          ];
          await Promise.all(sensitiveFields.map(async field => {
            if (u[field]) {
              decrypted[field] = await DataCipher.decrypt(u[field]);
            }
          }));
          return decrypted;
        }));
        
        setUsers(prev => {
          // Prepend found users, avoiding duplicates
          const uniquePrev = prev.filter(p => !decryptedList.some(d => d.id === p.id));
          return [...decryptedList, ...uniquePrev];
        });
        
        setSuccess(`Found ${decryptedList.length} secure identity matches.`);
        return;
      }
      
      setError(`No match found on server for "${term}".`);
    } catch (err) {
      console.error(err);
      setError("Failed to query user on server.");
    } finally {
      setFetchingUsers(false);
    }
  };

  const handleUserSearchKeyPress = (e) => {
    if (e.key === 'Enter') {
      triggerServerSearch();
    }
  };

  const handleExportCounts = async () => {
    try {
      setLoading(true);
      setError("");
      // Ensure all states and institutes are decrypted
      const tokensToDecrypt = [];
      users.forEach(u => {
        if (u.name && !DataCipher._cache.has(u.name)) tokensToDecrypt.push(u.name);
        if (u.phone && !DataCipher._cache.has(u.phone)) tokensToDecrypt.push(u.phone);
        if (u.state && !DataCipher._cache.has(u.state)) tokensToDecrypt.push(u.state);
        if (u.institute && !DataCipher._cache.has(u.institute)) tokensToDecrypt.push(u.institute);
      });
      if (tokensToDecrypt.length > 0) {
        await DataCipher.decryptBatch([...new Set(tokensToDecrypt)]);
      }

      const stateCounts = {};
      const stateCollegeCounts = {};

      users.forEach(u => {
        const stateStr = u.state ? (DataCipher._cache.get(u.state) || u.state) : "Unknown";
        const state = stateStr.trim().toUpperCase();
        
        const collegeStr = u.institute ? (DataCipher._cache.get(u.institute) || u.institute) : "Unknown";
        const college = collegeStr.trim().toUpperCase();
        
        stateCounts[state] = (stateCounts[state] || 0) + 1;
        
        if (!stateCollegeCounts[state]) stateCollegeCounts[state] = {};
        stateCollegeCounts[state][college] = (stateCollegeCounts[state][college] || 0) + 1;
      });

      let csv = "--- STATE WISE REGISTRATIONS ---\nState,Total Registrations\n";
      Object.entries(stateCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([state, count]) => {
          csv += `"${state.replace(/"/g, '""')}",${count}\n`;
        });

      csv += "\n\n--- COLLEGE WISE REGISTRATIONS (PER STATE) ---\nState,College,Count\n";
      Object.entries(stateCollegeCounts).forEach(([state, colleges]) => {
        Object.entries(colleges)
          .sort((a, b) => b[1] - a[1])
          .forEach(([college, count]) => {
            csv += `"${state.replace(/"/g, '""')}","${college.replace(/"/g, '""')}",${count}\n`;
          });
      });

      csv += "\n\n--- USER DETAILS ---\nName,Email,Phone,State,College\n";
      users.forEach(u => {
        const name = u.name ? (DataCipher._cache.get(u.name) || u.name) : "N/A";
        const email = u.email || "N/A";
        let phone = u.phone ? (DataCipher._cache.get(u.phone) || u.phone) : "N/A";
        if (phone && phone.startsWith("+91")) phone = phone.replace("+91", "");
        const stateStr = u.state ? (DataCipher._cache.get(u.state) || u.state) : "Unknown";
        const collegeStr = u.institute ? (DataCipher._cache.get(u.institute) || u.institute) : "Unknown";
        csv += `"${name.replace(/"/g, '""')}","${email.replace(/"/g, '""')}","${phone.replace(/"/g, '""')}","${stateStr.replace(/"/g, '""')}","${collegeStr.replace(/"/g, '""')}"\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HUBVERSE_Registrations_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess("CSV Exported successfully.");
    } catch (err) {
      console.error("Export Error:", err);
      setError("Failed to export CSV.");
    } finally {
      setLoading(false);
    }
  };

  const handleManualCreateUser = async () => {
    if (!newUserManual.email || !newUserManual.name) {
      setError("Name and Email are required for identity creation.");
      return;
    }
    setLoading(true);
    try {
      await addDoc(collection(db, "users"), {
        ...newUserManual,
        createdAt: serverTimestamp(),
        is_active: true,
        source: "manual_admin_creation"
      });
      setSuccess(`Identity for ${newUserManual.email} created successfully.`);
      setShowCreateModal(false);
      setNewUserManual({ name: "", email: "", phone: "", role: "student", institute: "" });
      fetchUsers();
    } catch (err) {
      setError("Manual Creation Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExportEventCounts = async (eventId, eventTitle) => {
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      
      const regQ = query(collection(db, "registrations"), where("eventId", "==", eventId));
      const regSnap = await getDocs(regQ);
      if (regSnap.empty) {
        setError(`No registrations found for ${eventTitle}`);
        return;
      }
      
      const regs = regSnap.docs.map(d => d.data());
      const uids = [...new Set(regs.map(r => r.uid).filter(Boolean))];
      
      if (uids.length === 0) {
         setError("No valid user IDs found in registrations.");
         return;
      }

      let allUsers = [];
      for (let i = 0; i < uids.length; i += 30) {
        const chunk = uids.slice(i, i + 30);
        // Firebase in-queries require document ID or __name__ when querying by ID
        const q = query(collection(db, "users"), where("__name__", "in", chunk));
        const snap = await getDocs(q);
        allUsers.push(...snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }

      const tokensToDecrypt = [];
      allUsers.forEach(u => {
        if (u.name && !DataCipher._cache.has(u.name)) tokensToDecrypt.push(u.name);
        if (u.phone && !DataCipher._cache.has(u.phone)) tokensToDecrypt.push(u.phone);
        if (u.state && !DataCipher._cache.has(u.state)) tokensToDecrypt.push(u.state);
        if (u.institute && !DataCipher._cache.has(u.institute)) tokensToDecrypt.push(u.institute);
      });
      if (tokensToDecrypt.length > 0) {
        await DataCipher.decryptBatch([...new Set(tokensToDecrypt)]);
      }

      const stateCounts = {};
      const stateCollegeCounts = {};

      allUsers.forEach(u => {
        const stateStr = u.state ? (DataCipher._cache.get(u.state) || u.state) : "Unknown";
        const state = stateStr.trim().toUpperCase();
        
        const collegeStr = u.institute ? (DataCipher._cache.get(u.institute) || u.institute) : "Unknown";
        const college = collegeStr.trim().toUpperCase();
        
        stateCounts[state] = (stateCounts[state] || 0) + 1;
        
        if (!stateCollegeCounts[state]) stateCollegeCounts[state] = {};
        stateCollegeCounts[state][college] = (stateCollegeCounts[state][college] || 0) + 1;
      });

      let csv = `--- EVENT: ${eventTitle} ---\n`;
      csv += "--- STATE WISE REGISTRATIONS ---\nState,Total Registrations\n";
      Object.entries(stateCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([state, count]) => {
          csv += `"${state.replace(/"/g, '""')}",${count}\n`;
        });

      csv += "\n\n--- COLLEGE WISE REGISTRATIONS (PER STATE) ---\nState,College,Count\n";
      Object.entries(stateCollegeCounts).forEach(([state, colleges]) => {
        Object.entries(colleges)
          .sort((a, b) => b[1] - a[1])
          .forEach(([college, count]) => {
            csv += `"${state.replace(/"/g, '""')}","${college.replace(/"/g, '""')}",${count}\n`;
          });
      });

      csv += "\n\n--- USER DETAILS ---\nName,Email,Phone,State,College\n";
      allUsers.forEach(u => {
        const name = u.name ? (DataCipher._cache.get(u.name) || u.name) : "N/A";
        const email = u.email || "N/A";
        let phone = u.phone ? (DataCipher._cache.get(u.phone) || u.phone) : "N/A";
        if (phone && phone.startsWith("+91")) phone = phone.replace("+91", "");
        const stateStr = u.state ? (DataCipher._cache.get(u.state) || u.state) : "Unknown";
        const collegeStr = u.institute ? (DataCipher._cache.get(u.institute) || u.institute) : "Unknown";
        csv += `"${name.replace(/"/g, '""')}","${email.replace(/"/g, '""')}","${phone.replace(/"/g, '""')}","${stateStr.replace(/"/g, '""')}","${collegeStr.replace(/"/g, '""')}"\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${eventTitle.replace(/[^a-z0-9]/gi, '_')}_Stats_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess(`Exported stats for ${eventTitle}`);
    } catch (err) {
      console.error(err);
      setError("Failed to export event stats.");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllEvents = async () => {
    setFetchingEvents(true);
    try {
      const qE = query(collection(db, "events"));
      const qF = query(collection(db, "fests"));
      const [snapE, snapF] = await Promise.all([getDocs(qE), getDocs(qF)]);
      const listE = snapE.docs.map(d => ({ id: d.id, ...d.data(), type: 'event' }));
      const listF = snapF.docs.map(d => ({ id: d.id, ...d.data(), type: 'fest' }));
      setAllEvents([...listE, ...listF]);
    } catch (err) {
      console.error("Master Event Fetch Error:", err);
      setError("Failed to fetch global events.");
    } finally {
      setFetchingEvents(false);
    }
  };

  const handleUpdateEventAdmins = async (eventId, newAdmins) => {
    setLoading(true);
    try {
      await updateDoc(doc(db, "events", eventId), {
        admins: newAdmins,
        updated_at: serverTimestamp(),
        master_override: true
      });

      await createAuditLog("DELEGATE_AUTHORITY", `Updated admin list for event "${showAdminModal?.title}". New count: ${newAdmins.length}`);

      setSuccess("Delegation Updated: Admin list synchronized.");
      setAllEvents(prev => prev.map(e => e.id === eventId ? { ...e, admins: newAdmins } : e));
      setShowAdminModal(null);
    } catch (err) {
      setError("Failed to update delegation.");
    } finally {
      setLoading(false);
    }
  };

  const handleMasterDeleteEvent = async (eventId, title) => {
    if (!window.confirm(`FORCE DELETE: Are you absolutely sure you want to permanently erase "${title}"? This action is irreversible.`)) return;
    
    setLoading(true);
    try {
      const event = allEvents.find(e => e.id === eventId);
      const collectionName = event?.type === 'fest' ? 'fests' : 'events';
      
      const batch = writeBatch(db);
      batch.delete(doc(db, collectionName, eventId));
      // Optionally delete related registrations/feedback here
      await batch.commit();
      
      await createAuditLog("PURGE_EVENT", `Permanently erased event: ${title} (${eventId})`);
      
      setSuccess(`Master Action: ${title} has been purged from the platform.`);
      setAllEvents(prev => prev.filter(e => e.id !== eventId));
    } catch (err) {
      setError("Purge failed: Master authorization error.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (adminSearchQuery.length > 2) {
        performAdminSearch(adminSearchQuery);
      } else {
        setAdminSuggestions([]);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [adminSearchQuery]);

  const performAdminSearch = async (queryStr) => {
    setSearchingAdmins(true);
    try {
      const q = query(
        collection(db, "users"),
        where("role", "in", ["admin", "master"]),
        limit(20)
      );
      const snap = await getDocs(q);
      const allAdmins = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const filtered = allAdmins.filter(u => 
        u.email?.toLowerCase().includes(queryStr.toLowerCase()) || 
        u.name?.toLowerCase().includes(queryStr.toLowerCase())
      );
      setAdminSuggestions(filtered);
    } catch (err) {
      console.error("Admin Search Error:", err);
    } finally {
      setSearchingAdmins(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchEmail) return;

    setLoading(true);
    setError("");
    setSuccess("");
    setFoundUser(null);

    try {
      const q = query(collection(db, "users"), where("email", "==", searchEmail.trim()));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError("No user found with that email address.");
      } else {
        const userDoc = snap.docs[0];
        const rawData = userDoc.data();
        let phoneStr = rawData.phone || "";
        if (phoneStr && (phoneStr.startsWith("v2:") || phoneStr.startsWith("v1:") || phoneStr.startsWith("gAAAAA"))) {
          phoneStr = await DataCipher.decrypt(phoneStr);
        }
        const userData = { id: userDoc.id, ...rawData, phone: phoneStr };
        setFoundUser(userData);
        // Automatically decrypt if isolating a single user
        handleViewProfile(userData);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to query user. Ensure you have Admin privileges.");
    } finally {
      setLoading(false);
    }
  };

  const handleViewProfile = async (u) => {
    if (decryptedProfiles[u.id]) {
      setExpandedUserId(expandedUserId === u.id ? null : u.id);
      return;
    }

    setLoading(true);
    try {
      const sensitiveFields = [
        'phone', 'roll_no', 'branch', 'year', 'bio', 
        'linkedin', 'instagram', 'job_title', 'company', 'state', 'name', 'address', 'pincode'
      ];
      
      const decrypted = { ...u };
      await Promise.all(sensitiveFields.map(async field => {
        if (u[field]) {
          decrypted[field] = await DataCipher.decrypt(u[field]);
        }
      }));

      setDecryptedProfiles(prev => ({ ...prev, [u.id]: decrypted }));
      setExpandedUserId(u.id);

      // Fetch registrations for this user
      const regQ = query(collection(db, "registrations"), where("uid", "==", u.id));
      const regSnap = await getDocs(regQ);
      const regs = regSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // Calculate Lifetime Spend
      const totalSpend = regs.reduce((sum, reg) => sum + (Number(reg.finalPrice) || 0), 0);
      
      setUserRegistrations(prev => ({ 
        ...prev, 
        [u.id]: {
          list: regs,
          totalSpend: totalSpend
        } 
      }));

    } catch (err) {
      console.error("Decryption Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateField = (uid, field, val) => {
    setDecryptedProfiles(prev => ({
      ...prev,
      [uid]: { ...prev[uid], [field]: val }
    }));
  };

  const handleSaveProfile = async (uid) => {
    const data = decryptedProfiles[uid];
    if (!data) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const sensitiveFields = [
        'phone', 'roll_no', 'branch', 'year', 'bio', 
        'linkedin', 'instagram', 'job_title', 'company', 'state', 'address', 'pincode'
      ];
      
      const toSave = { ...data };
      delete toSave.id;

      await Promise.all(sensitiveFields.map(async field => {
        if (toSave[field]) {
          toSave[field] = await DataCipher.encrypt(toSave[field]);
        }
      }));

      await updateDoc(doc(db, "users", uid), toSave);
      setSuccess("Master Audit: Profile updated successfully.");
      setEditingUserId(null);
      setUsers(prev => prev.map(u => u.id === uid ? { ...u, ...toSave } : u));
    } catch (err) {
      console.error(err);
      setError("Authorization Failure: Could not save profile changes.");
    } finally {
      setLoading(false);
    }
  };

  const saveGstConfig = async () => {
    setSavingGst(true);
    try {
      await setDoc(doc(db, "metadata", "global_config"), {
        platform_gst: globalGst,
        updated_at: serverTimestamp(),
        updated_by: currentUser?.uid || "system"
      }, { merge: true });
      setSuccess("Financial Governance: GST configuration updated successfully.");
    } catch (err) {
      console.error(err);
      setError("Failed to update GST configuration.");
    } finally {
      setSavingGst(false);
    }
  };




  const toggleRole = async (u) => {
    if (!u) return;
    
    // UI Validation overrides
    if (u.role === 'master' || u.role === 'superadmin') {
      setError("Cannot modify Master or Super Admin accounts.");
      return;
    }
    
    if (currentUser?.uid === u.id || localUser?.uid === u.id) {
      setError("You cannot modify your own role.");
      return;
    }

    const newRole = u.role === 'admin' ? 'USER' : 'admin';
    const actionText = newRole === 'admin' ? "promote this user to Admin" : "demote this Admin to User";
    
    if (!window.confirm(`Are you sure you want to ${actionText}?`)) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const updateUserRoleFn = httpsCallable(functions, "updateUserRole");
      await updateUserRoleFn({ uid: u.id, newRole });
      
      if (foundUser && foundUser.id === u.id) {
        setFoundUser(prev => ({ ...prev, role: newRole }));
      }
      
      if (newRole === 'admin') {
        // Move from users to admins
        setUsers(prev => prev.filter(user => user.id !== u.id));
        setAdmins(prev => [{ ...u, role: newRole }, ...prev]);
      } else {
        // Move from admins to users
        setAdmins(prev => prev.filter(user => user.id !== u.id));
        setUsers(prev => [{ ...u, role: newRole }, ...prev]);
      }
      
      setSuccess(`${u.name || 'User'} successfully ${newRole === 'admin' ? 'promoted to Admin' : 'demoted to User'}.`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to update role. You may not have authorization.");
    } finally {
      setLoading(false);
    }
  };

  const handleBanUser = async (u) => {
    if (!u) return;
    if (u.role === 'master') {
      alert("Grand Masters cannot be banned.");
      return;
    }

    const isBanned = u.banned === true;
    if (!window.confirm(`Are you sure you want to ${isBanned ? 'unban' : 'ban'} ${u.name || 'this user'}?`)) return;

    setLoading(true);
    try {
      await updateDoc(doc(db, "users", u.id), { 
        banned: !isBanned,
        updatedAt: serverTimestamp()
      });
      
      setUsers(prev => prev.map(user => user.id === u.id ? { ...user, banned: !isBanned } : user));
      setSuccess(`User ${u.name || u.email} has been ${!isBanned ? 'banned' : 'unbanned'}.`);
      
      await createAuditLog("USER_BAN_TOGGLE", { 
        target_uid: u.id, 
        target_email: u.email,
        new_status: !isBanned ? "BANNED" : "ACTIVE"
      });
    } catch (err) {
      console.error(err);
      setError("Failed to update ban status.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!u) return;
    if (u.role === 'master' || u.role === 'admin') {
      alert("Administrative accounts cannot be deleted directly. Demote them first.");
      return;
    }

    if (!window.confirm(`CRITICAL ACTION: Are you sure you want to PERMANENTLY DELETE ${u.name || u.email}? This cannot be undone.`)) return;

    setLoading(true);
    try {
      await deleteDoc(doc(db, "users", u.id));
      setUsers(prev => prev.filter(user => user.id !== u.id));
      setSuccess("Identity purged from central registry.");
      setExpandedUserId(null);

      await createAuditLog("USER_DELETE", { 
        target_uid: u.id, 
        target_email: u.email
      });
    } catch (err) {
      console.error(err);
      setError("Failed to delete identity.");
    } finally {
      setLoading(false);
    }
  };

  const syncInstitutes = async () => {
    if (!window.confirm("This will overwrite/update institute configurations in the database. Continue?")) return;
    
    setFetchingInst(true);
    setError("");
    setSuccess("");
    console.log("🚀 Starting Sync Process...");
    
    try {
      // 1. Sync University Master Rules (JNTUH, OU)
      console.log("📦 Syncing University Master Rules...");
      const masterBatch = writeBatch(db);
      Object.keys(PATTERNS).forEach((univ, index) => {
        const univId = (index + 1).toString();
        const univRef = doc(db, "institutes", univId);
        masterBatch.set(univRef, {
          name: `${univ} Master Configuration`,
          patterns: {
            student_id: PATTERNS[univ].regex.source,
            branch_extractor: univ === "JNTUH" ? "^\\\\d{2}[A-Z\\\\d]{4}([A-Z\\\\d]{2})" : "^\\\\d{6}(\\\\d{3})",
            lateral_entry_marker: univ === "JNTUH" ? "075A" : "9"
          },
          branch_mapping: univ === "JNTUH" ? {
            ...JNTUH_BRANCHES,
            "66": "CSD",
            "67": "CSM",
            "69": "CSG"
          } : {
            "732": "Civil Engineering",
            "733": "Computer Science",
            "734": "Electrical Engineering",
            "735": "ECE",
            "736": "Mechanical Engineering",
            "737": "IT",
            "802": "Chemical Engineering"
          },
          join_year_offset: 2000,
          max_study_years: 4,
          last_synced: serverTimestamp()
        }, { merge: true });
      });
      await masterBatch.commit();
      console.log("✅ Master Rules Synced.");

      // 2. Sync Individual Colleges in Chunks of 50
      const CHUNK_SIZE = 50;
      const collegesSorted = [...COLLEGES].sort((a, b) => a.name.localeCompare(b.name));
      const totalColleges = collegesSorted.length;
      console.log(`📦 Syncing ${totalColleges} colleges in chunks...`);

      for (let i = 0; i < totalColleges; i += CHUNK_SIZE) {
        const chunkBatch = writeBatch(db);
        const chunk = collegesSorted.slice(i, i + CHUNK_SIZE);
        
        chunk.forEach((college, chunkIdx) => {
          const globalIdx = i + chunkIdx + 10; // Start colleges from #10 to leave 1-9 for Universities
          const collegeRef = doc(db, "institutes", globalIdx.toString());
          chunkBatch.set(collegeRef, {
            name: college.name,
            short: college.short,
            type: college.type,
            code: college.code, // Keep the official code inside
            last_synced: serverTimestamp()
          }, { merge: true });
        });

        await chunkBatch.commit();
        console.log(`💠 Chunk ${Math.floor(i/CHUNK_SIZE) + 1} synced (${i + chunk.length}/${totalColleges})`);
      }

      setSuccess(`Successfully synced all ${totalColleges} institutes to Firestore!`);
      fetchInstitutes();
    } catch (err) {
      console.error("❌ Sync Failure:", err);
      setError("Sync Error: " + (err.code || err.message));
    } finally {
      setFetchingInst(false);
    }
  };

  const handleAddInstitute = async (e) => {
    e.preventDefault();
    if (!newInst.name || !newInst.code) return alert("Name and Code are required.");
    
    setFetchingInst(true);
    try {
      // Get current max ID to assign next sequential ID
      const q = query(collection(db, "institutes"));
      const snap = await getDocs(q);
      const nextId = (snap.size + 1).toString();

      const instRef = doc(db, "institutes", nextId);
      await setDoc(instRef, {
        ...newInst,
        last_synced: serverTimestamp()
      });

      setSuccess(`Successfully added ${newInst.name}!`);
      setNewInst({ name: "", code: "", short: "", type: "JNTUH" });
      setShowAddForm(false);
      fetchInstitutes();
    } catch (err) {
      console.error(err);
      setError("Failed to add institute: " + err.message);
    } finally {
      setFetchingInst(false);
    }
  };

  const toggleExpand = (inst) => {
    if (expandedRow === inst.id) {
      setExpandedRow(null);
      setEditingData([]);
    } else {
      const sorted = Object.entries(inst.branch_mapping || {})
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([code, name]) => ({ code, name }));
      setEditingData(sorted);
      setExpandedRow(inst.id);
    }
  };

  const handleUpdateBranches = async (instId) => {
    setFetchingInst(true);
    try {
      const branchObj = {};
      editingData.forEach(row => {
        if (row.code.trim() && row.name.trim()) {
          branchObj[row.code.trim()] = row.name.trim();
        }
      });

      const instRef = doc(db, "institutes", instId);
      await updateDoc(instRef, {
        branch_mapping: branchObj,
        last_synced: serverTimestamp()
      });
      setSuccess(`Updated branches successfully!`);
      setExpandedRow(null);
      fetchInstitutes();
    } catch (err) {
      console.error(err);
      setError("Failed to update: " + err.message);
    } finally {
      setFetchingInst(false);
    }
  };

  const updateBranchRow = (idx, field, val) => {
    setEditingData(prev => prev.map((row, i) => 
      i === idx ? { ...row, [field]: val } : row
    ));
  };

  const removeBranchRow = (idx) => {
    setEditingData(prev => prev.filter((_, i) => i !== idx));
  };

  const addBranchRow = () => {
    setEditingData(prev => [...prev, { code: "", name: "" }]);
  };

  const fetchInstitutes = async () => {
    setFetchingInst(true);
    try {
      const q = query(collection(db, "institutes"));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setInstitutes(list);
    } catch (err) {
      console.error("Failed to fetch institutes:", err);
    } finally {
      setFetchingInst(false);
    }
  };

  const fetchFeedback = async () => {
    setFetchingFeedback(true);
    try {
      const q = query(collection(db, "platform_feedback"), limit(50));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
      setFeedbackList(list);
    } catch (err) {
      console.error("Failed to fetch feedback:", err);
    } finally {
      setFetchingFeedback(false);
    }
  };

  useEffect(() => {
    fetchInstitutes();
  }, []);

  useEffect(() => {
    if (activeTab === 'feedback') {
      fetchFeedback();
    }
  }, [activeTab]);

  useEffect(() => {
    if (showAddForm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [showAddForm]);

  // ── QR SCANNER STATE ──
  const [showQRScanner, setShowQRScanner] = React.useState(false);
  const [qrStatus, setQrStatus]           = React.useState('');
  const videoRef   = React.useRef(null);
  const canvasRef  = React.useRef(null);
  const streamRef  = React.useRef(null);
  const rafRef     = React.useRef(null);

  const stopQRScanner = React.useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setShowQRScanner(false);
    setQrStatus('');
  }, []);

  const scanFrame = React.useCallback(() => {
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
    } catch (e) {}
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopQRScanner]);

  const startQRScanner = React.useCallback(async () => {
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
    } catch (err) {
      setQrStatus('Camera access denied — please allow camera permission');
    }
  }, [scanFrame]);

  // ── Action cards for the Figma landing panel ──
  const actionCards = [
    { icon: ICON_HOST_ACT, title: 'Host an Event',  sub: 'Launch new technical events',  cta: 'Get Started',  path: '/host/create',  onCard: null           },
    { icon: ICON_QR,       title: 'QR Scanner',     sub: 'Verify attendees instantly',   cta: 'Open Scanner', path: null,            onCard: startQRScanner },
    { icon: ICON_TRANSACT, title: 'Transactions',   sub: 'Track payment analytics',      cta: 'View All',     path: '/transactions', onCard: null           },
    { icon: ICON_QR,       title: 'Hub',            sub: "Generate Links and QR codes",  cta: 'Create',       path: '/hub',          onCard: null           },
  ];

  const quickLinks = [
    { icon: ICON_ANALYTICS, label: 'Analytics', path: '/master/api'    },
    { icon: ICON_SETTINGS,  label: 'Settings',  path: '/master/console'},
  ];

  const statCards = [
    { icon: ICON_EVENTS,   label: 'Active Events',   value: dashLoading ? '...' : dashStats.activeEvents },
    { icon: ICON_USERS_IC, label: 'Registrations',   value: dashLoading ? '...' : dashStats.registrations.toLocaleString() },
    { icon: ICON_REVENUE,  label: 'Revenue',         value: dashLoading ? '...' : dashStats.revenue },
    { icon: ICON_CHECKIN,  label: 'Check-ins Today', value: dashLoading ? '...' : dashStats.checkinsToday },
  ];

  // recentActivity comes straight from Firestore now — no fabricated demo
  // entries. An empty list renders a genuine "no activity yet" state below
  // instead of fake rows that looked identical to real audit events.

  return (
    <div className="topnav-layout">
      {/* ════════ LEVEL 1 TOP NAVIGATION BAR ════════ */}
      <header className="topnav-level1">
        <div className="topnav-brand" onClick={() => { setActiveGroup('dashboard'); setActiveTab('pulse'); }}>
          <img src={HubverseLogo} alt="Hubverse" className="topnav-brand-logo" />
          <span className="topnav-brand-wordmark">HUBVERSE</span>
        </div>

        {/* Primary Group Tabs */}
        <nav className="topnav-primary-menu">
          <button className={`topnav-primary-item ${activeGroup === 'dashboard' ? 'active' : ''}`} onClick={() => { setActiveGroup('dashboard'); setActiveTab('pulse'); }}>Dashboard</button>
          <button className={`topnav-primary-item ${activeGroup === 'events' ? 'active' : ''}`} onClick={() => { setActiveGroup('events'); setActiveTab('events'); }}>Events</button>
          <button className={`topnav-primary-item ${activeGroup === 'academic' ? 'active' : ''}`} onClick={() => { setActiveGroup('academic'); setActiveTab('academic'); }}>Academic</button>
          <button className={`topnav-primary-item ${activeGroup === 'users' ? 'active' : ''}`} onClick={() => { setActiveGroup('users'); setActiveTab('users'); }}>Users</button>
          <button className={`topnav-primary-item ${activeGroup === 'analytics' ? 'active' : ''}`} onClick={() => { setActiveGroup('analytics'); setActiveTab('analytics'); }}>Analytics</button>
          <button className={`topnav-primary-item ${activeGroup === 'platform' ? 'active' : ''}`} onClick={() => { setActiveGroup('platform'); setActiveTab('institutes'); }}>Platform</button>
        </nav>

        {/* Top Right Actions */}
        <div className="ah-nav-actions" ref={navActionsRef}>
          {/* Quick Create Menu */}
          <div className="ah-nav-action-wrap">
            <button
              type="button"
              className={`ah-quick-create-btn ${openMenu === 'create' ? 'active' : ''}`}
              aria-label="Create Menu"
              aria-expanded={openMenu === 'create'}
              onClick={() => setOpenMenu(openMenu === 'create' ? null : 'create')}
            >
              <div className="ah-qc-left">
                <Shield size={18} strokeWidth={2.5} className="ah-qc-icon" />
                <span>Actions</span>
              </div>
              <ChevronDown size={16} strokeWidth={2.5} className={`ah-qc-chevron ${openMenu === 'create' ? 'open' : ''}`} />
            </button>
            {openMenu === 'create' && (
              <div className="ah-quick-create-dropdown">
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); navigate('/host/create'); }}>
                  <Plus size={18} strokeWidth={2} />
                  <span>Create Event</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); navigate('/host/manage'); }}>
                  <QrCode size={18} strokeWidth={2} />
                  <span>Scan QR Checkin</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); setActiveGroup('users'); setActiveTab('users'); }}>
                  <Users size={18} strokeWidth={2} />
                  <span>Manage Users</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); navigate('/transactions'); }}>
                  <Receipt size={18} strokeWidth={2} />
                  <span>Transactions</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); setActiveGroup('academic'); setActiveTab('academic'); }}>
                  <CalendarClock size={18} strokeWidth={2} />
                  <span>Time Table</span>
                </div>
              </div>
            )}
          </div>

          {/* Search */}
          <div className="ah-nav-action-wrap">
            <button
              type="button"
              className="ah-nav-icon-btn"
              aria-label="Search activity"
              aria-expanded={openMenu === 'search'}
              onClick={() => setOpenMenu(openMenu === 'search' ? null : 'search')}
            >
              <NavSearchIcon className="ah-nav-icon" />
            </button>
            {openMenu === 'search' && (
              <div className="ah-nav-search-box">
                <input
                  autoFocus
                  value={navSearch}
                  onChange={e => setNavSearch(e.target.value)}
                  placeholder="Search activity…"
                />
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
              <NavBellIcon className="ah-nav-icon" />
              <span className="ah-nav-dot" />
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
              aria-label="Account menu"
              aria-expanded={openMenu === 'profile'}
              onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
            >
              <NavProfileIcon className="ah-nav-icon ah-nav-icon--profile" />
            </button>
            {openMenu === 'profile' && (
              <div className="ah-nav-dropdown">
                <p className="ah-nav-dropdown-email">{currentUser?.email || 'admin@hubverse.in'}</p>
                <button className="ah-nav-dropdown-logout" onClick={handleLogout}>Log Out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ════════ LEVEL 2 SECONDARY SUB-NAVIGATION BAR ════════ */}
      {activeGroup !== 'dashboard' && activeGroup !== 'academic' && (
        <div className="topnav-level2">
        {activeGroup === 'events' && (
          <>
            <button className={`topnav-sub-item ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>Platform Events</button>
            <button className={`topnav-sub-item ${activeTab === 'approvals' ? 'active' : ''}`} onClick={() => setActiveTab('approvals')}>Sub-Event Approvals</button>
            <button className="topnav-sub-item" onClick={() => navigate('/superadmin/host/manage')}>Host Operations</button>
            <button className="topnav-sub-item" onClick={() => navigate('/transactions')}>Transactions</button>
          </>
        )}



        {activeGroup === 'users' && (
          <>
            <button className={`topnav-sub-item ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>User Registry</button>
            <button className={`topnav-sub-item ${activeTab === 'admins' ? 'active' : ''}`} onClick={() => setActiveTab('admins')}>Host Accounts</button>
          </>
        )}

        {activeGroup === 'analytics' && (
          <>
            <button className={`topnav-sub-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>Master Analytics</button>
            <button className={`topnav-sub-item ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>Audit Logs</button>
          </>
        )}

        {activeGroup === 'platform' && (
          <>
            <button className={`topnav-sub-item ${activeTab === 'institutes' ? 'active' : ''}`} onClick={() => setActiveTab('institutes')}>Institute Registry</button>
              <button className={`topnav-sub-item ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>Audit Logs</button>
              <button className={`topnav-sub-item ${activeTab === 'rules' ? 'active' : ''}`} onClick={() => setActiveTab('rules')}>Master Rules</button>
              <button className={`topnav-sub-item ${activeTab === 'feedback' ? 'active' : ''}`} onClick={() => setActiveTab('feedback')}>Platform Feedback</button>
            </>
          )}
        </div>
      )}

      {/* ════════ DASHBOARD FULL WIDTH PAGE ════════ */}
      {activeTab === 'pulse' && (
        <div className="ah-page">
          {/* Ambient blobs */}
          <div className="ah-blob ah-blob-1" /><div className="ah-blob ah-blob-2" />
          <div className="ah-blob ah-blob-3" /><div className="ah-blob ah-blob-4" />
          <div className="ah-blob ah-blob-5" />

          <div className="ah-body">
            {/* ── PAGE HEADER ── */}
            <header className="ah-header">
              <div className="ah-eyebrow">
                <div className="ah-eyebrow-dot" />
                <span className="ah-eyebrow-text">Dashboard</span>
              </div>
              <h1 className="ah-title">Super Admin Portal</h1>
              <p className="ah-subtitle">Manage your events and operations</p>
            </header>

            {/* ── STAT CARDS ── */}
            {/* Note: trend badges were removed — they were hardcoded percentages
                (12%/18%/23%/8%) that never reflected real data. Re-add once we
                store a daily snapshot to diff against. */}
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
                  <button className="ah-view-all" onClick={() => { setShowAllActivityModal(true); fetchActivityBatch(false); }}>VIEW ALL</button>
                </div>
                <div className="ah-activity-list">
                  {(() => {
                    const isMaster = (JSON.parse(localStorage.getItem('user') || "{}")?.role === 'master');
                    const myActivities = isMaster ? recentActivity.filter(isMyAdminActivity) : recentActivity;
                    const listToShow = navSearch
                      ? myActivities.filter(item =>
                          item.action?.toLowerCase().includes(navSearch.toLowerCase()) ||
                          (typeof item.details === 'string' && item.details.toLowerCase().includes(navSearch.toLowerCase()))
                        )
                      : myActivities.slice(0, 5);

                    if (listToShow.length === 0) {
                      return (
                        <p style={{textAlign:'center',color:'rgba(26,26,26,0.4)',padding:'40px 0'}}>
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
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px'}}>
                                <p className="ah-activity-title">{meta.title}</p>
                                <p className="ah-activity-time" style={{margin: 0, fontSize: '11px', color: 'rgba(26,26,26,0.5)'}}>
                                    {item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp)}
                                </p>
                            </div>
                            <p className="ah-activity-desc">{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>
                            {item.performed_by?.email && (
                                <p style={{fontSize: '11px', color: 'rgba(26,26,26,0.6)', marginTop: '4px', fontStyle: 'italic'}}>
                                    Action by: {item.performed_by.email}
                                </p>
                            )}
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
                <div className="ah-sidebar-card ah-sidebar-card--glass">
                  <h3 className="ah-sidebar-title">Transaction Overview</h3>
                  <div className="ah-tx-list">
                    <div className="ah-tx-item">
                      <div className="ah-tx-left">
                        <div className="ah-tx-dot ah-tx-dot--rev" />
                        <span className="ah-tx-label">REVENUE</span>
                      </div>
                      <span className="ah-tx-value">{txOverview.revenue}</span>
                    </div>
                    <div className="ah-tx-item">
                      <div className="ah-tx-left">
                        <div className="ah-tx-dot ah-tx-dot--exp" />
                        <span className="ah-tx-label">EXPENSES</span>
                      </div>
                      <span className="ah-tx-value">{txOverview.expenses}</span>
                    </div>
                    <div className="ah-tx-item">
                      <div className="ah-tx-left">
                        <div className="ah-tx-dot ah-tx-dot--net" />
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
        </div>
      )}
      {/* ════════ PAGE CONTENT ════════ */}
      {activeTab !== 'pulse' && (
      <div className="topnav-content-container">

      {activeTab === 'feedback' && (
        <div style={{ padding: '24px' }}>
          {/* Feedback UI */}
        </div>
      )}

      {activeTab === 'academic' && (
        <AcademicManagement />
      )}

      {activeTab === 'approvals' && (
        <div className="admin-users-section">
          <div className="admin-search-container">
            <h2 className="admin-title" style={{fontSize: '20px'}}>Pending Sub-Event Requests</h2>
            <button className="refresh-btn" onClick={fetchAllEvents} disabled={fetchingEvents}>
              {fetchingEvents ? "..." : "↺ Refresh"}
            </button>
          </div>
          
          {allEvents.filter(e => e.status === 'pending_approval').length === 0 ? (
            <div style={{padding: '40px', textAlign: 'center', color: 'var(--host-text-muted)'}}>No pending approval requests.</div>
          ) : (
            <div className="institutes-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Sub-Event</th>
                    <th>Requested By</th>
                    <th>Parent Fest ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allEvents.filter(e => e.status === 'pending_approval').map(ev => (
                    <tr key={ev.id}>
                      <td>
                        <div className="user-cell">
                          <img src={ev.poster || ev.posterUrl || ev.imageUrl || ev.banner_url || ev.image || "https://images.unsplash.com/photo-1503428593586-e225b39bddfe"} alt="" style={{borderRadius: '8px', width: '60px', height: '35px', objectFit: 'cover'}} />
                          <div>
                            <div className="u-name">{ev.title}</div>
                            <div className="u-email">{ev.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="host-info">
                          <div style={{fontSize: '11px', fontWeight: '800'}}>{ev.createdBy?.slice(0, 8)}...</div>
                        </div>
                      </td>
                      <td>
                        <div style={{fontSize: '11px'}}>{ev.parentEventId}</div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="view-btn" style={{ background: '#0B4A12', color: 'white' }} onClick={async () => {
                            if (window.confirm('Approve this sub-event?')) {
                                await updateDoc(doc(db, "events", ev.id), { status: 'approved' });
                                setAllEvents(prev => prev.map(e => e.id === ev.id ? { ...e, status: 'approved' } : e));
                                createAuditLog('EVENT_APPROVED', `Approved sub-event request for: ${ev.title} (${ev.id})`);
                            }
                          }}>Approve</button>
                          <button className="view-btn demote" onClick={async () => {
                            if (window.confirm('Reject this sub-event?')) {
                                await updateDoc(doc(db, "events", ev.id), { status: 'rejected' });
                                setAllEvents(prev => prev.map(e => e.id === ev.id ? { ...e, status: 'rejected' } : e));
                                createAuditLog('EVENT_REJECTED', `Rejected sub-event request for: ${ev.title} (${ev.id})`);
                            }
                          }}>Reject</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'events' && (
        <div className="admin-users-section">
          <div className="admin-search-container">
              <h2 className="admin-title" style={{fontSize: '20px'}}>Global Event Registry</h2>
              <button className="refresh-btn" onClick={fetchAllEvents} disabled={fetchingEvents}>
                {fetchingEvents ? "..." : "↺ Refresh"}
              </button>
          </div>

          <div className="institutes-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Event Identity</th>
                  <th>Host Context</th>
                  <th>Status</th>
                  <th>Delegates</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <div className="user-cell">
                        <img src={ev.poster || ev.posterUrl || ev.imageUrl || ev.banner_url || ev.image || "https://images.unsplash.com/photo-1503428593586-e225b39bddfe"} alt="" style={{borderRadius: '8px', width: '60px', height: '35px', objectFit: 'cover'}} />
                        <div>
                          <div className="u-name">{ev.title}</div>
                          <div className="u-email">{ev.id}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="host-info">
                        <div style={{fontSize: '10px', opacity: 0.6}}>Host UID:</div>
                        <div style={{fontSize: '11px', fontWeight: '800'}}>{ev.hostUid?.slice(0, 8)}...</div>
                      </div>
                    </td>
                    <td>
                      <span className={`role-badge ${ev.registrationOpen ? 'admin' : 'student'}`}>
                        {ev.registrationOpen ? 'OPEN' : 'CLOSED'}
                      </span>
                    </td>
                    <td>
                        <button className="view-btn" onClick={() => setShowAdminModal(ev)} style={{background: 'rgba(59, 130, 246, 0.1)', color: 'var(--api-blue)'}}>
                            {ev.admins?.length || 0} Admins
                        </button>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="view-btn" style={{ background: '#0B4A12', color: 'white' }} onClick={() => window.location.href = `/host/attendance/${ev.id}`}>Attendance</button>
                        {(localUser?.role === 'master' || ev.hostUid === (currentUser?.uid || localUser?.uid)) && (
                            <button className="view-btn" onClick={() => window.location.href = `/superadmin/host/manage/${ev.id}`}>Master Edit</button>
                        )}
                        <button className="view-btn" style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.5)' }} onClick={() => handleExportEventCounts(ev.id, ev.title)}>Export CSV</button>
                        {(localUser?.role === 'master' || ev.hostUid === (currentUser?.uid || localUser?.uid)) && (
                            <button className="view-btn demote" onClick={() => handleMasterDeleteEvent(ev.id, ev.title)}>Purge</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="admin-users-section">
          <div className="admin-search-container">
              <h2 className="admin-title" style={{fontSize: '20px'}}>Master Audit Ledger</h2>
              <button className="refresh-btn" onClick={fetchAuditLogs} disabled={fetchingAudit}>
                {fetchingAudit ? "..." : "↺ Refresh"}
              </button>
          </div>

          <div className="institutes-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Performed By</th>
                  <th>Action</th>
                  <th>Audit Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <div style={{fontSize: '11px', fontWeight: '800', opacity: 0.6}}>
                        {log.timestamp?.toDate().toLocaleString() || "Syncing..."}
                      </div>
                    </td>
                    <td>
                      <div className="host-info">
                        <div style={{fontSize: '12px', fontWeight: '800'}}>{log.performed_by?.name || "System"}</div>
                        <div style={{fontSize: '10px', opacity: 0.6}}>{log.performed_by?.email}</div>
                      </div>
                    </td>
                    <td>
                      <span className={`role-badge ${log.action === 'PURGE_EVENT' || log.action === 'EVENT_DELETED' ? 'student' : 'admin'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <div className="audit-detail-cell" style={{fontSize: '12px', lineHeight: '1.4', maxWidth: '350px'}}>
                        {typeof log.details === 'string' && log.details.includes('(') ? (
                          <>
                            <span style={{opacity: 0.7}}>{log.details.split(':')[0]}: </span>
                            <span style={{fontWeight: '800', color: 'var(--api-blue)'}}>
                              {log.details.split(':')[1]?.split('(')[0]}
                            </span>
                            <div style={{fontSize: '10px', opacity: 0.5, marginTop: '4px', fontFamily: 'monospace'}}>
                              ID: {log.details.split('(')[1]?.replace(')', '')}
                            </div>
                          </>
                        ) : (
                          <span style={{fontWeight: '600'}}>
                            {typeof log.details === 'string' ? log.details : JSON.stringify(log.details)}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {auditLogs.length === 0 && !fetchingAudit && (
              <div style={{textAlign: 'center', padding: '60px', opacity: 0.5}}>
                <div style={{fontSize: '32px', marginBottom: '10px'}}>🔍</div>
                <p>No audit records found. Any new admin actions will appear here in real-time.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {['users', 'admins'].includes(activeTab) && (() => {
        const baseList = activeTab === 'admins' ? admins : users;
        // Derive Institute counts dynamically
        const instSummary = {}; // key -> { name, count }
        baseList.forEach(u => {
          const raw = (u.institute || "Unknown").trim();
          const key = raw.toUpperCase();
          if (!instSummary[key]) {
            instSummary[key] = { name: raw, count: 0 };
          }
          instSummary[key].count++;
        });

        // Compute filtered list
        let filteredUsers = baseList;
        
        if (userSearchTerm.trim()) {
          const lowerTerm = userSearchTerm.toLowerCase();
          filteredUsers = filteredUsers.filter(u => 
            (u.name && u.name.toLowerCase().includes(lowerTerm)) ||
            (u.email && u.email.toLowerCase().includes(lowerTerm)) ||
            (u.roll_no && u.roll_no.toLowerCase().includes(lowerTerm)) ||
            (u.phone && u.phone.toLowerCase().includes(lowerTerm)) ||
            (decryptedProfiles[u.id]?.roll_no && decryptedProfiles[u.id].roll_no.toLowerCase().includes(lowerTerm))
          );
        }

        if (selectedInstFilter !== "ALL") {
          filteredUsers = filteredUsers.filter(u => (u.institute || "Unknown").trim().toUpperCase() === selectedInstFilter.toUpperCase());
        }

        // Use foundUser if it exists from precise search (legacy), else use filtered
        const displayUsers = foundUser ? [foundUser] : filteredUsers;

        return (
        <div className="admin-users-section">
          <div className="users-toolbar-glass light-pill">
            <div className="users-search-box">
              <Search size={18} color="#8a5a44" className="search-icon" style={{ cursor: 'pointer', position: 'absolute', left: '15px' }} onClick={triggerServerSearch} title="Click to search server" />
              <input 
                type="text" 
                placeholder="Search by name, email, or roll" 
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                onKeyDown={handleUserSearchKeyPress}
              />
            </div>
            
            <select 
              className="users-filter-dropdown" 
              value={selectedInstFilter} 
              onChange={(e) => setSelectedInstFilter(e.target.value)}
            >
              <option value="ALL">All Institutes</option>
              {Object.entries(instSummary)
                .sort((a,b) => b[1].count - a[1].count)
                .map(([key, data]) => (
                <option key={key} value={key}>{data.name} ({data.count})</option>
              ))}
            </select>

            <button type="button" className="refresh-btn-icon" onClick={fetchUsers} disabled={fetchingUsers} title="Refresh Users">
              {fetchingUsers ? "..." : <RotateCw size={18} color="#8a5a44" />}
            </button>

            <div className="view-mode-toggles">
               <button 
                 className={`view-toggle-btn ${userViewMode === 'grid' ? 'active' : ''}`} 
                 onClick={() => setUserViewMode('grid')}
               >
                 <LayoutGrid size={18} />
               </button>
               <button 
                 className={`view-toggle-btn ${userViewMode === 'list' ? 'active' : ''}`} 
                 onClick={() => setUserViewMode('list')}
               >
                 <List size={18} />
               </button>
            </div>

            <button type="button" className="add-user-btn" onClick={() => setShowCreateModal(true)}>
              <UserPlus size={18} /> Add User
            </button>
          </div>

          <div style={{display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '20px'}}>
              <div className="role-badge admin" style={{background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#888'}}>
                {displayUsers.length} Identities
              </div>
          </div>

          {error && <div className="admin-error">{error}</div>}
          {success && <div className="admin-error" style={{background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e'}}>{success}</div>}

          {userViewMode === 'list' ? (
          <div className="institutes-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Identity</th>
                  <th>Contact</th>
                  <th>Institute</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayUsers.length > 0 ? (
                  displayUsers.map((u) => (
                    <React.Fragment key={u.id}>
                      <tr className={expandedUserId === u.id ? "active-row" : ""}>
                        <td>
                          <div className="user-cell">
                            <img src={u.google_picture || u.picture || "https://ui-avatars.com/api/?name=User"} alt="" />
                            <div>
                              <div className="u-name">{u.name || "Unnamed"}</div>
                              <div className="u-email">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="truncate-cell">{u.phone || "No Phone"}</td>
                        <td className="truncate-cell">{u.institute || "N/A"}</td>
                        <td>
                          <span className={`role-badge ${u.role?.toLowerCase()}`}>
                            {u.role?.toLowerCase() === 'master' ? 'Grand Master' : 
                             u.role?.toLowerCase() === 'superadmin' ? 'Super Admin' :
                             u.role?.toLowerCase() === 'admin' ? 'Admin' : 'Student'}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="view-btn" onClick={() => handleViewProfile(u)}>
                              {expandedUserId === u.id ? "Close" : "View Full Profile"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedUserId === u.id && (
                        <tr className="profile-detail-row">
                          <td colSpan="5">
                            <div className="profile-detail-panel">
                              <div className="detail-grid">
                                <div className="detail-group">
                                  <label>Full Name</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.name || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'name', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.name || u.name}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>State / Region</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.state || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'state', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.state || "Not set"}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>Roll Number / ID</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.roll_no || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'roll_no', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.roll_no || "N/A"}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>Branch & Year</label>
                                  {editingUserId === u.id ? (
                                    <div style={{display: 'flex', gap: '10px'}}>
                                      <input 
                                        className="edit-input"
                                        value={decryptedProfiles[u.id]?.branch || ""} 
                                        onChange={(e) => handleUpdateField(u.id, 'branch', e.target.value)}
                                      />
                                      <input 
                                        className="edit-input"
                                        value={decryptedProfiles[u.id]?.year || ""} 
                                        onChange={(e) => handleUpdateField(u.id, 'year', e.target.value)}
                                      />
                                    </div>
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.branch} - {decryptedProfiles[u.id]?.year}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>WhatsApp / Phone</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.phone || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'phone', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.phone || "N/A"}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>Institute</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.institute || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'institute', e.target.value)}
                                    />
                                  ) : (
                                    <p>{u.institute}</p>
                                  )}
                                </div>
                                <div className="detail-group full-width">
                                  <label>Address</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.address || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'address', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.address || "N/A"}</p>
                                  )}
                                </div>
                                <div className="detail-group">
                                  <label>Pincode</label>
                                  {editingUserId === u.id ? (
                                    <input 
                                      className="edit-input"
                                      value={decryptedProfiles[u.id]?.pincode || ""} 
                                      onChange={(e) => handleUpdateField(u.id, 'pincode', e.target.value)}
                                    />
                                  ) : (
                                    <p>{decryptedProfiles[u.id]?.pincode || "N/A"}</p>
                                  )}
                                </div>
                                <div className="detail-group full-width">
                                  <label>Professional Bio</label>
                                  {editingUserId === u.id ? (
                                    <textarea 
                                      className="edit-textarea"
                                      value={decryptedProfiles[u.id]?.bio || ""} 
                                    onChange={(e) => handleUpdateField(u.id, 'bio', e.target.value)}
                                  />
                                ) : (
                                  <p className="bio-text">{decryptedProfiles[u.id]?.bio || "No bio provided."}</p>
                                )}
                              </div>
                              <div className="detail-group">
                                <label>LinkedIn</label>
                                {editingUserId === u.id ? (
                                  <input 
                                    className="edit-input"
                                    value={decryptedProfiles[u.id]?.linkedin || ""} 
                                    onChange={(e) => handleUpdateField(u.id, 'linkedin', e.target.value)}
                                  />
                                ) : (
                                  decryptedProfiles[u.id]?.linkedin ? (
                                    <a href={decryptedProfiles[u.id].linkedin.startsWith('http') ? decryptedProfiles[u.id].linkedin : `https://${decryptedProfiles[u.id].linkedin}`} target="_blank" rel="noreferrer" style={{color: '#e27b37', textDecoration: 'underline'}}>View Profile</a>
                                  ) : <p>N/A</p>
                                )}
                              </div>
                              <div className="detail-group">
                                <label>Instagram</label>
                                {editingUserId === u.id ? (
                                  <input 
                                    className="edit-input"
                                    value={decryptedProfiles[u.id]?.instagram || ""} 
                                    onChange={(e) => handleUpdateField(u.id, 'instagram', e.target.value)}
                                  />
                                ) : (
                                  decryptedProfiles[u.id]?.instagram ? (
                                    <a href={decryptedProfiles[u.id].instagram.startsWith('http') ? decryptedProfiles[u.id].instagram : `https://instagram.com/${decryptedProfiles[u.id].instagram.replace('@', '')}`} target="_blank" rel="noreferrer" style={{color: '#e27b37', textDecoration: 'underline'}}>View Instagram</a>
                                  ) : <p>N/A</p>
                                )}
                              </div>
                            </div>

                            <div className="registration-history-section">
                              <div className="history-header-flex">
                                <h4 className="sub-section-title">Event Registration & Financial Ledger</h4>
                                {userRegistrations[u.id]?.totalSpend > 0 && (
                                  <div className="total-spend-badge">
                                    Lifetime Spend: <span>₹{userRegistrations[u.id].totalSpend.toLocaleString()}</span>
                                  </div>
                                )}
                              </div>
                              <div className="registrations-list">
                                {userRegistrations[u.id]?.list?.length > 0 ? (
                                  userRegistrations[u.id].list.map(reg => (
                                    <div key={reg.id} className="reg-item-card">
                                      <div className="reg-item-header">
                                        <span className="reg-event-title">{reg.event_title}</span>
                                        <span className={`reg-status-badge ${reg.status?.toLowerCase()}`}>
                                          {reg.paid ? "PAID" : reg.status?.toUpperCase()}
                                        </span>
                                      </div>
                                      <div className="reg-item-details">
                                        <div className="detail-pill">
                                          <label>Payment ID</label>
                                          <span>{reg.paymentId || "N/A"}</span>
                                        </div>
                                        <div className="detail-pill">
                                          <label>Order ID</label>
                                          <span>{reg.orderId || "N/A"}</span>
                                        </div>
                                        <div className="detail-pill">
                                          <label>Transaction Hash</label>
                                          <span>{reg.id}</span>
                                        </div>
                                        <div className="detail-pill amount">
                                          <label>Amount Paid</label>
                                          <span className="price-tag">₹{(Number(reg.finalPrice) || 0).toLocaleString()}</span>
                                        </div>
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <div className="empty-history">No registrations found for this identity.</div>
                                )}
                              </div>
                            </div>
                            
                            <div className="detail-footer">
                              <div className="role-management">
                                {editingUserId === u.id ? (
                                  <div className="edit-actions">
                                    <button className="save-profile-btn" onClick={() => handleSaveProfile(u.id)} disabled={loading}>
                                      {loading ? "Encrypting..." : "Commit Changes"}
                                    </button>
                                    <button className="cancel-edit-btn" onClick={() => setEditingUserId(null)}>Cancel</button>
                                  </div>
                                ) : (
                                  <div className="view-mode-actions">
                                    <button className="master-edit-btn" onClick={() => setEditingUserId(u.id)}>Master Edit Mode</button>
                                    <button 
                                      className={`admin-action-btn ${u.role === 'admin' ? 'demote' : 'promote'}`}
                                      onClick={() => toggleRole(u)}
                                      disabled={loading || u.role === 'master' || u.role === 'superadmin' || u.id === localUser?.uid}
                                    >
                                      {u.role === 'master' || u.role === 'superadmin' ? 'Locked' : u.role === 'admin' ? 'Revoke Admin' : 'Make Admin'}
                                    </button>
                                    <button 
                                      className={`admin-action-btn ban ${u.banned ? 'unban' : ''}`}
                                      onClick={() => handleBanUser(u)}
                                      disabled={loading || u.role === 'master'}
                                    >
                                      {u.banned ? 'Unban User' : 'Ban Identity'}
                                    </button>
                                    <button 
                                      className="admin-action-btn delete"
                                      onClick={() => handleDeleteUser(u)}
                                      disabled={loading || u.role === 'master' || u.role === 'admin'}
                                    >
                                      Purge Identity
                                    </button>
                                  </div>
                                )}
                              </div>
                              <div className="meta-info">
                                <p>UID: {u.id}</p>
                                <p>Audit: Active Session</p>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              ) : (
                <tr>
                  <td colSpan="5" style={{textAlign: 'center', padding: '100px 0', opacity: 0.5}}>
                    <div style={{fontSize: '40px', marginBottom: '15px'}}>👥</div>
                    {loading || fetchingUsers ? "Synchronizing Hub Identities..." : "No users matched your search criteria."}
                  </td>
                </tr>
              )}
              </tbody>
            </table>
          </div>
          ) : (
             <div className="users-grid-container">
               {displayUsers.length > 0 ? (
                  displayUsers.map(u => (
                    <div className="user-glass-card" key={u.id}>
                      <div className="ugc-header">
                        <div className="ugc-avatar">
                          {u.google_picture || u.picture ? (
                            <img src={u.google_picture || u.picture} alt="" />
                          ) : (
                            <div className="ugc-initials">{(u.name || "U")[0].toUpperCase()}</div>
                          )}
                        </div>
                        <div className="ugc-info">
                          <h4 className="ugc-name">{u.name || "Unnamed User"}</h4>
                          <span className="ugc-email">{u.email}</span>
                          <span className={`role-badge ${u.role?.toLowerCase()}`} style={{marginTop: '4px'}}>
                            {u.role?.toLowerCase() === 'master' ? 'Grand Master' : 
                             u.role?.toLowerCase() === 'superadmin' ? 'Super Admin' :
                             u.role?.toLowerCase() === 'admin' ? 'Admin' : 'Student'}
                          </span>
                        </div>
                      </div>

                      <div className="ugc-stats">
                        <div className="ugc-stat">
                          <label>BRANCH / YEAR</label>
                          <span>{decryptedProfiles[u.id]?.branch ? `${decryptedProfiles[u.id].branch} • ${decryptedProfiles[u.id].year || 'N/A'}` : 'N/A'}</span>
                        </div>
                        <div className="ugc-stat">
                          <label>ROLL NO</label>
                          <span>{decryptedProfiles[u.id]?.roll_no || 'N/A'}</span>
                        </div>
                        <div className="ugc-stat">
                          <label>REGS</label>
                          <span>{userRegistrations[u.id]?.list?.length || 0}</span>
                        </div>
                        <div className="ugc-stat">
                          <label>PHONE</label>
                          <span>{decryptedProfiles[u.id]?.phone || u.phone || '-'}</span>
                        </div>
                      </div>

                      <div className="ugc-actions">
                        {u.role === 'master' ? (
                          <>
                            <button className="ugc-btn view" onClick={() => handleViewProfile(u)} title="View Activity">
                              <Eye size={18} color="#55443d" />
                            </button>
                            <button className="ugc-btn edit" onClick={() => {
                              handleViewProfile(u);
                              setUserViewMode('list');
                            }} title="Edit Profile">
                              <Pencil size={18} color="#8a5a44" />
                            </button>
                            <button className="ugc-btn master-badge" disabled title="Master Admin">
                              <ShieldOff size={18} color="#8a5a44" strokeWidth={2} style={{marginRight: '6px'}}/> -Master
                            </button>
                          </>
                        ) : (
                          <>
                            <button className="ugc-btn view" onClick={() => handleViewProfile(u)} title="View Activity">
                              <Eye size={18} color="#55443d" />
                            </button>
                            <button className="ugc-btn edit" onClick={() => {
                              handleViewProfile(u);
                              setUserViewMode('list');
                            }} title="Edit Profile">
                              <Pencil size={18} color="#8a5a44" />
                            </button>
                            <button 
                              className="ugc-btn promote" 
                              onClick={() => toggleRole(u)} 
                              disabled={loading || u.role === 'master' || u.role === 'superadmin' || u.id === localUser?.uid} 
                              title={u.role === 'admin' ? "Demote to User" : "Promote to Admin"}
                            >
                              {u.role === 'admin' ? <ArrowDown size={18} color="#ef4444" /> : <ArrowUp size={18} color="#22c55e" />}
                            </button>
                            <button className="ugc-btn warn" title="Send Warning">
                              <Flag size={18} color="#f97316" />
                            </button>
                            <button className="ugc-btn ban" onClick={() => handleBanUser(u)} title={u.banned ? "Unblock User" : "Block User"}>
                              <Ban size={18} color="#ef4444" />
                            </button>
                            <button className="ugc-btn delete" onClick={() => handleDeleteUser(u)} title="Delete User">
                              <Trash2 size={18} color="#ef4444" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
               ) : (
                 <div style={{gridColumn: '1 / -1', textAlign: 'center', padding: '60px', opacity: 0.5}}>
                    <div style={{fontSize: '40px', marginBottom: '15px'}}>👥</div>
                    {loading || fetchingUsers ? "Synchronizing Hub Identities..." : "No users matched your search criteria."}
                 </div>
               )}
             </div>
          )}
        </div>
      )})()}

      {activeTab === 'institutes' && (
        <div className="admin-institutes-section">
          <div className="section-header">
            <h2 className="section-title">Institute Registry</h2>
            <div className="section-actions">
              <input 
                type="text" 
                className="inst-search-input" 
                placeholder="Search colleges..." 
                value={instSearch}
                onChange={(e) => setInstSearch(e.target.value)}
              />
              <button className="sync-btn" style={{background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.3)'}} onClick={() => setShowAddForm(!showAddForm)}>
                {showAddForm ? "Cancel" : "+ Add New"}
              </button>
              <button className="sync-btn" onClick={syncInstitutes} disabled={fetchingInst}>
                {fetchingInst ? "Syncing..." : "Sync Local Registry"}
              </button>
              <button className="refresh-btn" onClick={fetchInstitutes} disabled={fetchingInst}>
                {fetchingInst ? "..." : "Refresh"}
              </button>
            </div>
          </div>

          <div className="institutes-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Inheritance</th>
                  <th>Join Offset</th>
                  <th>Max Years</th>
                </tr>
              </thead>
              <tbody>
                {institutes.filter(i => 
                  i.id !== "1" && i.id !== "2" && (
                  i.name?.toLowerCase().includes(instSearch.toLowerCase()) || 
                  i.id.toString().includes(instSearch) ||
                  i.code?.toLowerCase().includes(instSearch.toLowerCase())
                )).length > 0 ? (
                  institutes
                    .filter(i => 
                      i.id !== "1" && i.id !== "2" && (
                      i.name?.toLowerCase().includes(instSearch.toLowerCase()) || 
                      i.id.toString().includes(instSearch) ||
                      i.code?.toLowerCase().includes(instSearch.toLowerCase())
                    ))
                    .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
                    .map((inst) => (
                      <tr key={inst.id}>
                        <td className="inst-id">#{inst.id}</td>
                        <td className="inst-name">{inst.name || "Unnamed Institute"}</td>
                        <td className="inst-code" style={{color: '#ff8a00', fontWeight: 'bold'}}>{inst.code || "N/A"}</td>
                        <td>
                          <span style={{opacity: 0.7, fontSize: '0.9em'}}>
                            {inst.type === "JNTUH" ? Object.keys(JNTUH_BRANCHES).length : 0} Branches (Inherited)
                          </span>
                        </td>
                        <td>{inst.join_year_offset || 2000}</td>
                        <td>{inst.max_study_years || 4} Yrs</td>
                      </tr>
                    ))
                ) : (
                  <tr>
                    <td colSpan="5" style={{textAlign: 'center', padding: '40px', color: '#666'}}>
                      {fetchingInst ? "Loading Master Data..." : "No institutes found in database."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'rules' && (
        <div className="admin-institutes-section">
          <div className="section-header">
            <h2 className="section-title">University Master Rules</h2>
          </div>

          {/* 💰 Financial Governance Section */}
          <div className="financial-governance-card" style={{
            background: 'rgba(255, 255, 255, 0.5)',
            borderRadius: '24px',
            padding: '24px',
            marginBottom: '30px',
            border: '1px solid rgba(255, 138, 0, 0.1)',
            backdropFilter: 'blur(10px)'
          }}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <div>
                <h3 style={{fontSize: '18px', fontWeight: '800', color: '#4A2C1A', marginBottom: '4px'}}>Financial Governance</h3>
                <p style={{fontSize: '13px', opacity: 0.6}}>Global GST % applied to all paid registrations.</p>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: '15px'}}>
                <div className="gst-input-wrapper" style={{position: 'relative'}}>
                  <input 
                    type="number" 
                    value={globalGst}
                    onChange={(e) => setGlobalGst(parseFloat(e.target.value) || 0)}
                    style={{
                      width: '100px',
                      padding: '12px 35px 12px 15px',
                      borderRadius: '12px',
                      border: '1px solid rgba(0,0,0,0.1)',
                      fontSize: '16px',
                      fontWeight: '800',
                      textAlign: 'center'
                    }}
                  />
                  <span style={{position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontWeight: '800', opacity: 0.4}}>%</span>
                </div>
                <button 
                  className="save-gst-btn"
                  onClick={saveGstConfig}
                  disabled={savingGst}
                  style={{
                    background: '#ff8a00',
                    color: 'white',
                    border: 'none',
                    padding: '12px 24px',
                    borderRadius: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 10px 20px rgba(255, 138, 0, 0.2)'
                  }}
                >
                  {savingGst ? "Updating..." : "Apply Global GST"}
                </button>
              </div>
            </div>
          </div>
          <div className="institutes-table-wrapper master-hub">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>University / Master Rule</th>
                  <th>Mapping Count</th>
                  <th>Code</th>
                  <th>Base Offset</th>
                </tr>
              </thead>
              <tbody>
                {institutes.filter(i => i.id === "1" || i.id === "2").map((inst) => (
                  <React.Fragment key={inst.id}>
                    <tr className={expandedRow === inst.id ? "active-row" : ""}>
                      <td className="inst-id">#{inst.id}</td>
                      <td className="inst-name" style={{fontWeight: '700'}}>{inst.name}</td>
                      <td>
                        <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                          <span style={{color: '#22c55e', fontWeight: '600'}}>
                            {Object.keys(inst.branch_mapping || {}).length} Master Branches
                          </span>
                          <button 
                            className="edit-branch-btn"
                            onClick={() => toggleExpand(inst)}
                          >
                            {expandedRow === inst.id ? "Close Hub" : "Manage Mapper"}
                          </button>
                        </div>
                      </td>
                      <td className="inst-code" style={{color: '#ff8a00', fontWeight: 'bold'}}>{inst.code}</td>
                      <td>{inst.join_year_offset}</td>
                    </tr>
                    {expandedRow === inst.id && (
                      <tr className="inline-editor-row">
                        <td colSpan="5">
                          <div className="inline-editor-panel master-panel">
                            <div className="inline-header">
                              <h4>{inst.name} - Global Branch Database</h4>
                              <button className="add-row-btn" onClick={addBranchRow}>+ Add New Branch</button>
                            </div>
                            <div className="branch-table-container">
                              <table className="branch-edit-table">
                                <thead>
                                  <tr>
                                    <th>Code</th>
                                    <th>Branch Name</th>
                                    <th></th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {editingData.map((row, idx) => (
                                    <tr key={idx}>
                                      <td>
                                        <input 
                                          type="text" 
                                          value={row.code} 
                                          placeholder="Code"
                                          onChange={(e) => updateBranchRow(idx, 'code', e.target.value)}
                                        />
                                      </td>
                                      <td>
                                        <input 
                                          type="text" 
                                          value={row.name} 
                                          placeholder="Full Name"
                                          onChange={(e) => updateBranchRow(idx, 'name', e.target.value)}
                                        />
                                      </td>
                                      <td>
                                        <button className="row-del-btn" onClick={() => removeBranchRow(idx)}>×</button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div className="inline-footer">
                              <button className="save-btn" onClick={() => handleUpdateBranches(inst.id)}>Update Global Registry</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {activeTab === 'feedback' && (
        <div className="admin-institutes-section">
          <div className="section-header">
            <h2 className="section-title">Platform Experience Logs</h2>
            <div className="section-actions">
              <button className="refresh-btn" onClick={fetchFeedback} disabled={fetchingFeedback}>
                {fetchingFeedback ? "..." : "Refresh Feed"}
              </button>
            </div>
          </div>

          <div className="institutes-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User / Context</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {feedbackList.length > 0 ? (
                  feedbackList.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div style={{fontWeight: '700'}}>{f.userName || "Anonymous"}</div>
                        <div style={{fontSize: '11px', opacity: 0.5}}>{f.context || "general"}</div>
                      </td>
                      <td>
                        <div style={{fontSize: '20px'}}>
                          {["😠", "🙁", "😐", "🙂", "🤩"][f.rating - 1] || "—"}
                        </div>
                      </td>
                      <td style={{maxWidth: '300px', fontSize: '13px', lineHeight: '1.4'}}>
                        {f.comment || <span style={{opacity: 0.3}}>No comment provided</span>}
                      </td>
                      <td>
                        {f.timestamp ? new Date(f.timestamp.seconds * 1000).toLocaleDateString() : "Just now"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" style={{textAlign: 'center', padding: '40px', color: '#666'}}>
                      {fetchingFeedback ? "Syncing experience logs..." : "No platform feedback received yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="analytics-page animate-in">
          <div className="analytics-header-premium">
            <div>
              <h2 className="premium-title">Master Intelligence</h2>
              <p className="premium-subtitle">Economic Trends & Platform Growth Engine</p>
            </div>
            <button className="premium-refresh-btn" onClick={fetchAnalytics} disabled={fetchingAnalytics}>
              {fetchingAnalytics ? (
                <span className="loader-small"></span>
              ) : (
                <>
                  <span className="icon">🔄</span>
                  Sync Intelligence
                </>
              )}
            </button>
          </div>

          <div className="executive-stats-grid">
            <div className="stat-card-glass blue">
              <div className="stat-icon">📈</div>
              <div className="stat-info">
                <label>Total Registrations</label>
                <div className="value">{analyticsData.registrationTrend.reduce((acc, curr) => acc + curr.count, 0)}</div>
                <div className="trend-label positive">Last 500 Records</div>
              </div>
            </div>
            <div className="stat-card-glass green">
              <div className="stat-icon">💰</div>
              <div className="stat-info">
                <label>Platform Revenue</label>
                <div className="value">₹{analyticsData.revenueTrend.reduce((acc, curr) => acc + curr.revenue, 0).toLocaleString()}</div>
                <div className="trend-label positive">Gross Settlement</div>
              </div>
            </div>
            <div className="stat-card-glass purple">
              <div className="stat-icon">⚡</div>
              <div className="stat-info">
                <label>Avg. Velocity</label>
                <div className="value">{(analyticsData.registrationTrend.reduce((acc, curr) => acc + curr.count, 0) / (analyticsData.registrationTrend.length || 1)).toFixed(1)}</div>
                <div className="trend-label">Daily Average</div>
              </div>
            </div>
            <div className="stat-card-glass gold">
              <div className="stat-icon">🏆</div>
              <div className="stat-info">
                <label>Active Events</label>
                <div className="value">{allEvents.length}</div>
                <div className="trend-label">Global Registry</div>
              </div>
            </div>
          </div>

          <div className="analytics-charts-container">
            <div className="premium-chart-card">
              <div className="chart-header">
                <h3>Registration Velocity</h3>
                <span className="badge-blue">Real-Time</span>
              </div>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height={320}>
                  <AreaChart data={analyticsData.registrationTrend}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--api-blue)" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="var(--api-blue)" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                    <XAxis dataKey="date" stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{fill: '#888'}} dy={10} />
                    <YAxis stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{fill: '#888'}} />
                    <Tooltip 
                      contentStyle={{backgroundColor: '#0a0a0a', border: '1px solid #333', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)'}}
                      itemStyle={{color: 'var(--api-blue)', fontWeight: '800'}}
                    />
                    <Area type="monotone" dataKey="count" stroke="var(--api-blue)" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="premium-chart-card">
              <div className="chart-header">
                <h3>Revenue Trajectory (₹)</h3>
                <span className="badge-green">Financials</span>
              </div>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={analyticsData.revenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                    <XAxis dataKey="date" stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{fill: '#888'}} dy={10} />
                    <YAxis stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{fill: '#888'}} />
                    <Tooltip 
                      contentStyle={{backgroundColor: '#0a0a0a', border: '1px solid #333', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)'}}
                      itemStyle={{color: '#10b981', fontWeight: '800'}}
                    />
                    <Line type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={4} dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#000' }} activeDot={{ r: 8, strokeWidth: 0 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
      {showAdminModal && createPortal(
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="modal-header">
              <h3>Manage Delegation: {showAdminModal.title}</h3>
              <button className="close-btn" onClick={() => setShowAdminModal(null)}>×</button>
            </div>
            <div className="modal-body">
                <div className="add-admin-form" style={{marginBottom: '24px'}}>
                    <label>Search & Add New Admin</label>
                    <div style={{position: 'relative'}}>
                        <input 
                            type="text" 
                            className="admin-search-input"
                            placeholder="Enter name or email..."
                            value={adminSearchQuery}
                            onChange={async (e) => {
                                const val = e.target.value;
                                setAdminSearchQuery(val);
                                if (val.length > 2) {
                                    setSearchingAdmins(true);
                                    try {
                                        // Simple client-side or scoped search (for 9 users, this is instant)
                                        const results = users.filter(u => 
                                            (u.name?.toLowerCase().includes(val.toLowerCase()) || 
                                             u.email?.toLowerCase().includes(val.toLowerCase())) &&
                                            (u.role === 'admin' || u.role === 'master')
                                        ).slice(0, 5);
                                        setAdminSuggestions(results);
                                    } catch (err) { console.error('Admin search failed:', err); } finally { setSearchingAdmins(false); }
                                } else {
                                    setAdminSuggestions([]);
                                }
                            }}
                        />
                        {adminSuggestions.length > 0 && (
                            <div className="search-suggestions-dropdown">
                                {adminSuggestions.map(u => (
                                    <div key={u.id} className="suggestion-item" onClick={() => {
                                        const next = [...(showAdminModal.admins || []), u.id];
                                        setShowAdminModal({...showAdminModal, admins: next, adminData: [...(showAdminModal.adminData || []), u]});
                                        setAdminSearchQuery("");
                                        setAdminSuggestions([]);
                                    }}>
                                        <img src={u.google_picture || u.picture || "https://ui-avatars.com/api/?name=User"} alt="" />
                                        <div>
                                            <div style={{fontWeight: '800', fontSize: '13px'}}>{u.name}</div>
                                            <div style={{fontSize: '11px', opacity: 0.6}}>{u.email}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="delegation-list">
                    <label>Assigned Delegates</label>
                    {(showAdminModal.admins || []).map((adminId, idx) => {
                        const userMatch = users.find(u => u.id === adminId) || (showAdminModal.adminData?.find(u => u.id === adminId));
                        return (
                            <div key={idx} className="admin-pill" style={{padding: '12px'}}>
                                <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                                    <img src={userMatch?.google_picture || userMatch?.picture || "https://ui-avatars.com/api/?name=User"} alt="" style={{width: '24px', height: '24px', borderRadius: '50%'}} />
                                    <div>
                                        <div style={{fontWeight: '800'}}>{userMatch?.name || 'Unknown Admin'}</div>
                                        <div style={{fontSize: '10px', opacity: 0.6}}>{adminId.slice(0, 8)}...</div>
                                    </div>
                                </div>
                                <button onClick={() => {
                                    const next = showAdminModal.admins.filter(id => id !== adminId);
                                    setShowAdminModal({...showAdminModal, admins: next});
                                }}>×</button>
                            </div>
                        );
                    })}
                    {(!showAdminModal.admins || showAdminModal.admins.length === 0) && <p className="empty-msg">No co-admins assigned.</p>}
                </div>
            </div>
            <div className="modal-footer">
                <button className="save-profile-btn" onClick={() => handleUpdateEventAdmins(showAdminModal.id, showAdminModal.admins)}>Sync Delegation</button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {showCreateModal && createPortal(
        <div className="admin-modal-overlay">
          <div className="admin-modal-content" style={{maxWidth: '500px'}}>
            <div className="modal-header">
              <h3>Manual Identity Registration</h3>
              <button className="close-btn" onClick={() => setShowCreateModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="detail-grid" style={{gridTemplateColumns: '1fr'}}>
                <div className="detail-group">
                  <label>Full Name</label>
                  <input 
                    className="edit-input"
                    placeholder="Enter user's full name"
                    value={newUserManual.name}
                    onChange={(e) => setNewUserManual({...newUserManual, name: e.target.value})}
                  />
                </div>
                <div className="detail-group">
                  <label>Email Address</label>
                  <input 
                    className="edit-input"
                    placeholder="user@example.com"
                    value={newUserManual.email}
                    onChange={(e) => setNewUserManual({...newUserManual, email: e.target.value})}
                  />
                </div>
                <div className="detail-group">
                  <label>Phone Number</label>
                  <input 
                    className="edit-input"
                    placeholder="+91..."
                    value={newUserManual.phone}
                    onChange={(e) => setNewUserManual({...newUserManual, phone: e.target.value})}
                  />
                </div>
                <div className="detail-group">
                  <label>Institute / College</label>
                  <input 
                    className="edit-input"
                    placeholder="e.g. JNTUH"
                    value={newUserManual.institute}
                    onChange={(e) => setNewUserManual({...newUserManual, institute: e.target.value})}
                  />
                </div>
                <div className="detail-group">
                  <label>Administrative Role</label>
                  <select 
                    className="edit-input"
                    style={{width: '100%', background: '#0f172a', color: 'white', border: '1px solid #1e293b'}}
                    value={newUserManual.role}
                    onChange={(e) => setNewUserManual({...newUserManual, role: e.target.value})}
                  >
                    <option value="student">Student (Standard)</option>
                    <option value="admin">Administrator</option>
                    <option value="host">Event Host</option>
                    <option value="master">Grand Master</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="save-profile-btn" onClick={handleManualCreateUser} disabled={loading}>
                {loading ? "Registering..." : "Confirm & Create Identity"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

        </div>
      )}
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
              <video ref={videoRef} playsInline muted style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
              <canvas ref={canvasRef} style={{ display:'none' }} />
              <div className="ah-qr-frame">
                <div className="ah-qr-corner ah-qr-corner--tl" />
                <div className="ah-qr-corner ah-qr-corner--tr" />
                <div className="ah-qr-corner ah-qr-corner--bl" />
                <div className="ah-qr-corner ah-qr-corner--br" />
                <div className="ah-qr-scan-line" />
              </div>
            </div>
            {qrStatus && <p className={`ah-qr-status ${qrStatus.startsWith('✓') ? 'ah-qr-status--success' : qrStatus.includes('denied') ? 'ah-qr-status--error' : ''}`}>{qrStatus}</p>}
            <button className="ah-qr-close-btn" onClick={stopQRScanner}>Close Scanner</button>
          </div>
        </div>,
        document.body
      )}

      {/* ── ALL ACTIVITY HISTORY MODAL ── */}
      {showAllActivityModal && createPortal(
        <div className="admin-modal-overlay" onClick={() => setShowAllActivityModal(false)}>
          <div className="admin-modal-container" style={{maxWidth: '750px', width: '90%', maxHeight: '85vh', display: 'flex', flexDirection: 'column'}} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: '16px', marginBottom: '16px'}}>
              <div>
                <h3 className="admin-modal-title" style={{margin: 0, fontSize: '20px'}}>
                  {JSON.parse(localStorage.getItem('user') || "{}")?.role === 'master' ? 'Global Activity History' : 'College Activity History'}
                </h3>
                <p style={{margin: '4px 0 0 0', fontSize: '13px', opacity: 0.6}}>
                  {JSON.parse(localStorage.getItem('user') || "{}")?.role === 'master' ? 'Showing all administrative actions across all colleges.' : 'Showing all administrative actions performed within your college.'}
                </p>
              </div>
              <button className="admin-modal-close" onClick={() => setShowAllActivityModal(false)} style={{background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer'}}>×</button>
            </div>

            <div 
              style={{overflowY: 'auto', flex: 1, paddingRight: '6px'}}
              onScroll={(e) => {
                const { scrollTop, scrollHeight, clientHeight } = e.target;
                if (scrollHeight - scrollTop <= clientHeight + 100) {
                  if (hasMoreActivity && !loadingMoreActivity) {
                    fetchActivityBatch(true);
                  }
                }
              }}
            >
              {(() => {
                if (paginatedActivity.length === 0 && !fetchingActivity) {
                  return (
                    <div style={{textAlign: 'center', padding: '60px 20px', color: '#888'}}>
                      <div style={{fontSize: '32px', marginBottom: '10px'}}>🕒</div>
                      <p>No activity history recorded yet.</p>
                    </div>
                  );
                }
                return (
                  <div className="ah-activity-list" style={{gap: '16px', display: 'flex', flexDirection: 'column'}}>
                    {paginatedActivity.map((item) => {
                      const meta = getActivityMeta(item.action);
                      return (
                        <div key={item.id} className="ah-activity-item" style={{background: '#FAF6F0', padding: '14px 16px', borderRadius: '12px', border: '1px solid #E2D7C8', display: 'flex', gap: '14px', alignItems: 'flex-start'}}>
                          <div className="ah-activity-icon-wrap" style={{background: '#F0E6D8', width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                            <meta.icon className="ah-activity-icon" style={{width: '20px', height: '20px', color: '#5C3A21'}} />
                          </div>
                          <div className="ah-activity-body" style={{flex: 1}}>
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px'}}>
                              <p className="ah-activity-title" style={{margin: 0, fontWeight: '700', color: '#2C1B12', fontSize: '14px'}}>{meta.title}</p>
                              <span style={{fontSize: '11px', opacity: 0.6, fontWeight: '600'}}>{item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp)}</span>
                            </div>
                            <p className="ah-activity-desc" style={{margin: 0, fontSize: '13px', color: '#5C3A21', lineHeight: '1.4'}}>{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>
                            <p style={{margin: '4px 0 0 0', fontSize: '11px', opacity: 0.5, fontWeight: '500'}}>
                              By: {item.performed_by?.email || 'Unknown Admin'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    {loadingMoreActivity && (
                      <div style={{textAlign: 'center', padding: '16px', color: '#888', fontSize: '13px', fontWeight: '500'}}>
                        Loading older activity...
                      </div>
                    )}
                    {!hasMoreActivity && paginatedActivity.length > 0 && (
                      <div style={{textAlign: 'center', padding: '16px', color: '#aaa', fontSize: '12px'}}>
                        End of activity history.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div style={{marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(0,0,0,0.08)', display: 'flex', justifyContent: 'flex-end'}}>
              <button className="admin-modal-btn admin-modal-btn--cancel" onClick={() => setShowAllActivityModal(false)} style={{padding: '8px 20px', borderRadius: '8px', cursor: 'pointer', border: '1px solid #ccc', background: '#fff', fontWeight: '600'}}>Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default SuperAdminConsole;