import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { db } from '../../config/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import './ScheduleModal.css';

const Icon = ({ size = 18, className, style, children }) => (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
    </svg>
);

const CalendarIcon = (p) => <Icon {...p}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></Icon>;
const MapPinIcon = (p) => <Icon {...p}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></Icon>;
const CloseIcon = (p) => <Icon {...p}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></Icon>;
const TicketIcon = (p) => <Icon {...p}><path d="M15 5.88 14 10l5.12.92a4 4 0 0 1 2.81 4.79l-1 4.29a4 4 0 0 1-4.79 2.81L5.88 19 10 18l-.92-5.12a4 4 0 0 1-2.81-4.79l1-4.29a4 4 0 0 1 4.79-2.81z"/></Icon>;

const ScheduleModal = ({ isOpen, onClose, eventId }) => {
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!isOpen || !eventId) return;

        const fetchSchedules = async () => {
            setLoading(true);
            try {
                const q = query(collection(db, 'schedules'), where('eventId', '==', eventId));
                const snap = await getDocs(q);
                const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                items.sort((a, b) => {
                    const dateA = new Date(`${a.date}T${a.startTime}`);
                    const dateB = new Date(`${b.date}T${b.startTime}`);
                    return dateA - dateB;
                });
                setSchedules(items);
            } catch (err) {
                console.error("Error fetching schedules:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchSchedules();
    }, [isOpen, eventId]);

    // Handle escape key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    if (typeof document === 'undefined') return null;

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <motion.div 
                    className="sched-modal-overlay" 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={onClose}
                >
                    <motion.div 
                        className="sched-modal"
                        initial={{ opacity: 0, scale: 0.92, y: 15 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: 15 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                        onClick={e => e.stopPropagation()}
                    >
                        <button className="sched-close-btn" onClick={onClose} aria-label="Close Schedule">
                            <CloseIcon size={24} />
                        </button>
                        
                        <div className="sched-modal-header">
                            <h2>Fest Schedule</h2>
                            <p>Complete itinerary of all activities and events.</p>
                        </div>

                        <div className="sched-modal-body">
                            {loading ? (
                                <div className="sched-loading">Loading schedule...</div>
                            ) : schedules.length === 0 ? (
                                <div className="sched-empty">
                                    <CalendarIcon size={48} className="sched-empty-icon" />
                                    <h3>No schedule available</h3>
                                    <p>The organizers haven't published the schedule yet.</p>
                                </div>
                            ) : (
                                <div className="sched-timeline">
                                    {schedules.map((item, idx) => (
                                         <motion.div 
                                            key={item.id} 
                                            className="sched-item"
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: idx * 0.05 }}
                                        >
                                            <div className="sched-item-time">
                                                <span className="sched-time-start">{new Date(`2000-01-01T${item.startTime}`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                <span className="sched-time-end">to {new Date(`2000-01-01T${item.endTime}`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                            </div>
                                            
                                            <div className="sched-item-node"></div>
                                            
                                            <div className="sched-item-content">
                                                <h3 className="sched-item-title">{item.title}</h3>
                                                {item.description && <p className="sched-item-desc">{item.description}</p>}
                                                
                                                <div className="sched-item-meta">
                                                    <span className="sched-meta-tag"><CalendarIcon size={14} /> {new Date(item.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                                                    {item.venue && <span className="sched-meta-tag"><MapPinIcon size={14} /> {item.venue}</span>}
                                                </div>
                                                
                                                {item.subEventId && (
                                                    <button 
                                                        className="sched-register-btn"
                                                        onClick={() => {
                                                            onClose();
                                                            const el = document.getElementById(`subevent-${item.subEventId}`);
                                                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                            else document.querySelector('.registration-form-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                        }}
                                                    >
                                                        <TicketIcon size={16} /> Register for Sub-Event
                                                    </button>
                                                )}
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
};

export default ScheduleModal;
