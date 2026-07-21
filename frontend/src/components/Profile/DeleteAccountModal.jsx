import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './AltEmailModal.css'; // Reuse modal styles

const DeleteAccountModal = ({ isOpen, onClose, onConfirm }) => {
  const [typedConfirm, setTypedConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="alt-email-modal-overlay">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="alt-email-modal"
        style={{ borderTop: '8px solid #dc2626' }}
      >
        <div className="modal-header">
          <div className="modal-icon">🗑️</div>
          <h2 style={{ color: '#991b1b' }}>Delete Account?</h2>
          <p>This will permanently erase your profile, connections, and event registrations. <strong>This cannot be undone.</strong></p>
        </div>

        <div className="modal-body">
          <div className="input-group">
            <label>Type "DELETE" to confirm</label>
            <input 
              type="text" 
              placeholder="DELETE"
              value={typedConfirm}
              onChange={(e) => setTypedConfirm(e.target.value)}
              style={{ borderColor: typedConfirm === 'DELETE' ? '#dc2626' : '#eee' }}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button className="cancel-btn" onClick={onClose}>Keep Account</button>
          <button 
            className="submit-btn" 
            style={{ background: '#dc2626' }}
            onClick={async () => {
              setLoading(true);
              await onConfirm();
              setLoading(false);
            }}
            disabled={typedConfirm !== 'DELETE' || loading}
          >
            {loading ? <span className="spinner"></span> : "Delete Permanently"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default DeleteAccountModal;
