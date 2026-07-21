import "./Footer.css";
import { motion } from "framer-motion";
import logo from "../../assets/Logo2.png";
import instaIcon from "../../assets/Insta.svg";
import linkIcon from "../../assets/Link.svg";
import twitterIcon from "../../assets/Twitter.svg";

import { useLocation } from "react-router-dom";

export default function Footer() {

  const location = useLocation();

  return (
    <motion.footer
      className="footer"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.5,
        ease: [0.22, 1, 0.36, 1]
      }}
      viewport={{ once: true }}
    >

      <div className="footer-container">

        <div className="footer-brand">

          <div className="footer-logo">
            <img src={logo} alt="Hubverse Logo"/>
            <span>HUBVERSE</span>
          </div>

          <p>
            The premier platform for
            <br/>
            managing hackathons , coding
            <br/>
            contests, and technical
            <br/>
            seminars with precision.
          </p>

        </div>

        <div className="footer-links">

          <div>
            <h4>PRODUCT</h4>
            <a href="/my-events">Events</a>
            <a href="/networking">Networking</a>
            <a href="/Profile">Growth</a>
            <a href="/Profile">Skills</a>
          </div>

          <div>
            <h4>NAVIGATION</h4>
            <a href="/">Home</a>
            <a href="/browse">Browse</a>
            <a href="/my-events">My Events</a>
            <a href="/networking">Networking</a>
          </div>

          <div>
            <h4>SUPPORT</h4>
            <a href="/contact-us">Contact</a>
            <a href="https://wa.me/918978121568" target="_blank" rel="noopener noreferrer">Contact Developers</a>
            <a href="/DailyEventFeedback">Feedback</a>
          </div>

        </div>

        <div className="socials">

          <a href="https://www.instagram.com/hubverse.in/" target="_blank" rel="noopener noreferrer">
            <img src={instaIcon} alt="Instagram"/>
          </a>

          <a href="https://www.linkedin.com/in/hubverse/" target="_blank" rel="noopener noreferrer">
            <img src={linkIcon} alt="LinkedIn"/>
          </a>

          <a href="https://twitter.com/hubverse" target="_blank" rel="noopener noreferrer">
            <img src={twitterIcon} alt="Twitter"/>
          </a>

        </div>

      </div>

      <div className="footer-divider"></div>

      <div className="footer-container footer-bottom">

        <span>© 2026 Hubverse. Built for Campus Excellence.</span>

        <div className="footer-bottom-links">

          <a
            href="/privacy-policy"
            className={location.pathname === "/privacy-policy" ? "active" : ""}
          >
            Privacy Policy
          </a>

          <a
            href="/terms-of-service"
            className={location.pathname === "/terms-of-service" ? "active" : ""}
          >
            Terms of Service
          </a>

          <a
            href="/refund-policy"
            className={location.pathname === "/refund-policy" ? "active" : ""}
          >
            Refunds
          </a>

        </div>

      </div>

    </motion.footer>
  );
}
