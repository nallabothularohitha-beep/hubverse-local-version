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
const MasterRefunds = lazy(() => import("./pages/Master/MasterRefunds"));
const ApiDashboard = lazy(() => import("./pages/Master/ApiDashboard"));
const GlobalAudit = lazy(() => import("./pages/Master/GlobalAudit"));
const TransactionCenter = lazy(() => import("./pages/TransactionCenter/TransactionCenter"));
const HostFeedbackCenter = lazy(() => import("./pages/Host/HostFeedbackCenter"));
const HostAttendanceCenter = lazy(() => import("./pages/Host/HostAttendanceCenter"));
const UserFeedbackPage = lazy(() => import("./pages/Registration/UserFeedbackPage"));
const ComingSoon = lazy(() => import("./pages/Common/ComingSoon"));
const NotFound = lazy(() => import("./pages/NotFound/NotFound"));
import SEO from "./components/Security/SEO";
import useCachePurge from "./hooks/useCachePurge";

// ─────────────────────────────────────────────────────────────────────────────
// Reads role from localStorage synchronously (written by Login.jsx on login)
// ─────────────────────────────────────────────────────────────────────────────
function getStoredRole() {
  try {
    const stored = localStorage.getItem("user");
    if (!stored) return null;
    return JSON.parse(stored).role?.toLowerCase() || null;
  } catch {
    return null;
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// RoleBasedHome — handles the "/" route
// master/admin → /god-mode instantly (reads localStorage, no async wait)
// student/host → normal Home page
// ─────────────────────────────────────────────────────────────────────────────
function RoleBasedHome() {
  const { user, userData } = useAuth();

  // Fast path: localStorage is synchronous, always ready on mount
  const localRole = getStoredRole();
  const localUser = JSON.parse(localStorage.getItem("user") || "{}");
  if (localRole === "master" || localRole === "admin" || localUser?.isAdmin === true) {
    return <Navigate to="/god-mode" replace />;
  }
  if (localRole === "superadmin") {
    return <Navigate to="/superadmin" replace />;
  }

  // Slow path: wait for AuthContext if user is logged in but context not ready yet
  if (user && !userData) return null;

  // AuthContext resolved — final role check
  const ctxRole = userData?.role?.toLowerCase();
  if (ctxRole === "master" || ctxRole === "admin" || userData?.isAdmin === true) {
    return <Navigate to="/god-mode" replace />;
  }
  if (ctxRole === "superadmin") {
    return <Navigate to="/superadmin" replace />;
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
    "/god-mode", "/admin", "/superadmin",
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
    ['master', 'admin', 'superadmin', 'host'].includes(userData.role?.toLowerCase());

  const showStepper = user && userData && !isAdminOrStaff &&
    !userData.setup_completed && !isLegalPage;

  const showLegalUpdate = user && userData &&
    userData.setup_completed &&
    userData.role?.toLowerCase() !== 'master' &&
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

                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <RoleBasedHome />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="/login"    element={<PageTransition><Login /></PageTransition>} />
                  <Route path="/register" element={<PageTransition><Register /></PageTransition>} />

                  {/* ADMIN / MASTER */}
                  <Route path="/admin"          element={<RoleGuard allowedRoles={['master', 'admin']}><PageTransition><AdminConsole /></PageTransition></RoleGuard>} />
                  <Route path="/god-mode"       element={<RoleGuard allowedRoles={['master', 'admin']}><PageTransition><AdminConsole /></PageTransition></RoleGuard>} />
                  <Route path="/master/console" element={<RoleGuard allowedRoles={['master']}><PageTransition><AdminConsole /></PageTransition></RoleGuard>} />
                  <Route path="/master/refunds" element={<RoleGuard allowedRoles={['master']}><PageTransition><MasterRefunds /></PageTransition></RoleGuard>} />
                  <Route path="/master/api"     element={<RoleGuard allowedRoles={['master']}><PageTransition><ApiDashboard /></PageTransition></RoleGuard>} />

                  {/* SUPER ADMIN */}
                  <Route path="/superadmin"     element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminConsole /></PageTransition></RoleGuard>} />

                  <Route path="/browse"        element={<PageTransition><BrowsePage /></PageTransition>} />
                  <Route path="/my-events"     element={<PageTransition><MyEvents /></PageTransition>} />
                  <Route path="/networking"    element={<PageTransition><Networking /></PageTransition>} />
                  <Route path="/notifications" element={<PageTransition><Notifications /></PageTransition>} />
                  <Route path="/team"          element={<PageTransition><Team /></PageTransition>} />

                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="/event/register" element={<PageTransition><EventRegistration /></PageTransition>} />

                  {/* HOST */}
                  <Route path="/host"                    element={<Navigate to="/host/manage" replace />} />
                  <Route path="/host/create"             element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/host/edit/:eventId"      element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostCreate /></PageTransition></RoleGuard>} />
                  <Route path="/host/manage"             element={<RoleGuard allowedRoles={['admin', 'host', 'master']}><PageTransition><HostManage /></PageTransition></RoleGuard>} />
                  <Route path="/superadmin/host/manage"  element={<RoleGuard allowedRoles={['superadmin']}><PageTransition><SuperAdminHostManage /></PageTransition></RoleGuard>} />
                  <Route path="/host/attendees/:eventId" element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostAttendees /></PageTransition></RoleGuard>} />
                  <Route path="/host/schedule/:eventId"  element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostScheduleManage /></PageTransition></RoleGuard>} />
                  <Route path="/host/resources/:eventId" element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><ResourceVault /></PageTransition></RoleGuard>} />
                  <Route path="/host/budget/:eventId"    element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><FinancialIntelligence /></PageTransition></RoleGuard>} />
                  <Route path="/host/volunteers/:eventId" element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><VolunteersHub /></PageTransition></RoleGuard>} />

                  <Route path="/transactions" element={<RoleGuard allowedRoles={['master', 'admin', 'superadmin']}><PageTransition><TransactionCenter /></PageTransition></RoleGuard>} />
                  <Route path="/hub"          element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><Hub /></PageTransition></RoleGuard>} />
                  <Route path="/h/:code"      element={<PageTransition><HubRedirect /></PageTransition>} />

                  {/* FEEDBACK */}
                  <Route path="/host/feedback/:eventId"    element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostFeedbackCenter /></PageTransition></RoleGuard>} />
                  <Route path="/host/attendance/:eventId"  element={<RoleGuard allowedRoles={['admin', 'host', 'master', 'superadmin']}><PageTransition><HostAttendanceCenter /></PageTransition></RoleGuard>} />
                  <Route path="/feedback/:eventId"         element={<PageTransition><UserFeedbackPage /></PageTransition>} />
                  <Route path="/feedback/:eventId/:dayKey" element={<PageTransition><UserFeedbackPage /></PageTransition>} />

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