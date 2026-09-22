import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getRoleEventsRoute, getRoleEventSubRoute } from "../../utils/navigation";
import "./ProfileAdminSections.css";

/* ── Crisp icons ── */
const AdminIcons = {
  console: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
      <line x1="8" y1="21" x2="16" y2="21"/>
      <line x1="12" y1="17" x2="12" y2="21"/>
    </svg>
  ),
  create: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="16"/>
      <line x1="8" y1="12" x2="16" y2="12"/>
    </svg>
  ),
  manage: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  ),
  shield: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  ),
  calendar: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  users: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
};

export const AdminQuickActions = () => {
  const navigate = useNavigate();
  const { userData } = useAuth();
  const role = (userData?.role || "").toLowerCase();
  const consoleRoute = (role === "headadmin" || role === "master") ? "/headadmin" : role === "superadmin" ? "/superadmin" : "/admin";
  const consoleLabel = (role === "headadmin" || role === "master") ? "Head Admin Console" : role === "superadmin" ? "Super Admin Console" : "Admin Console";

  return (
    <div className="admin-quick-actions">
      <div className="admin-action-card" onClick={() => navigate(consoleRoute)}>
        <div className="admin-action-icon">{AdminIcons.console}</div>
        <div className="admin-action-body">
          <h3>{consoleLabel}</h3>
          <p>Full institutional governance, user registry, and live metrics.</p>
        </div>
        <span className="admin-action-arrow">→</span>
      </div>

      <div className="admin-action-card" onClick={() => navigate(getRoleEventSubRoute(role, "create"))}>
        <div className="admin-action-icon">{AdminIcons.create}</div>
        <div className="admin-action-body">
          <h3>Create Event</h3>
          <p>Publish a new campus competition, hackathon, or cultural fest.</p>
        </div>
        <span className="admin-action-arrow">→</span>
      </div>

      <div className="admin-action-card" onClick={() => navigate(getRoleEventsRoute(role))}>
        <div className="admin-action-icon">{AdminIcons.manage}</div>
        <div className="admin-action-body">
          <h3>Event Hub</h3>
          <p>Monitor participant entries, tickets, and check-in verifications.</p>
        </div>
        <span className="admin-action-arrow">→</span>
      </div>
    </div>
  );
};

export const AdminManagedEventsSection = ({ events = [] }) => {
  const navigate = useNavigate();
  const { userData } = useAuth();
  const role = (userData?.role || "").toLowerCase();
  const consoleRoute = (role === "headadmin" || role === "master") ? "/headadmin" : role === "superadmin" ? "/superadmin" : "/admin";
  const consoleLabel = (role === "headadmin" || role === "master") ? "Open Head Admin Console" : role === "superadmin" ? "Open Super Admin Console" : "Open Admin Console";

  return (
    <section className="admin-events-section">
      <div className="admin-section-header">
        <div>
          <h2>Managed Events & Fests</h2>
          <p className="admin-section-subtitle">
            Events and fests registered under your administrative account
          </p>
        </div>
        <button
          className="admin-create-event-btn"
          onClick={() => navigate(getRoleEventSubRoute(role, "create"))}
          type="button"
        >
          + Create Event
        </button>
      </div>

      {events.length === 0 ? (
        <div className="admin-empty-card">
          <div className="admin-empty-icon">{AdminIcons.calendar}</div>
          <h3>No Managed Events Yet</h3>
          <p>
            You haven't created any events or fests under this administrator profile yet.
            Launch your first event to start accepting campus registrations.
          </p>
          <div className="admin-empty-actions">
            <button
              className="admin-primary-btn"
              onClick={() => navigate(getRoleEventSubRoute(role, "create"))}
              type="button"
            >
              Create Campus Event
            </button>
            <button
              className="admin-secondary-btn"
              onClick={() => navigate(consoleRoute)}
              type="button"
            >
              {consoleLabel}
            </button>
          </div>
        </div>
      ) : (
        <div className="admin-events-grid">
          {events.map((ev) => {
            let dateStr = "Upcoming";
            if (ev.date) {
              const d = ev.date.toDate ? ev.date.toDate() : new Date(ev.date);
              if (!isNaN(d.getTime())) {
                dateStr = d.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
              }
            }

            return (
              <div key={ev.id} className="admin-event-card">
                <div className="admin-event-banner">
                  {ev.image ? (
                    <img src={ev.image} alt={ev.title} />
                  ) : (
                    <div className="admin-event-banner-placeholder">
                      {AdminIcons.calendar}
                    </div>
                  )}
                  <span className="admin-event-badge">{ev.category || "Event"}</span>
                  <span className="admin-event-status-badge">{ev.status || "Active"}</span>
                </div>

                <div className="admin-event-content">
                  <h3 className="admin-event-title">{ev.title}</h3>
                  <div className="admin-event-meta">
                    <span className="admin-meta-item">
                      {AdminIcons.calendar}
                      {dateStr}
                    </span>
                    <span className="admin-meta-item">
                      {AdminIcons.users}
                      {ev.attendees ?? 0} Registrations
                    </span>
                  </div>

                  <div className="admin-event-actions">
                    <button
                      className="admin-event-btn primary"
                      onClick={() => navigate(getRoleEventsRoute(role))}
                      type="button"
                    >
                      Manage Registrations
                    </button>
                    <button
                      className="admin-event-btn secondary"
                      onClick={() => navigate(consoleRoute)}
                      type="button"
                    >
                      {role === "headadmin" || role === "master" ? "Head Admin" : role === "superadmin" ? "Super Admin" : "Admin Console"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export const AdminGovernanceSection = ({ userData = {} }) => {
  const navigate = useNavigate();
  const role = (userData?.role || "").toLowerCase();
  const consoleRoute = (role === "headadmin" || role === "master") ? "/headadmin" : role === "superadmin" ? "/superadmin" : "/admin";
  const consoleLabel = (role === "headadmin" || role === "master") ? "Launch Head Admin Console" : role === "superadmin" ? "Launch Super Admin Console" : "Launch Full Admin Console";
  const roleLabel =
    role === "superadmin"
      ? "Super Administrator"
      : role === "headadmin" || role === "master"
      ? "Head Administrator"
      : "Campus Administrator";

  return (
    <section className="admin-governance-section">
      <h2>Platform Governance & Authority</h2>

      <div className="admin-governance-card">
        <div className="gov-header">
          <div className="gov-icon-badge">{AdminIcons.shield}</div>
          <div>
            <h3>{roleLabel}</h3>
            <p className="gov-institution">
              {userData?.university || "Campus-Wide Administrative Governance"}
            </p>
          </div>
        </div>

        <div className="gov-grid">
          <div className="gov-field">
            <span className="gov-label">Administrative Scope</span>
            <span className="gov-value">Institutional Events, Registrations & User Audits</span>
          </div>
          <div className="gov-field">
            <span className="gov-label">Clearance Tier</span>
            <span className="gov-value">
              {role === "superadmin" || role === "headadmin" ? "Level 4 (Global Master)" : "Level 2 (Campus Administrator)"}
            </span>
          </div>
          <div className="gov-field">
            <span className="gov-label">Operating Identity</span>
            <span className="gov-value">{userData?.email || "Verified Administrative Staff"}</span>
          </div>
          <div className="gov-field">
            <span className="gov-label">System State</span>
            <span className="gov-value" style={{ color: "#2e7d32", fontWeight: 600 }}>● Active & Synchronized</span>
          </div>
        </div>

        <div className="gov-actions">
          <button
            className="admin-primary-btn"
            onClick={() => navigate(consoleRoute)}
            type="button"
          >
            {consoleLabel}
          </button>
          <button
            className="admin-secondary-btn"
            onClick={() => navigate(getRoleEventsRoute(role))}
            type="button"
          >
            Event Management Hub
          </button>
        </div>
      </div>
    </section>
  );
};
