import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import "./NotFound.css";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="notfound-root">
      <div className="notfound-container">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="notfound-content"
        >
          <div className="glitch-wrapper">
            <h1 className="error-code" data-text="404">404</h1>
          </div>
          <h2 className="error-title">You've reached deep space. 🌌</h2>
          <p className="error-desc">
            The event or page you are looking for has either drifted into another dimension or never existed in this timeline.
          </p>
          
          <div className="notfound-actions">
            <button className="primary-back-btn" onClick={() => navigate("/")}>
              Back to Home Base
            </button>
            <button className="secondary-browse-btn" onClick={() => navigate("/browse")}>
              Explore Events
            </button>
          </div>
        </motion.div>

        {/* Decorative Floating Elements */}
        <div className="floating-elements">
          <motion.div 
            animate={{ 
              y: [0, -30, 0],
              rotate: [0, 10, 0]
            }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="blob blob-1" 
          />
          <motion.div 
            animate={{ 
              y: [0, 40, 0],
              rotate: [0, -15, 0]
            }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="blob blob-2" 
          />
        </div>
      </div>
    </div>
  );
};

export default NotFound;
