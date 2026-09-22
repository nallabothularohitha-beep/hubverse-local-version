import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db } from '../../config/firebase';
import { doc, getDoc, updateDoc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import './HostFeedbackCenter.css'; 

const ATTENDANCE_THEME = `
  :root {
    --att-brown: #2a1206;
    --att-light: #FDF5E6;
    --att-accent: #8B5A2B;
  }

  .attendance-page {
    background: #fdf8f4;
    min-height: 100vh;
    font-family: 'Inter', sans-serif;
  }

  .glass-header {
    background: rgba(42, 18, 6, 0.95);
    backdrop-filter: blur(12px);
    padding: 20px 40px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: sticky;
    top: 0;
    z-index: 100;
    color: white;
    box-shadow: 0 4px 30px rgba(0, 0, 0, 0.15);
    border-bottom: 1px solid rgba(139, 90, 43, 0.2);
  }

  .back-btn-modern {
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.15);
    color: white;
    padding: 8px 16px;
    border-radius: 12px;
    cursor: pointer;
    font-weight: 700;
    transition: all 0.2s;
    font-size: 11px;
    letter-spacing: 1px;
  }

  .back-btn-modern:hover {
    background: rgba(255,255,255,0.15);
    transform: translateX(-4px);
  }

  .sync-btn-glow {
    background: #8B5A2B;
    color: white;
    border: none;
    padding: 12px 28px;
    border-radius: 14px;
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.08em;
    cursor: pointer;
    box-shadow: 0 8px 20px rgba(139, 90, 43, 0.3);
    transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    text-transform: uppercase;
  }

  .sync-btn-glow:hover {
    transform: scale(1.03) translateY(-2px);
    box-shadow: 0 12px 30px rgba(139, 90, 43, 0.5);
    background: #a6723d;
  }

  .attendance-grid {
    display: grid;
    grid-template-columns: 380px 1fr;
    gap: 30px;
    padding: 30px 40px;
  }

  .settings-sidebar {
    height: calc(100vh - 140px);
    overflow-y: auto;
    padding-right: 10px;
  }

  .settings-sidebar::-webkit-scrollbar {
    width: 6px;
  }
  .settings-sidebar::-webkit-scrollbar-thumb {
    background: rgba(42, 18, 6, 0.1);
    border-radius: 10px;
  }

  .key-card-modern {
    background: white;
    border-radius: 20px;
    padding: 20px;
    margin-bottom: 15px;
    border: 1px solid rgba(139, 90, 43, 0.1);
    box-shadow: 0 4px 15px rgba(0,0,0,0.03);
    transition: all 0.3s ease;
  }

  .key-card-modern:hover {
    transform: translateY(-4px);
    box-shadow: 0 12px 24px rgba(42, 18, 6, 0.08);
  }

  .key-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 15px;
  }

  .day-badge-modern {
    background: var(--att-light);
    color: var(--att-accent);
    font-weight: 900;
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 8px;
    text-transform: uppercase;
  }

  .modern-input-wrapper {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .att-input {
    flex: 1;
    border: 2px solid #F0F0F0;
    border-radius: 12px;
    padding: 10px 14px;
    font-size: 14px;
    font-weight: 700;
    color: var(--att-brown);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    transition: all 0.2s;
  }

  .att-input:focus {
    outline: none;
    border-color: var(--att-accent);
    background: #fdf8f4;
  }

  .ledger-container {
    background: white;
    border-radius: 24px;
    padding: 30px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.03);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .ledger-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 25px;
  }

  .ledger-table-wrapper {
    overflow-x: auto;
    flex: 1;
  }

  .modern-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0 8px;
  }

  .modern-table th {
    text-align: center;
    padding: 12px;
    font-size: 10px;
    font-weight: 900;
    text-transform: uppercase;
    color: #999;
    letter-spacing: 0.1em;
    position: sticky;
    top: 0;
    background: white;
  }

  .modern-table th:first-child {
    text-align: left;
    min-width: 200px;
    position: sticky;
    left: 0;
    z-index: 10;
    background: white;
  }

  .modern-table td {
    padding: 15px 12px;
    background: #fafafa;
    transition: all 0.2s;
  }

  .modern-table tr:hover td {
    background: #fdf5e6;
  }

  .modern-table td:first-child {
    border-radius: 12px 0 0 12px;
    font-weight: 700;
    color: var(--att-brown);
    position: sticky;
    left: 0;
    z-index: 10;
    background: #fdfdfd;
    box-shadow: 4px 0 10px rgba(0,0,0,0.02);
  }

  .modern-table td:last-child {
    border-radius: 0 12px 12px 0;
  }

  .presence-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    margin: 0 auto;
    background: #EEE;
  }

  .presence-dot.present {
    background: var(--att-accent);
    box-shadow: 0 0 10px rgba(139, 90, 43, 0.4);
    transform: scale(1.2);
  }

  .search-box-modern {
    background: #f5f5f5;
    border: none;
    border-radius: 12px;
    padding: 10px 20px;
    font-size: 13px;
    width: 250px;
    transition: all 0.3s;
  }

  .search-box-modern:focus {
    outline: none;
    width: 300px;
    background: white;
    box-shadow: 0 4px 15px rgba(0,0,0,0.05);
  }
`;

import DataCipher from '../../utils/DataCipher';

const HostAttendanceCenter = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { handleBack } = useSmartBack();
  const [event, setEvent] = useState(null);
  const [slots, setSlots] = useState({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [attendees, setAttendees] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const eventSnap = await getDoc(doc(db, "events", eventId));
        if (eventSnap.exists()) {
          const data = eventSnap.data();
          setEvent(data);
          
          let existingSlots = data.feedback_config?.slots || {};
          
          // --- ROBUST AUTO-GENERATION LOGIC ---
          const startVal = data.start_date || data.startDate || data.date;
          const endVal = data.end_date || data.endDate;

          if (startVal && endVal) {
            const getMillis = (d) => {
              if (!d) return null;
              if (d.seconds) return d.seconds * 1000;
              if (typeof d.toDate === 'function') return d.toDate().getTime();
              return new Date(d).getTime();
            };
            
            const start = getMillis(startVal);
            const end = getMillis(endVal);
            
            if (start && end) {
              const msPerDay = 1000 * 60 * 60 * 24;
              const sDate = new Date(start); sDate.setHours(0,0,0,0);
              const eDate = new Date(end); eDate.setHours(0,0,0,0);
              
              const daysCount = Math.max(1, Math.ceil((eDate.getTime() - sDate.getTime()) / msPerDay) + 1);
              
              const newSlots = { ...existingSlots };
              let changed = false;
              
              const generateKey = () => {
                const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
                let code = '';
                for(let i=0; i<6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
                return code;
              };

              for (let i = 0; i < daysCount; i++) {
                const curr = new Date(sDate.getTime() + (i * msPerDay));
                const key = curr.toISOString().split('T')[0];
                if (!newSlots[key]) {
                  newSlots[key] = {
                    enabled: true,
                    label: `Day ${i + 1}`,
                    secretKey: generateKey()
                  };
                  changed = true;
                } else if (!newSlots[key].secretKey) {
                  newSlots[key].secretKey = generateKey();
                  changed = true;
                }
              }
              if (changed) existingSlots = newSlots;
            }
          }
          
          setSlots(existingSlots);
        }

        const q = query(collection(db, "registrations"), where("eventId", "==", eventId));
        const unsubscribe = onSnapshot(q, async (snap) => {
          const rawList = snap.docs
            .map(d => ({ 
              id: d.id, 
              ...d.data(),
              userName: d.data().userName || "Student"
            }))
            .filter(a => a.email && a.email.trim() !== "");

          // --- BATCH DECRYPTION ---
          const namesToDecrypt = rawList.map(a => a.userName).filter(n => n && n.includes(':'));
          if (namesToDecrypt.length > 0) {
            await DataCipher.decryptBatch(namesToDecrypt);
          }

          const decryptedList = rawList.map(a => ({
            ...a,
            userName: DataCipher._cache.get(a.userName) || a.userName
          }));

          setAttendees(decryptedList);
          setLoading(false);
        });

        return () => unsubscribe();
      } catch (err) {
        console.error("Attendance Fetch Error:", err);
        setLoading(false);
      }
    };

    fetchData();
  }, [eventId]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await updateDoc(doc(db, "events", eventId), {
        "feedback_config.slots": slots
      });
      alert("Attendance Protocol Synchronized.");
    } catch (err) {
      alert("Sync Failure.");
    } finally {
      setSyncing(false);
    }
  };

  const filteredAttendees = attendees.filter(a => 
    a.userName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    a.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedSlotKeys = Object.keys(slots).sort((a, b) => new Date(a) - new Date(b));

  if (loading) return <div className="loading-screen">Encrypting Ledger...</div>;

  return (
    <div className="attendance-page">
      <style>{ATTENDANCE_THEME}</style>
      
      <header className="glass-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <button className="back-btn-modern" onClick={() => handleBack()} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            BACK
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900 }}>ATTENDANCE COMMAND</h2>
            <p style={{ margin: 0, fontSize: '10px', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{event?.title}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '15px' }}>
          <button className="back-btn-modern" style={{ borderColor: '#8B5A2B', color: '#8B5A2B', background: 'rgba(139, 90, 43, 0.1)' }} onClick={() => {
            const newSlots = { ...slots };
            let changed = false;
            const generateKey = () => {
              const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
              let code = '';
              for(let i=0; i<6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
              return code;
            };
            Object.keys(newSlots).forEach(key => {
              if (!newSlots[key].secretKey) {
                newSlots[key] = { ...newSlots[key], secretKey: generateKey() };
                changed = true;
              }
            });
            if (changed) setSlots(newSlots);
          }}>
            AUTO-FILL KEYS
          </button>
          <button className="back-btn-modern" style={{ borderColor: '#2a1206', color: '#2a1206', background: 'transparent' }} onClick={() => {
            let output = "Day | Date | Passcode\n--------------------------------\n";
            Object.keys(slots).sort((a,b) => new Date(a) - new Date(b)).forEach((date, i) => {
               const d = new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
               const key = slots[date].secretKey || "NO KEY";
               output += `Day ${i + 1} | ${d} | ${key}\n`;
            });
            const blob = new Blob([output], { type: 'text/plain' });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = `Attendance_Keys_${event?.title || 'Event'}.txt`;
            link.click();
          }}>
            EXPORT KEYS
          </button>
          <button className="sync-btn-glow" onClick={handleSync} disabled={syncing}>
            {syncing ? "SYNCHRONIZING..." : "SYNC CHANGES"}
          </button>
        </div>
      </header>

      <main className="attendance-grid">
        <div className="settings-sidebar">
          <h3 style={{ fontSize: '14px', fontWeight: 900, marginBottom: '20px', color: '#666' }}>DAILY PROTOCOLS</h3>
          {sortedSlotKeys.map((date, idx) => {
            const slot = slots[date];
            return (
              <motion.div 
                key={date} 
                className="key-card-modern"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <div className="key-card-header">
                  <div className="day-badge-modern">Day {idx + 1}</div>
                  <div style={{ fontSize: '11px', opacity: 0.5, fontWeight: 700 }}>{new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                </div>
                <div className="modern-input-wrapper">
                  <input 
                    type="text" 
                    placeholder="SECRET KEY" 
                    className="att-input"
                    value={slot.secretKey || ''}
                    onChange={(e) => setSlots({
                      ...slots,
                      [date]: { ...slot, secretKey: e.target.value.toUpperCase() }
                    })}
                  />
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={slot.enabled} 
                      onChange={() => setSlots({
                        ...slots,
                        [date]: { ...slot, enabled: !slot.enabled }
                      })}
                    />
                    <span className="slider round"></span>
                  </label>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="ledger-container">
          <div className="ledger-header">
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900 }}>PARTICIPATION LEDGER</h3>
              <p style={{ margin: 0, fontSize: '12px', opacity: 0.5 }}>Real-time check-in stream for {attendees.length} members</p>
            </div>
            
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <button 
                className="back-btn-modern" 
                style={{ color: '#2a1206', borderColor: '#2a1206', background: 'transparent' }}
                onClick={async () => {
                  try {
                    const html2canvas = (await import('html2canvas')).default;
                    const { jsPDF } = await import('jspdf');
                    const ledger = document.querySelector('.ledger-container');
                    const canvas = await html2canvas(ledger, { scale: 2, useCORS: true, backgroundColor: '#FFFDFC' });
                    const imgData = canvas.toDataURL('image/png');
                    const pdf = new jsPDF('l', 'mm', 'a4');
                    const imgProps = pdf.getImageProperties(imgData);
                    const pdfWidth = pdf.internal.pageSize.getWidth();
                    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
                    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
                    pdf.save(`Attendance_Report_${event?.title}.pdf`);
                  } catch (err) { alert("PDF Generation Failed"); }
                }}
              >
                DOWNLOAD PDF
              </button>

              <button 
                className="back-btn-modern" 
                style={{ color: '#8B5A2B', borderColor: '#8B5A2B', background: 'transparent' }}
                onClick={() => {
                  try {
                    const headers = ["Identity", "Email", ...sortedSlotKeys.map((_, i) => `Day ${i+1}`)];
                    const rows = attendees.map(a => [
                      a.userName,
                      a.email || 'N/A',
                      ...sortedSlotKeys.map(d => a.dailyAttendance?.[d]?.status === 'present' ? 'PRESENT' : 'ABSENT')
                    ]);
                    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].map(e => e.join(",")).join("\n");
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement("a");
                    link.setAttribute("href", encodedUri);
                    link.setAttribute("download", `Attendance_Ledger_${event?.title}.csv`);
                    document.body.appendChild(link);
                    link.click();
                  } catch (err) { alert("Excel Export Failed"); }
                }}
              >
                EXPORT EXCEL
              </button>

              <input 
                type="text" 
                placeholder="Search..." 
                className="search-box-modern"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="ledger-table-wrapper">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Identity</th>
                  {sortedSlotKeys.map((_, i) => (
                    <th key={i}>D{i+1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {filteredAttendees.map((att, idx) => (
                    <motion.tr 
                      key={att.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.03, 1) }}
                    >
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span>{att.userName}</span>
                          <span style={{ fontSize: '9px', opacity: 0.4, fontWeight: 400 }}>{att.email || 'N/A'}</span>
                        </div>
                      </td>
                      {sortedSlotKeys.map(date => (
                        <td key={date}>
                          <div className={`presence-dot ${att.dailyAttendance?.[date]?.status === 'present' ? 'present' : ''}`} />
                        </td>
                      ))}
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HostAttendanceCenter;