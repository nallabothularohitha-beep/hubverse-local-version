import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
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

  // 🛡️ MODE & QR SCANNING DETECTION (PRIORITIZE LIVE DATA)
  const isOnline = (freshEventData?.isOnline ?? event?.isOnline) === true || 
                   (freshEventData?.eventMode ?? event?.eventMode) === 'online' || 
                   (freshEventData?.type ?? event?.type) === 'online' || 
                   (freshEventData?.location ?? event?.location)?.toLowerCase().includes('online');

  const isQrDisabled = (freshEventData?.qrScanning === false || freshEventData?.qrScanningEnabled === false || freshEventData?.enableQrScanning === false || event?.qrScanning === false || event?.qrScanningEnabled === false || event?.enableQrScanning === false);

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
      link.download = `Hubverse_Pass_${event.name}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (error) { console.error("Save failed:", error); }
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
          width: '92%', maxWidth: '450px', background: THEME.bg, borderRadius: isOnline ? '40px' : '24px', padding: isOnline ? '30px' : '0', position: 'relative',
          boxShadow: '0 30px 60px rgba(0,0,0,0.4)', overflowY: 'auto', maxHeight: '90vh', border: isOnline ? `1px solid ${THEME.light}` : 'none'
        }}
      >
        <button className="qr-close-btn" onClick={handleClose} style={{ position: 'absolute', top: isOnline ? '25px' : '15px', right: isOnline ? '25px' : '15px', background: 'rgba(0,0,0,0.05)', border: 'none', width: '36px', height: '36px', borderRadius: '50%', fontSize: '20px', cursor: 'pointer', zIndex: 10 }}>×</button>

        {isOnline ? (
          /* 🛡️ RENDER VIRTUAL INTERNSHIP DASHBOARD (PRESTIGE BROWN THEME) */
          <div className="virtual-dashboard-view">
             <div className="dash-branding" style={{ textAlign: 'center', marginBottom: '32px' }}>
                <img src={hubLogo} alt="Hubverse" style={{ height: '32px', marginBottom: '16px' }} />
                <h2 style={{ fontSize: '26px', fontWeight: '900', color: THEME.primary, margin: '0 0 6px' }}>{event.name}</h2>
                <p style={{ fontSize: '11px', opacity: 0.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: '2px', color: THEME.accent }}>Virtual Internship Dashboard</p>
             </div>

             <div className="progress-metrics-row" style={{ display: 'flex', gap: '15px', marginBottom: '32px' }}>
                <div style={{ flex: 1, background: THEME.light, padding: '18px', borderRadius: '24px', textAlign: 'center', border: `1px solid rgba(139, 90, 43, 0.1)` }}>
                   <p style={{ fontSize: '10px', fontWeight: '900', color: THEME.accent, opacity: 0.6, margin: '0 0 4px', textTransform: 'uppercase' }}>Focusing On</p>
                   <h3 style={{ fontSize: '22px', fontWeight: '900', color: THEME.primary, margin: 0 }}>Day {day}</h3>
                </div>
                <div style={{ flex: 1, background: THEME.primary, padding: '18px', borderRadius: '24px', textAlign: 'center', color: 'white', boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}>
                   <p style={{ fontSize: '10px', fontWeight: '900', opacity: 0.6, margin: '0 0 4px', textTransform: 'uppercase' }}>Milestones</p>
                   <h3 style={{ fontSize: '22px', fontWeight: '900', margin: 0 }}>{Object.values(localAttendance).filter(a => a.status === 'present').length} / {sortedDates.length}</h3>
                </div>
             </div>

             <div className="mission-control-center" style={{ marginBottom: '32px' }}>
                {isAttendanceMarked ? (
                   <div className="victory-card" style={{ background: THEME.success, color: 'white', padding: '32px', borderRadius: '30px', textAlign: 'center', boxShadow: '0 15px 35px rgba(42, 18, 6, 0.3)' }}>
                      <div style={{ width: '64px', height: '64px', background: 'rgba(255,255,255,0.15)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', border: '2px solid rgba(255,255,255,0.2)' }}><CheckIcon /></div>
                      <h3 style={{ fontSize: '22px', fontWeight: '900', margin: '0 0 6px' }}>ATTENDANCE VERIFIED</h3>
                      <p style={{ fontSize: '11px', opacity: 0.6, fontWeight: '800', marginBottom: '16px' }}>RECORDED AT {validatedTime || 'RECENTLY'}</p>
                      <p style={{ fontSize: '13px', lineHeight: '1.6', margin: 0 }}>Thank you, <strong>{user.name}</strong>. Your Day {day} attendance has been successfully recorded.</p>
                   </div>
                ) : (
                   <div className="checkin-card" style={{ background: 'white', border: `2px solid ${THEME.light}`, padding: '28px', borderRadius: '30px', textAlign: 'center' }}>
                      <p style={{ fontSize: '12px', fontWeight: '900', color: THEME.accent, marginBottom: '20px', textTransform: 'uppercase' }}>Verify Day {day} Attendance</p>
                      {slot?.secretKey ? (
                        <>
                          <input id="attendance-passcode-input" name="keyInput" type="text" placeholder="ENTER ATTENDANCE PASSCODE" maxLength={10} value={keyInput} onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                             style={{ width: '100%', padding: '18px', borderRadius: '18px', border: `2.5px solid ${THEME.primary}`, textAlign: 'center', fontSize: '20px', fontWeight: '900', letterSpacing: '2px', color: THEME.primary, background: THEME.bg, marginBottom: '18px' }}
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
                          style={{ width: '100%', padding: '18px', borderRadius: '18px', border: 'none', background: THEME.primary, color: 'white', fontWeight: '900', cursor: isMarking ? 'not-allowed' : 'pointer', opacity: isMarking ? 0.6 : 1, boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}
                          >{isMarking ? "⌛ VERIFYING..." : "✅ MARK ATTENDANCE"}</button>
                        </>
                      ) : <p style={{ fontSize: '13px', opacity: 0.5 }}>Attendance passcode not released yet.</p>}
                   </div>
                )}
             </div>

             <div className="roadmap-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
                {sortedDates.map((d, i) => (
                   <button key={d} onClick={() => setDay((i + 1).toString())}
                      style={{ aspectRatio: '1', borderRadius: '16px', border: 'none', fontSize: '14px', fontWeight: '900', cursor: 'pointer',
                        background: day === (i+1).toString() ? THEME.primary : (localAttendance?.[d]?.status === 'present' ? THEME.light : '#F7F7F7'),
                        color: day === (i+1).toString() ? 'white' : (localAttendance?.[d]?.status === 'present' ? THEME.primary : '#444'),
                        boxShadow: day === (i+1).toString() ? `0 8px 20px rgba(42, 18, 6, 0.2)` : 'none', position: 'relative'
                      }}
                   >
                      {i + 1}
                      {localAttendance?.[d]?.status === 'present' && <div style={{ position: 'absolute', top: '-5px', right: '-5px', background: THEME.primary, color: 'white', width: '16px', height: '16px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid white' }}><CheckIcon /></div>}
                   </button>
                ))}
             </div>
          </div>
        ) : (
          /* 🛡️ RENDER PHYSICAL VENUE PASS (PRESTIGE BROWN THEME) */
          <div className="physical-pass-view">
             <div className="pass-header" style={{ background: `linear-gradient(135deg, ${THEME.primary} 0%, #1a0a03 100%)`, padding: '30px 24px', borderRadius: '24px 24px 0 0', textAlign: 'center', color: 'white' }}>
                <h2 style={{ fontSize: '20px', fontWeight: '900', margin: '0 0 8px' }}>{event.name}</h2>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', fontSize: '11px', opacity: 0.7, fontWeight: '700' }}>
                   <span>{formattedDate}</span>
                   <span>{formattedTime}</span>
                </div>
             </div>
             
             <div style={{ padding: '24px' }}>
                <div className="wallet-tabs" style={{ display: 'flex', background: '#f5f5f5', padding: '4px', borderRadius: '14px', marginBottom: '24px' }}>
                   {['event', 'food', 'parking'].map(tab => (
                      (tab === 'event' || event.registration_data?.[`${tab}Choice`] || event.registration_data?.[`vehicleNo` || 'vehicleEntry']) && (
                         <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex: 1, padding: '12px', borderRadius: '10px', border: 'none', background: activeTab === tab ? 'white' : 'transparent', color: activeTab === tab ? THEME.primary : '#999', fontSize: '11px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                            <WalletIcon type={tab} /> {tab.toUpperCase()}
                         </button>
                      )
                   ))}
                </div>

                {activeTab === 'event' && (
                  <div className="mode-toggle" style={{ display: 'flex', gap: '10px', marginBottom: '24px', justifyContent: 'center' }}>
                     {['entry', 'exit'].map(m => (
                        <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: '12px', borderRadius: '14px', border: 'none', background: mode === m ? THEME.primary : '#f5f5f5', color: mode === m ? 'white' : THEME.primary, fontSize: '11px', fontWeight: '900', cursor: 'pointer' }}>{m.toUpperCase()}</button>
                     ))}
                  </div>
                )}

                {isQrDisabled ? (
                  <div className="manual-pass-wrapper" style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <div style={{
                      background: 'white',
                      padding: '24px 20px',
                      borderRadius: '24px',
                      border: '1.5px solid rgba(139, 90, 43, 0.2)',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '12px'
                    }}>
                      <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        background: 'rgba(139, 90, 43, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px'
                      }}>
                        🎟️
                      </div>
                      <div>
                        <span style={{
                          display: 'inline-block',
                          background: 'rgba(16, 185, 129, 0.12)',
                          color: '#059669',
                          padding: '4px 12px',
                          borderRadius: '20px',
                          fontSize: '11px',
                          fontWeight: '800',
                          letterSpacing: '0.5px',
                          marginBottom: '6px'
                        }}>
                          ● ENTRY CONFIRMED
                        </span>
                        <h3 style={{ margin: '4px 0 2px 0', fontSize: '18px', fontWeight: '900', color: THEME.primary }}>
                          {user.name}
                        </h3>
                        {user.roll_no && user.roll_no !== 'N/A' && (
                          <p style={{ margin: 0, fontSize: '12px', color: '#666', fontWeight: '600' }}>
                            ID / Roll: {user.roll_no}
                          </p>
                        )}
                      </div>

                      <div style={{
                        width: '100%',
                        background: '#FAF6F0',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        border: '1px dashed rgba(139, 90, 43, 0.3)',
                        fontSize: '12px',
                        color: '#78350F',
                        lineHeight: '1.5',
                        fontWeight: '600'
                      }}>
                        <p style={{ margin: '0 0 4px 0', fontWeight: '800', fontSize: '12px', color: THEME.primary }}>
                          REG ID: {(event.reg_id || event.id || '').toUpperCase()}
                        </p>
                        <span>🛡️ Direct Entry Pass • No QR scanning required at venue. Present this verified pass or your name at check-in.</span>
                      </div>
                    </div>
                    <p style={{ fontSize: '11px', opacity: 0.6, marginTop: '14px', fontWeight: '800', color: THEME.accent }}>
                      {activeTab.toUpperCase()} PASS • DIRECT ENTRY
                    </p>
                  </div>
                ) : (
                  <div className="qr-wrapper" style={{ textAlign: 'center', marginBottom: '24px' }}>
                     <div style={{ background: 'white', padding: '20px', borderRadius: '24px', border: '1px solid #eee', display: 'inline-block', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                        <QRCodeSVG value={qrValue} size={210} level="H" imageSettings={{ src: hubLogo, height: 45, width: 45, excavate: true }} />
                     </div>
                     <p style={{ fontSize: '11px', opacity: 0.5, marginTop: '16px', fontWeight: '800', color: THEME.accent }}>{activeTab.toUpperCase()} PASS • {mode.toUpperCase()}</p>
                  </div>
                )}

                <button className="save-pass-btn" onClick={handleSavePass} style={{ width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '18px', borderRadius: '18px', border: 'none', background: THEME.primary, color: 'white', fontWeight: '900', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 10px 20px rgba(42, 18, 6, 0.2)` }}>SAVE TO PHONE</button>
             </div>
          </div>
        )}

        <div className="dash-footer" style={{ padding: '20px 0', textAlign: 'center' }}>
           <p style={{ fontSize: '10px', opacity: 0.3, fontWeight: '800', color: THEME.primary }}>HUBVERSE PRESTIGE ENGINE • V14 • {formattedDate}</p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default QrModal;
