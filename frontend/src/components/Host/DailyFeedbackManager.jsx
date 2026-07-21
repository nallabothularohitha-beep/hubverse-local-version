import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db } from '../../config/firebase';
import { doc, updateDoc } from 'firebase/firestore';

const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);
const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

const DailyFeedbackManager = ({ isOpen, onClose, event }) => {
  const [activeTab, setActiveTab] = useState('slots'); // 'slots' | 'questions'
  const [config, setConfig] = useState(event?.feedback_config || {});
  const [questions, setQuestions] = useState(event?.feedback_config?.questions || [
    { id: 'q1', title: 'Event Quality', subtitle: 'How was the execution today?', type: 'rating' },
    { id: 'q2', title: 'Management', subtitle: 'Was the coordination effective?', type: 'rating' },
    { id: 'q3', title: 'Content', subtitle: 'How useful were the sessions?', type: 'rating' },
    { id: 'q4', title: 'Final Thoughts', subtitle: 'Anything else to share?', type: 'text' }
  ]);

  const getDates = () => {
    if (!event?.startDate || !event?.endDate) return [];
    const start = new Date(event.startDate);
    const end = new Date(event.endDate);
    const dates = [];
    let current = new Date(start);
    while (current <= end) {
      dates.push(new Date(current).toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
      if (dates.length > 100) break;
    }
    return dates;
  };

  const dates = getDates();

  const handleToggle = async (date) => {
    const newConfig = {
      ...config,
      slots: {
        ...(config.slots || {}),
        [date]: {
          enabled: !config.slots?.[date]?.enabled,
          label: `Day ${dates.indexOf(date) + 1}`
        }
      }
    };
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  const handleUpdateQuestions = (newQuestions) => {
    setQuestions(newQuestions);
    const newConfig = { ...config, questions: newQuestions };
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  const saveConfig = async (newConfig) => {
    try {
      const eventRef = doc(db, event?.type === 'fest' ? 'fests' : 'events', event.id);
      await updateDoc(eventRef, { feedback_config: newConfig });
    } catch (error) {
      console.error("Failed to update feedback config:", error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="feedback-manager-overlay">
      <motion.div 
        className="feedback-manager-card"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
      >
        <div className="manager-header">
          <h3>Feedback Command Center</h3>
          <div className="tab-switcher">
            <button className={activeTab === 'slots' ? 'active' : ''} onClick={() => setActiveTab('slots')}>Daily Slots</button>
            <button className={activeTab === 'questions' ? 'active' : ''} onClick={() => setActiveTab('questions')}>Questions</button>
          </div>
          <button className="close-btn" onClick={onClose}><CloseIcon /></button>
        </div>

        <div className="manager-body">
          {activeTab === 'slots' ? (
            <div className="slots-list">
              {dates.length === 0 && <p className="error-text">Please set event start/end dates first.</p>}
              {dates.map((date, index) => (
                <div key={date} className="slot-item">
                  <div className="slot-info">
                    <span className="slot-day">Day {index + 1}</span>
                    <span className="slot-date">{new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  </div>
                  <div 
                    className={`slot-toggle ${config.slots?.[date]?.enabled ? 'active' : ''}`}
                    onClick={() => handleToggle(date)}
                  >
                    <div className="toggle-knob" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="questions-builder">
              {questions.map((q, idx) => (
                <div key={q.id} className="q-edit-item">
                  <input 
                    value={q.title} 
                    onChange={(e) => {
                      const next = [...questions];
                      next[idx].title = e.target.value;
                      handleUpdateQuestions(next);
                    }}
                    placeholder="Question Title"
                  />
                  <button className="q-del" onClick={() => {
                    const next = questions.filter((_, i) => i !== idx);
                    handleUpdateQuestions(next);
                  }}><TrashIcon /></button>
                </div>
              ))}
              <button className="add-q-btn" onClick={() => {
                const next = [...questions, { id: 'q' + Date.now(), title: 'New Question', subtitle: 'Help us improve', type: 'rating' }];
                handleUpdateQuestions(next);
              }}>+ Add Question</button>
            </div>
          )}
        </div>

        <div className="manager-footer">
          <button className="done-btn" onClick={onClose}>Finish & Save</button>
        </div>
      </motion.div>

      <style jsx>{`
        .feedback-manager-overlay {
          position: fixed; top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0,0,0,0.5); backdrop-filter: blur(8px);
          z-index: 10001; display: flex; align-items: center; justify-content: center; padding: 20px;
        }
        .feedback-manager-card {
          width: 100%; max-width: 440px; background: white; border-radius: 24px; padding: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.2);
        }
        .manager-header { position: relative; margin-bottom: 20px; }
        .manager-header h3 { margin: 0 0 12px 0; font-size: 20px; font-weight: 800; }
        .tab-switcher { display: flex; gap: 10px; background: #F0F0F0; padding: 4px; border-radius: 12px; }
        .tab-switcher button { flex: 1; padding: 8px; border: none; background: none; border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s; font-size: 13px; }
        .tab-switcher button.active { background: white; color: #8B5A2B; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .manager-body { max-height: 400px; overflow-y: auto; margin-bottom: 24px; }
        .slots-list, .questions-builder { padding-right: 8px; }
        .slot-item { display: flex; align-items: center; justify-content: space-between; padding: 12px; background: #F9F9F9; border-radius: 16px; margin-bottom: 8px; }
        .slot-day { font-weight: 800; font-size: 14px; color: #1A1A1A; }
        .slot-date { font-size: 12px; color: #888; }
        .slot-toggle { width: 44px; height: 24px; background: #DDD; border-radius: 20px; position: relative; cursor: pointer; transition: 0.3s; }
        .slot-toggle.active { background: #8B5A2B; }
        .toggle-knob { width: 18px; height: 18px; background: white; border-radius: 50%; position: absolute; top: 3px; left: 3px; transition: 0.3s; }
        .slot-toggle.active .toggle-knob { left: 23px; }
        .q-edit-item { display: flex; gap: 10px; margin-bottom: 10px; }
        .q-edit-item input { flex: 1; padding: 12px; border-radius: 12px; border: 1px solid #EEE; background: #F9F9F9; font-weight: 600; }
        .q-del { background: none; border: none; cursor: pointer; font-size: 18px; }
        .add-q-btn { width: 100%; padding: 12px; border: 2px dashed #DDD; background: none; border-radius: 12px; color: #888; font-weight: 700; cursor: pointer; margin-top: 10px; }
        .close-btn { position: absolute; top: 0; right: 0; background: none; border: none; font-size: 18px; cursor: pointer; opacity: 0.3; }
        .done-btn { width: 100%; padding: 14px; background: #1A1A1A; color: white; border: none; border-radius: 14px; font-weight: 700; cursor: pointer; }
      `}</style>
    </div>
  );
};

export default DailyFeedbackManager;
