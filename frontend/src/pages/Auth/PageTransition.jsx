/**
 * PageTransition.jsx
 */

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

/* ── hook ─────────────────────────────────────────────────── */
export function usePageTransition() {
  const [active, setActive] = useState(false);
  const navigateFnRef = useRef(null);

  const triggerTransition = useCallback((navigateFn) => {
    return new Promise((resolve) => {
      navigateFnRef.current = navigateFn;
      setActive(true);
      // Navigate at peak of ripple (halfway through expand)
      setTimeout(() => {
        navigateFn();
        resolve();
      }, 480);
      // Clean up overlay after nav
      setTimeout(() => setActive(false), 900);
    });
  }, []);

  const TransitionOverlay = useCallback(() => (
    <AnimatePresence>
      {active && (
        <motion.div
          key="page-transition"
          initial={{ scale: 0, opacity: 1 }}
          animate={{ scale: 8, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            scale:   { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.3,  delay: 0.55 },
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            pointerEvents: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Ripple circle */}
          <div
            style={{
              width: "100vmax",
              height: "100vmax",
              borderRadius: "50%",
              background: "radial-gradient(circle, #8b5e3c 0%, #4a2c1a 100%)",
              boxShadow: "0 0 120px 60px rgba(139,94,60,0.35)",
              transformOrigin: "center center",
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  ), [active]);

  return { triggerTransition, TransitionOverlay };
}
