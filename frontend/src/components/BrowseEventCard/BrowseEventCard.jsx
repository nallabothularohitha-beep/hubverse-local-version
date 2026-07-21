import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import "./BrowseEventCard.css";
import {
  getEventCategory,
  getEventImageUrl,
  getEventNavigationState,
  getEventTitle,
} from "../../utils/eventMotion";

const BrowseEventCard = ({ event, isRegistered }) => {
  const navigate = useNavigate();
  const baseUrl = import.meta.env.VITE_API_URL || "";
  const motionSource = "browse-card";
  
  const dateStr = event.start_time 
    ? new Date(event.start_time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : "Upcoming";
  
  const imageUrl = getEventImageUrl(event, baseUrl);
  const title = getEventTitle(event);
  const category = getEventCategory(event);
  const mediaLayoutId = `event-media-${event.id}`;

  const handleNavigate = () => {
    navigate(`/event/register?event=${event.id}&title=${encodeURIComponent(title)}`, {
      state: getEventNavigationState(event, baseUrl, motionSource),
    });
  };

  return (
    <motion.article
      className="browse-event-card"
      onClick={handleNavigate}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ y: -8, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
    >
      <div className="card-image-container">
        <span className="card-tag">{category}</span>
        {isRegistered && (
          <div className="registered-badge">
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
              <path d="M10 3L4.5 8.5L2 6" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span> Registered</span>
          </div>
        )}
        <img src={imageUrl} alt={title} />
      </div>

      <div className="card-details">
        <div className="card-top-meta">
          <span className="date">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            {dateStr}
          </span>
        </div>

        <h3>{title}</h3>

        <div className="card-bottom-meta">
          <span className="location">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            {event.venue || event.location || "Campus Hub"}
          </span>
        </div>

        <button 
          className={`register-btn-small ${isRegistered ? 'registered' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            if (isRegistered) navigate('/my-events');
            else handleNavigate();
          }}
        >
          <span>{isRegistered ? 'VIEW TICKET ✓' : 'REGISTER NOW'}</span>
        </button>
      </div>
    </motion.article>
  );
};

export default BrowseEventCard;