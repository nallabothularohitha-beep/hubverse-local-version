import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from '../../config/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';

const PlatformFeedback = ({ isOpen, onClose, context = "general" }) => {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, "platform_feedback"), {
        uid: auth.currentUser?.uid || "anonymous",
        userName: auth.currentUser?.displayName || "Anonymous",
        rating,
        comment,
        context,
        url: window.location.href,
        timestamp: serverTimestamp()
      });
      setSubmitted(true);
      setTimeout(() => {
        onClose();
        setSubmitted(false);
        setRating(0);
        setComment("");
      }, 2500);
    } catch (error) {
      console.error("Feedback submission error:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const emojis = ["😠", "🙁", "😐", "🙂", "🤩"];

  return (
    <AnimatePresence>
      {isOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 10000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(0,0,0,0.4)',
          backdropFilter: 'blur(4px)'
        }}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            style={{
              width: '90%',
              maxWidth: '400px',
              background: '#fff',
              borderRadius: '24px',
              padding: '30px',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              position: 'relative'
            }}
          >
            <button 
              onClick={onClose}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                border: 'none',
                background: 'none',
                fontSize: '20px',
                cursor: 'pointer',
                opacity: 0.3
              }}
            >✕</button>

            {!submitted ? (
              <>
                <h3 style={{ margin: '0 0 10px 0', fontSize: '20px', fontWeight: '800', color: '#1A1A1A' }}>
                  How's your experience?
                </h3>
                <p style={{ margin: '0 0 25px 0', fontSize: '14px', color: '#666' }}>
                  Your feedback helps us make Hubverse better.
                </p>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', marginBottom: '25px' }}>
                  {emojis.map((emoji, index) => {
                    const score = index + 1;
                    const isActive = rating >= score || hoveredRating >= score;
                    return (
                      <button
                        key={index}
                        onMouseEnter={() => setHoveredRating(score)}
                        onMouseLeave={() => setHoveredRating(0)}
                        onClick={() => setRating(score)}
                        style={{
                          fontSize: '32px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          transform: isActive ? 'scale(1.2)' : 'scale(1)',
                          filter: isActive ? 'grayscale(0)' : 'grayscale(1)',
                          opacity: isActive ? 1 : 0.4,
                          transition: 'all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                        }}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  placeholder="Anything else you'd like to tell us?"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  style={{
                    width: '100%',
                    height: '80px',
                    padding: '15px',
                    borderRadius: '16px',
                    border: '1px solid #eee',
                    background: '#F9F9F9',
                    fontSize: '14px',
                    marginBottom: '20px',
                    resize: 'none',
                    outline: 'none',
                    fontFamily: 'inherit'
                  }}
                />

                <button
                  disabled={rating === 0 || submitting}
                  onClick={handleSubmit}
                  style={{
                    width: '100%',
                    padding: '16px',
                    borderRadius: '16px',
                    background: rating === 0 ? '#EEE' : '#1A1A1A',
                    color: rating === 0 ? '#AAA' : '#FFF',
                    border: 'none',
                    fontSize: '16px',
                    fontWeight: '700',
                    cursor: rating === 0 ? 'default' : 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {submitting ? 'Sending...' : 'Send Feedback'}
                </button>
              </>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{ padding: '20px 0' }}
              >
                <div style={{ fontSize: '50px', marginBottom: '15px' }}>💖</div>
                <h3 style={{ margin: '0 0 10px 0' }}>Thank You!</h3>
                <p style={{ color: '#666', fontSize: '14px' }}>We've received your feedback.</p>
              </motion.div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default PlatformFeedback;
