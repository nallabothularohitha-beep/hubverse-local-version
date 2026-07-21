import React from 'react';
import { motion } from "framer-motion";

const RequestCard = ({ user, onAccept, onIgnore, isOutgoing, index = 0 }) => {

  return (
    <motion.div
      className={`request-card-modern ${isOutgoing ? 'outgoing-card' : 'incoming-card'}`}
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 80, scale: 0.95 }}
      transition={{ duration: 0.42, ease: "easeOut", delay: index * 0.06 }}
      layout
    >
      <div className="req-left">
        <div className="req-avatar-wrap">
          <img
            src={user.avatar || user.picture}
            className="avatar-sm"
            onError={e => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
          <div className="avatar-sm avatar-fallback" style={{ display: 'none' }}>
            {(user.name || 'U').charAt(0).toUpperCase()}
          </div>
        </div>
        <div className="req-info">
          <div className="req-name">{user.name}</div>
          <div className="req-meta">
            <span className="req-role-tag">{user.role || 'Member'}</span>
            {user.branch && <span className="req-branch">· {user.branch}</span>}
          </div>
        </div>
      </div>

      {!isOutgoing ? (
        <div className="req-actions">
          <button className="accept" onClick={() => onAccept(user.id)}>
            ✓ Accept
          </button>
          <button className="ignore" onClick={() => onIgnore(user.id)}>
            Ignore
          </button>
        </div>
      ) : (
        <div className="status-pill">
          <span className="status-dot"></span>
          Pending
        </div>
      )}
    </motion.div>
  );
};

export default RequestCard;