import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { doc, updateDoc, collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../config/firebase";
import { getEventImageUrl, getEventVenue } from "../../utils/eventMotion";
import { getRoleEventSubRoute } from "../../utils/navigation";
import "./HostEventManagementCard.css";

// Helper for date badge: e.g. { month: "APR", day: "28" }
const getDateBadgeInfo = (event) => {
  const rawDate = event.date || event.startDate || event.start_date || event.start_time;
  if (!rawDate) return { month: "EVENT", day: "•" };

  const parsed = new Date(rawDate?.seconds ? rawDate.seconds * 1000 : rawDate);
  if (isNaN(parsed.getTime())) return { month: "EVENT", day: "•" };

  const month = parsed.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
  const day = parsed.toLocaleDateString("en-US", { day: "numeric" });
  return { month, day };
};

const HostEventManagementCard = ({
  event,
  onShare,
  onAnnounce,
  onDelete,
  onExportStats,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname + location.search;
  const contextRole = location.pathname.startsWith('/superadmin')
    ? 'superadmin'
    : location.pathname.startsWith('/headadmin')
    ? 'headadmin'
    : location.pathname.startsWith('/admin')
    ? 'admin'
    : (() => {
        try {
          const u = JSON.parse(localStorage.getItem('user') || '{}');
          return (u?.role || localStorage.getItem('userRole') || '').toLowerCase();
        } catch (_) {
          return (localStorage.getItem('userRole') || '').toLowerCase();
        }
      })();
  const baseUrl = import.meta.env.VITE_API_URL || "";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Local state for immediate optimistic switch toggling
  const [qrScanning, setQrScanning] = useState(
    event.qrScanningEnabled !== undefined
      ? !!event.qrScanningEnabled
      : !!event.qrScanning
  );
  const [regOpen, setRegOpen] = useState(
    event.registrationEnabled !== undefined
      ? !!event.registrationEnabled
      : !event.registrationClosed
  );
  const [feedbackEnabled, setFeedbackEnabled] = useState(
    event.feedbackEnabled !== undefined
      ? !!event.feedbackEnabled
      : !!event.feedbackOpen
  );

  const [isPublic, setIsPublic] = useState(
    event.visibility ? event.visibility === 'public' : (event.is_active !== false)
  );

  useEffect(() => {
    setQrScanning(
      event.qrScanningEnabled !== undefined
        ? !!event.qrScanningEnabled
        : !!event.qrScanning
    );
    setRegOpen(
      event.registrationEnabled !== undefined
        ? !!event.registrationEnabled
        : !event.registrationClosed
    );
    setFeedbackEnabled(
      event.feedbackEnabled !== undefined
        ? !!event.feedbackEnabled
        : !!event.feedbackOpen
    );
    setIsPublic(
      event.visibility ? event.visibility === 'public' : (event.is_active !== false)
    );
  }, [event]);

  // Click outside to close 3-dots menu
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const toggleSetting = async (field, newVal) => {
    try {
      const docRef = doc(db, event.type === "fest" ? "fests" : "events", event.id);
      if (field === "qrScanning") {
        setQrScanning(newVal);
        await updateDoc(docRef, { qrScanningEnabled: newVal, qrScanning: newVal });
      } else if (field === "regOpen") {
        setRegOpen(newVal);
        await updateDoc(docRef, {
          registrationClosed: !newVal,
          registrationEnabled: newVal,
        });
      } else if (field === "feedback") {
        setFeedbackEnabled(newVal);
        await updateDoc(docRef, {
          feedbackEnabled: newVal,
          feedbackOpen: newVal,
        });
      } else if (field === "visibility") {
        setIsPublic(newVal);
        await updateDoc(docRef, {
          is_active: newVal,
          visibility: newVal ? "public" : "draft",
        });
        localStorage.removeItem("home_data_cache_v8");
        localStorage.removeItem("home_data_cache_time_v8");
        try {
          const CacheStore = (await import("../../utils/CacheStore")).default;
          await CacheStore.remove("browse_events_v12");
        } catch (_) {}
      }
    } catch (err) {
      console.error(`Failed to update ${field}:`, err);
    }
  };

  const handleCopyLink = () => {
    setMenuOpen(false);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hubverse.in';
    const url = `${origin}/event/register?event=${event.id}`;
    navigator.clipboard.writeText(url);
    alert("🔗 Event registration link copied to clipboard!");
  };

  const [realtimeStats, setRealtimeStats] = useState({
    count: event.registrationsCount || event.registeredCount || 0,
    revenue: event.revenue !== undefined ? event.revenue : null
  });

  useEffect(() => {
    if (!event.id) return;
    const q = query(
      collection(db, "registrations"),
      where("eventId", "==", event.id)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      let count = 0;
      let totalRev = 0;
      snapshot.docs.forEach(d => {
        const data = d.data();
        if (data.status !== 'payment_pending' && data.status !== 'rejected' && data.status !== 'cancelled') {
          count++;
          if (data.paid || data.status === 'approved' || data.paymentStatus === 'Success' || data.paymentStatus === 'cash') {
            const rawBase = Number(data.basePrice || 0);
            const rawFinal = Number(data.finalPrice || data.amount || 0);
            let ticketPrice = 0;
            if (rawBase > 0 && rawBase <= rawFinal) ticketPrice = Math.round(rawBase);
            else if (rawFinal > 0) ticketPrice = Math.round(rawFinal / 1.027);
            else ticketPrice = Math.round(rawBase || rawFinal || 0);
            totalRev += ticketPrice;
          }
        }
      });
      setRealtimeStats({
        count,
        revenue: totalRev
      });
    }, (err) => {
      console.warn("Realtime card stats fetch error:", err);
    });
    return () => unsub();
  }, [event.id]);

  const imageUrl = getEventImageUrl(event, baseUrl);
  const venue = getEventVenue(event);
  const dateBadge = getDateBadgeInfo(event);

  const regCount = realtimeStats.count !== undefined ? realtimeStats.count : (event.registrationsCount || event.registeredCount || 0);
  const capacity = event.capacity || event.maxParticipants || "∞";
  
  const priceDisplay =
    event.isPaidEvent && event.eventFee
      ? `₹${event.eventFee}`
      : event.price
      ? `₹${event.price}`
      : "Free";

  const revenueDisplay =
    realtimeStats.revenue !== null && realtimeStats.revenue !== undefined
      ? `₹${realtimeStats.revenue.toLocaleString('en-IN')}`
      : event.revenue !== undefined
      ? `₹${Number(event.revenue).toLocaleString('en-IN')}`
      : event.isPaidEvent && event.eventFee
      ? `₹${(regCount * Number(event.eventFee)).toLocaleString('en-IN')}`
      : "₹0";

  return (
    <motion.div
      className="host-event-card"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.25 }}
    >
      {/* ── BANNER HEADER ── */}
      <div className="host-card-banner">
        <div className="host-banner-media">
          <img className="host-banner-img" src={imageUrl} alt={event.title || "Event"} />
          <div className="host-banner-overlay" />
        </div>

        {/* Top-Left Date Badge */}
        <div className="host-date-badge">
          <span className="host-date-month">{dateBadge.month}</span>
          <span className="host-date-day">{dateBadge.day}</span>
        </div>

        {/* Top Visibility Pill */}
        <div className={`host-visibility-pill ${isPublic ? 'is-public' : 'is-draft'}`}>
          {isPublic ? '● Public' : '○ Draft'}
        </div>

        {/* Top-Right Three Dots Menu */}
        <div className="host-menu-anchor" ref={menuRef}>
          <button
            type="button"
            className="host-dots-btn"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            aria-label="Event Options"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>

          {/* Floating Dropdown Menu */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                className="host-menu-dropdown"
                initial={{ opacity: 0, scale: 0.92, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -8 }}
                transition={{ duration: 0.15 }}
              >
                {/* 1. Edit Event */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(getRoleEventSubRoute(contextRole, 'edit', event.id), { state: { from: currentPath } });
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                  </svg>
                  <span>Edit Event</span>
                </button>

                {/* 2. Copy Link */}
                <button type="button" className="host-menu-item" onClick={handleCopyLink}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  <span>Copy Link</span>
                </button>

                {/* 3. Download Reg. QR */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onShare) onShare(event, "qr");
                    else navigate(`/event/register?event=${event.id}`);
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="2.5" height="2.5" />
                    <rect x="18.5" y="14" width="2.5" height="2.5" />
                    <rect x="14" y="18.5" width="2.5" height="2.5" />
                    <rect x="18.5" y="18.5" width="2.5" height="2.5" />
                  </svg>
                  <span>Download Reg. QR</span>
                </button>

                {/* 4. Download Feedback QR */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onShare) onShare(event, "feedback");
                    else navigate(`/feedback/${event.id}`);
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    <path d="M13.5 6.5l3 3L10 16l-3 .5.5-3 6.5-7z" />
                  </svg>
                  <span>Download Feedback QR</span>
                </button>

                {/* 5. Certificate */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    alert("Certificate system module ready.");
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="12" rx="2" />
                    <line x1="3" y1="9.5" x2="21" y2="9.5" />
                    <path d="M9 16v5l3-2 3 2v-5" />
                  </svg>
                  <span>Certificate</span>
                </button>

                {/* 6. Quiz System */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    alert("Quiz System module ready.");
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="3" width="16" height="18" rx="2" />
                    <path d="M9.5 8.5a2.5 2.5 0 0 1 4.9.8c0 1.6-2.4 2-2.4 3.7" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>Quiz System</span>
                </button>

                {/* 7. Create Sub-event */}
                <button
                  type="button"
                  className="host-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onShare) onShare(event, "sub");
                    else navigate(getRoleEventSubRoute(contextRole, 'create', '', `parentEventId=${event.id}`), { state: { from: currentPath } });
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9.5" />
                    <line x1="12" y1="7.5" x2="12" y2="16.5" />
                    <line x1="7.5" y1="12" x2="16.5" y2="12" />
                  </svg>
                  <span>Create Sub-event</span>
                </button>

                <div className="host-menu-divider" />

                {/* 8. Delete Event */}
                <button
                  type="button"
                  className="host-menu-item is-danger"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onDelete) onDelete(event.id, event.title);
                  }}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                  <span>Delete Event</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Banner Bottom Information */}
        <div className="host-banner-info">
          <h3 className="host-banner-title" title={event.title}>
            {event.title}
          </h3>
          <div className="host-banner-meta">
            <span className="host-banner-venue">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {venue}
            </span>
            <span className="host-banner-price">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <circle cx="12" cy="12" r="2" />
              </svg>
              {priceDisplay}
            </span>
          </div>
        </div>
      </div>

      {/* ── CARD BODY ── */}
      <div className="host-card-body">
        {/* Stats Row */}
        <div className="host-stats-row">
          <div className="host-stat-box">
            <span className="host-stat-label">REGISTRATIONS</span>
            <span className="host-stat-value">
              {regCount} <span className="host-stat-muted">/ {capacity}</span>
            </span>
          </div>

          <div className="host-stat-box is-revenue">
            <span className="host-stat-label">REVENUE</span>
            <span className="host-stat-value is-green">{revenueDisplay}</span>
          </div>
        </div>

        {/* Toggle Switches */}
        <div className="host-toggles-list">
          {/* Toggle 1: Scan QR */}
          <div className="host-toggle-row">
            <div className="host-toggle-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="15" y="15" width="2" height="2" />
              </svg>
              <span>Scan QR</span>
            </div>
            <label className="host-switch" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                checked={qrScanning}
                onChange={(e) => toggleSetting("qrScanning", e.target.checked)}
              />
              <span className="host-slider" />
            </label>
          </div>

          {/* Toggle 2: Reg. Open */}
          <div className="host-toggle-row">
            <div className="host-toggle-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <polyline points="17 11 19 13 23 9" />
              </svg>
              <span>Reg. Open</span>
            </div>
            <label className="host-switch" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                checked={regOpen}
                onChange={(e) => toggleSetting("regOpen", e.target.checked)}
              />
              <span className="host-slider" />
            </label>
          </div>

          {/* Toggle 3: Enable Feedback */}
          <div className="host-toggle-row">
            <div className="host-toggle-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Enable Feedback</span>
            </div>
            <label className="host-switch" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                checked={feedbackEnabled}
                onChange={(e) => toggleSetting("feedback", e.target.checked)}
              />
              <span className="host-slider" />
            </label>
          </div>

          {/* Toggle 4: Public Visibility */}
          <div className="host-toggle-row">
            <div className="host-toggle-label">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>{isPublic ? "Public (Live)" : "Draft (Hidden)"}</span>
            </div>
            <label className="host-switch" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => toggleSetting("visibility", e.target.checked)}
              />
              <span className="host-slider" />
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="host-actions-row">
          <button
            type="button"
            className="host-btn-primary"
            onClick={() => navigate(getRoleEventSubRoute(contextRole, 'attendees', event.id), { state: { from: currentPath } })}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
            <span>Attendees</span>
          </button>

          <button
            type="button"
            className="host-btn-secondary"
            onClick={() => {
              if (onAnnounce) onAnnounce(event);
              else navigate(`/host/manage`, { state: { from: currentPath } });
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 9H4a1 1 0 0 0-1 1z" />
              <path d="M14 9.5a3 3 0 0 1 0 5" />
            </svg>
            <span>Announce</span>
          </button>
        </div>

        {/* Bottom Quick Links */}
        <div className="host-quick-links">
          <button type="button" onClick={() => navigate(getRoleEventSubRoute(contextRole, 'resources', event.id), { state: { from: currentPath } })}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z" />
            </svg>
            <span>Resources</span>
          </button>

          <button type="button" onClick={() => navigate(getRoleEventSubRoute(contextRole, 'budget', event.id), { state: { from: currentPath } })}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" />
              <path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z" />
            </svg>
            <span>Budget</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(getRoleEventSubRoute(contextRole, 'volunteers', event.id), { state: { from: currentPath } })}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <polyline points="17 11 19 13 23 9" />
            </svg>
            <span>Volunteers</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(getRoleEventSubRoute(contextRole, 'feedback', event.id, 'view=analytics'), { state: { from: currentPath } })}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-6 4 3 5-8" />
            </svg>
            <span>Insights</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onExportStats) onExportStats(event.id, event.title);
              else navigate(getRoleEventSubRoute(contextRole, 'attendance', event.id), { state: { from: currentPath } });
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <span>Stats</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default HostEventManagementCard;
