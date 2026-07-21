import React from 'react';
import connectIcon from '../../assets/connenct_network.svg';
import messageIcon from '../../assets/meesage_network.svg';

const SpeakerCard = ({ user, style, onConnect, connectionStatus }) => {
  const renderConnectButton = () => {
    switch (connectionStatus) {
      case 'connected':
        return (
          <button className="btn-connect-premium connected" title="Connected" disabled>
            <span className="check-icon-premium">✓</span>
          </button>
        );
      case 'pending':
        return (
          <button className="btn-connect-premium pending" title="Pending" disabled>
            <div className="pulse-dot-premium"></div>
          </button>
        );
      case 'incoming':
        return (
          <button className="btn-connect-premium respond" title="Respond" onClick={onConnect}>
            <span className="respond-icon">⚓</span>
          </button>
        );
      default:
        return (
          <button className="btn-connect-premium" title="Connect" onClick={onConnect}>
            <img src={connectIcon} alt="" width="20" height="20" />
          </button>
        );
    }
  };

  return (
    <div 
      className="network-user-card speaker-card premium-card" 
      style={{
        ...style,
        backgroundImage: `
          linear-gradient(180deg, rgba(0, 0, 0, 0) 40%, rgba(39, 23, 13, 0.95) 90%),
          linear-gradient(180deg, rgba(108, 54, 0, 0.1) 0%, rgba(0, 0, 0, 0) 50%),
          url(${user.avatar})
        `,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      <div className="speaker-badge">FEATURED SPEAKER</div>
      <div className="card-overlay-content">
        <div className="speaker-info-primary">
          <h3 className="user-name">{user.name}</h3>
          <p className="user-role">{user.role}</p>
        </div>

        <div className="speaker-details-secondary">
          <div className="skills-container">
            {(user.skills || []).slice(0, 2).map((skill, index) => (
              <span key={index} className="skill-pill-premium">{skill}</span>
            ))}
          </div>
          
          <div className="card-actions-premium">
            {renderConnectButton()}
            <button className="btn-message-premium" title="Message">
              <img src={messageIcon} alt="" width="20" height="20" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SpeakerCard;

