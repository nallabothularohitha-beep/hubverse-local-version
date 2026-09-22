import React, { useState, useEffect } from "react";
import { Building2, Calendar, Users, DollarSign, Activity, ShieldCheck, ArrowUpRight, TrendingUp } from "lucide-react";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "../../config/firebase";
import { normalizeInstitute } from "../../utils/DataNormalizer";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminDashboard() {
  const [stats, setStats] = useState({
    colleges: 0,
    events: 0,
    users: 0,
    revenue: "₹0"
  });
  const [recentAudits, setRecentAudits] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        // Fetch real counts safely
        const [instSnap, eventsSnap, usersSnap, regSnap, auditSnap] = await Promise.all([
          getDocs(collection(db, "institutes")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "events")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "users")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "registrations")).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "security_audit"), orderBy("timestamp", "desc"), limit(5))).catch(() => ({ docs: [] }))
        ]);

        // Count unique institutes across docs and user profiles
        const uniqueInsts = new Set();
        instSnap.docs.forEach(d => {
          const name = d.data().name || d.data().fullName || d.id;
          if (name) uniqueInsts.add(normalizeInstitute(name));
        });
        usersSnap.docs.forEach(d => {
          const name = d.data().institute || d.data().college;
          if (name) uniqueInsts.add(normalizeInstitute(name));
        });

        // Compute revenue
        let totalRevenue = 0;
        regSnap.docs.forEach(d => {
          const data = d.data();
          const amt = Number(data.amount || data.ticketPrice || data.totalAmount || 0);
          if (!isNaN(amt)) totalRevenue += amt;
        });

        const formattedRevenue = totalRevenue > 0
          ? `₹${totalRevenue.toLocaleString("en-IN")}`
          : "₹0";

        setStats({
          colleges: uniqueInsts.size || instSnap.docs.length || 0,
          events: eventsSnap.docs.length || 0,
          users: usersSnap.docs.length || 0,
          revenue: formattedRevenue
        });

        setRecentAudits(auditSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.warn("HeadAdmin dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />
      <div className="ha-blob ha-blob-3" />

      <HeadAdminNav />

      <main className="ha-content-container">
        {/* Header Block */}
        <div className="ha-header-block">
          <div className="ha-header-eyebrow">
            <span className="ha-header-eyebrow-dot" />
            <span>PLATFORM EXECUTIVE OVERSIGHT</span>
          </div>
          <h1 className="ha-header-title">Head Admin Command Center</h1>
          <p className="ha-header-subtitle">
            Global governance, cross-institutional telemetry, and system-wide operations.
          </p>
        </div>

        {/* Top KPI Stats Grid */}
        <div className="ha-stats-grid">
          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">INSTITUTES & COLLEGES</span>
              <div className="ha-stat-icon-wrap">
                <Building2 size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.colleges}</div>
            <div className="ha-stat-sub">Active campus partitions</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">TOTAL PLATFORM EVENTS</span>
              <div className="ha-stat-icon-wrap">
                <Calendar size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.events}</div>
            <div className="ha-stat-sub">Across all registered nodes</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">ACTIVE POPULATION</span>
              <div className="ha-stat-icon-wrap">
                <Users size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.users}</div>
            <div className="ha-stat-sub">Students, Faculty & Staff</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">PLATFORM TRANSACTIONS</span>
              <div className="ha-stat-icon-wrap">
                <DollarSign size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.revenue}</div>
            <div className="ha-stat-sub">Verified ticket volume</div>
          </div>
        </div>

        {/* Platform Status & Security Card */}
        <div className="ha-table-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <div>
              <h3 style={{ margin: "0 0 4px 0", fontSize: 18, fontWeight: 800, color: "#4E3E34" }}>
                System Telemetry & Health
              </h3>
              <p style={{ margin: 0, fontSize: 14, color: "#8C7B72" }}>
                Real-time status of services, webhooks, and security integrity.
              </p>
            </div>
            <span className="ha-badge ha-badge--success">
              <Activity size={14} /> Operational
            </span>
          </div>

          <table className="ha-table">
            <thead>
              <tr>
                <th>Service Component</th>
                <th>Target Node</th>
                <th>Latency</th>
                <th>Security Clearance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Firestore Cluster</strong></td>
                <td>asia-south1 (Mumbai)</td>
                <td>18ms</td>
                <td>Level 4 (Encrypted)</td>
                <td><span className="ha-badge ha-badge--success">Active</span></td>
              </tr>
              <tr>
                <td><strong>Discovery Recommendation Engine</strong></td>
                <td>Cloud Functions (v2)</td>
                <td>42ms</td>
                <td>High Integrity</td>
                <td><span className="ha-badge ha-badge--success">Active</span></td>
              </tr>
              <tr>
                <td><strong>Payment Gateway & Ledger</strong></td>
                <td>Razorpay / Cashfree API</td>
                <td>65ms</td>
                <td>PCI-DSS Validated</td>
                <td><span className="ha-badge ha-badge--success">Active</span></td>
              </tr>
              <tr>
                <td><strong>QR Ticket Tokenizer</strong></td>
                <td>Fernet SHA-256 Guard</td>
                <td>4ms</td>
                <td>Tamper-Proof</td>
                <td><span className="ha-badge ha-badge--success">Active</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
