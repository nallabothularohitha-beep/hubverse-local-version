import React from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import './AttendanceScanner.css';

const AttendanceScanner = ({ isOpen, onClose, onScanSuccess }) => {
    if (!isOpen) return null;

    const handleScan = (result) => {
        // Robust logic for @yudiel/react-qr-scanner v2.x
        console.log("Scanner Logic Triggered:", result);
        
        if (!result || result.length === 0) return;

        // Extracting rawValue (standard in v2.x)
        const decodedText = result[0]?.rawValue || result[0]?.text;

        if (decodedText) {
            console.log("QR Mastery Success:", decodedText);
            onScanSuccess(decodedText);
            onClose();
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

                <div className="scanner-viewfinder">
                    <Scanner
                        onScan={handleScan}
                        onResult={handleScan} // Double-mapping for version resilience
                        onError={(err) => console.log("Scan Context:", err)}
                        tracker={false} // DISABLING INTERNAL TRACKER TO FIX t2 TYPEERROR
                        components={{
                            audio: false, 
                            torch: false,
                            finder: false // USING OUR CUSTOM HIGH-FIDELITY FINDER INSTEAD
                        }}
                        allowPause={true}
                        paused={!isOpen}
                    />
                    {/* Custom High-Fidelity Finder Overlay (Zero-Conflict Engineering) */}
                    <div className="custom-qr-finder">
                        <div className="finder-corner top-left"></div>
                        <div className="finder-corner top-right"></div>
                        <div className="finder-corner bottom-left"></div>
                        <div className="finder-corner bottom-right"></div>
                        <div className="scan-line"></div>
                    </div>
                </div>

                <div className="scanner-footer">
                    <div className="pulse-dot"></div>
                    <span>Scanning for registered participants...</span>
                </div>
            </div>
        </div>
    );
};

export default AttendanceScanner;
