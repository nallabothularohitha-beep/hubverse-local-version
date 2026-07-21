/**
 * AuthLayout.jsx
 */

import { motion } from "framer-motion";
import "./Auth.css";
import logo from "../../assets/Fotter_logo.png";
import { Link } from "react-router-dom";
import featureIcon1 from "../../assets/icon-2.svg";
import featureIcon2 from "../../assets/icon.svg";
import featureIcon3 from "../../assets/icon-1.svg";

/* ── Variants ─────────────────────────────────────────────── */

const leftPanelVariants = {
  hidden: { x: -60, opacity: 0 },
  show: {
    x: 0,
    opacity: 1,
    transition: {
      duration: 0.75,
      ease: [0.22, 1, 0.36, 1],
      staggerChildren: 0.14,
      delayChildren: 0.1,
    },
  },
};

const brandCardVariants = {
  hidden: { y: -28, opacity: 0, scale: 0.95 },
  show: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { type: "spring", stiffness: 240, damping: 20 },
  },
};

const featuresGlassVariants = {
  hidden: { y: 50, opacity: 0 },
  show: {
    y: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 180, damping: 22, delay: 0.1 },
  },
};

const featureItemVariants = {
  hidden: { x: -20, opacity: 0 },
  show: (i) => ({
    x: 0,
    opacity: 1,
    transition: {
      delay: i * 0.09,
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const overlayVariants = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { duration: 0.85 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.97 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.62,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.08,
      delayChildren: 0.08,
    },
  },
};

/* ── Features data ────────────────────────────────────────── */
const features = [
  {
    icon: featureIcon1,
    title: "Easy Event Management",
    desc: "Create and manage technical seminars with intuitive tools",
  },
  {
    icon: featureIcon2,
    title: "Collaborate Seamlessly",
    desc: "Work efficiently with your team and volunteers",
  },
  {
    icon: featureIcon3,
    title: "Professional Results",
    desc: "Deliver exceptional conference experiences",
  },
];

/* ── Component ────────────────────────────────────────────── */
const AuthLayout = ({ children, image }) => {
  return (
    <div className="auth-container">

      {/* ── LEFT ──────────────────────────────────────────── */}
      <motion.div
        className="auth-left"
        layoutId="auth-left"
        variants={leftPanelVariants}
        initial="hidden"
        animate="show"
      >
        {/* Ken Burns slow zoom */}
        <motion.div
          initial={{ scale: 1 }}
          animate={{ scale: 1.07 }}
          transition={{
            duration: 14,
            ease: "linear",
            repeat: Infinity,
            repeatType: "reverse",
          }}
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url(${image})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            zIndex: 0,
          }}
        />

        <motion.div className="auth-left-overlay" variants={overlayVariants} />

        <div className="blur-glow" />

        <div className="auth-left-content">

          {/* Brand Card */}
          <motion.div className="auth-brand-card" variants={brandCardVariants}>
            <div className="brand-top">
              <motion.div
                className="brand-icon"
                whileHover={{
                  rotate: [0, -10, 10, -5, 5, 0],
                  transition: { duration: 0.55 },
                }}
              >
                <img src={logo} alt="logo" />
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.38, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                HUBVERSE
              </motion.h1>
            </div>
            <p>Technical Event Management Platform</p>
          </motion.div>

          {/* Features Glass */}
          <motion.div className="features-glass" variants={featuresGlassVariants}>
            <h3 className="features-title">Why Choose Us?</h3>

            {features.map((f, i) => (
              <motion.div
                key={f.title}
                className="feature-item"
                custom={i}
                variants={featureItemVariants}
                whileHover={{
                  x: 7,
                  backgroundColor: "rgba(255,255,255,0.20)",
                  transition: { duration: 0.2 },
                }}
              >
                <div className="feature-icon">
                  <img src={f.icon} alt="" />
                </div>
                <div>
                  <h4>{f.title}</h4>
                  <p>{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>

        </div>
      </motion.div>

      {/* ── RIGHT ─────────────────────────────────────────── */}
      <div className="auth-right">
        <div className="auth-right-inner">
          <motion.div
            className="auth-card"
            layoutId="auth-card"
            variants={cardVariants}
            initial="hidden"
            animate="show"
          >
            {children}
          </motion.div>

          <motion.p
            className="terms-footer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.4 }}
          >
            By signing in, you agree to our{" "}
            <Link to="/terms-of-service">Terms of Service</Link> and{" "}
            <Link to="/privacy-policy">Privacy Policy</Link>
          </motion.p>
        </div>
      </div>

    </div>
  );
};

export default AuthLayout;
