import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth, functions } from "../../config/firebase";
import { signOut } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { collection, query, where, getDocs, doc, updateDoc, getDoc, setDoc, writeBatch, serverTimestamp, limit, getCountFromServer, orderBy, onSnapshot, deleteDoc, addDoc, getDocsFromServer, startAfter } from "firebase/firestore";
import { COLLEGES, PATTERNS, JNTUH_BRANCHES } from "../../data/colleges";
import { getShortInstitute, getShortBranch } from "../../utils/DataNormalizer";
import DataCipher from "../../utils/DataCipher";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';
import "./SuperAdminConsole.css";
import "../Host/HostManage.css";
import ShareModal from "../../components/Host/ShareModal";
import EliteBroadcaster from "../../components/Host/EliteBroadcaster";
import HostEventManagementCard from "../../components/Host/HostEventManagementCard";
import HubverseLogo from "../../assets/Fotter_logo.png";
import searchIcon from "../../assets/search.svg";
import bellIcon from "../../assets/nav_noti.svg";
import bellIconNone from "../../assets/nav_noti_none.svg";
import profileIcon from "../../assets/profile-symbol.svg";
import AcademicManagement from "./AcademicManagement";
import IdentityService from "../../services/IdentityService";
import AuditService from "../../services/AuditService";
import TransactionCenter from "../TransactionCenter/TransactionCenter";
import { QRCodeCanvas } from "qrcode.react";
import { Eye, Pencil, ArrowUp, ArrowDown, Flag, Ban, Trash2, ShieldOff, Search, LayoutGrid, List, RotateCw, UserPlus, Plus, QrCode, Users, Receipt, CalendarClock, ChevronDown, Shield, BookOpen, Briefcase, GraduationCap, Calendar, Pause, Play, MoreHorizontal, Clock, MapPin, UserCheck, FileText, Link, Award, PlusCircle, Megaphone, Check, X, Code, Gamepad2, Coffee, Mic, CheckCircle2, XCircle, AlertCircle, Filter } from 'lucide-react';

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

const ICON_EVENTS = (p) => <Icon {...p}><rect x="3" y="4.5" width="18" height="16" rx="2" /><line x1="3" y1="9.5" x2="21" y2="9.5" /><line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" /></Icon>;
const ICON_USERS_IC = (p) => <Icon {...p}><circle cx="9" cy="8" r="3.25" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><path d="M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" /><path d="M18.5 13.8c2.15.7 3.75 2.75 4 5.2" /></Icon>;
const ICON_REVENUE = (p) => <Icon {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" /><line x1="2.5" y1="9.5" x2="21.5" y2="9.5" /><line x1="6" y1="14.5" x2="10" y2="14.5" /></Icon>;
const ICON_CHECKIN = (p) => <Icon {...p}><path d="M2.5 12.5h4l2-6 4 12 2.5-9 1.5 3h5.5" /></Icon>;
const ICON_ARROW = (p) => <Icon {...p}><line x1="4" y1="12" x2="19" y2="12" /><polyline points="13 6 19 12 13 18" /></Icon>;
const ICON_HOST_ACT = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const ICON_QR = (p) => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><line x1="14.5" y1="14.5" x2="14.5" y2="14.51" /><line x1="18.5" y1="14.5" x2="18.5" y2="14.51" /><line x1="14.5" y1="18.5" x2="14.5" y2="18.51" /><line x1="18.5" y1="18.5" x2="21" y2="18.5" /><line x1="21" y1="14.5" x2="21" y2="21" /><line x1="14.5" y1="21" x2="18.5" y2="21" /></Icon>;
const ICON_TRANSACT = (p) => <Icon {...p}><path d="M4 7h13l-3.5-3.5" /><path d="M20 17H7l3.5 3.5" /></Icon>;
const ICON_ANALYTICS = (p) => <Icon {...p}><line x1="4" y1="21" x2="4" y2="12" /><line x1="10" y1="21" x2="10" y2="6" /><line x1="16" y1="21" x2="16" y2="14" /><line x1="21" y1="21" x2="21" y2="9" /></Icon>;
const ICON_CHEVRON = (p) => <Icon {...p}><polyline points="9 5 16 12 9 19" /></Icon>;
const ICON_SETTINGS = (p) => <Icon {...p}><circle cx="12" cy="12" r="3.25" /><path d="M19.4 13.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.98 1.47V19.4a2 2 0 1 1-4 0v-.09a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.98H4.6a2 2 0 1 1 0-4h.09a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H10.5a1.6 1.6 0 0 0 .98-1.47V4.6a2 2 0 1 1 4 0v.09a1.6 1.6 0 0 0 .98 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V10.5a1.6 1.6 0 0 0 1.47.98H19.4a2 2 0 1 1 0 4h-.09a1.6 1.6 0 0 0-1.47.98z" /></Icon>;
const ICON_ACT1 = (p) => <Icon {...p}><rect x="3" y="4.5" width="18" height="16" rx="2" /><line x1="3" y1="9.5" x2="21" y2="9.5" /><line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" /></Icon>;
const ICON_ACT2 = (p) => <Icon {...p}><circle cx="9" cy="8" r="3.25" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" /><path d="M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" /><path d="M18.5 13.8c2.15.7 3.75 2.75 4 5.2" /></Icon>;
const ICON_ACT3 = (p) => <Icon {...p}><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" /><line x1="2.5" y1="9.5" x2="21.5" y2="9.5" /><line x1="6" y1="14.5" x2="10" y2="14.5" /></Icon>;


// ── HELPERS ──────────────────────────────────────────────────────────
const timeAgo = (timestamp) => {
  if (!timestamp) return '';
  const now = Date.now();
  const then = timestamp.seconds ? timestamp.seconds * 1000 : new Date(timestamp).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

const ACTIVITY_META = {
  EVENT_CREATED: { icon: ICON_ACT1, title: 'New Event Created' },
  REGISTRATION: { icon: ICON_ACT2, title: 'New Registrations' },
  REVENUE: { icon: ICON_ACT3, title: 'Revenue Recorded' },
  REPORT: { icon: ICON_ACT1, title: 'Monthly Report Generated' },
  EMPLOYEE: { icon: ICON_ACT2, title: 'Employee Access Updated' },
};
const getActivityMeta = (action = '') => {
  const key = Object.keys(ACTIVITY_META).find(k => action.toUpperCase().includes(k));
  return ACTIVITY_META[key] || { icon: ICON_ACT2, title: action.replace(/_/g, ' ') };
};

function SuperAdminConsole() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const VALID_TABS = ['pulse', 'events', 'approvals', 'transactions', 'academic', 'users', 'admins', 'analytics', 'audit'];
  const getTabFromLocation = useCallback(() => {
    const fromSearch = searchParams.get('tab');
    if (fromSearch && VALID_TABS.includes(fromSearch)) return fromSearch;
    const fromState = location.state?.activeTab;
    if (fromState && VALID_TABS.includes(fromState)) return fromState;
    return 'pulse';
  }, [searchParams, location.state]);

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
  const [activeTab, setActiveTabState] = useState(getTabFromLocation);
  const [activeGroup, setActiveGroup] = useState(() => {
    const tab = getTabFromLocation();
    if (['pulse'].includes(tab)) return 'dashboard';
    if (['events', 'approvals', 'transactions'].includes(tab)) return 'events';
    if (['academic'].includes(tab)) return 'academic';
    if (['users', 'admins'].includes(tab)) return 'users';
    if (['analytics', 'audit'].includes(tab)) return 'analytics';
    return 'dashboard';
  });

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (tab === 'pulse') next.delete('tab');
      else next.set('tab', tab);
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    const currentTab = getTabFromLocation();
    if (currentTab !== activeTab) {
      setActiveTabState(currentTab);
    }
  }, [location.search, location.state, getTabFromLocation]);

  useEffect(() => {
    setError("");
    setSuccess("");
    if (['pulse'].includes(activeTab)) setActiveGroup('dashboard');
    else if (['events', 'approvals', 'transactions'].includes(activeTab)) setActiveGroup('events');
    else if (['academic'].includes(activeTab)) setActiveGroup('academic');
    else if (['users', 'admins'].includes(activeTab)) setActiveGroup('users');
    else if (['analytics', 'audit'].includes(activeTab)) setActiveGroup('analytics');
  }, [activeTab]);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [fetchingUsers, setFetchingUsers] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [decryptedProfiles, setDecryptedProfiles] = useState({}); // {userId: {data}}
  const [editingUserId, setEditingUserId] = useState(null);
  const [userRegistrations, setUserRegistrations] = useState({}); // {userId: [regs]}
  const [globalGst, setGlobalGst] = useState(2.7); // Default to 2.7%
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
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [newUserManual, setNewUserManual] = useState({ name: "", email: "", phone: "", role: "student", institute: "" });
  const currentUser = auth.currentUser;
  const localUser = JSON.parse(localStorage.getItem("user") || "{}");

  const isMyAdminActivity = useCallback((item) => {
    const user = auth.currentUser || currentUser;
    if (user?.uid && item.performed_by?.uid === user.uid) return true;
    if (user?.email && item.performed_by?.email?.toLowerCase() === user.email?.toLowerCase()) return true;
    if (item.performed_by?.name === "Head Admin" || item.performed_by?.name === "Master Admin" || item.performed_by?.email?.toLowerCase().includes("admin")) {
      if (!item.action?.startsWith("EVENT_") && item.action !== "EVENT_UPDATED" && item.action !== "EVENT_CREATED" && item.action !== "EVENT_DELETED") {
        return true;
      }
    }
    return false;
  }, [currentUser]);

  // ── Nav UI state ──
  const [openMenu, setOpenMenu] = useState(null);
  const [navSearch, setNavSearch] = useState('');
  const navActionsRef = useRef(null);

  // Dashboard stats for Figma landing panel
  const [dashStats, setDashStats] = useState({ activeEvents: 0, registrations: 0, revenue: 'N/A', checkinsToday: 0 });
  const [txOverview, setTxOverview] = useState({ revenue: '00.00', expenses: '00.00', profit: '00.00' });
  const [dashLoading, setDashLoading] = useState(true);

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
    try { await signOut(auth); } catch (_) { }
    navigate('/login');
  };

  // New Filter States
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [selectedInstFilter, setSelectedInstFilter] = useState("ALL");
  const [userViewMode, setUserViewMode] = useState("grid");

  // Platform Events States
  const [eventSearchTerm, setEventSearchTerm] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState("ALL");
  const [eventDateFilter, setEventDateFilter] = useState("");
  const [eventViewMode, setEventViewMode] = useState("grid");
  const [eventPage, setEventPage] = useState(1);
  const [eventRowsPerPage, setEventRowsPerPage] = useState(10);
  const [activeEventMoreMenu, setActiveEventMoreMenu] = useState(null);
  const [activeModuleModal, setActiveModuleModal] = useState(null);
  const [qrModalData, setQrModalData] = useState(null);

  // Host Operations / Manage Events States (Figma HostManage Matched)
  const [shareModal, setShareModal] = useState({ isOpen: false, event: null, mode: 'share' });
  const [announceModal, setAnnounceModal] = useState({ isOpen: false, eventId: null, title: '' });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, eventId: null, title: '', confirmText: '', reason: '' });
  const [filterMonth, setFilterMonth] = useState('All months');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);

  // Deriving available months from actual events
  const availableMonths = React.useMemo(() => {
    const set = new Set();
    (allEvents || []).forEach(e => {
      const raw = e.date || e.startDate || e.start_date;
      if (!raw) return;
      const d = new Date(raw?.seconds ? raw.seconds * 1000 : raw);
      if (isNaN(d.getTime())) return;
      set.add(d.toLocaleString('default', { month: 'long', year: 'numeric' }));
    });
    return ['All months', ...Array.from(set)];
  }, [allEvents]);

  const handleDeleteEvent = (eventId, title) => {
    setDeleteModal({ isOpen: true, eventId, title, confirmText: '', reason: '' });
  };

  const confirmDeleteEvent = async () => {
    const { eventId, title, confirmText, reason } = deleteModal;
    if (confirmText.toLowerCase() !== 'delete') { alert("Type 'delete' to confirm."); return; }
    if (!reason || reason.trim().length < 5) { alert("Please provide a valid reason for deletion."); return; }
    try {
      const event = (allEvents || []).find(e => e.id === eventId);
      await deleteDoc(doc(db, event?.type === 'fest' ? 'fests' : 'events', eventId));

      // Clean up all registrations belonging to this event
      getDocs(query(collection(db, "registrations"), where("eventId", "==", eventId))).then(snap => {
        snap.docs.forEach(rDoc => {
          const rData = rDoc.data();
          deleteDoc(doc(db, "registrations", rDoc.id)).catch(() => { });
          if (rData.uid) {
            deleteDoc(doc(db, "users", rData.uid, "registrations", rDoc.id)).catch(() => { });
          }
        });
      }).catch(() => { });

      const hostUid = event?.hostUid || event?.createdBy || event?.userId || null;
      const hostEmail = event?.hostEmail || event?.creatorEmail || event?.organizerEmail || null;

      await addDoc(collection(db, "audit_logs"), {
        action: "EVENT_DELETED_BY_ADMIN",
        details: `Event "${title}" was deleted by Super Admin (${auth.currentUser?.email || "Super Admin"}). Reason: ${reason}`,
        eventId: eventId,
        eventTitle: title,
        eventOwnerUid: hostUid,
        eventOwnerEmail: hostEmail,
        college: JSON.parse(localStorage.getItem('user') || "{}")?.institute || "",
        performedBy: { uid: auth.currentUser?.uid, email: auth.currentUser?.email, role: "superadmin" },
        performed_by: { uid: hostUid || auth.currentUser?.uid, email: hostEmail || auth.currentUser?.email },
        timestamp: serverTimestamp()
      });

      if (hostUid) {
        await addDoc(collection(db, "notifications"), {
          userId: hostUid,
          title: "Event Deleted by Admin",
          message: `Your event "${title}" was deleted by platform administration (${auth.currentUser?.email || "Super Admin"}). Reason: ${reason}`,
          type: "event_deleted",
          eventId: eventId,
          createdAt: serverTimestamp(),
          read: false
        }).catch(() => {});
      }

      setDeleteModal({ isOpen: false, eventId: null, title: '', confirmText: '', reason: '' });
      fetchAllEvents();
    } catch (err) { console.error(err); alert("Failed to delete event."); }
  };

  // Sub-Event Approvals States
  const [approvalSearchTerm, setApprovalSearchTerm] = useState("");
  const [approvalStatusFilter, setApprovalStatusFilter] = useState("ALL");
  const [approvalParentFestFilter, setApprovalParentFestFilter] = useState("ALL");
  const [approvalPage, setApprovalPage] = useState(1);
  const [approvalRowsPerPage, setApprovalRowsPerPage] = useState(10);
  const [rejectionModalData, setRejectionModalData] = useState(null);
  const [subEventViewModalData, setSubEventViewModalData] = useState(null);
  const [customSubEvents, setCustomSubEvents] = useState([]);


  const fetchPulse = async () => {
    setFetchingPulse(true);
    setFetchingActivity(true);
    try {
      const localUser = JSON.parse(localStorage.getItem("user") || "{}");
      const college = localUser.institute || localUser.college || localUser.institute_name || localUser.university || "Unknown";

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
        env: db?.app?.options?.projectId || 'hubverse-apps'
      });

      // Also feed the Figma landing panel stats
      setDashStats({
        activeEvents: eventsTotal,
        registrations: regsTotal,
        revenue: 'N/A',
        checkinsToday: 'N/A',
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
      const college = localUser.institute || localUser.college || localUser.institute_name || localUser.university || "";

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

  // 🕒 Lazy Loading: Fetch heavy lists when the corresponding tab is active
  useEffect(() => {
    if (activeTab === 'users' || activeTab === 'admins') fetchUsers();
    if (activeTab === 'institutes' && institutes.length === 0) fetchInstitutes();
    if (activeTab === 'analytics' && analyticsData.registrationTrend.length === 0) fetchAnalytics();
  }, [activeTab]);

  useEffect(() => {
    let unsubE = () => { };
    let unsubF = () => { };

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
            .sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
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
      const detailsStr = typeof details === 'string' ? details : JSON.stringify(details || {});
      const userCollege = JSON.parse(localStorage.getItem('user') || "{}")?.institute || "";
      await AuditService.recordAuditLog({
        action,
        actor: currentUser?.displayName || currentUser?.email || "Master Admin",
        target: detailsStr,
        details: detailsStr,
        college: userCollege,
        severity: "INFO",
        status: "VERIFIED"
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
      }).sort((a, b) => a.timestampVal - b.timestampVal); // Sort in memory

      // Process Registration Trend
      const trendMap = {};
      regs.forEach(r => {
        trendMap[r.date] = (trendMap[r.date] || 0) + 1;
      });
      const registrationTrend = Object.keys(trendMap).map(date => ({ date, count: trendMap[date] }));

      // Process Revenue Trend
      const revMap = {};
      regs.forEach(r => {
        if (!r.date || (r.paymentStatus !== 'Success' && r.paymentStatus !== 'captured' && !r.paid)) return;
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

  const getCleanVal = (val) => {
    if (!val) return "";
    let str = String(val).trim();
    if (str.startsWith("v1:") || str.startsWith("v2:") || str.startsWith("gAAAAA")) {
      const dec = DataCipher._cache.get(str) || DataCipher.localDecrypt(str);
      if (dec && !dec.startsWith("v2:") && !dec.startsWith("v1:") && !dec.startsWith("gAAAAA")) {
        str = dec;
      } else {
        return "";
      }
    }
    // Clean any non-printable ASCII, unicode replacement or control garbage
    str = str.replace(/[\x00-\x1F\x7F-\x9F\uFFFD]/g, "").trim();
    return str;
  };

  const getUserAcademicInfo = (u) => {
    if (!u) return { roll: "N/A", branch: "N/A", year: "N/A", branchYear: "N/A", phone: "-", regs: 0, institute: "N/A" };
    const profile = decryptedProfiles[u.id] || {};
    let roll = getCleanVal(profile.roll_no || u.roll_no || profile.rollNumber || u.rollNumber || profile.rollNo || u.rollNo || "");
    let branch = getCleanVal(profile.branch || u.branch || profile.department || u.department || "");
    let year = getCleanVal(profile.year || u.year || profile.academic_year || u.academic_year || "");
    let phone = getCleanVal(profile.phone || u.phone || profile.mobile || u.mobile || profile.contact || u.contact || "");
    let institute = getCleanVal(profile.institute || u.institute || profile.college || u.college || profile.university || u.university || "");
    const regs = u.registrationsCount ?? u.registeredEvents?.length ?? u.registrations?.length ?? 0;

    // Normalize Year format
    let yearNum = "1";
    if (year) {
      const yearMatch = year.match(/([1-4])/);
      if (yearMatch) {
        yearNum = yearMatch[1];
        year = `${yearNum}${yearNum === '1' ? 'st' : yearNum === '2' ? 'nd' : yearNum === '3' ? 'rd' : 'th'} Year`;
      }
    }

    // Short branch abbreviation
    let shortBranch = getShortBranch(branch);

    // Dynamic auto-enrichment via IdentityService if branch or year is missing
    if ((!branch || branch === "N/A" || !year || year === "N/A") && roll && roll !== "N/A") {
      try {
        const memoKey = `details_${u.institute_id || "1"}_${roll.toUpperCase()}`;
        const cached = IdentityService.memo?.get(memoKey);
        if (cached && (cached.branch !== "N/A" || cached.year !== "N/A")) {
          if (!branch || branch === "N/A") branch = cached.branch;
          if (!year || year === "N/A") {
            year = cached.year;
            const yM = year.match(/([1-4])/);
            if (yM) yearNum = yM[1];
          }
          if (cached.branch) {
            shortBranch = getShortBranch(cached.branch);
          }
        } else {
          IdentityService.getDetails(roll, u.institute_id || "1").then(res => {
            if (res && (res.branch !== "N/A" || res.year !== "N/A")) {
              setDecryptedProfiles(prev => {
                if (prev[u.id]?.branch === res.branch && prev[u.id]?.year === res.year) return prev;
                return {
                  ...prev,
                  [u.id]: {
                    ...(prev[u.id] || {}),
                    branch: prev[u.id]?.branch || res.branch,
                    year: prev[u.id]?.year || res.year
                  }
                };
              });
            }
          }).catch(() => { });
        }
      } catch (_) { }
    }

    const branchYear = (shortBranch && shortBranch !== "N/A")
      ? `${shortBranch} • ${yearNum}`
      : (branch && branch !== "N/A") ? `${getShortBranch(branch)} • ${yearNum}` : (u.role === 'master' ? "Sample • 1" : "N/A");

    const shortInst = getShortInstitute(institute);

    return {
      roll: roll || (u.role === 'master' || !roll ? "N/A" : roll),
      branch: shortBranch || branch || "N/A",
      shortBranch: shortBranch || "N/A",
      year: year || "N/A",
      yearNum: yearNum,
      branchYear: branchYear,
      phone: phone || "-",
      regs: regs,
      institute: shortInst || "N/A"
    };
  };

  const renderData = (val) => {
    return getCleanVal(val) || "N/A";
  };

  const fetchUsers = async () => {
    setFetchingUsers(true);
    setError("");
    try {
      const getAdminRegistry = httpsCallable(functions, "getAdminUserRegistry");

      // Fetch both students and admins in parallel
      const [studentRes, adminRes] = await Promise.all([
        getAdminRegistry({ targetRole: 'student' }).catch(err => { console.warn("student fetch error:", err); return { data: [] }; }),
        getAdminRegistry({ targetRole: 'admin' }).catch(err => { console.warn("admin fetch error:", err); return { data: [] }; })
      ]);

      const rawStudents = studentRes.data || [];
      const rawAdmins = adminRes.data || [];
      const allRaw = [...rawStudents, ...rawAdmins];

      // 🔐 Batch Decrypt via Secure Cloud Tunnel
      const allTokens = [];
      allRaw.forEach(u => {
        if (u.name) allTokens.push(u.name);
        if (u.phone) allTokens.push(u.phone);
        if (u.mobile) allTokens.push(u.mobile);
        if (u.contact) allTokens.push(u.contact);
        if (u.institute) allTokens.push(u.institute);
        if (u.college) allTokens.push(u.college);
        if (u.university) allTokens.push(u.university);
        if (u.institute_name) allTokens.push(u.institute_name);
        if (u.roll_no) allTokens.push(u.roll_no);
        if (u.rollNumber) allTokens.push(u.rollNumber);
        if (u.rollNo) allTokens.push(u.rollNo);
        if (u.branch) allTokens.push(u.branch);
        if (u.department) allTokens.push(u.department);
        if (u.year) allTokens.push(u.year);
        if (u.academic_year) allTokens.push(u.academic_year);
      });

      if (allTokens.length > 0) {
        await DataCipher.decryptBatch([...new Set(allTokens.filter(Boolean))]);
      }

      const processList = async (list) => {
        const newProfiles = {};
        const decrypted = await Promise.all(list.map(async u => {
          const name = getCleanVal(u.name) || u.name || "Unnamed User";
          const phone = getCleanVal(u.phone || u.mobile || u.contact);
          const institute = getCleanVal(u.institute || u.college || u.university || u.institute_name);
          let roll_no = getCleanVal(u.roll_no || u.rollNumber || u.rollNo);
          let branch = getCleanVal(u.branch || u.department);
          let year = getCleanVal(u.year || u.academic_year);

          if (year) {
            const yearMatch = year.match(/([1-4])(?:st|nd|rd|th)?/i);
            if (yearMatch) {
              const num = yearMatch[1];
              const s = num === '1' ? '1st' : num === '2' ? '2nd' : num === '3' ? '3rd' : '4th';
              year = `${s} Year`;
            }
          }

          if ((!branch || branch === "N/A" || !year || year === "N/A") && roll_no) {
            try {
              const enriched = await IdentityService.getDetails(roll_no, u.institute_id || "1");
              if (!branch || branch === "N/A") branch = enriched?.branch || "";
              if (!year || year === "N/A") year = enriched?.year || "";
            } catch (_) { }
          }

          newProfiles[u.id] = {
            name,
            phone,
            institute,
            roll_no,
            branch,
            year
          };

          return {
            ...u,
            name,
            phone,
            institute,
            roll_no,
            rollNumber: roll_no,
            branch,
            department: branch,
            year
          };
        }));

        setDecryptedProfiles(prev => ({ ...prev, ...newProfiles }));
        return decrypted;
      };

      const [decryptedStudents, decryptedAdmins] = await Promise.all([
        processList(rawStudents),
        processList(rawAdmins)
      ]);

      setUsers(decryptedStudents);
      setAdmins(decryptedAdmins);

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
            return docSnap.exists() ? [{ id: docSnap.id, ...docSnap.data() }] : [];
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
      const createFn = httpsCallable(functions, "createUserIdentity");
      await createFn(newUserManual);

      setSuccess(`Identity for ${newUserManual.email} created successfully. (Default password: Hubverse@123)`);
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

  const handleTogglePauseRegistration = async (ev) => {
    const newRegistrationState = !(ev.registrationOpen !== false);
    const newStatusText = newRegistrationState ? 'Active' : 'Suspended';
    try {
      setLoading(true);
      const collectionName = ev.type === 'fest' ? 'fests' : 'events';
      await updateDoc(doc(db, collectionName, ev.id), {
        registrationOpen: newRegistrationState,
        status: newStatusText
      });
      setAllEvents(prev => prev.map(e => e.id === ev.id ? { ...e, registrationOpen: newRegistrationState, status: newStatusText } : e));
      await createAuditLog("EVENT_STATUS_CHANGE", `${newRegistrationState ? 'Resumed' : 'Suspended'} registrations for event: ${ev.title} (${ev.id})`);
      setSuccess(`Event ${ev.title} registrations ${newRegistrationState ? 'resumed' : 'suspended'}.`);
    } catch (err) {
      console.error("Pause/resume error:", err);
      setError("Failed to update event status.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleScanQr = async (ev) => {
    const newState = !(ev.scanQrEnabled !== false);
    try {
      const collectionName = ev.type === 'fest' ? 'fests' : 'events';
      await updateDoc(doc(db, collectionName, ev.id), { scanQrEnabled: newState });
      setAllEvents(prev => prev.map(e => e.id === ev.id ? { ...e, scanQrEnabled: newState } : e));
      setSuccess(`QR Entry Scanner ${newState ? 'enabled' : 'disabled'} for ${ev.title || ev.name}.`);
    } catch (err) {
      console.error("Toggle QR error:", err);
    }
  };

  const handleToggleFeedback = async (ev) => {
    const newState = !(ev.feedbackEnabled === true);
    try {
      const collectionName = ev.type === 'fest' ? 'fests' : 'events';
      await updateDoc(doc(db, collectionName, ev.id), { feedbackEnabled: newState });
      setAllEvents(prev => prev.map(e => e.id === ev.id ? { ...e, feedbackEnabled: newState } : e));
      setSuccess(`Feedback form ${newState ? 'opened' : 'closed'} for ${ev.title || ev.name}.`);
    } catch (err) {
      console.error("Toggle feedback error:", err);
    }
  };

  const handleCopyEventLink = (ev) => {
    const url = `${window.location.origin}/event/${ev.id}`;
    navigator.clipboard.writeText(url);
    setSuccess(`Event link copied to clipboard: ${url}`);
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
        'phone', 'mobile', 'contact', 'roll_no', 'rollNumber', 'rollNo', 'branch', 'department', 'year', 'academic_year', 'bio',
        'linkedin', 'instagram', 'job_title', 'company', 'state', 'name', 'address', 'pincode', 'institute', 'college'
      ];

      const decrypted = { ...u };
      await Promise.all(sensitiveFields.map(async field => {
        if (u[field]) {
          decrypted[field] = await DataCipher.decrypt(u[field]);
        }
      }));

      decrypted.roll_no = decrypted.roll_no || decrypted.rollNumber || decrypted.rollNo || u.roll_no || u.rollNumber || u.rollNo || "";
      decrypted.branch = decrypted.branch || decrypted.department || u.branch || u.department || "";
      decrypted.year = decrypted.year || decrypted.academic_year || u.year || "";
      decrypted.phone = decrypted.phone || decrypted.mobile || decrypted.contact || u.phone || u.mobile || "";
      decrypted.institute = decrypted.institute || decrypted.college || u.institute || u.college || "";

      if ((!decrypted.branch || decrypted.branch === "N/A" || !decrypted.year || decrypted.year === "N/A") && decrypted.roll_no) {
        try {
          const enriched = await IdentityService.getDetails(decrypted.roll_no, u.institute_id || "1");
          if (!decrypted.branch || decrypted.branch === "N/A") decrypted.branch = enriched?.branch || "";
          if (!decrypted.year || decrypted.year === "N/A") decrypted.year = enriched?.year || "";
        } catch (_) { }
      }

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

    const roleLower = (u.role || "").toLowerCase();

    // UI Validation overrides: Neither Master nor SuperAdmin can be promoted/demoted via this action
    if (roleLower === 'master') {
      setError("Cannot modify Master Admin accounts.");
      return;
    }

    if (roleLower === 'superadmin') {
      setError("Cannot modify Super Admin accounts.");
      return;
    }

    if (currentUser?.uid === u.id || localUser?.uid === u.id) {
      setError("You cannot modify your own role.");
      return;
    }

    const isCurrentlyAdmin = roleLower === 'admin';
    const newRole = isCurrentlyAdmin ? 'user' : 'admin';
    const actionText = isCurrentlyAdmin ? "demote this Admin to User" : "promote this User to Admin";

    if (!window.confirm(`Are you sure you want to ${actionText}?`)) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const isAdminRole = newRole === 'admin';
      try {
        const updateUserRoleFn = httpsCallable(functions, "updateUserRole");
        await updateUserRoleFn({ uid: u.id, newRole });
      } catch (fnErr) {
        console.warn("Cloud function updateUserRole failed, attempting direct Firestore update fallback:", fnErr?.message);
        const userRef = doc(db, "users", u.id);
        await updateDoc(userRef, {
          role: newRole,
          isAdmin: isAdminRole,
          authorities: isAdminRole ? ["admin", "host", "scanner", "events_manage"] : ["user"],
          permissions: {
            canHost: isAdminRole,
            canScan: isAdminRole,
            canManageEvents: isAdminRole,
            canViewTransactions: isAdminRole,
            adminConsole: isAdminRole
          },
          updatedAt: serverTimestamp()
        });
      }

      // Update foundUser state if currently filtered/searched
      if (foundUser && foundUser.id === u.id) {
        setFoundUser(prev => ({
          ...prev,
          role: newRole,
          isAdmin: isAdminRole,
          authorities: isAdminRole ? ["admin", "host", "scanner", "events_manage"] : ["user"]
        }));
      }

      const updatedUserObj = {
        ...u,
        role: newRole,
        isAdmin: isAdminRole,
        authorities: isAdminRole ? ["admin", "host", "scanner", "events_manage"] : ["user"]
      };

      if (newRole === 'admin') {
        // Move from users list to admins list immediately
        setUsers(prev => prev.filter(user => user.id !== u.id));
        setAdmins(prev => [updatedUserObj, ...prev.filter(user => user.id !== u.id)]);
      } else {
        // Move from admins list to users list immediately
        setAdmins(prev => prev.filter(user => user.id !== u.id));
        setUsers(prev => [updatedUserObj, ...prev.filter(user => user.id !== u.id)]);
      }

      setSuccess(`${u.name || 'User'} successfully ${newRole === 'admin' ? 'promoted to Admin with full permissions' : 'demoted to User'}.`);
    } catch (err) {
      console.error("Role update error:", err);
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
        console.log(`💠 Chunk ${Math.floor(i / CHUNK_SIZE) + 1} synced (${i + chunk.length}/${totalColleges})`);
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

  const logAuditAction = async (action, details) => {
    try {
      const user = auth.currentUser || currentUser;
      await addDoc(collection(db, "audit_logs"), {
        action,
        details,
        performed_by: {
          uid: user?.uid,
          email: user?.email || "superadmin@hubverse.in",
          name: user?.displayName || "Super Admin"
        },
        timestamp: serverTimestamp()
      });
    } catch (e) {
      console.warn("Audit log write failed:", e);
    }
  };

  const handleApproveSubEvent = async (subEv) => {
    try {
      if (!subEv) return;
      const subId = subEv.id;

      // Update local state immediately for instant UI response
      setCustomSubEvents(prev => {
        const filtered = prev.filter(p => p.id !== subId);
        return [{ ...subEv, status: 'approved' }, ...filtered];
      });

      // Update in Firestore
      try {
        const eventRef = doc(db, "events", subId);
        const eventSnap = await getDoc(eventRef);
        if (eventSnap.exists()) {
          await updateDoc(eventRef, {
            status: 'Active',
            approvalStatus: 'approved',
            is_active: true,
            published: true,
            approvedAt: serverTimestamp(),
            approvedBy: auth.currentUser?.email || 'superadmin'
          });
        } else {
          const festRef = doc(db, "fests", subId);
          const festSnap = await getDoc(festRef);
          if (festSnap.exists()) {
            await updateDoc(festRef, {
              status: 'Active',
              approvalStatus: 'approved',
              is_active: true,
              published: true,
              approvedAt: serverTimestamp(),
              approvedBy: auth.currentUser?.email || 'superadmin'
            });
          }
        }
      } catch (err) {
        console.warn("Firestore sub-event update skipped or failed:", err);
      }

      await logAuditAction("SUB_EVENT_APPROVED", `Approved sub-event "${subEv.title || subEv.name}" (${subId}) under "${subEv.parentEventTitle || 'Parent Fest'}"`);
      setSuccess(`Sub-event "${subEv.title || subEv.name}" approved and published successfully.`);
      if (subEventViewModalData?.id === subId) {
        setSubEventViewModalData(prev => ({ ...prev, status: 'approved' }));
      }
    } catch (err) {
      console.error("Approve Sub-Event Error:", err);
      setError("Failed to approve sub-event: " + err.message);
    }
  };

  const handleConfirmRejectSubEvent = async () => {
    if (!rejectionModalData?.subEv) return;
    try {
      const subEv = rejectionModalData.subEv;
      const reason = rejectionModalData.reason || 'Not approved by admin';
      const subId = subEv.id;

      // Update local state immediately
      setCustomSubEvents(prev => {
        const filtered = prev.filter(p => p.id !== subId);
        return [{ ...subEv, status: 'rejected', rejectionReason: reason }, ...filtered];
      });

      // Update in Firestore
      try {
        const eventRef = doc(db, "events", subId);
        const eventSnap = await getDoc(eventRef);
        if (eventSnap.exists()) {
          await updateDoc(eventRef, {
            status: 'rejected',
            approvalStatus: 'rejected',
            is_active: false,
            published: false,
            rejectionReason: reason,
            rejectedAt: serverTimestamp(),
            rejectedBy: auth.currentUser?.email || 'superadmin'
          });
        } else {
          const festRef = doc(db, "fests", subId);
          const festSnap = await getDoc(festRef);
          if (festSnap.exists()) {
            await updateDoc(festRef, {
              status: 'rejected',
              approvalStatus: 'rejected',
              is_active: false,
              published: false,
              rejectionReason: reason,
              rejectedAt: serverTimestamp(),
              rejectedBy: auth.currentUser?.email || 'superadmin'
            });
          }
        }
      } catch (err) {
        console.warn("Firestore sub-event reject skipped or failed:", err);
      }

      await logAuditAction("SUB_EVENT_REJECTED", `Rejected sub-event "${subEv.title || subEv.name}" (${subId}). Reason: ${reason}`);
      setSuccess(`Sub-event "${subEv.title || subEv.name}" marked as rejected.`);
      setRejectionModalData(null);
      if (subEventViewModalData?.id === subId) {
        setSubEventViewModalData(prev => ({ ...prev, status: 'rejected', rejectionReason: reason }));
      }
    } catch (err) {
      console.error("Reject Sub-Event Error:", err);
      setError("Failed to reject sub-event: " + err.message);
    }
  };

  // ── QR SCANNER STATE ──
  const [showQRScanner, setShowQRScanner] = React.useState(false);
  const [qrStatus, setQrStatus] = React.useState('');
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const rafRef = React.useRef(null);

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
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    canvas.width = video.videoWidth;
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
    } catch (e) { }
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
          videoRef.current.play().catch(() => { });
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
    { icon: ICON_HOST_ACT, title: 'Host an Event', sub: 'Launch new technical events', cta: 'Get Started', path: '/superadmin/host/create', onCard: () => navigate('/superadmin/host/create', { state: { from: location.pathname + location.search } }) },
    { icon: ICON_QR, title: 'QR Scanner', sub: 'Verify attendees instantly', cta: 'Open Scanner', path: null, onCard: startQRScanner },
    { icon: ICON_TRANSACT, title: 'Transactions', sub: 'Track payment analytics', cta: 'View All', path: null, onCard: () => { setActiveGroup('events'); setActiveTab('transactions'); } },
    { icon: ICON_QR, title: 'Hub', sub: "Generate Links and QR codes", cta: 'Create', path: '/superadmin/hub', onCard: () => navigate('/superadmin/hub', { state: { from: location.pathname + location.search } }) },
  ];

  const quickLinks = [
    { icon: ICON_EVENTS, label: 'Host Operations', onLink: () => { setActiveGroup('events'); setActiveTab('events'); } },
    { icon: ICON_ANALYTICS, label: 'Academic Management', onLink: () => { setActiveGroup('academic'); setActiveTab('academic'); } },
    { icon: ICON_USERS_IC, label: 'User Directory', onLink: () => { setActiveGroup('users'); setActiveTab('users'); } },
    { icon: ICON_TRANSACT, label: 'Transactions', onLink: () => { setActiveGroup('events'); setActiveTab('transactions'); } },
    { icon: ICON_QR, label: 'Hub & QR Codes', onLink: () => navigate('/superadmin/hub', { state: { from: location.pathname + location.search } }) },
  ];

  const statCards = [
    { icon: ICON_EVENTS, label: 'Active Events', value: dashLoading ? '...' : dashStats.activeEvents },
    { icon: ICON_USERS_IC, label: 'Registrations', value: dashLoading ? '...' : dashStats.registrations.toLocaleString() },
    { icon: ICON_REVENUE, label: 'Revenue', value: dashLoading ? '...' : dashStats.revenue },
    { icon: ICON_CHECKIN, label: 'Check-ins Today', value: dashLoading ? '...' : dashStats.checkinsToday },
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
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); navigate('/superadmin/host/create', { state: { from: location.pathname + location.search } }); }}>
                  <Plus size={18} strokeWidth={2} />
                  <span>Create Event</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); startQRScanner(); }}>
                  <QrCode size={18} strokeWidth={2} />
                  <span>Scan QR Checkin</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); setActiveGroup('users'); setActiveTab('users'); }}>
                  <Users size={18} strokeWidth={2} />
                  <span>Manage Users</span>
                </div>
                <div className="ah-qc-item" onClick={() => { setOpenMenu(null); setActiveGroup('events'); setActiveTab('transactions'); }}>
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
              <img src={searchIcon} alt="Search" className="ah-nav-icon" width="26" height="26" />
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
              aria-label="Account menu"
              title="Profile"
              onClick={() => navigate('/superadmin/profile')}
            >
              <img src={profileIcon} alt="Profile" className="ah-nav-icon ah-nav-icon--profile" width="25" height="26" />
            </button>
          </div>
        </div>
      </header>

      {/* ════════ LEVEL 2 SECONDARY SUB-NAVIGATION BAR ════════ */}
      {activeGroup === 'events' && (
        <div className="topnav-level2">
          <button className={`topnav-sub-item ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>Host Operations</button>
          <button className={`topnav-sub-item ${activeTab === 'approvals' ? 'active' : ''}`} onClick={() => setActiveTab('approvals')}>Sub-Event Approvals</button>
          <button className={`topnav-sub-item ${activeTab === 'transactions' ? 'active' : ''}`} onClick={() => setActiveTab('transactions')}>Transactions</button>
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
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                              <p className="ah-activity-title">{meta.title}</p>
                              <p className="ah-activity-time" style={{ margin: 0, fontSize: '11px', color: 'rgba(26,26,26,0.5)' }}>
                                {item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp)}
                              </p>
                            </div>
                            <p className="ah-activity-desc">{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>
                            {item.performed_by?.email && (
                              <p style={{ fontSize: '11px', color: 'rgba(26,26,26,0.6)', marginTop: '4px', fontStyle: 'italic' }}>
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
                      <div key={i} className="ah-quick-link" onClick={() => link.onLink ? link.onLink() : navigate(link.path)}>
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

          {activeTab === 'transactions' && (
            <TransactionCenter embedded={true} />
          )}

          {activeTab === 'academic' && (
            <AcademicManagement />
          )}

          {activeTab === 'approvals' && (() => {
            // Gather real sub-events from allEvents
            const realSubEvents = allEvents.filter(e =>
              e.is_sub_event ||
              e.isSubEvent ||
              e.parentEventId ||
              e.parentFestId ||
              e.festId ||
              e.approvalStatus === 'pending' ||
              e.status === 'pending_approval' ||
              (e.status && ['pending', 'pending_approval', 'approved', 'rejected'].includes(e.status.toLowerCase()) && (e.parentEventId || e.parentFest || e.parentEventTitle))
            );

            let combined = [];

            if (realSubEvents.length > 0) {
              realSubEvents.forEach(r => {
                const parentEv = r.parentEventId ? allEvents.find(p => p.id === r.parentEventId) : null;
                const parentTitle = r.parentEventTitle || r.parentFest || parentEv?.title || parentEv?.name || (r.parentEventId ? `Event #${r.parentEventId}` : "Parent Event");

                let dateStr = "Recently";
                if (r.submittedDate) dateStr = r.submittedDate;
                else if (r.startDate) dateStr = r.startDate;
                else if (r.createdAt?.toDate) dateStr = r.createdAt.toDate().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                else if (r.created_at?.toDate) dateStr = r.created_at.toDate().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

                let timeStr = "";
                if (r.submittedTime) timeStr = r.submittedTime;
                else if (r.time) timeStr = r.time;
                else if (r.createdAt?.toDate) timeStr = r.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                else if (r.created_at?.toDate) timeStr = r.created_at.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                combined.push({
                  id: r.id,
                  title: r.title || r.name || "Untitled Sub-Event",
                  category: r.category || r.type || "Sub-Event",
                  parentEventTitle: parentTitle,
                  parentEventId: r.parentEventId || r.festId || parentEv?.id || "N/A",
                  submittedDate: dateStr,
                  submittedTime: timeStr,
                  status: r.approvalStatus || r.status || "pending",
                  coordinatorName: r.coordinatorName || r.organizer || r.authorName || r.contactName || "Club Coordinator",
                  club: r.club || r.department || r.organization || "Student Club",
                  email: r.email || r.createdBy || r.contactEmail || "",
                  description: r.description || r.about || "No description provided.",
                  venue: r.venue || r.location || "TBD",
                  iconType: r.iconType || r.category || "code",
                  rejectionReason: r.rejectionReason || ""
                });
              });
            }

            if (customSubEvents.length > 0) {
              customSubEvents.forEach(updated => {
                const idx = combined.findIndex(c => c.id === updated.id);
                if (idx >= 0) combined[idx] = { ...combined[idx], ...updated };
              });
            }

            // Get unique parent fests list
            const parentFestOptions = Array.from(new Set(combined.map(item => item.parentEventTitle).filter(Boolean)));

            // Filtering
            let filtered = combined.filter(item => {
              // Status filter
              if (approvalStatusFilter !== "ALL" && item.status?.toLowerCase() !== approvalStatusFilter.toLowerCase()) {
                return false;
              }
              // Parent Fest filter
              if (approvalParentFestFilter !== "ALL" && item.parentEventTitle !== approvalParentFestFilter) {
                return false;
              }
              // Search filter
              if (approvalSearchTerm.trim()) {
                const queryStr = approvalSearchTerm.toLowerCase();
                const matchesName = (item.title || "").toLowerCase().includes(queryStr);
                const matchesParentName = (item.parentEventTitle || "").toLowerCase().includes(queryStr);
                const matchesId = (item.id || "").toLowerCase().includes(queryStr);
                const matchesParentId = (item.parentEventId || "").toLowerCase().includes(queryStr);
                const matchesCategory = (item.category || "").toLowerCase().includes(queryStr);
                const matchesCoordinator = (item.coordinatorName || "").toLowerCase().includes(queryStr);
                if (!matchesName && !matchesParentName && !matchesId && !matchesParentId && !matchesCategory && !matchesCoordinator) {
                  return false;
                }
              }
              return true;
            });

            // Pagination calculations
            const totalItems = filtered.length;
            const totalApprovalPages = Math.ceil(totalItems / approvalRowsPerPage) || 1;
            const startIdx = (approvalPage - 1) * approvalRowsPerPage;
            const paginatedApprovals = filtered.slice(startIdx, startIdx + approvalRowsPerPage);

            const getCategoryIcon = (iconType) => {
              const type = (iconType || "").toLowerCase();
              if (type.includes("code") || type.includes("coding")) return <Code size={18} color="#7D4C33" />;
              if (type.includes("game") || type.includes("cyber")) return <Gamepad2 size={18} color="#7D4C33" />;
              if (type.includes("fun") || type.includes("coffee")) return <Coffee size={18} color="#7D4C33" />;
              if (type.includes("design") || type.includes("pencil")) return <Pencil size={18} color="#7D4C33" />;
              if (type.includes("pitch") || type.includes("mic") || type.includes("speaker")) return <Mic size={18} color="#7D4C33" />;
              return <FileText size={18} color="#7D4C33" />;
            };

            return (
              <div className="pe-container animate-in">
                {/* 1. Page Header Row */}
                <div className="pe-header-row" style={{ marginBottom: '24px' }}>
                  <div>
                    <h1 className="pe-title">Sub-Event Approvals</h1>
                    <p className="pe-subtitle">Review and approve sub-events created under major events and fests.</p>
                  </div>

                  {/* Top Right Status Filter Dropdown */}
                  <div className="sea-top-filter-wrap">
                    <select
                      className="sea-top-select"
                      value={approvalStatusFilter}
                      onChange={e => { setApprovalStatusFilter(e.target.value); setApprovalPage(1); }}
                    >
                      <option value="ALL">All Status</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                </div>

                {/* 2. Search + Filter Toolbar */}
                <div className="sea-toolbar-card">
                  <div className="sea-search-wrap">
                    <Search size={18} color="#A09085" className="sea-search-icon" />
                    <input
                      type="text"
                      className="sea-search-input"
                      placeholder="Search by sub-event name, event name or ID..."
                      value={approvalSearchTerm}
                      onChange={e => { setApprovalSearchTerm(e.target.value); setApprovalPage(1); }}
                    />
                  </div>

                  {/* Parent Fest Filter Dropdown */}
                  <div className="sea-filter-item">
                    <select
                      className="sea-toolbar-select"
                      value={approvalParentFestFilter}
                      onChange={e => { setApprovalParentFestFilter(e.target.value); setApprovalPage(1); }}
                    >
                      <option value="ALL">All Parent Fests</option>
                      {parentFestOptions.map(fest => (
                        <option key={fest} value={fest}>{fest}</option>
                      ))}
                    </select>
                  </div>

                  {/* Status Filter in Toolbar */}
                  <div className="sea-filter-item">
                    <select
                      className="sea-toolbar-select"
                      value={approvalStatusFilter}
                      onChange={e => { setApprovalStatusFilter(e.target.value); setApprovalPage(1); }}
                    >
                      <option value="ALL">All Status</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>

                  {/* Refresh Button */}
                  <button
                    type="button"
                    className="sea-refresh-btn"
                    onClick={() => { fetchPulse(); setSuccess("Approval requests refreshed."); }}
                    title="Refresh Requests"
                  >
                    <RotateCw size={16} color="#5C3D2E" className={fetchingPulse ? "animate-spin" : ""} />
                  </button>
                </div>

                {/* 3. Approval Table Card */}
                <div className="sea-table-card">
                  {paginatedApprovals.length === 0 ? (
                    <div className="sea-empty-state">
                      <AlertCircle size={44} color="#C4A484" style={{ marginBottom: '12px' }} />
                      <h3 className="sea-empty-title">No sub-event requests found</h3>
                      <p className="sea-empty-desc">
                        {approvalParentFestFilter !== "ALL"
                          ? `No sub-events found for ${approvalParentFestFilter}.`
                          : "Approved and pending sub-events will appear here when available."
                        }
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="sea-table-wrapper">
                        <table className="sea-table">
                          <thead>
                            <tr>
                              <th>SUB-EVENT ID & NAME</th>
                              <th>PARENT EVENT</th>
                              <th>SUBMITTED ON</th>
                              <th>STATUS</th>
                              <th>SUBMITTED BY</th>
                              <th style={{ textAlign: 'right' }}>ACTIONS</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedApprovals.map(item => (
                              <tr key={item.id}>
                                {/* SUB-EVENT ID & NAME */}
                                <td>
                                  <div className="sea-subevent-cell">
                                    <div className="sea-icon-box">
                                      {getCategoryIcon(item.iconType || item.category)}
                                    </div>
                                    <div>
                                      <div className="sea-item-title">{item.title || item.name}</div>
                                      <div className="sea-item-id">{item.id}</div>
                                      <div className="sea-item-category">{item.category || "Coding Competition"}</div>
                                    </div>
                                  </div>
                                </td>

                                {/* PARENT EVENT */}
                                <td>
                                  <div className="sea-parent-cell">
                                    <div className="sea-parent-title">{item.parentEventTitle || "TechVerse 2026"}</div>
                                    <div className="sea-parent-id">{item.parentEventId || "EVT-2026-001234"}</div>
                                  </div>
                                </td>

                                {/* SUBMITTED ON */}
                                <td>
                                  <div className="sea-datetime-cell">
                                    <div className="sea-datetime-row">
                                      <Calendar size={13} color="#8A5A44" />
                                      <span>{item.submittedDate || "10 Nov 2026"}</span>
                                    </div>
                                    <div className="sea-datetime-row">
                                      <Clock size={13} color="#8A5A44" />
                                      <span>{item.submittedTime || "02:45 PM"}</span>
                                    </div>
                                  </div>
                                </td>

                                {/* STATUS */}
                                <td>
                                  <span className={`sea-status-badge sea-badge-${item.status?.toLowerCase() || 'pending'}`}>
                                    {item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : "Pending"}
                                  </span>
                                </td>

                                {/* SUBMITTED BY */}
                                <td>
                                  <div className="sea-submittedby-cell">
                                    <div className="sea-coord-name">{item.coordinatorName || "Rahul Sharma"}</div>
                                    <div className="sea-coord-club">{item.club || "Tech Club"}</div>
                                    <div className="sea-coord-email">{item.email || "rahul@jntuh.ac.in"}</div>
                                  </div>
                                </td>

                                {/* ACTIONS */}
                                <td style={{ textAlign: 'right' }}>
                                  <div className="sea-actions-wrap">
                                    <button
                                      type="button"
                                      className="sea-action-btn sea-btn-approve"
                                      onClick={() => handleApproveSubEvent(item)}
                                      title="Approve Sub-Event"
                                      disabled={item.status === 'approved'}
                                    >
                                      <Check size={16} color="#166534" />
                                    </button>

                                    <button
                                      type="button"
                                      className="sea-action-btn sea-btn-reject"
                                      onClick={() => setRejectionModalData({ subEv: item, reason: '' })}
                                      title="Reject Sub-Event"
                                      disabled={item.status === 'rejected'}
                                    >
                                      <X size={16} color="#991B1B" />
                                    </button>

                                    <button
                                      type="button"
                                      className="sea-action-btn sea-btn-view"
                                      onClick={() => setSubEventViewModalData(item)}
                                      title="View Full Details"
                                    >
                                      <Eye size={16} color="#7D4C33" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Table Footer / Pagination */}
                      <div className="sea-pagination-bar">
                        <div className="sea-rows-selector">
                          <span>Rows per page:</span>
                          <select
                            value={approvalRowsPerPage}
                            onChange={e => { setApprovalRowsPerPage(Number(e.target.value)); setApprovalPage(1); }}
                          >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                          </select>
                        </div>

                        <div className="sea-page-controls">
                          <button
                            type="button"
                            className="sea-page-btn"
                            onClick={() => setApprovalPage(p => Math.max(1, p - 1))}
                            disabled={approvalPage === 1}
                          >
                            &lt;
                          </button>
                          {Array.from({ length: totalApprovalPages }, (_, i) => i + 1).map(pageNum => (
                            <button
                              key={pageNum}
                              type="button"
                              className={`sea-page-num ${approvalPage === pageNum ? 'active' : ''}`}
                              onClick={() => setApprovalPage(pageNum)}
                            >
                              {pageNum}
                            </button>
                          ))}
                          <button
                            type="button"
                            className="sea-page-btn"
                            onClick={() => setApprovalPage(p => Math.min(totalApprovalPages, p + 1))}
                            disabled={approvalPage === totalApprovalPages}
                          >
                            &gt;
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* 4. Bottom Info Note */}
                <div className="sea-footer-note">
                  <AlertCircle size={14} color="#8A5A44" />
                  <span>Approved sub-events will be published under their parent event and visible to users.</span>
                </div>
              </div>
            );
          })()}

          {activeTab === 'events' && (() => {
            let filteredEvents = allEvents || [];
            if (eventSearchTerm.trim()) {
              const q = eventSearchTerm.toLowerCase().trim();
              filteredEvents = filteredEvents.filter(e =>
                (e.title || e.name || '').toLowerCase().includes(q) ||
                (e.id || '').toLowerCase().includes(q) ||
                (e.category || e.type || '').toLowerCase().includes(q)
              );
            }

            if (filterMonth !== 'All months') {
              filteredEvents = filteredEvents.filter(e => {
                const raw = e.date || e.startDate || e.start_date;
                if (!raw) return false;
                const d = new Date(raw?.seconds ? raw.seconds * 1000 : raw);
                if (isNaN(d.getTime())) return false;
                return d.toLocaleString('default', { month: 'long', year: 'numeric' }) === filterMonth;
              });
            }

            const total = (allEvents || []).length;
            const active = (allEvents || []).filter(e => e.status === 'Active' || e.is_active || e.registrationOpen !== false).length;
            const totalRegs = (allEvents || []).reduce((acc, curr) => acc + (curr.registrationsCount || curr.delegatesCount || curr.registeredCount || 0), 0);

            return (
              <div className="hm-admin-events-container" style={{ width: '100%', animation: 'fadeUp 0.4s ease-out both' }}>
                {/* ── PAGE HEADER ── */}
                <div className="hm-page-header">
                  <div className="hm-header-left">
                    <h1 className="hm-page-title">Manage Events</h1>
                    <p className="hm-page-subtitle">Track registrations, manage resources, and oversee your events.</p>
                  </div>
                  <motion.button
                    type="button"
                    className="hm-create-btn"
                    onClick={() => navigate('/superadmin/host/create', { state: { from: location.pathname + location.search } })}
                    whileHover={{ y: -3, filter: 'brightness(1.1)' }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <Plus size={22} className="hm-create-btn-icon" />
                    Create Event
                  </motion.button>
                </div>

                {/* ── FILTER BAR ── */}
                <div className="hm-filter-bar" ref={filterRef} style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  <span className="hm-filter-label">Filter:</span>
                  <div className="hm-nav-action-wrap" style={{ position: 'relative' }}>
                    <div
                      className="hm-filter-select"
                      onClick={() => setFilterOpen(o => !o)}
                      role="button"
                      tabIndex={0}
                    >
                      <span>{filterMonth}</span>
                      <ChevronDown
                        className="hm-filter-chevron"
                        size={16}
                        style={{ transform: filterOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', marginLeft: 'auto' }}
                      />
                    </div>
                    <AnimatePresence>
                      {filterOpen && (
                        <motion.div
                          className="hm-filter-dropdown"
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.18 }}
                        >
                          {availableMonths.map(m => (
                            <div
                              key={m}
                              className={`hm-filter-option ${filterMonth === m ? 'active' : ''}`}
                              onClick={() => { setFilterMonth(m); setFilterOpen(false); }}
                            >
                              {m}
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="sea-search-box" style={{ maxWidth: '340px', margin: 0, background: '#FFFFFF', border: '0.75px solid rgba(75, 54, 33, 0.2)', borderRadius: '10px', height: '41px' }}>
                    <Search size={16} color="#8A5A44" className="sea-search-icon" />
                    <input
                      type="text"
                      placeholder="Search events by title..."
                      value={eventSearchTerm}
                      onChange={e => setEventSearchTerm(e.target.value)}
                      style={{ border: 'none', background: 'transparent' }}
                    />
                  </div>

                  <button
                    type="button"
                    className="sea-refresh-btn"
                    onClick={fetchAllEvents}
                    disabled={fetchingEvents}
                    title="Refresh Events"
                    style={{ marginLeft: 'auto' }}
                  >
                    {fetchingEvents ? "..." : <RotateCw size={18} color="#7D4C33" />}
                  </button>
                </div>

                {/* ── STATS ROW ── */}
                <div className="hm-stats-row">
                  <motion.div
                    className="hm-stat-card"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    whileHover={{ y: -4, boxShadow: '0px 16px 30px rgba(139,90,43,0.14)' }}
                  >
                    <div className="hm-stat-icon-wrap">
                      <Calendar size={24} style={{ color: 'var(--hm-brown, #8B5A2B)' }} />
                    </div>
                    <p className="hm-stat-value">{total}</p>
                    <p className="hm-stat-label">Total Events</p>
                  </motion.div>

                  <motion.div
                    className="hm-stat-card"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    whileHover={{ y: -4, boxShadow: '0px 16px 30px rgba(139,90,43,0.14)' }}
                  >
                    <div className="hm-stat-icon-wrap">
                      <CheckCircle2 size={24} style={{ color: 'var(--hm-brown, #8B5A2B)' }} />
                    </div>
                    <p className="hm-stat-value">{active}</p>
                    <p className="hm-stat-label">Active</p>
                  </motion.div>

                  <motion.div
                    className="hm-stat-card"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    whileHover={{ y: -4, boxShadow: '0px 16px 30px rgba(139,90,43,0.14)' }}
                  >
                    <div className="hm-stat-icon-wrap">
                      <Users size={24} style={{ color: 'var(--hm-brown, #8B5A2B)' }} />
                    </div>
                    <p className="hm-stat-value">{totalRegs}</p>
                    <p className="hm-stat-label">Registrations</p>
                  </motion.div>
                </div>

                {/* ── EVENTS: EMPTY STATE OR GRID ── */}
                {fetchingEvents && filteredEvents.length === 0 ? (
                  <div className="hm-loading" style={{ textAlign: 'center', padding: '60px', color: '#8A5A44', fontWeight: 600 }}>Loading events...</div>
                ) : filteredEvents.length === 0 ? (
                  <motion.div
                    className="hm-empty-state"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  >
                    <div className="hm-empty-icon-wrap">
                      <Search size={28} style={{ color: 'var(--hm-brown, #8B5A2B)' }} />
                    </div>
                    <h3 className="hm-empty-title">No events found</h3>
                    <p className="hm-empty-sub">
                      {eventSearchTerm.trim()
                        ? `No events match "${eventSearchTerm}".`
                        : `No events available in ${filterMonth}.`}
                    </p>
                    {(eventSearchTerm.trim() || filterMonth !== 'All months') && (
                      <button
                        type="button"
                        className="hm-empty-cta"
                        onClick={() => { setEventSearchTerm(''); setFilterMonth('All months'); }}
                      >
                        Clear filters
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <div className="hm-events-grid">
                    <AnimatePresence>
                      {filteredEvents.map((event) => (
                        <HostEventManagementCard
                          key={event.id}
                          event={event}
                          onShare={(ev, mode) => setShareModal({ isOpen: true, event: ev, mode })}
                          onAnnounce={(ev) => setAnnounceModal({ isOpen: true, eventId: ev.id, title: ev.title || ev.name })}
                          onDelete={(id, title) => handleDeleteEvent(id, title)}
                          onExportStats={(id, title) => handleExportEventCounts(id, title)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'audit' && (
            <div className="admin-users-section">
              <div className="admin-search-container">
                <h2 className="admin-title" style={{ fontSize: '20px' }}>Master Audit Ledger</h2>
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
                          <div style={{ fontSize: '11px', fontWeight: '800', opacity: 0.6 }}>
                            {log.timestamp?.toDate().toLocaleString() || "Syncing..."}
                          </div>
                        </td>
                        <td>
                          <div className="host-info">
                            <div style={{ fontSize: '12px', fontWeight: '800' }}>{log.performed_by?.name || "System"}</div>
                            <div style={{ fontSize: '10px', opacity: 0.6 }}>{log.performed_by?.email}</div>
                          </div>
                        </td>
                        <td>
                          <span className={`role-badge ${log.action === 'PURGE_EVENT' || log.action === 'EVENT_DELETED' ? 'student' : 'admin'}`}>
                            {log.action}
                          </span>
                        </td>
                        <td>
                          <div className="audit-detail-cell" style={{ fontSize: '12px', lineHeight: '1.4', maxWidth: '350px' }}>
                            {typeof log.details === 'string' && log.details.includes('(') ? (
                              <>
                                <span style={{ opacity: 0.7 }}>{log.details.split(':')[0]}: </span>
                                <span style={{ fontWeight: '800', color: 'var(--api-blue)' }}>
                                  {log.details.split(':')[1]?.split('(')[0]}
                                </span>
                                <div style={{ fontSize: '10px', opacity: 0.5, marginTop: '4px', fontFamily: 'monospace' }}>
                                  ID: {log.details.split('(')[1]?.replace(')', '')}
                                </div>
                              </>
                            ) : (
                              <span style={{ fontWeight: '600' }}>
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
                  <div style={{ textAlign: 'center', padding: '60px', opacity: 0.5 }}>
                    <div style={{ fontSize: '32px', marginBottom: '10px' }}>🔍</div>
                    <p>No audit records found. Any new admin actions will appear here in real-time.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {['users', 'admins'].includes(activeTab) && (() => {
            const baseList = activeTab === 'admins' ? admins : users;
            const instSummary = {};
            baseList.forEach(u => {
              const raw = (u.institute || "Unknown").trim();
              const key = raw.toUpperCase();
              if (!instSummary[key]) {
                instSummary[key] = { name: raw, count: 0 };
              }
              instSummary[key].count++;
            });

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
              if (activeTab === 'users') {
                filteredUsers = filteredUsers.filter(u => {
                  const roleStr = (u.role || "student").toLowerCase();
                  if (selectedInstFilter === "student") return roleStr === "student" || roleStr === "user";
                  if (selectedInstFilter === "faculty") return roleStr === "faculty";
                  if (selectedInstFilter === "admin") return ["admin", "host", "coadmin"].includes(roleStr);
                  const yearStr = String(u.year || (decryptedProfiles[u.id]?.year) || "Unknown");
                  return yearStr.includes(selectedInstFilter) || selectedInstFilter === yearStr;
                });
              } else if (activeTab === 'admins') {
                filteredUsers = filteredUsers.filter(u => {
                  const catStr = String(u.category || (decryptedProfiles[u.id]?.category) || u.department || "Unknown").toLowerCase();
                  if (selectedInstFilter === 'Others') {
                    return !['student chapter', 'club', 'department'].some(c => catStr.includes(c));
                  }
                  return catStr.includes(selectedInstFilter.toLowerCase());
                });
              } else {
                filteredUsers = filteredUsers.filter(u => (u.institute || "Unknown").trim().toUpperCase() === selectedInstFilter.toUpperCase());
              }
            }

            const displayUsers = foundUser ? [foundUser] : filteredUsers;

            const totalStudentsCount = users.filter(u => (u.role || '').toLowerCase() !== 'faculty').length;
            const facultyCount = users.filter(u => (u.role || '').toLowerCase() === 'faculty').length;
            const adminsCount = admins.length;
            const totalUsersCount = totalStudentsCount + facultyCount + adminsCount;
            const studentsCount = totalStudentsCount;

            return (
              <div className="um-container">
                <header className="um-header">
                  <h1 className="um-title">User Management</h1>
                  <p className="um-subtitle">Manage all users, roles and access</p>
                </header>

                <div className="um-tabs-row">
                  <div className="um-tabs-container">
                    <button className={`um-tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>User Registry</button>
                    <button className={`um-tab ${activeTab === 'admins' ? 'active' : ''}`} onClick={() => setActiveTab('admins')}>Host Accounts</button>
                  </div>
                  <button type="button" className="um-add-user-btn" onClick={() => setShowCreateModal(true)}>
                    <Plus size={16} strokeWidth={2.5} /> Add User
                  </button>
                </div>

                <div className="um-control-bar">
                  <div className="um-search-box">
                    <Search size={18} color="#8A5A44" className="um-search-icon" onClick={triggerServerSearch} title="Click to search server" />
                    <input
                      type="text"
                      placeholder="Search by name, email, or role"
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                      onKeyDown={handleUserSearchKeyPress}
                    />
                  </div>

                  <div className="um-controls-right">
                    <select
                      className="um-filter-control"
                      value={selectedInstFilter}
                      onChange={(e) => setSelectedInstFilter(e.target.value)}
                    >
                      {activeTab === 'users' ? (
                        <>
                          <option value="ALL">All Roles</option>
                          <option value="student">Students</option>
                          <option value="faculty">Faculty</option>
                          <option value="admin">Admins</option>
                        </>
                      ) : activeTab === 'admins' ? (
                        <>
                          <option value="ALL">All Roles</option>
                          <option value="Student Chapter">Student Chapters</option>
                          <option value="Club">Clubs</option>
                          <option value="Department">Departments</option>
                          <option value="Others">Others</option>
                        </>
                      ) : (
                        <>
                          <option value="ALL">All Roles</option>
                          {Object.entries(instSummary)
                            .sort((a, b) => b[1].count - a[1].count)
                            .map(([key, data]) => (
                              <option key={key} value={key}>{data.name} ({data.count})</option>
                            ))}
                        </>
                      )}
                    </select>

                    <select className="um-filter-control" defaultValue="ALL">
                      <option value="ALL">All Status</option>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>

                    <button type="button" className="um-refresh-btn" onClick={fetchUsers} disabled={fetchingUsers} title="Refresh Users">
                      {fetchingUsers ? "..." : <RotateCw size={18} color="#7D4C33" />}
                    </button>

                    <div className="um-view-toggle">
                      <button
                        className={`um-view-toggle-btn ${userViewMode === 'grid' ? 'active' : ''}`}
                        onClick={() => setUserViewMode('grid')}
                      >
                        <LayoutGrid size={16} />
                      </button>
                      <button
                        className={`um-view-toggle-btn ${userViewMode === 'list' ? 'active' : ''}`}
                        onClick={() => setUserViewMode('list')}
                      >
                        <List size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="um-stats-grid">
                  <div className="um-stat-card">
                    <div className="um-stat-icon-wrap"><Users size={22} color="#7D4C33" strokeWidth={2} /></div>
                    <div className="um-stat-info">
                      <div className="um-stat-label">Total Users</div>
                      <div className="um-stat-value">{totalUsersCount}</div>
                      <div className="um-stat-sub">Across all roles</div>
                    </div>
                  </div>
                  <div className="um-stat-card">
                    <div className="um-stat-icon-wrap"><GraduationCap size={22} color="#7D4C33" strokeWidth={2} /></div>
                    <div className="um-stat-info">
                      <div className="um-stat-label">Students</div>
                      <div className="um-stat-value">{studentsCount}</div>
                      <div className="um-stat-sub">Active users</div>
                    </div>
                  </div>
                  <div className="um-stat-card">
                    <div className="um-stat-icon-wrap"><Briefcase size={22} color="#7D4C33" strokeWidth={2} /></div>
                    <div className="um-stat-info">
                      <div className="um-stat-label">Faculty</div>
                      <div className="um-stat-value">{facultyCount}</div>
                      <div className="um-stat-sub">Active users</div>
                    </div>
                  </div>
                  <div className="um-stat-card">
                    <div className="um-stat-icon-wrap"><Shield size={22} color="#7D4C33" strokeWidth={2} /></div>
                    <div className="um-stat-info">
                      <div className="um-stat-label">Admins</div>
                      <div className="um-stat-value">{adminsCount}</div>
                      <div className="um-stat-sub">Active users</div>
                    </div>
                  </div>
                </div>

                {error && <div className="admin-error" style={{ marginBottom: '20px' }}>{error}</div>}
                {success && <div className="admin-error" style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', marginBottom: '20px' }}>{success}</div>}

                {displayUsers.length === 0 ? (
                  <div className="um-empty-state">
                    <div className="um-empty-icon">👥</div>
                    <h3>No users found</h3>
                    <p>Try adjusting your search or filters.</p>
                  </div>
                ) : userViewMode === 'list' ? (
                  <div className="um-table-container">
                    <table className="um-users-table">
                      <thead>
                        <tr>
                          <th>Identity</th>
                          <th>Roll Number</th>
                          <th>Contact</th>
                          <th>Branch & Year</th>
                          <th>Institute</th>
                          <th>Role</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayUsers.map(u => (
                          <React.Fragment key={u.id}>
                            <tr className={`um-users-table-row ${expandedUserId === u.id ? 'active' : ''}`}>
                              <td>
                                <div className="um-user-cell">
                                  <div className="um-avatar">
                                    {u.google_picture || u.picture ? (
                                      <img src={u.google_picture || u.picture} alt="" />
                                    ) : (
                                      <span>{(u.name || "U")[0].toUpperCase()}</span>
                                    )}
                                  </div>
                                  <div className="um-user-details">
                                    <div className="um-name">{u.name || "Unnamed User"}</div>
                                    <div className="um-email">{u.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                {(() => {
                                  const info = getUserAcademicInfo(u);
                                  return (
                                    <span style={{ fontFamily: 'monospace', fontWeight: '700', color: '#7D4C33', background: '#F8F4F0', padding: '4px 8px', borderRadius: '6px', fontSize: '12px' }}>
                                      {info.roll}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td>{getUserAcademicInfo(u).phone}</td>
                              <td>
                                {(() => {
                                  const info = getUserAcademicInfo(u);
                                  return info.branch !== "N/A" ? (
                                    <span>
                                      <strong>{info.branch}</strong>
                                      {info.year !== "N/A" ? ` • ${info.year}` : ''}
                                    </span>
                                  ) : "N/A";
                                })()}
                              </td>
                              <td>{getUserAcademicInfo(u).institute}</td>
                              <td>
                                <span className={`um-role-badge ${u.role?.toLowerCase()}`}>
                                  {u.role?.toLowerCase() === 'master' ? 'Grand Master' :
                                    u.role?.toLowerCase() === 'superadmin' ? 'Super Admin' :
                                      u.role?.toLowerCase() === 'admin' ? 'Admin' : 'Student'}
                                </span>
                              </td>
                              <td>
                                <div className="um-card-actions">
                                  {u.role?.toLowerCase() === 'master' ? (
                                    <>
                                      <button className="um-action-btn" onClick={() => handleViewProfile(u)} title="View Activity">
                                        <Eye size={16} />
                                      </button>
                                      <button className="um-action-btn" onClick={() => {
                                        handleViewProfile(u);
                                        setUserViewMode('list');
                                      }} title="Edit Profile">
                                        <Pencil size={16} />
                                      </button>
                                      <button className="um-action-btn master-badge" disabled title="Master Admin Account">
                                        <ShieldOff size={16} strokeWidth={2} /> Master
                                      </button>
                                    </>
                                  ) : u.role?.toLowerCase() === 'superadmin' ? (
                                    <>
                                      <button className="um-action-btn" onClick={() => handleViewProfile(u)} title="View Activity">
                                        <Eye size={16} />
                                      </button>
                                      <button className="um-action-btn" onClick={() => {
                                        handleViewProfile(u);
                                        setUserViewMode('list');
                                      }} title="Edit Profile">
                                        <Pencil size={16} />
                                      </button>
                                      <button className="um-action-btn master-badge" disabled title="Super Admin Account" style={{ background: '#7D4C33', color: '#fff' }}>
                                        <Shield size={16} strokeWidth={2} /> SuperAdmin
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button className="um-action-btn" onClick={() => handleViewProfile(u)} title="View Activity">
                                        <Eye size={16} />
                                      </button>
                                      <button className="um-action-btn" onClick={() => {
                                        handleViewProfile(u);
                                        setUserViewMode('list');
                                      }} title="Edit Profile">
                                        <Pencil size={16} />
                                      </button>
                                      <button
                                        className={`um-action-btn ${u.role?.toLowerCase() === 'admin' ? 'demote' : 'promote'}`}
                                        onClick={() => toggleRole(u)}
                                        disabled={loading || u.id === localUser?.uid || u.id === currentUser?.uid}
                                        title={u.role?.toLowerCase() === 'admin' ? "Demote to User" : "Promote to Admin"}
                                      >
                                        {u.role?.toLowerCase() === 'admin' ? <ArrowDown size={16} color="#ef4444" /> : <ArrowUp size={16} color="#22c55e" />}
                                      </button>
                                      <button className="um-action-btn warn" title="Send Warning">
                                        <Flag size={16} color="#f97316" />
                                      </button>
                                      <button className="um-action-btn ban" onClick={() => handleBanUser(u)} title={u.banned ? "Unblock User" : "Block User"}>
                                        <Ban size={16} color="#ef4444" />
                                      </button>
                                      <button className="um-action-btn delete" onClick={() => handleDeleteUser(u)} title="Delete User">
                                        <Trash2 size={16} color="#ef4444" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {expandedUserId === u.id && (
                              <tr className="profile-detail-row">
                                <td colSpan="7">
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
                                          <p>{getUserAcademicInfo(u).roll}</p>
                                        )}
                                      </div>
                                      <div className="detail-group">
                                        <label>Branch & Year</label>
                                        {editingUserId === u.id ? (
                                          <div style={{ display: 'flex', gap: '10px' }}>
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
                                          <p>{getUserAcademicInfo(u).branch} - {getUserAcademicInfo(u).year}</p>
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
                                          <p>{getUserAcademicInfo(u).phone}</p>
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
                                          <p>{getUserAcademicInfo(u).institute}</p>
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
                                            <a href={decryptedProfiles[u.id].linkedin.startsWith('http') ? decryptedProfiles[u.id].linkedin : `https://${decryptedProfiles[u.id].linkedin}`} target="_blank" rel="noreferrer" style={{ color: '#e27b37', textDecoration: 'underline' }}>View Profile</a>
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
                                            <a href={decryptedProfiles[u.id].instagram.startsWith('http') ? decryptedProfiles[u.id].instagram : `https://instagram.com/${decryptedProfiles[u.id].instagram.replace('@', '')}`} target="_blank" rel="noreferrer" style={{ color: '#e27b37', textDecoration: 'underline' }}>View Instagram</a>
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
                                              className={`admin-action-btn ${u.role?.toLowerCase() === 'admin' ? 'demote' : 'promote'}`}
                                              onClick={() => toggleRole(u)}
                                              disabled={loading || u.role?.toLowerCase() === 'master' || u.role?.toLowerCase() === 'superadmin' || u.id === localUser?.uid || u.id === currentUser?.uid}
                                            >
                                              {u.role?.toLowerCase() === 'master' ? 'Locked (Master)' : u.role?.toLowerCase() === 'superadmin' ? 'Locked (SuperAdmin)' : u.role?.toLowerCase() === 'admin' ? 'Demote to User' : 'Promote to Admin'}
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="um-users-grid">
                    {displayUsers.map(u => (
                      <div className="um-user-card" key={u.id}>
                        <div className="um-card-header">
                          <div className="um-user-cell">
                            <div className="um-avatar">
                              {u.google_picture || u.picture ? (
                                <img src={u.google_picture || u.picture} alt="" />
                              ) : (
                                <span>{(u.name || "U")[0].toUpperCase()}</span>
                              )}
                            </div>
                            <div className="um-user-details">
                              <div className="um-name">{u.name || "Unnamed User"}</div>
                              <div className="um-email">{u.email}</div>
                              <span className={`um-role-badge ${u.role?.toLowerCase() || 'user'}`}>
                                {u.role?.toLowerCase() === 'master' ? 'MASTER ADMIN' :
                                  u.role?.toLowerCase() === 'superadmin' ? 'SUPER ADMIN' :
                                    u.role?.toLowerCase() === 'admin' ? 'ADMIN' : 'USER'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="um-card-body">
                          {(() => {
                            const info = getUserAcademicInfo(u);
                            return (
                              <>
                                <div className="um-stat-row">
                                  <div className="um-stat-col">
                                    <label>BRANCH / YEAR</label>
                                    <span>{info.branchYear}</span>
                                  </div>
                                  <div className="um-stat-col">
                                    <label>ROLL NO</label>
                                    <span>{info.roll}</span>
                                  </div>
                                </div>
                                <div className="um-stat-row">
                                  <div className="um-stat-col">
                                    <label>REGS</label>
                                    <span>{info.regs}</span>
                                  </div>
                                  <div className="um-stat-col">
                                    <label>PHONE</label>
                                    <span>{info.phone}</span>
                                  </div>
                                </div>
                              </>
                            );
                          })()}
                        </div>

                        <div className="um-card-actions">
                          {u.role?.toLowerCase() === 'master' ? (
                            <>
                              <button className="um-action-btn" onClick={() => { handleViewProfile(u); setUserViewMode('list'); }} title="View Activity">
                                <Eye size={16} />
                              </button>
                              <button className="um-action-btn" onClick={() => {
                                handleViewProfile(u);
                                setUserViewMode('list');
                              }} title="Edit Profile">
                                <Pencil size={16} />
                              </button>
                              <button className="um-action-btn master-badge" disabled title="Master Admin Account">
                                <ShieldOff size={16} strokeWidth={2} /> Master
                              </button>
                            </>
                          ) : u.role?.toLowerCase() === 'superadmin' ? (
                            <>
                              <button className="um-action-btn" onClick={() => { handleViewProfile(u); setUserViewMode('list'); }} title="View Activity">
                                <Eye size={16} />
                              </button>
                              <button className="um-action-btn" onClick={() => {
                                handleViewProfile(u);
                                setUserViewMode('list');
                              }} title="Edit Profile">
                                <Pencil size={16} />
                              </button>
                              <button className="um-action-btn master-badge" disabled title="Super Admin Account" style={{ background: '#7D4C33', color: '#fff' }}>
                                <Shield size={16} strokeWidth={2} /> SuperAdmin
                              </button>
                            </>
                          ) : (
                            <>
                              <button className="um-action-btn" onClick={() => { handleViewProfile(u); setUserViewMode('list'); }} title="View Activity">
                                <Eye size={16} />
                              </button>
                              <button className="um-action-btn" onClick={() => {
                                handleViewProfile(u);
                                setUserViewMode('list');
                              }} title="Edit Profile">
                                <Pencil size={16} />
                              </button>
                              <button
                                className={`um-action-btn ${u.role?.toLowerCase() === 'admin' ? 'demote' : 'promote'}`}
                                onClick={() => toggleRole(u)}
                                disabled={loading || u.id === localUser?.uid || u.id === currentUser?.uid}
                                title={u.role?.toLowerCase() === 'admin' ? "Demote to User" : "Promote to Admin"}
                              >
                                {u.role?.toLowerCase() === 'admin' ? <ArrowDown size={16} color="#ef4444" /> : <ArrowUp size={16} color="#22c55e" />}
                              </button>
                              <button className="um-action-btn warn" title="Send Warning">
                                <Flag size={16} color="#f97316" />
                              </button>
                              <button className="um-action-btn ban" onClick={() => handleBanUser(u)} title={u.banned ? "Unblock User" : "Block User"}>
                                <Ban size={16} color="#ef4444" />
                              </button>
                              <button className="um-action-btn delete" onClick={() => handleDeleteUser(u)} title="Delete User">
                                <Trash2 size={16} color="#ef4444" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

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
                            <stop offset="5%" stopColor="var(--api-blue)" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="var(--api-blue)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                        <XAxis dataKey="date" stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{ fill: '#888' }} dy={10} />
                        <YAxis stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{ fill: '#888' }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #333', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                          itemStyle={{ color: 'var(--api-blue)', fontWeight: '800' }}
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
                        <XAxis dataKey="date" stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{ fill: '#888' }} dy={10} />
                        <YAxis stroke="#555" fontSize={11} axisLine={false} tickLine={false} tick={{ fill: '#888' }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #333', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                          itemStyle={{ color: '#10b981', fontWeight: '800' }}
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
                  <div className="add-admin-form" style={{ marginBottom: '24px' }}>
                    <label>Search & Add New Admin</label>
                    <div style={{ position: 'relative' }}>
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
                              setShowAdminModal({ ...showAdminModal, admins: next, adminData: [...(showAdminModal.adminData || []), u] });
                              setAdminSearchQuery("");
                              setAdminSuggestions([]);
                            }}>
                              <img src={u.google_picture || u.picture || "https://ui-avatars.com/api/?name=User"} alt="" />
                              <div>
                                <div style={{ fontWeight: '800', fontSize: '13px' }}>{u.name}</div>
                                <div style={{ fontSize: '11px', opacity: 0.6 }}>{u.email}</div>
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
                        <div key={idx} className="admin-pill" style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img src={userMatch?.google_picture || userMatch?.picture || "https://ui-avatars.com/api/?name=User"} alt="" style={{ width: '24px', height: '24px', borderRadius: '50%' }} />
                            <div>
                              <div style={{ fontWeight: '800' }}>{userMatch?.name || 'Unknown Admin'}</div>
                              <div style={{ fontSize: '10px', opacity: 0.6 }}>{adminId.slice(0, 8)}...</div>
                            </div>
                          </div>
                          <button onClick={() => {
                            const next = showAdminModal.admins.filter(id => id !== adminId);
                            setShowAdminModal({ ...showAdminModal, admins: next });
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
            <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(44, 27, 18, 0.4)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 99999 }}>
              <div style={{ background: "#FFFFFF", padding: "40px", borderRadius: "24px", width: "480px", border: "1px solid rgba(139, 90, 43, 0.2)", boxShadow: "0 20px 50px rgba(44, 27, 18, 0.15)" }}>
                <div style={{ display: "flex", alignItems: "center", marginBottom: "32px", borderBottom: "1px solid rgba(139, 90, 43, 0.1)", paddingBottom: "24px" }}>
                  <h3 style={{ margin: 0, color: "#4E3E34", fontSize: "30px", fontWeight: "900" }}>Manual Registration</h3>
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Full Name</label>
                  <input
                    type="text"
                    placeholder="Enter user's full name"
                    value={newUserManual.name}
                    onChange={(e) => setNewUserManual({ ...newUserManual, name: e.target.value })}
                    style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
                  />
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Email Address</label>
                  <input
                    type="email"
                    placeholder="user@example.com"
                    value={newUserManual.email}
                    onChange={(e) => setNewUserManual({ ...newUserManual, email: e.target.value })}
                    style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
                  />
                </div>

                <div style={{ display: "flex", gap: "16px", marginBottom: "16px" }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Phone</label>
                    <input
                      type="text"
                      placeholder="+91..."
                      value={newUserManual.phone}
                      onChange={(e) => setNewUserManual({ ...newUserManual, phone: e.target.value })}
                      style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none" }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Institute</label>
                    <input
                      type="text"
                      placeholder={localUser.role === 'master' ? "e.g. JNTUH" : (localUser.institute || localUser.college || "Your Institute")}
                      disabled={localUser.role !== 'master'}
                      value={localUser.role !== 'master' ? (localUser.institute || localUser.college || "") : newUserManual.institute}
                      onChange={(e) => localUser.role === 'master' && setNewUserManual({ ...newUserManual, institute: e.target.value })}
                      style={{ width: "100%", padding: "14px 16px", background: localUser.role !== 'master' ? "#EFEBE6" : "#FAF8F5", color: localUser.role !== 'master' ? "#8C7768" : "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "500", outline: "none", cursor: localUser.role !== 'master' ? "not-allowed" : "text" }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: "32px", position: "relative" }}>
                  <label style={{ display: "block", marginBottom: "8px", color: "#4E3E34", fontSize: "12px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>Administrative Role</label>

                  <div
                    onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                    style={{ width: "100%", padding: "14px 16px", background: "#FAF8F5", color: "#2C1B12", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxSizing: "border-box", fontSize: "15px", fontWeight: "600", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    {newUserManual.role === "student" ? "Student (Standard)" :
                      newUserManual.role === "admin" ? "Administrator" :
                        newUserManual.role === "host" ? "Event Host" :
                          "Grand Master"}

                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: showRoleDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </div>

                  {showRoleDropdown && (
                    <div style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: "8px", background: "#FFFFFF", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", boxShadow: "0 10px 25px rgba(44, 27, 18, 0.1)", zIndex: 10, overflow: "hidden" }}>
                      {[
                        { value: "student", label: "Student (Standard)" },
                        { value: "admin", label: "Administrator" },
                        { value: "host", label: "Event Host" },
                        { value: "master", label: "Grand Master" }
                      ].map(option => (
                        <div
                          key={option.value}
                          onClick={() => {
                            setNewUserManual({ ...newUserManual, role: option.value });
                            setShowRoleDropdown(false);
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "#FAF8F5"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                          style={{ padding: "14px 16px", cursor: "pointer", fontSize: "15px", fontWeight: "500", color: newUserManual.role === option.value ? "#8B5A2B" : "#4E3E34", display: "flex", alignItems: "center", gap: "10px", transition: "all 0.2s" }}
                        >
                          {newUserManual.role === option.value && (
                            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#8B5A2B" }}></div>
                          )}
                          {option.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: "16px" }}>
                  <button onClick={() => setShowCreateModal(false)} style={{ flex: 1, padding: "16px", background: "#FAF8F5", color: "#8B5A2B", border: "1px solid rgba(139, 90, 43, 0.15)", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "15px" }}>Cancel</button>
                  <button onClick={handleManualCreateUser} disabled={loading} style={{ flex: 2, padding: "16px", background: "#8B5A2B", color: "#FFFFFF", border: "none", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "15px", opacity: loading ? 0.7 : 1 }}>
                    {loading ? "Creating..." : "Confirm & Create"}
                  </button>
                </div>
              </div>
            </div>
            , document.body)}

        </div>
      )}

      {/* ════════ QR SCANNER MODAL ════════ */}
      {showQRScanner && createPortal(
        <div className="ah-qr-overlay" onClick={(e) => { if (e.target === e.currentTarget) stopQRScanner(); }}>
          <div className="ah-qr-modal">
            <div className="ah-qr-icon-wrap">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3m0 4h4v-4m-4 0v-3h3" />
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
            {qrStatus && <p className={`ah-qr-status ${qrStatus.startsWith('✓') ? 'ah-qr-status--success' : qrStatus.includes('denied') ? 'ah-qr-status--error' : ''}`}>{qrStatus}</p>}
            <button className="ah-qr-close-btn" onClick={stopQRScanner}>Close Scanner</button>
          </div>
        </div>,
        document.body
      )}

      {/* ── ALL ACTIVITY HISTORY MODAL ── */}
      {showAllActivityModal && createPortal(
        <div className="admin-activity-modal-overlay" onClick={() => setShowAllActivityModal(false)}>
          <div className="admin-activity-modal-card" onClick={e => e.stopPropagation()}>
            <div className="admin-activity-modal-header">
              <div className="admin-activity-modal-title-group">
                <h3 className="admin-activity-modal-title">
                  {JSON.parse(localStorage.getItem('user') || "{}")?.role === 'master' ? 'Global Activity History' : 'College Activity History'}
                </h3>
                <p className="admin-activity-modal-subtitle">
                  {JSON.parse(localStorage.getItem('user') || "{}")?.role === 'master' ? 'Showing all administrative actions across all colleges.' : 'Showing all administrative actions performed within your college.'}
                </p>
              </div>
              <button
                className="admin-activity-modal-close"
                onClick={() => setShowAllActivityModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div
              className="admin-activity-modal-scroll"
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
                    <div className="admin-activity-empty">
                      <div style={{ fontSize: '36px', marginBottom: '12px' }}>🕒</div>
                      <p style={{ margin: 0, fontWeight: '700', color: '#2C1B12', fontSize: '15px' }}>No activity history recorded yet</p>
                      <p style={{ margin: '6px 0 0 0', fontSize: '12.5px', color: '#7D5A44' }}>Administrative activities will appear here in chronological order.</p>
                    </div>
                  );
                }
                return (
                  <>
                    {paginatedActivity.map((item) => {
                      const meta = getActivityMeta(item.action);
                      return (
                        <div key={item.id} className="admin-activity-row">
                          <div className="admin-activity-icon-container">
                            <meta.icon style={{ width: '20px', height: '20px' }} />
                          </div>
                          <div className="admin-activity-details">
                            <div className="admin-activity-top">
                              <p className="admin-activity-item-title">{meta.title}</p>
                              <span className="admin-activity-item-time">
                                {item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : timeAgo(item.timestamp)}
                              </span>
                            </div>
                            <p className="admin-activity-item-desc">
                              {typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}
                            </p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#8C6D58', fontWeight: '600' }}>
                              By: {item.performed_by?.email || 'Unknown Admin'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    {loadingMoreActivity && (
                      <div style={{ textAlign: 'center', padding: '16px', color: '#8C6D58', fontSize: '13px', fontWeight: '600' }}>
                        Loading older activity...
                      </div>
                    )}
                    {!hasMoreActivity && paginatedActivity.length > 0 && (
                      <div style={{ textAlign: 'center', padding: '16px', color: '#A08573', fontSize: '12px' }}>
                        End of activity history.
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="admin-activity-modal-footer">
              <button
                type="button"
                className="admin-activity-modal-btn-close"
                onClick={() => setShowAllActivityModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {qrModalData && createPortal(
        <div className="admin-modal-overlay" onClick={() => setQrModalData(null)}>
          <div className="admin-modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px', textAlign: 'center', padding: '30px', background: '#FFFFFF', borderRadius: '24px', boxShadow: '0 12px 32px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#4E3E34', marginBottom: '8px' }}>{qrModalData.title}</h3>
            <p style={{ fontSize: '13px', color: '#8C7768', marginBottom: '20px' }}>Scan QR Code to access event link</p>
            <div id="admin-qr-modal-canvas-wrapper" style={{ background: '#FFFFFF', padding: '16px', borderRadius: '16px', border: '1px solid #ECE0D4', display: 'inline-block', marginBottom: '20px' }}>
              <QRCodeCanvas
                value={qrModalData.url}
                size={200}
                level="H"
                marginSize={2}
              />
            </div>
            <div style={{ fontSize: '12px', wordBreak: 'break-all', color: '#7D4C33', background: '#FAF3EC', padding: '10px 14px', borderRadius: '10px', marginBottom: '20px' }}>
              {qrModalData.url}
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  const canvas = document.querySelector('#admin-qr-modal-canvas-wrapper canvas');
                  if (canvas) {
                    const padding = 20;
                    const exportCanvas = document.createElement('canvas');
                    exportCanvas.width = canvas.width + padding * 2;
                    exportCanvas.height = canvas.height + padding * 2;
                    const ctx = exportCanvas.getContext('2d');
                    if (ctx) {
                      ctx.fillStyle = '#FFFFFF';
                      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
                      ctx.drawImage(canvas, padding, padding);
                      const link = document.createElement('a');
                      link.download = `${(qrModalData.title || 'Event_QR').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
                      link.href = exportCanvas.toDataURL('image/png');
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }
                  }
                }}
                style={{ flex: 1, padding: '12px', borderRadius: '12px', background: '#845238', color: '#fff', border: 'none', fontWeight: '700', cursor: 'pointer' }}
              >
                Download QR
              </button>
              <button
                className="admin-modal-btn admin-modal-btn--confirm"
                onClick={() => setQrModalData(null)}
                style={{ flex: 1, padding: '12px', borderRadius: '12px', background: '#F0E6DD', color: '#4E3E34', border: 'none', fontWeight: '700', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {activeModuleModal && createPortal(
        <div className="admin-modal-overlay" onClick={() => setActiveModuleModal(null)}>
          <div className="admin-modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', padding: '28px' }}>
            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#4E3E34', marginBottom: '6px' }}>{activeModuleModal.type}</h3>
            <p style={{ fontSize: '14px', color: '#8C7768', marginBottom: '20px' }}>Event: <strong>{activeModuleModal.event?.title || activeModuleModal.event?.name}</strong> ({activeModuleModal.event?.id})</p>

            <div style={{ background: '#FAF3EC', borderRadius: '14px', padding: '20px', border: '1px solid #ECE0D4', marginBottom: '20px' }}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#3D2618', marginBottom: '10px' }}>Module Overview</div>
              <p style={{ fontSize: '13px', color: '#6B5649', lineHeight: '1.5', margin: 0 }}>
                {activeModuleModal.type === 'Certificate Generator' && 'Generate, customize, and bulk issue verification badges & certificates for verified attendees.'}
                {activeModuleModal.type === 'Quiz & Contest Module' && 'Configure live trivia contests, hackathon submissions, and interactive leaderboards.'}
                {activeModuleModal.type === 'Sub-Events Manager' && 'Add sub-events, workshop tracks, parallel sessions, and guest speaker rosters.'}
                {activeModuleModal.type === 'Resources Ledger' && 'Manage event room keys, A/V equipment, promotional banners, and venue logistics.'}
                {activeModuleModal.type === 'Event Budget Intelligence' && 'Track ticket revenues, sponsor payouts, vendor expenses, and real-time P&L summaries.'}
                {activeModuleModal.type === 'Volunteer Task Board' && 'Assign gatekeepers, usher teams, security coordinators, and registration desk staff.'}
                {activeModuleModal.type === 'Analytics Insights' && 'Detailed attendee demographics, registration velocity, check-in conversion rates, and peak entry hours.'}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="admin-modal-btn admin-modal-btn--cancel" onClick={() => setActiveModuleModal(null)} style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #ccc', background: '#fff', fontWeight: '600', cursor: 'pointer' }}>Close</button>
              <button className="admin-modal-btn admin-modal-btn--confirm" onClick={() => { setActiveModuleModal(null); setSuccess(`${activeModuleModal.type} module launched for ${activeModuleModal.event?.title}`); }} style={{ padding: '10px 20px', borderRadius: '10px', background: '#845238', color: '#fff', border: 'none', fontWeight: '700', cursor: 'pointer' }}>Launch Control Console</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {rejectionModalData && createPortal(
        <div className="admin-modal-overlay" onClick={() => setRejectionModalData(null)}>
          <div className="admin-modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px', padding: '28px' }}>
            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#4E3E34', marginBottom: '8px' }}>Reject Sub-Event</h3>
            <p style={{ fontSize: '13px', color: '#8C7768', marginBottom: '18px' }}>
              Please specify a rejection reason for <strong>{rejectionModalData.subEv?.title || rejectionModalData.subEv?.name}</strong>.
            </p>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#5C3D2E', marginBottom: '6px', letterSpacing: '0.5px' }}>REJECTION REASON</label>
              <textarea
                className="admin-modal-input"
                rows={4}
                placeholder="e.g. Incomplete description, overlapping schedule with main keynote, or missing coordinator approval..."
                value={rejectionModalData.reason || ''}
                onChange={e => setRejectionModalData({ ...rejectionModalData, reason: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #ECE0D4', fontFamily: 'Inter, sans-serif', fontSize: '13px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="admin-modal-btn admin-modal-btn--cancel" onClick={() => setRejectionModalData(null)} style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #ccc', background: '#fff', fontWeight: '600', cursor: 'pointer' }}>Cancel</button>
              <button className="admin-modal-btn admin-modal-btn--confirm" onClick={handleConfirmRejectSubEvent} style={{ padding: '10px 20px', borderRadius: '10px', background: '#EF4444', color: '#fff', border: 'none', fontWeight: '700', cursor: 'pointer' }}>Reject Sub-Event</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {subEventViewModalData && createPortal(
        <div className="admin-modal-overlay" onClick={() => setSubEventViewModalData(null)}>
          <div className="admin-modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px', padding: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#4E3E34', margin: 0 }}>{subEventViewModalData.title || subEventViewModalData.name}</h3>
              <span className={`sea-status-badge sea-badge-${subEventViewModalData.status?.toLowerCase() || 'pending'}`}>
                {subEventViewModalData.status ? subEventViewModalData.status.charAt(0).toUpperCase() + subEventViewModalData.status.slice(1) : "Pending"}
              </span>
            </div>

            <div style={{ background: '#FAF3EC', borderRadius: '16px', padding: '16px 20px', border: '1px solid #ECE0D4', marginBottom: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#8C7768' }}>SUB-EVENT ID</div>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#1C1917' }}>{subEventViewModalData.id}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#8C7768' }}>CATEGORY</div>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#1C1917' }}>{subEventViewModalData.category || "General"}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#8C7768' }}>PARENT EVENT</div>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#7D4C33' }}>{subEventViewModalData.parentEventTitle || "TechVerse 2026"} ({subEventViewModalData.parentEventId || "EVT-2026-001234"})</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#8C7768' }}>SUBMITTED ON</div>
                <div style={{ fontSize: '14px', fontWeight: '600', color: '#3D2618' }}>{subEventViewModalData.submittedDate || "10 Nov 2026"} at {subEventViewModalData.submittedTime || "02:45 PM"}</div>
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#5C3D2E', marginBottom: '4px', letterSpacing: '0.5px' }}>DESCRIPTION</div>
              <p style={{ fontSize: '13px', color: '#6B5649', lineHeight: '1.5', background: '#FFFFFF', padding: '12px', borderRadius: '10px', border: '1px solid #F3EBE1', margin: 0 }}>
                {subEventViewModalData.description || "No description provided for this sub-event submission."}
              </p>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#5C3D2E', marginBottom: '4px', letterSpacing: '0.5px' }}>SUBMITTED BY</div>
              <div style={{ fontSize: '13px', color: '#3D2618', fontWeight: '600' }}>
                {subEventViewModalData.coordinatorName || "Rahul Sharma"} — <span style={{ color: '#8C7768' }}>{subEventViewModalData.club || "Tech Club"}</span>
              </div>
              <div style={{ fontSize: '12px', color: '#845238' }}>{subEventViewModalData.email || "rahul@jntuh.ac.in"}</div>
            </div>

            {subEventViewModalData.rejectionReason && (
              <div style={{ background: '#FEF2F2', padding: '12px 16px', borderRadius: '12px', border: '1px solid #FEE2E2', marginBottom: '20px' }}>
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#EF4444' }}>REJECTION REASON:</div>
                <div style={{ fontSize: '13px', color: '#991B1B', marginTop: '2px' }}>{subEventViewModalData.rejectionReason}</div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="admin-modal-btn admin-modal-btn--cancel" onClick={() => setSubEventViewModalData(null)} style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #ccc', background: '#fff', fontWeight: '600', cursor: 'pointer' }}>Close</button>
              {subEventViewModalData.status !== 'approved' && (
                <button className="admin-modal-btn admin-modal-btn--confirm" onClick={() => { handleApproveSubEvent(subEventViewModalData); setSubEventViewModalData(null); }} style={{ padding: '10px 20px', borderRadius: '10px', background: '#845238', color: '#fff', border: 'none', fontWeight: '700', cursor: 'pointer' }}>Approve Request</button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── SHARE MODAL ── */}
      <ShareModal
        isOpen={shareModal.isOpen}
        onClose={() => setShareModal({ ...shareModal, isOpen: false })}
        event={shareModal.event}
        mode={shareModal.mode}
      />

      {/* ── ANNOUNCE MODAL ── */}
      <EliteBroadcaster
        isOpen={announceModal.isOpen}
        onClose={() => setAnnounceModal({ ...announceModal, isOpen: false })}
        eventId={announceModal.eventId}
        eventTitle={announceModal.title}
      />

      {/* ── DELETE CONFIRMATION MODAL ── */}
      {createPortal(
        <AnimatePresence>
          {deleteModal.isOpen && (
            <div
              className="elite-overlay"
              onClick={() => setDeleteModal({ ...deleteModal, isOpen: false })}
            >
              <motion.div
                className="elite-container"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="delete-warning-icon"><AlertCircle size={32} /></div>
                <h2 style={{ color: '#ef4444', marginBottom: 8, fontFamily: 'Inter', fontWeight: 900 }}>
                  Critical Security Check
                </h2>
                <p style={{ marginBottom: 24, opacity: 0.7, lineHeight: 1.5 }}>
                  You are about to permanently erase <strong>{deleteModal.title}</strong>.
                  All registration data and logs will be lost.
                </p>

                <div className="elite-field-group">
                  <label className="elite-label">Type "delete" to continue</label>
                  <input
                    className="elite-input"
                    type="text"
                    placeholder="delete"
                    value={deleteModal.confirmText}
                    onChange={e => setDeleteModal({ ...deleteModal, confirmText: e.target.value })}
                  />
                </div>

                <div className="elite-field-group">
                  <label className="elite-label">Deletion Reason (Required)</label>
                  <textarea
                    className="elite-input elite-textarea"
                    placeholder="Why are you removing this event?"
                    rows={2}
                    value={deleteModal.reason}
                    onChange={e => setDeleteModal({ ...deleteModal, reason: e.target.value })}
                  />
                </div>

                <div className="elite-footer">
                  <button className="elite-cancel" onClick={() => setDeleteModal({ ...deleteModal, isOpen: false })}>
                    Keep Event
                  </button>
                  <button
                    className="elite-send delete-execute-btn"
                    disabled={deleteModal.confirmText.toLowerCase() !== 'delete' || !deleteModal.reason || deleteModal.reason.length < 5}
                    onClick={confirmDeleteEvent}
                  >
                    <Trash2 size={15} style={{ marginRight: 6, verticalAlign: '-3px' }} />Confirm Erase
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

export default SuperAdminConsole;