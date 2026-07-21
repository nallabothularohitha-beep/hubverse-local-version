import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../../config/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import './UserFeedbackPage.css';

const EMOJIS = ["😠", "🙁", "😐", "🙂", "🤩"];
const LABELS = ["Poor", "Fair", "Good", "Very Good", "Excellent"];

const UserFeedbackPage = () => {
  const { eventId, dayKey } = useParams();
  const navigate = useNavigate();
  
  const [event, setEvent] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const eventSnap = await getDoc(doc(db, "events", eventId));
        if (eventSnap.exists()) {
          const data = eventSnap.data();
          setEvent(data);
          const config = data.feedback_config || {};

          // Gate on the single admin-facing "Feedback" toggle (event.feedbackOpen).
          // This is the exact same flag the host flips from the Manage Events
          // list, so what the host sees there is what actually controls this page.
          if (!data.feedbackOpen) {
            alert("Feedback is not open for this event yet.");
            navigate('/');
            return;
          }

          setQuestions(config.questions || [
            { id: 'quality', title: 'Overall Experience', subtitle: 'How was the session today?', type: 'rating' }
          ]);
        }
      } catch (err) {
        console.error("Config fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, [eventId, dayKey]);

  const handleNext = () => {
    if (currentStep < questions.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      submitFeedback();
    }
  };

  const submitFeedback = async () => {
    const uid = auth.currentUser?.uid || "anon_" + Date.now();
    const effectiveDayKey = dayKey || "general";
    
    setSubmitting(true);
    try {
      const feedbackId = `${uid}_${eventId}_${effectiveDayKey}`;
      const docRef = doc(db, "event_feedback", feedbackId);
      
      // 🛡️ ADVERSARIAL FIX: Explicitly check for duplicates to avoid confusing error messages
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        alert(`You have already submitted feedback for the ${effectiveDayKey} session!`);
        setSubmitting(false);
        return;
      }

      await setDoc(docRef, {
        uid,
        eventId: eventId || "",
        hostUid: event?.hostUid || event?.hostId || "",
        eventTitle: event?.title || "Unknown Event",
        dayKey: effectiveDayKey,
        userName: auth.currentUser?.displayName || "Anonymous Attendee",
        responses: answers || {},
        timestamp: serverTimestamp()
      });

      setSubmitted(true);
    } catch (err) {
      console.error("Submission error:", err);
      alert(`Submission failed: ${err?.message || "Please check your network connection."}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="feedback-loader">Syncing Survey...</div>;

  const currentQuestion = questions[currentStep];
  const answeredCount = questions.filter(q => {
    const ans = answers[q.id];
    if (typeof ans === 'number') return true;
    return ans && ans.toString().trim() !== "";
  }).length;
  
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  return (
    <div className="feedback-portal">
      <div className="portal-container">
        <header className="portal-header">
          <div className="portal-header-left">
            <div className="event-label">{event?.title}</div>
            <div className="event-date-sub">
              {event?.event_date ? new Date(event.event_date).toLocaleDateString('en-US', { 
                month: 'long', day: 'numeric', year: 'numeric' 
              }) : "Session Feedback"}
            </div>
          </div>
          <div className="portal-header-right">
            <div className="survey-type-badge">Event Feedback</div>
            <div className="progress-visual-container">
              <div className="progress-line-bg">
                <div className="progress-line-fill" style={{ width: `${progress}%` }}></div>
              </div>
              <div className="progress-text">Progress: {Math.round(progress)}%</div>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {!submitted ? (
            <motion.div 
              className="survey-list-container"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="questions-list-wrapper">
                {questions.map((q, idx) => (
                  <div key={q.id} className="survey-question-item">
                    <div className="q-number-circle">{idx + 1}</div>
                    <div className="q-content">
                      <h2>{q.title}</h2>
                      <p className="subtitle">{q.subtitle}</p>

                      {q.type === 'rating' ? (
                        <div className="rating-selector-list">
                          {EMOJIS.map((emoji, eIdx) => (
                            <button 
                              key={eIdx}
                              className={`rating-btn-mini ${answers[q.id] === (eIdx + 1) ? 'active' : ''}`}
                              onClick={() => setAnswers({ ...answers, [q.id]: eIdx + 1 })}
                            >
                              <div className="emoji-container">
                                <span className="emoji">{emoji}</span>
                              </div>
                              <span className="label">{LABELS[eIdx]}</span>
                              {answers[q.id] === (eIdx + 1) && (
                                <motion.div 
                                  initial={{ scale: 0 }}
                                  animate={{ scale: 1 }}
                                  style={{ 
                                    position: 'absolute', top: '8px', right: '8px',
                                    background: '#EAD9C5', color: '#4A2C1A', borderRadius: '50%',
                                    width: '20px', height: '20px', display: 'flex', 
                                    alignItems: 'center', justifyContent: 'center', fontSize: '10px',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                                  }}
                                >
                                  ✓
                                </motion.div>
                              )}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-input-list">
                          <textarea 
                            placeholder="Tell us what you liked or what can be improved..."
                            value={answers[q.id] || ""}
                            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="final-submit-row">
                <button 
                  className="primary-btn-large" 
                  onClick={submitFeedback}
                  disabled={submitting}
                >
                  {submitting ? "Syncing..." : "Submit Feedback"}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              className="success-view"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <motion.div 
                className="confetti-icon"
                animate={{ 
                  rotate: [0, 10, -10, 0],
                  scale: [1, 1.1, 1]
                }}
                transition={{ repeat: Infinity, duration: 3 }}
              >
                ✨
              </motion.div>
              <h1>Thank You!</h1>
              <p>Your feedback for <strong>{event?.title}</strong> has been recorded. Your voice helps us build a better Hubverse.</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '20px' }}>
                <button className="home-btn" onClick={() => navigate('/')}>Done</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default UserFeedbackPage;
