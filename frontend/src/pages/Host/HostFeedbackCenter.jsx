import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db } from '../../config/firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import './HostFeedbackCenter.css';

const Icon = ({ size = 16, className, style, children }) => (
  <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const StarIcon = (p) => <Icon {...p}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></Icon>;

// Enhanced CSS for feedback system
const KEY_STYLES = `
  .slot-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
  }
`;

const HostFeedbackCenter = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { handleBack } = useSmartBack();
  const [searchParams, setSearchParams] = useSearchParams();
  const [event, setEvent] = useState(null);
  // Deep-link support: /host/feedback/:eventId?view=analytics opens straight to Insights
  const [activeTab, setActiveTab] = useState(searchParams.get('view') === 'analytics' ? 'analytics' : 'config');

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'analytics' ? { view: 'analytics' } : {}, { replace: true });
  };
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, averages: {}, comments: [], distribution: {} });

  // Config State
  const [questions, setQuestions] = useState([]);
  const [togglingOpen, setTogglingOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const eventSnap = await getDoc(doc(db, "events", eventId));
        if (eventSnap.exists()) {
          const data = eventSnap.data();
          setEvent(data);
          const config = data.feedback_config || {};

          const activeQuestions = config.questions || [
            { id: 'q1', title: 'Session Quality', subtitle: 'How was the learning experience?', type: 'rating' },
            { id: 'q2', title: 'Management', subtitle: 'How was the coordination?', type: 'rating' }
          ];
          setQuestions(activeQuestions);
        }

        // Fetch Analytics without composite index requirements
        const feedbackSnap = await getDocs(query(
          collection(db, "event_feedback"),
          where("eventId", "==", eventId)
        ));

        const raw = feedbackSnap.docs.map(doc => doc.data());
        raw.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));

        const totals = {};
        const counts = {};
        const comments = [];
        const distribution = {};

        raw.forEach(f => {
          Object.entries(f.responses || {}).forEach(([qId, val]) => {
            if (typeof val === 'number') {
              totals[qId] = (totals[qId] || 0) + val;
              counts[qId] = (counts[qId] || 0) + 1;
              if (!distribution[qId]) distribution[qId] = { 1:0, 2:0, 3:0, 4:0, 5:0 };
              distribution[qId][val] = (distribution[qId][val] || 0) + 1;
            } else if (typeof val === 'string' && val.length > 2) {
              comments.push({ text: val, user: f.userName || "Anonymous", day: f.dayKey || "General" });
            }
          });
        });

        const averages = {};
        const qTitles = {};
        const qList = (eventSnap.exists() && eventSnap.data().feedback_config?.questions) || questions;
        qList.forEach(q => qTitles[q.id] = q.title);
        Object.keys(totals).forEach(qId => {
          averages[qId] = (totals[qId] / counts[qId]).toFixed(1);
        });

        setStats({ total: raw.length, averages, comments, qTitles, raw, distribution });
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [eventId]);

  const saveConfig = async () => {
    try {
      await updateDoc(doc(db, "events", eventId), {
        feedback_config: { questions }
      });
      alert("Configuration Saved!");
    } catch (err) {
      alert("Save failed!");
    }
  };

  // Single source of truth for whether attendees can submit feedback.
  // Writes the exact same `feedbackOpen` field the quick toggle on the
  // Manage Events list controls, so both surfaces always agree.
  const toggleFeedbackOpen = async () => {
    const next = !event?.feedbackOpen;
    setTogglingOpen(true);
    try {
      await updateDoc(doc(db, "events", eventId), { feedbackOpen: next });
      setEvent(prev => ({ ...prev, feedbackOpen: next }));
    } catch (err) {
      alert("Failed to update feedback status.");
    }
    setTogglingOpen(false);
  };

  const copyFeedbackLink = () => {
    const baseUrl = window.location.origin;
    const url = `${baseUrl}/feedback/${eventId}`;
    navigator.clipboard.writeText(url);
    alert("Link copied!");
  };

  const addQuestion = () => {
    setQuestions([...questions, { 
      id: `q_${Date.now()}`, 
      title: 'New Metric', 
      subtitle: 'Ask about a specific aspect...', 
      type: 'rating' 
    }]);
  };

  const handleExportCSV = () => {
    if (!stats.raw || stats.raw.length === 0) {
      alert("No feedback submissions available to export.");
      return;
    }
    const headers = ["Attendee", "Day", "Timestamp", ...questions.map(q => q.title)];
    const rows = stats.raw.map(r => {
      const dateStr = r.timestamp?.seconds ? new Date(r.timestamp.seconds * 1000).toLocaleString() : "N/A";
      const qValues = questions.map(q => {
        const val = r.responses?.[q.id] || "";
        return `"${String(val).replace(/"/g, '""')}"`;
      });
      return [`"${(r.userName || 'Anonymous').replace(/"/g, '""')}"`, `"${r.dayKey || 'General'}"`, `"${dateStr}"`, ...qValues].join(",");
    });
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${(event?.title || 'Event').replace(/[^a-z0-9]/gi, '_')}_Feedback_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    if (!stats.raw || stats.raw.length === 0) {
      alert("No feedback submissions available to export.");
      return;
    }
    try {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text(`${event?.title || 'Event'} - Feedback Report`, 14, 20);
      doc.setFontSize(11);
      doc.text(`Total Submissions: ${stats.total}`, 14, 28);
      
      let startY = 36;
      if (Object.keys(stats.averages).length > 0) {
        doc.text("Average Metric Scores:", 14, startY);
        startY += 6;
        Object.entries(stats.averages).forEach(([qId, avg]) => {
          doc.text(`• ${stats.qTitles[qId] || qId}: ${avg} / 5.0`, 18, startY);
          startY += 6;
        });
        startY += 4;
      }

      const tableHeaders = [["Attendee", "Day", ...questions.map(q => q.title)]];
      const tableRows = stats.raw.map(r => [
        r.userName || "Anonymous",
        r.dayKey || "General",
        ...questions.map(q => r.responses?.[q.id] || "—")
      ]);

      autoTable(doc, {
        head: tableHeaders,
        body: tableRows,
        startY: startY,
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [74, 44, 26] }
      });

      doc.save(`${(event?.title || 'Event').replace(/[^a-z0-9]/gi, '_')}_Feedback_Report.pdf`);
    } catch (err) {
      console.error("PDF Export error:", err);
      alert("Failed to generate PDF report.");
    }
  };

  if (loading) return <div className="feedback-center-loading">Syncing Intelligence...</div>;

  return (
    <div className="feedback-center-page">
      <style>{KEY_STYLES}</style>
      <header className="center-header">
        <div className="header-left">
          <button className="tab-btn" onClick={() => handleBack()} style={{ marginRight: '10px' }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m15 18-6-6 6-6"/></svg></button>
          <div className="header-text">
            <h1>Feedback Intelligence</h1>
            <p>{event?.title} • {activeTab === 'config' ? 'Setup Builder' : 'Intelligence Dashboard'}</p>
          </div>
        </div>
        <div className="header-actions">
          <button className={`tab-btn ${activeTab === 'config' ? 'active' : ''}`} onClick={() => switchTab('config')}>Setup Builder</button>
          <button className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => switchTab('analytics')}>Performance Analysis</button>
          <button className="save-btn" onClick={saveConfig}>Sync Changes</button>
        </div>
      </header>

      <main className="center-content">
        <AnimatePresence mode="wait">
          {activeTab === 'config' ? (
            <motion.section 
              key="config"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="config-grid"
            >
              <div className="config-card slots-card">
                <h3>Feedback Status</h3>
                <p className="card-hint">
                  This is the same switch as "Feedback" on the Manage Events list —
                  toggling it here or there updates the same setting instantly.
                </p>
                <div className={`slot-item ${event?.feedbackOpen ? 'active' : ''}`}>
                  <div className="slot-info">
                    <strong>{event?.feedbackOpen ? 'Open to attendees' : 'Closed'}</strong>
                    <span>{event?.feedbackOpen ? 'Attendees can submit feedback now' : 'Attendees are blocked from the form'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <label className="switch">
                      <input
                        type="checkbox"
                        checked={!!event?.feedbackOpen}
                        disabled={togglingOpen}
                        onChange={toggleFeedbackOpen}
                      />
                      <span className="slider round"></span>
                    </label>
                    <button
                      className="copy-link-btn"
                      onClick={copyFeedbackLink}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px' }}
                      title="Copy feedback link"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    </button>
                  </div>
                </div>
              </div>

              <div className="config-card questions-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                  <h3>Dynamic Form Builder</h3>
                  <button className="save-btn" onClick={addQuestion} style={{ background: '#1a1a1a', boxShadow: 'none', color: 'white' }}>+ Add Metric</button>
                </div>
                <div className="questions-list">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="q-editor-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
                        <select 
                          value={q.type} 
                          onChange={(e) => {
                            const newQ = [...questions];
                            newQ[idx].type = e.target.value;
                            setQuestions(newQ);
                          }}
                          style={{ border: 'none', background: 'rgba(74, 44, 26, 0.05)', padding: '10px 16px', borderRadius: '12px', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', color: '#4A2C1A' }}
                        >
                          <option value="rating">Emoji Rating</option>
                          <option value="text">Comment Box</option>
                        </select>
                        <button onClick={() => setQuestions(questions.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.2, fontSize: '20px' }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                      </div>
                      
                      <div className="floating-input-group">
                        <label>Title</label>
                        <input 
                          type="text" 
                          value={q.title} 
                          onChange={(e) => {
                            const newQ = [...questions];
                            newQ[idx].title = e.target.value;
                            setQuestions(newQ);
                          }}
                          placeholder="e.g. Session Clarity"
                        />
                      </div>

                      <div className="floating-input-group">
                        <label>Subtitle</label>
                        <input 
                          type="text" 
                          value={q.subtitle} 
                          onChange={(e) => {
                            const newQ = [...questions];
                            newQ[idx].subtitle = e.target.value;
                            setQuestions(newQ);
                          }}
                          placeholder="Short description for students..."
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="live-preview-pane">
                <div className="preview-header">Live Attendee Preview</div>
                <div className="mock-phone-screen">
                  <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                    <div style={{ width: '48px', height: '5px', background: 'rgba(0,0,0,0.1)', borderRadius: '10px', margin: '0 auto 24px' }}></div>
                    <div style={{ fontSize: '15px', fontWeight: '900', color: '#4A2C1A' }}>{event?.title}</div>
                  </div>
                  {questions.map((q, i) => (
                    <div key={i} className="mock-preview-item">
                      <h4>{q.title || "Untitled Metric"}</h4>
                      <p>{q.subtitle}</p>
                      <div className="mock-rating-grid">
                        {[1,2,3,4,5].map(n => <div key={n} className="mock-dot"></div>)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.section>
          ) : (
            <motion.section 
              key="analytics"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="analytics-view"
            >
              <div className="ai-insights-card">
                <h3>AI Intelligence Summary</h3>
                <div className="insight-grid">
                  {stats.total === 0 ? (
                    <>
                      <div className="insight-chip">⏳ No feedback submissions recorded for this event yet.</div>
                      <div className="insight-chip">📢 Share the feedback link above with attendees to gather live insights.</div>
                      <div className="insight-chip">{event?.feedbackOpen ? "🟢 Feedback form is OPEN and ready to accept responses." : "🔴 Feedback form is currently CLOSED (enable switch in Setup Builder)."}</div>
                    </>
                  ) : (
                    <>
                      <div className="insight-chip">📊 Total of {stats.total} feedback response(s) logged across sessions.</div>
                      {Object.keys(stats.averages).length > 0 && (
                        <>
                          <div className="insight-chip">⭐ Top-performing metric: {(() => {
                            const sorted = Object.entries(stats.averages).sort((a,b)=>Number(b[1])-Number(a[1]));
                            return sorted[0] ? `${stats.qTitles[sorted[0][0]] || 'Rating'} (${sorted[0][1]}/5.0)` : 'N/A';
                          })()}</div>
                          <div className="insight-chip">🎯 Average satisfaction rating across metrics is {(() => {
                            const vals = Object.values(stats.averages).map(Number);
                            const avg = vals.length > 0 ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
                            return Math.round((avg/5)*100);
                          })()}%.</div>
                        </>
                      )}
                      {stats.comments.length > 0 && (
                        <div className="insight-chip">💬 Attendee Highlight: "{stats.comments[0].text.length > 60 ? stats.comments[0].text.slice(0, 60)+'...' : stats.comments[0].text}" — {stats.comments[0].user}</div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="stats-hero">
                <div className="stat-box">
                  <span className="lbl">Total Submissions</span>
                  <span className="val">{stats.total}</span>
                </div>
                {Object.entries(stats.averages).map(([qId, avg]) => (
                  <div key={qId} className="stat-box">
                    <span className="lbl">{stats.qTitles[qId] || "Global Average"}</span>
                    <span className="val">{avg}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: '32px' }}>
                <div className="config-card" style={{ padding: '40px' }}>
                  <h3>Student Voice</h3>
                  <div style={{ marginTop: '24px' }}>
                    {stats.comments.length > 0 ? stats.comments.map((c, i) => (
                      <div key={i} className="comment-bubble">
                        <div style={{ fontSize: '11px', fontWeight: '900', opacity: 0.5, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          <strong>{c.user}</strong> • <span>{c.day}</span>
                        </div>
                        <p style={{ margin: 0, fontWeight: '700', fontSize: '15px', lineHeight: 1.6 }}>{c.text}</p>
                      </div>
                    )) : <p className="empty-msg">Waiting for qualitative feedback...</p>}
                  </div>
                </div>

                <div className="rating-dist-card">
                  <h3>Rating Spread</h3>
                  <p className="card-hint">Aggregated distribution across all metrics</p>
                  <div style={{ marginTop: '32px' }}>
                    {[5,4,3,2,1].map(star => {
                      const count = Object.values(stats.distribution).reduce((acc, d) => acc + (d[star] || 0), 0);
                      const totalRatings = Object.values(stats.distribution).reduce((acc, d) => acc + Object.values(d).reduce((a, b) => a + b, 0), 0);
                      const pct = totalRatings > 0 ? (count / totalRatings) * 100 : 0;
                      return (
                        <div key={star} className="dist-row">
                          <span style={{ fontSize: '12px', fontWeight: '900', width: '30px' }}>{star}</span>
                          <div className="dist-bar-bg">
                            <div className="dist-bar-fill" style={{ width: `${pct}%` }}></div>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: '900', opacity: 0.5, width: '40px', textAlign: 'right' }}>{Math.round(pct)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="raw-data-section config-card" style={{ padding: '40px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                  <h3>Participation Log</h3>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button className="tab-btn" onClick={handleExportCSV} style={{ fontSize: '11px', background: '#f8f9fa', color: '#4A2C1A', borderColor: '#EEE' }}>Export CSV</button>
                    <button className="tab-btn" onClick={handleExportPDF} style={{ fontSize: '11px', background: '#f8f9fa', color: '#4A2C1A', borderColor: '#EEE' }}>Full PDF Report</button>
                  </div>
                </div>
                <div className="table-responsive">
                  <table className="responses-table">
                    <thead>
                      <tr>
                        <th>Attendee</th>
                        <th>Day</th>
                        {questions.map(q => <th key={q.id}>{q.title}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {stats.raw?.length > 0 ? stats.raw.map((r, i) => (
                        <tr key={i}>
                          <td><strong>{r.userName}</strong></td>
                          <td>{r.dayKey}</td>
                          {questions.map(q => (
                            <td key={q.id}>
                              {typeof r.responses[q.id] === 'string' && r.responses[q.id].startsWith('http') ? (
                                <a href={r.responses[q.id]} target="_blank" rel="noreferrer" className="view-file-link">View</a>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontWeight: '900', fontSize: '15px' }}>{r.responses[q.id] || "—"}</span>
                                  {q.type === 'rating' && r.responses[q.id] ? <StarIcon size={13} style={{ fill: '#B69575', color: '#B69575' }} /> : ""}
                                </div>
                              )}
                            </td>
                          ))}
                        </tr>
                      )) : (
                        <tr>
                          <td colSpan={questions.length + 2} className="empty-msg">Listening for responses...</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default HostFeedbackCenter;