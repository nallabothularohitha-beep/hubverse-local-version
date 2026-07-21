import React, { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import html2canvas from "html2canvas";
import "./DigitalIdentityCard.css";

const DigitalIdentityCard = ({ user, userData, onClose }) => {
  const cardRef = useRef(null);

  React.useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const handleDownload = async () => {
    if (cardRef.current) {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#371908",
        scale: 2,
      });
      const link = document.createElement("a");
      link.download = `Hubverse_Pass_${userData?.name || "User"}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  const profileUrl = `https://hubverse.in/profile/${user.uid}`;

  return (
    <motion.div 
      className="identity-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div 
        className="identity-modal-content"
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-capture-area" ref={cardRef}>
          <div className="identity-card-premium">
            {/* Header / Brand */}
            <div className="card-header">
              <div className="brand-stack">
                <span className="brand-main">HUBVERSE</span>
                <span className="brand-sub">IDENTITY PASS</span>
              </div>
              <div className="card-chip"></div>
            </div>

            {/* Main Content */}
            <div className="card-body">
              <div className="qr-section">
                <div className="qr-container-bg">
                  <QRCodeSVG 
                    value={profileUrl} 
                    size={140} 
                    level="H"
                    includeMargin={false}
                    className="qr-code-svg"
                  />
                </div>
                <p className="scan-hint">SCAN TO CONNECT</p>
              </div>

              <div className="info-section">
                <h2 className="user-full-name">{userData?.name || "Hubverse Member"}</h2>
                <div className="user-badge-row">
                  <span className="user-role-badge">{userData?.role || "STUDENT"}</span>
                  <span className="user-branch-badge">{userData?.branch || "MEMBER"}</span>
                </div>
                
                <div className="institute-box">
                  <p className="institute-name">{userData?.institute || "Hubverse Organization"}</p>
                </div>

                <div className="skills-row">
                  {(userData?.skills || ["Networking", "Innovation"]).slice(0, 3).map((skill, i) => (
                    <span key={i} className="skill-dot">{skill}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="card-footer">
              <div className="footer-line"></div>
              <p className="validity">VERIFIED HUBVERSE MEMBER</p>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="modal-actions">
          <button className="download-btn" onClick={handleDownload}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" width="20">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v4M7 10l5 5 5-5M12 15V3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Save to Gallery
          </button>
          <button className="close-btn-ghost" onClick={onClose}>Close Pass</button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default DigitalIdentityCard;
