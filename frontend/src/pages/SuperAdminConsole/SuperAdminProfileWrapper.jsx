import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { auth } from "../../config/firebase";
import { signOut } from "firebase/auth";
import HubverseLogo from "../../assets/Fotter_logo.png";
import Profile from "../Profile/Profile";
import "./SuperAdminConsole.css";

const NavIcon = ({ children, ...props }) => (
  <svg
    {...props}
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
const NavBellIcon    = (p) => <NavIcon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></NavIcon>;
const NavProfileIcon = (p) => <NavIcon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-7 8-7s8 3 8 7" /></NavIcon>;

export default function SuperAdminProfileWrapper() {
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(null);
  const navActionsRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (navActionsRef.current && !navActionsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = "/login";
    } catch (e) {
      localStorage.clear();
      window.location.href = "/login";
    }
  };

  const currentUser = auth.currentUser;

  return (
    <div className="topnav-layout" style={{ minHeight: "100vh" }}>
      {/* ════════ LEVEL 1 TOP NAVIGATION BAR ════════ */}
      <header className="topnav-level1">
        <div className="topnav-brand" onClick={() => navigate('/superadmin')}>
          <img src={HubverseLogo} alt="Hubverse" className="topnav-brand-logo" />
          <span className="topnav-brand-wordmark">HUBVERSE</span>
        </div>

        {/* Primary Group Tabs */}
        <nav className="topnav-primary-menu">
          <button className="topnav-primary-item" onClick={() => navigate('/superadmin')}>Dashboard</button>
          <button className="topnav-primary-item" onClick={() => navigate('/superadmin?tab=events')}>Events</button>
          <button className="topnav-primary-item" onClick={() => navigate('/superadmin/hub')}>Hub</button>
        </nav>

        {/* Top Right Actions */}
        <div className="ah-nav-actions" ref={navActionsRef}>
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
                <button
                  className="ah-nav-dropdown-item"
                  onClick={() => { setOpenMenu(null); navigate('/superadmin/profile'); }}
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
                <button className="ah-nav-dropdown-logout" onClick={handleLogout}>Log Out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Profile Page Body */}
      <div style={{ paddingTop: "var(--ah-navbar-h, 72px)" }}>
        <Profile />
      </div>
    </div>
  );
}
