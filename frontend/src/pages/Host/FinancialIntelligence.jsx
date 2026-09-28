import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db, auth } from '../../config/firebase';
import { doc, getDoc, collection, onSnapshot, addDoc, setDoc, deleteDoc, serverTimestamp, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import UploadService from '../../services/UploadService';
import { useNotifications } from '../../context/NotificationContext';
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
const ReportIcon = (p) => <Icon {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></Icon>;
const CameraIcon = (p) => <Icon {...p}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" /><circle cx="12" cy="13" r="4" /></Icon>;
const SaveIcon = (p) => <Icon {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></Icon>;
const UploadIcon = (p) => <Icon {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></Icon>;
const TrashIcon = (p) => <Icon {...p}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></Icon>;
const ReceiptIcon = (p) => <Icon {...p}><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 17V7" /></Icon>;

const FinancialIntelligence = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { handleBack } = useSmartBack();
  const notificationsCtx = useNotifications();
  const addToast = notificationsCtx?.addToast;
  const localUser = JSON.parse(localStorage.getItem('user') || "{}");
  const isSuperAdmin = localUser.role === 'superadmin';

  const [event, setEvent] = useState(null);
  const [budget, setBudget] = useState(null);  // Firestore budget doc
  const [ticketRevenue, setTicketRevenue] = useState(0);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);

  // form state
  const [limitInput, setLimitInput] = useState('');
  const [revenueInput, setRevenueInput] = useState('');
  const [form, setForm] = useState({ purpose: '', category: '', amount: '', memo: '', receipt: null });
  const [saving, setSaving] = useState(false);
  const [txSuccessMsg, setTxSuccessMsg] = useState(null);

  const CATEGORIES = ['Audio Visual', 'Catering', 'Venue', 'Marketing', 'Logistics', 'Prizes', 'Miscellaneous'];

  /* ── Auth + live event listener ── */
  useEffect(() => {
    if (!eventId) return;
    const unsubEvent = onSnapshot(doc(db, 'events', eventId), async (snap) => {
      let ev = null;
      if (snap.exists()) {
        ev = { id: snap.id, ...snap.data() };
      } else {
        const festSnap = await getDoc(doc(db, 'fests', eventId));
        if (festSnap.exists()) {
          ev = { id: festSnap.id, ...festSnap.data() };
        }
      }
      if (ev) {
        const user = auth.currentUser;
        const localUser = JSON.parse(localStorage.getItem('user') || "{}");
        const role = (localUser.role || '').toLowerCase();
        const isHead = role === 'headadmin' || role === 'master';
        const isSuper = role === 'superadmin' && ev.college && localUser.institute === ev.college;
        const isOwner = ev.hostUid === user?.uid || ev.hostId === user?.uid || (Array.isArray(ev.admins) && ev.admins.includes(user?.uid));
        
        if (!isHead && !isSuper && !isOwner) {
          console.error("Unauthorized financial access attempt for event:", eventId);
          alert("Access Denied: You do not have permission to view financial details for this event.");
          navigate('/admin');
          return;
        }
        setEvent(ev);
      }
    }, (err) => console.error("Error fetching event:", err));
    return () => unsubEvent();
  }, [eventId, navigate]);

  /* ── Budget doc listener ── */
  useEffect(() => {
    if (!eventId) return;
    const unsub = onSnapshot(doc(db, 'event_budgets', eventId), (snap) => {
      if (snap.exists()) setBudget(snap.data());
      else setBudget({ limit: 0, grossRevenue: 0, externalRevenue: 0 });
    }, (err) => console.error("Error listening to budget:", err));
    return () => unsub();
  }, [eventId]);

  /* ── Registrations listener for dynamic ticket revenue ── */
  useEffect(() => {
    if (!eventId) return;
    const q = query(collection(db, 'registrations'), where('eventId', '==', eventId));
    const unsub = onSnapshot(q, (snap) => {
      let total = 0;
      snap.docs.forEach(d => {
        const reg = d.data();
        if (reg.status !== 'cancelled' && reg.status !== 'payment_pending') {
          const price = parseFloat(reg.finalPrice || reg.price || reg.amountPaid || 0);
          if (!isNaN(price) && price > 0) {
            total += price;
          }
        }
      });
      setTicketRevenue(total);
    }, (err) => console.error("Error listening to registrations:", err));
    return () => unsub();
  }, [eventId]);

  /* ── Ledger listener ── */
  useEffect(() => {
    if (!eventId) return;
    const q = query(collection(db, 'event_ledger'), where('eventId', '==', eventId));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setLedger(data);
      setLoading(false);
    });
    return () => unsub();
  }, [eventId]);

  const operatingBudget = budget?.limit || 0;
  const externalRevenue = budget?.externalRevenue !== undefined ? budget.externalRevenue : (budget?.grossRevenue || 0);
  const grossRevenue = ticketRevenue + externalRevenue;
  const totalSpend = ledger.reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
  const netSurplus = grossRevenue - totalSpend;
  const utilized = operatingBudget > 0 ? Math.round((totalSpend / operatingBudget) * 100) : 0;
  const remaining = operatingBudget - totalSpend;

  const handleUpdateLimit = async () => {
    const val = parseFloat(limitInput);
    if (isNaN(val) || val < 0) { alert('Enter a valid amount.'); return; }
    try {
      await setDoc(doc(db, 'event_budgets', eventId), {
        eventId,
        hostUid: auth.currentUser?.uid || '',
        limit: val,
        updatedAt: serverTimestamp()
      }, { merge: true });
      alert('Budget limit updated successfully!');
      setLimitInput('');
    } catch (e) {
      console.error('Update budget error:', e);
      alert(`Failed to update budget limit: ${e.message}`);
    }
  };

  const handleUpdateRevenue = async () => {
    const val = parseFloat(revenueInput);
    if (isNaN(val) || val < 0) { alert('Enter a valid amount.'); return; }
    try {
      await setDoc(doc(db, 'event_budgets', eventId), {
        eventId,
        hostUid: auth.currentUser?.uid || '',
        externalRevenue: val,
        grossRevenue: val,
        updatedAt: serverTimestamp()
      }, { merge: true });
      alert('Sponsorship / External revenue updated successfully!');
      setRevenueInput('');
    } catch (e) {
      console.error('Update revenue error:', e);
      alert(`Failed to update external revenue: ${e.message}`);
    }
  };

  const handleRecordTransaction = async () => {
    if (!form.purpose.trim()) { alert('Transaction purpose is required.'); return; }
    if (!form.amount || parseFloat(form.amount) <= 0) { alert('Enter a valid amount.'); return; }
    setSaving(true);
    try {
      let receiptUrl = null;
      let receiptName = null;
      if (form.receipt instanceof File) {
        try {
          receiptUrl = await UploadService.uploadReceipt(form.receipt, 'event_receipts');
          receiptName = form.receipt.name;
        } catch (err) {
          console.error("Receipt upload error:", err);
          alert(`Could not upload receipt (${err.message}). Saving transaction without receipt.`);
        }
      }

      await addDoc(collection(db, 'event_ledger'), {
        eventId,
        eventTitle: event?.title || event?.eventName || event?.name || 'Hubverse Event',
        hostUid: auth.currentUser?.uid || '',
        purpose: form.purpose,
        category: form.category,
        amount: parseFloat(form.amount),
        memo: form.memo,
        receiptUrl: receiptUrl || null,
        receiptName: receiptName || null,
        txType: 'expense',
        fromLedger: true,
        createdAt: serverTimestamp(),
        recordedBy: auth.currentUser?.uid || 'unknown',
      });
      const recordedAmount = parseFloat(form.amount).toLocaleString('en-IN');
      const recordedPurpose = form.purpose;
      setForm({ purpose: '', category: '', amount: '', memo: '', receipt: null });
      
      const msg = `Record transactioned successfully! Added ₹${recordedAmount} (${recordedPurpose}) to the ledger.`;
      if (addToast) {
        addToast("Transaction Recorded", msg, "success");
      }
      setTxSuccessMsg(msg);
      setTimeout(() => setTxSuccessMsg(null), 6000);
    } catch (e) {
      console.error('Record transaction error:', e);
      alert(`Failed to record transaction: ${e.message}`);
    }
    setSaving(false);
  };

  const handleDeleteTransaction = async (txId, purpose) => {
    if (!window.confirm(`Delete transaction "${purpose}"?`)) return;
    try {
      await deleteDoc(doc(db, 'event_ledger', txId));
    } catch (e) {
      console.error('Delete transaction error:', e);
      alert('Failed to delete transaction.');
    }
  };

  const handleFullReport = () => {
    // Simple CSV export
    const rows = ['Purpose,Category,Amount (INR),Date',
      ...ledger.map(t => `"${t.purpose}","${t.category || ''}",${t.amount},${t.createdAt ? new Date(t.createdAt.seconds * 1000).toLocaleDateString() : ''}`)
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${event?.title || 'event'}_financial_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

  return (
    <div className="hsp-page">
      {/* ── Header ── */}
      <div className="hsp-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <button className="hsp-back-btn" onClick={() => handleBack()}>
            <BackIcon size={24} />
          </button>
          <div>
            <h1 className="hsp-title" style={{ lineHeight: '60px' }}>
              Financial <span className="hsp-title-accent" style={{ fontSize: 20, fontWeight: 600, letterSpacing: 4, verticalAlign: 'middle' }}>INTELLIGENCE</span>
            </h1>
            <p className="hsp-subtitle">
              Real-time oversight of expenditures and revenue streams for {event?.title || '…'}
            </p>
          </div>
        </div>
        <button className="hsp-btn hsp-btn-primary" onClick={handleFullReport} style={{ flexShrink: 0, alignSelf: 'center' }}>
          <ReportIcon size={18} />
          Full Report
        </button>
      </div>

      {/* ── Main two-column grid ── */}
      <div className="hsp-budget-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>

        {/* ── Left column ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Operating Budget */}
          <div className="hsp-card" style={{ padding: 24 }}>
            <p className="hsp-label" style={{ marginBottom: 8 }}>Operating Budget</p>
            <p style={{ fontSize: 48, fontWeight: 700, color: '#2C1B12', letterSpacing: 0.35, margin: '0 0 4px 0', lineHeight: '50px' }}>
              {fmt(operatingBudget)}
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: '#6A7282' }}>{utilized}% Utilized</span>
              <span style={{ fontSize: 14, color: '#6A7282' }}>{fmt(remaining)} Rem.</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="hsp-input"
                type="number"
                placeholder="Set Limit"
                value={limitInput}
                onChange={e => setLimitInput(e.target.value)}
                style={{ flex: 1 }}
              />
              {!isSuperAdmin && (
                <button className="hsp-btn" onClick={handleUpdateLimit}
                  style={{ background: '#2C1B12', color: 'white', borderRadius: 10, padding: '0 20px', fontWeight: 600, fontSize: 14, fontFamily: 'Inter', cursor: 'pointer', border: 'none', whiteSpace: 'nowrap' }}>
                  UPDATE
                </button>
              )}
            </div>
          </div>

          {/* Gross Revenue */}
          <div className="hsp-card" style={{ padding: 24 }}>
            <p className="hsp-label" style={{ marginBottom: 8 }}>Gross Revenue</p>
            <p style={{ fontSize: 48, fontWeight: 700, color: '#2C1B12', letterSpacing: 0.35, margin: '0 0 4px 0', lineHeight: '50px' }}>
              {fmt(grossRevenue)}
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: '#6A7282' }}>Ticket Sales: {fmt(ticketRevenue)}</span>
              <span style={{ fontSize: 14, color: '#6A7282' }}>External/Other: {fmt(externalRevenue)}</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="hsp-input"
                type="number"
                placeholder="Set Sponsorship / External Revenue"
                value={revenueInput}
                onChange={e => setRevenueInput(e.target.value)}
                style={{ flex: 1 }}
              />
              {!isSuperAdmin && (
                <button className="hsp-btn" onClick={handleUpdateRevenue}
                  style={{ background: '#2C1B12', color: 'white', borderRadius: 10, padding: '0 20px', fontWeight: 600, fontSize: 14, fontFamily: 'Inter', cursor: 'pointer', border: 'none', whiteSpace: 'nowrap' }}>
                  UPDATE
                </button>
              )}
            </div>
          </div>

          {/* Total Spend */}
          <div className="hsp-card" style={{ padding: '21px 21px 0 21px', minHeight: 103 }}>
            <p className="hsp-label" style={{ marginBottom: 8 }}>Total Spend</p>
            <p style={{ fontSize: 32, fontWeight: 700, color: '#2C1B12', letterSpacing: 0.41, margin: 0, lineHeight: '36px' }}>
              {fmt(totalSpend)}
            </p>
          </div>

          {/* Net Surplus */}
          <div className="hsp-card" style={{ padding: '21px 21px 0 21px', minHeight: 103 }}>
            <p className="hsp-label" style={{ marginBottom: 8, color: '#009966' }}>Estimated Net Surplus</p>
            <p style={{ fontSize: 32, fontWeight: 700, color: netSurplus >= 0 ? '#009966' : '#ef4444', letterSpacing: 0.41, margin: 0, lineHeight: '36px' }}>
              {fmt(netSurplus)}
            </p>
          </div>

          {/* Ledger History */}
          <div className="hsp-card" style={{ padding: '25px', minHeight: 180 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontWeight: 700, fontSize: 20, color: '#2C1B12', letterSpacing: -0.45, margin: 0 }}>
                <span style={{ fontWeight: 700 }}>Ledger</span> <span style={{ fontWeight: 300 }}>History</span>
              </h3>
              <span style={{ background: '#F3F4F6', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, color: '#4A5565' }}>
                {ledger.length}
              </span>
            </div>
            {loading ? (
              <div className="hsp-loading">Loading…</div>
            ) : ledger.length === 0 ? (
              <p style={{ color: '#99A1AF', fontSize: 14, textAlign: 'center', marginTop: 32 }}>No entries</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ledger.map(t => (
                  <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 8, background: '#FAFAFA', border: '0.75px solid rgba(139,90,43,0.08)' }}>
                    <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: '#2C1B12', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.purpose}</p>
                        {t.receiptUrl && (
                          <a
                            href={t.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`View Receipt: ${t.receiptName || 'Evidence'}`}
                            style={{
                              color: '#8B5A2B',
                              display: 'flex',
                              alignItems: 'center',
                              background: 'rgba(139, 90, 43, 0.1)',
                              padding: '2px 8px',
                              borderRadius: 12,
                              gap: 5,
                              fontSize: 11,
                              textDecoration: 'none',
                              fontWeight: 600,
                              flexShrink: 0
                            }}
                          >
                            <ReceiptIcon size={13} />
                            <span>Receipt</span>
                          </a>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                        {t.category && <span style={{ fontSize: 11, color: '#6A7282', background: '#E5E7EB', padding: '1px 6px', borderRadius: 4 }}>{t.category}</span>}
                        {t.memo && <span style={{ fontSize: 11, color: '#99A1AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.memo}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#ef4444' }}>{fmt(t.amount)}</span>
                      {!isSuperAdmin && (
                        <button onClick={() => handleDeleteTransaction(t.id, t.purpose)} title="Delete Transaction"
                          style={{ background: 'transparent', border: 'none', color: '#99A1AF', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', transition: 'color 0.2s' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                          onMouseLeave={e => e.currentTarget.style.color = '#99A1AF'}>
                          <TrashIcon size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Right column: Capture Expense ── */}
        {!isSuperAdmin && (
          <div className="hsp-card" style={{ padding: 25 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <div className="hsp-icon-wrap">
                <CameraIcon size={22} />
              </div>
              <div>
                <h3 style={{ fontWeight: 700, fontSize: 22, color: '#2C1B12', letterSpacing: -0.26, margin: 0, lineHeight: '33px' }}>Capture Expense</h3>
                <p style={{ fontWeight: 400, fontSize: 13, color: '#6A7282', letterSpacing: -0.08, margin: 0 }}>Record a new transaction with digital artifacts</p>
              </div>
            </div>

            {txSuccessMsg && (
              <div style={{
                background: '#FAF6F0',
                border: '1.5px solid #8B5A2B',
                borderRadius: 12,
                padding: '14px 16px',
                marginBottom: 18,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
                boxShadow: '0 4px 14px rgba(139, 90, 43, 0.15)',
                animation: 'fadeIn 0.25s ease-in-out'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ background: '#8B5A2B', color: '#fff', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 'bold', flexShrink: 0, marginTop: 1 }}>
                    ✓
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 800, fontSize: 13, color: '#2C1B12', textTransform: 'uppercase', letterSpacing: 0.3 }}>Transaction Recorded</span>
                    <span style={{ fontSize: 13, color: '#5C3A21', fontWeight: 500, lineHeight: 1.4 }}>{txSuccessMsg}</span>
                  </div>
                </div>
                <button
                  onClick={() => setTxSuccessMsg(null)}
                  style={{ background: 'transparent', border: 'none', color: '#8B5A2B', cursor: 'pointer', fontSize: 16, padding: '0 4px', fontWeight: 700 }}
                  title="Close message"
                >
                  ✕
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Transaction Purpose */}
              <div>
                <label className="hsp-label">Transaction Purpose</label>
                <input className="hsp-input" type="text" placeholder="e.g., Audio Visual Equipment"
                  value={form.purpose} onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} />
              </div>

              {/* Category + Amount */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="hsp-label">Category</label>
                  <select className="hsp-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    <option value=""></option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="hsp-label">Amount (INR)</label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#6A7282', lineHeight: '21px' }}>₹</span>
                    <input className="hsp-input" type="number" placeholder="0.00"
                      value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                      style={{ paddingLeft: 28 }} />
                  </div>
                </div>
              </div>

              {/* Receipt */}
              <div>
                <label className="hsp-label">Receipt / Evidence</label>
                <label style={{ cursor: 'pointer', display: 'block' }}>
                  <input type="file" style={{ display: 'none' }} onChange={e => setForm(f => ({ ...f, receipt: e.target.files[0] }))} />
                  <div style={{ border: `1.5px dashed ${form.receipt ? '#8B5A2B' : '#D1D5DC'}`, borderRadius: 10, padding: '24px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, transition: 'all 0.2s', background: form.receipt ? '#FDFBF7' : 'transparent' }}>
                    <UploadIcon size={22} style={{ color: form.receipt ? '#8B5A2B' : '#6A7282' }} />
                    <span style={{ fontSize: 13, color: form.receipt ? '#2C1B12' : '#6A7282', fontWeight: form.receipt ? 600 : 500, textAlign: 'center', wordBreak: 'break-all' }}>
                      {form.receipt ? `Attached: ${form.receipt.name}` : 'Click to attach'}
                    </span>
                    {form.receipt && (
                      <span
                        style={{ fontSize: 12, color: '#ef4444', fontWeight: 600, textDecoration: 'underline', marginTop: 4 }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setForm(f => ({ ...f, receipt: null }));
                        }}
                      >
                        Remove file
                      </span>
                    )}
                  </div>
                </label>
              </div>

              {/* Memo */}
              <div>
                <label className="hsp-label">Memorandum / Description</label>
                <textarea className="hsp-textarea" placeholder="Provide context for this expenditure…"
                  value={form.memo} onChange={e => setForm(f => ({ ...f, memo: e.target.value }))} />
              </div>

              {/* Extended Metadata */}
              <p style={{ fontSize: 11, fontWeight: 600, color: '#6A7282', textTransform: 'uppercase', letterSpacing: 0.26, margin: 0 }}>
                Extended Metadata • Add Attribute
              </p>

              {/* Submit */}
              <button className="hsp-btn hsp-btn-dark" onClick={handleRecordTransaction} disabled={saving}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.8 : 1 }}>
                <CameraIcon size={18} />
                {saving ? (form.receipt ? 'Uploading Receipt & Recording…' : 'Recording…') : 'RECORD TRANSACTION'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FinancialIntelligence;
