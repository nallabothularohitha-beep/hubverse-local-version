import { getFunctions, httpsCallable } from "firebase/functions";

class DataCipher {
    static _cache = new Map();

    /**
     * Decrypts a token. Prioritizes local XOR for v2, falls back to Cloud for v1/v2-AES.
     * @returns {Promise<string>} Decrypted message
     */
    static async decrypt(token) {
        if (!token) return "";
        const tokenStr = String(token).trim();
        if (!tokenStr.startsWith("v1:") && !tokenStr.startsWith("v2:") && !tokenStr.startsWith("gAAAAA")) {
            return tokenStr;
        }
        
        // 🚀 Optimization: Return from cache
        if (this._cache.has(tokenStr)) return this._cache.get(tokenStr);

        // 🛡️ LOCAL DECRYPT (v2-XOR): Standard Hubverse Scramble
        if (tokenStr.startsWith("v2:") && !tokenStr.substring(3).includes(":")) {
            const decrypted = this.localDecrypt(tokenStr);
            if (decrypted && decrypted !== tokenStr && !decrypted.startsWith("v2:")) {
                this._cache.set(tokenStr, decrypted);
                return decrypted;
            }
        }

        // ☁️ CLOUD DECRYPT (v1 or v2-AES): High-Security Fallback
        try {
            const user = JSON.parse(localStorage.getItem("user") || "{}");
            const role = (user.role || "").toLowerCase();
            
            // 🛡️ SECURITY GATE: Admins/SuperAdmins/Masters/Hosts can call cloud decryption
            if (!['admin', 'superadmin', 'master', 'host', 'super_admin'].includes(role)) {
                if (tokenStr.startsWith("v2:")) {
                    const fallback = this.localDecrypt(tokenStr);
                    return fallback && !fallback.startsWith("v2:") ? fallback : "Secure Data";
                }
                return tokenStr; 
            }

            const functions = getFunctions();
            const decryptBatchFn = httpsCallable(functions, 'decryptBatch');
            const result = await decryptBatchFn({ tokens: [tokenStr] });
            
            const decrypted = result.data?.results?.[0] || tokenStr;
            this._cache.set(tokenStr, decrypted);
            return decrypted;
        } catch (err) {
            console.warn("Cloud Decryption Fallback:", err);
            const fallback = this.localDecrypt(tokenStr);
            return fallback && !fallback.startsWith("v2:") ? fallback : tokenStr;
        }
    }

    /**
     * Efficiently decrypts multiple tokens in one pass.
     */
    static async decryptBatch(tokens) {
        if (!tokens || tokens.length === 0) return [];
        
        const uncachedTokens = [];

        // 1. Resolve local tokens or cache first
        for (const t of tokens) {
            if (!t) continue;
            const tokenStr = String(t).trim();
            if (this._cache.has(tokenStr)) continue;

            if (tokenStr.startsWith("v2:") && !tokenStr.substring(3).includes(":")) {
                const dec = this.localDecrypt(tokenStr);
                if (dec && dec !== tokenStr && !dec.startsWith("v2:")) {
                    this._cache.set(tokenStr, dec);
                    continue;
                }
            }

            if (tokenStr.startsWith("v1:") || tokenStr.startsWith("v2:") || tokenStr.startsWith("gAAAAA")) {
                uncachedTokens.push(tokenStr);
            }
        }

        // 2. Batch decrypt remaining via Cloud Function
        if (uncachedTokens.length > 0) {
            try {
                const functions = getFunctions();
                const decryptBatchFn = httpsCallable(functions, 'decryptBatch');
                const result = await decryptBatchFn({ tokens: uncachedTokens });
                const results = result.data?.results || [];
                uncachedTokens.forEach((tok, idx) => {
                    if (results[idx] && results[idx] !== "N/A") {
                        this._cache.set(tok, results[idx]);
                    } else {
                        const localFall = this.localDecrypt(tok);
                        this._cache.set(tok, localFall && !localFall.startsWith("v2:") ? localFall : tok);
                    }
                });
            } catch (err) {
                console.warn("Cloud Batch Decryption Error:", err);
                uncachedTokens.forEach(tok => {
                    const localFall = this.localDecrypt(tok);
                    this._cache.set(tok, localFall && !localFall.startsWith("v2:") ? localFall : tok);
                });
            }
        }

        return tokens.map(t => {
            if (!t) return "";
            const tokenStr = String(t).trim();
            return this._cache.get(tokenStr) || this.localDecrypt(tokenStr) || tokenStr;
        });
    }

    /**
     * Inverse of the XOR scramble with UTF-8 support
     */
    static localDecrypt(token) {
        try {
            if (!token || typeof token !== "string" || !token.startsWith("v2:")) return token;
            const scrambled = token.substring(3);
            const decoded = atob(scrambled);
            const bytes = new Uint8Array(decoded.length);
            for (let i = 0; i < decoded.length; i++) {
                bytes[i] = decoded.charCodeAt(i) ^ 0x42;
            }
            let text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
            // Clean control/garbage characters if any
            text = text.replace(/[\x00-\x1F\x7F-\x9F\uFFFD]/g, "").trim();
            return text || token;
        } catch (e) {
            return token;
        }
    }

    static async encrypt(message) {
        if (!message) return "";
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(message);
            const bytes = Array.from(data).map(b => String.fromCharCode(b ^ 0x42)).join('');
            const scrambled = btoa(bytes);
            return `v2:${scrambled}`;
        } catch (err) {
            console.error("Local Encryption failed:", err.message);
            return message; 
        }
    }
}

export default DataCipher;
