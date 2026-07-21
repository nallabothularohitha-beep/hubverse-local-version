import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, functions } from '../../config/firebase';
import { doc, updateDoc, collection, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import DataCipher from '../../utils/DataCipher';
import './AltEmailModal.css';

const AltEmailModal = ({ isOpen, onClose, user, onUpdate }) => {
  const [step, setStep] = useState(1); // 1: Email Entry, 2: OTP Entry
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => setResendTimer(prev => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  const generateOTP = () => {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    return (100000 + (array[0] % 900000)).toString();
  };

  const handleSendOTP = async () => {
    if (!email || !email.includes('@')) {
      setError("Please enter a valid email address.");
      return;
    }
    if (email.toLowerCase() === user.email?.toLowerCase()) {
      setError("Backup email cannot be the same as your primary email.");
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      // 🕵️‍♂️ COLLISION GUARD: Check if email is already a primary account
      const q = query(collection(db, "users"), where("email", "==", email.toLowerCase()));
      const querySnapshot = await getDocs(q);
      
      if (!querySnapshot.empty) {
        setError("This email is already used as a primary account. Please use a different backup email.");
        setLoading(false);
        return;
      }

      const newOtp = generateOTP();
      setGeneratedOtp(newOtp);
      setExpiresAt(Date.now() + 10 * 60 * 1000); // 10 minutes
      setAttempts(0);

      // Send Real Email via Cloud Function
      const sendEmailFn = httpsCallable(functions, 'sendEmail');
      await sendEmailFn({
        to: email,
        subject: "Hubverse: Verify your Backup Email 🛡️",
        html: `
            <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; background: #fff; border-radius: 24px; overflow: hidden; border: 1px solid #f0f0f0;">
              <div style="background: #371908; padding: 40px; text-align: center;">
                <h1 style="color: #fff; margin: 0; font-size: 24px;">Hubverse Security</h1>
              </div>
              <div style="padding: 40px; color: #1a1a1a; line-height: 1.6;">
                <h2 style="color: #3F2E29; margin-top: 0;">Verify your backup email</h2>
                <p>Hello! You've requested to add this email as a backup for your Hubverse account.</p>
                <div style="margin: 30px 0; background: #F8F9FA; border-radius: 16px; padding: 30px; text-align: center;">
                  <span style="font-size: 32px; font-weight: 800; letter-spacing: 10px; color: #371908;">${newOtp}</span>
                  <p style="margin-top: 10px; font-size: 14px; color: #666;">This code expires in 10 minutes.</p>
                </div>
                <p style="font-size: 14px; color: #666;">If you didn't request this, you can safely ignore this email.</p>
              </div>
            </div>
          `
      });

      setStep(2);
      setResendTimer(60);
    } catch (err) {
      console.error("OTP Error:", err);
      setError("Failed to send code. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (Date.now() > expiresAt) {
      setError("This code has expired. Please request a new one.");
      return;
    }

    if (otp !== generatedOtp) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      if (newAttempts >= 3) {
        setError("Too many failed attempts. Please request a new code.");
        setGeneratedOtp(null); 
      } else {
        setError(`Invalid code. ${3 - newAttempts} attempts remaining.`);
      }
      return;
    }

    setLoading(true);
    setError('');

    try {
      const userRef = doc(db, "users", user.uid);
      
      await updateDoc(userRef, {
        alt_email: email, // Stored in plaintext to allow account linking queries
        alt_email_verified: true,
        last_updated: serverTimestamp()
      });

      onUpdate({ ...user, alt_email: email, alt_email_verified: true });
      onClose();
    } catch (err) {
      console.error("Verify Error:", err);
      setError("Failed to update profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="alt-email-modal-overlay">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="alt-email-modal"
      >
        <button className="modal-close" onClick={onClose}>&times;</button>
        
        <div className="modal-header">
          <div className="modal-icon">🛡️</div>
          <h2>{step === 1 ? "Add Backup Email" : "Verify Email"}</h2>
          <p>{step === 1 
            ? "Protect your account by adding an alternative email for recovery and notifications." 
            : `We've sent a 6-digit code to ${email}`}
          </p>
        </div>

        <div className="modal-body">
          {step === 1 ? (
            <div className="input-group">
              <label>Alternative Email Address</label>
              <input 
                type="email" 
                placeholder="e.g. backup@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
          ) : (
            <div className="input-group">
              <label>Verification Code</label>
              <input 
                type="text" 
                maxLength="6"
                placeholder="0 0 0 0 0 0"
                className="otp-input"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                disabled={loading}
              />
              <button 
                className="resend-btn" 
                disabled={resendTimer > 0 || loading}
                onClick={handleSendOTP}
              >
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend Code"}
              </button>
            </div>
          )}

          {error && <div className="modal-error">⚠️ {error}</div>}
        </div>

        <div className="modal-footer">
          <button className="cancel-btn" onClick={onClose}>Cancel</button>
          <button 
            className="submit-btn" 
            onClick={step === 1 ? handleSendOTP : handleVerify}
            disabled={loading || (step === 1 && !email) || (step === 2 && otp.length < 6)}
          >
            {loading ? <span className="spinner"></span> : (step === 1 ? "Send Code" : "Verify & Save")}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default AltEmailModal;
