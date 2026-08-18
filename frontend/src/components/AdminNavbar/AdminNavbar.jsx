import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { auth } from "../../config/firebase";
import { signOut } from "firebase/auth";
import HubverseLogo from "../../assets/Fotter_logo.png";
import "./AdminNavbar.css";

// ── Nav icons — inline SVGs (stable, no expiring Figma links) ──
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

const AdminNavbar = ({
  activeTab = 'pulse',
  setActiveTab,
  navSearch: propNavSearch,
  setNavSearch: propSetNavSearch,
  currentUser: propCurrentUser,
  homeRoute: propHomeRoute,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location?.pathname || '';

  const [openMenu, setOpenMenu] = useState(null);
  const [internalNavSearch, setInternalNavSearch] = useState('');
  const navActionsRef = useRef(null);

  const navSearch = propNavSearch !== undefined ? propNavSearch : internalNavSearch;
  const setNavSearch = propSetNavSearch || setInternalNavSearch;

  const currentUser = propCurrentUser || auth.currentUser;
  const homeRoute = propHomeRoute || '/admin';

  const isHost = currentPath.startsWith('/host');
  const isTransactions = currentPath.startsWith('/transactions');
  const isHub = currentPath.startsWith('/hub');
  const isHome = !isHost && !isTransactions && !isHub && activeTab === 'pulse';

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

  const handleHomeClick = () => {
    if (setActiveTab && (currentPath === '/admin' || currentPath === '/master/console')) {
      setActiveTab('pulse');
    } else {
      navigate(homeRoute);
    }
  };

  return (
    <nav className="ah-navbar">
      {/* ════════ FIGMA NAVBAR ════════ */}
      <div className="ah-nav-brand" onClick={handleHomeClick}>
        <img src={HubverseLogo} alt="Hubverse" className="ah-nav-logo" />
        <span className="ah-nav-wordmark">HUBVERSE</span>
      </div>

      <div className="ah-nav-links">
        <span
          className={`ah-nav-link ${isHome ? 'ah-nav-link--active' : ''}`}
          onClick={handleHomeClick}
        >Home</span>
        <span
          className={`ah-nav-link ${isHost ? 'ah-nav-link--active' : ''}`}
          onClick={() => navigate('/host/manage')}
        >Host</span>
        <span
          className={`ah-nav-link ${isTransactions ? 'ah-nav-link--active' : ''}`}
          onClick={() => navigate('/transactions')}
        >Transactions</span>
        <span
          className={`ah-nav-link ${isHub ? 'ah-nav-link--active' : ''}`}
          onClick={() => navigate('/hub')}
        >Hub</span>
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
    </nav>
  );
};

export default AdminNavbar;