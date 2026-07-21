import { useEffect } from 'react';

/**
 * Utility to force-clear legacy caches during major database migrations.
 */
const useCachePurge = () => {
    useEffect(() => {
        const PURGE_VERSION = "2026_MAY_25_REGS_V3";
        const hasPurged = localStorage.getItem("purge_token") === PURGE_VERSION;

        if (!hasPurged) {
            console.warn("⚠️ Hubverse: Major Data Migration Detected. Flushing local caches...");
            
            // 1. Clear specific legacy keys
            Object.keys(localStorage).forEach(key => {
                if (key.includes('cache') || key.includes('browse_') || key.includes('home_')) {
                    localStorage.removeItem(key);
                }
            });

            localStorage.setItem("purge_token", PURGE_VERSION);
            console.log("✅ Cache Flush Complete. System Re-synchronized.");
            
            // 2. Force hard reload to ensure all assets are fresh
            window.location.reload(true);
        }
    }, []);
};

export default useCachePurge;
