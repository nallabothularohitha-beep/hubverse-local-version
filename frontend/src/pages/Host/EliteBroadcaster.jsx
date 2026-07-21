import React, { useState, useEffect, useCallback } from 'react';
import { db, auth } from '../../config/firebase';
import { collection, addDoc, serverTimestamp, getDocs, query, where } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import './EliteBroadcaster.css';

/* ── SVG icon primitives (no emoji) ── */
const Icon = ({ size = 18, style, children }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round" style={style}>
        {children}
    </svg>
);
const InfoIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></Icon>;
const ClockIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></Icon>;
const CheckCircleIcon = (p) => <Icon {...p}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></Icon>;
const MessageIcon = (p) => <Icon {...p}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></Icon>;
const BroadcastIcon = (p) => <Icon {...p}><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" /><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" /><circle cx="12" cy="12" r="2" /><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" /><path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1" /></Icon>;
const SendIcon = (p) => <Icon {...p}><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></Icon>;

const PRIORITY_META = {
    info: { Icon: InfoIcon, color: '#EBF8FF', label: 'info' },
    reminder: { Icon: ClockIcon, color: '#FFF9E6', label: 'reminder' },
    success: { Icon: CheckCircleIcon, color: '#F0FFF4', label: 'success' },
    message: { Icon: MessageIcon, color: '#F7FAFC', label: 'message' },
};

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

    const priorityMeta = PRIORITY_META[visualType] || PRIORITY_META.info;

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
                                <BroadcastIcon size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
                                Broadcasting to <strong>{attendeeCount} attendees</strong> at <strong>{eventTitle}</strong>
                            </div>

                            <div className="elite-field-group">
                                <span className="elite-label">Select Communication Intent</span>
                                <div className="elite-pill-row">
                                    {['info', 'reminder', 'success', 'message'].map((type) => {
                                        const meta = PRIORITY_META[type];
                                        return (
                                            <div 
                                                key={type}
                                                className={`elite-pill ${type} ${visualType === type ? 'active' : ''}`} 
                                                onClick={() => setVisualType(type)}
                                            >
                                                <meta.Icon size={18} />
                                                <span>{type}</span>
                                            </div>
                                        );
                                    })}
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
                                    <div className="preview-icon" style={{background: priorityMeta.color}}>
                                        <priorityMeta.Icon size={20} />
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
                                    {sending ? 'Broadcasting...' : (
                                        <>Send Broadcast <SendIcon size={15} style={{ marginLeft: 6, verticalAlign: '-2px' }} /></>
                                    )}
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
                            <div className="success-icon"><CheckCircleIcon size={40} /></div>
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
