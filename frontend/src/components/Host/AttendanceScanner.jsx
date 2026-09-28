import React, { useState, useRef, useEffect } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import './AttendanceScanner.css';

const AttendanceScanner = ({ isOpen, onClose, onScanSuccess }) => {
    const [cameraError, setCameraError] = useState(null);
    const isProcessingRef = useRef(false);

    useEffect(() => {
        if (isOpen) {
            isProcessingRef.current = false;
            setCameraError(null);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleScan = (result) => {
        if (!result || isProcessingRef.current) return;
        
        let decodedText = null;
        if (typeof result === "string") {
            decodedText = result;
        } else if (Array.isArray(result) && result.length > 0) {
            decodedText = result[0]?.rawValue || result[0]?.text || (typeof result[0] === 'string' ? result[0] : null);
        } else if (typeof result === "object") {
            decodedText = result.rawValue || result.text || null;
        }

        if (decodedText) {
            isProcessingRef.current = true;
            console.log("QR Scan Success:", decodedText);
            onScanSuccess(decodedText);
            onClose();
        }
    };

    const handleError = (err) => {
        console.error("Camera Scan Error:", err);
        const errMsg = err?.message || String(err || "");
        if (errMsg.includes("Permission") || errMsg.includes("NotAllowedError") || errMsg.includes("denied")) {
            setCameraError("Camera permission denied. Please allow camera access in browser settings.");
        } else if (errMsg.includes("NotFoundError") || errMsg.includes("DevicesNotFoundError")) {
            setCameraError("No camera found on this device.");
        } else if (window.location.protocol === 'http:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
            setCameraError("Camera access requires HTTPS. Please access the application over a secure connection.");
        } else {
            setCameraError("Camera error: " + errMsg);
        }
    };

    return (
        <div className="attendance-scanner-overlay" onClick={onClose}>
            <div className="attendance-scanner-container" onClick={e => e.stopPropagation()}>
                <button className="close-btn" onClick={onClose}>×</button>
                
                <div className="scanner-header">
                    <h2>Live Ticket Scanner</h2>
                    <p>Point your camera at the student registration QR.</p>
                </div>

                {cameraError ? (
                    <div className="scanner-error-message" style={{
                        background: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        borderRadius: '16px',
                        padding: '20px',
                        color: '#991B1B',
                        fontSize: '14px',
                        textAlign: 'center',
                        margin: '20px 0'
                    }}>
                        <p style={{ fontWeight: 'bold', margin: '0 0 8px 0' }}>📷 Camera Unavailable</p>
                        <p style={{ margin: 0 }}>{cameraError}</p>
                    </div>
                ) : (
                    <div className="scanner-viewfinder">
                        <Scanner
                            onScan={handleScan}
                            onResult={handleScan}
                            onError={handleError}
                            constraints={{ facingMode: 'environment' }}
                            tracker={false}
                            components={{
                                audio: false, 
                                torch: false,
                                finder: false
                            }}
                            allowPause={true}
                            paused={!isOpen}
                        />
                        <div className="custom-qr-finder">
                            <div className="finder-corner top-left"></div>
                            <div className="finder-corner top-right"></div>
                            <div className="finder-corner bottom-left"></div>
                            <div className="finder-corner bottom-right"></div>
                            <div className="scan-line"></div>
                        </div>
                    </div>
                )}

                <div className="scanner-footer">
                    <div className="pulse-dot"></div>
                    <span>Scanning for registered participants...</span>
                </div>
            </div>
        </div>
    );
};

export default AttendanceScanner;
