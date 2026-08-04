import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import HeroCarousel from "../../components/HeroCarousel/HeroCarousel";
import ElevateSection from "../../components/ElevateSection/ElevateSection";
import BuzzingSection from "../../components/BuzzingSection/BuzzingSection";
import CuratedGrowthSection from "../../components/CuratedGrowthSection/CuratedGrowthSection";
import CampusPulseSection from "../../components/CampusPulseSection/CampusPulseSection";
import StatsSection from "../../components/StatsSection/StatsSection";
import { HeroCarouselSkeleton, EventCardSkeleton } from "../../components/Skeletons/HighFidelitySkeletons";
import Footer from "../../components/Footer/Footer";
import api from "../../services/api";
import "./Home.css";

import { useAuth } from "../../context/AuthContext";
import DigitalIdentityCard from "../../components/Profile/DigitalIdentityCard";
import { AnimatePresence } from "framer-motion";
import SEO from "../../components/Security/SEO";
import { isEventVisibleToUser } from "../../utils/audienceValidation";

function Home() {
  const [homeData, setHomeData] = useState(null);
  const { user, userData } = useAuth();
  const [showIdentity, setShowIdentity] = useState(false);
  
  // Heartbeat tracker for session
  useEffect(() => {
    if (user && user.uid) {
      sessionStorage.setItem(`hubverse_heartbeat_${user.uid}`, Date.now().toString());
    }
  }, [user]);

  useEffect(() => {
    const fetchHomeData = async (force = false) => {
      try {
        // 1. Check Cache (Economy Mode)
        // FIX: was reading "home_data_cache_v9" (never written anywhere) while
        // the write below saved to "home_data_cache_v8" — the cache-hit branch
        // could never fire, so Home refetched from Firestore on every mount.
        const cache = localStorage.getItem("home_data_cache_v8");
        const cacheTime = localStorage.getItem("home_data_cache_time_v8");
        
        // Show cache immediately if valid (or if we're just recovering from a network error)
        if (!force && cache && cacheTime && (Date.now() - parseInt(cacheTime) < 30 * 60 * 1000)) {
          console.log("DEBUG: Using Home Cache (Economy Mode)");
          setHomeData(JSON.parse(cache));
          return;
        }

        console.log("DEBUG: Fetching Home Data from Express SQLite backend...");
        const apiEvents = await api.get('/events');
        const visibleEvents = apiEvents.map(e => ({
          id: e.id,
          ...e,
          is_active: e.status === 'published',
          start_time: e.date ? `${e.date} 09:00` : null,
          title: e.title || "Untitled Event"
        }));

        // 4. Ranking and Curating...
        const now = new Date();
        const upcoming = visibleEvents.filter(e => {
          if (!e.is_active) return false;
          const start = e.start_time ? new Date(e.start_time) : null;
          const end = e.end_time ? new Date(e.end_time) : start;
          const isFresh = e.createdAt && (now.getTime() - (e.createdAt.seconds * 1000) < 24 * 60 * 60 * 1000);
          return isFresh || (end && !isNaN(end.getTime()) && end >= now);
        }).sort((a, b) => new Date(a.start_time || 0) - new Date(b.start_time || 0));

        const pastSorted = visibleEvents.filter(e => {
          if (!e.is_active) return false;
          const start = e.start_time ? new Date(e.start_time) : null;
          const end = e.end_time ? new Date(e.end_time) : start;
          return end && !isNaN(end.getTime()) && end < now;
        }).sort((a, b) => new Date(b.end_time || 0) - new Date(a.end_time || 0));

        const isEventFeatured = (event) => {
          return event.is_featured === true || event.featured === true || event.isFeatured === true || event.tag === "Main Event";
        };

        const explicitFeaturedEvents = visibleEvents
          .filter(e => e.is_active !== false && isEventFeatured(e))
          .sort((a, b) => {
            const timeA = new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : (a.start_time || 0)).getTime();
            const timeB = new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : (b.start_time || 0)).getTime();
            return timeB - timeA;
          });

        const scoreEvent = (event) => {
          let score = (event.registrationsCount || 0) * 5;
          if (isEventFeatured(event)) score += 10000;
          return score;
        };

        const heroEvents = upcoming.map(e => ({...e, score: scoreEvent(e)}))
          .sort((a, b) => b.score - a.score).slice(0, 5);

        const fallbackPool = heroEvents.length > 0 ? heroEvents : pastSorted.slice(0, 4);
        const finalFeaturedEvents = explicitFeaturedEvents.length > 0 ? explicitFeaturedEvents : fallbackPool;

        const buzzingEvents = upcoming.slice(0, 12);
        // Prefer events not already shown in Buzzing, but fall back to
        // reusing the upcoming pool if there aren't enough distinct events yet
        // (previously this was upcoming.slice(5, 20), which returned an empty
        // array whenever there were fewer than 6 upcoming events — exactly
        // what was happening on your live site).
        const remainingEvents = upcoming.slice(12, 27);
        const curatedEvents = remainingEvents.length > 0 ? remainingEvents : upcoming.slice(0, 15);

        const newHomeData = {
          success: true,
          featuredEvents: finalFeaturedEvents,
          buzzingEvents,
          curatedEvents,
          stats: { totalEvents: visibleEvents.length + 50, totalRegistrations: "2.5K+", activeUsers: "1.2K+" }
        };

        setHomeData(newHomeData);
        localStorage.setItem("home_data_cache_v8", JSON.stringify(newHomeData));
        localStorage.setItem("home_data_cache_time_v8", Date.now().toString());

      } catch (err) {
        console.error("Home Firestore fetch error:", err);
        // 🛟 FALLBACK: If network fails, try to show the old cache anyway instead of a skeleton
        const fallbackCache = localStorage.getItem("home_data_cache_v8");
        if (fallbackCache) {
          console.log("🛟 Network failed, showing last known cache.");
          setHomeData(JSON.parse(fallbackCache));
        }
      }
    };

    fetchHomeData();

    // 🛰️ NETWORK SENTINEL: Re-sync when internet returns
    const handleOnline = () => {
      console.log("🌐 Internet returned. Re-syncing Home Data...");
      fetchHomeData(true);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user]); // Re-fetch vibe-matched data if user logins

  if (!homeData) {
    return (
      <>
        <SEO title="Home" description="Discover and register for the best events on Hubverse." />
        <div className="home-main" style={{ background: '#e8dcca', minHeight: '100vh', padding: '20px' }}>
          <HeroCarouselSkeleton />
          <div className="section-info" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', marginTop: '40px' }}>
            <div className="skeleton-shimmer" style={{ width: '200px', height: '32px' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SEO 
        title="Home"
        description="Discover and register for the best technical fests, cultural events, and professional workshops on Hubverse. Your gateway to the campus pulse."
      />
      <AnimatePresence>
        {showIdentity && (
          <DigitalIdentityCard
            user={user}
            userData={userData}
            onClose={() => setShowIdentity(false)}
          />
        )}
      </AnimatePresence>

      <motion.main className="home-main">
        <HeroCarousel events={homeData?.featuredEvents} />

        <div className="home-section">
          <ElevateSection />
        </div>
        <div className="home-section">
          <BuzzingSection events={homeData?.buzzingEvents} />
        </div>
        <div className="home-section">
          <CuratedGrowthSection events={homeData?.curatedEvents} />
        </div>
        <div className="home-section">
          <CampusPulseSection events={homeData?.featuredEvents || []} />
        </div>
        <div className="home-section">
          <StatsSection stats={homeData?.stats} />
        </div>
      </motion.main>
      <Footer />
    </>
  );
}




export default Home;