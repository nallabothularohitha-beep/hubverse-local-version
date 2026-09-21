import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import hubLogo from "../../assets/Logo.png";
import {
  getEventCategory,
  getEventImageUrl,
  getEventNavigationState,
  getEventTitle,
} from "../../utils/eventMotion";
import { formatEventDate } from "../BrowseEventCard/BrowseEventCard";

const FeaturedCard = ({ event }) => {
  const navigate = useNavigate();
  const baseUrl = import.meta.env.VITE_API_URL || "";
  
  if (!event) return null;

  const motionSource = event.type === "fest" || event.slug ? "" : "featured-card";
  const imageUrl = getEventImageUrl(event, baseUrl);
  const title = getEventTitle(event);
  const rawTag = event.badge || event.tag || (event.type === "fest" ? "FEST" : getEventCategory(event)) || "SPECIAL EVENT";
  const category = rawTag === "Main Event" ? "SPECIAL EVENT" : rawTag;
  const dateStr = formatEventDate(event);
  const hostLogo = event.clubLogo || event.hostLogo || event.organizerLogo || event.logo || hubLogo;

  const handleNavigate = () => {
    if (event.slug || event.type === "fest") {
      navigate(`/fests/${event.slug || event.id}`);
      return;
    }

    navigate(`/event/register?event=${event.id}`, {
      state: getEventNavigationState(event, baseUrl, motionSource),
    });
  };

  return (
    <motion.div
      className="featured-fest-card"
      role="button"
      tabIndex={0}
      onClick={handleNavigate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleNavigate();
        }
      }}
      whileTap={{ scale: 0.99 }}
    >
      <div className="featured-fest-inner">
        {/* Banner image */}
        <img className="featured-fest-img" src={imageUrl} alt={title} loading="lazy" />
        
        {/* Dark / Warm gradient overlay */}
        <div className="featured-fest-overlay" />

        {/* Top-Left Category Tag */}
        <span className="featured-fest-badge">
          {category.toUpperCase()}
        </span>

        {/* Bottom Content Box */}
        <div className="featured-fest-content">
          <h3 className="featured-fest-title" title={title}>
            {title}
          </h3>

          <div className="featured-fest-meta">
            <span className="featured-meta-item">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              {dateStr}
            </span>

            {event.registrationsCount || event.registeredCount ? (
              <span className="featured-meta-item">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                {event.registrationsCount || event.registeredCount}+ Registered
              </span>
            ) : (
              <span className="featured-meta-item">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                Featured
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default FeaturedCard;
