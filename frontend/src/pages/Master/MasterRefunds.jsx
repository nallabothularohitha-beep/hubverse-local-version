import React, { useState, useEffect } from 'react';
import { db } from '../../config/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, getDoc, getDocs } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton from '../../components/Common/Skeleton';
import './MasterRefunds.css';
import DataCipher from '../../utils/DataCipher';

const MasterRefunds = () => {
    const [loading, setLoading] = useState(true);
    const [refunds, setRefunds] = useState([]);
    const [filter, setFilter] = useState('requested'); // requested, approved, settled

    useEffect(() => {
        setLoading(true);
        const q = query(
            collection(db, "refunds"),
            where("status", "==", filter)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setRefunds(data.sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds));
            setLoading(false);
        }, (error) => {
            console.error("Refunds Listener Error:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [filter]);

    const handleReconcileAll = async () => {
        setLoading(true);
        try {
            console.log("🚀 Starting Bulk Reconciliation...");
            const { verifyPayment } = await import('../../services/PaymentService'); // Conceptual check
            
            // For now, we'll iterate and trigger the 'Healing' logic for each
            let reconciledCount = 0;
            for (const refund of refunds) {
                if (!refund.registrationId || refund.orderId === 'N/A') {
                    await handleUpdateStatus(refund.id, refund.status); // Trigger lookup logic
                    reconciledCount++;
                }
            }
            alert(`Audit complete! Reconciled ${reconciledCount} records.`);
        } catch (err) {
            console.error("Bulk Sync Failed:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatus = async (refundId, newStatus) => {
        try {
            const refundRef = doc(db, "refunds", refundId);
            const refundSnap = await getDoc(refundRef);
            const refundData = refundSnap.data();

            await updateDoc(refundRef, { 
                status: newStatus,
                updatedAt: serverTimestamp() 
            });

            // 🔍 DEEP LOOKUP: Resolve registration ID for legacy docs
            let regId = refundData.registrationId;
            if (!regId && refundData.eventId) {
                console.log("Deep Lookup initiated for:", refundData.participantEmail);
                
                // Try 1: Try searching by userUid
                if (refundData.userUid) {
                    const qUid = query(collection(db, "registrations"), where("eventId", "==", refundData.eventId), where("uid", "==", refundData.userUid));
                    const snapUid = await getDocs(qUid);
                    if (!snapUid.empty) regId = snapUid.docs[0].id;
                }

                // Try 2: Fallback to Payment ID (BEST for legacy/manual matching)
                if (!regId && refundData.paymentId && refundData.paymentId !== 'N/A') {
                    const qPay = query(collection(db, "registrations"), 
                        where("eventId", "==", refundData.eventId), 
                        where("paymentId", "==", refundData.paymentId)
                    );
                    const snapPay = await getDocs(qPay);
                    if (!snapPay.empty) regId = snapPay.docs[0].id;
                }

                // Try 2.5: Search by Order ID (Strongest for Pending items)
                if (!regId && refundData.orderId && refundData.orderId !== 'N/A') {
                    const qOrd = query(collection(db, "registrations"), 
                        where("eventId", "==", refundData.eventId), 
                        where("orderId", "==", refundData.orderId)
                    );
                    const snapOrd = await getDocs(qOrd);
                    if (!snapOrd.empty) regId = snapOrd.docs[0].id;
                }

                // Try 3: Fallback to Encrypted Email
                if (!regId && refundData.participantEmail) {
                    const encEmail = DataCipher.encrypt(refundData.participantEmail.trim().toLowerCase());
                    const qEmail = query(collection(db, "registrations"), 
                        where("eventId", "==", refundData.eventId), 
                        where("email", "==", encEmail)
                    );
                    const snapEmail = await getDocs(qEmail);
                    if (!snapEmail.empty) regId = snapEmail.docs[0].id;
                }

                if (regId) {
                    console.log("Registration resolved:", regId);
                    const regDoc = await getDoc(doc(db, "registrations", regId));
                    if (regDoc.exists()) {
                        const regData = regDoc.data();
                        // Auto-heal the refund doc with missing identifiers
                        await updateDoc(refundRef, { 
                            registrationId: regId,
                            paymentId: regData.paymentId || 'N/A',
                            orderId: regData.orderId || 'N/A'
                        });
                    }
                }
            }

            // Update registration status based on stage
            if (regId) {
                const regRef = doc(db, "registrations", regId);
                if (newStatus === 'approved') {
                    await updateDoc(regRef, { status: 'refund_approved' });
                } else if (newStatus === 'settled') {
                    await updateDoc(regRef, { status: 'refunded' });
                }
            }

            // 🔔 NOTIFICATION SYSTEM (Using native Announcements collection)
            if (newStatus === 'settled') {
                // 1. Notify the Host (Admin)
                await addDoc(collection(db, "announcements"), {
                    targetUid: refundData.requestedBy,
                    title: "Refund Settled ✅",
                    body: `The refund request for ${refundData.participantName} has been settled by Master.`,
                    type: "targeted",
                    visualType: "success",
                    timestamp: serverTimestamp()
                });

                // 2. Notify the User (Participant)
                if (refundData.userUid) {
                    await addDoc(collection(db, "announcements"), {
                        targetUid: refundData.userUid,
                        title: "Refund Processed 💸",
                        body: `Your refund for ${refundData.eventTitle} has been successfully settled.`,
                        type: "targeted",
                        visualType: "success",
                        timestamp: serverTimestamp()
                    });
                }

            }

            alert(`Refund marked as ${newStatus}!`);
        } catch (error) {
            console.error("Error updating refund:", error);
            alert("Failed to update refund status.");
        }
    };

    return (
        <div className="master-refunds-container">
            <header className="master-header">
                <div className="header-content">
                    <h1>Refund Command Center</h1>
                    <p>Master Authority • Financial Settlements</p>
                </div>
                <div className="filter-tabs">
                    {['requested', 'settled'].map(s => (
                        <button 
                            key={s} 
                            className={filter === s ? 'active' : ''} 
                            onClick={() => setFilter(s)}
                        >
                            {s.toUpperCase()}
                        </button>
                    ))}
                    <button 
                        className="test-notif-btn"
                        onClick={handleReconcileAll}
                        style={{ 
                            marginLeft: '10px', 
                            background: 'linear-gradient(135deg, #FF4D4D 0%, #C41E3A 100%)', 
                            color: 'white', 
                            border: 'none', 
                            padding: '12px 24px', 
                            borderRadius: '16px', 
                            fontSize: '11px', 
                            cursor: 'pointer', 
                            fontWeight: '800',
                            boxShadow: '0 8px 20px rgba(255, 77, 77, 0.2)',
                            textTransform: 'uppercase',
                            letterSpacing: '1px'
                        }}
                    >
                        AGGRESSIVE SYNC ⚡
                    </button>
                </div>
            </header>

            <main className="refunds-content">
                {loading ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <Skeleton type="table-row" />
                        <Skeleton type="table-row" />
                        <Skeleton type="table-row" />
                    </div>
                ) : refunds.length === 0 ? (
                    <div className="empty-state">
                        <p>No {filter} refunds found.</p>
                    </div>
                ) : (
                    <div className="refunds-table-wrapper">
                        <table className="refunds-table">
                            <thead>
                                <tr>
                                    <th>Participant</th>
                                    <th>Event</th>
                                    <th>Amount</th>
                                    <th>Payment Ref</th>
                                    <th>Order Ref</th>
                                    <th>Date Requested</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {refunds.map(refund => (
                                    <tr key={refund.id}>
                                        <td>
                                            <div className="user-info">
                                                <span className="name">{refund.participantName}</span>
                                                <span className="email">{refund.participantEmail}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="user-info">
                                                <span className="name">{refund.eventTitle}</span>
                                                <span className="email">{refund.eventId?.substring(0, 8)}...</span>
                                            </div>
                                        </td>
                                        <td className="amount">₹{refund.amount}</td>
                                        <td className="payment-id">
                                            <span>{refund.paymentId || 'N/A'}</span>
                                        </td>
                                        <td className="order-id">
                                            <span>{refund.orderId || 'N/A'}</span>
                                        </td>
                                        <td className="date">
                                            <div className="user-info">
                                                <span className="name">{refund.timestamp?.toDate().toLocaleDateString()}</span>
                                                <span className="email">{refund.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                {filter === 'requested' && (
                                                    <button className="approve-btn" onClick={() => handleUpdateStatus(refund.id, 'approved')}>Approve</button>
                                                )}
                                                {filter === 'approved' && (
                                                    <button className="settle-btn" onClick={() => handleUpdateStatus(refund.id, 'settled')}>Mark Settled</button>
                                                )}
                                                {filter === 'settled' && <span className="status-badge">Settled ✅</span>}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </main>
        </div>
    );
};

export default MasterRefunds;
