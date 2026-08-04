import { NavLink, Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import logo from "../../assets/Fotter_logo.png";
import searchIcon from "../../assets/search.svg";
import bellIcon from "../../assets/nav_noti.svg";
import bellIconNone from "../../assets/nav_noti_none.svg";
import profileIcon from "../../assets/profile-symbol.svg";
import hamburgerIcon from "../../assets/Handburger.svg";
import "./Navbar.css";

const Navbar = () => {
  const location = useLocation();
  const { user, userData } = useAuth();
  const { unreadCount } = useNotifications();
  const [scrolled, setScrolled] = useState(false);

  const currentUser = userData || user;
  const userRole = (currentUser?.role || 'student').toLowerCase();
  const isAdmin = ['admin', 'host', 'master', 'superadmin'].includes(userRole);
  const profileAvatar = currentUser?.avatar_url || currentUser?.photoURL || currentUser?.picture || "";

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 10);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <motion.nav
      className={`navbar ${scrolled ? "scrolled" : ""}`}
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{
        duration: 0.35,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <div className="navbar-container">

        <button className="menu-toggle" aria-label="Open menu">
          <img src={hamburgerIcon} alt="" />
        </button>

        <Link to="/" className="navbar-logo-link">
          <div className="navbar-logo">
            <img src={logo} alt="Hubverse logo" className="logo-image" />
            <span className="logo-text">HUBVERSE</span>
          </div>
        </Link>

        {/* Navigation Links */}
        <ul className="nav-links">
            <li>
              <NavLink to="/" end className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Home</NavLink>
            </li>
            {isAdmin ? (
              <>
                {userRole === 'superadmin' ? (
                  <>
                    <li>
                      <NavLink to="/superadmin" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Super Admin</NavLink>
                    </li>
                    <li>
                      <NavLink to="/superadmin/host/manage" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Host</NavLink>
                    </li>
                    <li>
                      <NavLink to="/hub" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Hub</NavLink>
                    </li>
                  </>
                ) : userRole === 'master' ? (
                  <>
                    <li>
                      <NavLink to="/master/console" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Master</NavLink>
                    </li>
                    <li>
                      <NavLink to="/master/refunds" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Refunds</NavLink>
                    </li>
                    <li>
                      <NavLink to="/master/api" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>API</NavLink>
                    </li>
                    <li>
                      <NavLink to="/transactions" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Audit</NavLink>
                    </li>
                    <li>
                      <NavLink to="/hub" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Hub</NavLink>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <NavLink to="/host/manage" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Host</NavLink>
                    </li>
                    {userRole === 'admin' && (
                      <li>
                        <NavLink to="/transactions" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Transactions</NavLink>
                      </li>
                    )}
                    <li>
                      <NavLink to="/hub" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Hub</NavLink>
                    </li>
                  </>
                )}
              </>
            ) : (
              <>
                <li>
                  <NavLink to="/browse" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Browse</NavLink>
                </li>
                <li>
                  <NavLink to="/my-events" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>My Events</NavLink>
                </li>
                <li>
                  <NavLink to="/networking" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Networking</NavLink>
                </li>
              </>
            )}
          </ul>

        <div className="nav-actions">
          <div>
            <Link to="/browse" className="icon-button">
              <img src={searchIcon} alt="" width="30" height="30" />
            </Link>
          </div>

          <div>
            <Link to="/notifications" className="icon-button bell-icon">
              <img
                src={unreadCount > 0 ? bellIcon : bellIconNone}
                alt=""
                width="30"
                height="30"
              />
            </Link>
          </div>

          <div>
            <Link
              to="/profile"
              state={{ from: location.pathname === "/profile" ? location.state?.from || "/" : location.pathname }}
              className="icon-button"
            >
              {profileAvatar ? (
                <motion.img
                  layoutId="profile-avatar"
                  src={profileAvatar}
                  alt="Profile"
                  width="30"
                  height="30"
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                  style={{ borderRadius: "50%", objectFit: "cover" }}
                />
              ) : (
                <img src={profileIcon} alt="" width="22" height="22" />
              )}
            </Link>
          </div>
        </div>

      </div>
    </motion.nav>
  );
};

export default Navbar;