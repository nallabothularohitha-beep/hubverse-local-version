import React, { useState, useEffect, useCallback } from 'react';
import { db, auth } from '../../config/firebase';
import { collection, addDoc, serverTimestamp, getDocs, query, where } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import './EliteBroadcaster.css';

const EliteBroadcaster = ({ isOpen, onClose, eventId, eventTitle }) => {
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [visualType, setVisualType] = useState('info'); 
    const [sending, setSending] = useState(false);
    const [success, setSuccess] = useState(false);
    const [attendeeCount, setAttendeeCount] = useState(0);

    // Character Limits
    const TITLE_LIMIT = 50;
    const BODY_LIMIT = 240;

    useEffect(() => {
        if (isOpen && eventId) {
            // Fetch live audience count for operational confidence
            const fetchCount = async () => {
                const q = query(collection(db, "registrations"), where("eventId", "==", eventId));
                const snap = await getDocs(q);
                setAttendeeCount(snap.size);
            };
            fetchCount();
        }
    }, [isOpen, eventId]);

    const handleSend = async () => {
        if (!title.trim() || !body.trim()) return;
        setSending(true);
        try {
            await addDoc(collection(db, "announcements"), {
                eventId: eventId,
                eventTitle: eventTitle,
                hostUid: auth.currentUser?.uid,
                title: title.trim(),
                body: body.trim(),
                type: "event",
                visualType: visualType,
                timestamp: serverTimestamp()
            });
            setSuccess(true);
            setTimeout(() => {
                setSuccess(false);
                setTitle('');
                setBody('');
                onClose();
            }, 2000);
        } catch (error) {
            console.error("Broadcast Failure:", error);
            alert("Broadcast sync failed. Please check your cloud connection.");
        } finally {
            setSending(false);
        }
    };

    // Keyboard Shortcuts
    const handleKeyDown = useCallback((e) => {
        if (e.key === 'Escape') onClose();
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            if (title.trim() && body.trim() && !sending && !success) handleSend();
        }
    }, [onClose, title, body, sending, success]);

    if (!isOpen) return null;

    const getPriorityIcon = () => {
        switch(visualType) {
            case 'info': return 'ℹ️';
            case 'reminder': return '⏰';
            case 'success': return '✅';
            case 'message': return '💬';
            default: return 'ℹ️';
        }
    };

    const getPriorityColor = () => {
        switch(visualType) {
            case 'info': return '#EBF8FF';
            case 'reminder': return '#FFF9E6';
            case 'success': return '#F0FFF4';
            case 'message': return '#F7FAFC';
            default: return '#EBF8FF';
        }
    };

    return (
        <div className="elite-overlay" onClick={onClose} onKeyDown={handleKeyDown}>
            <div className="elite-container" onClick={e => e.stopPropagation()}>
                <AnimatePresence mode="wait">
                    {!success ? (
                        <motion.div 
                            key="form"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            <h2>Announce to Hub</h2>
                            <div className="audience-context">
                                📡 Broadcasting to <strong>{attendeeCount} attendees</strong> at <strong>{eventTitle}</strong>
                            </div>

                            <div className="elite-field-group">
                                <span className="elite-label">Select Communication Intent</span>
                                <div className="elite-pill-row">
                                    {['info', 'reminder', 'success', 'message'].map((type) => (
                                        <div 
                                            key={type}
                                            className={`elite-pill ${type} ${visualType === type ? 'active' : ''}`} 
                                            onClick={() => setVisualType(type)}
                                        >
                                            <span style={{fontSize: '18px'}}>{type === 'info' ? 'ℹ️' : type === 'reminder' ? '⏰' : type === 'success' ? '✅' : '💬'}</span>
                                            <span>{type}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="elite-field-group">
                                <div className="elite-label-row">
                                    <span className="elite-label">Alert Headline</span>
                                    <span className={`char-counter ${title.length > TITLE_LIMIT * 0.8 ? 'warning' : ''}`}>{title.length} / {TITLE_LIMIT}</span>
                                </div>
                                <input 
                                    className="elite-input"
                                    type="text" 
                                    value={title}
                                    maxLength={TITLE_LIMIT}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="e.g., Change of Venue for Workshop"
                                    autoFocus
                                />
                            </div>
                            
                            <div className="elite-field-group">
                                <div className="elite-label-row">
                                    <span className="elite-label">Broadcast Message</span>
                                    <span className={`char-counter ${body.length > BODY_LIMIT * 0.8 ? 'warning' : ''}`}>{body.length} / {BODY_LIMIT}</span>
                                </div>
                                <textarea 
                                    className="elite-textarea"
                                    rows="3"
                                    maxLength={BODY_LIMIT}
                                    value={body}
                                    onChange={(e) => setBody(e.target.value)}
                                    placeholder="Share your update with your campus community..."
                                ></textarea>
                            </div>

                            <div className="elite-preview-section">
                                <span className="elite-label" style={{marginBottom: '16px', display: 'block'}}>Live Preview</span>
                                <div className="preview-card">
                                    <div className="preview-icon" style={{background: getPriorityColor()}}>
                                        {getPriorityIcon()}
                                    </div>
                                    <div className="preview-text">
                                        <h4>{title || "Your Announcement Headline"}</h4>
                                        <p>{body || "Your message content will appear here in the app feed..."}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="elite-footer">
                                <button className="elite-cancel" onClick={onClose}>Discard</button>
                                <button 
                                    className="elite-send" 
                                    onClick={handleSend} 
                                    disabled={sending || !title.trim() || !body.trim()}
                                >
                                    {sending ? 'Broadcasting...' : 'Send Broadcast 🚀'}
                                </button>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="success"
                            className="success-check"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                        >
                            <div className="success-icon">✓</div>
                            <h2 style={{margin: '0 0 8px 0'}}>Broadcast Sent!</h2>
                            <p style={{color: '#8B5A2B', margin: 0, opacity: 0.8}}>Your message is live for all {attendeeCount} attendees.</p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default EliteBroadcaster;
