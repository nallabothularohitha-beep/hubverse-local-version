import React, { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import html2canvas from 'html2canvas';
import hubLogo from '../../assets/Logo.png';
import './ShareModal.css';

const ShareModal = ({ isOpen, onClose, event, mode = 'qr' }) => {
    const qrRef = useRef(null);
    const [copied, setCopied] = useState(false);
    if (!isOpen || !event) return null;

    const eventId = event.id;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hubverse.in';
    const regUrl = `${origin}/event/register?event=${eventId}&v=17.5`;
    const fbUrl = `${origin}/feedback/${eventId}/day1`;

    const handleCopy = (urlToCopy) => {
        navigator.clipboard.writeText(urlToCopy || regUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownloadQR = async (fileNamePrefix = 'Hubverse_QR_') => {
        if (!qrRef.current) return;
        try {
            const canvas = await html2canvas(qrRef.current, {
                backgroundColor: '#FFFFFF',
                scale: 4,
                useCORS: true,
                allowTaint: true
            });
            const link = document.createElement('a');
            link.download = `${fileNamePrefix}${eventTitle.replace(/\s+/g, '_')}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (err) {
            alert("❌ QR Download failed.");
        }
    };

    // Check feedback enabled status
    const hasFeedback = (event.feedbackQuestions && event.feedbackQuestions.length > 0) || 
                        event.enableFeedback || 
                        event.isFeedbackEnabled || 
                        event.feedback_enabled;

    // Check sub-events status
    const subEventsList = event.subEvents || event.subEventIds || [];
    const hasSubEvents = subEventsList.length > 0 || event.hasSubEvents;

    const renderContent = () => {
        if (mode === 'link') {
            return (
                <>
                    <h3 className="qr-modal-title">Event Registration Link</h3>
                    <p className="qr-modal-description">Copy the link below to share with attendees.</p>
                    <div className="qr-link-container" style={{ marginBottom: '10px' }}>
                        <input 
                            id="share-link-input"
                            name="regUrl"
                            type="text" 
                            readOnly 
                            value={regUrl} 
                            className="qr-link-input" 
                            onClick={e => e.target.select()} 
                        />
                        <button onClick={() => handleCopy(regUrl)} className={`qr-copy-btn ${copied ? 'copied' : ''}`}>
                            {copied ? '✓ Copied' : 'Copy Link'}
                        </button>
                    </div>
                </>
            );
        }

        if (mode === 'feedback') {
            if (!hasFeedback) {
                return (
                    <>
                        <div className="share-modal-icon-empty">
                            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#8a7366" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                                <line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                        </div>
                        <h3 className="qr-modal-title">Feedback Not Enabled</h3>
                        <p className="qr-modal-description" style={{ marginBottom: '10px' }}>
                            Feedback questions have not been set up or enabled for this event. Please edit the event to enable feedback.
                        </p>
                    </>
                );
            }
            return (
                <>
                    <div ref={qrRef} className="qr-wrapper-prestige">
                        <QRCodeSVG 
                            value={fbUrl} 
                            size={210} 
                            level="H"
                            includeMargin={true}
                            imageSettings={{
                                src: hubLogo,
                                height: 38,
                                width: 38,
                                excavate: true,
                            }}
                        />
                    </div>
                    <h3 className="qr-modal-title">Event Feedback QR</h3>
                    <p className="qr-modal-description">Scan this QR code or use the link below to submit feedback.</p>
                    <div className="qr-link-container">
                        <input 
                            id="share-feedback-input"
                            name="fbUrl"
                            type="text" 
                            readOnly 
                            value={fbUrl} 
                            className="qr-link-input" 
                            onClick={e => e.target.select()} 
                        />
                        <button onClick={() => handleCopy(fbUrl)} className={`qr-copy-btn ${copied ? 'copied' : ''}`}>
                            {copied ? '✓ Copied' : 'Copy Link'}
                        </button>
                    </div>
                    <button onClick={() => handleDownloadQR('Hubverse_Feedback_QR_')} className="prestige-qr-download-btn">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        <span>Download QR</span>
                    </button>
                </>
            );
        }

        if (mode === 'sub') {
            if (!hasSubEvents) {
                return (
                    <>
                        <div className="share-modal-icon-empty">
                            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#8a7366" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>
                            </svg>
                        </div>
                        <h3 className="qr-modal-title">No Sub-Events Attached</h3>
                        <p className="qr-modal-description" style={{ marginBottom: '10px' }}>
                            There are no sub-events configured for this event. You can add sub-events in the event editor.
                        </p>
                    </>
                );
            }
            return (
                <>
                    <h3 className="qr-modal-title">Attached Sub-Events</h3>
                    <p className="qr-modal-description">This event includes {subEventsList.length} sub-event{subEventsList.length > 1 ? 's' : ''}.</p>
                    <div className="sub-events-list-prestige">
                        {subEventsList.map((item, idx) => {
                            const subTitle = typeof item === 'object' && item.title ? item.title : `Sub-Event ${idx + 1}`;
                            const subId = typeof item === 'object' && item.id ? item.id : (typeof item === 'string' ? item : null);
                            const subRegUrl = subId ? `${origin}/event/register?event=${subId}&v=17.5` : regUrl;
                            return (
                                <div key={subId || idx} className="sub-event-card-prestige">
                                    <span className="sub-event-title-prestige">{subTitle}</span>
                                    {subId && (
                                        <button onClick={() => handleCopy(subRegUrl)} className="qr-copy-btn" style={{ padding: '6px 12px', fontSize: '11px' }}>
                                            Copy Link
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </>
            );
        }

        // Default: mode === 'qr' || mode === 'registration'
        return (
            <>
                <div ref={qrRef} className="qr-wrapper-prestige">
                    <QRCodeSVG 
                        value={regUrl} 
                        size={210} 
                        level="H"
                        includeMargin={true}
                        imageSettings={{
                            src: hubLogo,
                            height: 38,
                            width: 38,
                            excavate: true,
                        }}
                    />
                </div>
                <h3 className="qr-modal-title">Event Registration QR</h3>
                <p className="qr-modal-description">Scan this QR code to register for the event.</p>
                <button onClick={() => handleDownloadQR('Hubverse_Reg_QR_')} className="prestige-qr-download-btn">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>Download QR</span>
                </button>
            </>
        );
    };

    return (
        <div className="share-modal-overlay" onClick={onClose}>
            <div className="share-modal-container prestige-theme qr-only-modal" onClick={e => e.stopPropagation()}>
                <button className="close-btn" onClick={onClose}>×</button>
                <div className="modal-scroll-area qr-only-scroll-area">
                    {renderContent()}
                </div>
            </div>
        </div>
    );
};

export default ShareModal;
