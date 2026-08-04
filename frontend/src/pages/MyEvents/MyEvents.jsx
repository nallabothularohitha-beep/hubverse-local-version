import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import EventCard from "../../components/MyEvents/EventCard";
import PastEventCard from "../../components/MyEvents/PastEventCard";
import QrModal from "../../components/MyEvents/QrModal";
import api from "../../services/api";
import DataCipher from "../../utils/DataCipher";
import { getEventImageUrl } from "../../utils/eventMotion";
import "./MyEvents.css";

function MyEvents() {
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState("live");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [registeredEvents, setRegisteredEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("Member");
  const [volunteerEvents, setVolunteerEvents] = useState([]);

  useEffect(() => {
    setVolunteerEvents([]);
  }, []);

  const baseUrl = import.meta.env.VITE_API_URL ;

  useEffect(() => {
    async function fetchMyEvents() {
      setLoading(true);
      try {
        const storedUserStr = localStorage.getItem("user");
        if (storedUserStr) {
          try {
            const u = JSON.parse(storedUserStr);
            setUserName(u.name || u.email?.split('@')[0] || "Member");
          } catch(e) {}
        }

        const regs = await api.get('/registrations/my');
        const list = Array.isArray(regs) ? regs : [];

        const now = new Date();
        const live = [];
        const past = [];

        list.forEach(r => {
          const rawImage = r.banner_url || r.event_poster || r.poster || "";
          const finalImage = getEventImageUrl({ ...r, posterUrl: rawImage }, baseUrl);

          const formatted = {
            id: r.event_id || r.eventId || r.id,
            name: r.event_title || r.title || "Unnamed Event",
            date: r.event_date || r.date || "",
            image: finalImage,
            foodChoice: r.foodChoice || null,
            vehicleEntry: r.vehicleEntry || null,
            registration_data: r.registration_data || null,
            reg_id: r.id || r.registration_id,
            status: r.status || 'approved',
            paid: r.paid || false,
            finalPrice: r.finalPrice || r.amount || 0,
            location: r.venue || r.location || null
          };

          const start = formatted.date ? new Date(formatted.date) : null;
          if (start) {
            const endOfDay = new Date(start);
            endOfDay.setHours(23, 59, 59, 999);
            if (endOfDay < now || formatted.status === 'cancelled') {
              past.push(formatted);
            } else {
              live.push(formatted);
            }
          } else {
            live.push(formatted);
          }
        });

        setRegisteredEvents(live);
        setPastEvents(past);
      } catch (err) {
        console.error("Fetch my events error:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchMyEvents();
  }, []);

  useEffect(() => {
    const cards = document.querySelectorAll(".event-row-card");

    const onScroll = () => {
      const vh = window.innerHeight;

      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const raw = Math.min(Math.max(1 - rect.top / vh, 0), 1);
        const progress = 1 - Math.pow(1 - raw, 3);

        const scale = 0.96 + progress * 0.04;
        const opacity = 0.6 + progress * 0.4;

        card.style.setProperty("--scroll-scale", `${scale}`);
        card.style.setProperty("--scroll-opacity", `${opacity}`);
      });
    };

    window.addEventListener("scroll", onScroll);
    onScroll();

    return () => window.removeEventListener("scroll", onScroll);
  }, [registeredEvents.length, pastEvents.length, viewMode]);

  // --- DEEP HEALING: Auto-repair older registrations with missing service info ---
  useEffect(() => {
    if (loading || (registeredEvents.length === 0 && pastEvents.length === 0)) return;

    const healRegistrations = async () => {
      const allEvents = [...registeredEvents, ...pastEvents];
      const unhealed = allEvents.filter(reg => 
        reg.reg_id && !reg.reg_id.startsWith('legacy_') && 
        ((!reg.foodChoice || !reg.vehicleEntry || !reg.paymentId) || (!reg.registration_data && reg.customQuestions?.length > 0)) &&
        reg.reg_id !== "undefined"
      );

      if (unhealed.length === 0) return;

      try {
        const healedData = await Promise.all(unhealed.map(async (reg) => {
          try {
            const regSnap = await getDoc(doc(db, "registrations", reg.reg_id));
            if (regSnap.exists()) {
              const data = regSnap.data();
              const rawTitle = data.event_title || data.title || "";
              let decryptedTitle = "";
              try {
                decryptedTitle = await DataCipher.decrypt(rawTitle);
              } catch (decErr) {
                console.warn("   Decryption failed for title, using raw:", decErr);
                decryptedTitle = rawTitle;
              }

              // Fetch the event config during healing to ensure feedback button & image appear
              const eventSnap = await getDoc(doc(db, "events", data.eventId || reg.eventId));
              let eventConfig = eventSnap.exists() ? eventSnap.data() : null;
              if (!eventConfig) {
                const festSnap = await getDoc(doc(db, "fests", data.eventId || reg.eventId));
                eventConfig = festSnap.exists() ? festSnap.data() : {};
              }

              const rawHealedPoster = eventConfig.posterUrl || eventConfig.imageUrl || eventConfig.image || eventConfig.poster || eventConfig.banner_url || data.posterUrl || data.poster || data.event_poster || reg.event_poster || "";
              const healedPoster = getEventImageUrl({ ...eventConfig, posterUrl: rawHealedPoster }, baseUrl);

              return {
                ...reg,
                event_title: decryptedTitle || rawTitle || reg.event_title,
                event_poster: healedPoster,
                posterUrl: healedPoster,
                foodChoice: data.foodChoice || data.registration_data?.foodChoice || null,
                vehicleEntry: data.vehicleEntry || data.registration_data?.vehicleEntry || data.registration_data?.vehicleNo || null,
                paid: data.paid || !!data.paymentId,
                finalPrice: data.finalPrice || 0,
                paymentId: data.paymentId || null,
                orderId: data.orderId || null,
                membershipType: data.membershipType || 'Standard',
                feedback_config: eventConfig.feedback_config || null,
                registration_data: data.registration_data || null,
                customQuestions: eventConfig.customQuestions || [],
                dailyAttendance: data.dailyAttendance || null,
                isOnline: eventConfig.isOnline || false,
                eventMode: eventConfig.eventMode || null,
                type: eventConfig.type || null,
                location: eventConfig.location || data.location || null
              };
            }
          } catch (e) {
            console.error(`❌ Deep Healing: Skipping ${reg.reg_id} due to error:`, e);
          }
          return reg;
        }));

        // Patch State
        const patchList = (list) => list.map(orig => {
          const healed = healedData.find(h => h.reg_id === orig.reg_id);
          return healed || orig;
        });

        const newLive = patchList(registeredEvents);
        const newPast = patchList(pastEvents);

        setRegisteredEvents(newLive);
        setPastEvents(newPast);

        // Update Cache with healed data
        const uid = auth.currentUser?.uid;
        if (uid) {
          sessionStorage.setItem(`my_events_cache_v4_${uid}`, JSON.stringify({ live: newLive, past: newPast }));
        }
      } catch (e) {
        console.error("Deep Healing Failure:", e);
      }
    };

    healRegistrations();
  }, [loading, registeredEvents.length, pastEvents.length]);

  const currentEvents =
    viewMode==="live"
      ? registeredEvents
      : pastEvents;

  return (

    <div className="my-events-container">

      <div className="my-events-content">

        {/* HEADER */}

        <div className="dashboard-header">

          <h1 className="welcome-text">
            Welcome back, <span className="username">{userName}!</span>
          </h1>
          {/* Replacement for greetings
            Good to see you again, <username>
            Ready for your next opportunity, <username>
            Find your next challenge, <username>
            Let's continue your journey, <username>
          */}

          <p className="subtitle">
            Here's your personal event command center.
          </p>

          {volunteerEvents.length > 0 && (
            <div style={{ marginBottom: "32px", background: "linear-gradient(135deg, #1C120C 0%, #2C1B12 100%)", border: "1px solid rgba(139, 90, 43, 0.4)", borderRadius: "16px", padding: "24px", color: "#fff", boxShadow: "0 8px 32px rgba(0,0,0,0.3)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "24px" }}>🛡️</span>
                  <div>
                    <h2 style={{ fontSize: "18px", fontWeight: 800, margin: 0, color: "#F3E5AB" }}>Assigned Volunteer Scanners</h2>
                    <p style={{ fontSize: "13px", color: "#D1C4E9", margin: "2px 0 0" }}>You have active volunteer permissions to scan attendee tickets for the following events.</p>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/host/manage')}
                  style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "8px", padding: "8px 16px", color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer", transition: "all 0.2s" }}
                >
                  Open Volunteer Dashboard →
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "16px" }}>
                {volunteerEvents.map(ev => (
                  <div key={ev.id} style={{ background: "rgba(0,0,0,0.35)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <span style={{ display: "inline-block", background: "#8B5A2B", color: "#fff", fontSize: "10px", fontWeight: 800, padding: "3px 8px", borderRadius: "6px", marginBottom: "8px", textTransform: "uppercase" }}>
                        {ev.role}
                      </span>
                      <h3 style={{ fontSize: "16px", fontWeight: 700, margin: "0 0 6px", color: "#fff" }}>{ev.title}</h3>
                      {ev.date && <p style={{ fontSize: "12px", color: "#A1A1AA", margin: "0 0 16px" }}>📅 {ev.date}</p>}
                    </div>
                    <button
                      onClick={() => navigate(`/host/attendees/${ev.id}`)}
                      style={{ width: "100%", background: "#8B5A2B", color: "#fff", border: "none", borderRadius: "8px", padding: "10px", fontSize: "13px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                    >
                      Open Check-In Scanner 📷
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="events-header">

            <h2 className="events-title">
              {viewMode==="live"
                ?"Registered Events"
                :"Past Events"}
              <span> ({currentEvents.length})</span>
              <button 
                onClick={() => {
                  const uid = auth.currentUser?.uid;
                  if (uid) {
                    sessionStorage.removeItem(`my_events_cache_v4_${uid}`);
                    window.location.reload();
                  }
                }}
                className="refresh-sync-btn"
                title="Refresh from Cloud"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '16px',
                  marginLeft: '12px',
                  filter: 'grayscale(1)',
                  opacity: 0.6
                }}
              >
                <svg className="w-6 h-6 text-gray-800 dark:text-white" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24">
                  <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.651 7.65a7.131 7.131 0 0 0-12.68 3.15M18.001 4v4h-4m-7.652 8.35a7.13 7.13 0 0 0 12.68-3.15M6 20v-4h4"/>
                </svg>
                {/* Replaced the Refresh icon emoji with an svg icon*/}
              </button>
            </h2>

            <button
              className="view-past"
              onClick={() =>
                setViewMode(
                  viewMode==="live"
                    ?"past"
                    :"live"
                )
              }
            >
              {viewMode==="live"
                ?"View Past Events"
                :"View Registered Events"}
              <span className="arrow">›</span>
            </button>

          </div>

          <div className="divider"/>

        </div>


        {/* EVENTS */}

        <div className="events-list">

          {loading && (
            <div
              className="skeleton"
              style={{height:"140px"}}
            />
          )}

          {!loading && currentEvents.length===0 && (

            <div className="empty-state">
              <h3>No events yet</h3>
              <p>Register for events to see them here.</p>
            </div>

          )}

          {!loading && currentEvents.map((event, index) => (

            <div className="reveal" key={event.id || index}>
              {viewMode==="live"
                ? (
                  <EventCard
                    event={event}
                    onViewQr={() => setSelectedEvent(event.reg_id)}
                  />
                )
                : (
                  <PastEventCard
                    event={event}
                  />
                )}
            </div>

          ))}

        </div>

      </div>


      {/* QR MODAL (Reactive to Healed Data) */}

      <QrModal
        event={currentEvents.find(e => e.reg_id === selectedEvent) || null}
        onClose={() =>
          setSelectedEvent(null)
        }
      />
    </div>

  );
}

export default MyEvents;