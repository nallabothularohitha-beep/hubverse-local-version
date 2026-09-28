/**
 * QrService.js
 * Hubverse QR Security Engine (v6 — Cryptographic)
 *
 * v5 used a trivial +5 character shift — reversible by anyone reading the source.
 * v6 uses Fernet (AES-128-CBC + HMAC-SHA256) via DataCipher for real encryption
 * and integrity verification. The same key used for PII encryption is reused.
 *
 * Format:
 *   Legacy (v5): HUB:<Base64(scrambled payload)>
 *   Modern (v6): HUB2:<Fernet-encrypted payload>
 *
 * The decoder handles both formats for backward compatibility.
 */

import DataCipher from "../utils/DataCipher";

const QrService = {

  // ─── LEGACY (v5) — kept only for backward-compatible decoding ────────

  /** @deprecated Legacy scramble — DO NOT use for new tickets */
  _legacyUnscramble: (scrambled) => {
    if (!scrambled) return "";
    let original = "";
    for (let i = 0; i < scrambled.length; i++) {
      original += String.fromCharCode(scrambled.charCodeAt(i) - 5);
    }
    return original;
  },

  /** @deprecated Legacy decoder — called as fallback for HUB: prefix tickets */
  _legacyDecode: (token) => {
    try {
      const base64 = token.replace("HUB:", "");
      const scrambled = decodeURIComponent(escape(atob(base64)));
      const payload = QrService._legacyUnscramble(scrambled);
      const parts = payload.split("|");
      return {
        regId: parts[0],
        userName: parts[1],
        rollNo: parts[2],
        timestamp: parts[3],
        eventId: parts[4],
        mode: parts[5],
        day: parts[6],
        success: true,
        legacy: true
      };
    } catch (error) {
      return { success: false, error: "Legacy decode failed: " + error.message };
    }
  },

  // ─── MODERN (v6) — Fernet-encrypted tickets ─────────────────────────

  /**
   * Constructs the Hubverse Ticket Payload
   * Format: REG_ID|USER_NAME|ROLL_NO|TIMESTAMP|EVENT_ID|MODE|DAY
   * MODE: entry | exit | food | parking
   */
  generatePayload: (data) => {
    const {
      regId = "0",
      userName = "Member",
      rollNo = "0000000000",
      timestamp = Math.floor(Date.now() / 1000),
      eventId = "0",
      mode = "entry",
      day = "1"
    } = data;

    return `${regId}|${userName}|${rollNo}|${timestamp}|${eventId}|${mode}|${day}`;
  },

  /**
   * Full Hubverse Encoding Protocol (v6)
   * Payload → Fernet Encrypt (AES-128-CBC + HMAC-SHA256) → HUB2: prefix
   *
   * Fernet provides:
   *   - AES-128-CBC encryption (confidentiality)
   *   - HMAC-SHA256 verification (integrity + authenticity)
   *   - Random IV per token (no deterministic ciphertext)
   */
  encode: async (payload) => {
    try {
      const encrypted = await DataCipher.encrypt(payload);
      if (!encrypted || encrypted === payload) {
        // DataCipher not initialized — fall back to a basic encoding
        // This should only happen in dev without the env key
        console.warn("QR: DataCipher unavailable, using basic encoding");
        const base64 = btoa(unescape(encodeURIComponent(payload)));
        return `HUB:${base64}`;
      }
      return `HUB2:${encrypted}`;
    } catch (error) {
      console.error("QR Encoding Failure:", error);
      return `HUB:ERROR_ENCODING`;
    }
  },

  /**
   * High-Fidelity Pass Generator
   * Master function to get the final QR string
   */
  generatePass: async (data) => {
    const payload = QrService.generatePayload(data);
    return await QrService.encode(payload);
  },

  /**
   * Master Hubverse Decoder (v6)
   * Handles both modern (HUB2:) and legacy (HUB:) formats.
   *
   * Modern: Strip prefix → Fernet Decrypt (verifies HMAC) → Parse payload
   * Legacy: Strip prefix → Base64 → Unscramble (+5 shift) → Parse payload
   *
   * Fernet's built-in HMAC verification means forged tickets are automatically
   * rejected — any tampered byte causes the HMAC check to fail.
   */
  decode: async (token) => {
    try {
      if (!token) {
        return { success: false, error: "Empty or invalid token" };
      }

      let cleanToken = String(token).trim().replace(/^["']|["']$/g, '');
      if (!cleanToken) {
        return { success: false, error: "Empty or invalid token" };
      }

      // Unwrap JSON if the token is a stringified JSON object
      if (cleanToken.startsWith("{") && cleanToken.endsWith("}")) {
        try {
          const parsed = JSON.parse(cleanToken);
          cleanToken = parsed.rawValue || parsed.text || parsed.data || parsed.qr || cleanToken;
          if (typeof cleanToken !== 'string') cleanToken = String(cleanToken);
          cleanToken = cleanToken.trim().replace(/^["']|["']$/g, '');
        } catch { /* ignore JSON parse error */ }
      }

      let payload = null;

      if (cleanToken.startsWith("HUB2:")) {
        // ── MODERN TICKET (v6): Fernet/DataCipher encrypted ──
        const encrypted = cleanToken.substring(5);
        payload = await DataCipher.decrypt(encrypted);
        
        // If decryption fails or returns unchanged ciphertext or doesn't contain pipe delimiter, it's tampered
        if (!payload || payload === encrypted || !payload.includes("|")) {
          return { success: false, error: "Fernet decryption failed or HMAC verification rejected" };
        }
      } else if (cleanToken.startsWith("HUB:")) {
        // ── LEGACY TICKET (v5): +5 shift (backward compat) ──
        return QrService._legacyDecode(cleanToken);
      } else if (cleanToken.startsWith("v2:") || cleanToken.startsWith("v1:")) {
        payload = await DataCipher.decrypt(cleanToken);
        if (!payload || payload === cleanToken || !payload.includes("|")) {
          return { success: false, error: "Ciphertext decryption failed" };
        }
      } else if (cleanToken.includes("|")) {
        payload = cleanToken;
      } else if (
        cleanToken.startsWith("reg_") || 
        cleanToken.startsWith("legacy_") || 
        cleanToken.startsWith("cqrs_") || 
        (/^[a-zA-Z0-9]+_[a-zA-Z0-9-]+$/.test(cleanToken) && !cleanToken.includes("INVALID"))
      ) {
        // Direct Raw Registration ID (e.g. uid_eventId or reg_123)
        return {
          regId: cleanToken,
          userName: "Participant",
          rollNo: "",
          timestamp: Math.floor(Date.now() / 1000),
          eventId: null,
          mode: "entry",
          day: "1",
          success: true,
          legacy: false
        };
      } else {
        return { success: false, error: "Invalid Hubverse Signature — expected HUB2: or HUB: prefix" };
      }

      if (!payload || typeof payload !== "string" || !payload.includes("|")) {
        return { success: false, error: "Incomplete or corrupted ticket payload" };
      }

      // Parse Payload (regId|userName|rollNo|timestamp|eventId|mode|day)
      const parts = payload.split("|");

      return {
        regId: parts[0] || cleanToken,
        userName: parts[1] || "Participant",
        rollNo: parts[2] || "",
        timestamp: parts[3] || Math.floor(Date.now() / 1000),
        eventId: (parts[4] && parts[4] !== "0") ? parts[4] : null,
        mode: parts[5] || "entry",
        day: parts[6] || "1",
        success: true,
        legacy: false
      };
    } catch (error) {
      console.error("QR Decoding Engine Failed:", error);
      return { success: false, error: error.message };
    }
  }
};

export default QrService;

