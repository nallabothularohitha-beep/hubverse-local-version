import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import html2canvas from "html2canvas";
import { db } from "../../config/firebase";
import { getAuth } from "firebase/auth";
import "../../pages/MyEvents/MyEvents.css";
import QrService from "../../services/QrService";
import hubLogo from "../../assets/Logo.png";
import calendarIcon from "../../assets/Cal_myevents.svg";
import clockIcon from "../../assets/clcok_myevents.svg";

// 🛡️ HUBVERSE CORE V14 — PRESTIGE BROWN THEME (BRAND ALIGNMENT UPDATE)

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const WalletIcon = ({ type }) => {
  if (type === "food") return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M7 3V11M10 3V11M7 7H10M14 3C15.6569 3 17 4.34315 17 6V21M8.5 11V21" />
    </svg>
  );
  if (type === "parking") return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 20V4H14C16.2091 4 18 5.79086 18 8C18 10.2091 16.2091 12 14 12H8M8 12H14" />
    </svg>
  );
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M5 8L12 4L19 8L12 12L5 8ZM5 8V16L12 20L19 16V8M12 12V20" />
    </svg>
  );
};

function QrModal({ event, onClose }) {
  const [closing, setClosing] = useState(false);
  const [mode, setMode] = useState("entry"); 
  const [day, setDay] = useState("1");
  const [activeTab, setActiveTab] = useState('event');
  const [localSlots, setLocalSlots] = useState(event?.feedback_config?.slots || {});
  const [localAttendance, setLocalAttendance] = useState(event?.dailyAttendance || {});
  const [freshEventData, setFreshEventData] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const [qrLoading, setQrLoading] = useState(true);
  const [keyInput, setKeyInput] = useState("");
  const [isMarking, setIsMarking] = useState(false);

  const ticketRef = useRef(null);
  const drag = useRef({ startY: 0, currentY: 0, dragging: false });

  // 🛡️ MODE DETECTION (PRIORITIZE LIVE DATA)
  const isOnline = (freshEventData?.isOnline ?? event?.isOnline) === true || 
                   (freshEventData?.eventMode ?? event?.eventMode) === 'online' || 
                   (freshEventData?.type ?? event?.type) === 'online' || 
                   (freshEventData?.location ?? event?.location)?.toLowerCase().includes('online');

  useEffect(() => {
    const autoSync = async () => {
      if (!event) return;
      setIsSyncing(true);
      try {
        const { doc, getDoc, getDocs, query, collection, where } = await import("firebase/firestore");
        const eventSnap = await getDoc(doc(db, "events", event.eventId || event.id));
        if (eventSnap.exists()) {
           const freshData = eventSnap.data();
           setFreshEventData(freshData);
           if (freshData.feedback_config?.slots) {
              setLocalSlots(freshData.feedback_config.slots);
              const sorted = Object.keys(freshData.feedback_config.slots).sort((a,b) => new Date(a) - new Date(b));
              const todayStr = new Date().toISOString().split('T')[0];
              const todayIdx = sorted.findIndex(d => d === todayStr);
              if (todayIdx !== -1) setDay((todayIdx + 1).toString());
           }
        }
        const auth = getAuth();
        if (auth.currentUser) {
           const uid = auth.currentUser.uid;
           const eid = event.eventId || event.id;
           
           // Fetch both records to ensure total synchronization
           const regId = event.reg_id || event.id;
           const qPrivate = query(collection(db, "users", uid, "registrations"), where("eventId", "==", eid));
           
           // Direct Path: Fetch global record by ID (Bypasses 'list' permission restriction)
           const globalRef = doc(db, "registrations", regId);
           
           const [snapPrivate, snapGlobal] = await Promise.all([
              getDocs(qPrivate).catch(() => ({ empty: true })),
              getDoc(globalRef).catch(() => null)
           ]);
           
           let mergedAttendance = {};
           
           // 1. Private sub-collection data
           if (!snapPrivate.empty) {
              const data = snapPrivate.docs[0].data();
              if (data.dailyAttendance) mergedAttendance = { ...data.dailyAttendance };
           }
           
           // 2. Global Ledger (Host's Source of Truth) - Direct Access
           let globalNeedsHeal = false;
           if (snapGlobal && snapGlobal.exists()) {
              const data = snapGlobal.data();
              if (data.dailyAttendance) {
                 mergedAttendance = { ...mergedAttendance, ...data.dailyAttendance };
              }
              if (!snapPrivate.empty) {
                 const pData = snapPrivate.docs[0].data().dailyAttendance || {};
                 const gData = data.dailyAttendance || {};
                 Object.keys(pData).forEach(k => {
                    if (pData[k]?.status === 'present' && gData[k]?.status !== 'present') {
                       globalNeedsHeal = true;
                    }
                 });
              }
           } else if (!snapPrivate.empty && Object.keys(mergedAttendance).length > 0) {
              globalNeedsHeal = true;
           }
           
           setLocalAttendance(mergedAttendance);

           if (globalNeedsHeal && auth.currentUser) {
              const { updateDoc } = await import("firebase/firestore");
              updateDoc(globalRef, { dailyAttendance: mergedAttendance }).catch(e => console.warn("Auto-heal global failed", e));
           }
        }
      } catch (err) { console.error("Sync failed:", err); }
      finally { setIsSyncing(false); }
    };
    autoSync();
  }, [event?.id]);

  const user = useMemo(() => {
    try {
      const stored = localStorage.getItem("user");
      const parsed = stored ? JSON.parse(stored) : {};
      return { name: parsed.name || "Intern", roll_no: parsed.roll_no || "N/A" };
    } catch (e) { return { name: "Intern", roll_no: "N/A" }; }
  }, []);

  useEffect(() => {
    if (!event) return;
    const generate = async () => {
      setQrLoading(true);
      try {
        const pass = await QrService.generatePass({
          regId: event.reg_id || event.id,
          userName: user.name,
          rollNo: user.roll_no,
          eventId: event.eventId || event.id,
          mode: activeTab === 'event' ? mode : activeTab,
          day: day
        });
        setQrValue(pass);
      } catch (err) { console.error("QR Generation failed:", err); }
      finally { setQrLoading(false); }
    };
    generate();
  }, [event?.id, user, mode, day, activeTab]);

  useEffect(() => {
    if (!event) return;
    const scrollY = window.scrollY;
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    return () => {
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      window.scrollTo({ top: scrollY, behavior: "auto" });
    };
  }, [event]);

  if (!event) return null;

  const handleClose = () => {
    setClosing(true);
    setTimeout(() => { onClose(); setClosing(false); }, 300);
  };

  const handleSavePass = async () => {
    if (!ticketRef.current) return;
    const closeBtn = ticketRef.current.querySelector('.qr-close-btn');
    const saveBtn = ticketRef.current.querySelector('.save-pass-btn');
    if (closeBtn) closeBtn.style.visibility = 'hidden';
    if (saveBtn) saveBtn.style.visibility = 'hidden';
    try {
      const canvas = await html2canvas(ticketRef.current, { backgroundColor: "#FFFDFC", scale: 3, useCORS: true });
      const link = document.createElement("a");
      link.download = `Hubverse_Pass_${(event.name || 'Event').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) { 
      console.error("Save failed, attempting direct QR canvas fallback:", error);
      try {
        const qrCanvas = ticketRef.current.querySelector('.qr-wrapper canvas');
        if (qrCanvas) {
          const padding = 20;
          const exportCanvas = document.createElement('canvas');
          exportCanvas.width = qrCanvas.width + padding * 2;
          exportCanvas.height = qrCanvas.height + padding * 2;
          const ctx = exportCanvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
            ctx.drawImage(qrCanvas, padding, padding);
            const link = document.createElement("a");
            link.download = `Hubverse_Pass_${(event.name || 'Event').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
            link.href = exportCanvas.toDataURL("image/png");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
        }
      } catch (fallbackErr) {
        console.error("Pass fallback download failed:", fallbackErr);
      }
    }
    finally { if (closeBtn) closeBtn.style.visibility = 'visible'; if (saveBtn) saveBtn.style.visibility = 'visible'; }
  };

  const _eventDate = event.date?.toDate ? event.date.toDate() : (event.date?.seconds ? new Date(event.date.seconds * 1000) : new Date(event.date));
  const formattedDate = _eventDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const formattedTime = _eventDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  const sortedDates = Object.keys(localSlots).sort((a,b) => new Date(a) - new Date(b));
  const selectedDate = sortedDates[parseInt(day) - 1];
  const slot = localSlots[selectedDate];
  const attendanceData = localAttendance?.[selectedDate];
  const isAttendanceMarked = attendanceData?.status === 'present';
  const validatedTime = attendanceData?.timestamp?.toDate ? attendanceData.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

  // BRAND COLORS
  const THEME = {
    primary: '#2a1206', // Hubverse Dark Brown
    accent: '#8B5A2B',  // Hubverse Gold/Bronze
    bg: '#FFFDFC',      // Champagne/Cream
    light: '#FDF5E6',   // Light Bronze/Beige
    success: 'linear-gradient(135deg, #2a1206 0%, #8B5A2B 100%)'
  };

  return createPortal(
    <div className={`qr-modal-overlay ${closing ? "fade-out" : "fade-in"}`} onClick={handleClose} style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}>
      <div
        ref={ticketRef}
        className={`${isOnline ? 'internship-dashboard-box' : 'physical-pass-box'} ${closing ? "ticket-close" : "ticket-open"}`}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '92%', maxWidth: '440px', background: THEME.bg, borderRadius: isOnline ? '36px' : '24px', padding: isOnline ? '24px 20px' : '0', position: 'relative',
          boxShadow: '0 30px 60px rgba(0,0,0,0.4)', overflowY: 'auto', maxHeight: '92vh', border: isOnline ? `1px solid ${THEME.light}` : 'none',
          scrollbarWidth: 'none', msOverflowStyle: 'none'
        }}
      >
        <button className="qr-close-btn" onClick={handleClose} style={{ position: 'absolute', top: isOnline ? '20px' : '14px', right: isOnline ? '20px' : '14px', background: 'rgba(0,0,0,0.05)', border: 'none', width: '34px', height: '34px', borderRadius: '50%', fontSize: '18px', cursor: 'pointer', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>

        {isOnline ? (
          /* 🛡️ RENDER VIRTUAL INTERNSHIP DASHBOARD (PRESTIGE BROWN THEME) */
          <div className="virtual-dashboard-view">
             <div className="dash-branding" style={{ textAlign: 'center', marginBottom: '24px' }}>
                <img src={hubLogo} alt="Hubverse" style={{ height: '28px', marginBottom: '12px' }} />
                <h2 style={{ fontSize: '24px', fontWeight: '900', color: THEME.primary, margin: '0 0 4px' }}>{event.name}</h2>
                <p style={{ fontSize: '10.5px', opacity: 0.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: '2px', color: THEME.accent }}>Virtual Internship Dashboard</p>
             </div>

             <div className="progress-metrics-row" style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                <div style={{ flex: 1, background: THEME.light, padding: '14px', borderRadius: '20px', textAlign: 'center', border: `1px solid rgba(139, 90, 43, 0.1)` }}>
                   <p style={{ fontSize: '9.5px', fontWeight: '900', color: THEME.accent, opacity: 0.6, margin: '0 0 2px', textTransform: 'uppercase' }}>Focusing On</p>
                   <h3 style={{ fontSize: '20px', fontWeight: '900', color: THEME.primary, margin: 0 }}>Day {day}</h3>
                </div>
                <div style={{ flex: 1, background: THEME.primary, padding: '14px', borderRadius: '20px', textAlign: 'center', color: 'white', boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}>
                   <p style={{ fontSize: '9.5px', fontWeight: '900', opacity: 0.6, margin: '0 0 2px', textTransform: 'uppercase' }}>Milestones</p>
                   <h3 style={{ fontSize: '20px', fontWeight: '900', margin: 0 }}>{Object.values(localAttendance).filter(a => a.status === 'present').length} / {sortedDates.length}</h3>
                </div>
             </div>

             <div className="mission-control-center" style={{ marginBottom: '24px' }}>
                {isAttendanceMarked ? (
                   <div className="victory-card" style={{ background: THEME.success, color: 'white', padding: '24px', borderRadius: '24px', textAlign: 'center', boxShadow: '0 15px 35px rgba(42, 18, 6, 0.3)' }}>
                      <div style={{ width: '52px', height: '52px', background: 'rgba(255,255,255,0.15)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', border: '2px solid rgba(255,255,255,0.2)' }}><CheckIcon /></div>
                      <h3 style={{ fontSize: '20px', fontWeight: '900', margin: '0 0 4px' }}>ATTENDANCE VERIFIED</h3>
                      <p style={{ fontSize: '10.5px', opacity: 0.6, fontWeight: '800', marginBottom: '12px' }}>RECORDED AT {validatedTime || 'RECENTLY'}</p>
                      <p style={{ fontSize: '12.5px', lineHeight: '1.5', margin: 0 }}>Thank you, <strong>{user.name}</strong>. Your Day {day} attendance has been successfully recorded.</p>
                   </div>
                ) : (
                   <div className="checkin-card" style={{ background: 'white', border: `2px solid ${THEME.light}`, padding: '22px', borderRadius: '24px', textAlign: 'center' }}>
                      <p style={{ fontSize: '11px', fontWeight: '900', color: THEME.accent, marginBottom: '14px', textTransform: 'uppercase' }}>Verify Day {day} Attendance</p>
                      {slot?.secretKey ? (
                        <>
                          <input type="text" placeholder="ENTER ATTENDANCE PASSCODE" maxLength={10} value={keyInput} onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                             style={{ width: '100%', padding: '14px', borderRadius: '14px', border: `2px solid ${THEME.primary}`, textAlign: 'center', fontSize: '18px', fontWeight: '900', letterSpacing: '2px', color: THEME.primary, background: THEME.bg, marginBottom: '14px' }}
                          />
                          <button disabled={isMarking || !keyInput} onClick={async () => {
                             if (keyInput !== slot.secretKey) { alert("⚠️ Invalid Passcode"); return; }
                             setIsMarking(true);
                             try {
                                const { doc, updateDoc, serverTimestamp } = await import("firebase/firestore");
                                const auth = getAuth();
                                const regId = event.reg_id || event.id;
                                const regRef = doc(db, "users", auth.currentUser.uid, "registrations", regId);
                                const globalRef = doc(db, "registrations", regId);
                                const updateData = { [`dailyAttendance.${selectedDate}`]: { status: 'present', timestamp: serverTimestamp() } };
                                await Promise.all([
                                   updateDoc(regRef, updateData).catch(e => console.warn("User reg update failed", e)),
                                   updateDoc(globalRef, updateData).catch(e => console.warn("Global reg update failed", e))
                                ]);
                                alert(`✅ Attendance Verified!`); window.location.reload();
                             } catch (err) { console.error("Mark failed:", err); } finally { setIsMarking(false); }
                          }}
                          style={{ width: '100%', padding: '14px', borderRadius: '14px', border: 'none', background: THEME.primary, color: 'white', fontWeight: '900', cursor: isMarking ? 'not-allowed' : 'pointer', opacity: isMarking ? 0.6 : 1, boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}
                          >{isMarking ? "⌛ VERIFYING..." : "✅ MARK ATTENDANCE"}</button>
                        </>
                      ) : <p style={{ fontSize: '12px', opacity: 0.5 }}>Attendance passcode not released yet.</p>}
                   </div>
                )}
             </div>

             <div className="roadmap-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
                {sortedDates.map((d, i) => (
                   <button key={d} onClick={() => setDay((i + 1).toString())}
                      style={{ aspectRatio: '1', borderRadius: '14px', border: 'none', fontSize: '13px', fontWeight: '900', cursor: 'pointer',
                        background: day === (i+1).toString() ? THEME.primary : (localAttendance?.[d]?.status === 'present' ? THEME.light : '#F7F7F7'),
                        color: day === (i+1).toString() ? 'white' : (localAttendance?.[d]?.status === 'present' ? THEME.primary : '#444'),
                        boxShadow: day === (i+1).toString() ? `0 8px 20px rgba(42, 18, 6, 0.2)` : 'none', position: 'relative'
                      }}
                   >
                      {i + 1}
                      {localAttendance?.[d]?.status === 'present' && <div style={{ position: 'absolute', top: '-4px', right: '-4px', background: THEME.primary, color: 'white', width: '15px', height: '15px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid white' }}><CheckIcon /></div>}
                   </button>
                ))}
             </div>
          </div>
        ) : (
          /* 🛡️ RENDER PHYSICAL VENUE PASS (PRESTIGE BROWN THEME) */
          <div className="physical-pass-view">
             <div className="pass-header" style={{ background: `linear-gradient(135deg, ${THEME.primary} 0%, #1a0a03 100%)`, padding: '24px 20px', borderRadius: '24px 24px 0 0', textAlign: 'center', color: 'white' }}>
                <h2 style={{ fontSize: '19px', fontWeight: '900', margin: '0 0 6px' }}>{event.name}</h2>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', fontSize: '11px', opacity: 0.7, fontWeight: '700' }}>
                   <span>{formattedDate}</span>
                   <span>{formattedTime}</span>
                </div>
             </div>
             
             <div style={{ padding: '20px 22px' }}>
                <div className="wallet-tabs" style={{ display: 'flex', background: '#f5f5f5', padding: '4px', borderRadius: '14px', marginBottom: '16px' }}>
                   {['event', 'food', 'parking'].map(tab => (
                      (tab === 'event' || event.registration_data?.[`${tab}Choice`] || event.registration_data?.[`vehicleNo` || 'vehicleEntry']) && (
                         <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: activeTab === tab ? 'white' : 'transparent', color: activeTab === tab ? THEME.primary : '#999', fontSize: '11px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                            <WalletIcon type={tab} /> {tab.toUpperCase()}
                         </button>
                      )
                   ))}
                </div>

                {activeTab === 'event' && (
                  <div className="mode-toggle" style={{ display: 'flex', gap: '10px', marginBottom: '16px', justifyContent: 'center' }}>
                     {['entry', 'exit'].map(m => (
                        <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: '10px', borderRadius: '12px', border: 'none', background: mode === m ? THEME.primary : '#f5f5f5', color: mode === m ? 'white' : THEME.primary, fontSize: '11px', fontWeight: '900', cursor: 'pointer' }}>{m.toUpperCase()}</button>
                     ))}
                  </div>
                )}

                <div className="qr-wrapper" style={{ textAlign: 'center', marginBottom: '18px' }}>
                    <div style={{ background: 'white', padding: '16px', borderRadius: '20px', border: '1px solid #eee', display: 'inline-block', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                       <QRCodeCanvas value={qrValue} size={195} level="H" marginSize={1} imageSettings={{ src: hubLogo, height: 40, width: 40, excavate: true }} />
                    </div>
                   <p style={{ fontSize: '10.5px', opacity: 0.5, marginTop: '12px', fontWeight: '800', color: THEME.accent }}>{activeTab.toUpperCase()} PASS • {mode.toUpperCase()}</p>
                </div>

                <button className="save-pass-btn" onClick={handleSavePass} style={{ width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '15px', borderRadius: '16px', border: 'none', background: THEME.primary, color: 'white', fontWeight: '900', fontSize: '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}>SAVE TO PHONE</button>
             </div>
          </div>
        )}

        <div className="dash-footer" style={{ padding: '12px 0 16px', textAlign: 'center' }}>
           <p style={{ fontSize: '9.5px', opacity: 0.3, fontWeight: '800', color: THEME.primary }}>HUBVERSE PRESTIGE ENGINE • V14 • {formattedDate}</p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default QrModal;
