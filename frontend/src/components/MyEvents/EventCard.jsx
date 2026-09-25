import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clockIcon from "../../assets/clcok_myevents.svg";
import locationIcon from "../../assets/location_myevents.svg";
import locationCircleIcon from "../../assets/insidecirlce_presentevents.svg";
import calendarIcon from "../../assets/Cal_myevents.svg";
import notificationIcon from "../../assets/notification_myevents.svg";
import bookmarkIcon from "../../assets/bookmark.svg";
import infoIcon from "../../assets/material-symbols_info-outline-rounded.svg";

import { generateInvoice } from '../../utils/InvoiceGenerator';

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1503428593586-e225b39bddfe";

const EventCard = ({ event, onViewQr, onFeedback }) => {
  const navigate = useNavigate();
  const [isQrHovered, setIsQrHovered] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  
  const isMissingAnswers = event.customQuestions?.length > 0 && 
    (!event.registration_data || Object.keys(event.registration_data).length === 0);

  const isPendingApproval = event.status === 'pending_approval' || event.approvalStatus === 'pending' || (event.status === 'pending' && event.approvalRequired);
  const isRejected = event.status === 'rejected' || event.approvalStatus === 'rejected';
  const isQrDisabled = (event.qrScanning === false || event.qrScanningEnabled === false || event.enableQrScanning === false);

  
  const handleBell = () => {
    setBellRinging(true);
    setTimeout(() => setBellRinging(false), 700);
  };

  const handleInvoice = (e) => {
    e.stopPropagation();
    // Prepare registration object for generator
    const registration = {
      id: event.reg_id,
      name: localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")).name : "Member",
      email: localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")).email : "",
      registration_data: event.registration_data,
      paid: event.paid,
      finalPrice: event.finalPrice,
      paymentId: event.paymentId,
      membershipType: event.membershipType
    };
    generateInvoice(registration, event);
  };

  const handleCalendarSync = (e) => {
    e.stopPropagation();
    
    const formatDate = (date) => {
      const d = date?.toDate ? date.toDate() : (date?.seconds ? new Date(date.seconds * 1000) : new Date(date));
      return d.toISOString().replace(/-|:|\.\d+/g, '');
    };

    const start = formatDate(event.date);
    const end = event.end_date ? formatDate(event.end_date) : formatDate(new Date(new Date(event.date?.toDate ? event.date.toDate() : event.date).getTime() + 2 * 60 * 60 * 1000)); // Default 2h

    const title = encodeURIComponent(event.name);
    const location = encodeURIComponent(event.googleMapsLink || event.location);
    const details = encodeURIComponent(`Hubverse Event: ${event.name}. \nView details at: https://hubverse-8d4e2.web.app/event/register?event=${event.id}${event.googleMapsLink ? `\n\nNavigate to Venue: ${event.googleMapsLink}` : ''}`);

    const gCalUrl = `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${location}&dates=${start}/${end}`;
    
    window.open(gCalUrl, '_blank');
  };

  return (
    <div
      className="event-row-card"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();

        document.documentElement.style.setProperty("--cx", `${rect.left + rect.width / 2}px`);
        document.documentElement.style.setProperty("--cy", `${rect.top + rect.height / 2}px`);
      }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;

        e.currentTarget.style.setProperty("--x", `${x}%`);
        e.currentTarget.style.setProperty("--y", `${y}%`);
      }}
    >
      {/* ── Thumbnail ── */}
      <div className="event-thumbnail-wrapper">
        <img 
          src={event.image || FALLBACK_IMAGE} 
          alt={event.name} 
          className="event-thumbnail" 
          onError={(e) => {
            e.target.onerror = null; // Prevent infinite loop
            e.target.src = FALLBACK_IMAGE;
          }}
        />

        {/* Bookmark */}
        <div
          className="bookmark-icon-wrapper"
          onClick={() => setBookmarked(b => !b)}
          style={{ cursor: 'pointer' }}
        >
          <img
            src={bookmarkIcon}
            alt="bookmark"
            width="22"
            height="22"
            style={{
              filter: bookmarked
                ? 'invert(60%) sepia(80%) saturate(500%) hue-rotate(10deg)'
                : 'invert(1)',
              transition: 'filter 0.25s ease, transform 0.2s ease',
              transform: bookmarked ? 'scale(1.2)' : 'scale(1)',
            }}
          />
        </div>
      </div>

      {/* ── Main Info ── */}
      <div className="event-main-info">

        {/* Bell */}
        <div
          className="notif-bell-icon"
          onClick={handleBell}
          style={{
            animation: bellRinging ? 'bellRing 0.6s ease' : 'none',
          }}
        >
          <img src={notificationIcon} alt="notification" width="23" height="25" />
        </div>

        <h2 className="event-row-name">{event.name}</h2>

        <div className="event-meta-grid">
          <div className="meta-item">
            <img src={calendarIcon} alt="date" width="18" height="18" />
            {(() => {
              const d = event.date?.toDate ? event.date.toDate() : (event.date?.seconds ? new Date(event.date.seconds * 1000) : new Date(event.date));
              return d.toLocaleDateString("en-US", {
                month: "short", day: "numeric", year: "numeric"
              });
            })()}
          </div>
          <div className="meta-item">
            <img src={clockIcon} alt="time" width="18" height="18" />
            {(() => {
              const d = event.date?.toDate ? event.date.toDate() : (event.date?.seconds ? new Date(event.date.seconds * 1000) : new Date(event.date));
              return d.toLocaleTimeString("en-US", {
                hour: "2-digit", minute: "2-digit"
              });
            })()}
          </div>
          <div 
            className={`meta-item ${ (event.googleMapsLink || ((event.location || event.venue) && (event.location || event.venue) !== "TBD" && (event.location || event.venue) !== "Venue TBD")) ? "location-link-active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              const targetLoc = event.location || event.venue;
              if (event.googleMapsLink) {
                window.open(event.googleMapsLink, '_blank');
              } else if (targetLoc && targetLoc !== "TBD" && targetLoc !== "Venue TBD" && targetLoc !== "Online") {
                window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(targetLoc)}`, '_blank');
              }
            }}
          >
            <div className="location-wrapper">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
            </div>
            {event.location || event.venue || (event.isOnline ? "Online" : "Venue TBD")}
          </div>
        </div>

        <div className="event-card-actions">
          {isPendingApproval ? (
            <button
              className="btn-view-qr"
              disabled
              style={{
                background: 'rgba(245, 158, 11, 0.15)',
                color: '#D97706',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                cursor: 'not-allowed',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title="Your registration request is pending host approval"
            >
              <span>⏳</span>
              Pending Approval
            </button>
          ) : isRejected ? (
            <button
              className="btn-view-qr"
              disabled
              style={{
                background: 'rgba(239, 68, 68, 0.12)',
                color: '#EF4444',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                cursor: 'not-allowed',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title="Registration request was not accepted"
            >
              <span>❌</span>
              Request Rejected
            </button>
          ) : (
            <button
              className="btn-view-qr"
              onMouseEnter={() => setIsQrHovered(true)}
              onMouseLeave={() => setIsQrHovered(false)}
              onClick={onViewQr}
              style={event.isOnline ? { background: '#2a1206', color: 'white', border: 'none' } : {}}
            >
              {event.isOnline ? (
                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '6px' }}>
                   <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                   <line x1="8" y1="21" x2="16" y2="21"></line>
                   <line x1="12" y1="17" x2="12" y2="21"></line>
                 </svg>
              ) : isQrDisabled ? (
                 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                   <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                   <path d="M13 5v2" />
                   <path d="M13 17v2" />
                   <path d="M13 11v2" />
                 </svg>
              ) : isQrHovered ? (
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15.9375 0.9375H5.9375C3.58083 0.9375 2.4025 0.937499 1.67083 1.67083C0.937499 2.40083 0.9375 3.57917 0.9375 5.9375M0.9375 10.5542V15.1675M5.9375 5.9375V8.4375C5.9375 10.8475 7.24417 10.9375 9.27083 10.9375C9.71286 10.9375 10.1368 11.1131 10.4493 11.4257C10.7619 11.7382 10.9375 12.1621 10.9375 12.6042M7.60417 15.9375H5.9375M10.9375 5.9375C13.2942 5.9375 14.4725 5.9375 15.2042 6.67083C15.9358 7.40417 15.9375 8.58417 15.9375 10.9442C15.9375 13.3042 15.9375 14.4858 15.2042 15.2192C14.6708 15.7525 13.8992 15.8992 12.6042 15.9375" stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
              )}
              {event.isOnline ? "Dashboard" : isQrDisabled ? "Entry Pass" : "View QR"}
            </button>
          )}

          {!isPendingApproval && !isRejected && (
            ((event.is_paid || event.isPaidEvent) && ((event.finalPrice && Number(event.finalPrice) > 0) || (event.price && Number(event.price) > 0) || (event.eventFee && Number(event.eventFee) > 0))) ||
            (event.finalPrice && Number(event.finalPrice) > 0) ||
            (Boolean(event.paymentId) && event.paymentId !== 'FREE_EVENT' && event.paymentId !== 'free')
          ) && (
            <button className="btn-event-details invoice-btn-card" onClick={handleInvoice}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 26" width="20" height="48" fill="none" stroke="rgb(39, 23, 14)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>Invoice
            </button>
          )}

          <button className="btn-event-details calendar-btn-card" onClick={handleCalendarSync}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgb(39, 23, 14)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
              <line x1="12" y1="14" x2="12" y2="20"></line>
              <line x1="9" y1="17" x2="15" y2="17"></line>
            </svg>
            Calendar
          </button>
          {/* Edited the Invoice and Calendar icon to match the current theme */}
          <button 
            className="btn-event-details"
            onClick={() => navigate(`/event/register?event=${event.id}&title=${encodeURIComponent(event.name)}`)}
          >
            <img src={infoIcon} alt="details" width="20" height="20" />
            Details
          </button>

        </div>

        {isPendingApproval && (
          <div style={{
            width: '100%',
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            color: '#92400E',
            fontSize: '12.5px',
            lineHeight: '1.5',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontSize: '16px' }}>⏳</span>
            <span>Registration request submitted. You will receive an email &amp; in-app notification once the organizer accepts your request.</span>
          </div>
        )}

        {isRejected && (
          <div style={{
            width: '100%',
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: '#991B1B',
            fontSize: '12.5px',
            lineHeight: '1.5',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontSize: '16px' }}>❌</span>
            <span>Your registration request was not accepted by the event organizer.</span>
          </div>
        )}

        {isMissingAnswers && (
          <div className="missing-answers-banner-wrapper" style={{ width: '100%', marginTop: '12px' }}>
            <button 
              className="missing-answers-btn"
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                color: 'white',
                fontWeight: '700',
                boxShadow: '0 4px 15px rgba(239, 68, 68, 0.4)',
                border: 'none',
                padding: '10px 16px',
                borderRadius: '10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px',
                transition: 'all 0.3s ease',
              }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/event/register?event=${event.id}`);
              }}
            >
              <span style={{ fontSize: '16px' }}>⚠️</span>
              Complete Ticket Form
            </button>
          </div>
        )}

          {/* 💬 DAILY FEEDBACK TRIGGER */}
          {(() => {
            const now = new Date();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const isFeedbackActive = event.feedback_config?.slots?.[today]?.enabled;
            if (!isFeedbackActive) return null;

            return (
              <div style={{ width: '100%', marginTop: '16px' }}>
                <button 
                  className="btn-event-details feedback-btn-card"
                  style={{ 
                    width: '100%',
                    height: '54px',
                    background: 'linear-gradient(135deg, #8B5A2B 0%, #2a1206 100%)', 
                    color: 'white',
                    fontWeight: '700',
                    boxShadow: '0 4px 15px rgba(42, 18, 6, 0.3)',
                    border: 'none',
                    letterSpacing: '0.5px'
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/feedback/${event.id}/${today}`);
                  }}
                >
                  <span style={{fontSize: '20px', marginRight: '4px'}}>💬</span>
                  Give Feedback for Today
                </button>
              </div>
            );
          })()}
      </div>
    </div>
  );
};

export default EventCard;