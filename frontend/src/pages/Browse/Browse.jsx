import { useNavigate } from "react-router-dom";
import SEO from "../../components/Security/SEO";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useDebounce } from "../../hooks/usePerformance";
import "./Browse.css";
import FeaturedCard from "../../components/FeaturedCard/FeaturedCard";
import BrowseEventCard from "../../components/BrowseEventCard/BrowseEventCard";
import HostEventManagementCard from "../../components/Host/HostEventManagementCard";
import ShareModal from "../../components/Host/ShareModal";
import EliteBroadcaster from "../../components/Host/EliteBroadcaster";
import CardErrorBoundary from "../../components/Security/CardErrorBoundary";
import { EventCardSkeleton } from "../../components/Skeletons/HighFidelitySkeletons";
import { db, auth } from "../../config/firebase";
import { collection, query, where, getDocs, limit, startAfter, doc, deleteDoc } from "firebase/firestore";
import CacheStore from "../../utils/CacheStore";
import { motion, AnimatePresence } from "framer-motion";
import { isEventVisibleToUser, getUserProfileForFiltering } from "../../utils/audienceValidation";
import { useAuth } from "../../context/AuthContext";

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
  if (event.registrationClosed) {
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
  const { user, userData } = useAuth();
  const localUser = JSON.parse(localStorage.getItem("user") || "{}");
  const role = (userData?.role || localUser?.role || "").toLowerCase();
  const isManager = Boolean(role && role !== "student" && role !== "attendee" && role !== "user");

  const [activeCategory, setActiveCategory] = useState("All Events");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 400);
  const [events, setEvents] = useState([]);
  const [featuredFests, setFeaturedFests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [lastVisible, setLastVisible] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [visibleCount, setVisibleCount] = useState(6);
  const [carouselScrollRatio, setCarouselScrollRatio] = useState(0.25);

  const [shareModal, setShareModal] = useState({ isOpen: false, event: null, mode: "qr" });
  const [announceModal, setAnnounceModal] = useState({ isOpen: false, eventId: null, title: "" });
  
  const gridRef = useRef(null);
  const featuredCarouselRef = useRef(null);

  const handleShare = (event, mode = "qr") => {
    setShareModal({ isOpen: true, event, mode });
  };

  const handleAnnounce = (event) => {
    setAnnounceModal({ isOpen: true, eventId: event.id, title: event.title });
  };

  const handleDeleteEvent = async (eventId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;
    try {
      const event = events.find(e => e.id === eventId);
      await deleteDoc(doc(db, event?.type === "fest" ? "fests" : "events", eventId));

      // Cascade delete registrations associated with this event
      getDocs(query(collection(db, "registrations"), where("eventId", "==", eventId)))
        .then(regSnap => {
          regSnap.docs.forEach(rDoc => {
            const rData = rDoc.data();
            deleteDoc(doc(db, "registrations", rDoc.id)).catch(() => {});
            if (rData && rData.uid) {
              deleteDoc(doc(db, "users", rData.uid, "registrations", rDoc.id)).catch(() => {});
            }
          });
        })
        .catch(() => {});

      setEvents(prev => prev.filter(e => e.id !== eventId));
      alert("Event deleted successfully.");
    } catch (err) {
      console.error("Failed to delete event:", err);
      alert("Failed to delete event.");
    }
  };

  const fetchEvents = useCallback(async (isNextPage = false) => {
    if (isNextPage) setLoadingMore(true);
    else {
      setLoading(true);
      setHasMore(true);
    }

    try {
      if (!isNextPage && !searchQuery && activeCategory === "All Events") {
        const cached = await CacheStore.get("browse_events_v12");
        if (cached) {
          const currentUserProfile = await getUserProfileForFiltering();
          const filteredCache = cached.filter(e => isEventVisibleToUser(e, currentUserProfile));
          setEvents(filteredCache);
          setTotalCount(filteredCache.length);
          setLoading(false);
        }
      }

      let constraints = [
        where("is_active", "==", true),
        limit(36)
      ];

      if (isNextPage && lastVisible) {
        constraints.push(startAfter(lastVisible));
      }

      const qEvents = query(collection(db, "events"), ...constraints);
      const qFests = query(collection(db, "fests"), ...constraints);
      
      const [eventsSnap, festsSnap] = await Promise.all([
        getDocs(qEvents),
        getDocs(qFests)
      ]);
      
      const combinedDocs = [...eventsSnap.docs, ...festsSnap.docs];
      
      let processedDocs = combinedDocs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })).filter(e => e.is_active || e.visibility === 'public');

      const allSubEventIds = new Set(processedDocs.flatMap(e => e.subEventIds || []));
      processedDocs = processedDocs.filter(e => !allSubEventIds.has(e.id) && !e.is_sub_event);

      const currentUserProfile = await getUserProfileForFiltering();
      processedDocs = processedDocs.filter(e => isEventVisibleToUser(e, currentUserProfile));

      if (activeCategory !== "All Events") {
        processedDocs = processedDocs.filter(e => (e.category || e.tag || "").toLowerCase() === activeCategory.toLowerCase());
      }
      
      if (debouncedSearch) {
        const lowerQuery = debouncedSearch.toLowerCase();
        processedDocs = processedDocs.filter(e =>
          e.title?.toLowerCase().includes(lowerQuery) ||
          e.name?.toLowerCase().includes(lowerQuery) ||
          e.description?.toLowerCase().includes(lowerQuery) ||
          e.category?.toLowerCase().includes(lowerQuery)
        );
      }

      processedDocs.sort((a, b) => new Date(b.createdAt?.seconds * 1000 || 0) - new Date(a.createdAt?.seconds * 1000 || 0));

      setLastVisible(combinedDocs[combinedDocs.length - 1]);
      setHasMore(combinedDocs.length >= 36);

      setEvents(prev => {
        const final = isNextPage ? [...prev, ...processedDocs] : processedDocs;
        setTotalCount(final.length);
        
        if (!isNextPage && !debouncedSearch && activeCategory === "All Events") {
          CacheStore.set("browse_events_v12", final, 60 * 60 * 1000).catch(() => {});
        }
        return final;
      });

    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeCategory, debouncedSearch, lastVisible]);

  const [userRegistrations, setUserRegistrations] = useState([]);
  
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        const userRegSnap = await getDocs(collection(db, "users", user.uid, "registrations"));
        setUserRegistrations(userRegSnap.docs.map(doc => doc.data().eventId));
      } else setUserRegistrations([]);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let featured = events.filter(
      event =>
        event.tag === "Main Event" ||
        event.featured === true ||
        event.is_featured === true ||
        event.isFeatured === true ||
        event.type === "fest"
    );

    if (featured.length === 0) {
      featured = events.slice(0, 6);
    }

    setFeaturedFests(featured);
  }, [events]);

  // Carousel scroll handler
  useEffect(() => {
    const el = featuredCarouselRef.current;
    if (!el) return;

    const handleScroll = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 0) {
        const ratio = Math.max(0.2, (el.scrollLeft / maxScroll));
        setCarouselScrollRatio(ratio);
      }
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [featuredFests]);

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
        title="Discover Experiences | Hubverse"
        description="Explore the hottest campus fests, workshops, and competitions."
      />
      <div className="browse-page">
        <div className="browse-container">
          {/* ── HEADER ── */}
          <header className="browse-header">
            <motion.h1
              className="browse-title"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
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

          {/* ── CATEGORY NAVIGATION ── */}
          <nav className="category-nav">
            {categories.map((cat, i) => (
              <button
                key={cat}
                type="button"
                className={`category-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </nav>

          {/* ── FEATURED FESTS SECTION ── */}
          {featuredFests.length > 0 && (
            <section className="featured-fests-section">
              <div className="featured-fests-header">
                <h2 className="featured-fests-title">
                  Featured <span className="title-accent">Fests</span>
                </h2>
                <p className="featured-fests-subtitle">
                  Join the biggest celebrations on campus
                </p>
              </div>

              <div className="featured-carousel" ref={featuredCarouselRef}>
                {featuredFests.map((event, index) => (
                  <div key={event.id || index} className="featured-slide">
                    <FeaturedCard event={event} />
                  </div>
                ))}
              </div>

              {/* Scroll Track */}
              <div className="featured-scroll-track">
                <div
                  className="featured-scroll-thumb"
                  style={{ width: `${Math.min(100, Math.max(20, carouselScrollRatio * 100))}%` }}
                />
              </div>
            </section>
          )}

          {/* ── EVENTS SECTION ── */}
          <section className="browse-content">
            <div className="section-info">
              <h2 className="events-heading">All Experiences</h2>
              <span className="event-count">
                {totalCount} Events Found
              </span>
            </div>

            <div className="events-grid" ref={gridRef}>
              <AnimatePresence mode="popLayout">
                {loading ? (
                  Array(6).fill(0).map((_, i) => <EventCardSkeleton key={i} />)
                ) : (
                  events.slice(0, visibleCount).map((event, index) => {
                    const regStatus = getRegistrationStatus(event);
                    const isRegistered = userRegistrations.includes(event.id);

                    return (
                      <CardErrorBoundary key={event.id || index} label={`event-${event.id}`}>
                        {isManager ? (
                          <HostEventManagementCard
                            event={event}
                            onShare={handleShare}
                            onAnnounce={handleAnnounce}
                            onDelete={handleDeleteEvent}
                          />
                        ) : (
                          <BrowseEventCard
                            event={event}
                            isRegistered={isRegistered}
                            regStatus={regStatus}
                          />
                        )}
                      </CardErrorBoundary>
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
                  type="button"
                  className="load-more-btn"
                  onClick={() => setVisibleCount(v => v + 6)}
                >
                  Discover More Experiences
                </button>
              </div>
            )}

            {visibleCount >= totalCount && totalCount > 0 && (
              <div className="end-of-list">
                All {totalCount} Events Loaded
              </div>
            )}
          </section>

          {/* ── FOOTER BANNER ── */}
          <motion.div 
            className="registered-events-banner"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="banner-content">
              <h3>Track Your Journey</h3>
              <p>View your upcoming registrations and manage your tickets in one place.</p>
            </div>
            <button type="button" className="my-events-btn" onClick={() => navigate('/my-events')}>
              Open My Dashboard
            </button>
          </motion.div>
        </div>

        {/* ── MODALS FOR MANAGERS ── */}
        <ShareModal
          isOpen={shareModal.isOpen}
          onClose={() => setShareModal({ ...shareModal, isOpen: false })}
          event={shareModal.event}
          mode={shareModal.mode}
        />

        <EliteBroadcaster
          isOpen={announceModal.isOpen}
          onClose={() => setAnnounceModal({ ...announceModal, isOpen: false })}
          eventId={announceModal.eventId}
          eventTitle={announceModal.title}
        />
      </div>
    </>
  );
};

export default Browse;