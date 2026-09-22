import React, { useState, useRef, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Search, Bell, User, LogOut, Shield } from "lucide-react";
import HubverseLogo from "../../assets/Fotter_logo.png";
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
          to="/headadmin/users"
          className={({ isActive }) => `ha-nav-link ${isActive ? "ha-nav-link--active" : ""}`}
        >
          Users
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
            onClick={() => setOpenMenu(openMenu === "search" ? null : "search")}
          >
            <Search size={20} />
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
            className="ha-nav-icon-btn"
            aria-label="Notifications"
            onClick={() => setOpenMenu(openMenu === "bell" ? null : "bell")}
          >
            <Bell size={20} />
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
            onClick={() => setOpenMenu(openMenu === "profile" ? null : "profile")}
          >
            <User size={20} />
          </button>
          {openMenu === "profile" && (
            <div className="ha-nav-dropdown">
              <div style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 12, borderBottom: "1px solid rgba(139, 90, 43, 0.12)" }}>
                <Shield size={20} color="#8E5945" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#2C1B12" }}>Head Administrator</div>
                  <div style={{ fontSize: 12, color: "#8C7B72" }}>Platform Executive</div>
                </div>
              </div>
              <button
                onClick={() => { setOpenMenu(null); navigate("/headadmin/profile"); }}
                style={{
                  marginTop: 10,
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 12px",
                  background: "rgba(139, 90, 43, 0.08)",
                  color: "#8E5945",
                  border: "none",
                  borderRadius: 10,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <User size={16} /> My Profile
              </button>
              <button
                onClick={handleLogout}
                style={{
                  marginTop: 8,
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 12px",
                  background: "rgba(220, 38, 38, 0.08)",
                  color: "#DC2626",
                  border: "none",
                  borderRadius: 10,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <LogOut size={16} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
