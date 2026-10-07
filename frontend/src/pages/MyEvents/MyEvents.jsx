import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import EventCard from "../../components/MyEvents/EventCard";
import PastEventCard from "../../components/MyEvents/PastEventCard";
import QrModal from "../../components/MyEvents/QrModal";
import { db, auth } from "../../config/firebase";
import { collection, query, where, getDocs, doc, getDoc, orderBy, updateDoc, onSnapshot, setDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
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
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user || !user.email) {
        setVolunteerEvents([]);
        return;
      }
      const qVol = query(collection(db, "event_volunteers"), where("email", "==", user.email.toLowerCase()));
      const unsubSnap = onSnapshot(qVol, async (snap) => {
        const eventsList = [];
        for (const d of snap.docs) {
          const vData = d.data();
          const evId = vData.eventId;
          let eSnap = await getDoc(doc(db, "events", evId));
          if (!eSnap.exists()) eSnap = await getDoc(doc(db, "fests", evId));
          if (eSnap.exists()) {
            const eData = eSnap.data();
            const rawDate = eData.endDate || eData.date || eData.startDate;
            const rawTime = eData.endTime || eData.startTime || eData.time;
            let isCompleted = false;
            if (rawDate) {
              const deadline = rawTime ? new Date(`${rawDate}T${rawTime}`) : new Date(rawDate);
              if (!isNaN(deadline)) {
                if (!rawTime) deadline.setHours(23, 59, 59, 999);
                isCompleted = deadline.getTime() < Date.now();
              }
            }
            if (!isCompleted) {
              eventsList.push({ id: eSnap.id, title: eData.title || eData.name || "Event", date: rawDate, role: vData.role || "Authorized Scanner" });
            }
          }
        }
        setVolunteerEvents(eventsList);
      });
      return () => unsubSnap();
    });
    return () => unsubAuth();
  }, []);

  const baseUrl = import.meta.env.VITE_API_URL || "";

  useEffect(() => {
    let unsubListener = null;

    async function fetchMyEvents(forceRefetch = false, providedUid = null) {
      try {
        const uid = providedUid || auth.currentUser?.uid;
        if (!uid) {
          setLoading(false);
          return;
        }

        // Clear older cache versions automatically
        if (typeof sessionStorage !== "undefined") {
          const keysToRemove = [];
          for (let i = 0; i < sessionStorage.length; i++) {
            const k = sessionStorage.key(i);
            if (k && k.startsWith("my_events_cache_") && !k.startsWith("my_events_cache_v5_")) {
              keysToRemove.push(k);
            }
          }
          keysToRemove.forEach(k => sessionStorage.removeItem(k));
        }

        const cache = sessionStorage.getItem(`my_events_cache_v5_${uid}`);
        if (cache && !forceRefetch) {
          try {
            const { live, past } = JSON.parse(cache);
            const hasOldFormat = [...live, ...past].some(r => (r.reg_id && !r.reg_id.includes('_') && !r.reg_id.startsWith('legacy_')) || r.location === "Venue TBD" || r.venue === "Venue TBD");
            if (!hasOldFormat) {
              setRegisteredEvents(live);
              setPastEvents(past);
              setLoading(false);
              return;
            } else {
              sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
            }
          } catch (e) {
            sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
          }
        }

        const userEmail = (auth.currentUser?.email || (localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user"))?.email : "") || "").trim().toLowerCase();

        let data = [];
        let legacyData = [];
        const userDocRef = doc(db, 'users', uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists() && userDocSnap.data().registered_events) {
          const embedded = userDocSnap.data().registered_events;
          legacyData = embedded.map((reg, index) => ({
            id: reg.regId || `legacy_${reg.eventId}_${index}`, 
            eventId: reg.eventId,
            event_title: reg.title,
            event_date: reg.date,
            event_poster: reg.posterUrl || reg.poster || reg.event_poster || reg.banner_url || reg.poster_path || reg.imageUrl || reg.image || "",
            foodChoice: reg.foodChoice || reg.registration_data?.foodChoice || null,
            vehicleEntry: reg.vehicleEntry || reg.registration_data?.vehicleEntry || null,
            dailyAttendance: reg.dailyAttendance || reg.registration_data?.dailyAttendance || null,
            timestamp: reg.timestamp, 
            status: 'approved',
            reg_id: reg.regId || `legacy_${reg.eventId}_${index}`
          }));
        }

        const queryPromises = [
          getDocs(query(collection(db, "users", uid, "registrations"))).catch(e => { console.warn("Subcol fetch error", e); return { docs: [] }; }),
          getDocs(query(collection(db, "registrations"), where("uid", "==", uid))).catch(e => { console.warn("Global uid fetch error", e); return { docs: [] }; }),
          getDocs(query(collection(db, "registrations"), where("userId", "==", uid))).catch(e => { console.warn("Global userId fetch error", e); return { docs: [] }; }),
          getDocs(query(collection(db, "registrations"), where("user_id", "==", uid))).catch(e => { console.warn("Global user_id fetch error", e); return { docs: [] }; })
        ];

        if (userEmail) {
          queryPromises.push(
            getDocs(query(collection(db, "registrations"), where("email", "==", userEmail))).catch(e => { console.warn("Global email fetch error", e); return { docs: [] }; }),
            getDocs(query(collection(db, "registrations"), where("userEmail", "==", userEmail))).catch(e => { console.warn("Global userEmail fetch error", e); return { docs: [] }; })
          );
        }

        const queryResults = await Promise.all(queryPromises);
        const subcolDocs = queryResults[0]?.docs || [];
        const globalDocsMap = new Map();
        for (let i = 1; i < queryResults.length; i++) {
          (queryResults[i]?.docs || []).forEach(d => {
            globalDocsMap.set(d.id, d);
          });
        }
        const globalDocs = Array.from(globalDocsMap.values());

        const processDoc = async (docObj) => {
          const d = docObj.data();
          const decryptedTitle = await DataCipher.decrypt(d.title || d.event_title || "");
          const regId = docObj.id;
          const resolvedEventId = d.eventId || d.event_id || d.event || (regId.includes('_') ? regId.split('_')[1] : null);

          // Payment Success Detection (handles recovered / admin fixed payments)
          const isPaidTransaction = Boolean(
            d.paid === true ||
            d.paymentStatus === 'Success' ||
            d.paymentStatus === 'PAID' ||
            d.paymentStatus === 'captured' ||
            d.paymentStatus === 'authorized' ||
            (d.paymentId && d.paymentId !== 'FREE_EVENT' && d.paymentId !== 'free')
          );

          let resolvedStatus = d.status || (isPaidTransaction ? 'approved' : 'pending');
          if (resolvedStatus === 'payment_pending' && isPaidTransaction) {
            resolvedStatus = d.approvalRequired ? 'pending_approval' : 'approved';
          }

          return {
            id: `${uid}_${resolvedEventId}`,
            eventId: resolvedEventId,
            event_title: decryptedTitle || d.title || d.event_title || "Unnamed Event",
            event_date: d.date || d.event_date,
            event_end_time: d.end_time || d.event_end_time || null,
            event_poster: d.posterUrl || d.poster || d.event_poster || d.banner_url || d.poster_path || d.imageUrl || d.image || "",
            foodChoice: d.foodChoice || d.registration_data?.foodChoice || null,
            vehicleEntry: d.vehicleEntry || d.registration_data?.vehicleEntry || d.registration_data?.vehicleNo || null,
            dailyAttendance: d.dailyAttendance || d.registration_data?.dailyAttendance || null,
            timestamp: d.timestamp,
            status: resolvedStatus,
            registration_data: d.registration_data || d.formData || null,
            paid: isPaidTransaction,
            finalPrice: d.finalPrice || d.amount || 0,
            paymentId: d.paymentId || null,
            orderId: d.orderId || null,
            location: d.venue || d.event_location || d.location || null,
            venue: d.venue || d.event_location || d.location || null,
            googleMapsLink: d.googleMapsLink || null,
            reg_id: regId
          };
        };

        const [subcolData, globalData] = await Promise.all([
          Promise.all(subcolDocs.map(doc => processDoc(doc))),
          Promise.all(globalDocs.map(doc => processDoc(doc)))
        ]);

        // Self-Heal: If any registration exists in global registrations but was missed in users/uid/registrations, sync it over
        globalDocs.forEach(async (gDoc) => {
          const gData = gDoc.data();
          const targetEventId = gData?.eventId || gData?.event_id || (gDoc.id.includes('_') ? gDoc.id.split('_')[1] : null);
          if (targetEventId) {
            const regId = gDoc.id;
            const subDoc = subcolDocs.find(d => d.id === regId || d.data().eventId === targetEventId);
            if (!subDoc) {
              try {
                await setDoc(doc(db, "users", uid, "registrations", regId), { ...gData, eventId: targetEventId, regId }, { merge: true });
              } catch (err) { console.warn("Self-heal sync to subcol failed", err); }
            }
          }
        });

        const combined = [...globalData, ...subcolData, ...legacyData];
        const uniqueRegs = new Map();
        combined.forEach(reg => {
          if (reg && reg.eventId && reg.eventId !== "undefined") {
            const key = `${uid}_${reg.eventId}`;
            if (uniqueRegs.has(key)) {
              uniqueRegs.set(key, { ...uniqueRegs.get(key), ...reg, reg_id: reg.reg_id || uniqueRegs.get(key).reg_id });
            } else {
              uniqueRegs.set(key, reg);
            }
          }
        });
        data = Array.from(uniqueRegs.values());

        const verifiedData = [];
        const uniqueEventIds = [...new Set(data.map(r => r.eventId))].filter(id => id && id !== "undefined");
        if (uniqueEventIds.length > 0) {
          const eventDetailsMap = {}; // Store full event config
          await Promise.all(
            uniqueEventIds.map(async (eventId) => {
              try {
                let eventDoc = await getDoc(doc(db, "events", eventId));
                if (eventDoc.exists()) {
                  eventDetailsMap[eventId] = eventDoc.data();
                } else {
                  let festDoc = await getDoc(doc(db, "fests", eventId));
                  if (festDoc.exists()) {
                    eventDetailsMap[eventId] = festDoc.data();
                  }
                }
              } catch (err) {
                console.warn(`Failed to fetch event details for ${eventId}`, err);
              }
            })
          );

          data.forEach(reg => { 
            verifiedData.push({
              ...reg,
              eventConfig: eventDetailsMap[reg.eventId] || {}
            });
          });
        } else {
          data.forEach(reg => verifiedData.push(reg));
        }

        const now = new Date();
        const live = [];
        const past = [];
        verifiedData.forEach((reg) => {
          // If status is strictly abandoned payment_pending without paid confirmation, skip
          if (reg.status === 'payment_pending' && !reg.paid && !reg.paymentId) return;

          // Resolve image: prioritize live eventConfig fields first, then stored registration fields
          const rawImage =
            reg.eventConfig?.posterUrl ||
            reg.eventConfig?.imageUrl ||
            reg.eventConfig?.image ||
            reg.eventConfig?.poster ||
            reg.eventConfig?.banner_url ||
            reg.eventConfig?.poster_path ||
            reg.eventConfig?.banner ||
            reg.event_poster ||
            reg.posterUrl ||
            reg.poster ||
            reg.imageUrl ||
            reg.image ||
            "";
          const finalImage = getEventImageUrl({ ...reg.eventConfig, ...reg, posterUrl: rawImage }, baseUrl);
          
          const isPaidEvent = Boolean(
            reg.eventConfig?.is_paid === true ||
            reg.eventConfig?.isPaidEvent === true ||
            (reg.eventConfig?.price && Number(reg.eventConfig?.price) > 0) ||
            (reg.eventConfig?.eventFee && Number(reg.eventConfig?.eventFee) > 0) ||
            (reg.finalPrice && Number(reg.finalPrice) > 0) ||
            (reg.paymentId && reg.paymentId !== 'FREE_EVENT' && reg.paymentId !== 'free')
          );

          const eventDateVal = reg.event_date || reg.eventConfig?.date || reg.eventConfig?.startDate || reg.eventConfig?.start_time || reg.eventConfig?.event_date || null;
          const eventEndTimeVal = reg.event_end_time || reg.eventConfig?.end_time || reg.eventConfig?.endDate || reg.eventConfig?.endTime || null;

          const formatted = {
            id: reg.eventId,
            name: reg.event_title || reg.eventConfig?.title || reg.eventConfig?.name || "Unnamed Event",
            date: eventDateVal,
            image: finalImage,
            foodChoice: reg.foodChoice || null,
            vehicleEntry: reg.vehicleEntry || null,
            registration_data: reg.registration_data,
            reg_id: reg.reg_id || reg.id || `${uid}_${reg.eventId}`,
            status: reg.status,
            paid: Boolean((reg.paid && reg.paymentId !== 'FREE_EVENT') || (reg.finalPrice && Number(reg.finalPrice) > 0) || (reg.paymentId && reg.paymentId !== 'FREE_EVENT' && reg.paymentId !== 'free')),
            is_paid: isPaidEvent,
            isPaidEvent: isPaidEvent,
            finalPrice: reg.finalPrice || 0,
            paymentId: reg.paymentId || null,
            orderId: reg.orderId || null,
            feedback_config: reg.eventConfig?.feedback_config || null,
            customQuestions: reg.eventConfig?.customQuestions || [],
            dailyAttendance: reg.dailyAttendance || null,
            isOnline: reg.eventConfig?.isOnline || reg.eventConfig?.eventMode === 'online' || false,
            eventMode: reg.eventConfig?.eventMode || null,
            type: reg.eventConfig?.type || null,
            location: reg.eventConfig?.venue || reg.eventConfig?.location || reg.eventConfig?.event_location || reg.location || reg.event_location || reg.venue || (reg.eventConfig?.isOnline ? "Online" : "Venue TBD"),
            venue: reg.eventConfig?.venue || reg.eventConfig?.location || reg.eventConfig?.event_location || reg.location || reg.event_location || reg.venue || (reg.eventConfig?.isOnline ? "Online" : "Venue TBD"),
            googleMapsLink: reg.eventConfig?.googleMapsLink || reg.googleMapsLink || null,
            qrScanning: reg.eventConfig?.qrScanning !== undefined ? reg.eventConfig.qrScanning : (reg.eventConfig?.qrScanningEnabled !== undefined ? reg.eventConfig.qrScanningEnabled : true),
            qrScanningEnabled: reg.eventConfig?.qrScanningEnabled !== undefined ? reg.eventConfig.qrScanningEnabled : (reg.eventConfig?.qrScanning !== undefined ? reg.eventConfig.qrScanning : true)
          };
          const start = eventDateVal ? new Date(eventDateVal) : null;
          let end = eventEndTimeVal ? new Date(eventEndTimeVal) : start;
          
          // 🛡️ GENEROUS END-OF-DAY LOGIC: 
          // Keep it live until the end of the day (11:59 PM) of the end date
          if (end && !isNaN(end.getTime())) {
            const endOfDay = new Date(end);
            endOfDay.setHours(23, 59, 59, 999);
            
            if (endOfDay < now || reg.status === 'cancelled') {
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
        sessionStorage.setItem(`my_events_cache_v5_${uid}`, JSON.stringify({ live, past }));
      } catch (error) {
        console.error("Fetch registrations error:", error);
      } finally {
        setLoading(false);
      }
    }

    function setupRealtimeSync(uid, userEmail) {
      if (!uid) return;
      const unsubs = [];
      import("firebase/firestore").then(({ onSnapshot, collection, query, where }) => {
        // 1. Subcollection listener
        const u1 = onSnapshot(collection(db, "users", uid, "registrations"), () => {
          sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
          fetchMyEvents(true, uid);
        });
        unsubs.push(u1);

        // 2. Global registrations listener for this UID
        const u2 = onSnapshot(query(collection(db, "registrations"), where("uid", "==", uid)), () => {
          sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
          fetchMyEvents(true, uid);
        });
        unsubs.push(u2);

        // 3. Global registrations listener for user email if available
        if (userEmail) {
          const u3 = onSnapshot(query(collection(db, "registrations"), where("email", "==", userEmail)), () => {
            sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
            fetchMyEvents(true, uid);
          });
          unsubs.push(u3);
        }
      });

      unsubListener = () => {
        unsubs.forEach(u => {
          try { if (typeof u === 'function') u(); } catch(e) {}
        });
      };
    }

    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");
      if (!firebaseUser && !token) {
        setLoading(false);
        navigate("/login?redirect=/my-events");
        return;
      }
      if (storedUser) {
        try {
          const user = JSON.parse(storedUser);
          setUserName(user.name || user.email?.split("@")[0] || "Member");
        } catch (e) { console.error("Error parsing user data", e); }
      }
      if (firebaseUser) {
        fetchMyEvents(false, firebaseUser.uid);
        setupRealtimeSync(firebaseUser.uid, firebaseUser.email?.toLowerCase());
      }
    });

    return () => {
      unsubscribe();
      if (unsubListener) unsubListener();
    };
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
                isOnline: eventConfig.isOnline || eventConfig.eventMode === 'online' || false,
                eventMode: eventConfig.eventMode || null,
                type: eventConfig.type || null,
                location: eventConfig.venue || eventConfig.location || eventConfig.event_location || data.venue || data.location || data.event_location || reg.location || reg.venue || (eventConfig.isOnline ? "Online" : "Venue TBD"),
                venue: eventConfig.venue || eventConfig.location || eventConfig.event_location || data.venue || data.location || data.event_location || reg.venue || reg.location || (eventConfig.isOnline ? "Online" : "Venue TBD")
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
          sessionStorage.setItem(`my_events_cache_v5_${uid}`, JSON.stringify({ live: newLive, past: newPast }));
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
                    sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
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