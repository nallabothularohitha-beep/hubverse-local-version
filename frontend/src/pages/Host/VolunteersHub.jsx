import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db, auth } from '../../config/firebase';
import { doc, getDoc, getDocs, collection, onSnapshot, addDoc, deleteDoc, serverTimestamp, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import './HostSubPages.css';

/* ── SVG icon primitives ── */
const Icon = ({ size = 20, style, className, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
    strokeLinejoin="round" style={style} className={className}>
    {children}
  </svg>
);

const BackIcon = (p) => <Icon {...p}><path d="m15 18-6-6 6-6" /></Icon>;
const UserPlusIcon = (p) => <Icon {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></Icon>;
const MailIcon = (p) => <Icon {...p}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></Icon>;
const TrashIcon = (p) => <Icon {...p}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></Icon>;

const VolunteersHub = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { handleBack } = useSmartBack();

  const [event, setEvent] = useState(null);
  const [volunteers, setVolunteers] = useState([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  /* ── Live event fetch ── */
  useEffect(() => {
    if (!eventId) return;
    const unsubEvent = onSnapshot(doc(db, 'events', eventId), async (snap) => {
      if (snap.exists()) {
        setEvent({ id: snap.id, ...snap.data() });
      } else {
        const festSnap = await getDoc(doc(db, 'fests', eventId));
        if (festSnap.exists()) {
          setEvent({ id: festSnap.id, ...festSnap.data() });
        }
      }
    }, (err) => console.error("Error fetching event:", err));
    return () => unsubEvent();
  }, [eventId]);

  /* ── Realtime volunteers listener ── */
  useEffect(() => {
    if (!eventId) return;
    const q = query(collection(db, 'event_volunteers'), where('eventId', '==', eventId));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      setVolunteers(data);
      setLoading(false);
    });
    return () => unsub();
  }, [eventId]);

  const handleAddVolunteer = async () => {
    setErrorMsg('');
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) { alert('Enter a valid email address.'); return; }
    if (volunteers.some(v => v.email === trimmed)) { alert('This volunteer is already added.'); return; }
    setAdding(true);
    try {
      // 🛡️ Ensure volunteer is registered in the application first
      const usersSnap = await getDocs(query(collection(db, 'users'), where('email', '==', trimmed)));
      if (usersSnap.empty) {
        const msg = `User "${trimmed}" is not registered in the application. Volunteers must first register an account on Hubverse before being granted volunteer access.`;
        setErrorMsg(msg);
        alert(msg);
        setAdding(false);
        return;
      }

      const userDoc = usersSnap.docs[0];
      const userData = userDoc.data();

      // 🛡️ VNRVJIET Only Restriction Check for Volunteers
      const isVnrRestricted = event?.vnrOnly === true || event?.restrictedToCollege === true;
      if (isVnrRestricted) {
        const inst = (userData.institute || userData.institute_name || userData.university || userData.college || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const isVnr = inst.includes("VNR") || inst.includes("VIGNANAJYOTHI") || inst === "07" || inst === "VNRVJIET";
        if (!isVnr) {
          const msg = `Cannot add "${trimmed}" as a volunteer. This event is restricted to verified VNR VJIET students only, but this user belongs to another college or is unverified.`;
          setErrorMsg(msg);
          alert(msg);
          setAdding(false);
          return;
        }
      }

      await addDoc(collection(db, 'event_volunteers'), {
        eventId,
        userId: userDoc.id,
        email: trimmed,
        role: 'Authorized Scanner',
        addedBy: auth.currentUser?.uid || 'unknown',
        createdAt: serverTimestamp(),
      });

      // 🔔 Notify user about their new volunteer assignment
      await addDoc(collection(db, 'announcements'), {
        title: 'Volunteer Access Granted 🛡️',
        body: `You have been assigned Volunteer Check-In Scanner access for "${event?.title || 'this event'}". You can now access the Check-In Scanner directly from the top/bottom navigation bar ("Volunteer Hub / Host").`,
        type: 'targeted',
        visualType: 'success',
        targetUid: userDoc.id,
        targetEmail: trimmed,
        timestamp: serverTimestamp(),
      }).catch(err => console.error("Notification creation error:", err));

      setEmail('');
    } catch (e) {
      console.error('Add volunteer error:', e);
      alert(`Failed to add volunteer: ${e.message}`);
    }
    setAdding(false);
  };

  const handleRemove = async (volunteer) => {
    if (!window.confirm(`Remove ${volunteer.email} from volunteers?`)) return;
    try {
      await deleteDoc(doc(db, 'event_volunteers', volunteer.id));
      // 🔔 Notify user that their volunteer access was revoked
      await addDoc(collection(db, 'announcements'), {
        title: 'Volunteer Access Revoked',
        body: `Your Volunteer Check-In Scanner access for "${event?.title || 'this event'}" has been removed by the event organizer.`,
        type: 'targeted',
        visualType: 'warning',
        targetUid: volunteer.userId || '',
        targetEmail: volunteer.email,
        timestamp: serverTimestamp(),
      }).catch(err => console.error("Notification creation error:", err));
    } catch (e) { alert('Failed to remove volunteer.'); }
  };

  const getInitial = (emailStr) => (emailStr?.[0] || '?').toUpperCase();

  return (
    <div className="hsp-page">
      {/* ── Header ── */}
      <div className="hsp-header">
        <button className="hsp-back-btn" onClick={() => handleBack()}>
          <BackIcon size={24} />
        </button>
        <div>
          <h1 className="hsp-title">
            Volunteers <span className="hsp-title-accent">HUB</span>
          </h1>
          <p className="hsp-subtitle">
            Manage administrative permissions for {event?.title || '…'}
          </p>
        </div>
      </div>

      {/* ── Two-column layout ── */}
      <div className="hsp-volunteers-grid" style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: 32, alignItems: 'start' }}>

        {/* ── Left: Grant Access ── */}
        <div className="hsp-card" style={{ padding: 24, minHeight: 348 }}>
          {/* Icon */}
          <div className="hsp-icon-wrap" style={{ marginBottom: 24 }}>
            <UserPlusIcon size={22} />
          </div>

          <h3 style={{ fontWeight: 700, fontSize: 24, color: '#2C1B12', letterSpacing: 0.07, margin: '0 0 12px 0', lineHeight: '36px' }}>
            Grant Access
          </h3>

          <p style={{ fontWeight: 400, fontSize: 14, color: '#6A7282', letterSpacing: -0.15, lineHeight: '21px', margin: '0 0 24px 0' }}>
            Add users by email to allow them to scan passes and manage attendees.
          </p>

          {/* Email input */}
          <div style={{ position: 'relative', marginBottom: 16 }}>
            <MailIcon size={18} style={{
              position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
              color: 'rgba(10,10,10,0.4)', pointerEvents: 'none'
            }} />
            <input
              className="hsp-input"
              type="email"
              placeholder="Enter volunteer email…"
              value={email}
              onChange={e => { setEmail(e.target.value); setErrorMsg(''); }}
              onKeyDown={e => e.key === 'Enter' && handleAddVolunteer()}
              style={{ paddingLeft: 40 }}
            />
          </div>

          {/* Add button */}
          <button
            className="hsp-btn hsp-btn-primary"
            onClick={handleAddVolunteer}
            disabled={adding}
            style={{ width: '100%', height: 50, borderRadius: 10, fontSize: 15, fontWeight: 600, letterSpacing: -0.23 }}
          >
            {adding ? 'Adding…' : 'Add Volunteer'}
          </button>

          {errorMsg && (
            <div style={{
              marginTop: 16,
              padding: '12px 14px',
              backgroundColor: '#FFEBEE',
              border: '1px solid #FFCDD2',
              borderRadius: 8,
              color: '#C62828',
              fontSize: 13,
              lineHeight: '1.4'
            }}>
              {errorMsg}
            </div>
          )}
        </div>

        {/* ── Right: Active Volunteers ── */}
        <div className="hsp-card" style={{ padding: 25, minHeight: 348 }}>
          {/* Title row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h3 style={{ fontWeight: 700, fontSize: 28, color: '#2C1B12', letterSpacing: 0.38, margin: 0, lineHeight: '42px' }}>
              Active Volunteers
            </h3>
            <span style={{
              background: 'rgba(139,90,43,0.1)',
              color: '#8B5A2B',
              borderRadius: '100px',
              padding: '6px 16px',
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: -0.08,
              whiteSpace: 'nowrap',
            }}>
              {volunteers.length} Authorized
            </span>
          </div>

          {/* Volunteer list */}
          {loading ? (
            <div className="hsp-loading">Loading…</div>
          ) : volunteers.length === 0 ? (
            <p style={{ color: '#99A1AF', fontSize: 14, textAlign: 'center', marginTop: 40 }}>
              No volunteers added yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {volunteers.map(v => (
                <div key={v.id} style={{
                  display: 'flex', alignItems: 'center', gap: 16,
                  border: '0.75px solid #E5E7EB', borderRadius: 10,
                  padding: '16.75px',
                  transition: 'background 0.15s',
                }}>
                  {/* Avatar */}
                  <div style={{
                    width: 48, height: 48, borderRadius: '50%',
                    background: '#8B5A2B', color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, fontSize: 18, letterSpacing: -0.44,
                    flexShrink: 0,
                  }}>
                    {getInitial(v.email)}
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 15, color: '#2C1B12', letterSpacing: -0.23, margin: 0, lineHeight: '22.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {v.email}
                    </p>
                    <p style={{ fontWeight: 400, fontSize: 13, color: '#6A7282', letterSpacing: -0.08, margin: 0, lineHeight: '19.5px' }}>
                      {v.role || 'Authorized Scanner'}
                    </p>
                  </div>

                  {/* Remove */}
                  <button onClick={() => handleRemove(v)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(139,90,43,0.4)', padding: '6px', borderRadius: 6, display: 'flex', alignItems: 'center', transition: 'color 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseOut={e => e.currentTarget.style.color = 'rgba(139,90,43,0.4)'}>
                    <TrashIcon size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VolunteersHub;
