import { getFunctions, httpsCallable } from "firebase/functions";

class DataCipher {
    static _cache = new Map();

    /**
     * Decrypts a token. Prioritizes local XOR for v2, falls back to Cloud for v1/v2-AES.
     * @returns {Promise<string>} Decrypted message
     */
    static async decrypt(token) {
        if (!token) return "";
        const tokenStr = String(token);
        if (!tokenStr.startsWith("v1:") && !tokenStr.startsWith("v2:")) return token;
        
        // 🚀 Optimization: Return from cache
        if (this._cache.has(tokenStr)) return this._cache.get(tokenStr);

        // 🛡️ LOCAL DECRYPT (v2-XOR): Standard Hubverse Scramble
        // If it doesn't contain colons after the prefix, it's a local XOR
        if (tokenStr.startsWith("v2:") && !tokenStr.substring(3).includes(":")) {
            const decrypted = this.localDecrypt(tokenStr);
            this._cache.set(tokenStr, decrypted);
            return decrypted;
        }

        // ☁️ CLOUD DECRYPT (v1 or v2-AES): High-Security Fallback
        try {
            const user = JSON.parse(localStorage.getItem("user") || "{}");
            const role = (user.role || "").toLowerCase();
            
            // 🛡️ SECURITY GATE: Only Admins/Masters/Hosts/HeadAdmins/SuperAdmins can call cloud decryption
            if (!['admin', 'master', 'host', 'headadmin', 'superadmin'].includes(role)) {
                // For students, if local decrypt failed, we return a cleaned version 
                // to prevent raw hex strings from leaking in the UI
                if (tokenStr.startsWith("v2:")) return "Secure Data";
                return tokenStr; 
            }

            const functions = getFunctions();
            const decryptBatchFn = httpsCallable(functions, 'decryptBatch');
            const result = await decryptBatchFn({ tokens: [tokenStr] });
            
            const decrypted = result.data.results[0];
            this._cache.set(tokenStr, decrypted);
            return decrypted;
        } catch (err) {
            console.warn("Decryption Restricted.");
            return tokenStr.startsWith("v2:") ? "Secure Data" : tokenStr;
        }
    }

    /**
     * Efficiently decrypts multiple tokens.
     */
    static async decryptBatch(tokens) {
        if (!tokens || tokens.length === 0) return [];
        
        // Resolve locally if possible
        const resolved = await Promise.all(tokens.map(t => this.decrypt(t)));
        return resolved;
    }

    /**
     * Inverse of the XOR scramble
     */
    static localDecrypt(token) {
        try {
            if (!token.startsWith("v2:")) return token;
            const scrambled = token.substring(3);
            const decoded = atob(scrambled);
            const decrypted = Array.from(decoded)
                .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
                .join('');
            return decrypted;
        } catch (e) {
            return token;
        }
    }

    static async encrypt(message) {
        if (!message) return "";
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(message);
            const scrambled = btoa(Array.from(data).map(b => String.fromCharCode(b ^ 0x42)).join(''));
            return `v2:${scrambled}`;
        } catch (err) {
            console.error("Local Encryption failed:", err.message);
            return message; 
        }
    }
}

export default DataCipher;
