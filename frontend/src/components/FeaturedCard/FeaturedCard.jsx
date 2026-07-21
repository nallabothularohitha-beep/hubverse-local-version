import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  getEventCategory,
  getEventImageUrl,
  getEventMotionId,
  getEventNavigationState,
  getEventTitle,
  getEventVenue,
} from "../../utils/eventMotion";

const FeaturedCard = ({ event }) => {
  const navigate = useNavigate();
  const baseUrl = import.meta.env.VITE_API_URL || "";
  
  if (!event) return null;

  const motionSource = event.type === "fest" || event.slug ? "" : "featured-card";
  const imageUrl = getEventImageUrl(event, baseUrl);
  const title = getEventTitle(event);
  const category = getEventCategory(event);
  const venue = getEventVenue(event);
  const mediaLayoutId = getEventMotionId(event.id, motionSource, "media");
  const badgeLayoutId = getEventMotionId(event.id, motionSource, "badge");
  const titleLayoutId = getEventMotionId(event.id, motionSource, "title");

  const startTime = event.start_date || event.start_time;
  const dateStr = startTime 
    ? new Date(startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : "Live";
  const handleNavigate = () => {
    if (event.slug || event.type === "fest") {
      window.location.href = `/fests/${event.slug || event.id}`;
      return;
    }

    navigate(`/event/register?event=${event.id}`, {
      state: getEventNavigationState(event, baseUrl, motionSource),
    });
  };

  return (
    <motion.div
      className="featured-card"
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
      <div className="featured-inner">
        {/* IMAGE */}
        <motion.div className="featured-media" layoutId={mediaLayoutId}>
          <img src={imageUrl} alt={title} />
        </motion.div>

        {/* TAG */}
        <motion.span className="featured-tag" layoutId={badgeLayoutId}>
          {category}
        </motion.span>

        {/* CONTENT */}
        <div className="featured-content">
          <motion.div layoutId={titleLayoutId}>
            <h3 className="featured-title">
              {title}
            </h3>
          </motion.div>

          <div className="featured-meta">
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{marginRight: '4px'}}>
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              {dateStr}
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{marginRight: '4px', marginLeft: '8px'}}>
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              {venue || "Campus Main"}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default FeaturedCard;
