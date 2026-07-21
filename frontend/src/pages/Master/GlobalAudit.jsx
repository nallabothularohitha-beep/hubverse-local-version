import React, { useState, useEffect } from 'react';
import { db } from '../../config/firebase';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { HiMagnifyingGlass, HiCurrencyRupee, HiCheckBadge, HiXCircle, HiClock } from "react-icons/hi2";
import Skeleton from '../../components/Common/Skeleton';
import './GlobalAudit.css';

const GlobalAudit = () => {
    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [stats, setStats] = useState({
        totalRevenue: 0,
        successCount: 0,
        failedCount: 0,
        successRate: 0
    });

    useEffect(() => {
        const q = query(collection(db, "payments"), orderBy("timestamp", "desc"), limit(200));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            setPayments(data);
            
            // Calculate Analytics
            const success = data.filter(p => p.status === 'SUCCESS');
            const failed = data.filter(p => p.status === 'FAILED');
            const totalRev = success.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
            
            setStats({
                totalRevenue: totalRev,
                successCount: success.length,
                failedCount: failed.length,
                successRate: data.length > 0 ? Math.round((success.length / data.length) * 100) : 0
            });
            
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const filteredPayments = payments.filter(p => {
        const matchesSearch = 
            p.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.userEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.orderId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.paymentId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.eventTitle?.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
        
        return matchesSearch && matchesStatus;
    });

    return (
        <div className="global-audit-container">
            <header className="master-header">
                <div className="header-content">
                    <h1>Global Audit Engine</h1>
                    <p>Financial Integrity • Real-time Transaction Stream</p>
                </div>
            </header>

            <div className="audit-stats-grid">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
                    <span className="label">Total Revenue</span>
                    <div className="value">₹{stats.totalRevenue.toLocaleString()}</div>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card">
                    <span className="label">Success Rate</span>
                    <div className="value">{stats.successRate}%</div>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="stat-card">
                    <span className="label">Captured Payments</span>
                    <div className="value">{stats.successCount}</div>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="stat-card">
                    <span className="label">Failed Attempts</span>
                    <div className="value" style={{ color: '#991B1B' }}>{stats.failedCount}</div>
                </motion.div>
            </div>

            <div className="audit-controls">
                <div className="search-wrapper">
                    <HiMagnifyingGlass className="search-icon" size={20} />
                    <input 
                        type="text" 
                        placeholder="Search Name, Email, or Order ID..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="filter-tabs">
                    {["ALL", "SUCCESS", "FAILED", "PENDING"].map(f => (
                        <button 
                            key={f} 
                            className={statusFilter === f ? 'active' : ''} 
                            onClick={() => setStatusFilter(f)}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </div>

            <main className="audit-table-wrapper">
                <table className="audit-table">
                    <thead>
                        <tr>
                            <th>Student</th>
                            <th>Event</th>
                            <th>Amount</th>
                            <th>Identifiers</th>
                            <th>Time</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        <AnimatePresence mode="popLayout">
                            {loading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={`skel-${i}`}>
                                        <td colSpan="6"><Skeleton type="table-row" /></td>
                                    </tr>
                                ))
                            ) : filteredPayments.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="empty-state">No transactions match your search.</td>
                                </tr>
                            ) : (
                                filteredPayments.map((p, idx) => (
                                    <motion.tr 
                                        key={p.id}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.03 }}
                                    >
                                        <td>
                                            <div className="user-info">
                                                <span className="name">{p.userName || "Unknown"}</span>
                                                <span className="email">{p.userEmail || "No Email"}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="user-info">
                                                <span className="name">{p.eventTitle}</span>
                                                <span className="email">{p.eventId?.substring(0, 8)}...</span>
                                            </div>
                                        </td>
                                        <td className="amount">₹{p.amount}</td>
                                        <td>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                <span className="id-badge">ORD: {p.orderId || "N/A"}</span>
                                                <span className="id-badge">PAY: {p.paymentId || "N/A"}</span>
                                            </div>
                                        </td>
                                        <td className="date">
                                            <div className="user-info">
                                                <span className="name">{p.timestamp?.toDate().toLocaleDateString()}</span>
                                                <span className="email">{p.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`status-indicator ${
                                                p.status === 'SUCCESS' ? 'status-success' : 
                                                p.status === 'FAILED' ? 'status-failed' : 'status-pending'
                                            }`}>
                                                {p.status === 'SUCCESS' && <HiCheckBadge style={{ marginRight: '5px' }} />}
                                                {p.status === 'FAILED' && <HiXCircle style={{ marginRight: '5px' }} />}
                                                {p.status === 'PENDING' && <HiClock style={{ marginRight: '5px' }} />}
                                                {p.status}
                                            </span>
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </AnimatePresence>
                    </tbody>
                </table>
            </main>
        </div>
    );
};

export default GlobalAudit;
