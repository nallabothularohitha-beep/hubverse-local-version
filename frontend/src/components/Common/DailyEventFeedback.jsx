import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from '../../config/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import "./DailyEventFeedback.css";

const EMOJIS = ["😠", "🙁", "😐", "🙂", "🤩"];

const DailyEventFeedback = ({ isOpen, onClose, eventId, eventTitle, dayKey }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [questions, setQuestions] = useState([
    { id: 'quality', title: 'Event Quality', subtitle: 'How was the execution today?', type: 'rating' },
    { id: 'management', title: 'Management', subtitle: 'Was the coordination effective?', type: 'rating' },
    { id: 'content', title: 'Sessions & Content', subtitle: 'How useful were the sessions?', type: 'rating' },
    { id: 'comment', title: 'Final Thoughts', subtitle: 'Anything else to share?', type: 'text' }
  ]);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Load custom questions if available
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const eventSnap = await getDoc(doc(db, "events", eventId));
        if (eventSnap.exists()) {
          const config = eventSnap.data().feedback_config;
          if (config?.questions?.length > 0) {
            setQuestions(config.questions);
          }
        }
      } catch (err) {
        console.warn("Using default questions:", err);
      }
    };
    if (isOpen) fetchQuestions();
  }, [isOpen, eventId]);

  const handleRating = (questionId, value) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
    setTimeout(() => {
      if (currentStep < questions.length - 1) {
        setCurrentStep(prev => prev + 1);
      }
    }, 400);
  };

  const handleCommentChange = (e) => {
    setAnswers(prev => ({ ...prev, comment: e.target.value }));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error("Authentication required");

      const feedbackId = `${uid}_${eventId}_${dayKey}`;
      const docRef = doc(db, "event_feedback", feedbackId);

      // 🛡️ ADVERSARIAL FIX: Explicit check to prevent confusing permission errors
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        alert(`You have already submitted feedback for the ${dayKey} session!`);
        setSubmitting(false);
        return;
      }

      await setDoc(docRef, {
        uid,
        eventId,
        eventTitle,
        dayKey,
        userName: auth.currentUser.displayName || "Anonymous",
        responses: answers,
        timestamp: serverTimestamp()
      });

      setSubmitted(true);
      setTimeout(() => {
        onClose();
        setCurrentStep(0);
        setAnswers({});
        setSubmitted(false);
      }, 3000);
    } catch (error) {
      console.error("Feedback error:", error);
      alert("Submission failed due to a connection or permission issue. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const currentQuestion = questions[currentStep];
  const progress = ((currentStep + 1) / questions.length) * 100;

  return (
    <div className="feedback-modal-overlay">
      <motion.div 
        className="feedback-card"
        initial={{ y: 50, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 50, opacity: 0, scale: 0.95 }}
      >
        <div className="feedback-header">
          <div className="progress-bar-container">
            <motion.div 
              className="progress-bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
            />
          </div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <AnimatePresence mode="wait">
          {!submitted ? (
            <motion.div 
              key={currentStep}
              className="question-container"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {currentQuestion && (
                <>
                  <span className="step-badge">Step {currentStep + 1} of {questions.length}</span>
                  <h2>{currentQuestion.title}</h2>
                  <p>{currentQuestion.subtitle}</p>
                </>
              )}

              {currentQuestion.type === 'rating' ? (
                <div className="emoji-grid">
                  {EMOJIS.map((emoji, idx) => {
                    const score = idx + 1;
                    const isActive = answers[currentQuestion.id] === score;
                    return (
                      <button 
                        key={idx}
                        className={`emoji-btn ${isActive ? 'active' : ''}`}
                        onClick={() => handleRating(currentQuestion.id, score)}
                      >
                        <span className="emoji-icon">{emoji}</span>
                        <span className="emoji-label">{['Poor', 'Fair', 'Good', 'Great', 'Epic'][idx]}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-feedback-container">
                  <textarea 
                    placeholder="Your message..."
                    value={answers.comment || ""}
                    onChange={handleCommentChange}
                  />
                  <button 
                    className="submit-btn"
                    onClick={handleSubmit}
                    disabled={submitting}
                  >
                    {submitting ? "Sending..." : "Complete Submission"}
                  </button>
                </div>
              )}

              {currentStep > 0 && (
                <button className="back-link" onClick={() => setCurrentStep(prev => prev - 1)}>
                  ← Previous Question
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div 
              className="success-container"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <div className="success-icon">✨</div>
              <h2>Day Sync'd!</h2>
              <p>Your feedback has been recorded. See you tomorrow!</p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default DailyEventFeedback;
