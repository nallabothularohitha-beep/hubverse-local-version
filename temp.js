import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { db, auth, functions } from "../../config/firebase";
import { signOut } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { collection, query, where, getDocs, doc, updateDoc, getDoc, setDoc, writeBatch, serverTimestamp, limit, getCountFromServer, orderBy, onSnapshot, deleteDoc, addDoc, getDocsFromServer, startAfter } from "firebase/firestore";
import { COLLEGES, PATTERNS, JNTUH_BRANCHES } from "../../data/colleges";
import DataCipher from "../../utils/DataCipher";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
import "./SuperAdminConsole.css";
import HubverseLogo from "../../assets/Fotter_logo.png";
import AcademicManagement from "./AcademicManagement";
import { Eye, Pencil, ArrowUp, ArrowDown, Flag, Ban, Trash2, ShieldOff, Search, LayoutGrid, List, RotateCw, UserPlus } from "lucide-react";
const Icon = ({ size = 22, className, style, children, strokeWidth = 1.8 }) => /* @__PURE__ */ React.createElement(
  "svg",
  {
    className,
    style,
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round"
  },
  children
);
const ICON_EVENTS = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "4.5", width: "18", height: "16", rx: "2" }), /* @__PURE__ */ React.createElement("line", { x1: "3", y1: "9.5", x2: "21", y2: "9.5" }), /* @__PURE__ */ React.createElement("line", { x1: "8", y1: "2.5", x2: "8", y2: "6.5" }), /* @__PURE__ */ React.createElement("line", { x1: "16", y1: "2.5", x2: "16", y2: "6.5" }));
const ICON_USERS_IC = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("circle", { cx: "9", cy: "8", r: "3.25" }), /* @__PURE__ */ React.createElement("path", { d: "M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" }), /* @__PURE__ */ React.createElement("path", { d: "M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" }), /* @__PURE__ */ React.createElement("path", { d: "M18.5 13.8c2.15.7 3.75 2.75 4 5.2" }));
const ICON_REVENUE = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("rect", { x: "2.5", y: "5.5", width: "19", height: "13", rx: "2.2" }), /* @__PURE__ */ React.createElement("line", { x1: "2.5", y1: "9.5", x2: "21.5", y2: "9.5" }), /* @__PURE__ */ React.createElement("line", { x1: "6", y1: "14.5", x2: "10", y2: "14.5" }));
const ICON_CHECKIN = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("path", { d: "M2.5 12.5h4l2-6 4 12 2.5-9 1.5 3h5.5" }));
const ICON_ARROW = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("line", { x1: "4", y1: "12", x2: "19", y2: "12" }), /* @__PURE__ */ React.createElement("polyline", { points: "13 6 19 12 13 18" }));
const ICON_HOST_ACT = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("line", { x1: "12", y1: "5", x2: "12", y2: "19" }), /* @__PURE__ */ React.createElement("line", { x1: "5", y1: "12", x2: "19", y2: "12" }));
const ICON_QR = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "3", width: "7", height: "7", rx: "1" }), /* @__PURE__ */ React.createElement("rect", { x: "14", y: "3", width: "7", height: "7", rx: "1" }), /* @__PURE__ */ React.createElement("rect", { x: "3", y: "14", width: "7", height: "7", rx: "1" }), /* @__PURE__ */ React.createElement("line", { x1: "14.5", y1: "14.5", x2: "14.5", y2: "14.51" }), /* @__PURE__ */ React.createElement("line", { x1: "18.5", y1: "14.5", x2: "18.5", y2: "14.51" }), /* @__PURE__ */ React.createElement("line", { x1: "14.5", y1: "18.5", x2: "14.5", y2: "18.51" }), /* @__PURE__ */ React.createElement("line", { x1: "18.5", y1: "18.5", x2: "21", y2: "18.5" }), /* @__PURE__ */ React.createElement("line", { x1: "21", y1: "14.5", x2: "21", y2: "21" }), /* @__PURE__ */ React.createElement("line", { x1: "14.5", y1: "21", x2: "18.5", y2: "21" }));
const ICON_TRANSACT = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("path", { d: "M4 7h13l-3.5-3.5" }), /* @__PURE__ */ React.createElement("path", { d: "M20 17H7l3.5 3.5" }));
const ICON_ANALYTICS = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("line", { x1: "4", y1: "21", x2: "4", y2: "12" }), /* @__PURE__ */ React.createElement("line", { x1: "10", y1: "21", x2: "10", y2: "6" }), /* @__PURE__ */ React.createElement("line", { x1: "16", y1: "21", x2: "16", y2: "14" }), /* @__PURE__ */ React.createElement("line", { x1: "21", y1: "21", x2: "21", y2: "9" }));
const ICON_CHEVRON = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("polyline", { points: "9 5 16 12 9 19" }));
const ICON_SETTINGS = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "12", r: "3.25" }), /* @__PURE__ */ React.createElement("path", { d: "M19.4 13.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.98 1.47V19.4a2 2 0 1 1-4 0v-.09a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.98H4.6a2 2 0 1 1 0-4h.09a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H10.5a1.6 1.6 0 0 0 .98-1.47V4.6a2 2 0 1 1 4 0v.09a1.6 1.6 0 0 0 .98 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V10.5a1.6 1.6 0 0 0 1.47.98H19.4a2 2 0 1 1 0 4h-.09a1.6 1.6 0 0 0-1.47.98z" }));
const ICON_ACT1 = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "4.5", width: "18", height: "16", rx: "2" }), /* @__PURE__ */ React.createElement("line", { x1: "3", y1: "9.5", x2: "21", y2: "9.5" }), /* @__PURE__ */ React.createElement("line", { x1: "8", y1: "2.5", x2: "8", y2: "6.5" }), /* @__PURE__ */ React.createElement("line", { x1: "16", y1: "2.5", x2: "16", y2: "6.5" }));
const ICON_ACT2 = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("circle", { cx: "9", cy: "8", r: "3.25" }), /* @__PURE__ */ React.createElement("path", { d: "M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" }), /* @__PURE__ */ React.createElement("path", { d: "M16 4.3c1.6.6 2.75 2.15 2.75 3.95 0 1.8-1.15 3.35-2.75 3.95" }), /* @__PURE__ */ React.createElement("path", { d: "M18.5 13.8c2.15.7 3.75 2.75 4 5.2" }));
const ICON_ACT3 = (p) => /* @__PURE__ */ React.createElement(Icon, { ...p }, /* @__PURE__ */ React.createElement("rect", { x: "2.5", y: "5.5", width: "19", height: "13", rx: "2.2" }), /* @__PURE__ */ React.createElement("line", { x1: "2.5", y1: "9.5", x2: "21.5", y2: "9.5" }), /* @__PURE__ */ React.createElement("line", { x1: "6", y1: "14.5", x2: "10", y2: "14.5" }));
const NavIcon = ({ size = 22, className, style, children }) => /* @__PURE__ */ React.createElement(
  "svg",
  {
    className,
    style,
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  },
  children
);
const NavSearchIcon = (p) => /* @__PURE__ */ React.createElement(NavIcon, { ...p }, /* @__PURE__ */ React.createElement("circle", { cx: "11", cy: "11", r: "7" }), /* @__PURE__ */ React.createElement("line", { x1: "21", y1: "21", x2: "16.65", y2: "16.65" }));
const NavBellIcon = (p) => /* @__PURE__ */ React.createElement(NavIcon, { ...p }, /* @__PURE__ */ React.createElement("path", { d: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" }), /* @__PURE__ */ React.createElement("path", { d: "M13.73 21a2 2 0 0 1-3.46 0" }));
const NavProfileIcon = (p) => /* @__PURE__ */ React.createElement(NavIcon, { ...p }, /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "8", r: "4" }), /* @__PURE__ */ React.createElement("path", { d: "M4 20c0-4 4-7 8-7s8 3 8 7" }));
const timeAgo = (timestamp) => {
  if (!timestamp) return "";
  const now = Date.now();
  const then = timestamp.seconds ? timestamp.seconds * 1e3 : new Date(timestamp).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 6e4);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};
const ACTIVITY_META = {
  EVENT_CREATED: { icon: ICON_ACT1, title: "New Event Created" },
  REGISTRATION: { icon: ICON_ACT2, title: "New Registrations" },
  REVENUE: { icon: ICON_ACT3, title: "Revenue Recorded" },
  REPORT: { icon: ICON_ACT1, title: "Monthly Report Generated" },
  EMPLOYEE: { icon: ICON_ACT2, title: "Employee Access Updated" }
};
const getActivityMeta = (action = "") => {
  const key = Object.keys(ACTIVITY_META).find((k) => action.toUpperCase().includes(k));
  return ACTIVITY_META[key] || { icon: ICON_ACT2, title: action.replace(/_/g, " ") };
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
  const [editingData, setEditingData] = useState([]);
  const [activeTab, setActiveTab] = useState("pulse");
  const [activeGroup, setActiveGroup] = useState("dashboard");
  useEffect(() => {
    if (["pulse"].includes(activeTab)) setActiveGroup("dashboard");
    else if (["events", "approvals"].includes(activeTab)) setActiveGroup("events");
    else if (["academic"].includes(activeTab)) setActiveGroup("academic");
    else if (["users", "admins"].includes(activeTab)) setActiveGroup("users");
    else if (["analytics"].includes(activeTab)) setActiveGroup("analytics");
    else if (["institutes", "audit", "rules", "feedback"].includes(activeTab)) setActiveGroup("platform");
  }, [activeTab]);
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [fetchingUsers, setFetchingUsers] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState(null);
  const [decryptedProfiles, setDecryptedProfiles] = useState({});
  const [editingUserId, setEditingUserId] = useState(null);
  const [userRegistrations, setUserRegistrations] = useState({});
  const [globalGst, setGlobalGst] = useState(18);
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
  const [showAdminModal, setShowAdminModal] = useState(null);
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
  const [openMenu, setOpenMenu] = useState(null);
  const [navSearch, setNavSearch] = useState("");
  const navActionsRef = useRef(null);
  const [dashStats, setDashStats] = useState({ activeEvents: 0, registrations: 0, revenue: "N/A", checkinsToday: 0 });
  const [txOverview, setTxOverview] = useState({ revenue: "00.00", expenses: "00.00", profit: "00.00" });
  const [dashLoading, setDashLoading] = useState(true);
  useEffect(() => {
    const handler = (e) => {
      if (navActionsRef.current && !navActionsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (_) {
    }
    navigate("/login");
  };
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [selectedInstFilter, setSelectedInstFilter] = useState("ALL");
  const [userViewMode, setUserViewMode] = useState("grid");
  const fetchPulse = async () => {
    setFetchingPulse(true);
    setFetchingActivity(true);
    try {
      const localUser2 = JSON.parse(localStorage.getItem("user") || "{}");
      const college = localUser2.institute || "Unknown";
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
      eventsSnap.forEach((doc2) => {
        regsTotal += doc2.data().registrationsCount || 0;
        allCollegeEvents.push({ id: doc2.id, ...doc2.data(), type: "event" });
      });
      festsSnap.forEach((doc2) => {
        regsTotal += doc2.data().registrationsCount || 0;
        allCollegeEvents.push({ id: doc2.id, ...doc2.data(), type: "fest" });
      });
      setAllEvents(allCollegeEvents);
      setPulseStats({
        users: "N/A",
        // Not fetching global users anymore
        registrations: regsTotal,
        events: eventsTotal,
        hits: "N/A",
        revenue: revenueTotal,
        env: db.app.options.projectId
      });
      setDashStats({
        activeEvents: eventsTotal,
        registrations: regsTotal,
        revenue: "N/A",
        checkinsToday: "N/A"
      });
      setDashLoading(false);
      let actQ;
      if (localUser2.role === "master") {
        actQ = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
      } else {
        actQ = query(collection(db, "audit_logs"), where("college", "==", college), orderBy("timestamp", "desc"), limit(100));
      }
      const actSnap = await getDocs(actQ);
      setRecentActivity(actSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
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
      const localUser2 = JSON.parse(localStorage.getItem("user") || "{}");
      const isMasterUser = localUser2.role === "master";
      const college = localUser2.institute || "";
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
      const newDocs = actSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (loadMore) {
        setPaginatedActivity((prev) => [...prev, ...newDocs]);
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
    fetchPulse();
  }, []);
  useEffect(() => {
    if (activeTab === "users" && users.length === 0) fetchUsers();
    if (activeTab === "admins" && admins.length === 0) fetchUsers();
    if (activeTab === "institutes" && institutes.length === 0) fetchInstitutes();
    if (activeTab === "analytics" && analyticsData.registrationTrend.length === 0) fetchAnalytics();
    if (activeTab === "events" && allEvents.length === 0) fetchAllEvents();
  }, [activeTab]);
  useEffect(() => {
    if (activeTab === "audit") {
      setFetchingAudit(true);
      const q = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
      const unsub = onSnapshot(q, (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setAuditLogs(list);
        setFetchingAudit(false);
      }, (err) => {
        console.error("Master Audit Stream Error:", err);
        const qFallback = query(collection(db, "audit_logs"), limit(100));
        getDocs(qFallback).then((snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
          setAuditLogs(list);
        }).finally(() => setFetchingAudit(false));
      });
      return () => unsub();
    }
  }, [activeTab, auditRefreshKey]);
  const fetchAuditLogs = () => {
    if (fetchingAudit) return;
    setAuditRefreshKey((prev) => prev + 1);
  };
  const createAuditLog = async (action, details) => {
    try {
      await addDoc(collection(db, "audit_logs"), {
        action,
        details,
        college: JSON.parse(localStorage.getItem("user") || "{}")?.institute || "",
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
      const regQ = query(collection(db, "registrations"), limit(500));
      const regSnap = await getDocs(regQ);
      const regs = regSnap.docs.map((d) => {
        const data = d.data();
        let dateObj = null;
        if (data.createdAt?.toDate) dateObj = data.createdAt.toDate();
        else if (data.timestamp?.toDate) dateObj = data.timestamp.toDate();
        else dateObj = /* @__PURE__ */ new Date();
        return {
          ...data,
          date: dateObj.toLocaleDateString(),
          timestampVal: dateObj.getTime()
        };
      }).sort((a, b) => a.timestampVal - b.timestampVal);
      const trendMap = {};
      regs.forEach((r) => {
        trendMap[r.date] = (trendMap[r.date] || 0) + 1;
      });
      const registrationTrend = Object.keys(trendMap).map((date) => ({ date, count: trendMap[date] }));
      const revMap = {};
      regs.forEach((r) => {
        if (!r.date || r.paymentStatus !== "Success") return;
        revMap[r.date] = (revMap[r.date] || 0) + (Number(r.finalPrice) || 0);
      });
      const revenueTrend = Object.keys(revMap).map((date) => ({ date, revenue: revMap[date] })).reverse();
      setAnalyticsData({ registrationTrend, revenueTrend, categoryShare: [] });
    } catch (err) {
      console.error("Analytics Fetch Error:", err);
    } finally {
      setFetchingAnalytics(false);
    }
  };
  const renderData = (val) => {
    return val || "N/A";
  };
  const fetchUsers = async () => {
    setFetchingUsers(true);
    setError("");
    try {
      const getAdminRegistry = httpsCallable(functions, "getAdminUserRegistry");
      const targetRole = activeTab === "admins" ? "admin" : "student";
      const response = await getAdminRegistry({ targetRole });
      const rawList = response.data || [];
      const allTokens = [];
      rawList.forEach((u) => {
        if (u.name) allTokens.push(u.name);
        if (u.phone) allTokens.push(u.phone);
        if (u.institute) allTokens.push(u.institute);
      });
      await DataCipher.decryptBatch(allTokens);
      const decryptedList = rawList.map((u) => ({
        ...u,
        name: DataCipher._cache.get(u.name) || u.name,
        phone: DataCipher._cache.get(u.phone) || u.phone,
        institute: DataCipher._cache.get(u.institute) || u.institute
      }));
      if (activeTab === "admins") {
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
      if (term.includes("@")) {
        queries.push(query(collection(db, "users"), where("email", "==", termLower)));
      } else {
        if (term.length === 28) {
          queries.push(doc(db, "users", term));
        }
        queries.push(query(collection(db, "users"), where("roll_no", "in", [encNormal, encLower, encUpper])));
        queries.push(query(collection(db, "users"), where("phone", "in", [encNormal, encLower, encUpper])));
        queries.push(query(collection(db, "users"), where("name", "in", [encNormal, encLower, encUpper])));
      }
      let foundList = [];
      const results = await Promise.all(
        queries.map(async (q) => {
          if (q.path) {
            const docSnap = await getDoc(q);
            return docSnap.exists() ? [{ id: docSnap.id, ...docSnap.data() }] : [];
          } else {
            const snap = await getDocs(q);
            return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
        })
      );
      results.forEach((list) => {
        list.forEach((u) => {
          if (!foundList.some((item) => item.id === u.id)) {
            foundList.push(u);
          }
        });
      });
      if (foundList.length > 0) {
        const decryptedList = await Promise.all(foundList.map(async (u) => {
          const decrypted = { ...u };
          const sensitiveFields = [
            "phone",
            "roll_no",
            "branch",
            "year",
            "bio",
            "linkedin",
            "instagram",
            "job_title",
            "company",
            "state",
            "name",
            "address",
            "pincode"
          ];
          await Promise.all(sensitiveFields.map(async (field) => {
            if (u[field]) {
              decrypted[field] = await DataCipher.decrypt(u[field]);
            }
          }));
          return decrypted;
        }));
        setUsers((prev) => {
          const uniquePrev = prev.filter((p) => !decryptedList.some((d) => d.id === p.id));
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
    if (e.key === "Enter") {
      triggerServerSearch();
    }
  };
  const handleExportCounts = async () => {
    try {
      setLoading(true);
      setError("");
      const tokensToDecrypt = [];
      users.forEach((u) => {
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
      users.forEach((u) => {
        const stateStr = u.state ? DataCipher._cache.get(u.state) || u.state : "Unknown";
        const state = stateStr.trim().toUpperCase();
        const collegeStr = u.institute ? DataCipher._cache.get(u.institute) || u.institute : "Unknown";
        const college = collegeStr.trim().toUpperCase();
        stateCounts[state] = (stateCounts[state] || 0) + 1;
        if (!stateCollegeCounts[state]) stateCollegeCounts[state] = {};
        stateCollegeCounts[state][college] = (stateCollegeCounts[state][college] || 0) + 1;
      });
      let csv = "--- STATE WISE REGISTRATIONS ---\nState,Total Registrations\n";
      Object.entries(stateCounts).sort((a2, b) => b[1] - a2[1]).forEach(([state, count]) => {
        csv += `"${state.replace(/"/g, '""')}",${count}
`;
      });
      csv += "\n\n--- COLLEGE WISE REGISTRATIONS (PER STATE) ---\nState,College,Count\n";
      Object.entries(stateCollegeCounts).forEach(([state, colleges]) => {
        Object.entries(colleges).sort((a2, b) => b[1] - a2[1]).forEach(([college, count]) => {
          csv += `"${state.replace(/"/g, '""')}","${college.replace(/"/g, '""')}",${count}
`;
        });
      });
      csv += "\n\n--- USER DETAILS ---\nName,Email,Phone,State,College\n";
      users.forEach((u) => {
        const name = u.name ? DataCipher._cache.get(u.name) || u.name : "N/A";
        const email = u.email || "N/A";
        let phone = u.phone ? DataCipher._cache.get(u.phone) || u.phone : "N/A";
        if (phone && phone.startsWith("+91")) phone = phone.replace("+91", "");
        const stateStr = u.state ? DataCipher._cache.get(u.state) || u.state : "Unknown";
        const collegeStr = u.institute ? DataCipher._cache.get(u.institute) || u.institute : "Unknown";
        csv += `"${name.replace(/"/g, '""')}","${email.replace(/"/g, '""')}","${phone.replace(/"/g, '""')}","${stateStr.replace(/"/g, '""')}","${collegeStr.replace(/"/g, '""')}"
`;
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HUBVERSE_Registrations_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv`;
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
      const regs = regSnap.docs.map((d) => d.data());
      const uids = [...new Set(regs.map((r) => r.uid).filter(Boolean))];
      if (uids.length === 0) {
        setError("No valid user IDs found in registrations.");
        return;
      }
      let allUsers = [];
      for (let i = 0; i < uids.length; i += 30) {
        const chunk = uids.slice(i, i + 30);
        const q = query(collection(db, "users"), where("__name__", "in", chunk));
        const snap = await getDocs(q);
        allUsers.push(...snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      const tokensToDecrypt = [];
      allUsers.forEach((u) => {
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
      allUsers.forEach((u) => {
        const stateStr = u.state ? DataCipher._cache.get(u.state) || u.state : "Unknown";
        const state = stateStr.trim().toUpperCase();
        const collegeStr = u.institute ? DataCipher._cache.get(u.institute) || u.institute : "Unknown";
        const college = collegeStr.trim().toUpperCase();
        stateCounts[state] = (stateCounts[state] || 0) + 1;
        if (!stateCollegeCounts[state]) stateCollegeCounts[state] = {};
        stateCollegeCounts[state][college] = (stateCollegeCounts[state][college] || 0) + 1;
      });
      let csv = `--- EVENT: ${eventTitle} ---
`;
      csv += "--- STATE WISE REGISTRATIONS ---\nState,Total Registrations\n";
      Object.entries(stateCounts).sort((a2, b) => b[1] - a2[1]).forEach(([state, count]) => {
        csv += `"${state.replace(/"/g, '""')}",${count}
`;
      });
      csv += "\n\n--- COLLEGE WISE REGISTRATIONS (PER STATE) ---\nState,College,Count\n";
      Object.entries(stateCollegeCounts).forEach(([state, colleges]) => {
        Object.entries(colleges).sort((a2, b) => b[1] - a2[1]).forEach(([college, count]) => {
          csv += `"${state.replace(/"/g, '""')}","${college.replace(/"/g, '""')}",${count}
`;
        });
      });
      csv += "\n\n--- USER DETAILS ---\nName,Email,Phone,State,College\n";
      allUsers.forEach((u) => {
        const name = u.name ? DataCipher._cache.get(u.name) || u.name : "N/A";
        const email = u.email || "N/A";
        let phone = u.phone ? DataCipher._cache.get(u.phone) || u.phone : "N/A";
        if (phone && phone.startsWith("+91")) phone = phone.replace("+91", "");
        const stateStr = u.state ? DataCipher._cache.get(u.state) || u.state : "Unknown";
        const collegeStr = u.institute ? DataCipher._cache.get(u.institute) || u.institute : "Unknown";
        csv += `"${name.replace(/"/g, '""')}","${email.replace(/"/g, '""')}","${phone.replace(/"/g, '""')}","${stateStr.replace(/"/g, '""')}","${collegeStr.replace(/"/g, '""')}"
`;
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${eventTitle.replace(/[^a-z0-9]/gi, "_")}_Stats_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv`;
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
      const listE = snapE.docs.map((d) => ({ id: d.id, ...d.data(), type: "event" }));
      const listF = snapF.docs.map((d) => ({ id: d.id, ...d.data(), type: "fest" }));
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
      setAllEvents((prev) => prev.map((e) => e.id === eventId ? { ...e, admins: newAdmins } : e));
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
      const event = allEvents.find((e) => e.id === eventId);
      const collectionName = event?.type === "fest" ? "fests" : "events";
      const batch = writeBatch(db);
      batch.delete(doc(db, collectionName, eventId));
      await batch.commit();
      await createAuditLog("PURGE_EVENT", `Permanently erased event: ${title} (${eventId})`);
      setSuccess(`Master Action: ${title} has been purged from the platform.`);
      setAllEvents((prev) => prev.filter((e) => e.id !== eventId));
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
    }, 400);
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
      const allAdmins = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const filtered = allAdmins.filter(
        (u) => u.email?.toLowerCase().includes(queryStr.toLowerCase()) || u.name?.toLowerCase().includes(queryStr.toLowerCase())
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
        "phone",
        "roll_no",
        "branch",
        "year",
        "bio",
        "linkedin",
        "instagram",
        "job_title",
        "company",
        "state",
        "name",
        "address",
        "pincode"
      ];
      const decrypted = { ...u };
      await Promise.all(sensitiveFields.map(async (field) => {
        if (u[field]) {
          decrypted[field] = await DataCipher.decrypt(u[field]);
        }
      }));
      setDecryptedProfiles((prev) => ({ ...prev, [u.id]: decrypted }));
      setExpandedUserId(u.id);
      const regQ = query(collection(db, "registrations"), where("uid", "==", u.id));
      const regSnap = await getDocs(regQ);
      const regs = regSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const totalSpend = regs.reduce((sum, reg) => sum + (Number(reg.finalPrice) || 0), 0);
      setUserRegistrations((prev) => ({
        ...prev,
        [u.id]: {
          list: regs,
          totalSpend
        }
      }));
    } catch (err) {
      console.error("Decryption Error:", err);
    } finally {
      setLoading(false);
    }
  };
  const handleUpdateField = (uid, field, val) => {
    setDecryptedProfiles((prev) => ({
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
        "phone",
        "roll_no",
        "branch",
        "year",
        "bio",
        "linkedin",
        "instagram",
        "job_title",
        "company",
        "state",
        "address",
        "pincode"
      ];
      const toSave = { ...data };
      delete toSave.id;
      await Promise.all(sensitiveFields.map(async (field) => {
        if (toSave[field]) {
          toSave[field] = await DataCipher.encrypt(toSave[field]);
        }
      }));
      await updateDoc(doc(db, "users", uid), toSave);
      setSuccess("Master Audit: Profile updated successfully.");
      setEditingUserId(null);
      setUsers((prev) => prev.map((u) => u.id === uid ? { ...u, ...toSave } : u));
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
    if (u.role === "master" || u.role === "superadmin") {
      setError("Cannot modify Master or Super Admin accounts.");
      return;
    }
    if (currentUser?.uid === u.id || localUser?.uid === u.id) {
      setError("You cannot modify your own role.");
      return;
    }
    const newRole = u.role === "admin" ? "USER" : "admin";
    const actionText = newRole === "admin" ? "promote this user to Admin" : "demote this Admin to User";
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
        setFoundUser((prev) => ({ ...prev, role: newRole }));
      }
      if (newRole === "admin") {
        setUsers((prev) => prev.filter((user) => user.id !== u.id));
        setAdmins((prev) => [{ ...u, role: newRole }, ...prev]);
      } else {
        setAdmins((prev) => prev.filter((user) => user.id !== u.id));
        setUsers((prev) => [{ ...u, role: newRole }, ...prev]);
      }
      setSuccess(`${u.name || "User"} successfully ${newRole === "admin" ? "promoted to Admin" : "demoted to User"}.`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to update role. You may not have authorization.");
    } finally {
      setLoading(false);
    }
  };
  const handleBanUser = async (u) => {
    if (!u) return;
    if (u.role === "master") {
      alert("Grand Masters cannot be banned.");
      return;
    }
    const isBanned = u.banned === true;
    if (!window.confirm(`Are you sure you want to ${isBanned ? "unban" : "ban"} ${u.name || "this user"}?`)) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, "users", u.id), {
        banned: !isBanned,
        updatedAt: serverTimestamp()
      });
      setUsers((prev) => prev.map((user) => user.id === u.id ? { ...user, banned: !isBanned } : user));
      setSuccess(`User ${u.name || u.email} has been ${!isBanned ? "banned" : "unbanned"}.`);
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
    if (u.role === "master" || u.role === "admin") {
      alert("Administrative accounts cannot be deleted directly. Demote them first.");
      return;
    }
    if (!window.confirm(`CRITICAL ACTION: Are you sure you want to PERMANENTLY DELETE ${u.name || u.email}? This cannot be undone.`)) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, "users", u.id));
      setUsers((prev) => prev.filter((user) => user.id !== u.id));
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
    console.log("\u{1F680} Starting Sync Process...");
    try {
      console.log("\u{1F4E6} Syncing University Master Rules...");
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
          join_year_offset: 2e3,
          max_study_years: 4,
          last_synced: serverTimestamp()
        }, { merge: true });
      });
      await masterBatch.commit();
      console.log("\u2705 Master Rules Synced.");
      const CHUNK_SIZE = 50;
      const collegesSorted = [...COLLEGES].sort((a, b) => a.name.localeCompare(b.name));
      const totalColleges = collegesSorted.length;
      console.log(`\u{1F4E6} Syncing ${totalColleges} colleges in chunks...`);
      for (let i = 0; i < totalColleges; i += CHUNK_SIZE) {
        const chunkBatch = writeBatch(db);
        const chunk = collegesSorted.slice(i, i + CHUNK_SIZE);
        chunk.forEach((college, chunkIdx) => {
          const globalIdx = i + chunkIdx + 10;
          const collegeRef = doc(db, "institutes", globalIdx.toString());
          chunkBatch.set(collegeRef, {
            name: college.name,
            short: college.short,
            type: college.type,
            code: college.code,
            // Keep the official code inside
            last_synced: serverTimestamp()
          }, { merge: true });
        });
        await chunkBatch.commit();
        console.log(`\u{1F4A0} Chunk ${Math.floor(i / CHUNK_SIZE) + 1} synced (${i + chunk.length}/${totalColleges})`);
      }
      setSuccess(`Successfully synced all ${totalColleges} institutes to Firestore!`);
      fetchInstitutes();
    } catch (err) {
      console.error("\u274C Sync Failure:", err);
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
      const sorted = Object.entries(inst.branch_mapping || {}).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => ({ code, name }));
      setEditingData(sorted);
      setExpandedRow(inst.id);
    }
  };
  const handleUpdateBranches = async (instId) => {
    setFetchingInst(true);
    try {
      const branchObj = {};
      editingData.forEach((row) => {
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
    setEditingData((prev) => prev.map(
      (row, i) => i === idx ? { ...row, [field]: val } : row
    ));
  };
  const removeBranchRow = (idx) => {
    setEditingData((prev) => prev.filter((_, i) => i !== idx));
  };
  const addBranchRow = () => {
    setEditingData((prev) => [...prev, { code: "", name: "" }]);
  };
  const fetchInstitutes = async () => {
    setFetchingInst(true);
    try {
      const q = query(collection(db, "institutes"));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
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
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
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
    if (activeTab === "feedback") {
      fetchFeedback();
    }
  }, [activeTab]);
  useEffect(() => {
    if (showAddForm) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [showAddForm]);
  const [showQRScanner, setShowQRScanner] = React.useState(false);
  const [qrStatus, setQrStatus] = React.useState("");
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const rafRef = React.useRef(null);
  const stopQRScanner = React.useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setShowQRScanner(false);
    setQrStatus("");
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
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);
    try {
      if (window.jsQR) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(imageData.data, imageData.width, imageData.height);
        if (code) {
          setQrStatus("\u2713 Scanned: " + code.data);
          stopQRScanner();
          return;
        }
      }
    } catch (e) {
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [stopQRScanner]);
  const startQRScanner = React.useCallback(async () => {
    setShowQRScanner(true);
    setQrStatus("Starting camera\u2026");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {
          });
          setQrStatus("Point camera at a QR code");
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      }, 100);
    } catch (err) {
      setQrStatus("Camera access denied \u2014 please allow camera permission");
    }
  }, [scanFrame]);
  const actionCards = [
    { icon: ICON_HOST_ACT, title: "Host an Event", sub: "Launch new technical events", cta: "Get Started", path: "/host/create", onCard: null },
    { icon: ICON_QR, title: "QR Scanner", sub: "Verify attendees instantly", cta: "Open Scanner", path: null, onCard: startQRScanner },
    { icon: ICON_TRANSACT, title: "Transactions", sub: "Track payment analytics", cta: "View All", path: "/transactions", onCard: null },
    { icon: ICON_QR, title: "Hub", sub: "Generate Links and QR codes", cta: "Create", path: "/hub", onCard: null }
  ];
  const quickLinks = [
    { icon: ICON_ANALYTICS, label: "Analytics", path: "/master/api" },
    { icon: ICON_SETTINGS, label: "Settings", path: "/master/console" }
  ];
  const statCards = [
    { icon: ICON_EVENTS, label: "Active Events", value: dashLoading ? "..." : dashStats.activeEvents },
    { icon: ICON_USERS_IC, label: "Registrations", value: dashLoading ? "..." : dashStats.registrations.toLocaleString() },
    { icon: ICON_REVENUE, label: "Revenue", value: dashLoading ? "..." : dashStats.revenue },
    { icon: ICON_CHECKIN, label: "Check-ins Today", value: dashLoading ? "..." : dashStats.checkinsToday }
  ];
  return /* @__PURE__ */ React.createElement("div", { className: "topnav-layout" }, /* @__PURE__ */ React.createElement("header", { className: "topnav-level1" }, /* @__PURE__ */ React.createElement("div", { className: "topnav-brand", onClick: () => {
    setActiveGroup("dashboard");
    setActiveTab("pulse");
  } }, /* @__PURE__ */ React.createElement("img", { src: HubverseLogo, alt: "Hubverse", className: "topnav-brand-logo" }), /* @__PURE__ */ React.createElement("span", { className: "topnav-brand-wordmark" }, "HUBVERSE")), /* @__PURE__ */ React.createElement("nav", { className: "topnav-primary-menu" }, /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "dashboard" ? "active" : ""}`, onClick: () => {
    setActiveGroup("dashboard");
    setActiveTab("pulse");
  } }, "Dashboard"), /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "events" ? "active" : ""}`, onClick: () => {
    setActiveGroup("events");
    setActiveTab("events");
  } }, "Events"), /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "academic" ? "active" : ""}`, onClick: () => {
    setActiveGroup("academic");
    setActiveTab("academic");
  } }, "Academic"), /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "users" ? "active" : ""}`, onClick: () => {
    setActiveGroup("users");
    setActiveTab("users");
  } }, "Users"), /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "analytics" ? "active" : ""}`, onClick: () => {
    setActiveGroup("analytics");
    setActiveTab("analytics");
  } }, "Analytics"), /* @__PURE__ */ React.createElement("button", { className: `topnav-primary-item ${activeGroup === "platform" ? "active" : ""}`, onClick: () => {
    setActiveGroup("platform");
    setActiveTab("institutes");
  } }, "Platform")), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-actions", ref: navActionsRef }, /* @__PURE__ */ React.createElement("div", { className: "ah-nav-action-wrap" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ah-nav-icon-btn",
      style: { background: "#8B5A2B", color: "#fff", padding: "8px 16px", borderRadius: "20px", fontWeight: "700", fontSize: "13px" },
      "aria-label": "Create Menu",
      "aria-expanded": openMenu === "create",
      onClick: () => setOpenMenu(openMenu === "create" ? null : "create")
    },
    "+ Quick Create \u25BE"
  ), openMenu === "create" && /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown", style: { width: "190px", padding: "8px 0" } }, /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown-item", style: { padding: "10px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }, onClick: () => {
    setOpenMenu(null);
    navigate("/host/create");
  } }, "\u2728 ", /* @__PURE__ */ React.createElement("span", null, "Create Event")), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown-item", style: { padding: "10px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }, onClick: () => {
    setOpenMenu(null);
    navigate("/host/manage");
  } }, "\u{1F4F7} ", /* @__PURE__ */ React.createElement("span", null, "Scan QR Checkin")), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown-item", style: { padding: "10px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }, onClick: () => {
    setOpenMenu(null);
    setActiveGroup("users");
    setActiveTab("users");
  } }, "\u{1F465} ", /* @__PURE__ */ React.createElement("span", null, "Manage Users")), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown-item", style: { padding: "10px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }, onClick: () => {
    setOpenMenu(null);
    navigate("/transactions");
  } }, "\u{1F4B3} ", /* @__PURE__ */ React.createElement("span", null, "Transactions")), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown-item", style: { padding: "10px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }, onClick: () => {
    setOpenMenu(null);
    setActiveGroup("academic");
    setActiveTab("academic");
  } }, "\u{1F4C5} ", /* @__PURE__ */ React.createElement("span", null, "Time Table")))), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-action-wrap" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ah-nav-icon-btn",
      "aria-label": "Search activity",
      "aria-expanded": openMenu === "search",
      onClick: () => setOpenMenu(openMenu === "search" ? null : "search")
    },
    /* @__PURE__ */ React.createElement(NavSearchIcon, { className: "ah-nav-icon" })
  ), openMenu === "search" && /* @__PURE__ */ React.createElement("div", { className: "ah-nav-search-box" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      autoFocus: true,
      value: navSearch,
      onChange: (e) => setNavSearch(e.target.value),
      placeholder: "Search activity\u2026"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-action-wrap" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ah-nav-icon-btn ah-nav-bell-wrap",
      "aria-label": "Notifications",
      "aria-expanded": openMenu === "bell",
      onClick: () => setOpenMenu(openMenu === "bell" ? null : "bell")
    },
    /* @__PURE__ */ React.createElement(NavBellIcon, { className: "ah-nav-icon" }),
    /* @__PURE__ */ React.createElement("span", { className: "ah-nav-dot" })
  ), openMenu === "bell" && /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown" }, /* @__PURE__ */ React.createElement("p", { className: "ah-nav-dropdown-empty" }, "No new notifications"))), /* @__PURE__ */ React.createElement("div", { className: "ah-nav-action-wrap" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ah-nav-icon-btn",
      "aria-label": "Account menu",
      "aria-expanded": openMenu === "profile",
      onClick: () => setOpenMenu(openMenu === "profile" ? null : "profile")
    },
    /* @__PURE__ */ React.createElement(NavProfileIcon, { className: "ah-nav-icon ah-nav-icon--profile" })
  ), openMenu === "profile" && /* @__PURE__ */ React.createElement("div", { className: "ah-nav-dropdown" }, /* @__PURE__ */ React.createElement("p", { className: "ah-nav-dropdown-email" }, currentUser?.email || "admin@hubverse.in"), /* @__PURE__ */ React.createElement("button", { className: "ah-nav-dropdown-logout", onClick: handleLogout }, "Log Out"))))), activeGroup !== "dashboard" && /* @__PURE__ */ React.createElement("div", { className: "topnav-level2" }, activeGroup === "events" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "events" ? "active" : ""}`, onClick: () => setActiveTab("events") }, "Platform Events"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "approvals" ? "active" : ""}`, onClick: () => setActiveTab("approvals") }, "Sub-Event Approvals"), /* @__PURE__ */ React.createElement("button", { className: "topnav-sub-item", onClick: () => navigate("/superadmin/host/manage") }, "Host Operations"), /* @__PURE__ */ React.createElement("button", { className: "topnav-sub-item", onClick: () => navigate("/transactions") }, "Transactions")), activeGroup === "academic" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "academic" ? "active" : ""}`, onClick: () => setActiveTab("academic") }, "Timetables & Classes")), activeGroup === "users" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "users" ? "active" : ""}`, onClick: () => setActiveTab("users") }, "User Registry"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "admins" ? "active" : ""}`, onClick: () => setActiveTab("admins") }, "Host Accounts")), activeGroup === "analytics" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "analytics" ? "active" : ""}`, onClick: () => setActiveTab("analytics") }, "Master Analytics"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "audit" ? "active" : ""}`, onClick: () => setActiveTab("audit") }, "Audit Logs")), activeGroup === "platform" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "institutes" ? "active" : ""}`, onClick: () => setActiveTab("institutes") }, "Institute Registry"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "audit" ? "active" : ""}`, onClick: () => setActiveTab("audit") }, "Audit Logs"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "rules" ? "active" : ""}`, onClick: () => setActiveTab("rules") }, "Master Rules"), /* @__PURE__ */ React.createElement("button", { className: `topnav-sub-item ${activeTab === "feedback" ? "active" : ""}`, onClick: () => setActiveTab("feedback") }, "Platform Feedback"))), activeTab === "pulse" && /* @__PURE__ */ React.createElement("div", { className: "ah-page" }, /* @__PURE__ */ React.createElement("div", { className: "ah-blob ah-blob-1" }), /* @__PURE__ */ React.createElement("div", { className: "ah-blob ah-blob-2" }), /* @__PURE__ */ React.createElement("div", { className: "ah-blob ah-blob-3" }), /* @__PURE__ */ React.createElement("div", { className: "ah-blob ah-blob-4" }), /* @__PURE__ */ React.createElement("div", { className: "ah-blob ah-blob-5" }), /* @__PURE__ */ React.createElement("div", { className: "ah-body" }, /* @__PURE__ */ React.createElement("header", { className: "ah-header" }, /* @__PURE__ */ React.createElement("div", { className: "ah-eyebrow" }, /* @__PURE__ */ React.createElement("div", { className: "ah-eyebrow-dot" }), /* @__PURE__ */ React.createElement("span", { className: "ah-eyebrow-text" }, "Dashboard")), /* @__PURE__ */ React.createElement("h1", { className: "ah-title" }, "Super Admin Portal"), /* @__PURE__ */ React.createElement("p", { className: "ah-subtitle" }, "Manage your events and operations")), /* @__PURE__ */ React.createElement("section", { className: "ah-stats-row" }, statCards.map((s, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "ah-stat-card" }, /* @__PURE__ */ React.createElement("div", { className: "ah-stat-top" }, /* @__PURE__ */ React.createElement(s.icon, { className: "ah-stat-icon" })), /* @__PURE__ */ React.createElement("p", { className: "ah-stat-value" }, s.value), /* @__PURE__ */ React.createElement("p", { className: "ah-stat-label" }, s.label)))), /* @__PURE__ */ React.createElement("section", { className: "ah-action-row" }, actionCards.map((card, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "ah-action-card", onClick: () => card.onCard ? card.onCard() : navigate(card.path) }, card.icon && /* @__PURE__ */ React.createElement("div", { className: "ah-action-icon-wrap" }, /* @__PURE__ */ React.createElement(card.icon, { className: "ah-action-icon" })), /* @__PURE__ */ React.createElement("h3", { className: "ah-action-title" }, card.title), /* @__PURE__ */ React.createElement("p", { className: "ah-action-sub" }, card.sub), /* @__PURE__ */ React.createElement("div", { className: "ah-action-cta" }, /* @__PURE__ */ React.createElement("span", null, card.cta), /* @__PURE__ */ React.createElement(ICON_ARROW, { className: "ah-action-cta-arrow" }))))), /* @__PURE__ */ React.createElement("div", { className: "ah-content-grid" }, /* @__PURE__ */ React.createElement("div", { className: "ah-activity-panel" }, /* @__PURE__ */ React.createElement("div", { className: "ah-panel-header" }, /* @__PURE__ */ React.createElement("h2", { className: "ah-panel-title" }, "Recent Activity"), /* @__PURE__ */ React.createElement("button", { className: "ah-view-all", onClick: () => {
    setShowAllActivityModal(true);
    fetchActivityBatch(false);
  } }, "VIEW ALL")), /* @__PURE__ */ React.createElement("div", { className: "ah-activity-list" }, (() => {
    const isMaster = JSON.parse(localStorage.getItem("user") || "{}")?.role === "master";
    const myActivities = isMaster ? recentActivity.filter(isMyAdminActivity) : recentActivity;
    const listToShow = navSearch ? myActivities.filter(
      (item) => item.action?.toLowerCase().includes(navSearch.toLowerCase()) || typeof item.details === "string" && item.details.toLowerCase().includes(navSearch.toLowerCase())
    ) : myActivities.slice(0, 5);
    if (listToShow.length === 0) {
      return /* @__PURE__ */ React.createElement("p", { style: { textAlign: "center", color: "rgba(26,26,26,0.4)", padding: "40px 0" } }, navSearch ? `No activity matched "${navSearch}"` : "No recent admin activity");
    }
    return listToShow.map((item) => {
      const meta = getActivityMeta(item.action);
      return /* @__PURE__ */ React.createElement("div", { key: item.id, className: "ah-activity-item" }, /* @__PURE__ */ React.createElement("div", { className: "ah-activity-icon-wrap" }, /* @__PURE__ */ React.createElement(meta.icon, { className: "ah-activity-icon" })), /* @__PURE__ */ React.createElement("div", { className: "ah-activity-body" }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" } }, /* @__PURE__ */ React.createElement("p", { className: "ah-activity-title" }, meta.title), /* @__PURE__ */ React.createElement("p", { className: "ah-activity-time", style: { margin: 0, fontSize: "11px", color: "rgba(26,26,26,0.5)" } }, item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp))), /* @__PURE__ */ React.createElement("p", { className: "ah-activity-desc" }, typeof item.details === "string" ? item.details : JSON.stringify(item.details)), item.performed_by?.email && /* @__PURE__ */ React.createElement("p", { style: { fontSize: "11px", color: "rgba(26,26,26,0.6)", marginTop: "4px", fontStyle: "italic" } }, "Action by: ", item.performed_by.email)));
    });
  })())), /* @__PURE__ */ React.createElement("aside", { className: "ah-sidebar" }, /* @__PURE__ */ React.createElement("div", { className: "ah-sidebar-card ah-sidebar-card--glass" }, /* @__PURE__ */ React.createElement("h3", { className: "ah-sidebar-title" }, "Transaction Overview"), /* @__PURE__ */ React.createElement("div", { className: "ah-tx-list" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-item" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-left" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-dot ah-tx-dot--rev" }), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-label" }, "REVENUE")), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-value" }, txOverview.revenue)), /* @__PURE__ */ React.createElement("div", { className: "ah-tx-item" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-left" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-dot ah-tx-dot--exp" }), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-label" }, "EXPENSES")), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-value" }, txOverview.expenses)), /* @__PURE__ */ React.createElement("div", { className: "ah-tx-item" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-left" }, /* @__PURE__ */ React.createElement("div", { className: "ah-tx-dot ah-tx-dot--net" }), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-label ah-tx-label--profit" }, "NET PROFIT")), /* @__PURE__ */ React.createElement("span", { className: "ah-tx-value" }, txOverview.profit)))), /* @__PURE__ */ React.createElement("div", { className: "ah-sidebar-card ah-sidebar-card--glass" }, /* @__PURE__ */ React.createElement("h3", { className: "ah-sidebar-title" }, "Quick Links"), /* @__PURE__ */ React.createElement("div", { className: "ah-quick-links" }, quickLinks.map((link, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "ah-quick-link", onClick: () => navigate(link.path) }, /* @__PURE__ */ React.createElement("div", { className: "ah-quick-link-left" }, /* @__PURE__ */ React.createElement(link.icon, { className: "ah-quick-link-icon" }), /* @__PURE__ */ React.createElement("span", { className: "ah-quick-link-label" }, link.label)), /* @__PURE__ */ React.createElement(ICON_CHEVRON, { className: "ah-quick-link-chevron" }))))))))), activeTab !== "pulse" && /* @__PURE__ */ React.createElement("div", { className: "topnav-content-container" }, activeTab === "feedback" && /* @__PURE__ */ React.createElement("div", { style: { padding: "24px" } }), activeTab === "academic" && /* @__PURE__ */ React.createElement(AcademicManagement, null), activeTab === "approvals" && /* @__PURE__ */ React.createElement("div", { className: "admin-users-section" }, /* @__PURE__ */ React.createElement("div", { className: "admin-search-container" }, /* @__PURE__ */ React.createElement("h2", { className: "admin-title", style: { fontSize: "20px" } }, "Pending Sub-Event Requests"), /* @__PURE__ */ React.createElement("button", { className: "refresh-btn", onClick: fetchAllEvents, disabled: fetchingEvents }, fetchingEvents ? "..." : "\u21BA Refresh")), allEvents.filter((e) => e.status === "pending_approval").length === 0 ? /* @__PURE__ */ React.createElement("div", { style: { padding: "40px", textAlign: "center", color: "var(--host-text-muted)" } }, "No pending approval requests.") : /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Sub-Event"), /* @__PURE__ */ React.createElement("th", null, "Requested By"), /* @__PURE__ */ React.createElement("th", null, "Parent Fest ID"), /* @__PURE__ */ React.createElement("th", null, "Actions"))), /* @__PURE__ */ React.createElement("tbody", null, allEvents.filter((e) => e.status === "pending_approval").map((ev) => /* @__PURE__ */ React.createElement("tr", { key: ev.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "user-cell" }, /* @__PURE__ */ React.createElement("img", { src: ev.poster || ev.posterUrl || ev.imageUrl || ev.banner_url || ev.image || "https://images.unsplash.com/photo-1503428593586-e225b39bddfe", alt: "", style: { borderRadius: "8px", width: "60px", height: "35px", objectFit: "cover" } }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "u-name" }, ev.title), /* @__PURE__ */ React.createElement("div", { className: "u-email" }, ev.id)))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "host-info" }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px", fontWeight: "800" } }, ev.createdBy?.slice(0, 8), "..."))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px" } }, ev.parentEventId)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "row-actions" }, /* @__PURE__ */ React.createElement("button", { className: "view-btn", style: { background: "#0B4A12", color: "white" }, onClick: async () => {
    if (window.confirm("Approve this sub-event?")) {
      await updateDoc(doc(db, "events", ev.id), { status: "approved" });
      setAllEvents((prev) => prev.map((e) => e.id === ev.id ? { ...e, status: "approved" } : e));
      createAuditLog("EVENT_APPROVED", `Approved sub-event request for: ${ev.title} (${ev.id})`);
    }
  } }, "Approve"), /* @__PURE__ */ React.createElement("button", { className: "view-btn demote", onClick: async () => {
    if (window.confirm("Reject this sub-event?")) {
      await updateDoc(doc(db, "events", ev.id), { status: "rejected" });
      setAllEvents((prev) => prev.map((e) => e.id === ev.id ? { ...e, status: "rejected" } : e));
      createAuditLog("EVENT_REJECTED", `Rejected sub-event request for: ${ev.title} (${ev.id})`);
    }
  } }, "Reject"))))))))), activeTab === "events" && /* @__PURE__ */ React.createElement("div", { className: "admin-users-section" }, /* @__PURE__ */ React.createElement("div", { className: "admin-search-container" }, /* @__PURE__ */ React.createElement("h2", { className: "admin-title", style: { fontSize: "20px" } }, "Global Event Registry"), /* @__PURE__ */ React.createElement("button", { className: "refresh-btn", onClick: fetchAllEvents, disabled: fetchingEvents }, fetchingEvents ? "..." : "\u21BA Refresh")), /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Event Identity"), /* @__PURE__ */ React.createElement("th", null, "Host Context"), /* @__PURE__ */ React.createElement("th", null, "Status"), /* @__PURE__ */ React.createElement("th", null, "Delegates"), /* @__PURE__ */ React.createElement("th", null, "Actions"))), /* @__PURE__ */ React.createElement("tbody", null, allEvents.map((ev) => /* @__PURE__ */ React.createElement("tr", { key: ev.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "user-cell" }, /* @__PURE__ */ React.createElement("img", { src: ev.poster || ev.posterUrl || ev.imageUrl || ev.banner_url || ev.image || "https://images.unsplash.com/photo-1503428593586-e225b39bddfe", alt: "", style: { borderRadius: "8px", width: "60px", height: "35px", objectFit: "cover" } }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "u-name" }, ev.title), /* @__PURE__ */ React.createElement("div", { className: "u-email" }, ev.id)))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "host-info" }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "10px", opacity: 0.6 } }, "Host UID:"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px", fontWeight: "800" } }, ev.hostUid?.slice(0, 8), "..."))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: `role-badge ${ev.registrationOpen ? "admin" : "student"}` }, ev.registrationOpen ? "OPEN" : "CLOSED")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "view-btn", onClick: () => setShowAdminModal(ev), style: { background: "rgba(59, 130, 246, 0.1)", color: "var(--api-blue)" } }, ev.admins?.length || 0, " Admins")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "row-actions" }, /* @__PURE__ */ React.createElement("button", { className: "view-btn", style: { background: "#0B4A12", color: "white" }, onClick: () => window.location.href = `/host/attendance/${ev.id}` }, "Attendance"), (localUser?.role === "master" || ev.hostUid === (currentUser?.uid || localUser?.uid)) && /* @__PURE__ */ React.createElement("button", { className: "view-btn", onClick: () => window.location.href = `/superadmin/host/manage/${ev.id}` }, "Master Edit"), /* @__PURE__ */ React.createElement("button", { className: "view-btn", style: { background: "rgba(34, 197, 94, 0.2)", color: "#22c55e", border: "1px solid rgba(34, 197, 94, 0.5)" }, onClick: () => handleExportEventCounts(ev.id, ev.title) }, "Export CSV"), (localUser?.role === "master" || ev.hostUid === (currentUser?.uid || localUser?.uid)) && /* @__PURE__ */ React.createElement("button", { className: "view-btn demote", onClick: () => handleMasterDeleteEvent(ev.id, ev.title) }, "Purge"))))))))), activeTab === "audit" && /* @__PURE__ */ React.createElement("div", { className: "admin-users-section" }, /* @__PURE__ */ React.createElement("div", { className: "admin-search-container" }, /* @__PURE__ */ React.createElement("h2", { className: "admin-title", style: { fontSize: "20px" } }, "Master Audit Ledger"), /* @__PURE__ */ React.createElement("button", { className: "refresh-btn", onClick: fetchAuditLogs, disabled: fetchingAudit }, fetchingAudit ? "..." : "\u21BA Refresh")), /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Timestamp"), /* @__PURE__ */ React.createElement("th", null, "Performed By"), /* @__PURE__ */ React.createElement("th", null, "Action"), /* @__PURE__ */ React.createElement("th", null, "Audit Details"))), /* @__PURE__ */ React.createElement("tbody", null, auditLogs.map((log) => /* @__PURE__ */ React.createElement("tr", { key: log.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px", fontWeight: "800", opacity: 0.6 } }, log.timestamp?.toDate().toLocaleString() || "Syncing...")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "host-info" }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "12px", fontWeight: "800" } }, log.performed_by?.name || "System"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "10px", opacity: 0.6 } }, log.performed_by?.email))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: `role-badge ${log.action === "PURGE_EVENT" || log.action === "EVENT_DELETED" ? "student" : "admin"}` }, log.action)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "audit-detail-cell", style: { fontSize: "12px", lineHeight: "1.4", maxWidth: "350px" } }, typeof log.details === "string" && log.details.includes("(") ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.7 } }, log.details.split(":")[0], ": "), /* @__PURE__ */ React.createElement("span", { style: { fontWeight: "800", color: "var(--api-blue)" } }, log.details.split(":")[1]?.split("(")[0]), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "10px", opacity: 0.5, marginTop: "4px", fontFamily: "monospace" } }, "ID: ", log.details.split("(")[1]?.replace(")", ""))) : /* @__PURE__ */ React.createElement("span", { style: { fontWeight: "600" } }, typeof log.details === "string" ? log.details : JSON.stringify(log.details)))))))), auditLogs.length === 0 && !fetchingAudit && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", padding: "60px", opacity: 0.5 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "32px", marginBottom: "10px" } }, "\u{1F50D}"), /* @__PURE__ */ React.createElement("p", null, "No audit records found. Any new admin actions will appear here in real-time.")))), ["users", "admins"].includes(activeTab) && (() => {
    const baseList = activeTab === "admins" ? admins : users;
    const instSummary = {};
    baseList.forEach((u) => {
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
      filteredUsers = filteredUsers.filter(
        (u) => u.name && u.name.toLowerCase().includes(lowerTerm) || u.email && u.email.toLowerCase().includes(lowerTerm) || u.roll_no && u.roll_no.toLowerCase().includes(lowerTerm) || u.phone && u.phone.toLowerCase().includes(lowerTerm) || decryptedProfiles[u.id]?.roll_no && decryptedProfiles[u.id].roll_no.toLowerCase().includes(lowerTerm)
      );
    }
    if (selectedInstFilter !== "ALL") {
      filteredUsers = filteredUsers.filter((u) => (u.institute || "Unknown").trim().toUpperCase() === selectedInstFilter.toUpperCase());
    }
    const displayUsers = foundUser ? [foundUser] : filteredUsers;
    return /* @__PURE__ */ React.createElement("div", { className: "admin-users-section" }, /* @__PURE__ */ React.createElement("div", { className: "users-toolbar-glass light-pill" }, /* @__PURE__ */ React.createElement("div", { className: "users-search-box" }, /* @__PURE__ */ React.createElement(Search, { size: 18, color: "#8a5a44", className: "search-icon", style: { cursor: "pointer", position: "absolute", left: "15px" }, onClick: triggerServerSearch, title: "Click to search server" }), /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "text",
        placeholder: "Search by name, email, or roll",
        value: userSearchTerm,
        onChange: (e) => setUserSearchTerm(e.target.value),
        onKeyDown: handleUserSearchKeyPress
      }
    )), /* @__PURE__ */ React.createElement(
      "select",
      {
        className: "users-filter-dropdown",
        value: selectedInstFilter,
        onChange: (e) => setSelectedInstFilter(e.target.value)
      },
      /* @__PURE__ */ React.createElement("option", { value: "ALL" }, "All Institutes"),
      Object.entries(instSummary).sort((a, b) => b[1].count - a[1].count).map(([key, data]) => /* @__PURE__ */ React.createElement("option", { key, value: key }, data.name, " (", data.count, ")"))
    ), /* @__PURE__ */ React.createElement("button", { type: "button", className: "refresh-btn-icon", onClick: fetchUsers, disabled: fetchingUsers, title: "Refresh Users" }, fetchingUsers ? "..." : /* @__PURE__ */ React.createElement(RotateCw, { size: 18, color: "#8a5a44" })), /* @__PURE__ */ React.createElement("div", { className: "view-mode-toggles" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        className: `view-toggle-btn ${userViewMode === "grid" ? "active" : ""}`,
        onClick: () => setUserViewMode("grid")
      },
      /* @__PURE__ */ React.createElement(LayoutGrid, { size: 18 })
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: `view-toggle-btn ${userViewMode === "list" ? "active" : ""}`,
        onClick: () => setUserViewMode("list")
      },
      /* @__PURE__ */ React.createElement(List, { size: 18 })
    )), /* @__PURE__ */ React.createElement("button", { type: "button", className: "add-user-btn", onClick: () => setShowCreateModal(true) }, /* @__PURE__ */ React.createElement(UserPlus, { size: 18 }), " Add User")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" } }, /* @__PURE__ */ React.createElement("div", { className: "role-badge admin", style: { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#888" } }, displayUsers.length, " Identities")), error && /* @__PURE__ */ React.createElement("div", { className: "admin-error" }, error), success && /* @__PURE__ */ React.createElement("div", { className: "admin-error", style: { background: "rgba(34, 197, 94, 0.1)", color: "#22c55e" } }, success), userViewMode === "list" ? /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Identity"), /* @__PURE__ */ React.createElement("th", null, "Contact"), /* @__PURE__ */ React.createElement("th", null, "Institute"), /* @__PURE__ */ React.createElement("th", null, "Role"), /* @__PURE__ */ React.createElement("th", null, "Actions"))), /* @__PURE__ */ React.createElement("tbody", null, displayUsers.length > 0 ? displayUsers.map((u) => /* @__PURE__ */ React.createElement(React.Fragment, { key: u.id }, /* @__PURE__ */ React.createElement("tr", { className: expandedUserId === u.id ? "active-row" : "" }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "user-cell" }, /* @__PURE__ */ React.createElement("img", { src: u.google_picture || u.picture || "https://ui-avatars.com/api/?name=User", alt: "" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "u-name" }, u.name || "Unnamed"), /* @__PURE__ */ React.createElement("div", { className: "u-email" }, u.email)))), /* @__PURE__ */ React.createElement("td", { className: "truncate-cell" }, u.phone || "No Phone"), /* @__PURE__ */ React.createElement("td", { className: "truncate-cell" }, u.institute || "N/A"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: `role-badge ${u.role?.toLowerCase()}` }, u.role?.toLowerCase() === "master" ? "Grand Master" : u.role?.toLowerCase() === "superadmin" ? "Super Admin" : u.role?.toLowerCase() === "admin" ? "Admin" : "Student")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "row-actions" }, /* @__PURE__ */ React.createElement("button", { className: "view-btn", onClick: () => handleViewProfile(u) }, expandedUserId === u.id ? "Close" : "View Full Profile")))), expandedUserId === u.id && /* @__PURE__ */ React.createElement("tr", { className: "profile-detail-row" }, /* @__PURE__ */ React.createElement("td", { colSpan: "5" }, /* @__PURE__ */ React.createElement("div", { className: "profile-detail-panel" }, /* @__PURE__ */ React.createElement("div", { className: "detail-grid" }, /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Full Name"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.name || "",
        onChange: (e) => handleUpdateField(u.id, "name", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.name || u.name)), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "State / Region"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.state || "",
        onChange: (e) => handleUpdateField(u.id, "state", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.state || "Not set")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Roll Number / ID"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.roll_no || "",
        onChange: (e) => handleUpdateField(u.id, "roll_no", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.roll_no || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Branch & Year"), editingUserId === u.id ? /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: "10px" } }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.branch || "",
        onChange: (e) => handleUpdateField(u.id, "branch", e.target.value)
      }
    ), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.year || "",
        onChange: (e) => handleUpdateField(u.id, "year", e.target.value)
      }
    )) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.branch, " - ", decryptedProfiles[u.id]?.year)), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "WhatsApp / Phone"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.phone || "",
        onChange: (e) => handleUpdateField(u.id, "phone", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.phone || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Institute"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.institute || "",
        onChange: (e) => handleUpdateField(u.id, "institute", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, u.institute)), /* @__PURE__ */ React.createElement("div", { className: "detail-group full-width" }, /* @__PURE__ */ React.createElement("label", null, "Address"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.address || "",
        onChange: (e) => handleUpdateField(u.id, "address", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.address || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Pincode"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.pincode || "",
        onChange: (e) => handleUpdateField(u.id, "pincode", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", null, decryptedProfiles[u.id]?.pincode || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-group full-width" }, /* @__PURE__ */ React.createElement("label", null, "Professional Bio"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "edit-textarea",
        value: decryptedProfiles[u.id]?.bio || "",
        onChange: (e) => handleUpdateField(u.id, "bio", e.target.value)
      }
    ) : /* @__PURE__ */ React.createElement("p", { className: "bio-text" }, decryptedProfiles[u.id]?.bio || "No bio provided.")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "LinkedIn"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.linkedin || "",
        onChange: (e) => handleUpdateField(u.id, "linkedin", e.target.value)
      }
    ) : decryptedProfiles[u.id]?.linkedin ? /* @__PURE__ */ React.createElement("a", { href: decryptedProfiles[u.id].linkedin.startsWith("http") ? decryptedProfiles[u.id].linkedin : `https://${decryptedProfiles[u.id].linkedin}`, target: "_blank", rel: "noreferrer", style: { color: "#e27b37", textDecoration: "underline" } }, "View Profile") : /* @__PURE__ */ React.createElement("p", null, "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Instagram"), editingUserId === u.id ? /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        value: decryptedProfiles[u.id]?.instagram || "",
        onChange: (e) => handleUpdateField(u.id, "instagram", e.target.value)
      }
    ) : decryptedProfiles[u.id]?.instagram ? /* @__PURE__ */ React.createElement("a", { href: decryptedProfiles[u.id].instagram.startsWith("http") ? decryptedProfiles[u.id].instagram : `https://instagram.com/${decryptedProfiles[u.id].instagram.replace("@", "")}`, target: "_blank", rel: "noreferrer", style: { color: "#e27b37", textDecoration: "underline" } }, "View Instagram") : /* @__PURE__ */ React.createElement("p", null, "N/A"))), /* @__PURE__ */ React.createElement("div", { className: "registration-history-section" }, /* @__PURE__ */ React.createElement("div", { className: "history-header-flex" }, /* @__PURE__ */ React.createElement("h4", { className: "sub-section-title" }, "Event Registration & Financial Ledger"), userRegistrations[u.id]?.totalSpend > 0 && /* @__PURE__ */ React.createElement("div", { className: "total-spend-badge" }, "Lifetime Spend: ", /* @__PURE__ */ React.createElement("span", null, "\u20B9", userRegistrations[u.id].totalSpend.toLocaleString()))), /* @__PURE__ */ React.createElement("div", { className: "registrations-list" }, userRegistrations[u.id]?.list?.length > 0 ? userRegistrations[u.id].list.map((reg) => /* @__PURE__ */ React.createElement("div", { key: reg.id, className: "reg-item-card" }, /* @__PURE__ */ React.createElement("div", { className: "reg-item-header" }, /* @__PURE__ */ React.createElement("span", { className: "reg-event-title" }, reg.event_title), /* @__PURE__ */ React.createElement("span", { className: `reg-status-badge ${reg.status?.toLowerCase()}` }, reg.paid ? "PAID" : reg.status?.toUpperCase())), /* @__PURE__ */ React.createElement("div", { className: "reg-item-details" }, /* @__PURE__ */ React.createElement("div", { className: "detail-pill" }, /* @__PURE__ */ React.createElement("label", null, "Payment ID"), /* @__PURE__ */ React.createElement("span", null, reg.paymentId || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-pill" }, /* @__PURE__ */ React.createElement("label", null, "Order ID"), /* @__PURE__ */ React.createElement("span", null, reg.orderId || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "detail-pill" }, /* @__PURE__ */ React.createElement("label", null, "Transaction Hash"), /* @__PURE__ */ React.createElement("span", null, reg.id)), /* @__PURE__ */ React.createElement("div", { className: "detail-pill amount" }, /* @__PURE__ */ React.createElement("label", null, "Amount Paid"), /* @__PURE__ */ React.createElement("span", { className: "price-tag" }, "\u20B9", (Number(reg.finalPrice) || 0).toLocaleString()))))) : /* @__PURE__ */ React.createElement("div", { className: "empty-history" }, "No registrations found for this identity."))), /* @__PURE__ */ React.createElement("div", { className: "detail-footer" }, /* @__PURE__ */ React.createElement("div", { className: "role-management" }, editingUserId === u.id ? /* @__PURE__ */ React.createElement("div", { className: "edit-actions" }, /* @__PURE__ */ React.createElement("button", { className: "save-profile-btn", onClick: () => handleSaveProfile(u.id), disabled: loading }, loading ? "Encrypting..." : "Commit Changes"), /* @__PURE__ */ React.createElement("button", { className: "cancel-edit-btn", onClick: () => setEditingUserId(null) }, "Cancel")) : /* @__PURE__ */ React.createElement("div", { className: "view-mode-actions" }, /* @__PURE__ */ React.createElement("button", { className: "master-edit-btn", onClick: () => setEditingUserId(u.id) }, "Master Edit Mode"), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: `admin-action-btn ${u.role === "admin" ? "demote" : "promote"}`,
        onClick: () => toggleRole(u),
        disabled: loading || u.role === "master" || u.role === "superadmin" || u.id === localUser?.uid
      },
      u.role === "master" || u.role === "superadmin" ? "Locked" : u.role === "admin" ? "Revoke Admin" : "Make Admin"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: `admin-action-btn ban ${u.banned ? "unban" : ""}`,
        onClick: () => handleBanUser(u),
        disabled: loading || u.role === "master"
      },
      u.banned ? "Unban User" : "Ban Identity"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: "admin-action-btn delete",
        onClick: () => handleDeleteUser(u),
        disabled: loading || u.role === "master" || u.role === "admin"
      },
      "Purge Identity"
    ))), /* @__PURE__ */ React.createElement("div", { className: "meta-info" }, /* @__PURE__ */ React.createElement("p", null, "UID: ", u.id), /* @__PURE__ */ React.createElement("p", null, "Audit: Active Session")))))))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "5", style: { textAlign: "center", padding: "100px 0", opacity: 0.5 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "40px", marginBottom: "15px" } }, "\u{1F465}"), loading || fetchingUsers ? "Synchronizing Hub Identities..." : "No users matched your search criteria."))))) : /* @__PURE__ */ React.createElement("div", { className: "users-grid-container" }, displayUsers.length > 0 ? displayUsers.map((u) => /* @__PURE__ */ React.createElement("div", { className: "user-glass-card", key: u.id }, /* @__PURE__ */ React.createElement("div", { className: "ugc-header" }, /* @__PURE__ */ React.createElement("div", { className: "ugc-avatar" }, u.google_picture || u.picture ? /* @__PURE__ */ React.createElement("img", { src: u.google_picture || u.picture, alt: "" }) : /* @__PURE__ */ React.createElement("div", { className: "ugc-initials" }, (u.name || "U")[0].toUpperCase())), /* @__PURE__ */ React.createElement("div", { className: "ugc-info" }, /* @__PURE__ */ React.createElement("h4", { className: "ugc-name" }, u.name || "Unnamed User"), /* @__PURE__ */ React.createElement("span", { className: "ugc-email" }, u.email), /* @__PURE__ */ React.createElement("span", { className: `role-badge ${u.role?.toLowerCase()}`, style: { marginTop: "4px" } }, u.role?.toLowerCase() === "master" ? "Grand Master" : u.role?.toLowerCase() === "superadmin" ? "Super Admin" : u.role?.toLowerCase() === "admin" ? "Admin" : "Student"))), /* @__PURE__ */ React.createElement("div", { className: "ugc-stats" }, /* @__PURE__ */ React.createElement("div", { className: "ugc-stat" }, /* @__PURE__ */ React.createElement("label", null, "BRANCH / YEAR"), /* @__PURE__ */ React.createElement("span", null, decryptedProfiles[u.id]?.branch ? `${decryptedProfiles[u.id].branch} \u2022 ${decryptedProfiles[u.id].year || "N/A"}` : "N/A")), /* @__PURE__ */ React.createElement("div", { className: "ugc-stat" }, /* @__PURE__ */ React.createElement("label", null, "ROLL NO"), /* @__PURE__ */ React.createElement("span", null, decryptedProfiles[u.id]?.roll_no || "N/A")), /* @__PURE__ */ React.createElement("div", { className: "ugc-stat" }, /* @__PURE__ */ React.createElement("label", null, "REGS"), /* @__PURE__ */ React.createElement("span", null, userRegistrations[u.id]?.list?.length || 0)), /* @__PURE__ */ React.createElement("div", { className: "ugc-stat" }, /* @__PURE__ */ React.createElement("label", null, "PHONE"), /* @__PURE__ */ React.createElement("span", null, decryptedProfiles[u.id]?.phone || u.phone || "-"))), /* @__PURE__ */ React.createElement("div", { className: "ugc-actions" }, u.role === "master" ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "ugc-btn view", onClick: () => handleViewProfile(u), title: "View Activity" }, /* @__PURE__ */ React.createElement(Eye, { size: 18, color: "#55443d" })), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn edit", onClick: () => {
      handleViewProfile(u);
      setUserViewMode("list");
    }, title: "Edit Profile" }, /* @__PURE__ */ React.createElement(Pencil, { size: 18, color: "#8a5a44" })), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn master-badge", disabled: true, title: "Master Admin" }, /* @__PURE__ */ React.createElement(ShieldOff, { size: 18, color: "#8a5a44", strokeWidth: 2, style: { marginRight: "6px" } }), " -Master")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "ugc-btn view", onClick: () => handleViewProfile(u), title: "View Activity" }, /* @__PURE__ */ React.createElement(Eye, { size: 18, color: "#55443d" })), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn edit", onClick: () => {
      handleViewProfile(u);
      setUserViewMode("list");
    }, title: "Edit Profile" }, /* @__PURE__ */ React.createElement(Pencil, { size: 18, color: "#8a5a44" })), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: "ugc-btn promote",
        onClick: () => toggleRole(u),
        disabled: loading || u.role === "master" || u.role === "superadmin" || u.id === localUser?.uid,
        title: u.role === "admin" ? "Demote to User" : "Promote to Admin"
      },
      u.role === "admin" ? /* @__PURE__ */ React.createElement(ArrowDown, { size: 18, color: "#ef4444" }) : /* @__PURE__ */ React.createElement(ArrowUp, { size: 18, color: "#22c55e" })
    ), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn warn", title: "Send Warning" }, /* @__PURE__ */ React.createElement(Flag, { size: 18, color: "#f97316" })), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn ban", onClick: () => handleBanUser(u), title: u.banned ? "Unblock User" : "Block User" }, /* @__PURE__ */ React.createElement(Ban, { size: 18, color: "#ef4444" })), /* @__PURE__ */ React.createElement("button", { className: "ugc-btn delete", onClick: () => handleDeleteUser(u), title: "Delete User" }, /* @__PURE__ */ React.createElement(Trash2, { size: 18, color: "#ef4444" })))))) : /* @__PURE__ */ React.createElement("div", { style: { gridColumn: "1 / -1", textAlign: "center", padding: "60px", opacity: 0.5 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "40px", marginBottom: "15px" } }, "\u{1F465}"), loading || fetchingUsers ? "Synchronizing Hub Identities..." : "No users matched your search criteria.")));
  })(), activeTab === "institutes" && /* @__PURE__ */ React.createElement("div", { className: "admin-institutes-section" }, /* @__PURE__ */ React.createElement("div", { className: "section-header" }, /* @__PURE__ */ React.createElement("h2", { className: "section-title" }, "Institute Registry"), /* @__PURE__ */ React.createElement("div", { className: "section-actions" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      className: "inst-search-input",
      placeholder: "Search colleges...",
      value: instSearch,
      onChange: (e) => setInstSearch(e.target.value)
    }
  ), /* @__PURE__ */ React.createElement("button", { className: "sync-btn", style: { background: "rgba(34, 197, 94, 0.15)", color: "#22c55e", borderColor: "rgba(34, 197, 94, 0.3)" }, onClick: () => setShowAddForm(!showAddForm) }, showAddForm ? "Cancel" : "+ Add New"), /* @__PURE__ */ React.createElement("button", { className: "sync-btn", onClick: syncInstitutes, disabled: fetchingInst }, fetchingInst ? "Syncing..." : "Sync Local Registry"), /* @__PURE__ */ React.createElement("button", { className: "refresh-btn", onClick: fetchInstitutes, disabled: fetchingInst }, fetchingInst ? "..." : "Refresh"))), /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "ID"), /* @__PURE__ */ React.createElement("th", null, "Name"), /* @__PURE__ */ React.createElement("th", null, "Code"), /* @__PURE__ */ React.createElement("th", null, "Inheritance"), /* @__PURE__ */ React.createElement("th", null, "Join Offset"), /* @__PURE__ */ React.createElement("th", null, "Max Years"))), /* @__PURE__ */ React.createElement("tbody", null, institutes.filter((i) => i.id !== "1" && i.id !== "2" && (i.name?.toLowerCase().includes(instSearch.toLowerCase()) || i.id.toString().includes(instSearch) || i.code?.toLowerCase().includes(instSearch.toLowerCase()))).length > 0 ? institutes.filter((i) => i.id !== "1" && i.id !== "2" && (i.name?.toLowerCase().includes(instSearch.toLowerCase()) || i.id.toString().includes(instSearch) || i.code?.toLowerCase().includes(instSearch.toLowerCase()))).sort((a, b) => (a.name || "").localeCompare(b.name || "")).map((inst) => /* @__PURE__ */ React.createElement("tr", { key: inst.id }, /* @__PURE__ */ React.createElement("td", { className: "inst-id" }, "#", inst.id), /* @__PURE__ */ React.createElement("td", { className: "inst-name" }, inst.name || "Unnamed Institute"), /* @__PURE__ */ React.createElement("td", { className: "inst-code", style: { color: "#ff8a00", fontWeight: "bold" } }, inst.code || "N/A"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.7, fontSize: "0.9em" } }, inst.type === "JNTUH" ? Object.keys(JNTUH_BRANCHES).length : 0, " Branches (Inherited)")), /* @__PURE__ */ React.createElement("td", null, inst.join_year_offset || 2e3), /* @__PURE__ */ React.createElement("td", null, inst.max_study_years || 4, " Yrs"))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "5", style: { textAlign: "center", padding: "40px", color: "#666" } }, fetchingInst ? "Loading Master Data..." : "No institutes found in database.")))))), activeTab === "rules" && /* @__PURE__ */ React.createElement("div", { className: "admin-institutes-section" }, /* @__PURE__ */ React.createElement("div", { className: "section-header" }, /* @__PURE__ */ React.createElement("h2", { className: "section-title" }, "University Master Rules")), /* @__PURE__ */ React.createElement("div", { className: "financial-governance-card", style: {
    background: "rgba(255, 255, 255, 0.5)",
    borderRadius: "24px",
    padding: "24px",
    marginBottom: "30px",
    border: "1px solid rgba(255, 138, 0, 0.1)",
    backdropFilter: "blur(10px)"
  } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { style: { fontSize: "18px", fontWeight: "800", color: "#4A2C1A", marginBottom: "4px" } }, "Financial Governance"), /* @__PURE__ */ React.createElement("p", { style: { fontSize: "13px", opacity: 0.6 } }, "Global GST % applied to all paid registrations.")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: "15px" } }, /* @__PURE__ */ React.createElement("div", { className: "gst-input-wrapper", style: { position: "relative" } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      value: globalGst,
      onChange: (e) => setGlobalGst(parseFloat(e.target.value) || 0),
      style: {
        width: "100px",
        padding: "12px 35px 12px 15px",
        borderRadius: "12px",
        border: "1px solid rgba(0,0,0,0.1)",
        fontSize: "16px",
        fontWeight: "800",
        textAlign: "center"
      }
    }
  ), /* @__PURE__ */ React.createElement("span", { style: { position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", fontWeight: "800", opacity: 0.4 } }, "%")), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "save-gst-btn",
      onClick: saveGstConfig,
      disabled: savingGst,
      style: {
        background: "#ff8a00",
        color: "white",
        border: "none",
        padding: "12px 24px",
        borderRadius: "12px",
        fontWeight: "700",
        cursor: "pointer",
        boxShadow: "0 10px 20px rgba(255, 138, 0, 0.2)"
      }
    },
    savingGst ? "Updating..." : "Apply Global GST"
  )))), /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper master-hub" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "ID"), /* @__PURE__ */ React.createElement("th", null, "University / Master Rule"), /* @__PURE__ */ React.createElement("th", null, "Mapping Count"), /* @__PURE__ */ React.createElement("th", null, "Code"), /* @__PURE__ */ React.createElement("th", null, "Base Offset"))), /* @__PURE__ */ React.createElement("tbody", null, institutes.filter((i) => i.id === "1" || i.id === "2").map((inst) => /* @__PURE__ */ React.createElement(React.Fragment, { key: inst.id }, /* @__PURE__ */ React.createElement("tr", { className: expandedRow === inst.id ? "active-row" : "" }, /* @__PURE__ */ React.createElement("td", { className: "inst-id" }, "#", inst.id), /* @__PURE__ */ React.createElement("td", { className: "inst-name", style: { fontWeight: "700" } }, inst.name), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, /* @__PURE__ */ React.createElement("span", { style: { color: "#22c55e", fontWeight: "600" } }, Object.keys(inst.branch_mapping || {}).length, " Master Branches"), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "edit-branch-btn",
      onClick: () => toggleExpand(inst)
    },
    expandedRow === inst.id ? "Close Hub" : "Manage Mapper"
  ))), /* @__PURE__ */ React.createElement("td", { className: "inst-code", style: { color: "#ff8a00", fontWeight: "bold" } }, inst.code), /* @__PURE__ */ React.createElement("td", null, inst.join_year_offset)), expandedRow === inst.id && /* @__PURE__ */ React.createElement("tr", { className: "inline-editor-row" }, /* @__PURE__ */ React.createElement("td", { colSpan: "5" }, /* @__PURE__ */ React.createElement("div", { className: "inline-editor-panel master-panel" }, /* @__PURE__ */ React.createElement("div", { className: "inline-header" }, /* @__PURE__ */ React.createElement("h4", null, inst.name, " - Global Branch Database"), /* @__PURE__ */ React.createElement("button", { className: "add-row-btn", onClick: addBranchRow }, "+ Add New Branch")), /* @__PURE__ */ React.createElement("div", { className: "branch-table-container" }, /* @__PURE__ */ React.createElement("table", { className: "branch-edit-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Code"), /* @__PURE__ */ React.createElement("th", null, "Branch Name"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, editingData.map((row, idx) => /* @__PURE__ */ React.createElement("tr", { key: idx }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      value: row.code,
      placeholder: "Code",
      onChange: (e) => updateBranchRow(idx, "code", e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      value: row.name,
      placeholder: "Full Name",
      onChange: (e) => updateBranchRow(idx, "name", e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "row-del-btn", onClick: () => removeBranchRow(idx) }, "\xD7"))))))), /* @__PURE__ */ React.createElement("div", { className: "inline-footer" }, /* @__PURE__ */ React.createElement("button", { className: "save-btn", onClick: () => handleUpdateBranches(inst.id) }, "Update Global Registry"))))))))))), activeTab === "feedback" && /* @__PURE__ */ React.createElement("div", { className: "admin-institutes-section" }, /* @__PURE__ */ React.createElement("div", { className: "section-header" }, /* @__PURE__ */ React.createElement("h2", { className: "section-title" }, "Platform Experience Logs"), /* @__PURE__ */ React.createElement("div", { className: "section-actions" }, /* @__PURE__ */ React.createElement("button", { className: "refresh-btn", onClick: fetchFeedback, disabled: fetchingFeedback }, fetchingFeedback ? "..." : "Refresh Feed"))), /* @__PURE__ */ React.createElement("div", { className: "institutes-table-wrapper" }, /* @__PURE__ */ React.createElement("table", { className: "admin-table" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "User / Context"), /* @__PURE__ */ React.createElement("th", null, "Rating"), /* @__PURE__ */ React.createElement("th", null, "Comment"), /* @__PURE__ */ React.createElement("th", null, "Date"))), /* @__PURE__ */ React.createElement("tbody", null, feedbackList.length > 0 ? feedbackList.map((f) => /* @__PURE__ */ React.createElement("tr", { key: f.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: "700" } }, f.userName || "Anonymous"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px", opacity: 0.5 } }, f.context || "general")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "20px" } }, ["\u{1F620}", "\u{1F641}", "\u{1F610}", "\u{1F642}", "\u{1F929}"][f.rating - 1] || "\u2014")), /* @__PURE__ */ React.createElement("td", { style: { maxWidth: "300px", fontSize: "13px", lineHeight: "1.4" } }, f.comment || /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.3 } }, "No comment provided")), /* @__PURE__ */ React.createElement("td", null, f.timestamp ? new Date(f.timestamp.seconds * 1e3).toLocaleDateString() : "Just now"))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "4", style: { textAlign: "center", padding: "40px", color: "#666" } }, fetchingFeedback ? "Syncing experience logs..." : "No platform feedback received yet.")))))), activeTab === "analytics" && /* @__PURE__ */ React.createElement("div", { className: "analytics-page animate-in" }, /* @__PURE__ */ React.createElement("div", { className: "analytics-header-premium" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", { className: "premium-title" }, "Master Intelligence"), /* @__PURE__ */ React.createElement("p", { className: "premium-subtitle" }, "Economic Trends & Platform Growth Engine")), /* @__PURE__ */ React.createElement("button", { className: "premium-refresh-btn", onClick: fetchAnalytics, disabled: fetchingAnalytics }, fetchingAnalytics ? /* @__PURE__ */ React.createElement("span", { className: "loader-small" }) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "icon" }, "\u{1F504}"), "Sync Intelligence"))), /* @__PURE__ */ React.createElement("div", { className: "executive-stats-grid" }, /* @__PURE__ */ React.createElement("div", { className: "stat-card-glass blue" }, /* @__PURE__ */ React.createElement("div", { className: "stat-icon" }, "\u{1F4C8}"), /* @__PURE__ */ React.createElement("div", { className: "stat-info" }, /* @__PURE__ */ React.createElement("label", null, "Total Registrations"), /* @__PURE__ */ React.createElement("div", { className: "value" }, analyticsData.registrationTrend.reduce((acc, curr) => acc + curr.count, 0)), /* @__PURE__ */ React.createElement("div", { className: "trend-label positive" }, "Last 500 Records"))), /* @__PURE__ */ React.createElement("div", { className: "stat-card-glass green" }, /* @__PURE__ */ React.createElement("div", { className: "stat-icon" }, "\u{1F4B0}"), /* @__PURE__ */ React.createElement("div", { className: "stat-info" }, /* @__PURE__ */ React.createElement("label", null, "Platform Revenue"), /* @__PURE__ */ React.createElement("div", { className: "value" }, "\u20B9", analyticsData.revenueTrend.reduce((acc, curr) => acc + curr.revenue, 0).toLocaleString()), /* @__PURE__ */ React.createElement("div", { className: "trend-label positive" }, "Gross Settlement"))), /* @__PURE__ */ React.createElement("div", { className: "stat-card-glass purple" }, /* @__PURE__ */ React.createElement("div", { className: "stat-icon" }, "\u26A1"), /* @__PURE__ */ React.createElement("div", { className: "stat-info" }, /* @__PURE__ */ React.createElement("label", null, "Avg. Velocity"), /* @__PURE__ */ React.createElement("div", { className: "value" }, (analyticsData.registrationTrend.reduce((acc, curr) => acc + curr.count, 0) / (analyticsData.registrationTrend.length || 1)).toFixed(1)), /* @__PURE__ */ React.createElement("div", { className: "trend-label" }, "Daily Average"))), /* @__PURE__ */ React.createElement("div", { className: "stat-card-glass gold" }, /* @__PURE__ */ React.createElement("div", { className: "stat-icon" }, "\u{1F3C6}"), /* @__PURE__ */ React.createElement("div", { className: "stat-info" }, /* @__PURE__ */ React.createElement("label", null, "Active Events"), /* @__PURE__ */ React.createElement("div", { className: "value" }, allEvents.length), /* @__PURE__ */ React.createElement("div", { className: "trend-label" }, "Global Registry")))), /* @__PURE__ */ React.createElement("div", { className: "analytics-charts-container" }, /* @__PURE__ */ React.createElement("div", { className: "premium-chart-card" }, /* @__PURE__ */ React.createElement("div", { className: "chart-header" }, /* @__PURE__ */ React.createElement("h3", null, "Registration Velocity"), /* @__PURE__ */ React.createElement("span", { className: "badge-blue" }, "Real-Time")), /* @__PURE__ */ React.createElement("div", { className: "chart-wrapper" }, /* @__PURE__ */ React.createElement(ResponsiveContainer, { width: "100%", height: 320 }, /* @__PURE__ */ React.createElement(AreaChart, { data: analyticsData.registrationTrend }, /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("linearGradient", { id: "colorCount", x1: "0", y1: "0", x2: "0", y2: "1" }, /* @__PURE__ */ React.createElement("stop", { offset: "5%", stopColor: "var(--api-blue)", stopOpacity: 0.4 }), /* @__PURE__ */ React.createElement("stop", { offset: "95%", stopColor: "var(--api-blue)", stopOpacity: 0 }))), /* @__PURE__ */ React.createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: "#222", vertical: false }), /* @__PURE__ */ React.createElement(XAxis, { dataKey: "date", stroke: "#555", fontSize: 11, axisLine: false, tickLine: false, tick: { fill: "#888" }, dy: 10 }), /* @__PURE__ */ React.createElement(YAxis, { stroke: "#555", fontSize: 11, axisLine: false, tickLine: false, tick: { fill: "#888" } }), /* @__PURE__ */ React.createElement(
    Tooltip,
    {
      contentStyle: { backgroundColor: "#0a0a0a", border: "1px solid #333", borderRadius: "12px", boxShadow: "0 10px 30px rgba(0,0,0,0.5)" },
      itemStyle: { color: "var(--api-blue)", fontWeight: "800" }
    }
  ), /* @__PURE__ */ React.createElement(Area, { type: "monotone", dataKey: "count", stroke: "var(--api-blue)", strokeWidth: 3, fillOpacity: 1, fill: "url(#colorCount)" }))))), /* @__PURE__ */ React.createElement("div", { className: "premium-chart-card" }, /* @__PURE__ */ React.createElement("div", { className: "chart-header" }, /* @__PURE__ */ React.createElement("h3", null, "Revenue Trajectory (\u20B9)"), /* @__PURE__ */ React.createElement("span", { className: "badge-green" }, "Financials")), /* @__PURE__ */ React.createElement("div", { className: "chart-wrapper" }, /* @__PURE__ */ React.createElement(ResponsiveContainer, { width: "100%", height: 320 }, /* @__PURE__ */ React.createElement(LineChart, { data: analyticsData.revenueTrend }, /* @__PURE__ */ React.createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: "#222", vertical: false }), /* @__PURE__ */ React.createElement(XAxis, { dataKey: "date", stroke: "#555", fontSize: 11, axisLine: false, tickLine: false, tick: { fill: "#888" }, dy: 10 }), /* @__PURE__ */ React.createElement(YAxis, { stroke: "#555", fontSize: 11, axisLine: false, tickLine: false, tick: { fill: "#888" } }), /* @__PURE__ */ React.createElement(
    Tooltip,
    {
      contentStyle: { backgroundColor: "#0a0a0a", border: "1px solid #333", borderRadius: "12px", boxShadow: "0 10px 30px rgba(0,0,0,0.5)" },
      itemStyle: { color: "#10b981", fontWeight: "800" }
    }
  ), /* @__PURE__ */ React.createElement(Line, { type: "monotone", dataKey: "revenue", stroke: "#10b981", strokeWidth: 4, dot: { r: 5, fill: "#10b981", strokeWidth: 2, stroke: "#000" }, activeDot: { r: 8, strokeWidth: 0 } }))))))), showAdminModal && createPortal(
    /* @__PURE__ */ React.createElement("div", { className: "admin-modal-overlay" }, /* @__PURE__ */ React.createElement("div", { className: "admin-modal" }, /* @__PURE__ */ React.createElement("div", { className: "modal-header" }, /* @__PURE__ */ React.createElement("h3", null, "Manage Delegation: ", showAdminModal.title), /* @__PURE__ */ React.createElement("button", { className: "close-btn", onClick: () => setShowAdminModal(null) }, "\xD7")), /* @__PURE__ */ React.createElement("div", { className: "modal-body" }, /* @__PURE__ */ React.createElement("div", { className: "add-admin-form", style: { marginBottom: "24px" } }, /* @__PURE__ */ React.createElement("label", null, "Search & Add New Admin"), /* @__PURE__ */ React.createElement("div", { style: { position: "relative" } }, /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "text",
        className: "admin-search-input",
        placeholder: "Enter name or email...",
        value: adminSearchQuery,
        onChange: async (e) => {
          const val = e.target.value;
          setAdminSearchQuery(val);
          if (val.length > 2) {
            setSearchingAdmins(true);
            try {
              const results = users.filter(
                (u) => (u.name?.toLowerCase().includes(val.toLowerCase()) || u.email?.toLowerCase().includes(val.toLowerCase())) && (u.role === "admin" || u.role === "master")
              ).slice(0, 5);
              setAdminSuggestions(results);
            } catch (err) {
              console.error("Admin search failed:", err);
            } finally {
              setSearchingAdmins(false);
            }
          } else {
            setAdminSuggestions([]);
          }
        }
      }
    ), adminSuggestions.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "search-suggestions-dropdown" }, adminSuggestions.map((u) => /* @__PURE__ */ React.createElement("div", { key: u.id, className: "suggestion-item", onClick: () => {
      const next = [...showAdminModal.admins || [], u.id];
      setShowAdminModal({ ...showAdminModal, admins: next, adminData: [...showAdminModal.adminData || [], u] });
      setAdminSearchQuery("");
      setAdminSuggestions([]);
    } }, /* @__PURE__ */ React.createElement("img", { src: u.google_picture || u.picture || "https://ui-avatars.com/api/?name=User", alt: "" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: "800", fontSize: "13px" } }, u.name), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "11px", opacity: 0.6 } }, u.email))))))), /* @__PURE__ */ React.createElement("div", { className: "delegation-list" }, /* @__PURE__ */ React.createElement("label", null, "Assigned Delegates"), (showAdminModal.admins || []).map((adminId, idx) => {
      const userMatch = users.find((u) => u.id === adminId) || showAdminModal.adminData?.find((u) => u.id === adminId);
      return /* @__PURE__ */ React.createElement("div", { key: idx, className: "admin-pill", style: { padding: "12px" } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, /* @__PURE__ */ React.createElement("img", { src: userMatch?.google_picture || userMatch?.picture || "https://ui-avatars.com/api/?name=User", alt: "", style: { width: "24px", height: "24px", borderRadius: "50%" } }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: "800" } }, userMatch?.name || "Unknown Admin"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: "10px", opacity: 0.6 } }, adminId.slice(0, 8), "..."))), /* @__PURE__ */ React.createElement("button", { onClick: () => {
        const next = showAdminModal.admins.filter((id) => id !== adminId);
        setShowAdminModal({ ...showAdminModal, admins: next });
      } }, "\xD7"));
    }), (!showAdminModal.admins || showAdminModal.admins.length === 0) && /* @__PURE__ */ React.createElement("p", { className: "empty-msg" }, "No co-admins assigned."))), /* @__PURE__ */ React.createElement("div", { className: "modal-footer" }, /* @__PURE__ */ React.createElement("button", { className: "save-profile-btn", onClick: () => handleUpdateEventAdmins(showAdminModal.id, showAdminModal.admins) }, "Sync Delegation")))),
    document.body
  ), showCreateModal && createPortal(
    /* @__PURE__ */ React.createElement("div", { className: "admin-modal-overlay" }, /* @__PURE__ */ React.createElement("div", { className: "admin-modal-content", style: { maxWidth: "500px" } }, /* @__PURE__ */ React.createElement("div", { className: "modal-header" }, /* @__PURE__ */ React.createElement("h3", null, "Manual Identity Registration"), /* @__PURE__ */ React.createElement("button", { className: "close-btn", onClick: () => setShowCreateModal(false) }, "\xD7")), /* @__PURE__ */ React.createElement("div", { className: "modal-body" }, /* @__PURE__ */ React.createElement("div", { className: "detail-grid", style: { gridTemplateColumns: "1fr" } }, /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Full Name"), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        placeholder: "Enter user's full name",
        value: newUserManual.name,
        onChange: (e) => setNewUserManual({ ...newUserManual, name: e.target.value })
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Email Address"), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        placeholder: "user@example.com",
        value: newUserManual.email,
        onChange: (e) => setNewUserManual({ ...newUserManual, email: e.target.value })
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Phone Number"), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        placeholder: "+91...",
        value: newUserManual.phone,
        onChange: (e) => setNewUserManual({ ...newUserManual, phone: e.target.value })
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Institute / College"), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "edit-input",
        placeholder: "e.g. JNTUH",
        value: newUserManual.institute,
        onChange: (e) => setNewUserManual({ ...newUserManual, institute: e.target.value })
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "detail-group" }, /* @__PURE__ */ React.createElement("label", null, "Administrative Role"), /* @__PURE__ */ React.createElement(
      "select",
      {
        className: "edit-input",
        style: { width: "100%", background: "#0f172a", color: "white", border: "1px solid #1e293b" },
        value: newUserManual.role,
        onChange: (e) => setNewUserManual({ ...newUserManual, role: e.target.value })
      },
      /* @__PURE__ */ React.createElement("option", { value: "student" }, "Student (Standard)"),
      /* @__PURE__ */ React.createElement("option", { value: "admin" }, "Administrator"),
      /* @__PURE__ */ React.createElement("option", { value: "host" }, "Event Host"),
      /* @__PURE__ */ React.createElement("option", { value: "master" }, "Grand Master")
    )))), /* @__PURE__ */ React.createElement("div", { className: "modal-footer" }, /* @__PURE__ */ React.createElement("button", { className: "save-profile-btn", onClick: handleManualCreateUser, disabled: loading }, loading ? "Registering..." : "Confirm & Create Identity")))),
    document.body
  )), showQRScanner && createPortal(
    /* @__PURE__ */ React.createElement("div", { className: "ah-qr-overlay", onClick: (e) => {
      if (e.target === e.currentTarget) stopQRScanner();
    } }, /* @__PURE__ */ React.createElement("div", { className: "ah-qr-modal" }, /* @__PURE__ */ React.createElement("div", { className: "ah-qr-icon-wrap" }, /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "3", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("rect", { x: "14", y: "3", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("rect", { x: "3", y: "14", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("path", { d: "M14 14h3v3m0 4h4v-4m-4 0v-3h3" }))), /* @__PURE__ */ React.createElement("h2", { className: "ah-qr-title" }, "QR Code Scanner"), /* @__PURE__ */ React.createElement("p", { className: "ah-qr-subtitle" }, "Position the QR code within the frame to scan"), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-viewport" }, /* @__PURE__ */ React.createElement("video", { ref: videoRef, playsInline: true, muted: true, style: { width: "100%", height: "100%", objectFit: "cover", display: "block" } }), /* @__PURE__ */ React.createElement("canvas", { ref: canvasRef, style: { display: "none" } }), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-frame" }, /* @__PURE__ */ React.createElement("div", { className: "ah-qr-corner ah-qr-corner--tl" }), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-corner ah-qr-corner--tr" }), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-corner ah-qr-corner--bl" }), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-corner ah-qr-corner--br" }), /* @__PURE__ */ React.createElement("div", { className: "ah-qr-scan-line" }))), qrStatus && /* @__PURE__ */ React.createElement("p", { className: `ah-qr-status ${qrStatus.startsWith("\u2713") ? "ah-qr-status--success" : qrStatus.includes("denied") ? "ah-qr-status--error" : ""}` }, qrStatus), /* @__PURE__ */ React.createElement("button", { className: "ah-qr-close-btn", onClick: stopQRScanner }, "Close Scanner"))),
    document.body
  ), showAllActivityModal && createPortal(
    /* @__PURE__ */ React.createElement("div", { className: "admin-modal-overlay", onClick: () => setShowAllActivityModal(false) }, /* @__PURE__ */ React.createElement("div", { className: "admin-modal-container", style: { maxWidth: "750px", width: "90%", maxHeight: "85vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "admin-modal-header", style: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(0,0,0,0.08)", paddingBottom: "16px", marginBottom: "16px" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", { className: "admin-modal-title", style: { margin: 0, fontSize: "20px" } }, JSON.parse(localStorage.getItem("user") || "{}")?.role === "master" ? "Global Activity History" : "College Activity History"), /* @__PURE__ */ React.createElement("p", { style: { margin: "4px 0 0 0", fontSize: "13px", opacity: 0.6 } }, JSON.parse(localStorage.getItem("user") || "{}")?.role === "master" ? "Showing all administrative actions across all colleges." : "Showing all administrative actions performed within your college.")), /* @__PURE__ */ React.createElement("button", { className: "admin-modal-close", onClick: () => setShowAllActivityModal(false), style: { background: "none", border: "none", fontSize: "24px", cursor: "pointer" } }, "\xD7")), /* @__PURE__ */ React.createElement(
      "div",
      {
        style: { overflowY: "auto", flex: 1, paddingRight: "6px" },
        onScroll: (e) => {
          const { scrollTop, scrollHeight, clientHeight } = e.target;
          if (scrollHeight - scrollTop <= clientHeight + 100) {
            if (hasMoreActivity && !loadingMoreActivity) {
              fetchActivityBatch(true);
            }
          }
        }
      },
      (() => {
        if (paginatedActivity.length === 0 && !fetchingActivity) {
          return /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", padding: "60px 20px", color: "#888" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "32px", marginBottom: "10px" } }, "\u{1F552}"), /* @__PURE__ */ React.createElement("p", null, "No activity history recorded yet."));
        }
        return /* @__PURE__ */ React.createElement("div", { className: "ah-activity-list", style: { gap: "16px", display: "flex", flexDirection: "column" } }, paginatedActivity.map((item) => {
          const meta = getActivityMeta(item.action);
          return /* @__PURE__ */ React.createElement("div", { key: item.id, className: "ah-activity-item", style: { background: "#FAF6F0", padding: "14px 16px", borderRadius: "12px", border: "1px solid #E2D7C8", display: "flex", gap: "14px", alignItems: "flex-start" } }, /* @__PURE__ */ React.createElement("div", { className: "ah-activity-icon-wrap", style: { background: "#F0E6D8", width: "40px", height: "40px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 } }, /* @__PURE__ */ React.createElement(meta.icon, { className: "ah-activity-icon", style: { width: "20px", height: "20px", color: "#5C3A21" } })), /* @__PURE__ */ React.createElement("div", { className: "ah-activity-body", style: { flex: 1 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" } }, /* @__PURE__ */ React.createElement("p", { className: "ah-activity-title", style: { margin: 0, fontWeight: "700", color: "#2C1B12", fontSize: "14px" } }, meta.title), /* @__PURE__ */ React.createElement("span", { style: { fontSize: "11px", opacity: 0.6, fontWeight: "600" } }, item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : timeAgo(item.timestamp))), /* @__PURE__ */ React.createElement("p", { className: "ah-activity-desc", style: { margin: 0, fontSize: "13px", color: "#5C3A21", lineHeight: "1.4" } }, typeof item.details === "string" ? item.details : JSON.stringify(item.details)), /* @__PURE__ */ React.createElement("p", { style: { margin: "4px 0 0 0", fontSize: "11px", opacity: 0.5, fontWeight: "500" } }, "By: ", item.performed_by?.email || "Unknown Admin")));
        }), loadingMoreActivity && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", padding: "16px", color: "#888", fontSize: "13px", fontWeight: "500" } }, "Loading older activity..."), !hasMoreActivity && paginatedActivity.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", padding: "16px", color: "#aaa", fontSize: "12px" } }, "End of activity history."));
      })()
    ), /* @__PURE__ */ React.createElement("div", { style: { marginTop: "20px", paddingTop: "16px", borderTop: "1px solid rgba(0,0,0,0.08)", display: "flex", justifyContent: "flex-end" } }, /* @__PURE__ */ React.createElement("button", { className: "admin-modal-btn admin-modal-btn--cancel", onClick: () => setShowAllActivityModal(false), style: { padding: "8px 20px", borderRadius: "8px", cursor: "pointer", border: "1px solid #ccc", background: "#fff", fontWeight: "600" } }, "Close")))),
    document.body
  ));
}
export default SuperAdminConsole;
