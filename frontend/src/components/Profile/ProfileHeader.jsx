import { useRef } from "react";
import { auth } from "../../config/firebase";
import { signOut } from "firebase/auth";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { isRoleSafePath } from "../../utils/navigation";
import backIcon from "../../assets/back-profile.svg";
import headerBg from "../../assets/Profile-header.png";
import editIcon from "../../assets/ic_outline-edit.svg";
import logoutIcon from "../../assets/logout.svg";
import shareIcon from "../../assets/solar_share-bold.svg";
import "./ProfileHeader.css";

const ProfileHeader = ({ userData, setUserData }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const { scrollY } = useScroll();
  const headerY = useTransform(scrollY, [0, 300], [0, -60]);
  const headerScale = useTransform(scrollY, [0, 300], [1, 1.05]);

  /* ── Avatar change ── */
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (userData?.avatar?.startsWith("blob:")) {
      URL.revokeObjectURL(userData.avatar);
    }

    const preview = URL.createObjectURL(file);
    setUserData?.((prev) => ({ ...prev, avatar: preview }));
    e.target.value = "";
  };

  /* ── Share ── */
  const handleShare = async () => {
    const shareUrl = "https://hubverse.in" + location.pathname;
    const shareData = {
      title: `${userData?.name}'s Profile`,
      text: `Check out ${userData?.name}'s developer profile`,
      url: shareUrl,
    };

    if (navigator.share) {
      try { await navigator.share(shareData); }
      catch (err) { /* user cancelled */ }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        alert("Profile link copied!");
      } catch {
        alert("Copy this link: " + window.location.href);
      }
    }
  };

  /* ── Avatar error fallback ── */
  const handleAvatarError = (e) => {
    e.target.onerror = null;
    e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      userData?.name || "User"
    )}&background=2C1810&color=FDF9F4&bold=true&size=200`;
  };

  const handleLogout = async () => {
    try {
      // 1. Firebase Purge
      await signOut(auth);
      
      // 2. Local Purge (Total System Wipe)
      localStorage.clear();
      sessionStorage.clear();
      
      // 3. Cache Busting
      window.location.href = "/login";
    } catch (e) {
      console.error("Logout failure:", e);
      // Fallback
      localStorage.clear();
      window.location.href = "/login";
    }
  };

  const role = (userData?.role || localStorage.getItem('userRole') || '').toLowerCase();
  const isAdmin = ['admin', 'superadmin', 'headadmin', 'master', 'host'].includes(role);
  const roleLabel = role === 'headadmin' || role === 'master' ? 'Head Admin' :
                    role === 'superadmin' ? 'Super Admin' :
                    (role === 'admin' || role === 'host') ? 'Admin' : '';

  const handleBack = () => {
    const from = location.state?.from;
    if (from && from !== location.pathname && isRoleSafePath(from, role)) {
      navigate(from);
      return;
    }
    if (role === 'admin' || role === 'host') navigate('/admin');
    else if (role === 'superadmin') navigate('/superadmin');
    else if (role === 'headadmin' || role === 'master') navigate('/headadmin');
    else navigate('/');
  };

  return (
    <motion.div
      className="profile-header"
      style={{ y: headerY, scale: headerScale, backgroundImage: `url(${headerBg})` }}
    >
      {/* Background overlay */}
      <div className="profile-header-overlay" />

      {/* Top-right: Back */}
      <div className="profile-header-actions">
        <motion.button
          type="button"
          className="header-btn"
          onClick={handleBack}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
        >
          <img src={backIcon} alt="" aria-hidden="true" />
          <span>Back</span>
        </motion.button>
      </div>

      {/* Bottom-right: Share */}
      <motion.button
        type="button"
        className="share-button"
        onClick={handleShare}
        aria-label="Share profile"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <img src={shareIcon} alt="Share" />
      </motion.button>

      {/* Bottom-left: Avatar + Name */}
      <div className="profile-header-left">
        {/* Avatar */}
        <div className="avatar-container">
          <motion.img
            key={userData?.avatar || "profile-avatar-fallback"}
            layoutId="profile-avatar"
            className="profile-avatar"
            src={userData?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || "Hubverse Member")}&background=8B5A2B&color=fff`}
            alt={userData?.name || "Profile"}
            onError={handleAvatarError}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />

          <motion.button
            type="button"
            className="avatar-edit-button"
            onClick={handleAvatarClick}
            aria-label="Change profile picture"
            title="Change profile picture"
            whileHover={{ scale: 1.1, rotate: 8 }}
            whileTap={{ scale: 0.9 }}
          >
            <img src={editIcon} alt="edit" />
          </motion.button>

          {/* Hidden file input */}
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={handleAvatarChange}
          />
        </div>

        {/* Name + designation — always next to avatar */}
        <div className="profile-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1>{userData?.name}</h1>
            {isAdmin && roleLabel && (
              <span style={{
                background: 'linear-gradient(135deg, #8B5A2B, #69381D)',
                color: '#fff',
                fontSize: '11px',
                fontWeight: '700',
                letterSpacing: '1px',
                textTransform: 'uppercase',
                padding: '4px 10px',
                borderRadius: '12px',
                boxShadow: '0 2px 8px rgba(105, 56, 29, 0.3)'
              }}>
                {roleLabel}
              </span>
            )}
          </div>
          <p className="designation">
            {isAdmin 
              ? `${roleLabel} • Event Administrator at ${userData?.university || "Hubverse"}` 
              : `${userData?.title || "Member"}${userData?.company ? ` at ${userData.company}` : ""}`
            }
          </p>

          <motion.button
            type="button"
            className="logout-premium"
            onClick={handleLogout}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <span className="logout-premium__icon" aria-hidden="true">
              <img src={logoutIcon} alt="" />
            </span>
            <span className="logout-premium__label">Logout</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
};

export default ProfileHeader;
