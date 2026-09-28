import React, { useState, useRef, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import HubverseLogo from "../../assets/Fotter_logo.png";
import searchIcon from "../../assets/search.svg";
import bellIcon from "../../assets/nav_noti.svg";
import bellIconNone from "../../assets/nav_noti_none.svg";
import profileIcon from "../../assets/profile-symbol.svg";
import { auth } from "../../config/firebase";
import { signOut } from "firebase/auth";
import "./HeadAdmin.css";

export default function HeadAdminNav() {
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(null); // 'search' | 'bell' | 'profile' | null
  const [searchQuery, setSearchQuery] = useState("");
  const navRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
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
      navigate("/login");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const currentUser = auth.currentUser;

  return (
    <nav className="ha-navbar" ref={navRef}>
      {/* Brand */}
      <div className="ha-nav-brand" onClick={() => navigate("/headadmin")}>
        <img src={HubverseLogo} alt="Hubverse" className="ha-nav-logo" />
        <span className="ha-nav-wordmark">HUBVERSE</span>
        <span className="ha-nav-badge">Head Admin</span>
      </div>

      {/* Centered Navigation Links */}
      <div className="ha-nav-links">
        <NavLink
          to="/headadmin"
          end
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/headadmin/registry"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Registry
        </NavLink>
        <NavLink
          to="/headadmin/events"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Events
        </NavLink>
        <NavLink
          to="/headadmin/users"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Users
        </NavLink>
        <NavLink
          to="/headadmin/broadcast"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Broadcast
        </NavLink>
        <NavLink
          to="/headadmin/approvals"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Approvals
        </NavLink>
        <NavLink
          to="/headadmin/audit"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Audit
        </NavLink>
        <NavLink
          to="/headadmin/refunds"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Refunds
        </NavLink>
        <NavLink
          to="/headadmin/api"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          API
        </NavLink>
      </div>

      {/* Right Actions */}
      <div className="ha-nav-actions">
        {/* Search */}
        <div className="ha-nav-action-wrap">
          <button
            type="button"
            className="ha-nav-icon-btn"
            aria-label="Search"
            aria-expanded={openMenu === "search"}
            onClick={() => setOpenMenu(openMenu === "search" ? null : "search")}
          >
            <img src={searchIcon} alt="Search" className="ha-nav-icon" width="26" height="26" />
          </button>
          {openMenu === "search" && (
            <div className="ha-nav-dropdown" style={{ width: 320 }}>
              <input
                autoFocus
                type="text"
                placeholder="Search colleges, events, users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ha-search-input"
                style={{ paddingLeft: 16 }}
              />
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="ha-nav-action-wrap">
          <button
            type="button"
            className="ha-nav-icon-btn ha-nav-bell-wrap"
            aria-label="Notifications"
            aria-expanded={openMenu === "bell"}
            onClick={() => setOpenMenu(openMenu === "bell" ? null : "bell")}
          >
            <img src={bellIconNone} alt="Notifications" className="ha-nav-icon" width="26" height="26" />
          </button>
          {openMenu === "bell" && (
            <div className="ha-nav-dropdown">
              <p className="ha-nav-dropdown-empty">No critical alerts pending.</p>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="ha-nav-action-wrap">
          <button
            type="button"
            className="ha-nav-icon-btn"
            aria-label="Profile"
            title="Profile"
            onClick={() => navigate("/headadmin/profile")}
          >
            <img src={profileIcon} alt="Profile" className="ha-nav-icon ha-nav-icon--profile" width="25" height="26" />
          </button>
        </div>
      </div>
    </nav>
  );
}
