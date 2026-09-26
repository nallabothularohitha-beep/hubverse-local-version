import React, { useState, useEffect } from "react";
import { Code, Key, Copy, Check, RefreshCw, Zap, ShieldAlert, Globe } from "lucide-react";
import { collection, getDocs, query, orderBy, limit, addDoc, deleteDoc, doc, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import "./HeadAdmin.css";

export default function HeadAdminApi() {
  const [copiedKey, setCopiedKey] = useState(null);
  const [apiKeys, setApiKeys] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [keysSnap, webhooksSnap] = await Promise.all([
        getDocs(query(collection(db, "api_keys"), orderBy("created", "desc"), limit(20))).catch(() => ({ docs: [] })),
        getDocs(collection(db, "webhooks")).catch(() => ({ docs: [] }))
      ]);
      setApiKeys(keysSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setWebhooks(webhooksSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.warn("API page fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCopy = (k) => {
    navigator.clipboard.writeText(k.key);
    setCopiedKey(k.id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleGenerateKey = async () => {
    const name = prompt("Enter a name for this API key:");
    if (!name || !name.trim()) return;
    try {
      const randomKey = "hub_" + Array.from(crypto.getRandomValues(new Uint8Array(24)))
        .map(b => b.toString(16).padStart(2, "0")).join("");
      await addDoc(collection(db, "api_keys"), {
        name: name.trim(),
        key: randomKey,
        rateLimit: "10,000 req/min",
        status: "Active",
        created: serverTimestamp()
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to generate key:", err);
      alert("Failed to generate API key.");
    }
  };

  const handleRevokeKey = async (keyId) => {
    if (!window.confirm("Are you sure you want to revoke this API key? This action cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, "api_keys", keyId));
      await fetchData();
    } catch (err) {
      console.error("Failed to revoke key:", err);
      alert("Failed to revoke key.");
    }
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
            <button className="ha-primary-btn" onClick={handleGenerateKey}>
              <Key size={16} /> Generate New Key
            </button>
          </div>

          {loading ? (
            <div style={{ padding: "40px 20px", textAlign: "center", color: "#8C7B72", fontSize: 14 }}>
              Loading API keys...
            </div>
          ) : apiKeys.length === 0 ? (
            <div style={{ padding: "50px 20px", textAlign: "center" }}>
              <Key size={36} color="#8E5945" style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0, fontWeight: 700, color: "#2C1B12", fontSize: 16 }}>No API keys generated yet</p>
              <p style={{ margin: "6px 0 0", color: "#8C7B72", fontSize: 13 }}>
                Click "Generate New Key" to create your first production API key.
              </p>
            </div>
          ) : (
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
                        {(k.key || "").slice(0, 14)}••••••••••••••••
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
                  <td>{k.created?.toDate ? k.created.toDate().toLocaleDateString() : (k.created || "—")}</td>
                  <td>{k.rateLimit || "—"}</td>
                  <td>
                    <span className={`ha-badge ${k.status === "Active" ? "ha-badge--success" : "ha-badge--danger"}`}>
                      {k.status || "Active"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="ha-secondary-btn"
                      style={{ padding: "6px 12px", fontSize: 12, color: "#DC2626" }}
                      onClick={() => handleRevokeKey(k.id)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>

        {/* Webhooks & Endpoints */}
        <div className="ha-table-card">
          <h3 style={{ margin: "0 0 16px 0", fontSize: 18, fontWeight: 800, color: "#4E3E34" }}>
            Registered Webhook Endpoints
          </h3>

          {loading ? (
            <div style={{ padding: "40px 20px", textAlign: "center", color: "#8C7B72", fontSize: 14 }}>
              Loading webhooks...
            </div>
          ) : webhooks.length === 0 ? (
            <div style={{ padding: "50px 20px", textAlign: "center" }}>
              <Globe size={36} color="#8E5945" style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0, fontWeight: 700, color: "#2C1B12", fontSize: 16 }}>No webhooks registered yet</p>
              <p style={{ margin: "6px 0 0", color: "#8C7B72", fontSize: 13 }}>
                Webhook endpoints will appear here once configured.
              </p>
            </div>
          ) : (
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
              {webhooks.map((wh) => (
                <tr key={wh.id}>
                  <td><strong>{wh.topic || wh.event || "—"}</strong></td>
                  <td><code style={{ color: "#8E5945" }}>{wh.url || wh.destination || "—"}</code></td>
                  <td>{wh.retryPolicy || "Default"}</td>
                  <td>
                    <span className={`ha-badge ${wh.health === "Failed" ? "ha-badge--danger" : "ha-badge--success"}`}>
                      {wh.health || "Healthy"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      </main>
    </div>
  );
}
