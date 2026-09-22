import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import {
  collection, query, doc, getDoc, setDoc,
  serverTimestamp, orderBy, onSnapshot
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import HubverseLogo from "../../assets/Fotter_logo.png";


import "../AdminConsole/AdminConsole.css";
import "./Hub.css";

// Logo now uses the real asset (see import above) instead of the old
// figma.com/api/mcp/asset/... URL, which only resolved during a local
// Figma Dev-Mode MCP session and 404'd everywhere else.

// ── Nav icons — inline SVGs (stable, no expiring Figma links) ──
// Kept in sync with HostManage.jsx / AdminConsole.jsx so every page's navbar matches exactly.
const NavIcon = ({ size = 22, className, style, children }) => (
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
const NavSearchIcon  = (p) => <NavIcon {...p}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></NavIcon>;
const NavBellIcon    = (p) => <NavIcon {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></NavIcon>;
const NavProfileIcon = (p) => <NavIcon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-7 8-7s8 3 8 7" /></NavIcon>;
const NavLogoutIcon  = (p) => <NavIcon {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></NavIcon>;

// Cosmetic short-link domain shown in the UI (matches the Figma design).
// The link itself still resolves through the app's real /h/:code route —
// only the *display* text uses this prettier domain.
const SHORT_DOMAIN = "hub.vrs";

// ── ICONS (inline SVG, stroke = currentColor so CSS controls color) ────
const IconBack = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconSparkle = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/></svg>
);
const IconLink = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M9.5 14.5l5-5M8 16.5l-1.5 1.5a3.5 3.5 0 01-5-5L3 11.5a3.5 3.5 0 015-5L9.5 5M14.5 19l1.5-1.5a3.5 3.5 0 005-5L19.5 11a3.5 3.5 0 00-5-5L13 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconShield = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.8"/></svg>
);
const IconQR = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}>
    <rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/>
    <rect x="15" y="3" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/>
    <rect x="3" y="15" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/>
    <path d="M15 15h2.5M15 18.5h2.5M18.5 15v2.5M18.5 19.5h2.5M21 16.5v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
);
const IconArrow = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconClock = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6"/><path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconChart = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M4 19V10M10 19V5M16 19v-7M22 19H2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconBolt = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/></svg>
);
const IconPalette = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M12 3a9 9 0 100 18c1.2 0 2-1 2-2 0-.6-.2-1-.5-1.4-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 004-4c0-4.4-4-7.5-9-7.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><circle cx="7.5" cy="11" r="1.1" fill="currentColor"/><circle cx="9.5" cy="7.2" r="1.1" fill="currentColor"/><circle cx="14.5" cy="7.2" r="1.1" fill="currentColor"/></svg>
);
const IconGlobe = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.7 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.7-3.8-9S9.5 5.5 12 3z" stroke="currentColor" strokeWidth="1.6"/></svg>
);
const IconCopy = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" stroke="currentColor" strokeWidth="1.6"/></svg>
);
const IconExternal = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M14 4h6v6M20 4l-9 9M19 13v6a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
);
const IconDownload = (p) => (
  <svg viewBox="0 0 24 24" fill="none" {...p}><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
);

// ── HELPERS ──────────────────────────────────────────────────────────
const timeAgo = (timestamp) => {
  if (!timestamp) return 'just now';
  const now  = Date.now();
  const then = timestamp.seconds ? timestamp.seconds * 1000 : new Date(timestamp).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs  = Math.floor(mins / 60);
  if (hrs  < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs  / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

// Short, print-friendly codes: no 0/O/1/I/l so they're unambiguous on a poster.
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
const generateCode = (len = 6) => {
  let out = "";
  for (let i = 0; i < len; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
};

// Loose check — good enough to nudge users without being a strict validator.
const looksLikeUrl = (val) => /^https?:\/\/.+\..+/i.test(val.trim()) || /^[\w-]+\.[a-z]{2,}(\/.*)?$/i.test(val.trim());

function Hub({ embedded = false }) {
  const navigate = useNavigate();
  const { userData } = useAuth();
  const currentUser = auth.currentUser;
  const role = (userData?.role || localStorage.getItem('userRole') || '').toLowerCase();
  const isHeadAdmin = role === 'headadmin' || role === 'master';

  // If Head Admin lands on /hub directly, redirect into persistent Head Admin shell
  if (!embedded && isHeadAdmin) {
    return <Navigate to="/headadmin/hub" replace />;
  }

  // ── Nav UI state (mirrors AdminConsole's ah-navbar behaviour) ──
  const [openMenu, setOpenMenu]   = useState(null);
  const [navSearch, setNavSearch] = useState('');
  const navActionsRef             = useRef(null);

  // ── Links data (shared by both tools + recent links list + stats) ──
  const [links, setLinks]                 = useState([]);
  const [fetchingLinks, setFetchingLinks] = useState(true);
  const [showAllLinks, setShowAllLinks]   = useState(false);

  // ── URL Shortener state ──
  const [longUrlInput, setLongUrlInput] = useState('');
  const [shortening, setShortening]     = useState(false);
  const [lastShortLink, setLastShortLink] = useState(null); // { code, displayUrl, realUrl }

  // ── QR Generator state ──
  const [qrInput, setQrInput]       = useState('');
  const [qrLoading, setQrLoading]   = useState(false);
  const [qrResult, setQrResult]     = useState(null); // { dataUrl, code }

  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // canonical home route per role
  const homeRoute = (role === 'headadmin' || role === 'master') ? '/headadmin' : (role === 'superadmin' ? '/superadmin' : (role === 'host' ? '/host/manage' : '/admin'));

  // Close nav dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (navActionsRef.current && !navActionsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-clear toasts
  useEffect(() => {
    if (!error && !success) return;
    const t = setTimeout(() => { setError(''); setSuccess(''); }, 3500);
    return () => clearTimeout(t);
  }, [error, success]);

  const handleLogout = async () => {
    try { await signOut(auth); } catch (_) {}
    navigate('/login');
  };

  // ── Live subscription to generated links, newest first ──
  useEffect(() => {
    setFetchingLinks(true);
    const q = query(collection(db, "hubLinks"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLinks(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setFetchingLinks(false);
      },
      (err) => {
        console.error("Hub: failed to subscribe to links", err);
        setFetchingLinks(false);
      }
    );
    return () => unsub();
  }, []);

  const buildRealUrl = (code) => `${window.location.origin}/h/${code}`;
  const buildDisplayUrl = (code) => `${SHORT_DOMAIN}/${code}`;

  const createCode = async (len = 6) => {
    let code = generateCode(len);
    const clash = await getDoc(doc(db, "hubLinks", code));
    if (clash.exists()) code = generateCode(len + 1);
    return code;
  };

  const stats = {
    total: links.length,
  };

  // ── URL Shortener ──
  const handleShorten = async () => {
    const val = longUrlInput.trim();
    if (!val) { setError("Paste a URL first."); return; }
    if (!looksLikeUrl(val)) { setError("That doesn't look like a valid URL."); return; }

    setShortening(true);
    setError(''); setSuccess('');
    try {
      const code = await createCode(6);
      const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;

      await setDoc(doc(db, "hubLinks", code), {
        code,
        type: 'url',
        longUrl: normalized,
        createdBy: currentUser?.uid || null,
        createdByName: currentUser?.displayName || currentUser?.email || "Unknown",
        clicks: 0,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setLastShortLink({ code, displayUrl: buildDisplayUrl(code), realUrl: buildRealUrl(code) });
      setLongUrlInput('');
      setSuccess("Short link created.");
    } catch (err) {
      console.error("Hub: shorten failed", err);
      setError("Couldn't create that link — try again.");
    } finally {
      setShortening(false);
    }
  };

  // ── QR Generator ── (uses qrserver.com API — no npm package needed)
  const handleGenerateQr = async () => {
    const val = qrInput.trim();
    if (!val) { setError("Type or paste something first."); return; }

    setQrLoading(true);
    setError(''); setSuccess('');
    try {
      const code = await createCode(6);

      // Free, no-auth QR image API — returns PNG directly
      const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(val)}&size=400x400&margin=2&color=1A1A1A&bgcolor=FFFFFF`;

      await setDoc(doc(db, "hubLinks", code), {
        code,
        type: 'qr',
        content: val,
        createdBy: currentUser?.uid || null,
        createdByName: currentUser?.displayName || currentUser?.email || "Unknown",
        clicks: 0,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setQrResult({ dataUrl: qrImageUrl, code });
      setSuccess("QR code generated.");
    } catch (err) {
      console.error("Hub: QR generate failed", err);
      setError("Couldn't generate that QR code — try again.");
    } finally {
      setQrLoading(false);
    }
  };

  const handleCopy = async (text, code) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch (err) {
      setError("Couldn't copy — your browser blocked clipboard access.");
    }
  };

  const triggerDownload = async (dataUrl, code) => {
    try {
      // Fetch the QR image as a blob so the browser shows a real "Save as" dialog
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `hubverse-qr-${code}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      setError("Download failed — right-click the QR image to save it.");
    }
  };

  const visibleLinks = showAllLinks ? links : links.slice(0, 5);

  return (
    <div className={`ah-page ${embedded ? "ah-page--embedded" : ""}`}>
      {/* Ambient blobs — only when not embedded, since parent console already renders them */}
      {!embedded && (
        <>
          <div className="ah-blob ah-blob-1" /><div className="ah-blob ah-blob-2" />
          <div className="ah-blob ah-blob-3" /><div className="ah-blob ah-blob-4" />
          <div className="ah-blob ah-blob-5" />
        </>
      )}

      {/* ════════ FIGMA NAVBAR (identical to AdminConsole — untouched) ════════ */}
      {!embedded && (
        <nav className="ah-navbar">
          <div className="ah-nav-brand">
            <img src={HubverseLogo} alt="Hubverse" className="ah-nav-logo" />
            <span className="ah-nav-wordmark">HUBVERSE</span>
          </div>

          <div className="ah-nav-links">
            <span className="ah-nav-link" onClick={() => navigate(homeRoute)}>Home</span>
            <span className="ah-nav-link" onClick={() => navigate('/host/manage')}>Host</span>
            <span className="ah-nav-link" onClick={() => navigate('/transactions')}>Transactions</span>
            <span className="ah-nav-link ah-nav-link--active">Hub</span>
          </div>

          <div className="ah-nav-actions" ref={navActionsRef}>
            <div className="ah-nav-action-wrap">
              <button
                type="button"
                className="ah-nav-icon-btn"
                aria-label="Search"
                aria-expanded={openMenu === 'search'}
                onClick={() => setOpenMenu(openMenu === 'search' ? null : 'search')}
              >
                <NavSearchIcon className="ah-nav-icon" />
              </button>
              {openMenu === 'search' && (
                <div className="ah-nav-search-box">
                  <input
                    autoFocus
                    value={navSearch}
                    onChange={e => setNavSearch(e.target.value)}
                    placeholder="Search activity…"
                  />
                </div>
              )}
            </div>

            <div className="ah-nav-action-wrap">
              <button
                type="button"
                className="ah-nav-icon-btn ah-nav-bell-wrap"
                aria-label="Notifications"
                aria-expanded={openMenu === 'bell'}
                onClick={() => setOpenMenu(openMenu === 'bell' ? null : 'bell')}
              >
                <NavBellIcon className="ah-nav-icon" />
                <span className="ah-nav-dot" />
              </button>
              {openMenu === 'bell' && (
                <div className="ah-nav-dropdown">
                  <p className="ah-nav-dropdown-empty">No new notifications</p>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="ah-nav-action-wrap">
              <button
                type="button"
                className="ah-nav-icon-btn"
                aria-label="Profile"
                title="My Profile"
                onClick={() => navigate('/profile', { state: { from: '/hub' } })}
              >
                <NavProfileIcon className="ah-nav-icon ah-nav-icon--profile" />
              </button>
            </div>

            {/* Logout */}
            <div className="ah-nav-action-wrap">
              <button
                type="button"
                className="ah-nav-icon-btn"
                aria-label="Log Out"
                title="Log Out"
                onClick={handleLogout}
              >
                <NavLogoutIcon className="ah-nav-icon" />
              </button>
            </div>
          </div>
        </nav>
      )}

      <div className={`ah-body hub-body ${embedded ? "hub-body--embedded" : ""}`}>
        {/* ── BACK TO DASHBOARD ── */}
        {!embedded && (
          <div className="hub-back-link" onClick={() => navigate(homeRoute)}>
            <IconBack className="hub-back-icon" />
            <span>Back to Dashboard</span>
          </div>
        )}

        {/* ── HERO ── */}
        <header className="ah-header hub-page-header" style={{ marginBottom: '24px' }}>
          <div className="ah-eyebrow">
            <div className="ah-eyebrow-dot" />
            <span className="ah-eyebrow-text">Institutional Utilities</span>
          </div>
          <h1 className="ah-title" style={{ fontSize: '38px', lineHeight: '46px', margin: '4px 0 6px 0' }}>Hub</h1>
          <p className="ah-subtitle" style={{ fontSize: '16px' }}>Create, manage and access your institutional utilities.</p>
        </header>

        {(error || success) && (
          <div className={`hub-toast ${error ? 'hub-toast--error' : 'hub-toast--success'}`}>
            {error || success}
          </div>
        )}

        {/* ── STATS ── */}
        <div className="hub-stats-row">
          <div className="hub-stat-card">
            <div className="hub-stat-icon-wrap hub-stat-icon-wrap--brown">
              <IconLink className="hub-stat-icon" />
            </div>
            <p className="hub-stat-value">{stats.total}</p>
            <p className="hub-stat-label">LINKS CREATED</p>
          </div>
          <div className="hub-stat-card">
            <div className="hub-stat-icon-wrap hub-stat-icon-wrap--purple">
              <IconShield className="hub-stat-icon" />
            </div>
            <p className="hub-stat-value">100%</p>
            <p className="hub-stat-label">SECURE</p>
          </div>
        </div>

        {/* ── TOOLS GRID ── */}
        <div className="hub-tools-grid">
          {/* URL SHORTENER */}
          <div className="hub-tool-panel">
            <div className="hub-tool-header">
              <div className="hub-tool-header-icon">
                <IconLink className="hub-tool-header-icon-svg" />
              </div>
              <div>
                <h3 className="hub-tool-title">URL Shortener</h3>
                <p className="hub-tool-desc">Transform long links</p>
              </div>
            </div>

            <div className="hub-tool-body">
              <label className="hub-field-label">PASTE LONG URL</label>
              <input
                className="hub-text-input"
                type="text"
                placeholder="https://example.com/very-long-url..."
                value={longUrlInput}
                onChange={e => setLongUrlInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleShorten()}
              />
              <button className="hub-cta-btn" onClick={handleShorten} disabled={shortening || !longUrlInput.trim()}>
                {shortening ? 'Generating…' : 'Generate Short Link'}
                {!shortening && <IconArrow className="hub-cta-arrow" />}
              </button>

              <div className="hub-result-box">
                {lastShortLink ? (
                  <div className="hub-result-success">
                    <div className="hub-result-success-row">
                      <span className="hub-result-link">{lastShortLink.displayUrl}</span>
                      <div className="hub-result-actions">
                        <button className="hub-icon-btn" onClick={() => handleCopy(lastShortLink.realUrl, lastShortLink.code)} title="Copy link">
                          {copiedCode === lastShortLink.code ? '✓' : <IconCopy className="hub-icon-btn-svg" />}
                        </button>
                        <a className="hub-icon-btn" href={lastShortLink.realUrl} target="_blank" rel="noreferrer" title="Open link">
                          <IconExternal className="hub-icon-btn-svg" />
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="hub-result-placeholder">
                    <div className="hub-result-icon-wrap">
                      <IconLink className="hub-result-icon" />
                    </div>
                    <p>Your shortened URL will appear here</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* QR GENERATOR */}
          <div className="hub-tool-panel">
            <div className="hub-tool-header">
              <div className="hub-tool-header-icon">
                <IconQR className="hub-tool-header-icon-svg" />
              </div>
              <div>
                <h3 className="hub-tool-title">QR Generator</h3>
                <p className="hub-tool-desc">Instant QR codes</p>
              </div>
            </div>

            <div className="hub-tool-body">
              <label className="hub-field-label">ENTER TEXT OR URL</label>
              <textarea
                className="hub-textarea"
                placeholder="Type or paste anything..."
                value={qrInput}
                onChange={e => setQrInput(e.target.value)}
                onKeyDown={e => (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) && handleGenerateQr()}
              />
              <button className="hub-cta-btn" onClick={handleGenerateQr} disabled={qrLoading || !qrInput.trim()}>
                {qrLoading ? 'Generating…' : 'Generate QR Code'}
                {!qrLoading && <IconArrow className="hub-cta-arrow" />}
              </button>

              <div className="hub-result-box">
                {qrResult ? (
                  <div className="hub-result-qr">
                    <img src={qrResult.dataUrl} alt="Generated QR code" />
                    <button className="hub-download-btn" onClick={() => triggerDownload(qrResult.dataUrl, qrResult.code)}>
                      <IconDownload className="hub-download-icon" /> Download QR
                    </button>
                  </div>
                ) : (
                  <div className="hub-result-placeholder">
                    <div className="hub-result-icon-wrap">
                      <IconQR className="hub-result-icon" />
                    </div>
                    <p>Your QR code will appear here</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── RECENT LINKS ── */}
        <div className="hub-recent-section">
          <div className="hub-recent-heading-row">
            <div>
              <h3 className="hub-recent-title">Recent Links</h3>
              <p className="hub-recent-sub">Your recently created short links</p>
            </div>
            <button className="hub-view-all" onClick={() => setShowAllLinks(s => !s)}>
              <IconChart className="hub-view-all-icon" />
              {showAllLinks ? 'SHOW LESS' : 'VIEW ALL'}
            </button>
          </div>

          <div className="hub-recent-card">
            {fetchingLinks ? (
              <p className="hub-muted">Loading links…</p>
            ) : links.length === 0 ? (
              <p className="hub-muted">No links yet. Generate your first one above.</p>
            ) : (
              visibleLinks.map(link => (
                <div className="hub-recent-row" key={link.id}>
                  <div className="hub-recent-row-left">
                    <span className="hub-recent-code">{buildDisplayUrl(link.code)}</span>
                    <span className="hub-recent-url">{link.type === 'url' ? link.longUrl : link.content}</span>
                  </div>
                  <div className="hub-recent-row-right">
                    <span className="hub-recent-clicks">{link.clicks || 0} click{link.clicks === 1 ? '' : 's'}</span>
                    <IconClock className="hub-recent-clock" />
                    <span>{timeAgo(link.createdAt)}</span>
                    <button
                      className="hub-icon-btn hub-icon-btn--sm"
                      title="Copy link"
                      onClick={() => handleCopy(buildRealUrl(link.code), link.code)}
                    >
                      {copiedCode === link.code ? '✓' : <IconCopy className="hub-icon-btn-svg" />}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ── FEATURES ── */}
        <div className="hub-features-row">
          <div className="hub-feature-card">
            <div className="hub-feature-icon-wrap">
              <IconBolt className="hub-feature-icon" />
            </div>
            <h4 className="hub-feature-title">Lightning Fast</h4>
            <p className="hub-feature-desc">Generate short links and QR codes in milliseconds with our optimized infrastructure</p>
          </div>
          <div className="hub-feature-card">
            <div className="hub-feature-icon-wrap">
              <IconPalette className="hub-feature-icon" />
            </div>
            <h4 className="hub-feature-title">Customizable QR</h4>
            <p className="hub-feature-desc">Choose colors and sizes to match your brand identity perfectly</p>
          </div>
          <div className="hub-feature-card">
            <div className="hub-feature-icon-wrap">
              <IconGlobe className="hub-feature-icon" />
            </div>
            <h4 className="hub-feature-title">Universal Access</h4>
            <p className="hub-feature-desc">Share your links anywhere - social media, emails, or physical materials</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Hub;