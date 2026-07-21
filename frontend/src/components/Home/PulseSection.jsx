import React from 'react';
import './PulseSection.css';

export default function PulseSection() {
  return (
    <div className="pulse-section">
      <div className="pulse-content">
        <h2 className="pulse-title">The Pulse of Campus Celebrations</h2>
        <p className="pulse-subtitle">Discover and manage Campus Fests</p>
        
        {/* Placeholder for the inner content of the pulse section */}
        <div className="pulse-placeholder">
          <div className="pulse-card"></div>
          <div className="pulse-card"></div>
          <div className="pulse-card"></div>
        </div>
      </div>
    </div>
  );
}
