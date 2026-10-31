import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { auth, db, functions } from '../../config/firebase';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, deleteDoc, runTransaction, addDoc, increment, writeBatch, arrayRemove, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import AttendanceScanner from '../../components/Host/AttendanceScanner';
import QrService from '../../services/QrService';
import IdentityService from "../../services/IdentityService";
import { normalizeInstitute, normalizeYear } from "../../utils/DataNormalizer";
import DataCipher from '../../utils/DataCipher';
import NotificationService from '../../services/NotificationService';
import Skeleton from '../../components/Common/Skeleton';
import LogoImage from '../../assets/Logo2.png';
import './HostAttendees.css';

// ── Line icons (replace emoji) — inherit color via currentColor so they always
// match whatever brand/utility color is set on their parent, same pattern as
// HostManage.jsx so every screen stays visually consistent. ──
const Icon = ({ size = 16, className, style, children }) => (
    <svg
        className={className}
        style={style}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        {children}
    </svg>
);

const StarIcon = (p) => <Icon {...p}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></Icon>;
const CheckIcon = (p) => <Icon {...p}><polyline points="20 6 9 17 4 12" /></Icon>;
const BoltIcon = (p) => <Icon {...p}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></Icon>;
const FileTextIcon = (p) => <Icon {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></Icon>;
const PlusIcon = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const CheckCircleIcon = (p) => <Icon {...p}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></Icon>;
const XIcon = (p) => <Icon {...p}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></Icon>;

const escapeHtml = (unsafe) => {
    return (unsafe || "").toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
};

const getBaseTicketPrice = (attendee) => {
    const rawBase = Number(attendee?.basePrice || 0);
    const rawFinal = Number(attendee?.finalPrice || attendee?.amount || 0);
    if (rawBase > 0 && rawBase <= rawFinal) return Math.round(rawBase);
    if (rawFinal > 0) return Math.round(rawFinal / 1.027);
    return Math.round(rawBase || rawFinal || 0);
};

const HostAttendees = () => {
    const { eventId } = useParams();
    const navigate = useNavigate();

    const storedUser = localStorage.getItem("user");
    const localUser = storedUser ? JSON.parse(storedUser) : {};
    const localRole = (localUser?.role || "").toLowerCase();
    const isSuperAdmin = localRole === 'superadmin' || localRole === 'master';
    const { handleBack } = useSmartBack();

    const [attendees, setAttendees] = useState([]);
    const [eventData, setEventData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [lastScanTime, setLastScanTime] = useState(null);

    // Column Filters
    const [filters, setFilters] = useState({
        branch: "",
        payment: "",
        attendance: "",
        amount: "",
        dateRange: ""
    });

    // Scanner State
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanFeedback, setScanFeedback] = useState(null); // { name, mode } | null
    const [isManualRegOpen, setIsManualRegOpen] = useState(false);
    const [selectedAttendee, setSelectedAttendee] = useState(null);
    const [isVolunteerOnly, setIsVolunteerOnly] = useState(false);
    const [sessionScannedList, setSessionScannedList] = useState([]);
    const [sessionScannedIds, setSessionScannedIds] = useState([]);

    // 🎹 KEYBOARD UX: Close on ESC
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') setSelectedAttendee(null);
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, []);

    useEffect(() => {
        let unsubscribe = () => {};

        const fetchData = async () => {
            setLoading(true);
            try {
                // 1. Fetch Event Context
                let eventSnap = await getDoc(doc(db, "events", eventId));
                let type = 'event';

                if (!eventSnap.exists()) {
                    eventSnap = await getDoc(doc(db, "fests", eventId));
                    type = 'fest';
                }

                if (eventSnap.exists()) {
                    const data = { ...eventSnap.data(), type };

                    // Security fix: prevent host-to-host data theft
                    const storedUser = localStorage.getItem("user");
                    const currentUser = storedUser ? JSON.parse(storedUser) : null;
                    const uid = currentUser?.uid || currentUser?.id;
                    const userRole = (currentUser?.role || "USER").toUpperCase();

                    const isOwner = 
                        data.hostUid === uid || 
                        data.hostId === uid || 
                        data.creatorId === uid || 
                        data.creatorUid === uid || 
                        data.createdBy === uid || 
                        data.user_id === uid || 
                        data.adminId === uid || 
                        data.authorId === uid || 
                        data.organizerId === uid || 
                        (Array.isArray(data.admins) && data.admins.includes(uid)) ||
                        (Array.isArray(data.delegatedAdmins) && data.delegatedAdmins.includes(uid));
                    const isHeadAdmin = userRole === 'HEADADMIN' || userRole === 'MASTER';
                    const isSuperAdminForCollege = userRole === 'SUPERADMIN' && data.college && currentUser?.institute === data.college;
                    const canAccess = isOwner || isHeadAdmin || isSuperAdminForCollege;

                    if (!canAccess) {
                        let volAllowed = false;
                        if (currentUser?.email) {
                            const volSnap = await getDocs(query(
                                collection(db, "event_volunteers"),
                                where("eventId", "==", eventId),
                                where("email", "==", currentUser.email.toLowerCase())
                            ));
                            if (!volSnap.empty) {
                                volAllowed = true;
                                setIsVolunteerOnly(true);
                            }
                        }
                        if (!volAllowed) {
                            console.error("Security Alert: Unauthorized access attempt to event", eventId);
                            alert("Access Denied: You do not have permission to manage check-ins for this event.");
                            navigate('/my-events');
                            return;
                        }
                    } else {
                        setIsVolunteerOnly(false);
                    }

                    setEventData(data);
                } else {
                    console.error("Event not found in either events or fests:", eventId);
                }

                // 2. ⚡ REAL-TIME REGISTRATIONS LISTENER
                const q = query(
                    collection(db, "registrations"),
                    where("eventId", "==", eventId)
                );

                unsubscribe = onSnapshot(q, async (querySnapshot) => {
                    const rawData = querySnapshot.docs
                        .map(doc => ({ id: doc.id, ...doc.data() }))
                        .filter(reg => reg.status !== 'payment_pending' && reg.email && reg.email.trim() !== ""); // Exclude abandoned checkouts and ghost records

                    // 3. SENTINEL IDENTITY RESOLVER: Heal "Ghost" Registrations & Decrypt Data
                    const resolvedData = await Promise.all(rawData.map(async (reg) => {
                        // Decrypt core fields
                        const decryptedReg = {
                            ...reg,
                            name: (await DataCipher.decrypt(reg.name)) || reg.name,
                            email: (await DataCipher.decrypt(reg.email)) || reg.email,
                            phone: (await DataCipher.decrypt(reg.phone || reg.mobile)) || reg.phone || reg.mobile,
                            foodChoice: await DataCipher.decrypt(reg.foodChoice),
                            vehicleEntry: await DataCipher.decrypt(reg.vehicleEntry),
                        };

                        // Decrypt registration_data or formData object
                        let rawDataObj = reg.registration_data || reg.formData || reg.responses || {};
                        
                        // Deep resolution: If registration_data is empty or missing, fetch from user's subcollection
                        if ((!rawDataObj || Object.keys(rawDataObj).length === 0) && reg.uid && reg.id) {
                            try {
                                const subRegSnap = await getDoc(doc(db, "users", reg.uid, "registrations", reg.id));
                                if (subRegSnap.exists()) {
                                    const subData = subRegSnap.data();
                                    rawDataObj = subData.registration_data || subData.formData || subData.responses || {};
                                }
                            } catch (e) {
                                // Silent fallback
                            }
                        }

                        if (rawDataObj) {
                            const decryptedEntries = await Promise.all(
                                Object.entries(rawDataObj).map(async ([k, v]) => {
                                    if (typeof v === 'string') {
                                        const decrypted = await DataCipher.decrypt(v);
                                        return [k, decrypted || v];
                                    }
                                    return [k, v];
                                })
                            );
                            decryptedReg.registration_data = Object.fromEntries(decryptedEntries);
                        }

                        // Deep-resolve identity and latest profile details from the user profile
                        if (reg.uid) {
                            try {
                                const userSnap = await getDoc(doc(db, "users", reg.uid));
                                if (userSnap.exists()) {
                                    const u = userSnap.data();
                                    const profileName = (await DataCipher.decrypt(u.name)) || u.name || u.displayName;

                                    // Prioritize live profile name if present
                                    if (profileName && profileName !== "Anonymous Member") {
                                        decryptedReg.name = profileName;
                                    } else if (!decryptedReg.name || decryptedReg.name === "Anonymous Member") {
                                        decryptedReg.name = u.name || "Anonymous Member";
                                        decryptedReg.email = u.email || "No Email";
                                    }

                                    // Fill in / refresh academic & contact info from profile
                                    decryptedReg.phone = decryptedReg.phone || (await DataCipher.decrypt(u.phone || u.mobile));
                                    const userProfileInst = (await DataCipher.decrypt(u.institute || u.college || u.university || u.institute_name || u.organization || u.company || u.workplace)) || u.institute || u.college || u.university;
                                    if (userProfileInst && userProfileInst !== 'OTHER' && userProfileInst !== 'Other') {
                                        decryptedReg.institute = userProfileInst;
                                    } else if (!decryptedReg.institute) {
                                        decryptedReg.institute = userProfileInst || 'Other';
                                    }
                                    decryptedReg.branch = decryptedReg.branch || (await DataCipher.decrypt(u.branch || u.department || u.designation));
                                    decryptedReg.year = decryptedReg.year || (await DataCipher.decrypt(u.year || u.batch));
                                    decryptedReg.roll_no = decryptedReg.roll_no || (await DataCipher.decrypt(u.roll_no || u.employee_id || u.id_card));
                                    decryptedReg.state = decryptedReg.state || (u.state ? await DataCipher.decrypt(u.state) : '');
                                    decryptedReg.role = decryptedReg.role || (u.role || 'student').toLowerCase();
                                    decryptedReg.company = decryptedReg.company || (await DataCipher.decrypt(u.company));
                                    decryptedReg.job_title = decryptedReg.job_title || (await DataCipher.decrypt(u.job_title));
                                }
                            } catch (e) {
                                console.error("Deep Identity Resolution Failed for UID:", reg.uid);
                            }
                        }

                        return decryptedReg;
                    }));

                    // Normalize team structure: ensure every member/leader of a team shares exact teamId and teamName
                    const teamByMap = {};
                    resolvedData.forEach(a => {
                        const tId = (a.teamId || a.registration_data?.teamId || a.formData?.teamId || '').trim();
                        const tName = (a.teamName || a.registration_data?.teamName || a.formData?.teamName || '').trim();
                        if (tId || tName) {
                            // Canonical grouping key is lowercased teamName (or teamId if no name provided)
                            const canonicalKey = (tName || tId).toLowerCase().trim();
                            if (!teamByMap[canonicalKey]) {
                                teamByMap[canonicalKey] = {
                                    teamName: tName || "Unnamed Team",
                                    teamId: tId || `TEAM-${(tName || 'ID').toUpperCase().replace(/[^A-Z0-9]/g, '')}`
                                };
                            } else {
                                if (tName && teamByMap[canonicalKey].teamName === "Unnamed Team") {
                                    teamByMap[canonicalKey].teamName = tName;
                                }
                                // If we find a real teamId (like #TEAM-97AE652F instead of a fallback hash), adopt it for all members
                                if (tId && (!teamByMap[canonicalKey].teamId || teamByMap[canonicalKey].teamId.startsWith('TEAM-RFB') || teamByMap[canonicalKey].teamId === `TEAM-${tName.toUpperCase()}`)) {
                                    teamByMap[canonicalKey].teamId = tId;
                                }
                            }
                        }
                    });

                    const normalizedData = resolvedData.map(a => {
                        const tId = (a.teamId || a.registration_data?.teamId || a.formData?.teamId || '').trim();
                        const tName = (a.teamName || a.registration_data?.teamName || a.formData?.teamName || '').trim();
                        const tRole = (a.teamRole || a.registration_data?.teamRole || a.formData?.teamRole || '').trim();

                        if (tId || tName || tRole) {
                            const canonicalKey = (tName || tId).toLowerCase().trim();
                            const unified = teamByMap[canonicalKey] || { teamId: tId, teamName: tName };
                            const finalTeamName = unified.teamName || tName || "Unnamed Team";
                            const finalTeamId = unified.teamId || tId || `TEAM-${finalTeamName.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
                            return {
                                ...a,
                                teamId: finalTeamId,
                                teamName: finalTeamName,
                                teamRole: (tRole || (a.isLeader || a.isTeamLeader ? 'leader' : 'member')).toLowerCase()
                            };
                        }
                        return a;
                    });

                    setAttendees(normalizedData);
                    setLoading(false);
                }, (error) => {
                    console.error("Registrations Listener Error:", error);
                    setLoading(false);
                });

            } catch (error) {
                console.error("Fetch Data Error:", error);
                setLoading(false);
            }
        };

        fetchData();
        return () => unsubscribe();
    }, [eventId, navigate]);

    const handleServiceRedeem = async (regId, serviceType, forceStatus = null) => {
        const attendee = attendees.find(a => a.id === regId);
        if (!attendee) return;

        try {
            const storedUserStr = localStorage.getItem("user");
            const currentUserObj = storedUserStr ? JSON.parse(storedUserStr) : null;
            const scannerEmail = currentUserObj?.email?.toLowerCase() || '';
            const scannerName = currentUserObj?.name || currentUserObj?.displayName || scannerEmail || 'Volunteer';
            const scannerUid = currentUserObj?.uid || currentUserObj?.id || '';

            const regRef = doc(db, "registrations", regId);
            const field = serviceType === 'food' ? 'foodScanned' : 'vehicleScanned';
            const newValue = forceStatus !== null ? forceStatus : !attendee[field];

            const updatePayload = {
                [field]: newValue,
                [`${field}At`]: newValue ? new Date().toISOString() : null,
                scannedByEmail: scannerEmail,
                scannedByName: scannerName,
                scannedByUid: scannerUid
            };

            await updateDoc(regRef, updatePayload);
            setAttendees(prev => prev.map(a => a.id === regId ? { ...a, ...updatePayload } : a));
            console.log(`Service ${serviceType} updated for ${attendee.name} to ${newValue}`);

            if (newValue) {
                setSessionScannedIds(prev => prev.includes(regId) ? prev : [...prev, regId]);
                setSessionScannedList(prev => [
                    {
                        id: regId,
                        name: attendee.name || 'Participant',
                        roll_no: attendee.roll_no || '',
                        mode: serviceType || 'service',
                        scannedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                    },
                    ...prev.filter(item => item.id !== regId)
                ]);
            }
        } catch (error) {
            console.error("Service Update Failure:", error);
        }
    };

    const handlePromoteWaitlist = async (regId) => {
        const attendee = attendees.find(a => a.id === regId);
        if (!attendee || attendee.status !== 'waitlisted') return;

        if (!window.confirm(`Are you sure you want to promote ${attendee.name} from the waitlist to fully registered? They will receive an approval email.`)) {
            return;
        }

        try {
            const eventRef = doc(db, eventData?.type === 'fest' ? 'fests' : 'events', eventId);
            const regRef = doc(db, "registrations", regId);

            await runTransaction(db, async (transaction) => {
                const eventDoc = await transaction.get(eventRef);
                if (!eventDoc.exists()) throw new Error("Event not found");

                const data = eventDoc.data();

                // 1. Update counts atomically
                transaction.update(eventRef, {
                    registrationsCount: Math.max(0, (data.registrationsCount || 0) + 1),
                    waitlist_count: Math.max(0, (data.waitlist_count || 1) - 1)
                });

                // 2. Update the registration status
                transaction.update(regRef, { status: 'approved' });
            });

            // 3. Update local state
            setAttendees(prev => prev.map(a => a.id === regId ? { ...a, status: 'approved' } : a));

            // 4. Send Approval Email via Extension
            if (attendee.email) {
                await addDoc(collection(db, "mail"), {
                    to: attendee.email,
                    message: {
                        subject: `Waitlist Approved: ${eventData?.title || 'Event'}`,
                        html: `
                            <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; background: #fff; border-radius: 24px; overflow: hidden; border: 1px solid #f0f0f0;">
                                <div style="background: #2D9B4F; padding: 40px; text-align: center;">
                                    <h1 style="color: #fff; margin: 0; font-size: 24px;">Waitlist Approved!</h1>
                                </div>
                                <div style="padding: 40px; color: #1a1a1a; line-height: 1.6;">
                                    <h2 style="color: #3F2E29; margin-top: 0;">Good news, ${escapeHtml(attendee.name)}!</h2>
                                    <p>A spot has opened up, and you have been officially moved off the waitlist and registered for <strong>${escapeHtml(eventData?.title)}</strong>.</p>
                                    <p>Your QR pass is now active and ready for check-in.</p>
                                    <p style="margin-top: 30px; font-size: 14px; color: #666;">
                                        See you there!<br>
                                        <strong>The Hubverse Team</strong>
                                    </p>
                                </div>
                            </div>
                        `
                    }
                });
            }
            alert(`Successfully promoted ${attendee.name} to registered status.`);
        } catch (error) {
            console.error("Failed to promote user:", error);
            alert("Failed to promote user: " + error.message);
        }
    };

    const handleApproveRegistration = async (regId) => {
        const attendee = attendees.find(a => a.id === regId);
        if (!attendee) return;

        if (!window.confirm(`Accept registration request for ${attendee.name}? They will be marked as registered and receive an approval email and notification.`)) {
            return;
        }

        try {
            const eventRef = doc(db, eventData?.type === 'fest' ? 'fests' : 'events', eventId);
            const regRef = doc(db, "registrations", regId);
            const attendeeUid = attendee.uid || regId.split('_')[0];
            const userSubRegRef = doc(db, "users", attendeeUid, "registrations", regId);

            await runTransaction(db, async (transaction) => {
                const eventDoc = await transaction.get(eventRef);
                if (!eventDoc.exists()) throw new Error("Event not found");

                const data = eventDoc.data();

                // 1. Increment registration count
                transaction.update(eventRef, {
                    registrationsCount: Math.max(0, (data.registrationsCount || 0) + 1)
                });

                // 2. Update registration status
                transaction.update(regRef, { 
                    status: 'approved',
                    approvalStatus: 'approved',
                    approvedAt: serverTimestamp() 
                });

                transaction.set(userSubRegRef, { 
                    status: 'approved',
                    approvalStatus: 'approved',
                    approvedAt: serverTimestamp() 
                }, { merge: true });
            });

            // 3. Update local state
            setAttendees(prev => prev.map(a => a.id === regId ? { ...a, status: 'approved', approvalStatus: 'approved' } : a));

            // 4. Send In-App Notification
            if (attendeeUid) {
                await NotificationService.sendRegistrationApprovedNotification(attendeeUid, eventData?.title || 'Event');
            }

            // 5. Send Approval Email via Trigger Email extension
            if (attendee.email) {
                await addDoc(collection(db, "mail"), {
                    to: attendee.email,
                    message: {
                        subject: `Registration Approved: ${eventData?.title || 'Event'} 🎉`,
                        html: `
                            <div style="font-family: 'Inter', -apple-system, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #eaeaea;">
                                <div style="background: linear-gradient(135deg, #10B981 0%, #059669 100%); padding: 36px 24px; text-align: center;">
                                    <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">Registration Approved! 🎉</h1>
                                </div>
                                <div style="padding: 32px 24px; color: #1e293b; line-height: 1.6;">
                                    <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Great news, ${escapeHtml(attendee.name)}!</h2>
                                    <p>Your registration request for <strong>${escapeHtml(eventData?.title || 'the event')}</strong> has been approved by the organizer.</p>
                                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin: 24px 0;">
                                        <p style="margin: 0 0 8px 0; font-size: 14px; color: #64748b;"><strong>Event:</strong> ${escapeHtml(eventData?.title || 'Event')}</p>
                                        <p style="margin: 0 0 8px 0; font-size: 14px; color: #64748b;"><strong>Status:</strong> <span style="color: #10B981; font-weight: 600;">Confirmed & Approved</span></p>
                                    </div>
                                    <p>Your digital pass and QR code are now active! You can view and download your ticket anytime from your <strong>My Events</strong> dashboard.</p>
                                    <p style="margin-top: 32px; font-size: 13px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px;">
                                        Best regards,<br>
                                        <strong>The Hubverse Team</strong>
                                    </p>
                                </div>
                            </div>
                        `
                    }
                }).catch(e => console.warn("Email trigger error:", e));
            }

            alert(`Successfully approved registration for ${attendee.name}!`);
        } catch (error) {
            console.error("Failed to approve registration:", error);
            alert("Failed to approve registration: " + error.message);
        }
    };

    const handleRejectRegistration = async (regId) => {
        const attendee = attendees.find(a => a.id === regId);
        if (!attendee) return;

        if (!window.confirm(`Reject registration request for ${attendee.name}? They will be notified.`)) {
            return;
        }

        try {
            const regRef = doc(db, "registrations", regId);
            const attendeeUid = attendee.uid || regId.split('_')[0];
            const userSubRegRef = doc(db, "users", attendeeUid, "registrations", regId);

            await updateDoc(regRef, { 
                status: 'rejected',
                approvalStatus: 'rejected',
                rejectedAt: serverTimestamp() 
            });

            await setDoc(userSubRegRef, { 
                status: 'rejected',
                approvalStatus: 'rejected',
                rejectedAt: serverTimestamp() 
            }, { merge: true });

            // Update local state
            setAttendees(prev => prev.map(a => a.id === regId ? { ...a, status: 'rejected', approvalStatus: 'rejected' } : a));

            // Send In-App Notification
            if (attendeeUid) {
                await NotificationService.sendRegistrationRejectedNotification(attendeeUid, eventData?.title || 'Event');
            }

            // Send Rejection Email via Trigger Email
            if (attendee.email) {
                await addDoc(collection(db, "mail"), {
                    to: attendee.email,
                    message: {
                        subject: `Registration Update: ${eventData?.title || 'Event'}`,
                        html: `
                            <div style="font-family: 'Inter', -apple-system, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #eaeaea;">
                                <div style="background: linear-gradient(135deg, #EF4444 0%, #DC2626 100%); padding: 36px 24px; text-align: center;">
                                    <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700;">Registration Update</h1>
                                </div>
                                <div style="padding: 32px 24px; color: #1e293b; line-height: 1.6;">
                                    <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Hello, ${escapeHtml(attendee.name)}</h2>
                                    <p>Thank you for your interest in <strong>${escapeHtml(eventData?.title || 'the event')}</strong>.</p>
                                    <p>We regret to inform you that your registration request could not be approved at this time by the organizer.</p>
                                    <p style="margin-top: 32px; font-size: 13px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px;">
                                        Best regards,<br>
                                        <strong>The Hubverse Team</strong>
                                    </p>
                                </div>
                            </div>
                        `
                    }
                }).catch(e => console.warn("Email trigger error:", e));
            }

            alert(`Registration request for ${attendee.name} was rejected.`);
        } catch (error) {
            console.error("Failed to reject registration:", error);
            alert("Failed to reject registration: " + error.message);
        }
    };

    const handleManualRegister = async (formData) => {
        const storedUser = localStorage.getItem("user");
        const currentUser = storedUser ? JSON.parse(storedUser) : null;
        const hostUid = currentUser?.uid || currentUser?.id || auth?.currentUser?.uid || "host_manual";

        try {
            const regId = `HOST_ADD_${Date.now()}`;
            const timestamp = serverTimestamp();
            
            const cleanFormData = {
                name: formData?.name || 'Anonymous Walk-in',
                email: formData?.email || 'walkin@example.com',
                phone: formData?.phone || '',
                branch: formData?.branch || '',
                roll_no: formData?.roll_no || ''
            };

            const guestUid = `guest_${Date.now()}`;
            const regData = {
                ...cleanFormData,
                eventId: eventId || "",
                uid: guestUid, 
                paid: true,
                paymentStatus: "cash",
                paymentId: `HOST_CASH_${Date.now()}`,
                orderId: `HOST_ORDER_${Date.now()}`,
                status: "approved",
                timestamp,
                attended: true,
                attendedAt: new Date().toISOString(),
                registration_data: {
                    ...cleanFormData,
                    source: 'Host_Manual_Entry',
                    registeredBy: hostUid
                }
            };

            await setDoc(doc(db, "registrations", regId), regData);
            try {
                await setDoc(doc(db, "users", guestUid, "registrations", regId), { ...regData, regId });
            } catch (subErr) {
                console.warn("Manual subcollection sync warning:", subErr);
            }

            alert(`${cleanFormData.name} added and checked-in!`);
            setIsManualRegOpen(false);
        } catch (error) {
            console.error("Manual Registration Error:", error);
            alert(`Error: Failed to add participant. ${error?.message || ''}`);
        }
    };

    const handleCheckIn = async (regId, forceStatus = null, scanMode = "entry") => {
        const startTime = performance.now();

        // Find attendee locally first to verify existence in this event
        const currentAttendee = attendees.find(a => a.id === regId);
        if (!currentAttendee && forceStatus === null) {
            console.error("Check-In Denied: Attendee not found in this event list.");
            return;
        }

        try {
            const storedUserStr = localStorage.getItem("user");
            const currentUserObj = storedUserStr ? JSON.parse(storedUserStr) : null;
            const scannerEmail = currentUserObj?.email?.toLowerCase() || '';
            const scannerName = currentUserObj?.name || currentUserObj?.displayName || scannerEmail || 'Volunteer';
            const scannerUid = currentUserObj?.uid || currentUserObj?.id || '';

            const regRef = doc(db, "registrations", regId);
            let updatePayload = {};
            let localUpdate = {};

            if (scanMode === "exit") {
                // HANDLE EXIT
                const isExiting = forceStatus !== null ? forceStatus : !currentAttendee.exited;
                updatePayload = {
                    exited: isExiting,
                    exitedAt: isExiting ? new Date().toISOString() : null
                };
                localUpdate = { exited: isExiting };
                console.log(`Command Center: Processing EXIT for ${currentAttendee.name}`);
            } else {
                // HANDLE ENTRY (Existing logic)
                const isEntering = forceStatus !== null ? forceStatus : !currentAttendee.attended;
                updatePayload = {
                    attended: isEntering,
                    attendedAt: isEntering ? new Date().toISOString() : null,
                    scannedByEmail: scannerEmail,
                    scannedByName: scannerName,
                    scannedByUid: scannerUid
                };
                localUpdate = {
                    attended: isEntering,
                    attendedAt: isEntering ? new Date().toISOString() : null,
                    scannedByEmail: scannerEmail,
                    scannedByName: scannerName,
                    scannedByUid: scannerUid
                };
                console.log(`Command Center: Processing ENTRY for ${currentAttendee.name}`);
            }

            await updateDoc(regRef, updatePayload);

            // Update local state for instant feel
            setAttendees(prev => prev.map(a => a.id === regId ? { ...a, ...localUpdate } : a));

            if (scanMode !== "exit" && (forceStatus !== null ? forceStatus : !currentAttendee.attended)) {
                setSessionScannedIds(prev => prev.includes(regId) ? prev : [...prev, regId]);
                setSessionScannedList(prev => [
                    {
                        id: regId,
                        name: currentAttendee.name || 'Participant',
                        roll_no: currentAttendee.roll_no || '',
                        mode: scanMode || 'entry',
                        scannedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                    },
                    ...prev.filter(item => item.id !== regId)
                ]);
            }

            const endTime = performance.now();
            setLastScanTime(Math.round(endTime - startTime));
        } catch (error) {
            console.error("Attendance Sync Failure:", error);
            alert("Attendance sync failed. Check your connection or permissions.");
        }
    };

    const handleScanSuccess = async (scannedText) => {
        const startTime = performance.now();
        console.log("Processing Hubverse Pass:", scannedText);

        // 1. Decrypt the Hubverse Ticket
        const result = await QrService.decode(scannedText);

        if (!result.success) {
            console.error("Scan Failure: Decoding Failed", result.error);
            alert("Invalid or Corrupted Ticket Format.");
            return;
        }

        console.log("Decoded Success! ID:", result.regId, "Mode:", result.mode);

        // 2. Validate Event ID (Ignore fallback '0' event ID)
        if (result.eventId && result.eventId !== "0" && String(result.eventId) !== String(eventId)) {
            console.warn("Event Mismatch: Registration is for", result.eventId, "but dashboard is for", eventId);
            alert(`Mismatched Event! This ticket is for a different hub event.`);
            return;
        }

        // 3. Identification Bridge
        let targetId = result.regId;
        const isLegacyId = targetId?.startsWith('legacy_') || targetId?.startsWith('cqrs_');
        let matchedAttendee = attendees.find(a => 
            a.id === targetId || 
            a.regId === targetId || 
            a.uid === targetId || 
            a.id === `${targetId}_${eventId}` ||
            (targetId && a.id?.startsWith(targetId)) ||
            (targetId && targetId.includes(a.uid || '___'))
        );

        if (!matchedAttendee) {
            console.log("Identity Bridge Triggered. Linking ticket to cloud profile by name/roll...");
            matchedAttendee = attendees.find(a => {
                const nameMatch = result.userName && a.name?.toLowerCase().trim() === result.userName?.toLowerCase().trim();
                const data = a.registration_data || {};
                const rollMatch = result.rollNo && Object.values(data).some(val => val?.toString() === result.rollNo);
                return nameMatch || rollMatch;
            });

            if (matchedAttendee) {
                console.log("Bridge Success! Identified:", matchedAttendee.name);
                targetId = matchedAttendee.id;
            }
        }

        if (!matchedAttendee) {
            console.error("Security Mismatch: Participant not found in this event list!");
            alert("Security Alert: Participant not found in this event list.");
            return;
        }

        // 4. FRAUD DETECTION: Prevent Double-Scanning
        if (result.mode === 'food' && matchedAttendee.foodScanned) {
            alert(`ALERT: ${matchedAttendee.name}'s Meal Ticket has ALREADY been redeemed!`);
            return;
        }
        if (result.mode === 'vehicle' && matchedAttendee.vehicleScanned) {
            alert(`ALERT: ${matchedAttendee.name}'s Vehicle Pass has ALREADY been used!`);
            return;
        }
        if (result.mode === 'entry' && matchedAttendee.attended) {
            alert(`ALERT: ${matchedAttendee.name} is ALREADY checked in!`);
            return;
        }

        // 5. Trigger High-Fidelity Entry/Exit or Service Sync
        console.log(`Syncing ${result.mode.toUpperCase()} for:`, matchedAttendee.name);
        if (result.mode === 'food' || result.mode === 'vehicle') {
            handleServiceRedeem(targetId, result.mode, true);
        } else {
            handleCheckIn(targetId, true, result.mode);
        }

        // Checkmark-burst confirmation — same pattern as the post-registration
        // feedback success state in EventRegistration.jsx, for consistency.
        setScanFeedback({ name: matchedAttendee.name, mode: result.mode });
        setTimeout(() => setScanFeedback(null), 1600);

        const endTime = performance.now();
        console.log(`Scan-to-Cloud sync latency: ${Math.round(endTime - startTime)}ms`);
    };

    const handleRequestRefund = async (attendee) => {
        if (!attendee.paid || attendee.finalPrice <= 0) {
            alert("Only paid registrations can be refunded.");
            return;
        }

        const reason = window.prompt(`Enter reason for requesting refund of ₹${getBaseTicketPrice(attendee)} for ${attendee.name}:`, "Event Admin requested refund");
        if (reason === null) return; // User cancelled
        if (!reason.trim()) {
            alert("A valid refund reason is required.");
            return;
        }

        try {
            const requestRefundFn = httpsCallable(functions, "requestRefund");
            const res = await requestRefundFn({
                eventId: eventId,
                registrationId: attendee.id,
                paymentId: attendee.paymentId || attendee.id,
                reason: reason.trim(),
                amount: attendee.finalPrice,
                userId: attendee.uid,
                userEmail: attendee.email,
                eventTitle: eventData?.title || 'Unknown Event'
            });

            if (res.data?.success) {
                const regRef = doc(db, "registrations", attendee.id);
                await updateDoc(regRef, { status: 'refund_requested' }).catch(() => {});

                setAttendees(prev => prev.map(a => a.id === attendee.id ? { ...a, status: 'refund_requested' } : a));
                alert("Refund request submitted to Head Admin successfully!");
                setSelectedAttendee(null);
            } else {
                throw new Error(res.data?.message || "Failed to submit request.");
            }
        } catch (error) {
            console.error("Refund Request Error:", error);
            alert("Failed to send refund request: " + (error.message || "Server error"));
        }
    };

    const handleDeleteAttendee = async (regId) => {
        const attendee = attendees.find(a => a.id === regId);
        if (!attendee) return;

        const isTeam = !!attendee.teamId;
        const confirmed = window.confirm(
            isTeam
                ? `This participant is part of a TEAM (${attendee.teamId}). Deleting them will remove the ENTIRE team. Proceed?`
                : "Are you sure you want to delete this registration? This will free up one slot."
        );
        if (!confirmed) return;

        try {
            const batch = writeBatch(db);
            const eventRef = doc(db, eventData?.type === 'fest' ? 'fests' : 'events', eventId);

            let countToDecrement = 1;
            let teamSnap = null;

            if (isTeam) {
                // Find all members of this team
                const q = query(collection(db, "registrations"), where("teamId", "==", attendee.teamId));
                teamSnap = await getDocs(q);
                countToDecrement = teamSnap.size;
            }

            // Atomic counter & registration deletion (critical)
            const regsToDelete = isTeam ? teamSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [{ id: regId, ...attendee }];

            // 1. Primary Batch: Must succeed to keep counts correct
            const coreBatch = writeBatch(db);
            for (const r of regsToDelete) {
                coreBatch.delete(doc(db, "registrations", r.id));
            }

            const isWaitlisted = attendee.status === 'waitlisted';
            if (isWaitlisted) {
                coreBatch.update(eventRef, {
                    waitlist_count: increment(-countToDecrement)
                });
            }

            await coreBatch.commit();
            console.log("Core count and registrations updated.");

            // 2. Secondary Cleanup: Best effort (profile updates)
            // We don't want a single profile permission error to block the counter decrement.
            const profilePromises = regsToDelete.map(async (r) => {
                try {
                    // 1. Delete from subcollection (new scalable pattern)
                    try {
                      await deleteDoc(doc(db, "users", r.uid, "registrations", r.id));
                    } catch (subErr) {
                      console.warn("Subcollection delete skipped/failed:", subErr.message);
                    }

                    // 2. Remove from legacy array
                    const uDoc = await getDoc(doc(db, "users", r.uid));
                    if (uDoc.exists()) {
                        const uData = uDoc.data();
                        const regToRemoval = (uData.registered_events || []).find(e => e.regId === r.id);
                        if (regToRemoval) {
                            await updateDoc(doc(db, "users", r.uid), {
                                registered_events: arrayRemove(regToRemoval)
                            });
                        }
                    }
                } catch (e) {
                    console.warn(`Profile cleanup skipped for UID ${r.uid}:`, e.message);
                }
            });

            // Fire and forget (or wait silently)
            Promise.all(profilePromises).catch(console.error);

            // Update local state
            const idsToRemove = isTeam ? attendees.filter(a => a.teamId === attendee.teamId).map(a => a.id) : [regId];
            setAttendees(prev => prev.filter(a => !idsToRemove.includes(a.id)));

            setEventData(prev => ({
                ...prev,
                [isWaitlisted ? 'waitlist_count' : 'registrationsCount']: Math.max(0, (prev[isWaitlisted ? 'waitlist_count' : 'registrationsCount'] || countToDecrement) - countToDecrement)
            }));

            alert(isTeam ? `Successfully removed team ${attendee.teamId} (${countToDecrement} members).` : "Registration deleted successfully.");
        } catch (error) {
            console.error("Delete Error:", error);
            alert("Failed to delete registration: " + error.message);
        }
    };

    const handleDeleteEvent = async () => {
        const confirmed = window.confirm("DANGER: This will delete the ENTIRE event. Proceed?");
        if (!confirmed) return;

        try {
            await deleteDoc(doc(db, eventData?.type === 'fest' ? 'fests' : 'events', eventId));
            alert("Event deleted.");
            handleBack(isVolunteerOnly ? '/my-events' : undefined);
        } catch (error) {
            console.error("Delete Event Error:", error);
            alert("Failed to delete event.");
        }
    };

    const formatTime = (isoString) => {
        if (!isoString) return "-";
        try {
            const date = new Date(isoString);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            return "-";
        }
    };

    const customQuestionOptions = React.useMemo(() => {
        const options = {};
        eventData?.customQuestions?.forEach(q => {
            const uniqueAnswers = new Set();
            attendees.forEach(a => {
                const ans = a.registration_data?.[`custom_${q.id}`] || a.registration_data?.[q.id];
                if (ans) uniqueAnswers.add(String(ans));
            });
            options[q.id] = Array.from(uniqueAnswers).sort();
        });
        return options;
    }, [attendees, eventData]);

    const filteredAttendees = React.useMemo(() => {
        return attendees.filter(a => {
            const matchesSearch =
                String(a.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(a.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(a.phone || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(a.roll_no || a.registration_data?.roll_no || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(a.paymentId || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(a.orderId || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                // 🔎 SEARCH IN CUSTOM ANSWERS (EXCEL-LIKE GLOBAL SEARCH)
                (a.registration_data && Object.values(a.registration_data).some(v => 
                    String(v).toLowerCase().includes(searchQuery.toLowerCase())
                ));

            const matchesBranch = !filters.branch ||
                (a.branch || a.registration_data?.branch || "").toLowerCase().includes(filters.branch.toLowerCase());

            const matchesPayment = !filters.payment || (
                filters.payment === "pending_approval" ? (a.status === 'pending_approval' || a.approvalStatus === 'pending' || (a.status === 'pending' && (a.approvalRequired || eventData?.approvalRequired))) :
                filters.payment === "rejected" ? (a.status === 'rejected' || a.approvalStatus === 'rejected') :
                filters.payment === "paid" ? a.paid :
                    filters.payment === "unpaid" ? (!a.paid && a.finalPrice > 0 && a.status !== 'pending_approval') :
                        filters.payment === "free" ? (!a.paid && (!a.finalPrice || a.finalPrice === 0) && a.status !== 'pending_approval') : true
            );

            const matchesAttendance = !filters.attendance || (
                filters.attendance === "present" ? a.attended :
                    filters.attendance === "absent" ? !a.attended : true
            );

            const matchesAmount = !filters.amount ||
                String(a.finalPrice || 0).includes(filters.amount);

            const matchesCustom = Object.entries(filters).every(([key, val]) => {
                if (!key.startsWith('q_') || !val) return true;
                const qId = key.replace('q_', '');
                const userAns = a.registration_data?.[`custom_${qId}`] || a.registration_data?.[qId];
                return String(userAns || "").toLowerCase() === val.toLowerCase();
            });

            const matchesDate = !filters.dateRange || (() => {
                if (!a.timestamp) return false;
                // Handle Firestore Timestamp or standard Date/Number
                const regDate = a.timestamp.seconds 
                    ? new Date(a.timestamp.seconds * 1000) 
                    : (a.timestamp.toDate ? a.timestamp.toDate() : new Date(a.timestamp));
                
                const now = new Date();
                const diffMs = now - regDate;
                const diffDays = diffMs / (1000 * 60 * 60 * 24);

                switch (filters.dateRange) {
                    case "today":
                        return regDate.toDateString() === now.toDateString();
                    case "yesterday": {
                        const yesterday = new Date();
                        yesterday.setDate(now.getDate() - 1);
                        return regDate.toDateString() === yesterday.toDateString();
                    }
                    case "last7":
                        return diffDays <= 7;
                    case "last14":
                        return diffDays <= 14;
                    case "last30":
                        return diffDays <= 30;
                    default:
                        return true;
                }
            })();

            return matchesSearch && matchesBranch && matchesPayment && matchesAttendance && matchesAmount && matchesCustom && matchesDate;
        }).sort((a, b) => {
            // Chronological sort: oldest registration first (first in, first out)
            const getTime = (ts) => {
                if (!ts) return 0;
                if (ts.seconds) return ts.seconds * 1000;
                if (ts.toDate) return ts.toDate().getTime();
                return new Date(ts).getTime() || 0;
            };
            return getTime(a.timestamp) - getTime(b.timestamp);
        });
    }, [attendees, searchQuery, filters]);

    const branchStats = React.useMemo(() => {
        const stats = {};
        filteredAttendees.forEach(a => {
            const rawBranch = a.branch || a.registration_data?.branch || "Other";
            const b = String(rawBranch).trim().toUpperCase();
            stats[b] = (stats[b] || 0) + 1;
        });
        return Object.entries(stats).sort((a, b) => b[1] - a[1]);
    }, [filteredAttendees]);

    const yearStats = React.useMemo(() => {
        const stats = {};
        filteredAttendees.forEach(a => {
            const rawYear = a.year || a.registration_data?.year || "N/A";
            const y = normalizeYear(rawYear);
            stats[y] = (stats[y] || 0) + 1;
        });
        return Object.entries(stats).sort((a, b) => b[1] - a[1]);
    }, [filteredAttendees]);

    const instituteStats = React.useMemo(() => {
        const stats = {};
        const displayNames = {}; // Store the most common/first version for display

        filteredAttendees.forEach(a => {
            const inst = a.institute || a.registration_data?.college || a.registration_data?.organization || "Other";
            const normalized = normalizeInstitute(inst);
            
            stats[normalized] = (stats[normalized] || 0) + 1;
            if (!displayNames[normalized]) {
                displayNames[normalized] = String(inst).trim().toUpperCase();
            }
        });

        return Object.entries(stats)
            .map(([norm, count]) => [displayNames[norm], count])
            .sort((a, b) => b[1] - a[1]);
    }, [filteredAttendees]);


    const liveSelectedAttendee = React.useMemo(() => {
        if (!selectedAttendee) return null;
        return attendees.find(a => a.id === selectedAttendee.id) || selectedAttendee;
    }, [attendees, selectedAttendee]);

    // Deep-recover custom responses for selected attendee if missing from root record
    useEffect(() => {
        if (!liveSelectedAttendee || !liveSelectedAttendee.id || !liveSelectedAttendee.uid) return;
        const regObj = liveSelectedAttendee.registration_data || liveSelectedAttendee.formData || {};
        const hasResponses = Object.keys(regObj).length > 0;
        if (!hasResponses) {
            (async () => {
                try {
                    const subSnap = await getDoc(doc(db, "users", liveSelectedAttendee.uid, "registrations", liveSelectedAttendee.id));
                    if (subSnap.exists()) {
                        const subData = subSnap.data();
                        const subObj = subData.registration_data || subData.formData || subData.responses || {};
                        if (Object.keys(subObj).length > 0) {
                            const decryptedEntries = await Promise.all(
                                Object.entries(subObj).map(async ([k, v]) => {
                                    if (typeof v === 'string') {
                                        const dec = await DataCipher.decrypt(v);
                                        return [k, dec || v];
                                    }
                                    return [k, v];
                                })
                            );
                            const recovered = Object.fromEntries(decryptedEntries);
                            setAttendees(prev => prev.map(a => a.id === liveSelectedAttendee.id ? { ...a, registration_data: recovered } : a));

                            // Self-heal in root registrations collection
                            await updateDoc(doc(db, "registrations", liveSelectedAttendee.id), {
                                registration_data: recovered,
                                formData: subData.formData || recovered
                            }).catch(() => {});
                        }
                    }
                } catch (err) {
                    console.warn("Could not deep-recover registration responses:", err);
                }
            })();
        }
    }, [liveSelectedAttendee?.id]);



    const serviceStats = React.useMemo(() => {
        const stats = {
            meals: {},
            vehicles: 0
        };
        attendees.forEach(a => {
            if (a.foodChoice) {
                stats.meals[a.foodChoice] = (stats.meals[a.foodChoice] || 0) + 1;
            }
            if (a.vehicleEntry) {
                stats.vehicles++;
            }
        });
        return stats;
    }, [attendees]);

    const totalAttendance = filteredAttendees.filter(a => a.attended).length;
    const presentCount = filteredAttendees.filter(a => a.attended && !a.exited).length;
    const waitlistCount = filteredAttendees.filter(a => a.status === 'waitlisted').length;
    const pendingApprovalCount = filteredAttendees.filter(a => a.status === 'pending_approval' || a.approvalStatus === 'pending' || (a.status === 'pending' && (a.approvalRequired || eventData?.approvalRequired))).length;
    const totalPendingApprovalCount = attendees.filter(a => a.status === 'pending_approval' || a.approvalStatus === 'pending' || (a.status === 'pending' && (a.approvalRequired || eventData?.approvalRequired))).length;
    const totalCollection = filteredAttendees.reduce((acc, a) => acc + (a.paid ? getBaseTicketPrice(a) : 0), 0);
    const registeredUsers = filteredAttendees.filter(a => a.status !== 'waitlisted' && a.status !== 'pending_approval' && a.status !== 'rejected' && a.approvalStatus !== 'pending');

    // Service Stats
    const foodEnabled = filteredAttendees.some(a => a.foodChoice || a.registration_data?.foodChoice);
    const totalFoodRequested = filteredAttendees.filter(a => a.foodChoice || a.registration_data?.foodChoice).length;
    const totalFoodScanned = filteredAttendees.filter(a => a.foodScanned).length;
    const foodRedemptionRate = totalFoodRequested > 0 ? Math.round((totalFoodScanned / totalFoodRequested) * 100) : 0;

    const vehicleEnabled = filteredAttendees.some(a => a.vehicleEntry || a.registration_data?.vehicleEntry);
    const totalVehiclesRequested = filteredAttendees.filter(a => a.vehicleEntry || a.registration_data?.vehicleEntry).length;
    const totalVehiclesScanned = filteredAttendees.filter(a => a.vehicleScanned).length;
    const vehicleRedemptionRate = totalVehiclesRequested > 0 ? Math.round((totalVehiclesScanned / totalVehiclesRequested) * 100) : 0;

    const attendanceRate = registeredUsers.length > 0
        ? Math.round((totalAttendance / registeredUsers.length) * 100)
        : 0;
    const capacityRate = eventData?.capacity
        ? Math.round((registeredUsers.length / eventData.capacity) * 100)
        : 0;

    const handleExportCSV = () => {
        // 🧪 DYNAMIC CUSTOM HEADERS
        const customHeaders = eventData?.customQuestions?.map(q => q.text) || [];

        const headers = [
            "Name", "Email", "Phone", "Role / Type", "Organization / Institute / Company", "Roll No / ID", "Branch / Designation", "Year / Batch",
            "Payment Status", "Payment ID", "Order ID", "Coupon Code", "Coupon Discount (INR)", "Amount Paid", "Registration Time",
            ...customHeaders, // Insert custom questions
            "Food Requested", "Food Redeemed",
            "Vehicle Requested", "Vehicle Scanned",
            "Checked In", "Time In", "Time Out"
        ];

        const csvContent = [
            headers.join(","),
            ...filteredAttendees.map(a => {
                const regTime = a.timestamp ? new Date(a.timestamp?.seconds ? a.timestamp.seconds * 1000 : (a.timestamp?.toDate ? a.timestamp.toDate() : a.timestamp)).toLocaleString() : 'TBD';
                
                // 🧪 DYNAMIC CUSTOM ANSWERS
                const customAnswers = eventData?.customQuestions?.map(q => {
                    let ans = a.registration_data?.[`custom_${q.id}`] || a.registration_data?.[q.id] || '-';
                    if (typeof ans === 'string' && (ans.toLowerCase() === 'other' || ans.toLowerCase() === 'others')) {
                        const otherAns = a.registration_data?.[`custom_${q.id}_other`] || a.registration_data?.[`${q.id}_other`];
                        if (otherAns) ans = `${ans} (${otherAns})`;
                    }
                    // Escape quotes for CSV safety
                    return `"${String(ans).replace(/"/g, '""')}"`;
                }) || [];

                const isPaid = a.paid || a.status === 'approved' || a.paymentStatus === 'Success' || a.paymentStatus === 'cash';
                const roleLabel = a.role === 'industry' ? 'Working Professional' : (a.role === 'faculty' ? 'Faculty' : 'Student');
                const orgName = a.role === 'industry' 
                    ? (a.company || a.registration_data?.company || a.institute || 'Company') 
                    : (a.institute || a.registration_data?.college || a.registration_data?.organization || a.company || '');
                const branchOrDesignation = (a.role === 'industry' || a.role === 'faculty')
                    ? (a.job_title || a.designation || a.title || a.registration_data?.job_title || a.registration_data?.designation || a.branch || a.registration_data?.branch || '')
                    : (a.branch || a.registration_data?.branch || a.registration_data?.department || '');
                const yearOrRole = (a.role === 'industry' || a.role === 'faculty')
                    ? (a.role === 'industry' ? 'N/A (Professional)' : 'N/A (Faculty)')
                    : (a.year || a.registration_data?.year || '');

                const row = [
                    `"${a.name || ''}"`,
                    `"${a.email || ''}"`,
                    `"${a.phone || a.mobile || a.registration_data?.phone || a.registration_data?.mobile || ''}"`,
                    `"${roleLabel}"`,
                    `"${orgName}"`,
                    `"${a.roll_no || a.registration_data?.roll_no || a.registration_data?.employee_id || ''}"`,
                    `"${branchOrDesignation}"`,
                    `"${yearOrRole}"`,
                    `"${isPaid ? 'PAID' : (a.finalPrice > 0 ? 'PENDING' : 'FREE')}"`,
                    `"${a.paymentId || 'N/A'}"`,
                    `"${a.orderId || 'N/A'}"`,
                    `"${a.couponCode || 'N/A'}"`,
                    `"${a.couponDiscount !== undefined ? a.couponDiscount : (a.registration_data?.couponDiscount || 0)}"`,
                    `"${getBaseTicketPrice(a)}"`,
                    `"${regTime}"`,
                    ...customAnswers, // Insert answers
                    `"${a.foodChoice || a.registration_data?.foodChoice || 'None'}"`,
                    `"${a.foodScanned ? 'Yes' : 'No'}"`,
                    `"${a.vehicleEntry || a.registration_data?.vehicleEntry || 'None'}"`,
                    `"${a.vehicleScanned ? 'Yes' : 'No'}"`,
                    `"${a.attended ? 'Yes' : 'No'}"`,
                    `"${formatTime(a.attendedAt)}"`,
                    `"${formatTime(a.exitedAt)}"`
                ];
                return row.join(",");
            })
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `${eventData?.title || 'Event'}_Attendees.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportPDF = () => {
        const doc = new jsPDF();
        const brandColor = [139, 90, 43]; // IEEE Golden Brown
        const textColor = [26, 26, 26];
        const mutedColor = [100, 100, 100];
        const shadowColor = [240, 240, 240];

        const img = new Image();
        img.src = LogoImage;
        img.onload = () => {
            // --- 1. PREMIUM HEADER REFINEMENT ---
            doc.addImage(img, 'PNG', 14, 12, 22, 18);
            
            doc.setFontSize(24);
            doc.setTextColor(textColor[0], textColor[1], textColor[2]);
            doc.setFont(undefined, 'bold');
            doc.text(`EXECUTIVE OPERATIONS SUMMARY`, 42, 22);

            // Metadata & Status Badge
            doc.setFontSize(9);
            doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
            doc.setFont(undefined, 'normal');
            doc.text(`TRACK ID: HB-${eventId.slice(-6).toUpperCase()}`, 42, 28);
            doc.text(`GENERATED: ${new Date().toLocaleDateString()} @ ${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}`, 85, 28);

            // Elegant Divider
            doc.setDrawColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setLineWidth(0.8);
            doc.line(14, 34, 196, 34);

            // --- 2. EVENT OVERVIEW CARD ---
            const cardY = 42;
            doc.setFillColor(252, 250, 248); // Subtle off-white card
            doc.roundedRect(14, cardY, 182, 32, 3, 3, 'F');
            
            doc.setFontSize(14);
            doc.setTextColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setFont(undefined, 'bold');
            const fullTitle = eventData?.title || 'Event Dashboard';
            let splitTitle = doc.splitTextToSize(fullTitle, 110);
            if (splitTitle.length > 1) {
                splitTitle = [splitTitle[0].trim() + '...'];
            }
            doc.text(splitTitle[0], 20, cardY + 8);

            const fmtDate = (d) => d ? new Date(d).toLocaleDateString([], {day:'2-digit', month:'short', year:'numeric'}) : 'TBD';
            doc.setFontSize(9);
            doc.setTextColor(textColor[0], textColor[1], textColor[2]);
            doc.setFont(undefined, 'bold');
            doc.text(`TIMELINE:`, 20, cardY + 15);
            doc.setFont(undefined, 'normal');
            doc.text(`${fmtDate(eventData?.start_time)} - ${fmtDate(eventData?.end_time)}`, 40, cardY + 15);

            if (eventData?.description) {
                doc.setFontSize(8);
                doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
                // Constrain width to 110 to avoid overlap with Command Contacts on the right
                const splitDesc = doc.splitTextToSize(eventData.description, 110);
                doc.text(splitDesc.slice(0, 3), 20, cardY + 22);
            }

            // Contact Mini-Table (Modernized)
            const contactX = 135;
            doc.setFontSize(8);
            doc.setTextColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setFont(undefined, 'bold');
            doc.text("COMMAND CONTACTS", contactX, cardY + 8);
            
            let contactOffset = 14;
            (eventData?.contactPersons || []).slice(0, 2).forEach(p => {
                doc.setFontSize(7);
                doc.setTextColor(textColor[0], textColor[1], textColor[2]);
                doc.setFont(undefined, 'bold');
                doc.text(p.name || 'N/A', contactX, cardY + contactOffset);
                doc.setFont(undefined, 'normal');
                doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
                doc.text(p.phone || '', contactX, cardY + contactOffset + 4);
                contactOffset += 11;
            });


            // --- ANALYTICS CALCULATIONS ---
            const cleanLabel = (str) => {
                if (!str) return "";
                return str
                    .replace(/\s+/g, ' ')
                    .replace(/\b(\w+)\s+\1\b/ig, '$1') // Deduplicate consecutive words like 'STUDENT STUDENT'
                    .trim()
                    .toUpperCase();
            };

            const getSmartMembership = (a) => {
                let m = null;
                const customData = a.registration_data || {};

                // 1. Target the exact custom question: "Which section you belong to?"
                const sectionQuestion = eventData?.customQuestions?.find(q => 
                    q.text && (q.text.toLowerCase().includes('section') || q.text.toLowerCase().includes('belong to'))
                );
                if (sectionQuestion) {
                    m = customData[`custom_${sectionQuestion.id}`] || customData[sectionQuestion.id];
                }

                // 2. Fallback to ticket type
                if (!m) {
                    m = a.membershipType || a.registration_data?.membershipType;
                }

                // 3. Fallback to scanning fields
                if (!m || m === "Standard Public") {
                    const smartKey = Object.keys(customData).find(k => 
                        k.toLowerCase().includes('section') || k.toLowerCase().includes('membership') || k.toLowerCase().includes('ieee')
                    );
                    if (smartKey && customData[smartKey]) {
                        m = String(customData[smartKey]);
                    } else {
                        const ieeeVal = Object.values(customData).find(v => 
                            String(v).toUpperCase().includes('IEEE') || String(v).toUpperCase().includes('SECTION')
                        );
                        if (ieeeVal) m = String(ieeeVal);
                    }
                }

                const label = (m && String(m).length < 50) ? String(m) : "Standard Public";
                const cleaned = cleanLabel(label);
                if (cleaned.includes('NON IEEE') || cleaned.includes('NON-IEEE') || cleaned.includes('STANDARD PUBLIC') || cleaned.includes('PUBLIC')) {
                    return "STANDARD PUBLIC";
                }
                return cleaned;
            };

            const pricingTable = eventData?.membershipPricing || eventData?.config?.membershipPricing || [];
            const revenueMap = {};

            pricingTable.forEach(p => {
                const label = cleanLabel(p.label || p.category);
                revenueMap[label] = {
                    count: 0,
                    price: Number(p.price) || 0
                };
            });

            if (pricingTable.length === 0 && (eventData?.eventFee !== undefined || eventData?.price !== undefined)) {
                revenueMap['STANDARD TICKET'] = {
                    count: 0,
                    price: Number(eventData.eventFee || eventData.price) || 0
                };
            }

            attendees.forEach(a => {
                const isPaid = a.paid || a.status === 'approved' || a.paymentStatus === 'Success' || a.paymentStatus === 'cash';
                const isFree = Number(a.basePrice || a.finalPrice || 0) === 0;

                if (isPaid || isFree) {
                    let pLabel = "";
                    const rawPrice = Number(a.basePrice || a.finalPrice || 0);

                    const mId = a.membershipId || a.registration_data?.membershipId;
                    if (mId && mId !== 'standard') {
                        const match = pricingTable.find(m => m.id === mId || m._id === mId);
                        if (match) pLabel = cleanLabel(match.label || match.category);
                    }

                    if (!pLabel && a.membershipType && a.membershipType !== 'Standard Public') {
                        pLabel = cleanLabel(a.membershipType);
                    }

                    // Robust Fallback 1: Check if any answer matches a pricing label
                    if (!pLabel) {
                        const customData = a.registration_data || {};
                        const allValues = [
                            a.membershipType,
                            ...Object.values(customData)
                        ].map(v => cleanLabel(String(v || '')));
                        
                        const matchKey = Object.keys(revenueMap).find(key => allValues.includes(key));
                        if (matchKey) pLabel = matchKey;
                    }

                    // Robust Fallback 2: Price Matching
                    if (!pLabel) {
                        const netPrice = getBaseTicketPrice(a);
                        const match = pricingTable.find(m => 
                            Math.abs(Number(m.price) - rawPrice) < 5 || 
                            Math.abs(Number(m.price) - netPrice) < 5
                        );
                        if (match) pLabel = cleanLabel(match.label || match.category);
                    }

                    // Fallback for missing/empty configurations
                    if (!pLabel && pricingTable.length === 0) {
                         pLabel = 'STANDARD TICKET';
                    }

                    if (pLabel && revenueMap[pLabel]) {
                        revenueMap[pLabel].count += 1;
                    } else if (pLabel) {
                        revenueMap[pLabel] = { count: 1, price: rawPrice };
                    }
                }
            });

            let revenueBody = Object.entries(revenueMap).map(([label, data]) => {
                return [label, data.count, data.price > 0 ? `INR ${data.price}` : 'FREE'];
            });

            if (revenueBody.length === 0) {
                revenueBody = [['NO DATA AVAILABLE', '-', '-']];
            }

            // --- 3. METRIC CARDS ---
            const statsY = 82;
            const drawCard = (x, y, w, h, label, value, sub) => {
                doc.setDrawColor(240, 240, 240);
                doc.setFillColor(255, 255, 255);
                doc.roundedRect(x, y, w, h, 2, 2, 'FD');
                
                doc.setFontSize(7);
                doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
                doc.setFont(undefined, 'bold');
                doc.text(label.toUpperCase(), x + 5, y + 8);
                
                doc.setFontSize(13);
                doc.setTextColor(brandColor[0], brandColor[1], brandColor[2]);
                doc.text(value, x + 5, y + 18);
                
                if (sub) {
                    doc.setFontSize(6);
                    doc.setTextColor(150, 150, 150);
                    doc.setFont(undefined, 'normal');
                    doc.text(sub, x + 5, y + 23);
                }
            };

            drawCard(14, statsY, 42, 26, "Total Collection", `INR ${totalCollection.toLocaleString()}`, "97% Net Settlement");
            drawCard(60, statsY, 42, 26, "Registered", `${registeredUsers.length}`, "Total Valid Users");
            drawCard(106, statsY, 42, 26, "On-site Check-ins", `${presentCount}`, `${Math.round((presentCount/registeredUsers.length)*100) || 0}% Conversion`);
            drawCard(152, statsY, 42, 26, "Logistics", `Waitlist: ${waitlistCount}`, "Manual Pipeline");

            // --- 4. YEAR BREAKDOWN (Progress Bars) ---
            const breakY = 116;
            doc.setFontSize(9);
            doc.setTextColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setFont(undefined, 'bold');
            doc.text("PARTICIPATION DEMOGRAPHICS", 14, breakY);

            let progressY = breakY + 6;
            const totalRegCount = registeredUsers.length || 1;
            yearStats.slice(0, 4).forEach(([year, count]) => {
                const pct = (count / totalRegCount) * 100;
                doc.setFontSize(7);
                doc.setTextColor(textColor[0], textColor[1], textColor[2]);
                doc.setFont(undefined, 'bold');
                doc.text(year.toUpperCase(), 14, progressY + 3.5);
                
                doc.setFillColor(245, 245, 245);
                doc.rect(32, progressY, 48, 4, 'F');
                doc.setFillColor(brandColor[0], brandColor[1], brandColor[2]);
                doc.rect(32, progressY, Math.max(1, (pct / 100) * 48), 4, 'F');
                
                doc.setFont(undefined, 'normal');
                doc.text(`${count}`, 84, progressY + 3.5); 
                progressY += 7;
            });

            // --- 5. & 6. REVENUE, MEMBERSHIP & INSTITUTES (Grid-aligned Modern Tables) ---
            
            autoTable(doc, {
                head: [['REVENUE LEDGER', 'COUNT', 'TICKET PRICE']],
                body: revenueBody,
                startY: 116,
                theme: 'striped',
                styles: { fontSize: 7, cellPadding: 3.0 },
                headStyles: { fillColor: brandColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: [253, 251, 248] },
                margin: { left: 104, right: 14 },
                pageBreak: 'avoid'
            });

            // Top Institutes Ranking (Left Column, aligns under Demographics)
            let instBody = instituteStats.slice(0, 5).map(([name, count], idx) => {
                return [idx + 1, name.toUpperCase(), count];
            });
            if (instBody.length === 0) {
                instBody = [['-', 'NO DATA AVAILABLE', '-']];
            }

            autoTable(doc, {
                head: [['#', 'TOP CONTRIBUTING INSTITUTES', 'COUNT']],
                body: instBody,
                startY: 156,
                theme: 'striped',
                styles: { fontSize: 7, cellPadding: 2.0, overflow: 'ellipsize' }, 
                headStyles: { fillColor: [44, 24, 16], textColor: [255, 255, 255], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: [250, 250, 250] },
                margin: { left: 14, right: 110 },
                columnStyles: {
                    0: { cellWidth: 8, halign: 'center' },
                    1: { cellWidth: 62 },
                    2: { cellWidth: 22, halign: 'center' }
                },
                pageBreak: 'avoid'
            });

            // Dedicated first page: force break before attendee list
            doc.addPage();



            const nextStartY = 20; 

            // --- WATERMARK ---
            doc.saveGraphicsState();
            doc.setGState(new doc.GState({ opacity: 0.02 }));
            doc.addImage(img, 'PNG', 35, 90, 140, 112);
            doc.restoreGraphicsState();

            // Section Heading for Page 2
            doc.setFontSize(14);
            doc.setTextColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setFont(undefined, 'bold');
            doc.text("COMPLETE PARTICIPANT DIRECTORY", 14, 12);
            doc.setDrawColor(brandColor[0], brandColor[1], brandColor[2]);
            doc.setLineWidth(0.5);
            doc.line(14, 15, 196, 15);

            // --- MAIN TABLE DATA (Cleaned Up) ---
            const tableColumn = ["Participant Details", "Affiliation & ID", "Registration", "Financial Status"];
            if (foodEnabled || vehicleEnabled) tableColumn.push("Service Pass");

            const tableRows = [];
            filteredAttendees.forEach(a => {
                const isInd = a.role === 'industry';
                const isFac = a.role === 'faculty';
                const org = isInd 
                    ? (a.company || a.registration_data?.company || a.institute || 'Company')
                    : (a.institute || a.registration_data?.college || a.registration_data?.organization || '-');
                const inst = normalizeInstitute(org);
                const branchOrDesig = (isInd || isFac)
                    ? (a.job_title || a.designation || a.title || a.registration_data?.job_title || '-')
                    : (a.branch || a.registration_data?.branch || a.registration_data?.department || '-');
                const year = (isInd || isFac)
                    ? (isInd ? 'Working Professional' : 'Faculty')
                    : normalizeYear(a.year || a.registration_data?.year || '-');
                const roll = a.roll_no || a.registration_data?.roll_no || a.registration_data?.employee_id || (isInd ? 'N/A' : '-');
                const identityStr = `${inst}\n${branchOrDesig} • ${year}\nID: ${roll}`;

                const isPaid = a.paid || a.status === 'approved' || a.paymentStatus === 'Success' || a.paymentStatus === 'cash';
                const couponStr = a.couponCode ? `\nCoupon: ${a.couponCode} (-INR ${a.couponDiscount || 0})` : '';
                const paymentStr = isPaid
                    ? `PAID (INR ${getBaseTicketPrice(a)})\nTX: ${a.paymentId || 'Verified'}${couponStr}`
                    : (a.finalPrice > 0 ? `PENDING (INR ${getBaseTicketPrice(a)})${couponStr}` : `FREE${couponStr}`);

                const customQSummary = (eventData?.customQuestions || []).map(q => {
                    const rawAns = a.registration_data?.[`custom_${q.id}`] || a.registration_data?.[q.id];
                    if (!rawAns) return null;
                    let cleanAns = String(rawAns);
                    if (cleanAns.startsWith('http')) cleanAns = "[Uploaded File]";
                    return `${q.text}: ${cleanAns}`;
                }).filter(Boolean).join('\n') || '';

                const regTime = a.timestamp ? new Date(a.timestamp?.seconds ? a.timestamp.seconds * 1000 : (a.timestamp?.toDate ? a.timestamp.toDate() : a.timestamp)).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'TBD';

                const attendeeData = [
                    `${a.name || 'N/A'}\n${a.email || ''}${customQSummary ? '\n---\n' + customQSummary : ''}`,
                    identityStr,
                    regTime,
                    paymentStr
                ];

                if (foodEnabled || vehicleEnabled) {
                    const food = a.foodChoice || a.registration_data?.foodChoice;
                    const vehicle = a.vehicleEntry || a.registration_data?.vehicleEntry;
                    const servicesStr = [
                        food ? `${food}${a.foodScanned ? ' [S]' : ''}` : '',
                        vehicle ? `${vehicle}${a.vehicleScanned ? ' [P]' : ''}` : ''
                    ].filter(Boolean).join('\n') || '-';
                    attendeeData.push(servicesStr);
                }
                tableRows.push(attendeeData);
            });

            autoTable(doc, {
                head: [tableColumn],
                body: tableRows,
                startY: nextStartY,
                theme: 'grid',
                styles: { fontSize: 7, cellPadding: 4, overflow: 'linebreak', font: 'helvetica' },
                headStyles: { fillColor: brandColor, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
                columnStyles: {
                    0: { cellWidth: (foodEnabled || vehicleEnabled) ? 40 : 50 },
                    1: { cellWidth: (foodEnabled || vehicleEnabled) ? 40 : 55 },
                    2: { cellWidth: (foodEnabled || vehicleEnabled) ? 30 : 35, halign: 'center' },
                    3: { cellWidth: (foodEnabled || vehicleEnabled) ? 40 : 45 },
                    4: { cellWidth: 35 }
                },
                alternateRowStyles: { fillColor: [253, 251, 248] },
                margin: { top: 20 }
            });

            // --- FOOTER ---
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150, 150, 150);
                doc.text('Confidential Operational Record - Generated via Hubverse Management Suite', 14, 285);
                doc.text(`Page ${i} / ${pageCount}`, 180, 285);
            }

            const dateStr = new Date().toISOString().split('T')[0];
            doc.save(`${eventData?.title || 'Event'}_Executive_Summary_${dateStr}.pdf`);
        };
    };

    // ── Premium motion choreography ──────────────────────────────
    // A single orchestrated page-load sequence (header → KPIs → insights →
    // toolbar/table) instead of scattered per-element fades, plus gentle
    // scroll-reveal for content that starts below the fold.
    const pageStagger = {
        hidden: {},
        show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } }
    };
    const riseIn = {
        hidden: { opacity: 0, y: 16 },
        show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }
    };
    const scrollReveal = {
        hidden: { opacity: 0, y: 22, scale: 0.98 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } }
    };
    const springTap = { scale: 0.96 };

    return (
        <motion.div className="host-attendees-page" initial="hidden" animate="show" variants={pageStagger}>
            <motion.header className="ha-header" variants={riseIn}>
                <motion.button className="ha-back-btn" onClick={() => handleBack(isVolunteerOnly ? '/my-events' : undefined)} whileHover={{ x: -3, backgroundColor: '#8B5A2B', color: '#fff' }} whileTap={springTap}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
                    {isVolunteerOnly ? 'My Events' : 'Dashboard'}
                </motion.button>
                <div className="ha-title-block">
                    <h1 className="ha-title">Participant Command Center</h1>
                    <div className="ha-subtitle-row">
                        <p className="ha-subtitle">{eventData?.title || 'Loading Event...'}</p>
                        <AnimatePresence>
                            {lastScanTime && (
                                <motion.span
                                    className="ha-sync-badge"
                                    initial={{ opacity: 0, scale: 0.8, y: -4 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                                >
                                    Sync: {lastScanTime}ms
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
                {!isSuperAdmin && (
                    <motion.button className="ha-danger-icon-btn" onClick={handleDeleteEvent} title="Delete Entire Event" whileHover={{ scale: 1.08, rotate: -6 }} whileTap={springTap}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                    </motion.button>
                )}
            </motion.header>

            {!isVolunteerOnly && (<>
            {/* ── KPI strip ── */}
            <motion.section className="ha-kpi-row" variants={pageStagger}>
                <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(74, 44, 26, 0.28)' }} className="ha-kpi-card accent">
                    <div className="ha-kpi-info">
                        <span className="ha-kpi-label">Total Revenue</span>
                        <h2 className="ha-kpi-value">₹{totalCollection.toLocaleString()}</h2>
                        <div className="ha-kpi-progress"><motion.div initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.3 }} className="ha-kpi-progress-fill" /></div>
                    </div>
                    <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /></svg></div>
                </motion.div>

                <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(74, 44, 26, 0.14)' }} className="ha-kpi-card">
                    <div className="ha-kpi-info">
                        <span className="ha-kpi-label">Registrations</span>
                        <h2 className="ha-kpi-value">{registeredUsers.length}</h2>
                        {eventData?.capacity && <p className="ha-kpi-sub">{capacityRate}% of {eventData.capacity} capacity</p>}
                    </div>
                    <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg></div>
                </motion.div>

                <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(74, 44, 26, 0.14)' }} className="ha-kpi-card">
                    <div className="ha-kpi-info">
                        <span className="ha-kpi-label">Attendance Rate</span>
                        <h2 className="ha-kpi-value">{attendanceRate}%</h2>
                        <p className="ha-kpi-sub">{attendees.filter(a => a.attended).length} attendees checked in</p>
                    </div>
                    <svg className="ha-kpi-ring" viewBox="0 0 36 36">
                        <path className="ha-kpi-ring-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <motion.path initial={{ strokeDasharray: "0, 100" }} animate={{ strokeDasharray: `${attendanceRate}, 100` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.4 }} className="ha-kpi-ring-fg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                    </svg>
                </motion.div>

                <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(74, 44, 26, 0.14)' }} className="ha-kpi-card">
                    <div className="ha-kpi-info">
                        <span className="ha-kpi-label">Currently On-Site</span>
                        <h2 className="ha-kpi-value">{presentCount}</h2>
                        <p className="ha-kpi-sub">Real-time occupancy</p>
                    </div>
                    <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0Z" /><circle cx="12" cy="10" r="3" /></svg></div>
                </motion.div>

                <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(180, 105, 14, 0.18)' }} className="ha-kpi-card warn">
                    <div className="ha-kpi-info">
                        <span className="ha-kpi-label">Waitlist Queue</span>
                        <h2 className="ha-kpi-value">{waitlistCount}</h2>
                        <p className="ha-kpi-sub">Users awaiting spots</p>
                    </div>
                    <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></svg></div>
                </motion.div>

                {(eventData?.approvalRequired || eventData?.requiresApproval || totalPendingApprovalCount > 0) && (
                    <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(245, 158, 11, 0.22)' }} className="ha-kpi-card warn" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
                        <div className="ha-kpi-info">
                            <span className="ha-kpi-label" style={{ color: '#D97706' }}>Approval Requests</span>
                            <h2 className="ha-kpi-value" style={{ color: '#D97706' }}>{pendingApprovalCount}</h2>
                            <p className="ha-kpi-sub">{totalPendingApprovalCount} awaiting approval</p>
                        </div>
                        <div className="ha-kpi-icon" style={{ color: '#D97706' }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>
                        </div>
                    </motion.div>
                )}

                {foodEnabled && (
                    <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(30, 142, 90, 0.18)' }} className="ha-kpi-card service">
                        <div className="ha-kpi-info">
                            <span className="ha-kpi-label">Meals Served</span>
                            <h2 className="ha-kpi-value">{totalFoodScanned}/{totalFoodRequested}</h2>
                            <div className="ha-kpi-progress"><motion.div initial={{ width: 0 }} animate={{ width: `${foodRedemptionRate}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.35 }} className="ha-kpi-progress-fill" style={{ background: '#1E8E5A' }} /></div>
                        </div>
                        <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8-8-2z" /></svg></div>
                    </motion.div>
                )}

                {vehicleEnabled && (
                    <motion.div variants={riseIn} whileHover={{ y: -6, boxShadow: '0 26px 50px rgba(74, 44, 26, 0.14)' }} className="ha-kpi-card">
                        <div className="ha-kpi-info">
                            <span className="ha-kpi-label">Vehicles Parked</span>
                            <h2 className="ha-kpi-value">{totalVehiclesScanned}/{totalVehiclesRequested}</h2>
                            <div className="ha-kpi-progress"><motion.div initial={{ width: 0 }} animate={{ width: `${vehicleRedemptionRate}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.4 }} className="ha-kpi-progress-fill" /></div>
                        </div>
                        <div className="ha-kpi-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 17H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h11l4 4h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg></div>
                    </motion.div>
                )}
            </motion.section>

            {/* ── Logistics summary ── */}
            {(Object.keys(serviceStats.meals).length > 0 || serviceStats.vehicles > 0) && (
                <section className="ha-logistics-bar">
                    <span className="ha-logistics-label">Logistics Summary</span>
                    {Object.entries(serviceStats.meals).map(([meal, count]) => (
                        <div key={meal} className="ha-logistics-item">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8-8-2z" /></svg>
                            <span>{meal}:</span>
                            <span className="ha-value">{count}</span>
                        </div>
                    ))}
                    {serviceStats.vehicles > 0 && (
                        <div className="ha-logistics-item">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 17H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h11l4 4h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>
                            <span>Vehicles:</span>
                            <span className="ha-value">{serviceStats.vehicles}</span>
                        </div>
                    )}
                </section>
            )}

            {/* ── Insights grid (scroll-revealed as the user reaches it) ── */}
            <motion.section
                className="ha-insights-grid"
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, amount: 0.15 }}
                variants={pageStagger}
            >
                {/* Branch Distribution */}
                <motion.div variants={scrollReveal} whileHover={{ y: -5 }} className="ha-insight-card">
                    <h3 className="ha-insight-header">Branch Distribution</h3>
                    <div>
                        {branchStats.slice(0, 4).map(([branch, count]) => (
                            <div key={branch} className="ha-bar-row">
                                <div className="ha-bar-row-top">
                                    <span className="ha-bar-name">{branch}</span>
                                    <span className="ha-bar-count">{count}</span>
                                </div>
                                <div className="ha-bar-track">
                                    <motion.div initial={{ width: 0 }} animate={{ width: `${(count / attendees.length) * 100}%` }} className="ha-bar-fill" />
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* Cohort Mix */}
                <motion.div variants={scrollReveal} whileHover={{ y: -5 }} className="ha-insight-card">
                    <h3 className="ha-insight-header">
                        <span className="ha-insight-icon-chip"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></svg></span>
                        Cohort Mix
                    </h3>
                    <div className="ha-cohort-grid">
                        {yearStats.map(([year, count]) => (
                            <div key={year} className="ha-cohort-chip">
                                <p className="ha-cohort-label">{year}</p>
                                <p className="ha-cohort-value">{count}</p>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* Coupon Performance */}
                <motion.div variants={scrollReveal} whileHover={{ y: -5 }} className="ha-insight-card">
                    <h3 className="ha-insight-header">
                        <span className="ha-insight-icon-chip"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41L13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" /></svg></span>
                        Coupon Performance
                    </h3>
                    {(!eventData?.coupons || eventData.coupons.length === 0) ? (
                        <div className="ha-empty-note">No coupons configured for this event</div>
                    ) : (
                        <div className="ha-coupon-list">
                            {eventData.coupons.map((c) => {
                                const currentUses = attendees.filter(a => a.couponCode?.toUpperCase() === c.code?.toUpperCase()).length;
                                const totalCap = c.maxUses || 0;
                                const percent = totalCap > 0 ? Math.min(100, Math.round((currentUses / totalCap) * 100)) : 100;
                                const label = c.discountType === 'percentage' ? `${c.discountValue}% Off` : `₹${c.discountValue} Off`;
                                return (
                                    <div key={c.id || c.code}>
                                        <div className="ha-coupon-row-top">
                                            <div>
                                                <span className={`ha-coupon-code ${c.active === false ? 'inactive' : ''}`}>{c.code?.toUpperCase()}</span>
                                                <span className="ha-coupon-label">{label}</span>
                                            </div>
                                            <span className="ha-coupon-uses">{currentUses}{totalCap > 0 ? ` / ${totalCap}` : ' redemptions'}</span>
                                        </div>
                                        <div className="ha-coupon-track">
                                            <motion.div initial={{ width: 0 }} animate={{ width: `${percent}%` }} className="ha-coupon-fill" style={c.active === false ? { background: '#bdc3c7' } : undefined} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </motion.div>
            </motion.section>

            {/* ── Toolbar ── */}
            <motion.div className="ha-toolbar" variants={riseIn} initial="hidden" animate="show">
                <div className="ha-toolbar-left">
                    <motion.div className="ha-found-badge" key={filteredAttendees.length} initial={{ scale: 0.85, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>{filteredAttendees.length} Found</motion.div>
                    {(searchQuery || filters.branch || filters.payment || filters.attendance) && (
                        <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ scale: 1.05 }} whileTap={springTap} className="ha-clear-btn" onClick={() => { setSearchQuery(""); setFilters({ branch: "", payment: "", attendance: "" }); }}>
                            Clear Filters
                        </motion.button>
                    )}
                </div>
                <div className="ha-toolbar-actions">
                    {!isVolunteerOnly ? (
                        <>
                            <motion.button className="ha-btn" onClick={handleExportCSV} whileHover={{ y: -3, boxShadow: '0 10px 22px rgba(139, 90, 43, 0.18)' }} whileTap={springTap}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><polyline points="14 2 14 8 20 8" /></svg> CSV
                            </motion.button>
                            <motion.button className="ha-btn" onClick={handleExportPDF} whileHover={{ y: -3, boxShadow: '0 10px 22px rgba(139, 90, 43, 0.18)' }} whileTap={springTap}>
                                <FileTextIcon size={15} style={{ marginRight: 6 }} /> Export PDF
                            </motion.button>
                            {!isSuperAdmin && (
                                <motion.button className="ha-btn success" onClick={() => setIsManualRegOpen(true)} whileHover={{ y: -3, boxShadow: '0 10px 22px rgba(30, 142, 90, 0.28)' }} whileTap={springTap}>
                                    <PlusIcon size={15} style={{ marginRight: 6 }} /> Add Attendee
                                </motion.button>
                            )}
                        </>
                    ) : (
                        <span style={{ fontSize: '13px', fontWeight: 800, color: '#8B5A2B', background: 'rgba(139, 90, 43, 0.12)', padding: '8px 14px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            🛡️ Volunteer Scanner Mode Active
                        </span>
                    )}
                    <motion.button className="ha-btn dark" onClick={() => setIsScannerOpen(true)} whileHover={{ y: -3, boxShadow: '0 10px 26px rgba(0, 0, 0, 0.3)' }} whileTap={springTap}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" /><circle cx="12" cy="13" r="4" /></svg> Check-In Scanner
                    </motion.button>
                </div>
            </motion.div>
            </>)}

            <main>
                {loading ? (
                    <div className="ha-skeleton-wrap ha-shimmer">
                        <div className="ha-skeleton-kpis">
                            <Skeleton type="stat-card" />
                            <Skeleton type="stat-card" />
                            <Skeleton type="stat-card" />
                        </div>
                        <div className="ha-skeleton-rows">
                            <Skeleton type="table-row" />
                            <Skeleton type="table-row" />
                            <Skeleton type="table-row" />
                            <Skeleton type="table-row" />
                        </div>
                    </div>
                ) : isVolunteerOnly ? (
                    /* ── VOLUNTEER SCANNER COMMAND PORTAL ── */
                    <motion.div className="ha-volunteer-portal" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
                        {/* Hero & Scan Stats Box */}
                        <div className="ha-vol-hero-card">
                            <div className="ha-vol-hero-left">
                                <div className="ha-vol-badge-wrap">
                                    <span className="ha-vol-badge">🛡️ AUTHORIZED VOLUNTEER SCANNER</span>
                                </div>
                                <h2 className="ha-vol-hero-title">{eventData?.title || 'Event Check-In'}</h2>
                                <p className="ha-vol-hero-subtitle">
                                    Welcome, <strong>{JSON.parse(localStorage.getItem("user") || "{}")?.name || JSON.parse(localStorage.getItem("user") || "{}")?.email?.split('@')[0] || 'Volunteer'}</strong>. You have active check-in permissions to verify student and participant QR passes for this event.
                                </p>
                            </div>
                            <div className="ha-vol-stats-box">
                                <div className="ha-vol-stat-icon">📷</div>
                                <div className="ha-vol-stat-content">
                                    <span className="ha-vol-stat-num">
                                        {(() => {
                                            const storedObj = JSON.parse(localStorage.getItem("user") || "{}");
                                            const volEmail = (storedObj?.email || '').toLowerCase().trim();
                                            const volUid = storedObj?.uid || '';
                                            const dbCount = attendees.filter(a => {
                                                if (!a.attended && !a.foodScanned && !a.vehicleScanned) return false;
                                                if (volEmail && a.scannedByEmail && a.scannedByEmail.toLowerCase().trim() === volEmail) return true;
                                                if (volUid && a.scannedByUid && a.scannedByUid === volUid) return true;
                                                if (sessionScannedIds.includes(a.id)) return true;
                                                return false;
                                            }).length;
                                            const extraSessionCount = sessionScannedIds.filter(id => !attendees.some(a => a.id === id && ((volEmail && a.scannedByEmail?.toLowerCase().trim() === volEmail) || (volUid && a.scannedByUid === volUid)))).length;
                                            return dbCount + extraSessionCount;
                                        })()}
                                    </span>
                                    <span className="ha-vol-stat-label">QRs Scanned by You</span>
                                </div>
                            </div>
                        </div>

                        {/* Central Scanner Action Zone */}
                        <div className="ha-vol-scan-action-card">
                            <div className="ha-vol-radar">
                                <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"/>
                                    <circle cx="12" cy="13" r="4"/>
                                </svg>
                            </div>
                            <h3>Live Ticket Scanner</h3>
                            <p>Point your device camera directly at the student or attendee QR ticket to instantly verify entry or redeem service passes.</p>
                            
                            <motion.button 
                                className="ha-vol-scan-btn"
                                onClick={() => setIsScannerOpen(true)}
                                whileHover={{ scale: 1.03, boxShadow: '0 14px 36px rgba(139, 90, 43, 0.45)' }}
                                whileTap={{ scale: 0.96 }}
                            >
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" /><circle cx="12" cy="13" r="4" /></svg>
                                Open Check-In Scanner 📷
                            </motion.button>
                        </div>

                        {/* Recent Scans Activity Log by this Volunteer */}
                        <div className="ha-vol-log-container">
                            <div className="ha-vol-log-head">
                                <div>
                                    <h4>👥 Your Recent Scans ({sessionScannedList.length})</h4>
                                    <span>Tickets verified and checked-in by you during this session</span>
                                </div>
                            </div>
                            {sessionScannedList.length === 0 ? (
                                <div className="ha-vol-empty-log">
                                    <span style={{ fontSize: '32px' }}>🎟️</span>
                                    <p>No tickets scanned yet in this session. Click the button above to launch the camera and start verifying attendee passes!</p>
                                </div>
                            ) : (
                                <div className="ha-vol-log-list">
                                    {sessionScannedList.map((item, idx) => (
                                        <div key={`${item.id}-${idx}`} className="ha-vol-log-row">
                                            <div className="ha-vol-row-left">
                                                <div className="ha-vol-avatar">{item.name.charAt(0).toUpperCase()}</div>
                                                <div>
                                                    <span className="ha-vol-row-name">{item.name}</span>
                                                    {item.roll_no && <span className="ha-vol-row-roll">{item.roll_no}</span>}
                                                </div>
                                            </div>
                                            <div className="ha-vol-row-right">
                                                <span className={`ha-vol-tag ${item.mode}`}>
                                                    {item.mode === 'food' ? '🍔 Meal Pass' : item.mode === 'vehicle' ? '🚗 Vehicle Pass' : '✅ Verified Check-In'}
                                                </span>
                                                <span className="ha-vol-time">{item.scannedAt}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                ) : (
                    <>
                        {/* ── Filter shelf ── */}
                        <motion.div className="ha-filter-shelf" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
                            <div>
                                <label className="ha-filter-label">Search Registry</label>
                                <div className="ha-search-wrap">
                                    <input
                                        type="text"
                                        className="ha-input"
                                        placeholder="Name, Email, or Answer..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    <span className="ha-search-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg></span>
                                </div>
                            </div>

                            <div>
                                <label className="ha-filter-label">Registration Time</label>
                                <select className="ha-select" value={filters.dateRange} onChange={(e) => setFilters(prev => ({ ...prev, dateRange: e.target.value }))}>
                                    <option value="">All Time</option>
                                    <option value="today">Registered Today</option>
                                    <option value="yesterday">Registered Yesterday</option>
                                    <option value="last7">Last 7 Days</option>
                                    <option value="last14">Last 2 Weeks</option>
                                    <option value="last30">Last 30 Days</option>
                                </select>
                            </div>

                            <div>
                                <label className="ha-filter-label">Status & Payment</label>
                                <select className="ha-select" value={filters.payment} onChange={(e) => setFilters(prev => ({ ...prev, payment: e.target.value }))}>
                                    <option value="">All Statuses</option>
                                    <option value="pending_approval">⏳ Pending Approval</option>
                                    <option value="paid">Paid</option>
                                    <option value="unpaid">Unpaid / Pending</option>
                                    <option value="free">Free</option>
                                    <option value="rejected">Rejected</option>
                                </select>
                            </div>

                            <div>
                                <label className="ha-filter-label">Attendance</label>
                                <select className="ha-select" value={filters.attendance} onChange={(e) => setFilters(prev => ({ ...prev, attendance: e.target.value }))}>
                                    <option value="">All Statuses</option>
                                    <option value="present">Present</option>
                                    <option value="absent">Absent</option>
                                </select>
                            </div>

                            {eventData?.customQuestions?.map(q => (
                                <div key={q.id}>
                                    <label className="ha-filter-label">{q.text}</label>
                                    <select className="ha-select" value={filters[`q_${q.id}`] || ''} onChange={(e) => setFilters(prev => ({ ...prev, [`q_${q.id}`]: e.target.value }))}>
                                        <option value="">All {q.text.split(' ')[0]}</option>
                                        {customQuestionOptions[q.id]?.map(opt => (
                                            <option key={opt} value={opt}>{opt}</option>
                                        ))}
                                    </select>
                                </div>
                            ))}
                        </motion.div>

                        {/* ── Table ── */}
                        <motion.div className="ha-table-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}>
                            <table className="ha-table">
                                <thead>
                                    <tr>
                                        <th className="sno">S.No</th>
                                        <th>Participant</th>
                                        <th>Profile Details</th>
                                        <th>Finances</th>
                                        {(foodEnabled || vehicleEnabled) && <th>Services</th>}
                                        <th>Approval & Check-In</th>
                                        <th className="center">Manage</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAttendees.length === 0 ? (
                                        <tr>
                                            <td colSpan="100%">
                                                <div className="ha-empty-state">
                                                    <h2>No Participants Found</h2>
                                                    <p>{searchQuery || filters.branch || filters.payment || filters.attendance ? "No matches for your current filters." : "Spread the word to get your first registrations!"}</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        [...filteredAttendees]
                                            .sort((a, b) => {
                                                const keyA = (a.teamName || a.teamId || '').toLowerCase().trim();
                                                const keyB = (b.teamName || b.teamId || '').toLowerCase().trim();
                                                
                                                // If both or either belong to a team, group teams together by canonical key
                                                if (keyA || keyB) {
                                                    if (keyA !== keyB) {
                                                        if (keyA && !keyB) return -1;
                                                        if (!keyA && keyB) return 1;
                                                        return keyA.localeCompare(keyB);
                                                    }
                                                    // Within the same team: LEADER ALWAYS COMES FIRST
                                                    const isLeaderA = a.teamRole === 'leader' || a.isLeader || a.isTeamLeader ? 1 : 0;
                                                    const isLeaderB = b.teamRole === 'leader' || b.isLeader || b.isTeamLeader ? 1 : 0;
                                                    if (isLeaderA !== isLeaderB) return isLeaderB - isLeaderA;
                                                    
                                                    // Then sort members by earliest registration or name
                                                    const timeA = a.timestamp?.seconds || a.timestamp?._seconds || 0;
                                                    const timeB = b.timestamp?.seconds || b.timestamp?._seconds || 0;
                                                    if (timeA !== timeB) return timeA - timeB;
                                                    return (a.name || '').localeCompare(b.name || '');
                                                }

                                                // For non-team participants, sort by newest registration first
                                                const timeA = a.timestamp?.seconds || a.timestamp?._seconds || 0;
                                                const timeB = b.timestamp?.seconds || b.timestamp?._seconds || 0;
                                                return timeB - timeA;
                                            })
                                            .map((attendee, idx, sortedList) => {
                                                const prevAttendee = idx > 0 ? sortedList[idx - 1] : null;
                                                const currGroupKey = (attendee.teamName || attendee.teamId || '').toLowerCase().trim();
                                                const prevGroupKey = prevAttendee ? (prevAttendee.teamName || prevAttendee.teamId || '').toLowerCase().trim() : '';
                                                const showTeamHeader = currGroupKey && currGroupKey !== prevGroupKey;
                                                const teamMembersCount = currGroupKey ? sortedList.filter(a => (a.teamName || a.teamId || '').toLowerCase().trim() === currGroupKey).length : 0;

                                                const profileFields = [attendee.roll_no, attendee.institute, attendee.branch, attendee.year];
                                                const completeFields = profileFields.filter(f => !!f).length;
                                                const profileProgress = Math.round((completeFields / profileFields.length) * 100);

                                                const isPendingApproval = attendee.status === 'pending_approval' || (attendee.status === 'pending' && (attendee.approvalRequired || eventData?.approvalRequired || eventData?.approval_required || eventData?.requiresApproval)) || attendee.approvalStatus === 'pending';
                                                const isRejected = attendee.status === 'rejected' || attendee.approvalStatus === 'rejected';

                                                const isRefunded =
                                                    attendee.status === 'refunded' ||
                                                    attendee.paymentStatus === 'Refunded' ||
                                                    attendee.paymentStatus === 'refunded' ||
                                                    attendee.refundStatus === 'completed' ||
                                                    attendee.refundStatus === 'approved';

                                                const isRefundPending =
                                                    !isRefunded &&
                                                    (attendee.status === 'refund_requested' ||
                                                        attendee.refundStatus === 'pending' ||
                                                        attendee.refundStatus === 'requested');

                                                const paymentClass = isRejected ? 'muted' :
                                                    isPendingApproval ? 'warn' :
                                                    isRefunded ? 'muted' :
                                                    attendee.status === 'refund_approved' ? 'paid' :
                                                    isRefundPending ? 'pending' :
                                                    (attendee.paid || attendee.finalPrice === 0) ? 'paid' : 'unpaid';

                                                const paymentText = isRejected ? "● REJECTED" :
                                                    isPendingApproval ? "⏳ PENDING APPROVAL" :
                                                    isRefunded ? "● REFUNDED" :
                                                    attendee.status === 'refund_approved' ? "● REFUND APPROVED" :
                                                    isRefundPending ? "● REFUND PENDING" :
                                                    attendee.status === 'waitlisted' ? "● WAITLISTED" :
                                                    (attendee.paid || attendee.finalPrice === 0) ? (attendee.finalPrice === 0 ? "● FREE" : "● PAID") : "● PENDING";

                                                return (
                                                    <React.Fragment key={attendee.id}>
                                                        {showTeamHeader && (
                                                            <tr className="ha-team-header">
                                                                <td colSpan="100%">
                                                                    <div className="ha-team-banner">
                                                                        <div className="ha-team-banner-left">
                                                                            <span className="ha-team-badge">TEAM</span>
                                                                            <span className="ha-team-header-name">{attendee.teamName || "Unnamed Team"}</span>
                                                                            {attendee.teamId && <span className="ha-team-header-id">#{attendee.teamId}</span>}
                                                                        </div>
                                                                        <div className="ha-team-banner-right">
                                                                            <span className="ha-team-member-count">
                                                                                👥 {teamMembersCount} {teamMembersCount === 1 ? 'Member' : 'Members'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        )}
                                                        <motion.tr
                                                            className={`${attendee.attended ? 'row-attended' : ''} ${attendee.exited ? 'row-exited' : ''}`}
                                                            initial={{ opacity: 0, y: 10 }}
                                                            whileInView={{ opacity: 1, y: 0 }}
                                                            viewport={{ once: true, margin: '0px 0px -40px 0px' }}
                                                            transition={{ duration: 0.35, delay: Math.min(idx % 12, 12) * 0.035, ease: [0.16, 1, 0.3, 1] }}
                                                        >
                                                            <td className="ha-sno">{idx + 1}</td>
                                                            <td>
                                                                <div className="ha-name-cell">
                                                                    <div className={`ha-avatar ${attendee.teamRole === 'leader' ? 'leader' : ''}`}>
                                                                        {attendee.teamRole === 'leader' ? <StarIcon size={16} style={{ fill: 'currentColor' }} /> : (attendee.name?.[0] || 'U')}
                                                                    </div>
                                                                    <div>
                                                                        <div className="ha-name-row">
                                                                            <span className="ha-attendee-name">{attendee.name}</span>
                                                                            {attendee.teamRole === 'leader' && <span className="ha-role-tag leader">LEADER</span>}
                                                                            {attendee.teamRole === 'member' && <span className="ha-role-tag member">MEMBER</span>}
                                                                        </div>
                                                                        <div className="ha-contact-line">
                                                                            <span>{attendee.email}</span>
                                                                            {attendee.phone && <span>• {attendee.phone}</span>}
                                                                        </div>

                                                                        {attendee.registration_data && Object.keys(attendee.registration_data).length > 0 && (
                                                                            <div className="ha-answers-row">
                                                                                {Object.entries(attendee.registration_data)
                                                                                    .filter(([key]) => !['name', 'email', 'phone', 'contact', 'roll_no', 'branch', 'year', 'institute', 'college', 'foodChoice', 'vehicleEntry', 'status', 'uid', 'teamId', 'teamName', 'teamRole', 'timestamp'].includes(key) && !key.endsWith('_other'))
                                                                                    .map(([key, value]) => {
                                                                                        const qId = key.replace('custom_', '');
                                                                                        const qObj = eventData?.customQuestions?.find(q => String(q.id) === qId);
                                                                                        const label = qObj?.text || qId.toUpperCase();
                                                                                        let displayValue = value;
                                                                                        if (typeof value === 'string' && (value.toLowerCase() === 'other' || value.toLowerCase() === 'others')) {
                                                                                            const otherVal = attendee.registration_data[`${key}_other`] || attendee.registration_data[`${qId}_other`];
                                                                                            if (otherVal) displayValue = `${value} (${otherVal})`;
                                                                                        }
                                                                                        return (
                                                                                            <div key={key} className="ha-answer-chip">
                                                                                                <b>{label}:</b> {
                                                                                                    typeof displayValue === 'string' && displayValue.startsWith('http') ? (
                                                                                                        <a href={displayValue} target="_blank" rel="noreferrer">View</a>
                                                                                                    ) : displayValue
                                                                                                }
                                                                                            </div>
                                                                                        );
                                                                                    })}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div className="ha-profile-col">
                                                                    {(attendee.roll_no || attendee.registration_data?.roll_no) && (
                                                                        <span className="ha-profile-roll">{attendee.roll_no || attendee.registration_data?.roll_no}</span>
                                                                    )}
                                                                    <span className="ha-profile-org">
                                                                        {attendee.role === 'industry' ? 'Ind. ' : 'Edu. '}
                                                                        {normalizeInstitute(
                                                                            attendee.role === 'industry'
                                                                                ? (attendee.company || attendee.registration_data?.company || "Company")
                                                                                : (attendee.institute || attendee.registration_data?.college || "Institute")
                                                                        )}
                                                                    </span>
                                                                    <span className="ha-profile-sub">
                                                                        {[
                                                                            attendee.role === 'industry' || attendee.role === 'faculty'
                                                                                ? (attendee.job_title || attendee.registration_data?.job_title)
                                                                                : (attendee.branch || attendee.registration_data?.branch),
                                                                            attendee.role === 'student' ? normalizeYear(attendee.year || attendee.registration_data?.year) : null
                                                                        ].filter(v => v && String(v).trim().toUpperCase() !== 'N/A').join(' • ')}
                                                                    </span>
                                                                    {profileProgress < 100 && (
                                                                        <div className="ha-profile-progress-track">
                                                                            <div className="ha-profile-progress-fill" style={{ width: `${profileProgress}%` }}></div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div className={`ha-payment-badge ${paymentClass}`}>{paymentText}</div>
                                                                <div className="ha-amount">₹{getBaseTicketPrice(attendee)}</div>
                                                                {attendee.paymentId && <div className="ha-txn-line"><b>PAY:</b> {attendee.paymentId}</div>}
                                                                {attendee.orderId && <div className="ha-txn-line"><b>ORD:</b> {attendee.orderId}</div>}
                                                                {attendee.couponCode && (
                                                                    <div className="ha-coupon-tag">{attendee.couponCode} (-₹{attendee.couponDiscount || 0})</div>
                                                                )}
                                                            </td>
                                                            {(foodEnabled || vehicleEnabled) && (
                                                                <td>
                                                                    <div className="ha-service-col">
                                                                        {(attendee.foodChoice || attendee.registration_data?.foodChoice) && (
                                                                            <span className={`ha-service-pill ${attendee.foodScanned ? 'scanned' : ''}`}>{attendee.foodChoice || attendee.registration_data?.foodChoice}</span>
                                                                        )}
                                                                        {(attendee.vehicleEntry || attendee.registration_data?.vehicleEntry) && (
                                                                            <span className={`ha-service-pill ${attendee.vehicleScanned ? 'scanned' : ''}`}>{attendee.vehicleEntry || attendee.registration_data?.vehicleEntry}</span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            )}
                                                            <td>
                                                                <div className="ha-checkin-col">
                                                                    {isPendingApproval ? (
                                                                        <div className="ha-checkin-row" style={{ gap: '6px' }}>
                                                                            <motion.button
                                                                                whileHover={{ scale: 1.05 }}
                                                                                whileTap={springTap}
                                                                                className="ha-action-btn success-solid"
                                                                                style={{ background: '#10B981', color: '#fff', borderColor: '#10B981', fontSize: '11px', padding: '6px 10px', fontWeight: '700' }}
                                                                                onClick={() => handleApproveRegistration(attendee.id)}
                                                                                title="Approve Registration"
                                                                            >
                                                                                <CheckIcon size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} /> Accept
                                                                            </motion.button>
                                                                            <motion.button
                                                                                whileHover={{ scale: 1.05 }}
                                                                                whileTap={springTap}
                                                                                className="ha-action-btn danger-solid"
                                                                                style={{ background: '#EF4444', color: '#fff', borderColor: '#EF4444', fontSize: '11px', padding: '6px 10px', fontWeight: '700' }}
                                                                                onClick={() => handleRejectRegistration(attendee.id)}
                                                                                title="Reject Registration"
                                                                            >
                                                                                <XIcon size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} /> Reject
                                                                            </motion.button>
                                                                        </div>
                                                                    ) : isRejected ? (
                                                                        <span style={{ fontSize: '11px', fontWeight: '700', color: '#EF4444', letterSpacing: '0.5px' }}>● REJECTED</span>
                                                                    ) : !isSuperAdmin && attendee.status === 'waitlisted' ? (
                                                                        <motion.button whileHover={{ scale: 1.03 }} whileTap={springTap} className="ha-action-btn success-solid full" onClick={() => handlePromoteWaitlist(attendee.id)}>
                                                                            <CheckCircleIcon size={14} style={{ marginRight: 5 }} /> Approve Off Waitlist
                                                                        </motion.button>
                                                                    ) : (
                                                                        <div className="ha-checkin-row">
                                                                            <motion.button
                                                                                whileHover={{ scale: 1.04 }}
                                                                                whileTap={springTap}
                                                                                className={`ha-action-btn ${attendee.attended ? 'solid' : ''}`}
                                                                                onClick={() => handleCheckIn(attendee.id, null, "entry")}
                                                                            >
                                                                                {attendee.attended ? <><CheckIcon size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />IN</> : 'ENTRY'}
                                                                            </motion.button>
                                                                            <motion.button
                                                                                whileHover={!attendee.attended ? {} : { scale: 1.04 }}
                                                                                whileTap={!attendee.attended ? {} : springTap}
                                                                                className={`ha-action-btn ${attendee.exited ? 'danger-solid' : 'danger-ghost'} ${!attendee.attended ? 'disabled' : ''}`}
                                                                                onClick={() => handleCheckIn(attendee.id, null, "exit")}
                                                                                disabled={!attendee.attended}
                                                                            >
                                                                                {attendee.exited ? <><CheckIcon size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />OUT</> : 'EXIT'}
                                                                            </motion.button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div className="ha-row-actions">
                                                                    <motion.button className="ha-icon-btn" whileHover={{ scale: 1.12, backgroundColor: '#8B5A2B', color: '#fff' }} whileTap={springTap} onClick={(e) => { e.stopPropagation(); setSelectedAttendee(attendee); }} title="View Full Details">
                                                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                                                                    </motion.button>
                                                                    {!isVolunteerOnly && (
                                                                        <motion.button className="ha-icon-btn danger" whileHover={{ scale: 1.12, backgroundColor: '#C1432B', color: '#fff' }} whileTap={springTap} onClick={(e) => { e.stopPropagation(); handleDeleteAttendee(attendee.id); }} title="Remove Participant">
                                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                                                                        </motion.button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </motion.tr>
                                                    </React.Fragment>
                                                );
                                            })
                                    )}
                                </tbody>
                            </table>
                        </motion.div>
                    </>
                )}
            </main>

            <AttendanceScanner
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScanSuccess={handleScanSuccess}
            />

            {/* ── Scan success checkmark-burst — same pattern as the ── */}
            {/* ── post-registration feedback success state ── */}
            <AnimatePresence>
                {scanFeedback && (
                    <motion.div
                        className="scan-success-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div
                            className="scan-success-card"
                            initial={{ scale: 0.85, opacity: 0, y: 10 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            transition={{ type: 'spring', damping: 18, stiffness: 260 }}
                        >
                            <div className="scan-success-check">
                                <svg viewBox="0 0 40 40" fill="none" width="36" height="36">
                                    <motion.path
                                        d="M8 20l8 8L32 12"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        initial={{ pathLength: 0 }}
                                        animate={{ pathLength: 1 }}
                                        transition={{ delay: 0.1, duration: 0.4, ease: 'easeOut' }}
                                    />
                                </svg>
                            </div>
                            <p className="scan-success-name">{scanFeedback.name}</p>
                            <p className="scan-success-mode">
                                {scanFeedback.mode === 'food' ? 'Meal Redeemed'
                                    : scanFeedback.mode === 'vehicle' ? 'Vehicle Pass Used'
                                    : scanFeedback.mode === 'exit' ? 'Checked Out'
                                    : 'Checked In'}
                            </p>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Participant detail slide-over ── */}
            <AnimatePresence>
                {liveSelectedAttendee && (
                    <motion.div className="ha-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={() => setSelectedAttendee(null)}>
                        <motion.div
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
                            className="ha-modal-panel"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="ha-modal-body">
                                <motion.button className="ha-modal-close" whileHover={{ scale: 1.1, rotate: 90 }} whileTap={springTap} onClick={() => setSelectedAttendee(null)}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                </motion.button>

                                <div className="ha-detail-header">
                                    <div className="ha-detail-avatar">{liveSelectedAttendee.name?.[0] || 'P'}</div>
                                    <div>
                                        <div className="ha-detail-name-row">
                                            <h2 className="ha-detail-name">{liveSelectedAttendee.name}</h2>
                                            <span className={`ha-status-chip ${liveSelectedAttendee.attended ? 'in' : (liveSelectedAttendee.status === 'pending_approval' || liveSelectedAttendee.approvalStatus === 'pending') ? 'warn' : liveSelectedAttendee.status === 'rejected' ? 'danger' : 'pending'}`} style={(liveSelectedAttendee.status === 'pending_approval' || liveSelectedAttendee.approvalStatus === 'pending') ? { background: 'rgba(245, 158, 11, 0.15)', color: '#D97706', borderColor: 'rgba(245, 158, 11, 0.3)' } : {}}>
                                                {liveSelectedAttendee.attended ? '● CHECKED IN' : 
                                                 (liveSelectedAttendee.status === 'pending_approval' || liveSelectedAttendee.approvalStatus === 'pending') ? '⏳ PENDING APPROVAL' :
                                                 liveSelectedAttendee.status === 'rejected' ? '● REJECTED' : '● PENDING'}
                                            </span>
                                        </div>
                                        <p className="ha-detail-id">REGISTRY ID: {liveSelectedAttendee.id.slice(-8).toUpperCase()}</p>
                                    </div>
                                </div>

                                <div className="ha-detail-grid">
                                    <div className="ha-detail-item">
                                        <label>Email Address</label>
                                        <p>{liveSelectedAttendee.email}</p>
                                    </div>
                                    <div className="ha-detail-item">
                                        <label>Phone Number</label>
                                        <p>{liveSelectedAttendee.phone || '—'}</p>
                                    </div>
                                    <div className="ha-detail-item">
                                        <label>Institution</label>
                                        <p>{liveSelectedAttendee.institute || 'Other'}</p>
                                    </div>
                                    <div className="ha-detail-item">
                                        <label>Branch / Roll</label>
                                        <p>
                                            {[
                                                liveSelectedAttendee.branch || liveSelectedAttendee.registration_data?.branch,
                                                liveSelectedAttendee.roll_no || liveSelectedAttendee.registration_data?.roll_no
                                            ].filter(v => v && String(v).trim() !== '').join(' • ') || '—'}
                                        </p>
                                    </div>
                                </div>

                                <div className="ha-responses-card">
                                    <h3><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><polyline points="14 2 14 8 20 8" /></svg> Custom Responses</h3>
                                    {eventData?.customQuestions?.map((q, qIndex) => {
                                        const regObj = liveSelectedAttendee.registration_data || 
                                                       liveSelectedAttendee.formData || 
                                                       liveSelectedAttendee.responses || 
                                                       liveSelectedAttendee.customAnswers || 
                                                       liveSelectedAttendee.custom_responses || 
                                                       liveSelectedAttendee.answers || 
                                                       liveSelectedAttendee.customFields || 
                                                       liveSelectedAttendee || {};

                                        const qStrId = String(q.id || '');
                                        const qText = (q.text || q.question || '').trim();
                                        const qTextClean = qText.toLowerCase();
                                        const qTextAlphaNum = qTextClean.replace(/[^a-z0-9]/g, '');

                                        let rawVal = regObj[`custom_${q.id}`] ?? 
                                                     regObj[`custom_${qStrId}`] ?? 
                                                     regObj[`custom_${qIndex}`] ?? 
                                                     regObj[`custom_q_${qIndex}`] ?? 
                                                     regObj[`q_${qIndex}`] ?? 
                                                     regObj[`q${qIndex}`] ?? 
                                                     regObj[q.id] ?? 
                                                     regObj[qStrId] ?? 
                                                     regObj[qIndex] ?? 
                                                     regObj[`custom_${qText}`] ?? 
                                                     regObj[qText];

                                        if (rawVal === undefined || rawVal === null || rawVal === '') {
                                            const entry = Object.entries(regObj).find(([k, v]) => {
                                                if (v === undefined || v === null || v === '') return false;
                                                const cleanK = k.replace(/^custom_/, '').trim().toLowerCase();
                                                const cleanAlphaNum = cleanK.replace(/[^a-z0-9]/g, '');
                                                return cleanK === qStrId.toLowerCase() || 
                                                       cleanK === qTextClean || 
                                                       (qTextAlphaNum && cleanAlphaNum === qTextAlphaNum) ||
                                                       cleanK === `q_${qIndex}` || 
                                                       cleanK === `q${qIndex}` || 
                                                       cleanK === String(qIndex) || 
                                                       k.trim().toLowerCase() === qTextClean ||
                                                       (qTextClean.length >= 3 && (cleanK.includes(qTextClean) || qTextClean.includes(cleanK)));
                                            });
                                            if (entry) rawVal = entry[1];
                                        }

                                        if ((rawVal === undefined || rawVal === null || rawVal === '') && Array.isArray(regObj)) {
                                            rawVal = regObj[qIndex];
                                        }

                                        if ((rawVal === undefined || rawVal === null || rawVal === '') && liveSelectedAttendee !== regObj) {
                                            rawVal = liveSelectedAttendee[`custom_${q.id}`] ?? 
                                                     liveSelectedAttendee[`custom_${qStrId}`] ?? 
                                                     liveSelectedAttendee[`custom_${qIndex}`] ?? 
                                                     liveSelectedAttendee[q.id] ?? 
                                                     liveSelectedAttendee[qStrId] ?? 
                                                     liveSelectedAttendee[qText];
                                        }

                                        if (typeof rawVal === 'string' && (rawVal.startsWith('v2:') || rawVal.startsWith('v1:'))) {
                                            rawVal = DataCipher.localDecrypt(rawVal);
                                        }

                                        let val = '';
                                        if (Array.isArray(rawVal)) {
                                            val = rawVal.filter(item => item !== undefined && item !== null && item !== '').join(', ');
                                        } else if (typeof rawVal === 'object' && rawVal !== null) {
                                            val = rawVal.label || rawVal.value || rawVal.name || JSON.stringify(rawVal);
                                        } else if (rawVal !== undefined && rawVal !== null) {
                                            val = String(rawVal);
                                        }

                                        if (typeof val === 'string' && val.startsWith('v2:')) {
                                            val = DataCipher.localDecrypt(val);
                                        }

                                        if (val && (val.toLowerCase() === 'other' || val.toLowerCase() === 'others')) {
                                            const otherVal = regObj[`custom_${q.id}_other`] || 
                                                             regObj[`custom_${qStrId}_other`] || 
                                                             regObj[`custom_${qIndex}_other`] || 
                                                             regObj[`${q.id}_other`] || 
                                                             regObj[`${qStrId}_other`];
                                            if (otherVal) val = `${val} (${otherVal})`;
                                        }

                                        const displayVal = val ? val.trim() : '';

                                        return (
                                            <div key={q.id || qIndex} className="ha-response-item">
                                                <p className="ha-response-q">{q.text}</p>
                                                {displayVal.startsWith('http') || displayVal.includes('firebasestorage.googleapis.com') ? (
                                                    <a href={displayVal} target="_blank" rel="noreferrer" className="ha-response-link">View Submitted Document</a>
                                                ) : (
                                                    <p className="ha-response-a">{displayVal || '—'}</p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="ha-activity-card">
                                    <h3><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg> Activity History</h3>
                                    <div className="ha-activity-item">
                                        <div className="ha-activity-dot"></div>
                                        <p>Registration Recorded</p>
                                        <span className="ha-activity-time">{liveSelectedAttendee.timestamp ? new Date(liveSelectedAttendee.timestamp?.seconds * 1000).toLocaleString() : 'Recent'}</span>
                                    </div>
                                    {liveSelectedAttendee.attended && (
                                        <div className="ha-activity-item">
                                            <div className="ha-activity-dot accent"></div>
                                            <p>In-Person Check-in Verified</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <motion.div className="ha-modal-footer" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.4 }}>
                                {(liveSelectedAttendee.status === 'pending_approval' || liveSelectedAttendee.approvalStatus === 'pending' || (liveSelectedAttendee.status === 'pending' && (liveSelectedAttendee.approvalRequired || eventData?.approvalRequired))) ? (
                                    <div className="ha-footer-row" style={{ gap: '10px' }}>
                                        <motion.button
                                            whileHover={{ y: -2, boxShadow: '0 10px 24px rgba(16, 185, 129, 0.35)' }}
                                            whileTap={springTap}
                                            style={{ flex: 1, background: '#10B981', color: '#fff', border: 'none', padding: '14px', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                            onClick={() => {
                                                handleApproveRegistration(liveSelectedAttendee.id);
                                            }}
                                        >
                                            <CheckIcon size={16} /> ACCEPT REGISTRATION
                                        </motion.button>
                                        <motion.button
                                            whileHover={{ y: -2, boxShadow: '0 10px 24px rgba(239, 68, 68, 0.35)' }}
                                            whileTap={springTap}
                                            style={{ flex: 1, background: '#EF4444', color: '#fff', border: 'none', padding: '14px', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                            onClick={() => {
                                                handleRejectRegistration(liveSelectedAttendee.id);
                                            }}
                                        >
                                            <XIcon size={16} /> REJECT REQUEST
                                        </motion.button>
                                    </div>
                                ) : (
                                    <div className="ha-footer-row" style={{ gap: '10px' }}>
                                        <motion.button
                                            whileHover={{ y: -2, boxShadow: '0 14px 28px rgba(139, 90, 43, 0.32)' }}
                                            whileTap={springTap}
                                            className={`ha-footer-primary ${liveSelectedAttendee.attended ? 'checked' : ''}`}
                                            onClick={() => handleCheckIn(liveSelectedAttendee.id, null, "entry")}
                                            style={{ flex: 1 }}
                                        >
                                            {liveSelectedAttendee.attended ? <><CheckIcon size={15} style={{ verticalAlign: '-2px', marginRight: '6px' }} />CHECKED IN</> : 'IN-PERSON CHECK-IN'}
                                        </motion.button>
                                        {(eventData?.approvalRequired || eventData?.approval_required || eventData?.requiresApproval || liveSelectedAttendee.approvalRequired) && (
                                            <motion.button
                                                whileHover={{ y: -2, boxShadow: '0 10px 24px rgba(239, 68, 68, 0.35)' }}
                                                whileTap={springTap}
                                                style={{ flex: 1, background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '14px', borderRadius: '12px', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                                onClick={() => {
                                                    handleRejectRegistration(liveSelectedAttendee.id);
                                                }}
                                                title="Revoke Approval & Reject Registration"
                                            >
                                                <XIcon size={16} /> REJECT REQUEST
                                            </motion.button>
                                        )}
                                        {liveSelectedAttendee.attended && !(eventData?.approvalRequired || eventData?.approval_required || eventData?.requiresApproval || liveSelectedAttendee.approvalRequired) && (
                                            <motion.button
                                                whileHover={{ y: -2 }}
                                                whileTap={springTap}
                                                className={`ha-footer-secondary ${liveSelectedAttendee.exited ? 'exited' : ''}`}
                                                onClick={() => handleCheckIn(liveSelectedAttendee.id, null, "exit")}
                                            >
                                                {liveSelectedAttendee.exited ? <><CheckIcon size={13} style={{ verticalAlign: '-1px', marginRight: '5px' }} />EXITED</> : 'MARK EXIT'}
                                            </motion.button>
                                        )}
                                    </div>
                                )}
                                <div className="ha-footer-row">
                                    {liveSelectedAttendee.status === 'refunded' ? (
                                        <div className="ha-refunded-note">REFUNDED</div>
                                    ) : (
                                        !isSuperAdmin && (
                                            <motion.button whileHover={{ y: -2 }} whileTap={springTap} className="ha-refund-btn" onClick={() => handleRequestRefund(liveSelectedAttendee)}>REQUEST REFUND</motion.button>
                                        )
                                    )}
                                    {!isVolunteerOnly && (
                                        <button
                                            className="ha-delete-record-btn"
                                            onClick={() => {
                                                if (window.confirm("Permanently remove this participant?")) {
                                                    handleDeleteAttendee(liveSelectedAttendee.id);
                                                    setSelectedAttendee(null);
                                                }
                                            }}
                                        >
                                            DELETE RECORD
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        </motion.div>
                    </motion.div>
                )}

                {/* ── Manual registration modal ── */}
                {isManualRegOpen && (
                    <motion.div className="ha-reg-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <motion.div initial={{ scale: 0.9, opacity: 0, y: 14 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }} className="ha-reg-panel">
                            <motion.button className="ha-reg-close" whileHover={{ scale: 1.1, rotate: 90 }} whileTap={springTap} onClick={() => setIsManualRegOpen(false)}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                            </motion.button>

                            <h2 className="ha-reg-title">Manual Entry</h2>
                            <p className="ha-reg-sub">Add a walk-in participant with cash payment.</p>

                            <form
                                className="ha-reg-form"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    const data = new FormData(e.target);
                                    handleManualRegister({
                                        name: data.get('name'),
                                        email: data.get('email'),
                                        phone: data.get('phone'),
                                        branch: data.get('branch'),
                                        roll_no: data.get('roll_no')
                                    });
                                }}
                            >
                                <div className="ha-reg-field">
                                    <label>Full Name</label>
                                    <input name="name" required placeholder="John Doe" />
                                </div>
                                <div className="ha-reg-row">
                                    <div className="ha-reg-field">
                                        <label>Email</label>
                                        <input name="email" type="email" required placeholder="john@example.com" />
                                    </div>
                                    <div className="ha-reg-field">
                                        <label>Phone</label>
                                        <input name="phone" required placeholder="9876543210" />
                                    </div>
                                </div>
                                <div className="ha-reg-row">
                                    <div className="ha-reg-field">
                                        <label>Branch</label>
                                        <input name="branch" required placeholder="CSE" />
                                    </div>
                                    <div className="ha-reg-field">
                                        <label>Roll Number</label>
                                        <input name="roll_no" required placeholder="123456" />
                                    </div>
                                </div>
                                <motion.button whileHover={{ y: -2, boxShadow: '0 14px 28px rgba(0,0,0,0.28)' }} whileTap={springTap} type="submit" className="ha-reg-submit">Register &amp; Confirm Cash Payment</motion.button>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default HostAttendees;
