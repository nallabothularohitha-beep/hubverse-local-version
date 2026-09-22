import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import "./BrowseEventCard.css";
import {
  getEventCategory,
  getEventImageUrl,
  getEventNavigationState,
  getEventTitle,
  getEventVenue,
} from "../../utils/eventMotion";

export const formatEventDate = (event) => {
  const startRaw = event.start_date || event.startDate || event.start_time || event.date;
  const endRaw = event.end_date || event.endDate;
  
  if (!startRaw) return "Upcoming";
  
  const startDate = new Date(startRaw?.seconds ? startRaw.seconds * 1000 : startRaw);
  if (isNaN(startDate.getTime())) return typeof startRaw === "string" ? startRaw : "Upcoming";
  
  const startFormatted = startDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  
  if (endRaw) {
    const endDate = new Date(endRaw?.seconds ? endRaw.seconds * 1000 : endRaw);
    if (!isNaN(endDate.getTime())) {
      const startShort = startDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const endShort = endDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      return `${startShort} - ${endShort}`;
    }
  }
  
  return startFormatted;
};

const BrowseEventCard = ({ event, isRegistered, regStatus = {} }) => {
  const navigate = useNavigate();
  const [logoFailed, setLogoFailed] = useState(false);
  const baseUrl = import.meta.env.VITE_API_URL || "";
  const motionSource = "browse-card";

  const imageUrl = getEventImageUrl(event, baseUrl);
  const title = getEventTitle(event);
  const category = getEventCategory(event);
  const venue = getEventVenue(event);
  const dateStr = formatEventDate(event);
  
  // Extract host/club logo uploaded during event creation
  const rawLogo = (
    event.logoUrl ||
    event.logo ||
    event.clubLogo ||
    event.hostLogo ||
    event.organizerLogo ||
    ""
  ).trim();

  const hasLogo = rawLogo && rawLogo !== "undefined" && rawLogo !== "null";

  const handleNavigate = () => {
    navigate(`/event/register?event=${event.id}&title=${encodeURIComponent(title)}`, {
      state: getEventNavigationState(event, baseUrl, motionSource),
    });
  };

  const isClosed = regStatus.closed || event.registrationClosed;
  const isEnded = regStatus.reason === "ended" || event.status === "ended" || isClosed;
  const isClosingSoon = !isClosed && regStatus.closingSoon;

  return (
    <motion.article
      className="browse-event-card"
      onClick={handleNavigate}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ y: -6, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
    >
      {/* ── IMAGE BANNER ── */}
      <div className="card-image-container">
        {/* Top-Left Category Badge */}
        <span className="card-category-badge">{category.toUpperCase()}</span>

        {/* Top-Right Status Badge */}
        {isRegistered ? (
          <span className="card-status-pill is-registered">Registered</span>
        ) : isEnded ? (
          <span className="card-status-pill is-ended">Ended</span>
        ) : isClosed ? (
          <span className="card-status-pill is-closed">Closed</span>
        ) : isClosingSoon ? (
          <span className="card-status-pill is-soon">Closing Soon</span>
        ) : null}

        {/* Event Image */}
        <img src={imageUrl} alt={title} loading="lazy" />

        {/* Floating Host / Club Logo - only shown when a logo was uploaded */}
        {hasLogo && !logoFailed && (
          <div className="card-host-avatar" title={event.clubName || event.hostName || "Host"}>
            <img
              src={rawLogo}
              alt={event.clubName || event.hostName || "Club Logo"}
              onError={() => setLogoFailed(true)}
            />
          </div>
        )}
      </div>

      {/* ── CARD BODY ── */}
      <div className="card-details">
        {/* Date Row */}
        <div className="card-date-row">
          <svg className="card-meta-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span>{dateStr}</span>
        </div>

        {/* Event Title */}
        <h3 className="card-event-title" title={title}>
          {title}
        </h3>

        {/* Location Row */}
        <div className="card-location-row">
          <svg className="card-meta-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>{venue}</span>
        </div>

        {/* Bottom Action Row */}
        <div className="card-action-row">
          <div className={`card-status-tag ${isEnded ? "ended" : isRegistered ? "registered" : "open"}`}>
            {isEnded ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                  <line x1="4" y1="22" x2="4" y2="15" />
                </svg>
                <span>Ended</span>
              </>
            ) : isRegistered ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Registered</span>
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
                <span>Open</span>
              </>
            )}
          </div>

          <button
            type="button"
            className="card-view-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleNavigate();
            }}
          >
            View
          </button>
        </div>
      </div>
    </motion.article>
  );
};

export default BrowseEventCard;