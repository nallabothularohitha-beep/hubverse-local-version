/**
 * Register.jsx
 */

import React, { useState, useEffect, useRef } from "react";
import MotionWrapper from "./MotionWrapper";
import AuthLayout from "./AuthLayout";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import { auth, googleProvider, db } from "../../config/firebase";
import { signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged } from "firebase/auth";
import AuthService from "../../services/AuthService";
import MigrationService from "../../services/MigrationService";
import AuditService from "../../services/AuditService";
import { doc, setDoc, serverTimestamp, getDoc } from "firebase/firestore";

import background from "../../assets/registeration-1.jpg";

/* ── Variants ─────────────────────────────────────────────── */
const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 320, damping: 28 },
  },
};

const errorShake = {
  hidden: { opacity: 0, x: 0 },
  show: {
    opacity: 1,
    x: [0, -10, 10, -7, 7, -4, 4, 0],
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

/* ── Eye Icons ────────────────────────────────────────────── */
const EyeOpen = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeClosed = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M3 3l18 18" />
    <path d="M10.58 10.58A2 2 0 0012 14a2 2 0 001.42-.58" />
    <path d="M9.88 5.08A9.77 9.77 0 0112 5c5 0 9 4 10 7" />
    <path d="M6.1 6.1C4 7.6 2.6 9.6 2 12c1 3 5 7 10 7" />
  </svg>
);

/* ── Ripple Burst ─────────────────────────────────────────── */
const RippleBurst = ({ origin, active }) => (
  <AnimatePresence>
    {active && (
      <motion.div
        key="ripple"
        style={{
          position: "fixed",
          top: origin.y,
          left: origin.x,
          borderRadius: "50%",
          background: "radial-gradient(circle, #8b5e3c 0%, #4a2c1a 80%)",
          zIndex: 9999,
          pointerEvents: "none",
          transform: "translate(-50%, -50%)",
        }}
        initial={{ width: 0, height: 0, opacity: 1 }}
        animate={{ width: "300vmax", height: "300vmax", opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{
          width:   { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
          height:  { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
          opacity: { duration: 0.3, delay: 0.6 },
        }}
      />
    )}
  </AnimatePresence>
);

/* ── Strength bar config ──────────────────────────────────── */
const strengthConfig = {
  weak:   { width: "33%",  color: "#e57373", label: "Weak" },
  medium: { width: "66%",  color: "#ffb74d", label: "Medium" },
  strong: { width: "100%", color: "#81c784", label: "Strong" },
};

/* ── Component ────────────────────────────────────────────── */
const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = new URLSearchParams(location.search).get("redirect") || null;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm,  setShowConfirm]  = useState(false);

  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState({});
  const [showOTP, setShowOTP] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => setResendTimer(prev => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  /* Ripple state */
  const [ripple, setRipple] = useState(false);
  const [origin, setOrigin] = useState({ x: "50%", y: "50%" });
  const btnRef              = useRef(null);
  const googleBtnRef        = useRef(null);
  const authProcessingRef   = useRef(false);

  const touch = field => setTouched(prev => ({ ...prev, [field]: true }));

  /* ── Ripple helper ──────────────────────────────────────── */
  const fireRipple = (ref, navigateFn) => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      setOrigin({
        x: rect.left + rect.width  / 2,
        y: rect.top  + rect.height / 2,
      });
    }
    setRipple(true);
    setTimeout(navigateFn, 480);
    setTimeout(() => setRipple(false), 900);
  };

  /* ── Email Register ─────────────────────────────────────── */
  const handleRegister = async () => {
    setError("");
    if (password !== confirm) return setError("Passwords do not match");
    try {
      setLoading(true);
      // 1. Try to Create the Auth User
      const { user } = await AuthService.register(email, password, name);
      
      // 2. Trigger the Secure OTP via Cloud Bridge
      await AuthService.sendOTP(email, name);
      
      setIsLinking(false);
      setOtpSent(true);
      setShowOTP(true);
      setResendTimer(60);
    } catch (err) {
      if (err.code === "auth/email-already-in-use" || err.message.includes("already registered")) {
        // UNIFIED IDENTITY FLOW: Link instead of block
        try {
          await AuthService.sendOTP(email, name);
          setIsLinking(true);
          setShowOTP(true);
          setResendTimer(60);
          setError("This email is already in use. Please verify the code sent to your inbox to link a password to your existing account.");
        } catch (otpErr) {
          setError("This email exists. Please sign in instead.");
        }
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  /* ── OTP Verification ────────────────────────────────────── */
  const handleVerifyOTP = async () => {
    if (otpCode.length !== 6) return setError("Please enter the 6-digit code");
    try {
      setVerifying(true);
      setError("");
      
      if (isLinking) {
        // UNIFIED IDENTITY: Link Password to Existing Account
        await AuthService.linkExistingAccount(email, password, otpCode);
        alert("Account linked successfully! You can now sign in with your password.");
        navigate("/login");
      } else {
        // NORMAL: Verify and Login
        await AuthService.verifyOTP(email, otpCode);
        
        const user = auth.currentUser;
        const idToken = await user.getIdToken();
        const userData = {
          id: user.uid, uid: user.uid, name, email, role: "USER",
        };

        localStorage.setItem("token", idToken);
        localStorage.setItem("user", JSON.stringify(userData));

        fireRipple(btnRef, () => navigate(redirectTo || "/"));
      }
    } catch (err) {
      setError(err.message || "Invalid or expired code");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOTP = async () => {
    try {
      setLoading(true);
      await AuthService.sendOTP(email, name);
      setError("");
      alert("A new code has been sent to your email!");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /* ── Auth State Observer (Catches popup, redirect, or emulator persistence) ── */
  useEffect(() => {
    let isMounted = true;

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && isMounted && !authProcessingRef.current) {
        authProcessingRef.current = true;
        setLoading(true);
        try {
          await processRegisteredUser(firebaseUser, googleBtnRef);
        } catch (err) {
          console.error("Auth processing error:", err);
          authProcessingRef.current = false;
        } finally {
          if (isMounted) setLoading(false);
        }
      }
    });

    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user && isMounted) {
          setLoading(true);
          await processRegisteredUser(result.user, googleBtnRef);
        }
      })
      .catch((err) => {
        console.warn("Auth Redirect Check:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => { isMounted = false; };
  }, []);

  /* ── User Post-Registration Processor ────────────────────── */
  const processRegisteredUser = async (user, targetBtnRef = googleBtnRef) => {
    const idToken = await user.getIdToken();

    // 🌐 ACTIVE ONLY FLOW: Directly fetch or initialize active cloud profile
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);
    let profileData = userSnap.exists() ? userSnap.data() : null;

    if (!profileData) {
      profileData = {
        uid: user.uid,
        email: user.email,
        name: user.displayName || user.email.split('@')[0],
        picture: user.photoURL || "",
        role: "USER",
        setup_completed: false,
        profile_migrated: false,
        created_at: serverTimestamp()
      };
      await setDoc(userRef, profileData);

      // 📜 AUDIT ENTRY: Log new user registration
      AuditService.logUserRegistration({ uid: user.uid, email: user.email, displayName: profileData.name, role: "USER" }, "Google Auth").catch(() => {});
    }

    const finalRole = profileData.role || "USER";

    const userData = {
      id: user.uid, 
      uid: user.uid,
      name: profileData.name || user.displayName,
      email: user.email,
      picture: profileData.picture || user.photoURL,
      role: finalRole,
    };

    localStorage.setItem("token", idToken);
    localStorage.setItem("user", JSON.stringify(userData));

    const rLower = finalRole.toLowerCase();
    let dest = '/';
    if (rLower === 'headadmin' || rLower === 'master') {
      dest = '/headadmin';
    } else if (rLower === 'superadmin') {
      dest = '/superadmin';
    } else if (rLower === 'admin' || rLower === 'host') {
      dest = '/admin';
    } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
      dest = redirectTo;
    }

    if (targetBtnRef?.current) {
      fireRipple(targetBtnRef, () => navigate(dest));
    } else {
      navigate(dest);
    }
  };

  /* ── Google Register ────────────────────────────────────── */
  const handleGoogle = async () => {
    try {
      setLoading(true);
      const res = await signInWithPopup(auth, googleProvider);
      if (res?.user && !authProcessingRef.current) {
        authProcessingRef.current = true;
        await processRegisteredUser(res.user, googleBtnRef);
      }
    } catch (err) {
      console.error("Auth Error:", err);
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        setError(err.message || "Connection failed");
      }
    } finally {
      setLoading(false);
    }
  };

  /* ── Validation ─────────────────────────────────────────── */
  const errors = {
    name:     name.trim().length < 2          ? "Name is required"      : "",
    email:    !email.includes("@")            ? "Enter a valid email"   : "",
    password: password.length < 6            ? "Min 6 characters"      : "",
    confirm:  confirm && password !== confirm ? "Passwords don't match" : "",
  };
  const isValid =
    name.trim().length >= 2 &&
    email.includes("@") &&
    password.length >= 6 &&
    password === confirm;

  const strengthKey =
    password.length === 0 ? null :
    password.length < 6   ? "weak" :
    password.length < 10  ? "medium" : "strong";

  return (
    <>
      <RippleBurst origin={origin} active={ripple} />

      <MotionWrapper>
        <AuthLayout image={background}>

          <motion.h2 className="auth-title" variants={itemVariants}>
            {showOTP ? "Verify Email" : "Create Account"}
          </motion.h2>

          <motion.p className="subtitle" variants={itemVariants}>
            {showOTP ? `We sent a 6-digit code to ${email}` : "Join and start managing events"}
          </motion.p>

          <AnimatePresence mode="wait">
            {!showOTP ? (
              <motion.div
                key="register-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
              >
                <div style={{ textAlign: "center", marginBottom: "30px", color: "#8b5e3c", fontWeight: "500", fontSize: "1.1em" }}>
                  Email registration is temporarily paused.<br/>Please use Google to create an account.
                </div>
                <form onSubmit={(e) => { e.preventDefault(); if(isValid && !loading) handleRegister(); }} style={{ display: 'none' }}>
                  {/* Full Name */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group">
                      <input
                        type="text"
                        required
                        placeholder=" "
                        value={name}
                        autoComplete="name"
                        onChange={e => setName(e.target.value)}
                        onBlur={() => touch("name")}
                        className={`input
                          ${touched.name && errors.name  ? "error"   : ""}
                          ${touched.name && !errors.name ? "success" : ""}
                        `.trim()}
                      />
                      <label>Full Name</label>
                    </div>
                    {touched.name && errors.name && (
                      <span className="error-text">{errors.name}</span>
                    )}
                  </motion.div>

                  {/* Email */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group">
                      <input
                        type="email"
                        required
                        placeholder=" "
                        value={email}
                        autoComplete="email"
                        onChange={e => setEmail(e.target.value)}
                        onBlur={() => touch("email")}
                        className={`input
                          ${touched.email && errors.email  ? "error"   : ""}
                          ${touched.email && !errors.email ? "success" : ""}
                        `.trim()}
                      />
                      <label>Email Address</label>
                    </div>
                    {touched.email && errors.email && (
                      <span className="error-text">{errors.email}</span>
                    )}
                  </motion.div>

                  {/* Password */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group password-group">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        placeholder=" "
                        value={password}
                        autoComplete="new-password"
                        onChange={e => setPassword(e.target.value)}
                        onBlur={() => touch("password")}
                        className={`input
                          ${touched.password && errors.password  ? "error"   : ""}
                          ${touched.password && !errors.password ? "success" : ""}
                        `.trim()}
                      />
                      <label>Password</label>
                      <span className="eye-icon" onClick={() => setShowPassword(p => !p)} aria-label="Toggle password">
                        {showPassword ? <EyeOpen /> : <EyeClosed />}
                      </span>
                    </div>

                    {/* Animated strength bar */}
                    {strengthKey && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25 }}
                        style={{ marginTop: 6 }}
                      >
                        <div style={{
                          height: 4,
                          background: "#e0cfc2",
                          borderRadius: 99,
                          overflow: "hidden",
                        }}>
                          <motion.div
                            style={{
                              height: "100%",
                              borderRadius: 99,
                              background: strengthConfig[strengthKey].color,
                            }}
                            initial={{ width: "0%" }}
                            animate={{ width: strengthConfig[strengthKey].width }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                        <div className={`strength ${strengthKey}`} style={{ marginTop: 4 }}>
                          {strengthConfig[strengthKey].label}
                        </div>
                      </motion.div>
                    )}

                    {touched.password && errors.password && (
                      <span className="error-text">{errors.password}</span>
                    )}
                  </motion.div>

                  {/* Confirm Password */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group password-group">
                      <input
                        type={showConfirm ? "text" : "password"}
                        required
                        placeholder=" "
                        value={confirm}
                        autoComplete="new-password"
                        onChange={e => setConfirm(e.target.value)}
                        onBlur={() => touch("confirm")}
                        className={`input
                          ${touched.confirm && errors.confirm              ? "error"   : ""}
                          ${touched.confirm && !errors.confirm && confirm  ? "success" : ""}
                        `.trim()}
                      />
                      <label>Confirm Password</label>
                      <span className="eye-icon" onClick={() => setShowConfirm(p => !p)} aria-label="Toggle confirm password">
                        {showConfirm ? <EyeOpen /> : <EyeClosed />}
                      </span>
                    </div>
                    {touched.confirm && errors.confirm && (
                      <span className="error-text">{errors.confirm}</span>
                    )}
                  </motion.div>
                  
                  {/* Global error — shakes in */}
                  <AnimatePresence mode="wait">
                    {error && (
                      <motion.p
                        key={error}
                        className="global-error"
                        variants={errorShake}
                        initial="hidden"
                        animate="show"
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        style={{ marginBottom: '20px' }}
                      >
                        {error}
                        {error.includes("already exists") && (
                          <div style={{ marginTop: '8px', display: 'flex', gap: '15px' }}>
                            <Link to="/login" style={{ color: '#8b5e3c', textDecoration: 'underline', fontWeight: 'bold' }}>
                              Sign In
                            </Link>
                            <button 
                              onClick={() => {
                                AuthService.resetPassword(email);
                                setError("Password setup link sent to your email!");
                              }}
                              style={{ background: 'none', border: 'none', color: '#8b5e3c', textDecoration: 'underline', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}
                            >
                              Set Password
                            </button>
                          </div>
                        )}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  {/* Submit */}
                  <motion.button
                    ref={btnRef}
                    type="submit"
                    className="primary-btn"
                    disabled={!isValid || loading}
                    variants={itemVariants}
                    whileHover={{ scale: 1.03, boxShadow: "0 14px 32px rgba(139,94,60,0.42)" }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 340, damping: 24 }}
                  >
                    {loading ? "Creating…" : "Create Account"}
                  </motion.button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="otp-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                style={{ padding: '10px 0' }}
              >
                <div className="otp-footer">
                  <p>Didn't receive the code?</p>
                  <button 
                    className="resend-btn"
                    disabled={resendTimer > 0}
                    onClick={() => {
                      if (resendTimer === 0) {
                        AuthService.sendOTP(email, name);
                        setResendTimer(60);
                      }
                    }}
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend Code"}
                  </button>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); if(otpCode.length === 6 && !verifying) handleVerifyOTP(); }}>
                  <div className="input-group">
                    <div className="floating-group">
                      <input
                        type="text"
                        maxLength={6}
                        autoFocus
                        required
                        placeholder=" "
                        autoComplete="one-time-code"
                        value={otpCode}
                        onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        style={{ 
                          letterSpacing: '12px', 
                          fontSize: '24px', 
                          textAlign: 'center',
                          fontWeight: 'bold',
                          color: '#8b5e3c'
                        }}
                        className="input"
                      />
                      <label style={{ textAlign: 'center', width: '100%', left: 0 }}>Enter 6-Digit Code</label>
                    </div>
                  </div>

                  <div style={{ textAlign: 'center', marginTop: '10px' }}>
                    <button 
                      type="button"
                      onClick={handleResendOTP} 
                      disabled={loading}
                      style={{ background: 'none', border: 'none', color: '#8b5e3c', textDecoration: 'underline', fontSize: '0.9em', cursor: 'pointer' }}
                    >
                      Didn't receive code? Resend
                    </button>
                  </div>

                  <motion.button
                    ref={btnRef}
                    type="submit"
                    className="primary-btn"
                    disabled={otpCode.length !== 6 || verifying}
                    variants={itemVariants}
                    whileHover={{ scale: 1.03, boxShadow: "0 14px 32px rgba(139,94,60,0.42)" }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 340, damping: 24 }}
                    style={{ marginTop: '20px' }}
                  >
                    {verifying ? "Verifying…" : "Verify OTP"}
                  </motion.button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Global error — shakes in */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.p
                key={error}
                className="global-error"
                variants={errorShake}
                initial="hidden"
                animate="show"
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
              >
                {error}
                {error.includes("already exists") && (
                  <div style={{ marginTop: '8px', display: 'flex', gap: '15px' }}>
                    <Link to="/login" style={{ color: '#8b5e3c', textDecoration: 'underline', fontWeight: 'bold' }}>
                      Sign In
                    </Link>
                    <button 
                      onClick={() => {
                        AuthService.resetPassword(email);
                        setError("Password setup link sent to your email!");
                      }}
                      style={{ background: 'none', border: 'none', color: '#8b5e3c', textDecoration: 'underline', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}
                    >
                      Set Password
                    </button>
                  </div>
                )}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Submit */}
          <motion.button
            ref={btnRef}
            className="primary-btn"
            onClick={showOTP ? handleVerifyOTP : handleRegister}
            style={{ display: !showOTP ? 'none' : 'block' }}
            disabled={(!showOTP && (!isValid || loading)) || (showOTP && (otpCode.length !== 6 || verifying))}
            variants={itemVariants}
            whileHover={{ scale: 1.03, boxShadow: "0 14px 32px rgba(139,94,60,0.42)" }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 340, damping: 24 }}
          >
            {showOTP ? (verifying ? "Verifying…" : "Verify OTP") : (loading ? "Creating…" : "Create Account")}
          </motion.button>

          {!showOTP && (
            <>
              {/* Divider */}
              <motion.div className="divider" variants={itemVariants} style={{ display: 'none' }}>
                <span>or sign up with</span>
              </motion.div>

              {/* Google */}
              <motion.div variants={itemVariants}>
                <motion.button
                  ref={googleBtnRef}
                  className="google-btn"
                  onClick={handleGoogle}
                  disabled={loading}
                  whileHover={{ scale: 1.02, boxShadow: "0 8px 22px rgba(0,0,0,0.12)" }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 340, damping: 24 }}
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                  />
                  {loading ? "Connecting…" : "Continue with Google"}
                </motion.button>
              </motion.div>
            </>
          )}

          {showOTP && (
            <motion.button 
              className="switch"
              onClick={() => setShowOTP(false)}
              style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer' }}
              variants={itemVariants}
            >
              <span>Wait, I made a typo.</span>
              <span style={{ color: '#8b5e3c', textDecoration: 'underline', fontWeight: 'bold' }}>Go Back</span>
            </motion.button>
          )}

          {/* Switch */}
          <motion.div className="switch" variants={itemVariants}>
            <span>Already have an account?</span>
            <Link to={`/login${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}>Sign in</Link>
          </motion.div>

        </AuthLayout>
      </MotionWrapper>
    </>
  );
};

export default Register;
