import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from '../../config/firebase';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, deleteDoc, addDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import './HostScheduleManage.css';

const Icon = ({ size = 18, className, style, children }) => (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
    </svg>
);

const CalendarIcon = (p) => <Icon {...p}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></Icon>;
const ClockIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></Icon>;
const MapPinIcon = (p) => <Icon {...p}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></Icon>;
const EditIcon = (p) => <Icon {...p}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></Icon>;
const TrashIcon = (p) => <Icon {...p}><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></Icon>;
const PlusIcon = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></Icon>;

const HostScheduleManage = () => {
    const { eventId } = useParams();
    const navigate = useNavigate();
    const { handleBack } = useSmartBack();

    const [eventData, setEventData] = useState(null);
    const [subEvents, setSubEvents] = useState([]);
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Form state
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        date: '',
        startTime: '',
        endTime: '',
        venue: '',
        subEventId: ''
    });
    const [formError, setFormError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const fetchEvent = async () => {
            try {
                let docRef = doc(db, 'fests', eventId);
                let docSnap = await getDoc(docRef);
                if (!docSnap.exists()) {
                    docRef = doc(db, 'events', eventId);
                    docSnap = await getDoc(docRef);
                }
                if (docSnap.exists()) {
                    setEventData({ id: docSnap.id, ...docSnap.data() });
                    // Fetch sub-events if this is a fest
                    const subEventsIds = docSnap.data().subEventIds || [];
                    if (subEventsIds.length > 0) {
                        const subQuery = query(collection(db, 'events'), where('__name__', 'in', subEventsIds.slice(0, 10)));
                        const subSnap = await getDocs(subQuery);
                        const subs = subSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                        setSubEvents(subs);
                    }
                }
            } catch (err) {
                console.error("Error fetching event:", err);
            }
        };

        const unsubscribe = onSnapshot(query(collection(db, 'schedules'), where('eventId', '==', eventId)), (snapshot) => {
            const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            // Sort by date and time
            items.sort((a, b) => {
                const dateA = new Date(`${a.date}T${a.startTime}`);
                const dateB = new Date(`${b.date}T${b.startTime}`);
                return dateA - dateB;
            });
            setSchedules(items);
            setLoading(false);
        }, (err) => {
            console.error("Error fetching schedules:", err);
            setLoading(false);
        });

        fetchEvent();
        return () => unsubscribe();
    }, [eventId]);

    const handleOpenForm = (item = null) => {
        setFormError('');
        if (item) {
            setEditingId(item.id);
            setFormData({
                title: item.title || '',
                description: item.description || '',
                date: item.date || '',
                startTime: item.startTime || '',
                endTime: item.endTime || '',
                venue: item.venue || '',
                subEventId: item.subEventId || ''
            });
        } else {
            setEditingId(null);
            setFormData({
                title: '',
                description: '',
                date: '',
                startTime: '',
                endTime: '',
                venue: '',
                subEventId: ''
            });
        }
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        setIsFormOpen(false);
        setEditingId(null);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!formData.title || !formData.date || !formData.startTime || !formData.endTime) {
            setFormError('Title, Date, Start Time, and End Time are required.');
            return;
        }

        // Validate times
        const start = new Date(`${formData.date}T${formData.startTime}`);
        const end = new Date(`${formData.date}T${formData.endTime}`);
        if (end <= start) {
            setFormError('End time must be after start time.');
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                ...formData,
                eventId,
                updatedAt: serverTimestamp()
            };

            if (editingId) {
                await updateDoc(doc(db, 'schedules', editingId), payload);
            } else {
                payload.createdBy = auth.currentUser.uid;
                payload.createdAt = serverTimestamp();
                await addDoc(collection(db, 'schedules'), payload);
            }
            handleCloseForm();
        } catch (err) {
            console.error("Error saving schedule:", err);
            setFormError('Failed to save schedule. Ensure you have permission.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this schedule item?")) return;
        try {
            await deleteDoc(doc(db, 'schedules', id));
        } catch (err) {
            console.error("Error deleting schedule:", err);
            alert("Failed to delete schedule item.");
        }
    };

    if (loading) return <div className="hsm-loading">Loading schedule...</div>;

    return (
        <div className="hsm-container">
            <header className="hsm-header">
                <div className="hsm-header-left">
                    <button className="hsm-back-btn" onClick={() => handleBack()}>
                        ← Back
                    </button>
                    <div>
                        <h1 className="hsm-title">Manage Schedule</h1>
                        <p className="hsm-subtitle">{eventData?.title || 'Event Schedule'}</p>
                    </div>
                </div>
                <button className="hsm-add-btn" onClick={() => handleOpenForm()}>
                    <PlusIcon size={18} /> Add Schedule Item
                </button>
            </header>

            <main className="hsm-main">
                {schedules.length === 0 ? (
                    <div className="hsm-empty">
                        <CalendarIcon size={48} className="hsm-empty-icon" />
                        <h3>No schedule items yet</h3>
                        <p>Create a beautiful itinerary for your event attendees.</p>
                        <button className="hsm-add-btn" onClick={() => handleOpenForm()}>
                            <PlusIcon size={18} /> Add First Item
                        </button>
                    </div>
                ) : (
                    <div className="hsm-timeline">
                        {schedules.map((item, idx) => (
                            <motion.div 
                                key={item.id} 
                                className="hsm-item-card"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                            >
                                <div className="hsm-item-time">
                                    <span className="hsm-time-main">{new Date(`2000-01-01T${item.startTime}`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    <span className="hsm-time-sub">to {new Date(`2000-01-01T${item.endTime}`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <div className="hsm-item-content">
                                    <div className="hsm-item-header">
                                        <h3 className="hsm-item-title">{item.title}</h3>
                                        <div className="hsm-item-actions">
                                            <button className="hsm-action-btn edit" onClick={() => handleOpenForm(item)}>
                                                <EditIcon size={16} />
                                            </button>
                                            <button className="hsm-action-btn delete" onClick={() => handleDelete(item.id)}>
                                                <TrashIcon size={16} />
                                            </button>
                                        </div>
                                    </div>
                                    {item.description && <p className="hsm-item-desc">{item.description}</p>}
                                    <div className="hsm-item-meta">
                                        <span className="hsm-meta-tag"><CalendarIcon size={14} /> {item.date}</span>
                                        {item.venue && <span className="hsm-meta-tag"><MapPinIcon size={14} /> {item.venue}</span>}
                                        {item.subEventId && subEvents.find(e => e.id === item.subEventId) && (
                                            <span className="hsm-meta-tag sub-event-link">🔗 Linked: {subEvents.find(e => e.id === item.subEventId).title}</span>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </main>

            <AnimatePresence>
                {isFormOpen && (
                    <div className="hsm-modal-overlay">
                        <motion.div 
                            className="hsm-modal"
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        >
                            <h2 className="hsm-modal-title">{editingId ? 'Edit Schedule Item' : 'Add Schedule Item'}</h2>
                            <form onSubmit={handleSave} className="hsm-form">
                                <div className="hsm-form-group">
                                    <label>Activity Name *</label>
                                    <input type="text" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. Opening Ceremony" />
                                </div>
                                
                                <div className="hsm-form-row">
                                    <div className="hsm-form-group">
                                        <label>Date *</label>
                                        <input type="date" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
                                    </div>
                                </div>

                                <div className="hsm-form-row">
                                    <div className="hsm-form-group">
                                        <label>Start Time *</label>
                                        <input type="time" required value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} />
                                    </div>
                                    <div className="hsm-form-group">
                                        <label>End Time *</label>
                                        <input type="time" required value={formData.endTime} onChange={e => setFormData({...formData, endTime: e.target.value})} />
                                    </div>
                                </div>

                                <div className="hsm-form-group">
                                    <label>Venue / Location</label>
                                    <input type="text" value={formData.venue} onChange={e => setFormData({...formData, venue: e.target.value})} placeholder="e.g. Main Auditorium" />
                                </div>

                                {subEvents.length > 0 && (
                                    <div className="hsm-form-group">
                                        <label>Link to Sub-Event (Optional)</label>
                                        <select value={formData.subEventId} onChange={e => setFormData({...formData, subEventId: e.target.value})}>
                                            <option value="">-- No link --</option>
                                            {subEvents.map(sub => (
                                                <option key={sub.id} value={sub.id}>{sub.title}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="hsm-form-group">
                                    <label>Description</label>
                                    <textarea rows="3" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Add details about this activity..."></textarea>
                                </div>

                                {formError && <p className="hsm-form-error">{formError}</p>}

                                <div className="hsm-form-actions">
                                    <button type="button" className="hsm-btn-cancel" onClick={handleCloseForm} disabled={isSaving}>Cancel</button>
                                    <button type="submit" className="hsm-btn-save" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Item'}</button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default HostScheduleManage;
