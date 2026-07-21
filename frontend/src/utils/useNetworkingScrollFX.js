/**
 * useNetworkingScrollFX.js  v3.2
 * ─────────────────────────────────────────────────────────────────────────
 *
 * FIXES IN v3.2
 * ─────────────
 * 1. CARDS GONE ON TAB SWITCH → Effect 2 now accepts `activeTab` as a
 *    dependency. When the tab changes, ctx.revert() kills stale triggers,
 *    then a new RAF re-runs all reveals on the fresh DOM.
 *
 * 2. NO MORE OPACITY CONFLICT → CSS has zero opacity:0 on cards or
 *    reveal-sections. GSAP owns initial state via gsap.set() inline styles.
 *    clearProps removes ONLY "transform" — opacity stays at 1 permanently.
 *
 * 3. REVEAL-SECTION CSS GONE → The .reveal-section CSS class no longer
 *    sets opacity/transform. GSAP sets initial state itself via gsap.set().
 *
 * 4. TIGHT SMOOTH FLOW → power3/power4 easing, stagger 0.04–0.06s,
 *    no elastic/bounce, no blur. Everything feels intentional.
 *
 * RULES (unchanged)
 * ─────────────────
 * • No layout, grid, or spacing changes.
 * • CSS hover transforms are never overridden.
 * • All ScrollTriggers use once: true.
 * • Request cards (Framer Motion) are always skipped.
 * ─────────────────────────────────────────────────────────────────────────
 */

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const isInViewport = (el) => {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0;
};

/**
 * @param {React.RefObject} containerRef
 * @param {boolean}         ready       – true when data is loaded & DOM has cards
 * @param {string}          activeTab   – "explore" | "connections" | "requests"
 */
export function useNetworkingScrollFX(containerRef, ready, activeTab) {

  /* ── EFFECT 1: ONE-TIME PAGE INTRO ───────────────────────────────────
     Runs once on mount. Animates header, filter bar, tabs in sequence.   */
  useEffect(() => {
    let raf;
    let ctx;

    raf = requestAnimationFrame(() => {
      ctx = gsap.context(() => {
        gsap.timeline({ defaults: { ease: "power4.out" } })
          .fromTo(".networking-header",
            { opacity: 0, y: 36 },
            { opacity: 1, y: 0, duration: 0.85 }
          )
          .fromTo(".networking-header h1",
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.70 },
            "-=0.60"
          )
          .fromTo(".networking-subtitle",
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.60 },
            "-=0.45"
          )
          .fromTo(".networking-filter-bar",
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.60 },
            "-=0.40"
          )
          .fromTo(".networking-tabs",
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.50 },
            "-=0.34"
          );
      }, containerRef);
    });

    return () => {
      cancelAnimationFrame(raf);
      ctx?.revert();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps


  /* ── EFFECT 2: SCROLL REVEALS ────────────────────────────────────────
     Re-runs whenever `ready` becomes true OR `activeTab` changes.
     This ensures fresh reveals each time the user switches tabs.

     PATTERN (read before editing):
     ──────────────────────────────
     Step 1: gsap.set(el, { opacity: 0, y: N })
             Hides elements via inline style. CSS must NOT also have opacity:0.

     Step 2: gsap.to(el, { opacity: 1, y: 0, clearProps: "transform" })
             Animates in. clearProps removes ONLY transform so hover works.
             Opacity stays as inline 1 — never reverts.                   */
  useEffect(() => {
    if (!ready) return;

    let raf;
    let ctx;

    // Small delay lets React finish painting the new tab's DOM
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        ctx = gsap.context(() => {

          /* ── Header parallax ──────────────────────────────────── */
          ScrollTrigger.create({
            trigger: ".networking-header",
            start: "top top",
            end: "+=280",
            onUpdate(self) {
              gsap.set(".networking-header", {
                y: self.progress * -22,
                opacity: Math.max(0.5, 1 - self.progress * 0.5),
              });
            },
          });

          /* ── Section titles: slide from left ─────────────────── */
          containerRef.current?.querySelectorAll(".section-title").forEach((el) => {
            gsap.set(el, { opacity: 0, x: -20 });
            gsap.to(el, {
              opacity: 1, x: 0,
              duration: 0.65, ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: { trigger: el, start: "top 91%", once: true },
            });
          });

          /* ── Reveal sections ──────────────────────────────────── */
          containerRef.current?.querySelectorAll(".reveal-section").forEach((section) => {
            gsap.set(section, { opacity: 0, y: 48, scale: 0.98 });
            gsap.to(section, {
              opacity: 1, y: 0, scale: 1,
              duration: 0.90, ease: "power4.out",
              clearProps: "transform",
              scrollTrigger: { trigger: section, start: "top 86%", once: true },
            });
          });

          /* ── Regular member cards ─────────────────────────────── */
          containerRef.current?.querySelectorAll(".discovery-grid, .networking-grid").forEach((grid) => {
            const cards = Array.from(
              grid.querySelectorAll(
                ".other-member-card, .network-user-card:not(.speaker-card)"
              )
            );
            if (!cards.length) return;

            // Hide all first
            gsap.set(cards, { opacity: 0, y: 24 });

            const inView    = cards.filter(isInViewport);
            const offscreen = cards.filter((c) => !isInViewport(c));

            // Cards visible on load → immediate stagger
            if (inView.length) {
              gsap.to(inView, {
                opacity: 1, y: 0,
                duration: 0.60, ease: "power3.out",
                stagger: { amount: Math.min(inView.length * 0.055, 0.45), from: "start" },
                clearProps: "transform",
              });
            }

            // Cards below fold → per-card ScrollTrigger
            offscreen.forEach((card, i) => {
              gsap.to(card, {
                opacity: 1, y: 0,
                duration: 0.60, ease: "power3.out",
                delay: i * 0.028,
                clearProps: "transform",
                scrollTrigger: { trigger: card, start: "top 89%", once: true },
              });
            });
          });

          /* ── Speaker cards: slightly slower ──────────────────── */
          const speakers = Array.from(containerRef.current?.querySelectorAll(".speaker-card") || []);
          if (speakers.length) {
            gsap.set(speakers, { opacity: 0, y: 32 });

            const inViewS    = speakers.filter(isInViewport);
            const offscreenS = speakers.filter((c) => !isInViewport(c));

            if (inViewS.length) {
              gsap.to(inViewS, {
                opacity: 1, y: 0,
                duration: 0.80, ease: "power4.out",
                stagger: 0.055,
                clearProps: "transform",
              });
            }

            offscreenS.forEach((card) => {
              gsap.to(card, {
                opacity: 1, y: 0,
                duration: 0.80, ease: "power4.out",
                clearProps: "transform",
                scrollTrigger: { trigger: card, start: "top 88%", once: true },
              });
            });
          }

          /* ── Requests container ───────────────────────────────── */
          const reqContainer = containerRef.current?.querySelector(".requests-container");
          if (reqContainer) {
            gsap.set(reqContainer, { opacity: 0, y: 20 });
            gsap.to(reqContainer, {
              opacity: 1, y: 0,
              duration: 0.70, ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: { trigger: reqContainer, start: "top 88%", once: true },
            });

            containerRef.current?.querySelectorAll(".requests-section").forEach((section, i) => {
              gsap.set(section, { opacity: 0, y: 16 });
              gsap.to(section, {
                opacity: 1, y: 0,
                duration: 0.60, ease: "power3.out",
                delay: i * 0.10,
                clearProps: "transform",
                scrollTrigger: { trigger: section, start: "top 91%", once: true },
              });
            });
          }

          /* ── Empty states ─────────────────────────────────────── */
          containerRef.current?.querySelectorAll(".empty-state").forEach((el) => {
            gsap.set(el, { opacity: 0, y: 10 });
            gsap.to(el, {
              opacity: 1, y: 0,
              duration: 0.50, ease: "power2.out",
              clearProps: "transform",
              scrollTrigger: { trigger: el, start: "top 93%", once: true },
            });
          });

          /* ── Load More button ─────────────────────────────────── */
          const loadBtn = containerRef.current?.querySelector(".load-more-btn");
          if (loadBtn) {
            gsap.set(loadBtn, { opacity: 0, y: 14, scale: 0.95 });
            gsap.to(loadBtn, {
              opacity: 1, y: 0, scale: 1,
              duration: 0.52, ease: "back.out(1.3)",
              clearProps: "transform",
              scrollTrigger: { trigger: loadBtn, start: "top 94%", once: true },
            });
          }

          /* NOTE: .request-card-modern skipped — Framer Motion owns them */

          ScrollTrigger.refresh();

        }, containerRef);
      });
    }, 60); // 60ms lets React commit the new tab's DOM before GSAP measures

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      ctx?.revert();       // kills all triggers from this tab
    };

  }, [ready, activeTab]); // ← activeTab dependency is the key fix
}