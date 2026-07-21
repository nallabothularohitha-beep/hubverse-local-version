import React from 'react';
import './ProfileSidebarCards.css';

const ProfileDangerCard = ({ onDelete }) => {
  return (
    <div className="card danger-card">
      <div className="card-header">
        <h2>Danger Zone</h2>
        <div className="danger-icon">⚠️</div>
      </div>
      <div className="danger-content">
        <p>Permanently delete your account and all associated data. This action is irreversible.</p>
        <button 
          className="delete-account-btn"
          onClick={onDelete}
        >
          Delete Account
        </button>
      </div>
    </div>
  );
};

export default ProfileDangerCard;
