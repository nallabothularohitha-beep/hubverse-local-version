import { useNavigate } from "react-router-dom";
import SEO from "../../components/Security/SEO";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useDebounce } from "../../hooks/usePerformance";
import "./Browse.css";
import FeaturedCard from "../../components/FeaturedCard/FeaturedCard";
import BrowseEventCard from "../../components/BrowseEventCard/BrowseEventCard";
import CardErrorBoundary from "../../components/Security/CardErrorBoundary";
import { EventCardSkeleton } from "../../components/Skeletons/HighFidelitySkeletons";
import api from "../../services/api";
import CacheStore from "../../utils/CacheStore";
import { motion, AnimatePresence } from "framer-motion";
import { isEventVisibleToUser, getUserProfileForFiltering } from "../../utils/audienceValidation";

const categories = [
  "All Events",
  "General",
  "Hackathon",
  "Seminar",
  "Workshop",
  "Coding Contest",
  "Tech Talk",
  "Conference"
];

// ── Registration status resolver ──
const getRegistrationStatus = (event) => {
  if (event.registrationClosed || event.registration_closed) {
    return { closed: true, reason: "closed" };
  }

  const deadlineStr = event.registrationDeadline || event.deadline;
  if (deadlineStr) {
    const deadlineMs = deadlineStr?.seconds
      ? deadlineStr.seconds * 1000
      : new Date(deadlineStr).getTime();
    if (!isNaN(deadlineMs)) {
      if (deadlineMs < Date.now()) return { closed: true, reason: "deadline" };
      const hoursLeft = (deadlineMs - Date.now()) / (1000 * 60 * 60);
      if (hoursLeft <= 24) return { closed: false, closingSoon: true };
      return { closed: false };
    }
  }

  const rawDate = event.endDate || event.date || event.startDate;
  const rawTime = event.endTime || event.startTime || event.time;
  if (rawDate) {
    const cutoff = rawTime ? new Date(`${rawDate}T${rawTime}`) : new Date(rawDate);
    if (!isNaN(cutoff)) {
      if (!rawTime) cutoff.setHours(23, 59, 59, 999);
      if (cutoff.getTime() < Date.now()) return { closed: true, reason: "ended" };
    }
  }

  return { closed: false };
};

const Browse = () => {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState("All Events");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 500);
  const [events, setEvents] = useState([]);
  const [featuredFests, setFeaturedFests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [lastVisible, setLastVisible] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [visibleCount, setVisibleCount] = useState(6);
  const gridRef = useRef(null);
  const featuredCarouselRef = useRef(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/events');
      const allEvents = Array.isArray(data) ? data : [];

      let filtered = allEvents;
      if (activeCategory !== "All Events") {
        filtered = filtered.filter(e => e.category === activeCategory);
      }

      if (debouncedSearch) {
        const lowerQuery = debouncedSearch.toLowerCase();
        filtered = filtered.filter(e =>
          e.title?.toLowerCase().includes(lowerQuery) ||
          e.description?.toLowerCase().includes(lowerQuery) ||
          e.category?.toLowerCase().includes(lowerQuery)
        );
      }

      setEvents(filtered);
      setTotalCount(filtered.length);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeCategory, debouncedSearch]);

  const [userRegistrations, setUserRegistrations] = useState([]);
  
  useEffect(() => {
    const fetchRegistrations = async () => {
      try {
        const regs = await api.get('/registrations/my');
        if (Array.isArray(regs)) {
          setUserRegistrations(regs.map(r => r.event_id || r.eventId));
        }
      } catch (e) {
        setUserRegistrations([]);
      }
    };
    fetchRegistrations();
  }, []);

  useEffect(() => {
    let featured = events.filter(
      event =>
        event.tag === "Main Event" ||
        event.featured === true ||
        event.is_featured === true ||
        event.isFeatured === true
    );

    if (featured.length === 0) {
      featured = events.slice(0, 4);
    } else {
      featured = featured.slice(0, 4);
    }

    setFeaturedFests(featured);
  }, [events]);

  useEffect(() => {
    const el = featuredCarouselRef.current;
    if (!el) return;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    const handleMouseDown = (e) => {
      isDown = true;
      startX = e.pageX - el.offsetLeft;
      scrollLeft = el.scrollLeft;
    };

    const handleMouseLeave = () => {
      isDown = false;
    };

    const handleMouseUp = () => {
      isDown = false;
    };

    const handleMouseMove = (e) => {
      if (!isDown) return;

      e.preventDefault();

      const x = e.pageX - el.offsetLeft;
      const walk = (x - startX) * 1.5;

      el.scrollLeft = scrollLeft - walk;
    };

    el.addEventListener("mousedown", handleMouseDown);
    el.addEventListener("mouseleave", handleMouseLeave);
    el.addEventListener("mouseup", handleMouseUp);
    el.addEventListener("mousemove", handleMouseMove);

    return () => {
      el.removeEventListener("mousedown", handleMouseDown);
      el.removeEventListener("mouseleave", handleMouseLeave);
      el.removeEventListener("mouseup", handleMouseUp);
      el.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  useEffect(() => {
    setLastVisible(null);
    setHasMore(true);
    setVisibleCount(6);
    fetchEvents();
  }, [activeCategory, debouncedSearch]);

  const handleSearchChange = (e) => setSearchQuery(e.target.value);

  return (
    <>
      <SEO 
        title="Discover Hubverse"
        description="Explore the hottest campus fests, workshops, and competitions."
      />
      <div className="browse-page">
        <div className="scroll-progress"></div>
        <div className="browse-container">
          <header className="browse-header">
            <motion.h1
              className="browse-title"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
            >
              DISCOVER
            </motion.h1>

            <div className="header-row">
              <p className="browse-subtitle">
                Find your next challenge, inspiration, or experience on the campus ecosystem.
              </p>

              <div className="search-box">
                <div className="search-inner">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M21 21L15 15M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10Z"
                      stroke="#8E5945"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  <input
                    type="text"
                    placeholder="Search for experiences..."
                    value={searchQuery}
                    onChange={handleSearchChange}
                  />
                </div>
              </div>
            </div>
          </header>

          <nav className="category-nav">
            {categories.map((cat, i) => (
              <motion.button
                key={cat}
                className={`category-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                {cat}
              </motion.button>
            ))}
          </nav>

          <section className="browse-content">
            <div className="section-info">
              <h2>Featured Experiences</h2>
              <motion.span className="event-count" key={totalCount} initial={{opacity:0}} animate={{opacity:1}}>
                {totalCount} Events Found
              </motion.span>
            </div>

            {featuredFests.length > 0 && (
              <>
                <div className="featured-carousel" ref={featuredCarouselRef}>
                  {featuredFests.map((event, index) => (
                    <div key={event.id || index} className="featured-slide">
                      <FeaturedCard event={event} />
                    </div>
                  ))}
                </div>

                <div className="featured-divider"></div>
              </>
            )}

            <div className="events-grid" ref={gridRef}>
              <AnimatePresence mode="popLayout">
                {loading ? (
                  Array(6).fill(0).map((_, i) => <EventCardSkeleton key={i} />)
                ) : (
                  events.slice(0, visibleCount).map((event, index) => {
                    const regStatus = getRegistrationStatus(event);
                    const isRegistered = userRegistrations.includes(event.id);
                    const canGiveFeedback = isRegistered && !!event.feedbackOpen;

                    return (
                      <motion.div
                        key={event.id || index}
                        layout
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: (index % 3) * 0.1 }}
                      >
                        <CardErrorBoundary label={`event-${event.id}`}>
                          <div className={`browse-card-status-wrap ${regStatus.closed ? 'is-closed' : ''}`}>
                            {regStatus.closed && (
                              <span className="browse-status-pill browse-status-pill--closed">
                                Registration Closed
                              </span>
                            )}
                            {!regStatus.closed && regStatus.closingSoon && (
                              <span className="browse-status-pill browse-status-pill--soon">
                                Closing Soon
                              </span>
                            )}
                            {canGiveFeedback && (
                              <button
                                type="button"
                                className="browse-status-pill browse-status-pill--feedback"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const dayKey = new Date().toLocaleDateString('en-CA');
                                  navigate(`/event/feedback/${event.id}/${dayKey}`);
                                }}
                              >
                                Give Feedback
                              </button>
                            )}
                            <BrowseEventCard
                              event={{ ...event, registrationClosed: regStatus.closed }}
                              isRegistered={isRegistered}
                            />
                          </div>
                        </CardErrorBoundary>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>

            {!loading && events.length === 0 && (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
                <h3>No events found</h3>
                <p>Try another category or search term.</p>
              </div>
            )}

            {visibleCount < totalCount && (
              <div className="load-more-container">
                <div className="load-more-copy">
                  {totalCount - visibleCount} more experiences waiting
                </div>
                <button
                  className="load-more-btn"
                  onClick={() => setVisibleCount(v => v + 6)}
                >
                  Discover More Experiences
                </button>
              </div>
            )}

            {visibleCount >= totalCount && totalCount > 0 && (
              <div className="end-of-list" style={{ textAlign: 'center', padding: '40px', fontSize: '14px', fontWeight: '800', color: 'rgba(0,0,0,0.4)' }}>
                All {totalCount} Events Loaded
              </div>
            )}
          </section>

          <motion.div 
            className="registered-events-banner"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="banner-content">
              <h3>Track Your Journey</h3>
              <p>View your upcoming registrations and manage your tickets in one place.</p>
            </div>
            <button className="my-events-btn" onClick={() => navigate('/my-events')}>
              Open My Dashboard
            </button>
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default Browse;