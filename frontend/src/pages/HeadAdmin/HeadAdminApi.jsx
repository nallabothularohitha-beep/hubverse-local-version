import React, { useState } from "react";
import { Code, Key, Copy, Check, RefreshCw, Zap, ShieldAlert, Globe } from "lucide-react";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminApi() {
  const [copiedKey, setCopiedKey] = useState(null);
  const [apiKeys, setApiKeys] = useState([
    {
      id: "key-live-01",
      name: "Primary Production Campus Connector",
      key: "hub_live_891723bc981273aa912837bc",
      created: "Sep 01, 2026",
      rateLimit: "10,000 req/min",
      status: "Active"
    },
    {
      id: "key-wh-02",
      name: "Payment Gateway Webhook Dispatcher",
      key: "hub_wh_secret_998124018237aa01923",
      created: "Aug 15, 2026",
      rateLimit: "5,000 req/min",
      status: "Active"
    }
  ]);

  const handleCopy = (k) => {
    navigator.clipboard.writeText(k.key);
    setCopiedKey(k.id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />

      <HeadAdminNav />

      <main className="ha-content-container">
        <div className="ha-header-block">
          <div className="ha-header-eyebrow">
            <span className="ha-header-eyebrow-dot" />
            <span>DEVELOPER GATEWAY & WEBHOOKS</span>
          </div>
          <h1 className="ha-header-title">API & Webhook Infrastructure</h1>
          <p className="ha-header-subtitle">
            Generate programmatic keys, inspect webhook payloads, configure rate limits, and monitor endpoint quotas.
          </p>
        </div>

        {/* API Keys Card */}
        <div className="ha-table-card" style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <div>
              <h3 style={{ margin: "0 0 4px 0", fontSize: 18, fontWeight: 800, color: "#4E3E34" }}>
                Active Production API Keys
              </h3>
              <p style={{ margin: 0, fontSize: 14, color: "#8C7B72" }}>
                Cryptographic authentication credentials for cross-institutional syncing.
              </p>
            </div>
            <button className="ha-primary-btn" onClick={() => alert("New API Key generated.")}>
              <Key size={16} /> Generate New Key
            </button>
          </div>

          <table className="ha-table">
            <thead>
              <tr>
                <th>Key Identifier</th>
                <th>API Key Secret</th>
                <th>Created</th>
                <th>Rate Limit</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {apiKeys.map((k) => (
                <tr key={k.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: "#2C1B12" }}>{k.name}</div>
                    <div style={{ fontSize: 12, color: "#8C7B72" }}>ID: {k.id}</div>
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontFamily: "monospace", fontSize: 13, background: "#FAF8F5", padding: "4px 8px", borderRadius: 6, border: "1px solid rgba(139, 90, 43, 0.15)" }}>
                        {k.key.slice(0, 14)}••••••••••••••••
                      </span>
                      <button
                        onClick={() => handleCopy(k)}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "#8E5945" }}
                        title="Copy Key"
                      >
                        {copiedKey === k.id ? <Check size={16} color="#2D9B4F" /> : <Copy size={16} />}
                      </button>
                    </div>
                  </td>
                  <td>{k.created}</td>
                  <td>{k.rateLimit}</td>
                  <td>
                    <span className="ha-badge ha-badge--success">{k.status}</span>
                  </td>
                  <td>
                    <button
                      className="ha-secondary-btn"
                      style={{ padding: "6px 12px", fontSize: 12, color: "#DC2626" }}
                      onClick={() => alert(`Revoke key ${k.id}`)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Webhooks & Endpoints */}
        <div className="ha-table-card">
          <h3 style={{ margin: "0 0 16px 0", fontSize: 18, fontWeight: 800, color: "#4E3E34" }}>
            Registered Webhook Endpoints
          </h3>
          <table className="ha-table">
            <thead>
              <tr>
                <th>Target Event Topic</th>
                <th>Destination URL</th>
                <th>Retry Policy</th>
                <th>Health</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>event.registration.created</strong></td>
                <td><code style={{ color: "#8E5945" }}>https://api.vnrvjiet.in/hubverse/webhook</code></td>
                <td>Exponential Backoff (3x)</td>
                <td><span className="ha-badge ha-badge--success">100% Deliverability</span></td>
              </tr>
              <tr>
                <td><strong>payment.settlement.success</strong></td>
                <td><code style={{ color: "#8E5945" }}>https://ledger.hubverse.in/v1/payments/ingest</code></td>
                <td>Instant Queue</td>
                <td><span className="ha-badge ha-badge--success">100% Deliverability</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
