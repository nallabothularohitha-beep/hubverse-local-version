import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { db, auth } from '../../config/firebase';
import { collection, query, where, doc, getDoc, updateDoc, deleteDoc, onSnapshot, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'framer-motion';
import ShareModal from '../../components/Host/ShareModal';
import EliteBroadcaster from '../../components/Host/EliteBroadcaster';
import DataCipher from '../../utils/DataCipher';
import LogoImage from '../../assets/Fotter_logo.png';
import "../Host/HostManage.css";

// NOTE: This used to point at Figma-exported asset URLs (figma.com/api/mcp/asset/...).
// Those links expire ~7 days after export, which is why stat icons, the Create Event
// icon, the filter chevron, and the empty-state icon were showing as broken images.
// Replaced with local inline SVGs below so nothing depends on an external link again.

// ── Line icons (replace emoji) — inherit color via currentColor so they match
// whatever brand/utility color is set on their parent (brown / red / white / green) ──
const Icon = ({ size = 18, className, style, children }) => (
    <svg
        className={className}
        style={style}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        {children}
    </svg>
);

const EditIcon = (p) => <Icon {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></Icon>;
const LinkIcon = (p) => <Icon {...p}><path d="M9 17H7a5 5 0 0 1 0-10h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" y1="12" x2="16" y2="12" /></Icon>;
const QrIcon = (p) => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="15" y="15" width="2.5" height="2.5" /><rect x="19" y="15" width="2" height="2" /><rect x="15" y="19" width="2" height="2" /><rect x="19" y="19" width="2" height="2" /></Icon>;
const ConfigIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82A1.65 1.65 0 0 0 3 13.09V13a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></Icon>;
const FeedbackIcon = (p) => <Icon {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon>;
const KeyIcon = (p) => <Icon {...p}><circle cx="7.5" cy="15.5" r="5.5" /><path d="M21 2L11.6 11.4" /><path d="M16 7l3 3" /><path d="M13.4 9.6l3 3" /></Icon>;
const CertIcon = (p) => <Icon {...p}><circle cx="12" cy="8" r="6" /><path d="M15.5 13.5L17 22l-5-3-5 3 1.5-8.5" /></Icon>;
const TrashIcon = (p) => <Icon {...p}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></Icon>;
const PeopleIcon = (p) => <Icon {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon>;
const ChartIcon = (p) => <Icon {...p}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></Icon>;
const MegaphoneIcon = (p) => <Icon {...p}><path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 9H4a1 1 0 0 0-1 1z" /><path d="M14 9.5a3 3 0 0 1 0 5" /><path d="M17 7a6.5 6.5 0 0 1 0 10" /></Icon>;
const TargetIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Icon>;
const SearchIcon = (p) => <Icon {...p}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></Icon>;
const BellIcon = (p) => <Icon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></Icon>;
const ProfileIcon = (p) => <Icon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-7 8-7s8 3 8 7" /></Icon>;
const WarningIcon = (p) => <Icon {...p}><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></Icon>;
const StarIcon = (p) => <Icon {...p}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></Icon>;
const ClockIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></Icon>;
const PinIcon = (p) => <Icon {...p}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></Icon>;
const QuizIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2-2.4 3.7" /><line x1="12" y1="17" x2="12.01" y2="17" /></Icon>;
const LayersIcon = (p) => <Icon {...p}><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></Icon>;

// ── Replacements for the icons that used to be ephemeral Figma asset URLs ──
const PlusIcon = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const ChevronDownIcon = (p) => <Icon {...p}><polyline points="6 9 12 15 18 9" /></Icon>;
const CalendarIcon = (p) => <Icon {...p}><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></Icon>;
const CheckCircleIcon = (p) => <Icon {...p}><circle cx="12" cy="12" r="9" /><polyline points="8.5 12.5 11 15 15.5 9" /></Icon>;
const ArrowRightIcon = (p) => <Icon {...p}><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></Icon>;

// ── Icons for the Resources / Budget / Volunteers / Insights quick-links row ──
const FolderIcon = (p) => <Icon {...p}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z" /></Icon>;
const WalletIcon = (p) => <Icon {...p}><path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" /><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z" /></Icon>;
const UserCheckIcon = (p) => <Icon {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><polyline points="17 11 19 13 23 9" /></Icon>;
const InsightIcon = (p) => <Icon {...p}><path d="M3 3v18h18" /><path d="M7 15l4-6 4 3 5-8" /></Icon>;

const formatDisplayDate = (dateStr) => {
    if (!dateStr) return 'Date TBD';
    if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
        const [y, m, d] = dateStr.trim().split('-').map(Number);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${d} ${months[m - 1]} ${y}`;
    }
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) return typeof dateStr === 'string' ? dateStr : 'Date TBD';
    return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDisplayTime = (timeStr) => {
    if (!timeStr) return 'Time TBD';
    if (typeof timeStr === 'string' && /^\d{1,2}:\d{2}$/.test(timeStr.trim())) {
        const parts = timeStr.trim().split(':');
        let hours = parseInt(parts[0], 10);
        const minutes = parts[1];
        if (!isNaN(hours)) {
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            const hoursFormatted = hours < 10 ? `0${hours}` : hours;
            return `${hoursFormatted}:${minutes} ${ampm}`;
        }
    }
    return timeStr;
};

const SuperAdminHostManage = () => {
    const navigate = useNavigate();
    const localUser = JSON.parse(localStorage.getItem('user') || "{}");
    const isSuperAdmin = true;
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState([
        { label: 'Total Events', value: '0', Icon: CalendarIcon },
        { label: 'Active', value: '0', Icon: CheckCircleIcon },
        { label: 'Registrations', value: '0', Icon: PeopleIcon },
    ]);

    const [shareModal, setShareModal] = useState({ isOpen: false, eventId: null, title: '', poster: '' });
    const [announceModal, setAnnounceModal] = useState({ isOpen: false, eventId: null, title: '' });
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, eventId: null, title: '', confirmText: '', reason: '', type: 'event' });
    const [filterMonth, setFilterMonth] = useState('All months');
    const [filterOpen, setFilterOpen] = useState(false);
    const [eventSearchTerm, setEventSearchTerm] = useState('');
    const filterRef = useRef(null);

    // ── Nav UI state (search / bell / profile) ──
    const [openMenu, setOpenMenu] = useState(null); // 'bell' | 'profile' | null
    const [navSearchOpen, setNavSearchOpen] = useState(false);
    const navActionsRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (navActionsRef.current && !navActionsRef.current.contains(e.target)) {
                setOpenMenu(null);
                setNavSearchOpen(false);
            }
            if (filterRef.current && !filterRef.current.contains(e.target)) {
                setFilterOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Removed overflow hidden effect to prevent UI freezing

    // ── Month filter options, derived from actual event dates ──
    const availableMonths = React.useMemo(() => {
        const set = new Set();
        events.forEach(e => {
            const raw = e.date || e.startDate;
            if (!raw) return;
            const d = new Date(raw);
            if (isNaN(d)) return;
            set.add(d.toLocaleString('default', { month: 'long', year: 'numeric' }));
        });
        return ['All months', ...Array.from(set)];
    }, [events]);

    const handleLogout = async () => {
        try {
            await signOut(auth);
            navigate('/login');
        } catch (err) {
            console.error('Logout failed:', err);
        }
    };

    // ── AUTH & REALTIME SYNC ── (unchanged from original)
    useEffect(() => {
        const unsubAuth = onAuthStateChanged(auth, (user) => {
            if (user) {
                const uid = user.uid;
                setLoading(true);


                let unsubOwned = () => {};
                let unsubDelegated = () => {};
                let unsubFests = () => {};
                let unsubVolunteers = () => {};
                let superAdminUnsubs = [];
                
                const updateEventsState = (newData, category) => {
                    setEvents(prev => {
                        const filtered = prev.filter(item => {
                            if (category === 'owned') return !item.isOwner && !item.isVolunteerOnly;
                            if (category === 'delegated') return !item.isDelegate && !item.isVolunteerOnly;
                            if (category === 'fest') return (item.type !== 'fest') || item.isVolunteerOnly;
                            if (category === 'volunteered') return !item.isVolunteerOnly;
                            if (category.startsWith('superadmin')) return item._saCat !== category;
                            return true;
                        });
                        const combined = [...filtered, ...newData.map(d => category.startsWith('superadmin') ? { ...d, _saCat: category } : d)];
                        const unique = combined.reduce((acc, current) => {
                            const x = acc.find(item => item.id === current.id);
                            if (!x) return acc.concat([current]);
                            else {
                                if (x.isVolunteerOnly && (current.isOwner || current.isDelegate || current.isSuperAdmin)) {
                                    Object.assign(x, current, { isVolunteerOnly: false });
                                }
                                return acc;
                            }
                        }, []);
                        unique.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
                        return unique;
                    });
                    setLoading(false);
                };

                if (isSuperAdmin) {
                    let isMounted = true;
                    getDoc(doc(db, "users", uid)).then(userDoc => {
                        if (!isMounted) return;
                        const data = userDoc.data() || {};
                        // Fallback logic to get the most accurate college string
                        const college = data.institute || data.college || localUser.institute || localUser.college || "Unknown";

                        const qE = query(collection(db, "events"), where("college", "==", college));
                        const qF = query(collection(db, "fests"), where("college", "==", college));
                        
                        const uE = onSnapshot(qE, (snapshot) => {
                            console.log("SUPERADMIN_EVENTS SNAPSHOT SIZE:", snapshot.size);
                            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), type: 'event', isSuperAdmin: true }));
                            console.log("SUPERADMIN_EVENTS DATA:", data);
                            updateEventsState(data, `superadmin_events`);
                        });
                        const uF = onSnapshot(qF, (snapshot) => {
                            console.log("SUPERADMIN_FESTS SNAPSHOT SIZE:", snapshot.size);
                            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), type: 'fest', isSuperAdmin: true }));
                            updateEventsState(data, `superadmin_fests`);
                        });
                        superAdminUnsubs.push(uE, uF);
                    }).catch(console.error);
                    
                    superAdminUnsubs.push(() => { isMounted = false; });
                } else {
                    const qOwned = query(collection(db, "events"), where("hostUid", "==", uid));
                    unsubOwned = onSnapshot(qOwned, (snapshot) => {
                        const ownedData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), type: 'event', isOwner: true }));
                        updateEventsState(ownedData, 'owned');
                    });

                    const qDelegated = query(collection(db, "events"), where("admins", "array-contains", uid));
                    unsubDelegated = onSnapshot(qDelegated, (snapshot) => {
                        const delegatedData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), type: 'event', isDelegate: true }));
                        updateEventsState(delegatedData, 'delegated');
                    });

                    const qFests = query(collection(db, "fests"), where("hostUid", "==", uid));
                    unsubFests = onSnapshot(qFests, (snapshot) => {
                        const festsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), type: 'fest' }));
                        updateEventsState(festsData, 'fest');
                    });

                    const qVolunteers = query(collection(db, "event_volunteers"), where("email", "==", user.email.toLowerCase()));
                    unsubVolunteers = onSnapshot(qVolunteers, async (snapshot) => {
                        const volunteerEvents = [];
                        for (const vDoc of snapshot.docs) {
                            const vData = vDoc.data();
                            const eventId = vData.eventId;
                            let eSnap = await getDoc(doc(db, "events", eventId));
                            if (!eSnap.exists()) eSnap = await getDoc(doc(db, "fests", eventId));

                            if (eSnap.exists()) {
                                const eData = eSnap.data();
                                const rawDate = eData.endDate || eData.date || eData.startDate;
                                const rawTime = eData.endTime || eData.startTime || eData.time;
                                let isCompleted = false;
                                if (rawDate) {
                                    const deadline = rawTime ? new Date(`${rawDate}T${rawTime}`) : new Date(rawDate);
                                    if (!isNaN(deadline)) {
                                        if (!rawTime) deadline.setHours(23, 59, 59, 999);
                                        isCompleted = deadline.getTime() < Date.now();
                                    }
                                }

                                if (isCompleted) {
                                    await deleteDoc(doc(db, "event_volunteers", vDoc.id)).catch(() => {});
                                } else {
                                    volunteerEvents.push({ id: eSnap.id, ...eData, type: eSnap.ref.path.includes('fests') ? 'fest' : 'event', isVolunteerOnly: true });
                                }
                            } else {
                                await deleteDoc(doc(db, "event_volunteers", vDoc.id)).catch(() => {});
                            }
                        }
                        updateEventsState(volunteerEvents, 'volunteered');
                    });
                }

                return () => { 
                    if (isSuperAdmin) {
                        superAdminUnsubs.forEach(u => u());
                    } else {
                        unsubOwned(); unsubDelegated(); unsubFests(); unsubVolunteers(); 
                    }
                };
            } else {
                navigate('/login?redirect=/host/manage');
            }
        });
        return () => unsubAuth();
    }, [navigate]);

    useEffect(() => {
        if (events.length > 0) {
            const total = events.length;
            const active = events.filter(e => e.status === 'Active' || e.is_active || e.registrationOpen).length;
            const totalRegs = events.reduce((acc, curr) => acc + (curr.registrationsCount || 0), 0);
            setStats([
                { label: 'Total Events', value: total.toString(), Icon: CalendarIcon },
                { label: 'Active', value: active.toString(), Icon: CheckCircleIcon },
                { label: 'Registrations', value: totalRegs.toString(), Icon: PeopleIcon },
            ]);
        }
    }, [events]);

    // ── ALL HANDLERS ──
    const handleToggleSetting = async (eventId, toggleType, nextValue) => {
        try {
            const event = events.find(e => e.id === eventId);
            if (!event) return;

            // Optimistic local UI update
            setEvents(prev => prev.map(e => {
                if (e.id !== eventId) return e;
                const updated = { ...e };
                if (toggleType === 'qrScanningEnabled') {
                    updated.qrScanningEnabled = nextValue;
                    updated.qrScanning = nextValue;
                } else if (toggleType === 'registrationEnabled') {
                    updated.registrationEnabled = nextValue;
                    updated.registrationClosed = !nextValue;
                } else if (toggleType === 'feedbackEnabled') {
                    updated.feedbackEnabled = nextValue;
                    updated.feedbackOpen = nextValue;
                }
                return updated;
            }));

            // Prepare payload for PATCH /events/:id/settings
            const payload = {};
            if (toggleType === 'qrScanningEnabled') payload.qrScanningEnabled = nextValue;
            if (toggleType === 'registrationEnabled') payload.registrationEnabled = nextValue;
            if (toggleType === 'feedbackEnabled') payload.feedbackEnabled = nextValue;

            let authHeader = "";
            if (auth.currentUser) {
                const token = await auth.currentUser.getIdToken();
                authHeader = `Bearer ${token}`;
            }

            // Call PATCH /events/:id/settings via proxy or absolute URL
            const apiUrl = `/events/${eventId}/settings`;
            let response;
            try {
                response = await fetch(apiUrl, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(authHeader ? { 'Authorization': authHeader } : {})
                    },
                    body: JSON.stringify(payload)
                });
            } catch (networkErr) {
                response = null;
            }

            // If API not accessible or returns non-200 (e.g. during offline/direct dev), fallback to direct Firestore SDK write
            if (!response || !response.ok) {
                const docRef = doc(db, event?.type === 'fest' ? 'fests' : 'events', eventId);
                const updateData = {};
                if (toggleType === 'qrScanningEnabled') {
                    updateData.qrScanningEnabled = nextValue;
                    updateData.qrScanning = nextValue;
                } else if (toggleType === 'registrationEnabled') {
                    updateData.registrationEnabled = nextValue;
                    updateData.registrationClosed = !nextValue;
                } else if (toggleType === 'feedbackEnabled') {
                    updateData.feedbackEnabled = nextValue;
                    updateData.feedbackOpen = nextValue;
                }
                await updateDoc(docRef, updateData);
                return;
            }

            const result = await response.json();
            if (result && result.success && result.settings) {
                setEvents(prev => prev.map(e => {
                    if (e.id !== eventId) return e;
                    return {
                        ...e,
                        registrationEnabled: result.settings.registrationEnabled,
                        registrationClosed: !result.settings.registrationEnabled,
                        qrScanningEnabled: result.settings.qrScanningEnabled,
                        qrScanning: result.settings.qrScanningEnabled,
                        feedbackEnabled: result.settings.feedbackEnabled,
                        feedbackOpen: result.settings.feedbackEnabled
                    };
                }));
            }
        } catch (error) {
            console.error("Setting sync failure:", error);
            alert("Setting sync failure: " + (error.message || "Failed to sync settings"));
            setEvents([...events]);
        }
    };

    const handleExportEventCounts = async (eventId, eventTitle) => {
        try {
            alert("Starting CSV Export...");
            const regQ = query(collection(db, "registrations"), where("eventId", "==", eventId));
            const regSnap = await getDocs(regQ);
            if (regSnap.empty) { alert(`No registrations found for ${eventTitle}`); return; }
            const regs = regSnap.docs.map(d => d.data());
            const uids = [...new Set(regs.map(r => r.uid).filter(Boolean))];
            if (uids.length === 0) { alert("No valid user IDs found."); return; }
            let allUsers = [];
            for (let i = 0; i < uids.length; i += 30) {
                const chunk = uids.slice(i, i + 30);
                const q = query(collection(db, "users"), where("__name__", "in", chunk));
                const snap = await getDocs(q);
                allUsers.push(...snap.docs.map(d => ({ id: d.id, ...d.data() })));
            }
            const tokensToDecrypt = [];
            allUsers.forEach(u => {
                if (u.state && !DataCipher._cache.has(u.state)) tokensToDecrypt.push(u.state);
                if (u.institute && !DataCipher._cache.has(u.institute)) tokensToDecrypt.push(u.institute);
            });
            if (tokensToDecrypt.length > 0) await DataCipher.decryptBatch([...new Set(tokensToDecrypt)]);
            const stateCounts = {}; const stateCollegeCounts = {};
            allUsers.forEach(u => {
                const state = (u.state ? (DataCipher._cache.get(u.state) || u.state) : "Unknown").trim().toUpperCase();
                const college = (u.institute ? (DataCipher._cache.get(u.institute) || u.institute) : "Unknown").trim().toUpperCase();
                stateCounts[state] = (stateCounts[state] || 0) + 1;
                if (!stateCollegeCounts[state]) stateCollegeCounts[state] = {};
                stateCollegeCounts[state][college] = (stateCollegeCounts[state][college] || 0) + 1;
            });
            let csv = `--- EVENT: ${eventTitle} ---\n--- STATE WISE REGISTRATIONS ---\nState,Total Registrations\n`;
            Object.entries(stateCounts).sort((a, b) => b[1] - a[1]).forEach(([s, c]) => { csv += `"${s.replace(/"/g, '""')}",${c}\n`; });
            csv += "\n\n--- COLLEGE WISE REGISTRATIONS (PER STATE) ---\nState,College,Count\n";
            Object.entries(stateCollegeCounts).forEach(([state, colleges]) => {
                Object.entries(colleges).sort((a, b) => b[1] - a[1]).forEach(([college, count]) => { csv += `"${state.replace(/"/g, '""')}","${college.replace(/"/g, '""')}",${count}\n`; });
            });
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url;
            a.download = `${eventTitle.replace(/[^a-z0-9]/gi, '_')}_Stats_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
            alert("Export complete!");
        } catch (err) { console.error(err); alert("Failed to export event stats."); }
    };

    const handleDeleteEvent = (eventId, title, type = 'event') => {
        setDeleteModal({ isOpen: true, eventId, title, confirmText: '', reason: '', type });
    };

    const confirmDeleteEvent = () => {
        const { eventId, title, confirmText, reason, type } = deleteModal;
        if (confirmText.toLowerCase() !== 'delete') { alert("Type 'delete' to confirm."); return; }
        if (!reason || reason.trim().length < 5) { alert("Please provide a valid reason for deletion."); return; }
        
        const localUser = JSON.parse(localStorage.getItem('user') || "{}");
        const uid = auth.currentUser?.uid || localUser?.uid || 'unknown';
        const email = auth.currentUser?.email || localUser?.email || 'unknown';
        
        const collectionName = type === 'fest' ? 'fests' : 'events';
        
        // Fire and forget to prevent UI hanging
        deleteDoc(doc(db, collectionName, eventId)).catch(err => {
            console.error("Delete failed:", err); 
            alert(`Failed to delete event: ${err.message}`);
        });
        
        addDoc(collection(db, "audit_logs"), {
            action: "EVENT_DELETED",
            details: `Host deleted ${type}: ${title} (${eventId}). Reason: ${reason}`,
            college: localUser?.institute || "",
            performed_by: { uid, email },
            timestamp: serverTimestamp()
        }).catch(err => console.error("Audit log failed:", err));
        
        setDeleteModal(prev => ({ ...prev, isOpen: false, confirmText: '', reason: '' }));
    };

    // ── RENDER ──
    return (
        <div className="host-manage-page">

            {/* ── NAVBAR ── */}
            <nav className="hm-navbar">
                <div className="hm-nav-brand">
                    <img className="hm-nav-logo" src={LogoImage} alt="Hubverse" />
                    <span className="hm-nav-wordmark">HUBVERSE</span>
                </div>
                <div className="hm-nav-links">
                    <span className="hm-nav-link" onClick={() => navigate('/superadmin')}>Home</span>
                    <span className="hm-nav-link active">Host</span>
                    <span className="hm-nav-link" onClick={() => navigate('/transactions')}>Transactions</span>
                    <span className="hm-nav-link" onClick={() => navigate('/hub')}>Hub</span>
                </div>
                <div className="hm-nav-actions" ref={navActionsRef}>
                    <div className="hm-nav-action-wrap">
                        <button
                            type="button"
                            className="hm-nav-icon-btn"
                            aria-label="Search your events"
                            aria-expanded={navSearchOpen}
                            onClick={() => { setNavSearchOpen(o => !o); setOpenMenu(null); }}
                        ><SearchIcon size={22} className="hm-nav-icon" style={{ display: 'block' }} /></button>
                        {navSearchOpen && (
                            <div className="hm-nav-search-box">
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Search your events…"
                                    value={eventSearchTerm}
                                    onChange={(e) => setEventSearchTerm(e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                    <div className="hm-nav-action-wrap">
                        <button
                            type="button"
                            className="hm-nav-icon-btn hm-nav-bell-wrap"
                            aria-label="Notifications"
                            aria-expanded={openMenu === 'bell'}
                            onClick={() => { setOpenMenu(m => (m === 'bell' ? null : 'bell')); setNavSearchOpen(false); }}
                        >
                            <BellIcon size={22} className="hm-nav-icon" style={{ display: 'block' }} />
                            <span className="hm-nav-dot" />
                        </button>
                        {openMenu === 'bell' && (
                            <div className="hm-nav-dropdown">
                                <p className="hm-nav-dropdown-empty">No new notifications</p>
                            </div>
                        )}
                    </div>
                    <div className="hm-nav-action-wrap">
                        <button
                            type="button"
                            className="hm-nav-icon-btn"
                            aria-label="Account menu"
                            aria-expanded={openMenu === 'profile'}
                            onClick={() => { setOpenMenu(m => (m === 'profile' ? null : 'profile')); setNavSearchOpen(false); }}
                        ><ProfileIcon size={22} className="hm-nav-icon" style={{ display: 'block' }} /></button>
                        {openMenu === 'profile' && (
                            <div className="hm-nav-dropdown hm-nav-dropdown--profile">
                                <p className="hm-nav-dropdown-email">{auth.currentUser?.email || 'Host Account'}</p>
                                <button className="hm-nav-dropdown-logout" onClick={handleLogout}>Log Out</button>
                            </div>
                        )}
                    </div>
                </div>
            </nav>

            {/* ── PAGE HEADER ── */}
            <div className="hm-page-header">
                <div className="hm-header-left">
                    <h1 className="hm-page-title">Manage Events</h1>
                    <p className="hm-page-subtitle">Track registrations, manage resources, and oversee your events.</p>
                </div>
                <motion.button
                    className="hm-create-btn"
                    onClick={() => navigate('/host/create')}
                    whileHover={{ y: -3, filter: 'brightness(1.1)' }}
                    whileTap={{ scale: 0.96 }}
                >
                    <PlusIcon className="hm-create-btn-icon" size={22} />
                    Create Event
                </motion.button>
            </div>

            {/* ── FILTER BAR ── */}
            <div className="hm-filter-bar" ref={filterRef}>
                <span className="hm-filter-label">Filter:</span>
                <div className="hm-nav-action-wrap">
                    <div
                        className="hm-filter-select"
                        onClick={() => setFilterOpen(o => !o)}
                        role="button"
                        tabIndex={0}
                    >
                        <span>{filterMonth}</span>
                        <ChevronDownIcon
                            className="hm-filter-chevron"
                            size={16}
                            style={{ transform: filterOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                        />
                    </div>
                    <AnimatePresence>
                        {filterOpen && (
                            <motion.div
                                className="hm-filter-dropdown"
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.18 }}
                            >
                                {availableMonths.map(m => (
                                    <div
                                        key={m}
                                        className={`hm-filter-option ${filterMonth === m ? 'active' : ''}`}
                                        onClick={() => { setFilterMonth(m); setFilterOpen(false); }}
                                    >
                                        {m}
                                    </div>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* ── STATS ROW ── */}
            <div className="hm-stats-row">
                {stats.map((stat, i) => (
                    <motion.div
                        key={i}
                        className="hm-stat-card"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08 }}
                        whileHover={{ y: -4, boxShadow: '0px 16px 30px rgba(139,90,43,0.14)' }}
                    >
                        <div className="hm-stat-icon-wrap">
                            <stat.Icon size={24} style={{ color: 'var(--hm-brown)' }} />
                        </div>
                        <p className="hm-stat-value">{stat.value}</p>
                        <p className="hm-stat-label">{stat.label}</p>
                    </motion.div>
                ))}
            </div>

            {/* ── EVENTS: EMPTY STATE OR GRID ── */}
            {(() => {
                let filteredEvents = eventSearchTerm.trim()
                    ? events.filter(e => (e.title || '').toLowerCase().includes(eventSearchTerm.toLowerCase()))
                    : events;

                if (filterMonth !== 'All months') {
                    filteredEvents = filteredEvents.filter(e => {
                        const raw = e.date || e.startDate;
                        if (!raw) return false;
                        const d = new Date(raw);
                        if (isNaN(d)) return false;
                        return d.toLocaleString('default', { month: 'long', year: 'numeric' }) === filterMonth;
                    });
                }

                if (loading) return <div className="hm-loading">Loading your events...</div>;

                if (events.length === 0) return (
                    <motion.div
                        className="hm-empty-state"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                    >
                        <motion.div
                            className="hm-empty-icon-wrap"
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: 0.1, type: 'spring', stiffness: 200, damping: 14 }}
                        >
                            <CalendarIcon size={32} style={{ color: 'var(--hm-brown)' }} />
                        </motion.div>
                        <h3 className="hm-empty-title">No events yet</h3>
                        <p className="hm-empty-sub">You haven't created any events to manage.</p>
                        <motion.button
                            className="hm-empty-cta"
                            onClick={() => navigate('/host/create')}
                            whileHover={{ x: 4 }}
                            whileTap={{ scale: 0.96 }}
                        >
                            Create Event <ArrowRightIcon size={18} />
                        </motion.button>
                    </motion.div>
                );

                if (filteredEvents.length === 0) return (
                    <motion.div
                        className="hm-empty-state"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                    >
                        <div className="hm-empty-icon-wrap">
                            <SearchIcon size={28} style={{ color: 'var(--hm-brown)' }} />
                        </div>
                        <h3 className="hm-empty-title">No matches</h3>
                        <p className="hm-empty-sub">
                            {eventSearchTerm.trim()
                                ? `No events match "${eventSearchTerm}".`
                                : `No events in ${filterMonth}.`}
                        </p>
                        {(eventSearchTerm.trim() || filterMonth !== 'All months') && (
                            <button
                                className="hm-empty-cta"
                                onClick={() => { setEventSearchTerm(''); setFilterMonth('All months'); }}
                            >
                                Clear filters
                            </button>
                        )}
                    </motion.div>
                );

                return (
                <div className="hm-events-grid">
                    <AnimatePresence>
                        {filteredEvents.map((event, index) => {
                            const regCount = event.registrationsCount || 0;
                            const capacity = event.capacity || event.maxParticipants || 100;
                            const progress = Math.min((regCount / capacity) * 100, 100);
                            const isActive = event.is_active || event.registrationOpen || event.status === 'Active';
                            const isRegClosed = !!event.registrationClosed;

                            // ── Has this event's deadline already passed? ──
                            const rawDate = event.endDate || event.date || event.startDate;
                            const rawTime = event.endTime || event.startTime || event.time;
                            let isCompleted = false;
                            if (rawDate) {
                                const deadline = rawTime ? new Date(`${rawDate}T${rawTime}`) : new Date(rawDate);
                                if (!isNaN(deadline)) {
                                    // If only a date (no time) was given, treat end-of-day as the cutoff
                                    if (!rawTime) deadline.setHours(23, 59, 59, 999);
                                    isCompleted = deadline.getTime() < Date.now();
                                }
                            }

                            return (
                                <motion.div
                                    key={event.id}
                                    className={`hm-event-card ${isCompleted ? 'hm-card--completed' : ''}`}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                    transition={{ delay: index * 0.05 }}
                                >
                                    {/* Thumb */}
                                    <div className="hm-event-thumb">
                                        {event.posterUrl || event.poster || event.coverImage ? (
                                            <img src={event.posterUrl || event.poster || event.coverImage} alt={event.title} />
                                        ) : (
                                            <div style={{ background: 'rgba(139,90,43,0.08)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <TargetIcon size={36} style={{ color: 'var(--hm-brown)', opacity: 0.5 }} />
                                            </div>
                                        )}
                                        <span className={`hm-thumb-badge ${isCompleted ? 'completed' : (isRegClosed ? 'reg-closed' : (isActive ? 'active' : 'draft'))}`}>
                                            {isCompleted ? 'Completed' : (isRegClosed ? 'Reg Closed' : (isActive ? 'Active' : 'Draft'))}
                                        </span>
                                        {event.category && (
                                            <span className="hm-thumb-cat">{event.category}</span>
                                        )}
                                        {event.is_featured && !isCompleted && (
                                            <span className="hm-thumb-featured">
                                                <StarIcon size={11} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                                                Featured
                                            </span>
                                        )}
                                        {isCompleted && (
                                            <span className="hm-completed-ribbon">
                                                <CheckCircleIcon size={12} />
                                                Event Wrapped
                                            </span>
                                        )}
                                        {event.isDelegate && !event.isVolunteerOnly && (
                                            <span style={{ position: 'absolute', bottom: 12, right: 12, padding: '4px 10px', background: 'rgba(139,90,43,0.8)', color: 'white', borderRadius: 8, fontSize: 10, fontWeight: 800 }}>
                                                Delegate
                                            </span>
                                        )}
                                        {event.isVolunteerOnly && (
                                            <span style={{ position: 'absolute', bottom: 12, right: 12, padding: '4px 10px', background: '#2C1B12', color: 'white', borderRadius: 8, fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4 }}>
                                                🛡️ Volunteer Scanner
                                            </span>
                                        )}
                                    </div>

                                    {/* Body */}
                                    <div className="hm-card-body">
                                        <h3 className="hm-card-title">{event.title}</h3>

                                        {/* Stats: Registrations + Price */}
                                        <div className="hm-stats-box">
                                            <div className="hm-stat-col">
                                                <span className="hm-stat-label">Registrations</span>
                                                <p className="hm-stat-value">
                                                    {regCount}<span className="hm-stat-value-muted"> / {capacity}</span>
                                                </p>
                                            </div>
                                            <div className="hm-stat-divider" />
                                            <div className="hm-stat-col">
                                                <span className="hm-stat-label">Price</span>
                                                <p className="hm-stat-value hm-stat-value--price">
                                                    {event.isPaidEvent && event.eventFee ? `₹${event.eventFee}` : 'Free'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="hm-progress-bg">
                                            <motion.div
                                                className="hm-progress-fill"
                                                initial={{ width: 0 }}
                                                animate={{ width: `${progress}%` }}
                                                transition={{ duration: 1.2, ease: "easeOut" }}
                                            />
                                        </div>

                                        {/* Date / time / venue */}
                                        <div className="hm-meta-row">
                                            <span className="hm-meta-item">
                                                <CalendarIcon size={14} /> {formatDisplayDate(event.date || event.startDate)}
                                            </span>
                                            <span className="hm-meta-item">
                                                <ClockIcon size={14} /> {formatDisplayTime(event.startTime || event.time)}
                                            </span>
                                        </div>
                                        {event.venue && (
                                            <div className="hm-meta-row hm-meta-row--venue">
                                                <span className="hm-meta-item">
                                                    <PinIcon size={14} /> {event.venue}
                                                </span>
                                            </div>
                                        )}

                                        {!event.isVolunteerOnly && (
                                            <>
                                                {/* Toggle switches */}
                                                {!isSuperAdmin && (
                                                    <div className="hm-switches-box">
                                                        <div className="hm-switch-row">
                                                            <span className="hm-switch-label"><QrIcon size={15} /> Scan QR</span>
                                                            <label className="switch" onClick={(e) => e.stopPropagation()}>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={event.qrScanningEnabled !== undefined ? event.qrScanningEnabled : (event.qrScanning !== undefined ? !!event.qrScanning : false)}
                                                                    onChange={() => {
                                                                        const currentVal = event.qrScanningEnabled !== undefined ? event.qrScanningEnabled : (event.qrScanning !== undefined ? !!event.qrScanning : false);
                                                                        handleToggleSetting(event.id, 'qrScanningEnabled', !currentVal);
                                                                    }}
                                                                />
                                                                <span className="slider"></span>
                                                            </label>
                                                        </div>
                                                        <div className="hm-switch-row">
                                                            <span className="hm-switch-label"><UserCheckIcon size={15} /> Registration Open</span>
                                                            <label className="switch" onClick={(e) => e.stopPropagation()}>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={event.registrationEnabled !== undefined ? event.registrationEnabled : !event.registrationClosed}
                                                                    onChange={() => {
                                                                        const currentVal = event.registrationEnabled !== undefined ? event.registrationEnabled : !event.registrationClosed;
                                                                        handleToggleSetting(event.id, 'registrationEnabled', !currentVal);
                                                                    }}
                                                                />
                                                                <span className="slider"></span>
                                                            </label>
                                                        </div>
                                                        <div className="hm-switch-row">
                                                            <span className="hm-switch-label"><FeedbackIcon size={15} /> Feedback</span>
                                                            <label className="switch" onClick={(e) => e.stopPropagation()}>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={event.feedbackEnabled !== undefined ? event.feedbackEnabled : (event.feedbackOpen !== undefined ? !!event.feedbackOpen : false)}
                                                                    onChange={() => {
                                                                        const currentVal = event.feedbackEnabled !== undefined ? event.feedbackEnabled : (event.feedbackOpen !== undefined ? !!event.feedbackOpen : false);
                                                                        handleToggleSetting(event.id, 'feedbackEnabled', !currentVal);
                                                                    }}
                                                                />
                                                                <span className="slider"></span>
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Action grid */}
                                                <div className="hm-matrix-grid">
                                                    {(event.hostUid === (auth.currentUser?.uid || localUser?.uid) || localUser?.role === 'master') && (
                                                        <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => navigate(`/host/edit/${event.id}`)}>
                                                            <EditIcon className="hm-matrix-btn-icon" />
                                                            <span className="hm-matrix-btn-label">Edit</span>
                                                        </motion.div>
                                                    )}
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => setShareModal({ isOpen: true, event, mode: 'link' })}>
                                                        <LinkIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">Link</span>
                                                    </motion.div>
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => setShareModal({ isOpen: true, event, mode: 'qr' })}>
                                                        <QrIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">Reg QR</span>
                                                    </motion.div>
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => setShareModal({ isOpen: true, event, mode: 'feedback' })}>
                                                        <FeedbackIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">FB QR</span>
                                                    </motion.div>
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => alert("Certificates module coming soon...")}>
                                                        <CertIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">Cert</span>
                                                    </motion.div>
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => alert("Quiz module coming soon...")}>
                                                        <QuizIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">Quiz</span>
                                                    </motion.div>
                                                    <motion.div className="hm-matrix-btn" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => setShareModal({ isOpen: true, event, mode: 'sub' })}>
                                                        <LayersIcon className="hm-matrix-btn-icon" />
                                                        <span className="hm-matrix-btn-label">Sub</span>
                                                    </motion.div>
                                                    {(event.hostUid === (auth.currentUser?.uid || localUser?.uid) || localUser?.role === 'master') && (
                                                        <motion.div className="hm-matrix-btn hm-matrix-btn--danger" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} onClick={() => handleDeleteEvent(event.id, event.title, event.type)}>
                                                            <TrashIcon className="hm-matrix-btn-icon" style={{ color: '#ef4444' }} />
                                                            <span className="hm-matrix-btn-label" style={{ color: '#ef4444' }}>Delete</span>
                                                        </motion.div>
                                                    )}
                                                </div>

                                                {/* Quick links: Resources / Budget / Volunteers / Insights / Attendance / Export */}
                                                <div className="hm-quicklinks-row">
                                                    <motion.span
                                                        className="hm-quicklink"
                                                        whileHover={{ y: -2, color: 'var(--hm-brown)' }}
                                                        onClick={() => navigate(`/host/resources/${event.id}`)}
                                                    >
                                                        <FolderIcon size={13} /> Resources
                                                    </motion.span>
                                                    <motion.span
                                                        className="hm-quicklink"
                                                        whileHover={{ y: -2, color: 'var(--hm-brown)' }}
                                                        onClick={() => navigate(`/host/budget/${event.id}`)}
                                                    >
                                                        <WalletIcon size={13} /> Budget
                                                    </motion.span>
                                                    <motion.span
                                                        className="hm-quicklink"
                                                        whileHover={{ y: -2, color: 'var(--hm-brown)' }}
                                                        onClick={() => navigate(`/host/volunteers/${event.id}`)}
                                                    >
                                                        <UserCheckIcon size={13} /> Volunteers
                                                    </motion.span>
                                                    <motion.span
                                                        className="hm-quicklink"
                                                        whileHover={{ y: -2, color: 'var(--hm-brown)' }}
                                                        onClick={() => navigate(`/host/feedback/${event.id}?view=analytics`)}
                                                    >
                                                        <InsightIcon size={13} /> Insights
                                                    </motion.span>
                                                    <motion.span
                                                        className="hm-quicklink"
                                                        whileHover={{ y: -2, color: 'var(--hm-brown)' }}
                                                        onClick={() => handleExportEventCounts(event.id, event.title)}
                                                    >
                                                        <ChartIcon size={13} /> Export
                                                    </motion.span>
                                                </div>
                                            </>
                                        )}

                                        {/* Footer actions */}
                                        <div className="hm-card-footer">
                                            {event.isVolunteerOnly ? (
                                                <motion.button
                                                    className="hm-footer-btn hm-btn-dark"
                                                    onClick={() => navigate(`/host/attendees/${event.id}`)}
                                                    whileHover={{ y: -2 }}
                                                    whileTap={{ scale: 0.97 }}
                                                    style={{ width: '100%', background: '#8B5A2B', color: 'white', fontWeight: 700 }}
                                                >
                                                    <PeopleIcon className="hm-footer-btn-icon" size={16} /> Open Check-In Scanner
                                                </motion.button>
                                            ) : (
                                                <>
                                                    <motion.button
                                                        className="hm-footer-btn hm-btn-dark"
                                                        onClick={() => navigate(`/host/attendees/${event.id}`)}
                                                        whileHover={{ y: -2 }}
                                                        whileTap={{ scale: 0.97 }}
                                                    >
                                                        <PeopleIcon className="hm-footer-btn-icon" size={16} /> Attendees
                                                    </motion.button>
                                                    <motion.button
                                                        className="hm-footer-btn hm-btn-dark"
                                                        onClick={() => setAnnounceModal({ isOpen: true, eventId: event.id, title: event.title })}
                                                        whileHover={{ y: -2 }}
                                                        whileTap={{ scale: 0.97 }}
                                                    >
                                                        <MegaphoneIcon className="hm-footer-btn-icon" size={16} /> Announce
                                                    </motion.button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
                );
            })()}

            {/* ── SHARE MODAL ── */}
            <ShareModal
                isOpen={shareModal.isOpen}
                onClose={() => setShareModal({ ...shareModal, isOpen: false })}
            />

            {/* ── ANNOUNCE MODAL ── */}
            <EliteBroadcaster
                isOpen={announceModal.isOpen}
                onClose={() => setAnnounceModal({ ...announceModal, isOpen: false })}
                eventId={announceModal.eventId}
                eventTitle={announceModal.title}
            />

            {/* ── DELETE CONFIRMATION MODAL ── */}
            {createPortal(
                <AnimatePresence>
                    {deleteModal.isOpen && (
                        <div className="elite-overlay" onClick={() => setDeleteModal({ ...deleteModal, isOpen: false })}>
                            <motion.div
                                className="elite-container"
                                initial={{ scale: 0.9, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.9, opacity: 0 }}
                                onClick={e => e.stopPropagation()}
                            >
                                <div className="delete-warning-icon"><WarningIcon size={32} /></div>
                                <h2 style={{ color: '#ef4444', marginBottom: 8, fontFamily: 'Inter', fontWeight: 900 }}>
                                    Critical Security Check
                                </h2>
                                <p style={{ marginBottom: 24, opacity: 0.7, lineHeight: 1.5 }}>
                                    You are about to permanently erase <strong>{deleteModal.title}</strong>.
                                    All registration data and logs will be lost.
                                </p>

                                <div className="elite-field-group">
                                    <label className="elite-label">Type "delete" to continue</label>
                                    <input
                                        className="elite-input"
                                        type="text"
                                        placeholder="delete"
                                        value={deleteModal.confirmText}
                                        onChange={e => setDeleteModal({ ...deleteModal, confirmText: e.target.value })}
                                    />
                                </div>

                                <div className="elite-field-group">
                                    <label className="elite-label">Deletion Reason (Required)</label>
                                    <textarea
                                        className="elite-input elite-textarea"
                                        placeholder="Why are you removing this event?"
                                        rows={2}
                                        value={deleteModal.reason}
                                        onChange={e => setDeleteModal({ ...deleteModal, reason: e.target.value })}
                                    />
                                </div>

                                <div className="elite-footer">
                                    <button className="elite-cancel" onClick={() => setDeleteModal({ ...deleteModal, isOpen: false })}>
                                        Keep Event
                                    </button>
                                    <button
                                        className="elite-send delete-execute-btn"
                                        disabled={deleteModal.confirmText.toLowerCase() !== 'delete' || !deleteModal.reason || deleteModal.reason.length < 5}
                                        onClick={confirmDeleteEvent}
                                    >
                                        <TrashIcon size={15} style={{ marginRight: 6, verticalAlign: '-3px' }} />Confirm Erase
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
};

export default SuperAdminHostManage;