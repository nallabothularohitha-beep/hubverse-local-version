import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const ComingSoon = ({ title = "Dashboard" }) => {
  const navigate = useNavigate();

  return (
    <div style={{
      height: '80vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'transparent',
      fontFamily: "'Outfit', sans-serif",
      textAlign: 'center',
      padding: '20px'
    }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <div style={{
          fontSize: '12px',
          fontWeight: '800',
          letterSpacing: '4px',
          color: '#8B5A2B',
          textTransform: 'uppercase',
          marginBottom: '16px',
          opacity: 0.6
        }}>
          Under Construction
        </div>
        
        <h1 style={{
          fontSize: '48px',
          fontWeight: '900',
          color: '#3D2D26',
          marginBottom: '20px',
          lineHeight: '1.1'
        }}>
          {title} <br/>
          <span style={{ color: '#ff8a00' }}>Coming Soon</span>
        </h1>

        <p style={{
          fontSize: '16px',
          color: '#666',
          maxWidth: '450px',
          margin: '0 auto 40px auto',
          lineHeight: '1.6'
        }}>
          We're fine-tuning the high-fidelity {title.toLowerCase()} for the Hubverse ecosystem. Stay tuned for a premium experience.
        </p>

        <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(-1)}
            style={{
              padding: '16px 32px',
              borderRadius: '16px',
              border: '2px solid #3D2D26',
              background: 'transparent',
              color: '#3D2D26',
              fontSize: '16px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            Go Back
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/')}
            style={{
              padding: '16px 32px',
              borderRadius: '16px',
              border: 'none',
              background: '#3D2D26',
              color: '#fff',
              fontSize: '16px',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 10px 20px rgba(61, 45, 38, 0.2)'
            }}
          >
            Home Dashboard
          </motion.button>
        </div>
      </motion.div>

      {/* Decorative Elements */}
      <div style={{
        position: 'absolute',
        bottom: '10%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '100%',
        maxWidth: '800px',
        height: '1px',
        background: 'linear-gradient(90deg, transparent, rgba(139, 90, 43, 0.1), transparent)',
        zIndex: -1
      }} />
    </div>
  );
};

export default ComingSoon;
