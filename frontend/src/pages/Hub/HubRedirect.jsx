import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc, increment, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase";
import logo from "../../assets/Fotter_logo.png";

function HubRedirect() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking'); // checking | invalid | text

  const [textContent, setTextContent] = useState('');

  useEffect(() => {
    let cancelled = false;

    const resolve = async () => {
      try {
        const ref = doc(db, "hubLinks", code);
        const snap = await getDoc(ref);

        if (!snap.exists() || snap.data().active === false) {
          if (!cancelled) setStatus('invalid');
          return;
        }

        const data = snap.data();

        // Fire-and-forget click tracking — don't block the redirect on it.
        updateDoc(ref, { clicks: increment(1), lastClickAt: serverTimestamp() }).catch(() => { });

        if (cancelled) return;

        // New Hub URL Shortener links: { type: 'url', longUrl }
        if (data.type === 'url' && data.longUrl) {
          window.location.replace(data.longUrl);
          return;
        }

        // New Hub QR Generator links: { type: 'qr', content }
        if (data.type === 'qr' && data.content) {
          const looksLikeUrl = /^https?:\/\//i.test(data.content) ||
            /^[\w-]+\.[a-z]{2,}(\/.*)?$/i.test(data.content.trim());
          if (looksLikeUrl) {
            const target = /^https?:\/\//i.test(data.content) ? data.content : `https://${data.content}`;
            window.location.replace(target);
          } else {
            setTextContent(data.content);
            setStatus('text');
          }
          return;
        }

        // Legacy event-based links: { eventId }
        if (data.eventId) {
          navigate(`/event/register?eventId=${data.eventId}`, { replace: true });
          return;
        }

        setStatus('invalid');
      } catch (err) {
        console.error("HubRedirect: failed to resolve code", err);
        if (!cancelled) setStatus('invalid');
      }
    };

    resolve();
    return () => { cancelled = true; };
  }, [code, navigate]);

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
      background: "#EAD9C5",
      fontFamily: "'Outfit', sans-serif",
      padding: "24px",
      textAlign: "center",
      boxSizing: "border-box",
    }}>
      <div style={{
        width: "80px",
        height: "80px",
        background: "linear-gradient(135deg, #8B5E3C, #4A2C1A)",
        borderRadius: "22px",
        boxShadow: "0 20px 40px rgba(74, 44, 26, 0.2)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: "24px",
      }}>
        <img src={logo} alt="Hubverse" style={{ width: "40px", height: "40px" }} />
      </div>

      {status === 'checking' && (
        <p style={{
          color: "#4A2C1A",
          fontWeight: 700,
          fontSize: "14px",
          letterSpacing: "2px",
          textTransform: "uppercase",
          margin: 0,
        }}>
          Taking you there…
        </p>
      )}

      {status === 'text' && (
        <>
          <p style={{ color: "#4A2C1A", fontWeight: 700, fontSize: "18px", margin: "0 0 8px 0" }}>
            Shared content
          </p>
          <p style={{
            color: "rgba(74,44,26,0.85)",
            fontSize: "15px",
            margin: "0 0 20px 0",
            maxWidth: "420px",
            wordBreak: "break-word",
            background: "rgba(255,255,255,0.6)",
            borderRadius: "12px",
            padding: "16px 20px",
          }}>
            {textContent}
          </p>
          <button
            onClick={() => navigate('/browse')}
            style={{
              height: "44px",
              padding: "0 24px",
              borderRadius: "12px",
              border: "none",
              background: "#8B5A2B",
              color: "#fff",
              fontWeight: 600,
              fontSize: "14px",
              fontFamily: "'Outfit', sans-serif",
              cursor: "pointer",
            }}
          >
            Browse Events
          </button>
        </>
      )}

      {status === 'invalid' && (
        <>
          <p style={{ color: "#4A2C1A", fontWeight: 700, fontSize: "18px", margin: "0 0 8px 0" }}>
            This link isn't valid anymore
          </p>
          <p style={{ color: "rgba(74,44,26,0.6)", fontSize: "14px", margin: "0 0 20px 0", maxWidth: "320px" }}>
            It may have been disabled or removed. Browse current events instead.
          </p>
          <button
            onClick={() => navigate('/browse')}
            style={{
              height: "44px",
              padding: "0 24px",
              borderRadius: "12px",
              border: "none",
              background: "#8B5A2B",
              color: "#fff",
              fontWeight: 600,
              fontSize: "14px",
              fontFamily: "'Outfit', sans-serif",
              cursor: "pointer",
            }}
          >
            Browse Events
          </button>
        </>
      )}
    </div>
  );
}

export default HubRedirect;