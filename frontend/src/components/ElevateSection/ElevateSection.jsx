import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import "./ElevateSection.css"
import { Link } from "react-router-dom"
import ScheduleCarousel from "../ScheduleCarousel/ScheduleCarousel";
import { db, auth } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";

export default function ElevateSection() {
  const { user } = useAuth();
  const [scheduleEvents, setScheduleEvents] = useState([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const fetchMySchedule = async () => {
      try {
        const uid = user?.uid || auth.currentUser?.uid;
        if (!uid) {
          setIsAuthenticated(false);
          setScheduleEvents([]);
          return;
        }
        
        setIsAuthenticated(true);

        // Fetch User Registrations from private sub-collection for security
        const q = query(collection(db, "users", uid, "registrations"));
        const snap = await getDocs(q);
        if (snap.empty) return;

        const data = snap.docs.map(doc => doc.data());
        data.sort((a, b) => {
          const timeA = a.timestamp?.seconds || 0;
          const timeB = b.timestamp?.seconds || 0;
          return timeB - timeA; // Most recently registered first
        });

        const baseUrl = import.meta.env.VITE_API_URL || "";
        const now = new Date();

        const mapped = await Promise.all(
          data.slice(0, 4).map(async (reg) => {
            const eventSnap = await getDoc(
              doc(db, "events", reg.eventId)
            );

            console.log(
              "EVENT LOOKUP:",
              reg.eventId,
              eventSnap.exists()
            );

            if (eventSnap.exists()) {
              console.log(
                "EVENT DATA:",
                eventSnap.data()
              );
            }

            const eventData = eventSnap.exists()
              ? eventSnap.data()
              : {};
            const rawImage =
              eventData.posterUrl ||
              eventData.banner_url ||
              eventData.poster_path ||
              eventData.imageUrl ||
              eventData.image ||
              eventData.poster ||
              eventData.banner ||
              "";
            
            console.log("EVENT DATA", eventData);
            console.log("RAW IMAGE", rawImage);
            // FIX: was a 600x400 (landscape) placeholder getting force-cropped
            // by background-size:cover inside the portrait schedule card,
            // chopping the "Hubverse" text mid-word. Match the card's aspect.
            const image = rawImage && !rawImage.includes("placehold.co")
              ? rawImage
              : "https://images.unsplash.com/photo-1503428593586-e225b39bddfe";
            return {
              id: reg.eventId,
              image,
              label: "UPCOMING"
            };
          })
        );
        console.log("SCHEDULE EVENTS", mapped);if (mapped.length > 0) {  setScheduleEvents(mapped);}
      } catch (e) {
        console.error("DEBUG: Failed to fetch Your Schedule", e);
      }
    };

    fetchMySchedule();
  }, [user]);

  return (
    <motion.section
      className="elevate-section"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true }}
    >
      <div
        className="elevate-left"
      >
        <motion.h1
          className="elevate-title"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
        >
          ELEVATE YOUR
          <br />
          CAMPUS EVENTS
        </motion.h1>

        <motion.p
          className="elevate-desc"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          viewport={{ once: true }}
        >
          The ultimate platform for campus events, community, and innovation.
          Discover events, build connections, and turn ideas into impact.
        </motion.p>

        <motion.div
          className="elevate-buttons"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          viewport={{ once: true }}
        >
          <Link to="/browse" style={{ textDecoration: 'none' }}>
            <motion.button className="btn-primary">Explore</motion.button>
          </Link>
          <Link to="/my-events" style={{ textDecoration: 'none' }}>
            <motion.button className="btn-secondary">My Events</motion.button>
          </Link>
        </motion.div>
      </div>

      <motion.div
        className="schedule-area-shell"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        viewport={{ once: true }}
      >
        <div className="schedule-area">
          <div className="schedule-area-content">
            <motion.div
              className="schedule-header"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              viewport={{ once: true }}
            >
              <h3>Your Schedule</h3>
            </motion.div>

            {scheduleEvents.length > 0 ? (
              <motion.div
                className="schedule-cards-position"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                viewport={{ once: true }}
              >
                <ScheduleCarousel events={scheduleEvents} />
              </motion.div>
            ) : (
              <motion.div
                className="schedule-empty-wrapper"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                viewport={{ once: true }}
              >
                <div className="schedule-empty-glass">
                  <h4>{isAuthenticated ? "No Registrations Yet" : "Your Schedule is Empty"}</h4>
                  <p>
                    {isAuthenticated
                      ? "You haven't joined any events. Go explore and start building your itinerary!"
                      : "Login or join your first event to start building your Hubverse schedule!"}
                  </p>
                  {isAuthenticated ? (
                    <Link to="/browse" className="empty-btn">Discover Events</Link>
                  ) : (
                    <Link to="/login" className="empty-btn">Login Now</Link>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.section>
  );
}