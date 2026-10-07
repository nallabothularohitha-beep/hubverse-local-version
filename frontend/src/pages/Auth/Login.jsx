/**
 * Login.jsx
 */

import React, { useState, useEffect, useRef } from "react";
import { auth, googleProvider, db } from "../../config/firebase";
import { signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged } from "firebase/auth";
import { doc, updateDoc, serverTimestamp, getDoc, setDoc } from "firebase/firestore";
import AuthService from "../../services/AuthService";
import MigrationService from "../../services/MigrationService";
import AuditService from "../../services/AuditService";
import { useNavigate, useLocation, Link } from "react-router-dom";

import { motion, AnimatePresence } from "framer-motion";
import DataCipher from "../../utils/DataCipher";

import MotionWrapper from "./MotionWrapper";
import AuthLayout from "./AuthLayout";
import background from "../../assets/login-3.png";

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
          width: 0,
          height: 0,
          borderRadius: "50%",
          background: "radial-gradient(circle, #8b5e3c 0%, #4a2c1a 80%)",
          zIndex: 9999,
          pointerEvents: "none",
          transform: "translate(-50%, -50%)",
        }}
        initial={{ width: 0, height: 0, opacity: 1 }}
        animate={{
          width:  "300vmax",
          height: "300vmax",
          opacity: 1,
        }}
        exit={{ opacity: 0 }}
        transition={{
          width:  { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
          height: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
          opacity:{ duration: 0.3, delay: 0.6 },
        }}
      />
    )}
  </AnimatePresence>
);

/* ── Component ────────────────────────────────────────────── */
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = new URLSearchParams(location.search).get("redirect") || location.state?.from || null;

  const [loading, setLoading]           = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [error, setError]               = useState("");
  const [touched, setTouched]           = useState({});
  const [remember, setRemember]         = useState(false);

  /* Ripple state */
  const [ripple, setRipple]   = useState(false);
  const [origin, setOrigin]   = useState({ x: "50%", y: "50%" });
  const btnRef                = useRef(null);
  const googleBtnRef          = useRef(null);
  const authProcessingRef     = useRef(false);

  /* OTP State */
  const [step, setStep]       = useState("login"); // login | otp
  const [otp, setOtp]         = useState("");
  const [tempAuthData, setTempAuthData] = useState(null);
  const [isLinking, setIsLinking] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => setResendTimer(prev => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  useEffect(() => {
    const savedEmail = localStorage.getItem("rememberEmail");
    if (savedEmail) { setEmail(savedEmail); setRemember(true); }
  }, []);

  /* ── Auth State Observer (Catches popup, redirect, or emulator persistence) ── */
  useEffect(() => {
    let isMounted = true;

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && isMounted && !authProcessingRef.current) {
        authProcessingRef.current = true;
        setLoading(true);
        try {
          await processLoggedInUser(firebaseUser, googleBtnRef);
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
        if (result?.user && isMounted && !authProcessingRef.current) {
          authProcessingRef.current = true;
          setLoading(true);
          await processLoggedInUser(result.user, googleBtnRef);
        }
      })
      .catch((err) => {
        console.warn("Auth Redirect Check:", err);
      });

    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  const togglePassword = () => setShowPassword(prev => !prev);

  /* ── Ripple helper ──────────────────────────────────────── */
  const fireRipple = (ref, navigateFn) => {
    const rect = ref?.current?.getBoundingClientRect();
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

  /* ── User Post-Auth Processor ────────────────────────────── */
  const processLoggedInUser = async (user, targetBtnRef = googleBtnRef) => {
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

      // 📜 AUDIT ENTRY: Record new user creation on first Google login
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

    // 🕒 CONSOLIDATED UPDATE: Sync stats in the background (non-blocking for speed)
    updateDoc(doc(db, "users", user.uid), {
      last_login: serverTimestamp(),
      last_seen: serverTimestamp(),
      last_platform: "Web"
    }).catch(e => console.warn("Sync delay:", e));

    localStorage.setItem("token", idToken);
    localStorage.setItem("user", JSON.stringify(userData));

    // 🚀 ROLE-BASED REDIRECTION (4 Canonical Roles)
    const role = finalRole.toLowerCase();
    let dest = '/';
    if (role === 'headadmin' || role === 'master') {
      dest = '/headadmin';
    } else if (role === 'superadmin') {
      dest = '/superadmin';
    } else if (role === 'admin' || role === 'host') {
      dest = '/admin';
    } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
      dest = redirectTo;
    }
    
    // ⚡ FAST RESPONSE FOR USERS: Navigate instantly without 480ms animation delay
    if (role === 'user') {
      navigate(dest);
    } else if (targetBtnRef?.current) {
      fireRipple(targetBtnRef, () => navigate(dest));
    } else {
      navigate(dest);
    }
  };

  /* ── Google Sign-In ─────────────────────────────────────── */
  const handleFirebaseLogin = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result?.user && !authProcessingRef.current) {
        authProcessingRef.current = true;
        await processLoggedInUser(result.user, googleBtnRef);
      }
    } catch (err) {
      console.error("Auth Error:", err);
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        alert(err.message || "Authentication failed");
      }
    } finally {
      setLoading(false);
    }
  };

  /* ── Email Sign-In ──────────────────────────────────────── */
  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    setError("");
    setLoading(true);
    try {
      const user = await AuthService.login(cleanEmail, password);
      
      // ⚡ FAST-PATH: Use attached firestore data from AuthService if present to eliminate redundant network getDoc
      let userData = user._firestoreData;
      if (!userData) {
        const userSnap = await getDoc(doc(db, "users", user.uid));
        userData = userSnap.data() || {};
      }
      const isDemoAccount = ["admin@hubverse.com", "user@hubverse.com"].includes(cleanEmail);
      const finalRole = isDemoAccount ? (cleanEmail.includes("admin") ? "ADMIN" : "USER") : (userData.role || "USER");
      const isAlreadyVerified = userData.otp_verified === true || isDemoAccount;

      if (isAlreadyVerified) {
        // 🚀 INSTANT TRUST
        const idToken = await user.getIdToken();
        
        // 🔐 DECRYPT PII (Async)
        const decryptedName = isDemoAccount 
          ? (cleanEmail.includes("admin") ? "Master Admin" : "Hubverse Member") 
          : await DataCipher.decrypt(userData.name || user.displayName || cleanEmail.split("@")[0]);
        
        const decryptedPhone = isDemoAccount 
          ? "9999999999" 
          : await DataCipher.decrypt(userData.phone);

        // 🧠 DEFINE SESSION DATA
        const sessionData = {
          id: user.uid, uid: user.uid,
          name: decryptedName,
          email: user.email,
          picture: userData.picture || user.photoURL || null,
          role: finalRole,
          phone: decryptedPhone,
          college: isDemoAccount ? "Hubverse Institute of Tech" : userData.college,
          department: isDemoAccount ? "CSE" : userData.department,
          year: isDemoAccount ? "Year 3" : userData.year,
          rollNumber: isDemoAccount ? "DEMO123" : userData.rollNumber
        };

        // 🕒 CONSOLIDATED UPDATE: Sync all login stats in one shot to save costs
        const userRef = doc(db, "users", user.uid);
        const updatePayload = {
          last_login: serverTimestamp(),
          last_seen: serverTimestamp(),
          last_platform: "Web"
        };
        
        if (isDemoAccount) {
          const encName = await DataCipher.encrypt(sessionData.name);
          const encPhone = await DataCipher.encrypt(sessionData.phone);
          Object.assign(updatePayload, {
            name: encName,
            phone: encPhone,
            college: sessionData.college,
            department: sessionData.department,
            year: sessionData.year,
            rollNumber: sessionData.rollNumber,
            profileCompleted: true
          });
        }
        
        const role = finalRole.toLowerCase();
        const isRegularUser = role === "user";

        // ⚡ FAST RESPONSE FOR USERS: Non-blocking background sync for regular users
        if (isRegularUser && !isDemoAccount) {
          updateDoc(userRef, updatePayload).catch(e => console.warn("Background user sync:", e));
        } else {
          await updateDoc(userRef, updatePayload);
        }

        localStorage.setItem("token", idToken);
        localStorage.setItem("user", JSON.stringify(sessionData));
        if (remember) localStorage.setItem("rememberEmail", cleanEmail);

        // 🚀 ROLE-BASED REDIRECTION (4 Canonical Roles)
        let dest = '/';
        if (role === 'headadmin' || role === 'master') {
          dest = '/headadmin';
        } else if (role === 'superadmin') {
          dest = '/superadmin';
        } else if (role === 'admin' || role === 'host') {
          dest = '/admin';
        } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
          dest = redirectTo;
        }

        // ⚡ FAST RESPONSE FOR USERS: Navigate immediately with 0ms artificial delay
        if (isRegularUser) {
          navigate(dest);
        } else {
          fireRipple(btnRef, () => navigate(dest));
        }
        return;
      }

      await AuthService.sendOTP(cleanEmail, "User");
      setTempAuthData({ user, role: finalRole, idToken: await user.getIdToken() });
      setStep("otp");
    } catch (err) {
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") {
        setError(
          <div style={{ textAlign: 'center' }}>
            Invalid credentials. <br/>
            <button 
              onClick={handleRequestLink}
              style={{ background: 'none', border: 'none', color: '#8b5e3c', textDecoration: 'underline', cursor: 'pointer', fontWeight: 'bold', marginTop: '5px' }}
            >
              Verify OTP to Link/Reset Account?
            </button>
          </div>
        );
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  /* ── Identity Link Request ──────────────────────────────── */
  const handleRequestLink = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes("@")) return setError("Please enter your email first.");
    setLoading(true);
    try {
      await AuthService.sendOTP(cleanEmail, "User");
      setIsLinking(true);
      setStep("otp");
      setResendTimer(60);
      setError("Please enter the code sent to your inbox to link this password.");
    } catch (err) {
      setError("Failed to send OTP. Please try Google Sign-In.");
    } finally {
      setLoading(false);
    }
  };

  /* ── OTP Verification ───────────────────────────────────── */
  const handleVerifyOTP = async () => {
    const cleanEmail = email.trim().toLowerCase();
    setError("");
    setLoading(true);
    try {
      if (isLinking) {
        // UNIFIED IDENTITY: Link and Login
        await AuthService.linkExistingAccount(cleanEmail, password, otp);
        
        // 🕒 PROPAGATION DELAY: Wait 1 second for Firebase edge nodes to sync
        setError("Account linked! Finalizing login...");
        setTimeout(async () => {
          try {
            await handleLogin();
          } catch (retryErr) {
            setError("Linked! Please sign in with your new password.");
            setStep("login");
          }
        }, 1500);
      } else {
        await AuthService.verifyOTP(email, otp);
        const { user, role, idToken } = tempAuthData;
        const { doc, updateDoc } = await import("firebase/firestore");
        await updateDoc(doc(db, "users", user.uid), {
          otp_verified: true,
          last_verified: new Date()
        });
        const userData = {
          id: user.uid, uid: user.uid,
          name: user.displayName || email.split("@")[0],
          email: user.email,
          picture: user.photoURL || null,
          role: role
        };
        localStorage.setItem("token", idToken);
        localStorage.setItem("user", JSON.stringify(userData));
        if (remember) localStorage.setItem("rememberEmail", email);
        else          localStorage.removeItem("rememberEmail");

        // 🚀 ROLE-BASED REDIRECTION (4 Canonical Roles)
        const roleLower = (role || '').toLowerCase();
        let dest = '/';
        if (roleLower === 'headadmin' || roleLower === 'master') {
          dest = '/headadmin';
        } else if (roleLower === 'superadmin') {
          dest = '/superadmin';
        } else if (roleLower === 'admin' || roleLower === 'host') {
          dest = '/admin';
        } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
          dest = redirectTo;
        }

        fireRipple(btnRef, () => navigate(dest));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const errors = {
    email:    !email.includes("@") ? "Enter a valid email" : "",
    password: password.length < 6  ? "Min 6 characters"   : "",
  };
  const isValid = email.includes("@") && password.length >= 6;

  return (
    <>
      <RippleBurst origin={origin} active={ripple} />

      <MotionWrapper>
        <AuthLayout image={background}>

          <AnimatePresence mode="wait">
            {step === "login" ? (
              <motion.div
                key="login-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.h2 className="auth-title" variants={itemVariants}>
                  Welcome Back
                </motion.h2>

                <motion.p className="subtitle" variants={itemVariants}>
                  Sign in to continue to your account
                </motion.p>

                <div style={{ textAlign: "center", marginBottom: "30px", color: "#8b5e3c", fontWeight: "500", fontSize: "1.1em" }}>
                  Email sign-in is temporarily paused.<br/>Please use Google to continue.
                </div>
                <form onSubmit={(e) => { e.preventDefault(); if(isValid && !loading) handleLogin(); }} style={{ display: 'none' }}>
                  {/* Email */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group">
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        required
                        placeholder=" "
                        value={email}
                        autoComplete="email"
                        onChange={e => setEmail(e.target.value)}
                        onBlur={() => setTouched(prev => ({ ...prev, email: true }))}
                        className={`input
                          ${touched.email && errors.email  ? "error"   : ""}
                          ${touched.email && !errors.email ? "success" : ""}
                        `.trim()}
                      />
                      <label htmlFor="login-email">Email Address</label>
                    </div>
                    {touched.email && errors.email && (
                      <span className="error-text">{errors.email}</span>
                    )}
                  </motion.div>

                  {/* Password */}
                  <motion.div className="input-group" variants={itemVariants}>
                    <div className="floating-group password-group">
                      <input
                        id="login-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        required
                        placeholder=" "
                        value={password}
                        autoComplete="current-password"
                        onChange={e => setPassword(e.target.value)}
                        onBlur={() => setTouched(prev => ({ ...prev, password: true }))}
                        className={`input
                          ${touched.password && errors.password  ? "error"   : ""}
                          ${touched.password && !errors.password ? "success" : ""}
                        `.trim()}
                      />
                      <label htmlFor="login-password">Password</label>
                      <span className="eye-icon" onClick={togglePassword} aria-label="Toggle password visibility">
                        {showPassword ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <path d="M3 3l18 18" />
                            <path d="M6.1 6.1C4 7.6 2.6 9.6 2 12c1 3 5 7 10 7" />
                            <path d="M9.88 5.08A9.77 9.77 0 0112 5c5 0 9 4 10 7" />
                          </svg>
                        )}
                      </span>
                    </div>
                    {touched.password && errors.password && (
                      <span className="error-text">{errors.password}</span>
                    )}
                  </motion.div>

                  {/* Remember / Forgot */}
                  <motion.div className="auth-actions" variants={itemVariants}>
                    <label className="remember-me" htmlFor="login-remember">
                      <input
                        id="login-remember"
                        name="remember"
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      Remember me
                    </label>
                    <span className="link">Forgot password?</span>
                  </motion.div>

                  {/* Global error — shakes in */}
                  <AnimatePresence mode="wait">
                    {error && (
                      <motion.div
                        key={typeof error === 'string' ? error : 'jsx-error'}
                        className="global-error"
                        variants={errorShake}
                        initial="hidden"
                        animate="show"
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        style={{ 
                          background: 'rgba(139, 94, 60, 0.1)', 
                          padding: '12px', 
                          borderRadius: '8px', 
                          border: '1px solid rgba(139, 94, 60, 0.2)',
                          textAlign: 'center',
                          color: '#4a2c1a',
                          marginBottom: '20px'
                        }}
                      >
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Sign In button */}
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
                    {loading ? "Verifying..." : "Sign In"}
                  </motion.button>
                </form>

                {/* Divider */}
                <motion.div className="divider" variants={itemVariants} style={{ display: 'none' }}>
                  <span>or continue with</span>
                </motion.div>

                {/* Google */}
                <motion.div variants={itemVariants}>
                  <motion.button
                    ref={googleBtnRef}
                    className="google-btn"
                    onClick={handleFirebaseLogin}
                    disabled={loading}
                    whileHover={{ scale: 1.02, boxShadow: "0 8px 22px rgba(0,0,0,0.12)" }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 340, damping: 24 }}
                  >
                    <img
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                      alt="Google"
                    />
                    {loading ? "Connecting..." : "Continue with Google"}
                  </motion.button>
                </motion.div>

                {/* Switch */}
                <motion.div className="switch" variants={itemVariants}>
                  <span>Don't have an account?</span>
                  <Link to={`/register${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}>Sign up</Link>
                </motion.div>

                {/* 🕰️ Legacy Data Notice */}
                <motion.div 
                    variants={itemVariants}
                    style={{
                        marginTop: '20px',
                        padding: '14px 16px',
                        background: 'rgba(44, 22, 8, 0.03)',
                        borderRadius: '12px',
                        border: '1px solid rgba(44, 22, 8, 0.06)',
                        textAlign: 'center',
                        fontSize: '12.5px',
                        color: '#6d5b52',
                        lineHeight: '1.6'
                    }}
                >
                    <strong>Looking for your past registrations?</strong><br/>
                    If you are an existing user and need to access your old event data, please visit <a href="https://dev.hubverse.in" target="_blank" rel="noopener noreferrer" style={{color: '#8b5e3c', fontWeight: '700', textDecoration: 'underline'}}>dev.hubverse.in</a>.
                    <br/><br/>
                    <span style={{opacity: 0.85, fontSize: '11.5px'}}>
                        Existing users are requested to back up any important data from this version, as this version will be going offline soon. Thank you for being part of the journey!
                    </span>
                </motion.div>
              </motion.div>
            ) : (
              <motion.div
                key="otp-form"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                className="otp-verification-container"
                style={{ textAlign: 'center', padding: '20px 0' }}
              >
                <h2 className="auth-title">Security Challenge</h2>
                <p className="subtitle" style={{ marginBottom: '20px' }}>
                  A code was sent to <br /> <strong>{email}</strong>
                </p>

                <form onSubmit={(e) => { e.preventDefault(); if(otp.length === 6 && !loading) handleVerifyOTP(); }}>
                  <div className="input-group" style={{ marginBottom: '20px' }}>
                    <div className="floating-group">
                      <input
                        id="login-otp"
                        name="otp"
                        type="text"
                        required
                        placeholder=" "
                        maxLength={6}
                        value={otp}
                        autoComplete="one-time-code"
                        onChange={e => setOtp(e.target.value.replace(/[^0-9]/g, ""))}
                        className="input otp-input"
                        style={{ letterSpacing: '12px', fontSize: '24px', textAlign: 'center', fontWeight: 'bold' }}
                        autoFocus
                      />
                      <label htmlFor="login-otp" style={{ textAlign: 'center', width: '100%', left: 0 }}>Enter 6-Digit Code</label>
                    </div>
                  </div>

                  {error && (
                    <p className="global-error" style={{ color: typeof error === 'string' && error.includes('link') ? '#8b5e3c' : '#d32f2f', margin: '15px 0', fontSize: '14px', fontWeight: '500' }}>
                      {error}
                    </p>
                  )}

                  <motion.button
                    className="primary-btn"
                    type="submit"
                    disabled={otp.length !== 6 || loading}
                    variants={itemVariants}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    style={{ marginTop: '10px' }}
                  >
                    {loading ? "Verifying..." : "Verify & Access"}
                  </motion.button>
                </form>

                <motion.div className="switch" variants={itemVariants} style={{ marginTop: '24px' }}>
                  <span>Didn't get the code?</span>
                  <button 
                    onClick={() => {
                      if (resendTimer === 0) {
                        AuthService.sendOTP(email, "User");
                        setResendTimer(60);
                      }
                    }} 
                    disabled={resendTimer > 0}
                    style={{ 
                      background: 'none', 
                      border: 'none', 
                      color: resendTimer > 0 ? '#a08c7d' : '#8b5e3c', 
                      fontWeight: 'bold', 
                      cursor: resendTimer > 0 ? 'default' : 'pointer', 
                      padding: '0 4px' 
                    }}
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend"}
                  </button>
                </motion.div>

                <motion.div className="switch" variants={itemVariants}>
                  <button 
                    onClick={() => { setStep("login"); setOtp(""); setError(""); }}
                    style={{ background: 'none', border: 'none', color: '#a08c7d', fontSize: '13px', cursor: 'pointer', marginTop: '12px' }}
                  >
                    ← Back to Login
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

        </AuthLayout>
      </MotionWrapper>
    </>
  );
};

export default Login;