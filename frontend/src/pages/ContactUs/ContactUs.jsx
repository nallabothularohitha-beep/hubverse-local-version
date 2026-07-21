import React from 'react';
import '../RefundPolicy/RefundPolicy.css'; // Reuse legal styles
import { useNavigate } from 'react-router-dom';

const ContactUs = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-container">
      <div className="legal-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h1>Contact Us</h1>
      </div>

      <div className="legal-content">
        <section>
          <h2>Support Team</h2>
          <p>Have questions or need help with your event registration? Our team is here to assist you.</p>
        </section>

        <section>
          <h2>Email Support</h2>
          <p>General Inquiries: <strong>support@hubverse.in</strong></p>
          <p>Technical Support: <strong>support@hubverse.in</strong></p>
          <p>Legal & Compliance: <strong>support@hubverse.in</strong></p>
        </section>

        <section>
          <h2>Developer Support & Bug Reporting</h2>
          <p>Found a bug or want to contact the developers directly?</p>
          <p>
            <strong>Call or WhatsApp: </strong>
            <a href="https://wa.me/918978121568" target="_blank" rel="noopener noreferrer" style={{color: '#22c55e', textDecoration: 'none', fontWeight: '800'}}>
              +91 8978121568
            </a>
          </p>
        </section>

        <section>
          <h2>Business Address</h2>
          <p>Hubverse Technologies Private Limited</p>
          <p>123 Tech Hub, Silicon Valley Layout,</p>
          <p>Bengaluru, Karnataka 560102, India</p>
        </section>

        <section>
          <h2>Response Time</h2>
          <p>We aim to respond to all inquiries within 24-48 business hours.</p>
        </section>

        <div className="last-updated">Last Updated: April 30, 2026</div>
      </div>
    </div>
  );
};

export default ContactUs;
