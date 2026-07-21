import React from 'react';
import connectIcon from '../../assets/connenct_network.svg';
import messageIcon from '../../assets/meesage_network.svg';

const OtherMemberCard = ({ user, style, onConnect, connectionStatus }) => {
  const renderConnectButton = () => {
    switch (connectionStatus) {
      case 'connected':
        return (
          <button className="btn-connect connected" disabled>
            <span className="check-icon">✓</span>
            Connected
          </button>
        );
      case 'pending':
        return (
          <button className="btn-connect pending" disabled>
            <div className="pulse-dot"></div>
            Pending
          </button>
        );
      case 'incoming':
        return (
          <button className="btn-connect respond" onClick={onConnect}>
            Respond
          </button>
        );
      default:
        return (
          <button className="btn-connect" onClick={onConnect}>
            <img src={connectIcon} alt="Connect" width="18" height="18" />
            Connect
          </button>
        );
    }
  };

  return (
    <div className="network-user-card other-member-card" style={style}>
      <div className="card-top-header"></div>
      <div className="card-content">
        <div className="avatar-wrapper">
          <img src={user.avatar} alt={user.name} className="user-avatar" />
        </div>
        <h3 className="user-name">{user.name}</h3>
        <div className="role-badge-container">
           <span className={`role-badge role-${user.role?.toLowerCase()}`}>{user.role}</span>
        </div>
        
        <div className="skills-container">
          {(user.skills || []).slice(0, 3).map((skill, index) => (
            <span key={index} className="skill-pill">{skill}</span>
          ))}
        </div>
        <div className="card-actions">
          {renderConnectButton()}
          <button className="btn-message">
            <img src={messageIcon} alt="Message" width="18" height="18" />
            Message
          </button>
        </div>
      </div>
    </div>
  );
};

export default OtherMemberCard;
