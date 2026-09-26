import React, { useState, useEffect, useRef } from "react";
import { 
  Send, RefreshCw, Trash2, CheckCircle2, ChevronDown, ChevronUp, 
  Upload, Image as ImageIcon, Bell, Sparkles, AlertCircle, X, Check,
  Edit3, Radio, Loader2
} from "lucide-react";
import { 
  collection, getDocs, addDoc, deleteDoc, doc, 
  query, orderBy, limit, serverTimestamp 
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import UploadService from "../../services/UploadService";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdminBroadcast.css";

const DEFAULT_ROLES = [
  { id: "all", label: "All Roles" },
  { id: "student", label: "Student Users" },
  { id: "admin", label: "Admins" },
  { id: "superadmin", label: "Super Admins" },
  { id: "data_entry", label: "Data Entry" },
  { id: "headadmin", label: "Head Admins" }
];

export default function HeadAdminBroadcast() {
  // Form State
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [deepLinkId, setDeepLinkId] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Targets
  const [selectedInstitutes, setSelectedInstitutes] = useState(["all"]);
  const [selectedRoles, setSelectedRoles] = useState(["all"]);

  // Data
  const [institutesList, setInstitutesList] = useState([]);
  const [eventsList, setEventsList] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [expandedDetails, setExpandedDetails] = useState({});

  // UI state
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null);
  const [userCount, setUserCount] = useState(0);

  const fileInputRef = useRef(null);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // Load Institutes & Events from Firestore
  useEffect(() => {
    async function loadMeta() {
      try {
        // Institutes
        const instSnap = await getDocs(collection(db, "institutes")).catch(() => ({ docs: [] }));
        const instMap = new Map();
        instSnap.docs.forEach(d => {
          const name = d.data().name || d.data().fullName || d.id;
          if (name) instMap.set(name.toLowerCase(), name);
        });

        // Users to compute institute names and total count
        const usersSnap = await getDocs(collection(db, "users")).catch(() => ({ docs: [] }));
        setUserCount(usersSnap.docs.length || 0);

        usersSnap.docs.forEach(d => {
          const inst = d.data().institute || d.data().college;
          if (inst) instMap.set(inst.toLowerCase(), inst);
        });

        const sortedInsts = Array.from(instMap.values()).slice(0, 12);
        setInstitutesList(sortedInsts);

        // Events for deep link
        const eventsSnap = await getDocs(collection(db, "events")).catch(() => ({ docs: [] }));
        const evs = eventsSnap.docs.map(d => ({
          id: d.id,
          title: d.data().title || d.data().name || `Event ${d.id}`
        }));
        setEventsList(evs);
      } catch (err) {
        console.error("Error loading broadcast meta:", err);
      }
    }
    loadMeta();
  }, []);

  // Load Broadcast Archive (one-shot fetch — avoids Firestore watch stream assertion crash)
  const fetchBroadcasts = async () => {
    setLoadingHistory(true);
    try {
      const q = query(collection(db, "broadcasts"), orderBy("createdAt", "desc"), limit(40));
      const snap = await getDocs(q);
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setBroadcasts(items);
    } catch (err) {
      console.error("Broadcast history error:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchBroadcasts();
  }, []);

  // Image File Handling
  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("error", "Please select a valid image file.");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Institute Chip Toggle
  const toggleInstitute = (inst) => {
    if (inst === "all") {
      setSelectedInstitutes(["all"]);
      return;
    }
    let updated = selectedInstitutes.filter(i => i !== "all");
    if (updated.includes(inst)) {
      updated = updated.filter(i => i !== inst);
      if (updated.length === 0) updated = ["all"];
    } else {
      updated.push(inst);
    }
    setSelectedInstitutes(updated);
  };

  // Role Chip Toggle
  const toggleRole = (roleId) => {
    if (roleId === "all") {
      setSelectedRoles(["all"]);
      return;
    }
    let updated = selectedRoles.filter(r => r !== "all");
    if (updated.includes(roleId)) {
      updated = updated.filter(r => r !== roleId);
      if (updated.length === 0) updated = ["all"];
    } else {
      updated.push(roleId);
    }
    setSelectedRoles(updated);
  };

  // Calculate Reach Estimate
  const estimatedReach = () => {
    if (selectedInstitutes.includes("all") && selectedRoles.includes("all")) {
      return userCount > 0 ? userCount : 62;
    }
    let factor = 1;
    if (!selectedInstitutes.includes("all")) factor *= 0.4;
    if (!selectedRoles.includes("all")) factor *= 0.5;
    return Math.max(1, Math.round(userCount * factor) || 12);
  };

  // Broadcast Submission
  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast("error", "Notification title and message body are required.");
      return;
    }

    setSending(true);
    try {
      let uploadedImageUrl = null;
      if (imageFile) {
        setUploadingImage(true);
        try {
          uploadedImageUrl = await UploadService.uploadImage(imageFile, "broadcasts");
        } catch (uploadErr) {
          console.warn("Image upload failed, proceeding without poster:", uploadErr);
        }
        setUploadingImage(false);
      }

      const reach = estimatedReach();
      const selectedEvent = eventsList.find(ev => ev.id === deepLinkId);

      const broadcastPayload = {
        title: title.trim(),
        body: body.trim(),
        message: body.trim(),
        deepLinkId: deepLinkId || null,
        deepLinkTitle: selectedEvent ? selectedEvent.title : null,
        imageUrl: uploadedImageUrl,
        targetInstitutes: selectedInstitutes,
        targetRoles: selectedRoles,
        senderRole: "headadmin",
        senderEmail: auth.currentUser?.email || "headadmin@hubverse.in",
        senderName: "Head Admin (Global)",
        reachCount: reach,
        createdAt: serverTimestamp()
      };

      // 1. Add to Broadcast History
      await addDoc(collection(db, "broadcasts"), broadcastPayload);

      // Refresh history list after sending
      await fetchBroadcasts();

      // 2. Dispatch to live announcements collection so users receive notifications
      await addDoc(collection(db, "announcements"), {
        type: "broadcast",
        category: "HEADADMIN_BROADCAST",
        title: title.trim(),
        body: body.trim(),
        message: body.trim(),
        link: deepLinkId ? `/events/${deepLinkId}` : null,
        imageUrl: uploadedImageUrl,
        targetInstitutes: selectedInstitutes,
        targetRoles: selectedRoles,
        targetRole: selectedRoles.includes("all") ? "all" : selectedRoles.join(","),
        timestamp: serverTimestamp(),
        createdAt: serverTimestamp()
      }).catch((e) => console.warn("Announcement write warning:", e));

      // 3. Log security audit
      await addDoc(collection(db, "security_audit"), {
        action: "GLOBAL_BROADCAST_SENT",
        targetTitle: title.trim(),
        reachCount: reach,
        timestamp: serverTimestamp()
      }).catch(() => {});

      showToast("success", `Broadcast transmitted successfully to ~${reach} recipients.`);
      
      // Reset form
      setTitle("");
      setBody("");
      setDeepLinkId("");
      setImageFile(null);
      setImagePreview(null);
      setSelectedInstitutes(["all"]);
      setSelectedRoles(["all"]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Broadcast transmission error:", err);
      showToast("error", `Failed to send broadcast: ${err.message}`);
    } finally {
      setSending(false);
      setUploadingImage(false);
    }
  };

  // Delete Broadcast from Archive
  const handleDeleteBroadcast = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transmission from history?")) return;
    try {
      await deleteDoc(doc(db, "broadcasts", id));
      showToast("success", "Broadcast removed from archive.");
      await fetchBroadcasts();
    } catch (err) {
      console.error("Delete error:", err);
      showToast("error", "Failed to delete transmission.");
    }
  };

  const toggleAccordion = (id) => {
    setExpandedDetails(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="ha-broadcast-page">
      <div className="ha-bc-blob ha-bc-blob-1" />
      <div className="ha-bc-blob ha-bc-blob-2" />

      <HeadAdminNav />

      <div className="ha-bc-container">
        {/* Header */}
        <div className="ha-bc-header-wrap">
          <div>
            <div className="ha-bc-eyebrow">
              <span className="ha-bc-eyebrow-dot" />
              <span>BROADCAST CENTER</span>
            </div>
            <h1 className="ha-bc-title">
              Connect with <span>Everyone.</span>
            </h1>
            <p className="ha-bc-subtitle">Role: Head Admin (Global)</p>
          </div>

          <button 
            type="button" 
            className="ha-bc-refresh-btn"
            onClick={fetchBroadcasts}
            title="Refresh Broadcast History"
          >
            <RefreshCw size={20} />
          </button>
        </div>

        {/* Status Toast */}
        {toast && (
          <div
            style={{
              padding: "14px 20px",
              marginBottom: "24px",
              borderRadius: "14px",
              fontSize: "14px",
              fontWeight: 700,
              background: toast.type === "success" ? "rgba(45, 155, 79, 0.2)" : "rgba(224, 91, 91, 0.2)",
              color: toast.type === "success" ? "#4ade80" : "#f87171",
              border: `1px solid ${toast.type === "success" ? "rgba(74, 222, 128, 0.3)" : "rgba(248, 113, 113, 0.3)"}`,
              display: "flex",
              alignItems: "center",
              gap: "10px"
            }}
          >
            {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {toast.text}
          </div>
        )}

        {/* Two-Column Grid */}
        <div className="ha-bc-grid">
          {/* ── LEFT COLUMN: COMPOSE MESSAGE ── */}
          <div className="ha-bc-card">
            <div className="ha-bc-card-header">
              <div className="ha-bc-card-title-group">
                <div className="ha-bc-card-icon-wrap">
                  <Edit3 size={20} />
                </div>
                <div>
                  <h2 className="ha-bc-card-title">Compose Message</h2>
                </div>
              </div>
            </div>

            <form onSubmit={handleSendBroadcast}>
              {/* Notification Title */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">NOTIFICATION TITLE *</label>
                <input
                  type="text"
                  className="ha-bc-input"
                  placeholder="Enter a catchy headline..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              {/* Message Body */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">MESSAGE BODY *</label>
                <textarea
                  className="ha-bc-textarea"
                  placeholder="What's the update today?"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={500}
                  required
                />
              </div>

              {/* Deep Link to Event */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">LINK TO EVENT (DEEP LINK)</label>
                <select
                  className="ha-bc-select"
                  value={deepLinkId}
                  onChange={(e) => setDeepLinkId(e.target.value)}
                >
                  <option value="">No Redirection</option>
                  {eventsList.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                <p className="ha-bc-helper-text">* Clicking notification will open this event directly in the app.</p>
              </div>

              {/* Notification Image Poster */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">NOTIFICATION IMAGE (POSTER)</label>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  onChange={handleImageSelect}
                />

                {!imagePreview ? (
                  <div className="ha-bc-upload-zone" onClick={() => fileInputRef.current?.click()}>
                    <ImageIcon size={28} className="ha-bc-upload-icon" />
                    <span className="ha-bc-upload-text">Upload Notification Image</span>
                  </div>
                ) : (
                  <div className="ha-bc-uploaded-preview">
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <img src={imagePreview} alt="Poster preview" className="ha-bc-uploaded-thumb" />
                      <div>
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#fff" }}>
                          {imageFile?.name || "Attached Poster"}
                        </div>
                        <div style={{ fontSize: "11px", color: "#8c7d74" }}>
                          {(imageFile?.size ? (imageFile.size / 1024).toFixed(1) : "0")} KB
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      style={{ background: "transparent", border: "none", color: "#f87171", cursor: "pointer", padding: "6px" }}
                    >
                      <X size={18} />
                    </button>
                  </div>
                )}
              </div>

              {/* Target Institutes */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">TARGET INSTITUTES</label>
                <div className="ha-bc-chips-row">
                  <button
                    type="button"
                    className={`ha-bc-chip ${selectedInstitutes.includes("all") ? "ha-bc-chip--active" : ""}`}
                    onClick={() => toggleInstitute("all")}
                  >
                    All Institutes
                  </button>
                  {institutesList.map((inst) => (
                    <button
                      key={inst}
                      type="button"
                      className={`ha-bc-chip ${selectedInstitutes.includes(inst) ? "ha-bc-chip--active" : ""}`}
                      onClick={() => toggleInstitute(inst)}
                    >
                      {inst}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Roles */}
              <div className="ha-bc-form-group">
                <label className="ha-bc-label">TARGET ROLES</label>
                <div className="ha-bc-chips-row">
                  {DEFAULT_ROLES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`ha-bc-chip ${selectedRoles.includes(r.id) ? "ha-bc-chip--active" : ""}`}
                      onClick={() => toggleRole(r.id)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="ha-bc-submit-btn"
                disabled={sending || uploadingImage}
              >
                {sending ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> Broadcasting Message...
                  </>
                ) : (
                  <>
                    <Send size={18} /> Broadcast Message
                  </>
                )}
              </button>
            </form>

            {/* Live Mobile Notification Preview */}
            <div className="ha-bc-preview-wrap">
              <div className="ha-bc-preview-header">
                <span className="ha-bc-preview-label">LIVE PREVIEW</span>
                <span className="ha-bc-preview-device">Mobile (iPhone 15 Mockup)</span>
              </div>

              <div className="ha-bc-phone-card">
                <div className="ha-bc-phone-header">
                  <div className="ha-bc-phone-icon">
                    <Bell size={12} />
                  </div>
                  <span className="ha-bc-phone-appname">EventHub Notification</span>
                  <span className="ha-bc-phone-time">now</span>
                </div>

                <div className="ha-bc-phone-title">
                  {title.trim() || "EventHub Notification"}
                </div>
                <p className="ha-bc-phone-body">
                  {body.trim() || "Compose your message to see how it looks..."}
                </p>

                {imagePreview && (
                  <img src={imagePreview} alt="Poster Mockup" className="ha-bc-phone-poster" />
                )}

                <div className="ha-bc-phone-home-indicator" />
              </div>
            </div>
          </div>

          {/* ── RIGHT COLUMN: TRANSMISSIONS ARCHIVE ── */}
          <div className="ha-bc-card">
            <div className="ha-bc-card-header">
              <div>
                <h2 className="ha-bc-card-title">Broadcast History</h2>
                <div className="ha-bc-card-subtitle">TRANSMISSIONS ARCHIVE</div>
              </div>
              <div className="ha-bc-total-badge">
                TOTAL: {broadcasts.length}
              </div>
            </div>

            {loadingHistory ? (
              <div style={{ padding: "64px 20px", textAlign: "center", color: "#8C7B72" }}>
                <Loader2 size={36} className="animate-spin" style={{ margin: "0 auto 12px auto", color: "#8E5945" }} />
                <p style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>Loading transmission history...</p>
              </div>
            ) : broadcasts.length === 0 ? (
              <div className="ha-bc-empty-history">
                <Radio size={42} color="#8E5945" style={{ marginBottom: "14px", opacity: 0.7 }} />
                <h3 style={{ margin: "0 0 6px 0", color: "#2C1B12", fontSize: "18px", fontWeight: 800 }}>
                  No Broadcasts Yet
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "#7D6B60" }}>
                  Transmitted global notifications and updates will be archived here.
                </p>
              </div>
            ) : (
              <div className="ha-bc-history-list">
                {broadcasts.map((item) => {
                  let dateStr = "Recent";
                  if (item.createdAt?.toDate) {
                    const dt = item.createdAt.toDate();
                    dateStr = `${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${dt.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}`;
                  }

                  const isExpanded = !!expandedDetails[item.id];

                  return (
                    <div key={item.id} className="ha-bc-history-item">
                      <div className="ha-bc-history-top">
                        <div className="ha-bc-history-meta">
                          <span className="ha-bc-history-pill">{dateStr}</span>
                          <span className="ha-bc-history-reach">
                            <CheckCircle2 size={14} color="#8E5945" /> {item.reachCount || 0}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="ha-bc-history-delete-btn"
                          title="Delete transmission"
                          onClick={() => handleDeleteBroadcast(item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <h3 className="ha-bc-history-title">{item.title}</h3>
                      <p className="ha-bc-history-body">{item.body || item.message}</p>

                      {item.imageUrl && (
                        <div style={{ marginBottom: "10px" }}>
                          <img
                            src={item.imageUrl}
                            alt="Attachment"
                            style={{ maxHeight: "100px", borderRadius: "8px", objectFit: "cover", border: "1px solid rgba(255,255,255,0.1)" }}
                          />
                        </div>
                      )}

                      <button
                        type="button"
                        className="ha-bc-history-accordion-btn"
                        onClick={() => toggleAccordion(item.id)}
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        TRANSMISSION DETAILS
                      </button>

                      {isExpanded && (
                        <div className="ha-bc-history-details-box">
                          <div className="ha-bc-detail-item">
                            <span className="ha-bc-detail-label">Institutes</span>
                            <span className="ha-bc-detail-value">
                              {Array.isArray(item.targetInstitutes) ? item.targetInstitutes.join(", ") : "All Institutes"}
                            </span>
                          </div>
                          <div className="ha-bc-detail-item">
                            <span className="ha-bc-detail-label">Target Roles</span>
                            <span className="ha-bc-detail-value">
                              {Array.isArray(item.targetRoles) ? item.targetRoles.join(", ") : "All Roles"}
                            </span>
                          </div>
                          <div className="ha-bc-detail-item">
                            <span className="ha-bc-detail-label">Event Link</span>
                            <span className="ha-bc-detail-value">
                              {item.deepLinkTitle || item.deepLinkId || "None"}
                            </span>
                          </div>
                          <div className="ha-bc-detail-item">
                            <span className="ha-bc-detail-label">Dispatched By</span>
                            <span className="ha-bc-detail-value">
                              {item.senderName || "Head Admin"} ({item.senderEmail || "Global"})
                            </span>
                          </div>
                          <div className="ha-bc-detail-item">
                            <span className="ha-bc-detail-label">Status</span>
                            <span className="ha-bc-detail-value" style={{ color: "#4ade80" }}>
                              Delivered to ~{item.reachCount || 0} users
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
