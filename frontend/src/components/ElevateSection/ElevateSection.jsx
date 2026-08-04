import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import "./ElevateSection.css";
import { Link } from "react-router-dom";
import ScheduleCarousel from "../ScheduleCarousel/ScheduleCarousel";
import api from "../../services/api";

export default function ElevateSection() {
  const [scheduleEvents, setScheduleEvents] = useState([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const fetchMySchedule = async () => {
      try {
        const storedUser = localStorage.getItem("user");
        if (!storedUser) return;
        
        setIsAuthenticated(true);
        const myRegs = await api.get('/registrations/my');
        if (Array.isArray(myRegs) && myRegs.length > 0) {
          const mapped = myRegs.slice(0, 4).map(reg => ({
            id: reg.event_id || reg.eventId,
            image: reg.banner_url || reg.poster_url || "https://images.unsplash.com/photo-1503428593586-e225b39bddfe",
            label: "UPCOMING"
          }));
          setScheduleEvents(mapped);
        }
      } catch (e) {
        console.warn("Could not fetch my schedule:", e.message);
      }
    };

    fetchMySchedule();
  }, []);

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