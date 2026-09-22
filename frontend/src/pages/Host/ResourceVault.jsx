import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db, auth, storage } from '../../config/firebase';
import { doc, getDoc, collection, onSnapshot, addDoc, serverTimestamp, query, where, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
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
const ImageIcon = (p) => <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></Icon>;
const DocIcon = (p) => <Icon {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><polyline points="14 2 14 8 20 8" /></Icon>;
const FolderIcon = (p) => <Icon {...p}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z" /></Icon>;
const UploadIcon = (p) => <Icon {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></Icon>;
const BellIcon = (p) => <Icon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></Icon>;
const DownloadIcon = (p) => <Icon {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></Icon>;
const TrashIcon = (p) => <Icon {...p}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></Icon>;
const ExternalIcon = (p) => <Icon {...p}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></Icon>;

const ResourceVault = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { handleBack } = useSmartBack();
  const localUser = JSON.parse(localStorage.getItem('user') || "{}");
  const isSuperAdmin = localUser.role === 'superadmin';

  const [event, setEvent] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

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

  /* ── Realtime assets listener ── */
  useEffect(() => {
    if (!eventId) return;
    const q = query(collection(db, 'event_assets'), where('eventId', '==', eventId));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setAssets(data);
      setLoading(false);
    });
    return () => unsub();
  }, [eventId]);

  const images = assets.filter(a => a.type === 'image');
  const docs = assets.filter(a => a.type === 'document');

  /* ── Upload handler ── */
  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const assetType = isImage ? 'image' : 'document';

    setUploading(true);
    setUploadProgress(0);

    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const storageRef = ref(storage, `event_assets/${eventId}/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file, { contentType: file.type || 'application/octet-stream' });

    task.on('state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          setUploadProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        console.error('Storage upload error:', err);
        alert(`Upload failed: ${err.message || 'Check storage permissions or file size limit (max 25MB)'}`);
        setUploading(false);
        setUploadProgress(0);
        e.target.value = '';
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          await addDoc(collection(db, 'event_assets'), {
            eventId,
            name: file.name,
            url,
            type: assetType,
            size: file.size,
            createdAt: serverTimestamp(),
            uploadedBy: auth.currentUser?.uid || 'unknown',
          });
        } catch (dbErr) {
          console.error('Firestore save error:', dbErr);
          alert(`File uploaded to storage but failed to save record: ${dbErr.message}`);
        } finally {
          setUploading(false);
          setUploadProgress(0);
          e.target.value = '';
        }
      }
    );
  };

  const handleDelete = async (asset) => {
    if (!window.confirm(`Delete "${asset.name}"?`)) return;
    try {
      const storageRef = ref(storage, asset.url);
      await deleteObject(storageRef).catch(() => {});
      await deleteDoc(doc(db, 'event_assets', asset.id));
    } catch (e) { alert('Delete failed.'); }
  };

  const handleDownloadAsset = async (asset) => {
    try {
      const response = await fetch(asset.url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = asset.name || 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download error, falling back:', err);
      const a = document.createElement('a');
      a.href = asset.url;
      a.download = asset.name || 'download';
      a.target = '_blank';
      a.click();
    }
  };

  const handleNotifyAttendees = () => {
    if (event?.title && !notifTitle) {
      setNotifTitle(`${event.title} Resource Update`);
    }
    setShowNotifyModal(true);
  };

  const handleSendNotification = async () => {
    if (!notifTitle.trim() || !notifBody.trim()) {
      alert('Please enter both a subject and a message for your attendees.');
      return;
    }
    setSendingNotif(true);
    try {
      await addDoc(collection(db, "announcements"), {
        eventId,
        type: "event",
        title: notifTitle.trim(),
        body: notifBody.trim(),
        visualType: "info",
        timestamp: serverTimestamp(),
        sentBy: auth.currentUser?.uid || "organizer",
        createdAt: serverTimestamp()
      });
      alert('Notification broadcast successfully! All registered attendees of this event have been notified.');
      setShowNotifyModal(false);
      setNotifTitle('');
      setNotifBody('');
    } catch (e) {
      console.error('Send notification error:', e);
      alert(`Failed to send notification: ${e.message}`);
    }
    setSendingNotif(false);
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="hsp-page">
      {/* ── Header ── */}
      <div className="hsp-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <button className="hsp-back-btn" onClick={() => handleBack()}>
            <BackIcon size={24} />
          </button>
          <div>
            <h1 className="hsp-title" style={{ lineHeight: '60px' }}>
              Resource <span className="hsp-title-accent" style={{ fontSize: 20, fontWeight: 600, letterSpacing: 4, verticalAlign: 'middle' }}>VAULT</span>
            </h1>
            <p className="hsp-subtitle">
              Manage photos, documents, and media for {event?.title || '…'}
            </p>
          </div>
        </div>

        {/* ── Actions ── */}
        {!isSuperAdmin && (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0, alignSelf: 'center' }}>
            <button className="hsp-btn hsp-btn-soft" onClick={handleNotifyAttendees}>
              <BellIcon size={16} />
              Notify Attendees
            </button>
            <label style={{ cursor: 'pointer', margin: 0 }}>
              <input type="file" style={{ display: 'none' }} onChange={handleUpload} disabled={uploading} />
              <div className="hsp-btn hsp-btn-primary" style={{ pointerEvents: uploading ? 'none' : 'auto', opacity: uploading ? 0.6 : 1 }}>
                <UploadIcon size={18} />
                {uploading ? `Uploading… ${uploadProgress}%` : 'Upload New Asset'}
              </div>
            </label>
          </div>
        )}
      </div>

      {/* ── Stat cards ── */}
      <div className="hsp-resource-stats" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 32 }}>
        {[
          { label: 'IMAGES', count: images.length, Icon: ImageIcon },
          { label: 'DOCUMENTS', count: docs.length, Icon: DocIcon },
        ].map(({ label, count, Icon: Ic }) => (
          <div key={label} className="hsp-card" style={{ padding: 24, minHeight: 182 }}>
            <div className="hsp-icon-wrap" style={{ marginBottom: 20 }}>
              <Ic size={22} />
            </div>
            <p style={{ fontSize: 36, fontWeight: 700, color: '#2C1B12', letterSpacing: 0.37, margin: '0 0 4px 0', lineHeight: '40px' }}>
              {count}
            </p>
            <p style={{ fontSize: 14, fontWeight: 400, color: '#6A7282', letterSpacing: 0.05, textTransform: 'uppercase', margin: 0 }}>
              {label}
            </p>
          </div>
        ))}
      </div>

      {/* ── Asset list / empty state ── */}
      <div className="hsp-card" style={{ padding: 48, minHeight: 347 }}>
        {loading ? (
          <div className="hsp-loading">Loading assets…</div>
        ) : assets.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <div className="hsp-empty-circle">
              <FolderIcon size={40} />
            </div>
            <h3 className="hsp-empty-title">The vault is empty</h3>
            <p className="hsp-empty-sub">Get started by uploading your first event asset using the button above.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {assets.map(asset => (
              <div key={asset.id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '16px 20px', borderRadius: 10,
                border: '0.75px solid rgba(139,90,43,0.1)', background: '#FAFAFA',
                transition: 'background 0.2s',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div className="hsp-icon-wrap" style={{ width: 40, height: 40 }}>
                    {asset.type === 'image' ? <ImageIcon size={18} /> : <DocIcon size={18} />}
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: '#2C1B12' }}>{asset.name}</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: 12, color: '#6A7282' }}>
                      {asset.type?.toUpperCase()} {asset.size ? `· ${formatSize(asset.size)}` : ''}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => handleDownloadAsset(asset)}
                    style={{ padding: '7px 14px', borderRadius: 8, border: '0.75px solid rgba(139,90,43,0.15)', background: 'white', color: '#8B5A2B', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <DownloadIcon size={13} /> Download
                  </button>
                  <button onClick={() => handleDelete(asset)}
                    style={{ padding: '7px 14px', borderRadius: 8, border: '0.75px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.06)', color: '#ef4444', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <TrashIcon size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Notification Modal ── */}
      {showNotifyModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(26, 26, 26, 0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px'
        }}>
          <div className="hsp-card" style={{ width: '100%', maxWidth: '520px', padding: '32px', position: 'relative' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '22px', fontWeight: 700, color: '#2C1B12' }}>Notify Event Attendees</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#6A7282', lineHeight: 1.5 }}>
              Send an instant push and dashboard alert to all attendees registered for <b>{event?.title || 'this event'}</b>.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#2C1B12', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Notification Subject / Title
              </label>
              <input
                type="text"
                className="hsp-input"
                placeholder="e.g., New Schedule & Resource Pack Available"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#2C1B12', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Message Content
              </label>
              <textarea
                className="hsp-input"
                style={{ minHeight: '110px', resize: 'vertical' }}
                placeholder="Enter what you would like to tell the attendees..."
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                className="hsp-btn hsp-btn-soft"
                onClick={() => setShowNotifyModal(false)}
                disabled={sendingNotif}
              >
                Cancel
              </button>
              <button
                className="hsp-btn hsp-btn-primary"
                onClick={handleSendNotification}
                disabled={sendingNotif}
              >
                <BellIcon size={16} />
                {sendingNotif ? 'Broadcasting...' : 'Send Notification'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResourceVault;
