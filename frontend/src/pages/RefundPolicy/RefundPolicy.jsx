import React from 'react';
import './RefundPolicy.css';
import { useNavigate } from 'react-router-dom';

const RefundPolicy = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-container">
      <div className="legal-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h1>Refund & Cancellation Policy</h1>
      </div>

      <div className="legal-content">
        <section>
          <h2>1. Cancellation Policy</h2>
          <p>At Hubverse, we understand that plans can change. For most events, cancellations are allowed up to 48 hours before the event start time. Specific event hosts may have stricter policies which will be clearly mentioned on the event registration page.</p>
        </section>

        <section>
          <h2>2. Refund Eligibility</h2>
          <p>Refunds are processed under the following circumstances:</p>
          <ul>
            <li>If an event is cancelled or postponed indefinitely by the organizer.</li>
            <li>If a technical error occurs during payment resulting in a double charge.</li>
            <li>If a cancellation request is made within the eligible timeframe (usually 48 hours prior to the event).</li>
          </ul>
        </section>

        <section>
          <h2>3. Non-Refundable Items</h2>
          <p>Please note that convenience fees, platform service charges, and taxes paid at the time of booking are generally non-refundable unless the event itself is cancelled by Hubverse or the organizer.</p>
        </section>

        <section>
          <h2>4. Refund Process</h2>
          <p>Once approved, refunds are processed back to the original payment method (Credit Card, Debit Card, UPI, or Wallet) within 5-7 business days, depending on your bank's processing time.</p>
        </section>

        <section>
          <h2>5. Contact Us</h2>
          <p>For any refund-related queries, please reach out to us at <strong>support@hubverse.in</strong> with your Transaction ID and Event Details.</p>
          <p>Alternatively, you can contact our support team via <strong>WhatsApp: </strong> 
            <a href="https://wa.me/918978121568" target="_blank" rel="noopener noreferrer" style={{color: '#16a34a', fontWeight: '700', textDecoration: 'none'}}>
              +91 8978121568
            </a>
          </p>
        </section>

        <div className="last-updated">Last Updated: April 30, 2026</div>
      </div>
    </div>
  );
};

export default RefundPolicy;
