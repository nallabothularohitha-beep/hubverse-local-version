import React from 'react';
import '../RefundPolicy/RefundPolicy.css'; // Reuse legal styles
import { useNavigate } from 'react-router-dom';

const ShippingPolicy = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-container">
      <div className="legal-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h1>Shipping & Delivery Policy</h1>
      </div>

      <div className="legal-content">
        <section>
          <h2>1. Digital Delivery</h2>
          <p>Hubverse provides an online platform for event discovery and ticketing. We do not ship physical products. All "deliveries" are performed electronically.</p>
        </section>

        <section>
          <h2>2. Ticket Delivery</h2>
          <p>Upon successful payment for an event registration, you will receive your ticket and confirmation details immediately via:</p>
          <ul>
            <li>Electronic confirmation on the Hubverse Web App.</li>
            <li>Confirmation email sent to your registered email address.</li>
            <li>QR Code ticket accessible in the "My Events" section of your profile.</li>
          </ul>
        </section>

        <section>
          <h2>3. Timeline</h2>
          <p>Confirmation is instantaneous. In some cases, it may take up to 30 minutes for the email server to deliver your confirmation. If you do not receive your ticket within 2 hours, please contact our support team.</p>
        </section>

        <section>
          <h2>4. International Bookings</h2>
          <p>As our services are digital, international users can book tickets from anywhere in the world. Delivery remains electronic via email and app.</p>
        </section>

        <div className="last-updated">Last Updated: April 30, 2026</div>
      </div>
    </div>
  );
};

export default ShippingPolicy;
