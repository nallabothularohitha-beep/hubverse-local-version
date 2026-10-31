import { useState, useEffect } from "react";
import "./ProfileSidebarCards.css";
import DataCipher from "../../utils/DataCipher";

/* ── Crisp inline SVG icons — pixel-perfect on every platform ── */
const Icons = {
  id: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2"/>
      <circle cx="8" cy="12" r="2"/>
      <path d="M14 10h4M14 14h4"/>
    </svg>
  ),
  university: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
      <path d="M6 12v5c3.33 2 8.67 2 12 0v-5"/>
    </svg>
  ),
  branch: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
    </svg>
  ),
  year: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <path d="M16 2v4M8 2v4M3 10h18"/>
    </svg>
  ),
  location: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s-8-7.3-8-12a8 8 0 1 1 16 0c0 4.7-8 12-8 12z"/>
      <circle cx="12" cy="9" r="2.5"/>
    </svg>
  ),
  website: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  ),
  whatsapp: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#25D366" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-14h.9a8.38 8.38 0 0 1 7.6 10.2Z"/>
      <path d="M11.8 15.3c-1.4 0-2.6-1.1-2.6-2.6 0-1.4 1.2-2.6 2.6-2.6s2.6 1.1 2.6 2.6c0 1.4-1.2 2.6-2.6 2.6Z"/>
    </svg>
  ),
  linkedin: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
      <rect x="2" y="9" width="4" height="12"/>
      <circle cx="4" cy="4" r="2"/>
    </svg>
  ),
  github: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>
    </svg>
  ),
  shield: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#69381d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  ),
};

const ProfileAboutCard = ({ userData, onUpdate }) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [form, setForm]       = useState({});
  const [localData, setLocalData] = useState(userData || {});
  const role = (localData?.role || '').toLowerCase();
  const isAdmin = ['admin', 'superadmin', 'headadmin', 'master', 'host'].includes(role);
  const isStudent = !role || role === 'student' || role === 'user';

  // 🛡️ AUTO-HEALING DECRYPTION: Instantly unlock scrambled data if parent fails
  useEffect(() => {
    const healData = async () => {
      if (!userData) return;
      const healed = { ...userData };
      const fieldsToHeal = ['bio', 'university', 'branch', 'year', 'location', 'phone', 'roll_no'];
      
      let changed = false;
      for (const field of fieldsToHeal) {
        if (userData[field] && typeof userData[field] === 'string' && userData[field].startsWith('v2:')) {
          const unlocked = await DataCipher.decrypt(userData[field]);
          if (unlocked !== userData[field]) {
            healed[field] = unlocked;
            changed = true;
          }
        }
      }
      if (changed) setLocalData(healed);
      else setLocalData(userData);
    };
    healData();
  }, [userData]);

  const handleEdit = () => {
    setForm({
      name:       localData?.name       || "",
      bio:        localData?.bio        || "",
      location:   localData?.location   || "",
      university: localData?.university || "",
      branch:     localData?.branch     || "",
      year:       localData?.year       || "",
      website:    localData?.website    || "",
      roll_no:    localData?.roll_no    || "",
      phone:      localData?.phone      || "",
      linkedin:   localData?.linkedin   || "",
      github:     localData?.github     || "",
    });
    setEditing(true);
  };

  const handleCancel = () => setEditing(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!onUpdate) { setEditing(false); return; }
    try {
      setSaving(true);
      await onUpdate(form);
      setEditing(false);
    } catch (err) {
      console.error("Save failed:", err);
      alert("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  /* ── Edit mode ── */
  if (editing) {
    return (
      <div className="card about-card about-card--editing">
        <div className="about-edit-header">
          <h2>Edit Profile</h2>
          <div className="about-edit-actions">
            <button
              className="edit-action-btn edit-action-btn--cancel"
              onClick={handleCancel}
              disabled={saving}
              type="button"
            >
              Cancel
            </button>
            <button
              className="edit-action-btn edit-action-btn--save"
              onClick={handleSave}
              disabled={saving}
              type="button"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>

        <div className="edit-form">
          <div className="edit-field">
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Your full name"
            />
          </div>

          <div className="edit-field">
            <label>Bio</label>
            <textarea
              name="bio"
              value={form.bio}
              onChange={handleChange}
              rows={3}
              placeholder="Tell people about yourself…"
            />
          </div>

          <div className="edit-row">
            <div className="edit-field">
              <label>Location</label>
              <input type="text" name="location" value={form.location} onChange={handleChange} placeholder="City, State" />
            </div>
            <div className="edit-field">
              <label>WhatsApp Number</label>
              <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="10-digit number" />
            </div>
          </div>

          {localData?.role?.toLowerCase() !== 'industry' && !isAdmin && (
            <div className="edit-row">
              <div className="edit-field">
                <label>University / Institute</label>
                <input type="text" name="university" value={form.university} onChange={handleChange} placeholder="Your institute name" />
              </div>
              {isStudent && (
                <div className="edit-field">
                  <label>Roll No.</label>
                  <input type="text" name="roll_no" value={form.roll_no} onChange={handleChange} placeholder="e.g. 22CSE001" />
                </div>
              )}
            </div>
          )}

          {isStudent && (
            <div className="edit-row">
              <div className="edit-field">
                <label>Branch</label>
                <input type="text" name="branch" value={form.branch} onChange={handleChange} placeholder="e.g. CSE" />
              </div>
              <div className="edit-field">
                <label>Year</label>
                <select name="year" value={form.year} onChange={handleChange} className="edit-select">
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                  <option value="Passed Out / Graduated">Passed Out / Graduated</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          )}

          <div className="edit-row">
            <div className="edit-field">
              <label>LinkedIn URL</label>
              <input type="text" name="linkedin" value={form.linkedin} onChange={handleChange} placeholder="linkedin.com/in/username" />
            </div>
            <div className="edit-field">
              <label>GitHub URL</label>
              <input type="text" name="github" value={form.github} onChange={handleChange} placeholder="github.com/username" />
            </div>
          </div>
          
          <div className="edit-field">
            <label>Website</label>
            <input type="text" name="website" value={form.website} onChange={handleChange} placeholder="yoursite.dev" />
          </div>
        </div>
      </div>
    );
  }

  /* ── View mode ── */
  return (
    <div className="card about-card">
      <div className="about-card-header">
        <h2>About</h2>
        <button
          className="about-edit-pencil"
          onClick={handleEdit}
          aria-label="Edit about section"
          title="Edit profile"
          type="button"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
      </div>

      <div className="about-card-content">
        <p className="about-bio">{localData?.bio || "No bio added yet."}</p>

        {isAdmin ? (
          <>
            <div className="about-info-row">
              <span className="about-info-icon">{Icons.shield}</span>
              <span style={{ fontWeight: 600, color: "var(--brand-primary, #69381d)" }}>
                {localData.role === 'superadmin' ? 'Super Administrator' : localData.role === 'headadmin' ? 'Head Administrator' : 'Campus Administrator'}
              </span>
            </div>
            <div className="about-info-row">
              <span className="about-info-icon">{Icons.university}</span>
              <span>{localData.university || localData.college || "Host Institute"}</span>
            </div>
          </>
        ) : (
          <>
            {localData?.role?.toLowerCase() !== 'industry' && (
              <div className="about-info-row">
                <span className="about-info-icon">{Icons.university}</span>
                <span>{localData.university || "N/A"}</span>
              </div>
            )}

            {isStudent && (
              <>
                <div className="about-info-row">
                  <span className="about-info-icon">{Icons.branch}</span>
                  <span>{localData.branch || "Branch TBD"}</span>
                </div>

                <div className="about-info-row">
                  <span className="about-info-icon">{Icons.year}</span>
                  <span>{localData.year || "Year TBD"}</span>
                </div>
              </>
            )}
          </>
        )}

        <div className="about-info-row">
          <span className="about-info-icon">{Icons.whatsapp}</span>
          <span className="phone-text">{localData.phone || "No WhatsApp linked"}</span>
        </div>

        <div className="about-info-row">
          <span className="about-info-icon">{Icons.location}</span>
          <span>{localData.location || "Location TBD"}</span>
        </div>

        {localData.linkedin && (
          <div className="about-info-row">
            <span className="about-info-icon">{Icons.linkedin}</span>
            <a href={localData.linkedin.startsWith('http') ? localData.linkedin : `https://${localData.linkedin}`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
              {localData.linkedin.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          </div>
        )}

        {localData.github && (
          <div className="about-info-row">
            <span className="about-info-icon">{Icons.github}</span>
            <a href={localData.github.startsWith('http') ? localData.github : `https://${localData.github}`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
              {localData.github.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          </div>
        )}

        {localData?.stats?.length > 0 && (
          <div className="stats-horizontal">
            {localData.stats.map((stat, index) => (
              <div key={index} className="stat">
                <span className="stat-value">{stat.value}</span>
                <span className="stat-label">{stat.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileAboutCard;
