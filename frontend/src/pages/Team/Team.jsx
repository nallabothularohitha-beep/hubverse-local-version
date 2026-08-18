import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users,
  Quote,
  ArrowLeft
} from "lucide-react";
import "./Team.css";
import HubverseLogo from "../../assets/Fotter_logo.png";
import SEO from "../../components/Security/SEO";

// ── Team Photos ──────────────────────────────────────────────────────────────
import pavanPhoto from "../../assets/team/pavan.png";
import vahiniPhoto from "../../assets/team/vahini.png";
import rohithaPhoto from "../../assets/team/rohitha.png";
import manikanthPhoto from "../../assets/team/manikanth.png";

// ── Core Team Data ───────────────────────────────────────────────────────────
const teamMembers = [
  {
    name: "Pavan Kumar Chandanam",
    role: "Founder",
    badge: "Founder",
    initials: "PK",
    image: pavanPhoto,
    email: "chandanampavan@gmail.com", // Enter email ID if desired
    socials: {
      linkedin: "https://www.linkedin.com/in/pavanchandanam/",
      email: "",
    },
  },
  {
    name: "Vahini Muttineni",
    role: "Co-Founder",
    badge: "Co-Founder",
    initials: "VM",
    image: vahiniPhoto,
    email: "muttinenivahini@gmail.com", // Enter email ID if desired
    socials: {
      linkedin: "https://www.linkedin.com/in/vahinimuttineni/",
      email: "",
    },
  },
  {
    name: "Rohitha Nallabothula",
    role: "CEO",
    badge: "CEO",
    initials: "RN",
    image: rohithaPhoto,
    email: "nallabothularohitha@gmail.com", // Enter email ID if desired
    socials: {
      linkedin: "https://www.linkedin.com/in/rohitha-nallabothula-229b71312/",
      email: "",
    },
  },
  {
    name: "Manikanth Panuganti",
    role: "CFO & CTO",
    badge: "CFO & CTO",
    initials: "MP",
    image: manikanthPhoto,
    email: "manikanthpanuganti@gmail.com", // Enter email ID if desired
    socials: {
      linkedin: "https://www.linkedin.com/in/panuganti-manikanth/",
      email: "",
    },
  },
];

// ── Social Icons (Clean inline SVGs) ─────────────────────────────────────────
const SocialSvg = ({ network, size = 16 }) => {
  switch (network) {
    case "linkedin":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect x="2" y="9" width="4" height="12" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case "email":
    case "mail":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    case "github":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
        </svg>
      );
    case "twitter":
    case "x":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
        </svg>
      );
    case "instagram":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
  }
};

const renderSocialIcon = (network, rawUrl) => {
  if (!rawUrl) return null;
  const isMail = network === "email" || network === "mail";
  const url = isMail && !rawUrl.startsWith("mailto:") ? `mailto:${rawUrl}` : rawUrl;
  const label = isMail ? "Email" : network.charAt(0).toUpperCase() + network.slice(1);

  return (
    <a
      key={network}
      href={url}
      target={isMail ? "_self" : "_blank"}
      rel={isMail ? undefined : "noopener noreferrer"}
      className="team-social-btn"
      aria-label={label}
      title={isMail ? rawUrl : label}
    >
      <SocialSvg network={network} size={16} />
    </a>
  );
};

// ── Framer Motion Variants ───────────────────────────────────────────────────
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1] },
  },
};

export default function Team() {
  return (
    <div className="team-page-wrapper">
      <SEO
        title="Meet The Team — Hubverse"
        description="The minds behind Hubverse. We’re a passionate group of innovators, builders, and dreamers elevating campus events."
      />

      {/* ── AMBIENT ATMOSPHERIC BLOBS ── */}
      <div className="team-ambient-layer" aria-hidden="true">
        <div className="team-blob team-blob-top-left" />
        <div className="team-blob team-blob-top-right" />
        <div className="team-blob team-blob-center" />
        <div className="team-blob team-blob-bottom-right" />
        <div className="team-blob team-blob-bottom-left" />
        <div className="team-grid-dots" />
      </div>

      {/* ── TOP HEADER / BRAND BAR ── */}
      <header className="team-header-bar">
        <Link to="/" className="team-brand-pill">
          <img src={HubverseLogo} alt="Hubverse Logo" className="team-brand-logo" />
          <span className="team-brand-title">Hubverse</span>
        </Link>
        <Link to="/" className="team-home-back-btn">
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </Link>
      </header>

      <motion.div
        className="team-content-container"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* ════════════════ HERO SECTION ════════════════ */}
        <motion.section className="team-hero-section" variants={itemVariants}>
          {/* Top Pill */}
          <div className="team-pill-badge">
            <Users size={14} className="team-pill-icon" />
            <span>ABOUT HUBVERSE</span>
          </div>

          {/* Main Title */}
          <h1 className="team-hero-title">
            Meet The <span className="team-title-highlight">Team</span>
          </h1>

          {/* Decorative Sparkle Divider */}
          <div className="team-decorative-divider">
            <span className="team-divider-line line-left" />
            <span className="team-sparkle-center">✦</span>
            <span className="team-divider-line line-right" />
          </div>

          {/* Subtitle */}
          <p className="team-hero-subtitle">
            We’re a passionate group of innovators, builders, and dreamers working
            together to elevate campus events.
          </p>
        </motion.section>

        {/* ════════════════ CORE TEAM SECTION ════════════════ */}
        <motion.section className="team-members-section" variants={itemVariants}>
          {/* Section Divider Header */}
          <div className="team-section-header">
            <div className="team-header-tapered-line" />
            <div className="team-section-heading-box">
              <h2 className="team-section-title">Core Team</h2>
              <p className="team-section-subtitle">The minds behind Hubverse</p>
            </div>
            <div className="team-header-tapered-line right" />
          </div>

          {/* 4 Team Member Cards */}
          <div className="team-cards-grid">
            {teamMembers.map((member) => {
              const memberSocials = {
                ...member.socials,
                ...(member.email && !member.socials?.email ? { email: member.email } : {}),
              };

              return (
                <motion.div
                  key={member.name}
                  className="team-card"
                  variants={itemVariants}
                  whileHover={{ y: -6, transition: { duration: 0.25, ease: "easeOut" } }}
                >
                  {/* Avatar Ring */}
                  <div className="team-avatar-container">
                    <div className="team-avatar-ring">
                      {member.image ? (
                        <img
                          src={member.image}
                          alt={member.name}
                          className="team-avatar-img"
                        />
                      ) : (
                        <div className="team-avatar-placeholder">
                          <span className="team-placeholder-initials">{member.initials}</span>
                          <div className="team-placeholder-sheen" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Role Pill Badge */}
                  <div className="team-role-badge">
                    <span>{member.badge}</span>
                  </div>

                  {/* Name */}
                  <h3 className="team-member-name">{member.name}</h3>

                  {/* Factual Role Tagline with subtle Sparkle */}
                  <div className="team-member-role-tag">
                    <span className="team-role-sparkle">✦</span>
                    <span className="team-role-text">{member.role}</span>
                  </div>

                  {/* Socials Row (LinkedIn, Email, and extensible for others) */}
                  <div className="team-socials-row">
                    {Object.entries(memberSocials).map(([network, url]) =>
                      renderSocialIcon(network, url)
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* ════════════════ QUOTE SECTION ════════════════ */}
        <motion.section className="team-quote-section" variants={itemVariants}>
          <div className="team-quote-card">
            <div className="team-quote-icon-box">
              <Quote size={26} className="team-quote-icon" />
            </div>
            <div className="team-quote-content">
              <p className="team-quote-text">
                “Great things in business are never done by one person. They’re done
                by a team of people.”
              </p>
              <span className="team-quote-author">— Steve Jobs</span>
            </div>
          </div>
        </motion.section>

        {/* ════════════════ FOOTER ════════════════ */}
        <footer className="team-footer">
          <div className="team-footer-divider" />
          <div className="team-footer-content">
            <p>© {new Date().getFullYear()} Hubverse. Elevating campus experiences.</p>
            <div className="team-footer-links">
              <Link to="/privacy-policy">Privacy</Link>
              <span>•</span>
              <Link to="/terms">Terms</Link>
              <span>•</span>
              <Link to="/contact-us">Contact</Link>
            </div>
          </div>
        </footer>
      </motion.div>
    </div>
  );
}
