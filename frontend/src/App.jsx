import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useEffect } from "react";

import ProtectedRoute from "./components/ProtectedRoute";

import Navbar from "./components/Navbar/Navbar";
import BottomNav from "./components/BottomNav/BottomNav";

import { lazy, Suspense } from "react";

const Home = lazy(() => import("./pages/Home/Home"));
const BrowsePage = lazy(() => import("./pages/Browse/Browse"));
const MyEvents = lazy(() => import("./pages/MyEvents/MyEvents"));
const Networking = lazy(() => import("./pages/Networking/Networking"));
const Notifications = lazy(() => import("./pages/Notifications/Notifications"));
const Profile = lazy(() => import("./pages/Profile/Profile"));

const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms/Terms"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy/RefundPolicy"));
const ContactUs = lazy(() => import("./pages/ContactUs/ContactUs"));
const ShippingPolicy = lazy(() => import("./pages/ShippingPolicy/ShippingPolicy"));
const EventRegistration = lazy(() => import("./pages/Registration/EventRegistration"));
const Team = lazy(() => import("./pages/Team/Team"));
const PageTransition = lazy(() => import("./components/Transitions/PageTransition"));
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import logo from "./assets/Fotter_logo.png";

import { GoogleOAuthProvider } from "@react-oauth/google";
const Login = lazy(() => import("./pages/Auth/Login"));
const Register = lazy(() => import("./pages/Auth/Register"));
const AdminConsole = lazy(() => import("./pages/AdminConsole/AdminConsole"));
const SuperAdminConsole = lazy(() => import("./pages/SuperAdminConsole/SuperAdminConsole"));
const HostCreate = lazy(() => import("./pages/Host/HostCreate"));
const HostManage = lazy(() => import("./pages/Host/HostManage"));
const SuperAdminHostManage = lazy(() => import("./pages/SuperAdminConsole/SuperAdminHostManage"));
const HostAttendees = lazy(() => import("./pages/Host/HostAttendees"));
const HostScheduleManage = lazy(() => import("./pages/Host/HostScheduleManage"));
const ResourceVault = lazy(() => import("./pages/Host/ResourceVault"));
const FinancialIntelligence = lazy(() => import("./pages/Host/FinancialIntelligence"));
const VolunteersHub = lazy(() => import("./pages/Host/VolunteersHub"));
const Hub = lazy(() => import("./pages/Hub/Hub"));
const HubRedirect = lazy(() => import("./pages/Hub/HubRedirect"));
import RoleGuard from "./components/Security/RoleGuard";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProfileSetupStepper from "./components/Profile/ProfileSetupStepper";
import DiscoveryTour from "./components/Onboarding/DiscoveryTour";
import ErrorBoundary from "./components/Security/ErrorBoundary";
const HeadAdminDashboard = lazy(() => import("./pages/HeadAdmin/HeadAdminDashboard"));
const HeadAdminRegistry = lazy(() => import("./pages/HeadAdmin/HeadAdminRegistry"));
const HeadAdminEvents = lazy(() => import("./pages/HeadAdmin/HeadAdminEvents"));
const HeadAdminUsers = lazy(() => import("./pages/HeadAdmin/HeadAdminUsers"));
const HeadAdminBroadcast = lazy(() => import("./pages/HeadAdmin/HeadAdminBroadcast"));
const HeadAdminApprovals = lazy(() => import("./pages/HeadAdmin/HeadAdminApprovals"));
const HeadAdminAudit = lazy(() => import("./pages/HeadAdmin/HeadAdminAudit"));
const HeadAdminRefunds = lazy(() => import("./pages/HeadAdmin/HeadAdminRefunds"));
const HeadAdminApi = lazy(() => import("./pages/HeadAdmin/HeadAdminApi"));
const TransactionCenter = lazy(() => import("./pages/TransactionCenter/TransactionCenter"));
const HostFeedbackCenter = lazy(() => import("./pages/Host/HostFeedbackCenter"));
const HostAttendanceCenter = lazy(() => import("./pages/Host/HostAttendanceCenter"));
const UserFeedbackPage = lazy(() => import("./pages/Registration/UserFeedbackPage"));
const ComingSoon = lazy(() => import("./pages/Common/ComingSoon"));
const NotFound = lazy(() => import("./pages/NotFound/NotFound"));
const AdminProfile = lazy(() => import("./pages/Profile/AdminProfile"));
const SuperAdminProfile = lazy(() => import("./pages/Profile/SuperAdminProfile"));
const HeadAdminProfile = lazy(() => import("./pages/Profile/HeadAdminProfile"));
import SEO from "./components/Security/SEO";
import useCachePurge from "./hooks/useCachePurge";

// ─────────────────────────────────────────────────────────────────────────────
// Reads role from localStorage synchronously (written by Login.jsx on login)
// ─────────────────────────────────────────────────────────────────────────────
function getStoredRole() {
  try {
    const stored = localStorage.getItem("user");
    if (stored) {
      const parsed = JSON.parse(stored);
      const r = (parsed.role || localStorage.getItem("userRole") || "").toLowerCase();
      if (r) return r === 'master' ? 'headadmin' : r;
    }
    const r2 = (localStorage.getItem("userRole") || "").toLowerCase();
    return r2 === 'master' ? 'headadmin' : (r2 || null);
  } catch {
    const r3 = (localStorage.getItem("userRole") || "").toLowerCase();
    return r3 === 'master' ? 'headadmin' : (r3 || null);
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function GodModeRedirect() {
  const role = getStoredRole();
  if (role === "headadmin" || role === "master") {
    return <Navigate to="/headadmin" replace />;
  }
  if (role === "superadmin") {
    return <Navigate to="/superadmin" replace />;
  }
  if (role === "admin" || role === "host") {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/login" replace />;
}

// ─────────────────────────────────────────────────────────────────────────────
// RoleAwareHostRedirect — Prevents SuperAdmin & HeadAdmin from landing on
// the Admin-style /host/manage screen.
// ─────────────────────────────────────────────────────────────────────────────
function RoleAwareHostRedirect() {
  const role = getStoredRole();
  if (role === "superadmin") {
    return <Navigate to="/superadmin?tab=events" replace />;
  }
  if (role === "headadmin" || role === "master") {
    return <Navigate to="/headadmin/events" replace />;
  }
  if (role === "admin") {
    return <Navigate to="/admin/host" replace />;
  }
  return <RoleGuard allowedRoles={['host', 'admin']}><PageTransition><HostManage /></PageTransition></RoleGuard>;
}

// ─────────────────────────────────────────────────────────────────────────────
// RoleAwareProfileRedirect — Directs administrative roles to their canonical
// profile namespace, avoiding any context or privilege degradation.
// ─────────────────────────────────────────────────────────────────────────────
function RoleAwareProfileRedirect() {
  const role = getStoredRole();
  if (role === "superadmin") {
    return <Navigate to="/superadmin/profile" replace />;
  }
  if (role === "headadmin" || role === "master") {
    return <Navigate to="/headadmin/profile" replace />;
  }
  if (role === "admin" || role === "host") {
    return <Navigate to="/admin/profile" replace />;
  }
  return <PageTransition><Profile /></PageTransition>;
}


// ─────────────────────────────────────────────────────────────────────────────
// RoleBasedHome — handles the "/" route (http://127.0.0.1:3224/)
// admin → /admin
// superadmin → /superadmin
// headadmin / master → /headadmin
// unauthenticated → /login
// student / user (authenticated) → normal Home page
// ─────────────────────────────────────────────────────────────────────────────
function RoleBasedHome() {
  const { user, userData } = useAuth();
  const hasSession = user || userData || Boolean(localStorage.getItem("user") || localStorage.getItem("token"));

  // If user is not authenticated and has no active session, redirect directly to /login
  if (!hasSession) {
    return <Navigate to="/login" replace />;
  }

  // Fast path: localStorage is synchronous, always ready on mount
  const localRole = getStoredRole();
  if (localRole === "admin") {
    return <Navigate to="/admin" replace />;
  }
  if (localRole === "superadmin") {
    return <Navigate to="/superadmin" replace />;
  }
  if (localRole === "headadmin" || localRole === "master") {
    return <Navigate to="/headadmin" replace />;
  }

  // Slow path: userData not yet loaded from Firestore — render Home anyway
  // (avoids infinite blank screen if Firestore is slow or returns an error)
  if (!userData) {
    return <PageTransition><Home /></PageTransition>;
  }

  // AuthContext resolved — final role check
  const ctxRole = userData?.role?.toLowerCase();
  if (ctxRole === "admin") {
    return <Navigate to="/admin" replace />;
  }
  if (ctxRole === "superadmin") {
    return <Navigate to="/superadmin" replace />;
  }
  if (ctxRole === "headadmin" || ctxRole === "master") {
    return <Navigate to="/headadmin" replace />;
  }

  return <PageTransition><Home /></PageTransition>;
}

function Layout() {
  const location = useLocation();
  const { user, userData } = useAuth();

  useCachePurge();

  // Platform pulse tracker
  useEffect(() => {
    const trackHit = async () => {
      const hasTracked = sessionStorage.getItem('hub_pulse_tracked');
      if (hasTracked) return;
      try {
        const { db } = await import("./config/firebase");
        const { doc, updateDoc, setDoc, increment, getDoc } = await import("firebase/firestore");
        const statsRef = doc(db, "metadata", "stats");
        const statsSnap = await getDoc(statsRef);
        if (!statsSnap.exists()) {
          await setDoc(statsRef, { hits: 1, lastHit: new Date() });
        } else {
          await updateDoc(statsRef, { hits: increment(1), lastHit: new Date() });
        }
        sessionStorage.setItem('hub_pulse_tracked', 'true');
        console.log("Pulse synced.");
      } catch (e) {
        console.warn("Pulse silent.");
      }
    };
    trackHit();
  }, []);

  const hideNavbarRoutes = [
    "/privacy-policy", "/terms", "/terms-of-service", "/refund-policy",
    "/contact-us", "/shipping-policy", "/profile", "/login", "/register",
    "/god-mode", "/admin", "/superadmin", "/headadmin", "/head-admin",
    "/host/create", "/host/edit", "/host/manage", "/superadmin/host/manage", "/host/attendees",
    "/host/attendance", "/host/feedback", "/feedback",
    "/host/resources", "/host/budget", "/host/volunteers",
    "/master/console", "/master/refunds", "/master/api",
    "/hub", "/h", "/transactions", "/team",
  ];

  const hideNavbar = hideNavbarRoutes.some(
    route => location.pathname === route || location.pathname.startsWith(route + '/')
  );

  const isLegalPage = [
    "/privacy-policy", "/terms", "/terms-of-service",
    "/refund-policy", "/contact-us", "/shipping-policy"
  ].includes(location.pathname);

  const isAdminOrStaff = user && userData &&
    ['master', 'headadmin', 'admin', 'superadmin', 'host'].includes(userData.role?.toLowerCase());

  const showStepper = user && userData && !isAdminOrStaff &&
    !userData.setup_completed && !isLegalPage;

  const showLegalUpdate = user && userData &&
    userData.setup_completed &&
    userData.role?.toLowerCase() !== 'master' &&
    userData.role?.toLowerCase() !== 'headadmin' &&
    userData.role?.toLowerCase() !== 'superadmin' &&
    (userData.terms_version || 0) < 2 &&
    !isLegalPage;

  return (
    <div className={`app-root ${hideNavbar ? "without-navbar" : "with-navbar"}`}>
      <ScrollToTop />
      {showStepper ? (
        <ProfileSetupStepper user={user} onComplete={() => {}} />
      ) : showLegalUpdate ? (
        <ProfileSetupStepper user={user} onComplete={() => {}} mode="legal_update" />
      ) : (
        <DiscoveryTour />
      )}
      <LayoutGroup id="app-layout">
        {!hideNavbar && <Navbar />}
        <main className="main-content">
          <ErrorBoundary>
            <AnimatePresence mode="wait">
              <Suspense fallback={
                <div style={{
                  display: "flex", flexDirection: "column",
                  justifyContent: "center", alignItems: "center",
                  height: "100vh", background: "#EAD9C5",
                  fontFamily: "'Outfit', sans-serif"
                }}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
                    style={{
                      width: "80px", height: "80px",
                      background: "linear-gradient(135deg, #8B5E3C, #4A2C1A)",
                      borderRadius: "22px", boxShadow: "0 20px 40px rgba(74, 44, 26, 0.2)",
                      display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "24px"
                    }}
                  >
                    <img src={logo} alt="L" style={{ width: "40px", height: "40px" }} />
                  </motion.div>
                  <motion.p
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    style={{ color: "#4A2C1A", fontWeight: "700", fontSize: "14px", letterSpacing: "2px", textTransform: "uppercase" }}
                  >
                    Syncing Hubverse...
                  </motion.p>
                </div>
              }>
                <Routes location={location} key={location.pathname}>

                  <Route path="/" element={<RoleBasedHome />} />

                  <Route path="/login"    element={<PageTransition><Login /></PageTransition>} />
                  <Route path="/register" element={<PageTransition><Register /></PageTransition>} />

                  {/* ───────────────────────────────────────────────────────────── */}
                  {/* ROLE 2: ADMIN — Institution-level event & operations portal   */}
                  {/* ───────────────────────────────────────────────────────────── */}
                  <Route path="/admin"                       element={<RoleGuard allowedRoles={['admin']}><PageTransition><AdminConsole isHeadAdminView={false} /></PageTransition></RoleGuard>} />
                  <Route path="/admin/events"                element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostManage /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host"                  element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostManage /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/create"           element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/edit/:eventId"    element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/attendees/:eventId" element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostAttendees /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/schedule/:eventId"  element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostScheduleManage /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/resources/:eventId" element={<RoleGuard allowedRoles={['admin']}><PageTransition><ResourceVault /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/budget/:eventId"    element={<RoleGuard allowedRoles={['admin']}><PageTransition><FinancialIntelligence /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/volunteers/:eventId" element={<RoleGuard allowedRoles={['admin']}><PageTransition><VolunteersHub /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/feedback/:eventId"  element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostFeedbackCenter /></PageTransition></RoleGuard>} />
                  <Route path="/admin/host/attendance/:eventId" element={<RoleGuard allowedRoles={['admin']}><PageTransition><HostAttendanceCenter /></PageTransition></RoleGuard>} />
                  <Route path="/admin/transactions"          element={<RoleGuard allowedRoles={['admin']}><PageTransition><TransactionCenter /></PageTransition></RoleGuard>} />
                  <Route path="/admin/hub"                   element={<RoleGuard allowedRoles={['admin']}><PageTransition><Hub /></PageTransition></RoleGuard>} />
                  <Route path="/admin/profile"               element={<RoleGuard allowedRoles={['admin', 'host']}><PageTransition><AdminProfile /></PageTransition></RoleGuard>} />

                  {/* ───────────────────────────────────────────────────────────── */}
                  {/* ROLE 4: SUPER ADMIN — College-level leadership & academics    */}
                  {/* ───────────────────────────────────────────────────────────── */}
                  <Route path="/superadmin"                             element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminConsole /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/events"                      element={<Navigate to="/superadmin?tab=events" replace />} />
                  <Route path="/superadmin/host"                        element={<Navigate to="/superadmin?tab=events" replace />} />
                  <Route path="/superadmin/host/create"                 element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/edit/:eventId"          element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/attendees/:eventId"     element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostAttendees /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/schedule/:eventId"      element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostScheduleManage /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/resources/:eventId"     element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><ResourceVault /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/budget/:eventId"        element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><FinancialIntelligence /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/volunteers/:eventId"    element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><VolunteersHub /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/feedback/:eventId"      element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostFeedbackCenter /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/attendance/:eventId"    element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><HostAttendanceCenter /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/transactions"                element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><TransactionCenter /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/hub"                         element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><Hub /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/profile"                     element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminProfile /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/manage"                 element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminHostManage /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/*"                           element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminConsole /></PageTransition></RoleGuard>} />

                  {/* ───────────────────────────────────────────────────────────── */}
                  {/* ROLE 1: HEAD ADMIN — Platform-level leadership & analytics   */}
                  {/* ───────────────────────────────────────────────────────────── */}
                  <Route path="/headadmin"                              element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminDashboard /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/events"                       element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminEvents /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/registry"                     element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminRegistry /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/colleges"                     element={<Navigate to="/headadmin/registry" replace />} />
                  <Route path="/headadmin/institutes"                   element={<Navigate to="/headadmin/registry" replace />} />
                  <Route path="/headadmin/organisations"                element={<Navigate to="/headadmin/registry" replace />} />
                  <Route path="/headadmin/users"                        element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminUsers /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/broadcast"                    element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminBroadcast /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/approvals"                    element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminApprovals /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/audit"                        element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminAudit /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/refunds"                      element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminRefunds /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/api"                          element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminApi /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host"                         element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostManage /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/create"                  element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/edit/:eventId"           element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/attendees/:eventId"      element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostAttendees /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/schedule/:eventId"       element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostScheduleManage /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/resources/:eventId"      element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><ResourceVault /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/budget/:eventId"         element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><FinancialIntelligence /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/volunteers/:eventId"     element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><VolunteersHub /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/feedback/:eventId"       element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostFeedbackCenter /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/host/attendance/:eventId"     element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HostAttendanceCenter /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/transactions"                 element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><TransactionCenter /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/hub"                          element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><Hub /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/profile"                      element={<RoleGuard allowedRoles={['headadmin', 'master']}><PageTransition><HeadAdminProfile /></PageTransition></RoleGuard>} />
                  <Route path="/headadmin/*"                            element={<Navigate to="/headadmin" replace />} />

                  {/* ───────────────────────────────────────────────────────────── */}
                  {/* LEGACY COMPATIBILITY REDIRECTS                                */}
                  {/* ───────────────────────────────────────────────────────────── */}
                  <Route path="/head-admin"     element={<Navigate to="/headadmin" replace />} />
                  <Route path="/head-admin/*"   element={<Navigate to="/headadmin" replace />} />
                  <Route path="/master/console" element={<Navigate to="/headadmin" replace />} />
                  <Route path="/god-mode"       element={<GodModeRedirect />} />
                  <Route path="/master/refunds" element={<Navigate to="/headadmin/refunds" replace />} />
                  <Route path="/master/api"     element={<Navigate to="/headadmin/api" replace />} />

                  <Route path="/browse"        element={<ProtectedRoute><PageTransition><BrowsePage /></PageTransition></ProtectedRoute>} />
                  <Route path="/my-events"     element={<ProtectedRoute><PageTransition><MyEvents /></PageTransition></ProtectedRoute>} />
                  <Route path="/networking"    element={<ProtectedRoute><PageTransition><Networking /></PageTransition></ProtectedRoute>} />
                  <Route path="/notifications" element={<ProtectedRoute><PageTransition><Notifications /></PageTransition></ProtectedRoute>} />
                  <Route path="/team"          element={<PageTransition><Team /></PageTransition>} />

                  <Route path="/profile" element={<ProtectedRoute><RoleAwareProfileRedirect /></ProtectedRoute>} />
                  <Route path="/event/register" element={<ProtectedRoute><PageTransition><EventRegistration /></PageTransition></ProtectedRoute>} />

                  {/* HOST & EVENT MANAGEMENT (ROLE-AWARE FALLBACKS) */}
                  <Route path="/host"                    element={<RoleAwareHostRedirect />} />
                  <Route path="/host/manage"             element={<RoleAwareHostRedirect />} />
                  <Route path="/host/create"             element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/host/edit/:eventId"      element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/host/attendees/:eventId" element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostAttendees /></PageTransition></RoleGuard>} />
                  <Route path="/host/schedule/:eventId"  element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostScheduleManage /></PageTransition></RoleGuard>} />
                  <Route path="/host/resources/:eventId" element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><ResourceVault /></PageTransition></RoleGuard>} />
                  <Route path="/host/budget/:eventId"    element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><FinancialIntelligence /></PageTransition></RoleGuard>} />
                  <Route path="/host/volunteers/:eventId" element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><VolunteersHub /></PageTransition></RoleGuard>} />

                  <Route path="/transactions" element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><TransactionCenter /></PageTransition></RoleGuard>} />
                  <Route path="/hub"          element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><Hub /></PageTransition></RoleGuard>} />
                  <Route path="/h/:code"      element={<PageTransition><HubRedirect /></PageTransition>} />

                  {/* FEEDBACK */}
                  <Route path="/host/feedback/:eventId"    element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostFeedbackCenter /></PageTransition></RoleGuard>} />
                  <Route path="/host/attendance/:eventId"  element={<RoleGuard allowedRoles={['host', 'admin', 'superadmin', 'headadmin', 'master']}><PageTransition><HostAttendanceCenter /></PageTransition></RoleGuard>} />
                  <Route path="/feedback/:eventId"         element={<ProtectedRoute><PageTransition><UserFeedbackPage /></PageTransition></ProtectedRoute>} />
                  <Route path="/feedback/:eventId/:dayKey" element={<ProtectedRoute><PageTransition><UserFeedbackPage /></PageTransition></ProtectedRoute>} />

                  {/* LEGAL */}
                  <Route path="/privacy-policy"   element={<PageTransition><PrivacyPolicy /></PageTransition>} />
                  <Route path="/terms-of-service" element={<PageTransition><Terms /></PageTransition>} />
                  <Route path="/terms"            element={<PageTransition><Terms /></PageTransition>} />
                  <Route path="/refund-policy"    element={<PageTransition><RefundPolicy /></PageTransition>} />
                  <Route path="/contact-us"       element={<PageTransition><ContactUs /></PageTransition>} />
                  <Route path="/shipping-policy"  element={<PageTransition><ShippingPolicy /></PageTransition>} />

                  <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />

                </Routes>
              </Suspense>
            </AnimatePresence>
          </ErrorBoundary>
        </main>
      </LayoutGroup>
      {!hideNavbar && <BottomNav />}
    </div>
  );
}

export default function App() {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return (
    <GoogleOAuthProvider clientId={clientId}>
      <AuthProvider>
        <BrowserRouter>
          <SEO
            title="Discover the Best Events"
            description="Hubverse is the ultimate platform for technical fests, cultural events, and professional workshops. Register now and join the community."
            image="https://hubverse.in/og-image.jpg"
          />
          <Layout />
        </BrowserRouter>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}