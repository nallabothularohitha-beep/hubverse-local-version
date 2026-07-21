import React from 'react';
import './ProfileSidebarCards.css';

const ProfileSecurityCard = ({ userData, onAddAltEmail }) => {
  return (
    <div className="card security-card">
      <div className="card-header">
        <h2>Contact Security</h2>
        <div className="security-icon-shield">🛡️</div>
      </div>

      <div className="security-content">
        <div className="security-item">
          <label>Primary Email (Google)</label>
          <div className="security-value">
            {userData.email}
            <span className="verified-badge">✔ Verified</span>
          </div>
        </div>

        <div className="security-divider"></div>

        <div className="security-item">
          <label>Alternative Email (Backup)</label>
          {userData.alt_email ? (
            <div className="security-value">
              {userData.alt_email}
              {userData.alt_email_verified ? (
                <span className="verified-badge">✔ Verified</span>
              ) : (
                <span className="pending-badge">⚠️ Pending</span>
              )}
            </div>
          ) : (
            <div className="security-empty">
              <p>No backup email added.</p>
              <button 
                className="add-security-btn"
                onClick={onAddAltEmail}
              >
                + Add Backup Email
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileSecurityCard;
