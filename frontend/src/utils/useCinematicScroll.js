/**
 * useCinematicScroll.js — Hubverse · GSAP Scroll Enhancement Layer
 *
 * Architecture:
 *  - GSAP + ScrollTrigger handles: hero parallax, hero content exit, poster vertical drift,
 *    main-content fade-in, scroll-progress bar.
 *  - The existing CSS scroll listener (useEffect #4 in EventRegistration.jsx) continues to
 *    own: section .active-step toggling + ticket-card transform.
 *  - No GSAP animation touches .section, .ticket-card transform, or any element already
 *    animated by framer-motion layoutId / initial/animate.
 *  - All GSAP effects use `clearProps: "none"` strategy — we only set opacity/y/scale,
 *    never override existing CSS transforms wholesale.
 */

import { useEffect } from "react";

export function useCinematicScroll(event) {
  useEffect(() => {
    if (!event) return;

    // ── Dynamically load GSAP from CDN (avoids bundler config changes) ──────
    const loadGSAP = async () => {
      if (window.__gsapCinematicLoaded) {
        initAnimations();
        return;
      }

      // Load GSAP core
      await injectScript("https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js");
      // Load ScrollTrigger plugin
      await injectScript("https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js");

      if (!window.gsap || !window.ScrollTrigger) return;

      window.gsap.registerPlugin(window.ScrollTrigger);
      window.__gsapCinematicLoaded = true;
      initAnimations();
    };

    const injectScript = (src) =>
      new Promise((resolve) => {
        if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = resolve; // graceful degradation
        document.head.appendChild(s);
      });

    // ── Main animation initialiser ───────────────────────────────────────────
    function initAnimations() {
      const { gsap, ScrollTrigger } = window;
      if (!gsap || !ScrollTrigger) return;

      // Kill any stale instances from a previous render
      ScrollTrigger.getAll().forEach(st => {
        if (st._cinematic) st.kill();
      });

      const killers = []; // collect all gsap tweens + STs for cleanup

      /* ── 1. HERO BACKGROUND BLOB — slow parallax ──────────────────────────
       *  The blob already has a CSS blobDrift animation controlling translateY(-50%) scale().
       *  We add a separate GSAP `y` that stacks on top via the CSS transform compose order.
       *  To avoid clobbering the CSS animation we animate a custom CSS var instead.
       */
      const heroSection = document.querySelector(".hero-section");
      const heroBgShape = document.querySelector(".hero-bg-shape");

      if (heroSection && heroBgShape) {
        // We DON'T use gsap.to(heroBgShape, {y:...}) because that would override
        // the CSS animation's translateY(-50%). Instead, we set a CSS variable
        // and read it in the stylesheet.
        const blobST = ScrollTrigger.create({
          trigger: heroSection,
          start: "top top",
          end: "bottom top",
          scrub: 1.8,
          onUpdate: (self) => {
            const progress = self.progress;
            // Move blob up by max 60px as user scrolls through hero
            heroBgShape.style.setProperty("--parallax-y", `${-progress * 60}px`);
          },
        });
        blobST._cinematic = true;
        killers.push(blobST);
      }

      /* ── 2. HERO CONTENT — subtle upward parallax on scroll ──────────────
       *  Targets the hero-left text block (badge, title, meta).
       *  framer-motion already handled the entrance; GSAP adds a gentle y-drift
       *  as the user scrolls past the hero. Opacity is intentionally NOT changed
       *  here — fading to 0.15 made text appear washed-out/unreadable.
       */
      const heroLeft = document.querySelector(".hero-left");
      if (heroLeft && heroSection) {
        const heroExitTween = gsap.to(heroLeft, {
          y: -30,
          ease: "none",
          scrollTrigger: {
            trigger: heroSection,
            start: "30% top",
            end: "bottom top",
            scrub: 1.4,
          },
        });
        // Tag the ST
        if (heroExitTween.scrollTrigger) {
          heroExitTween.scrollTrigger._cinematic = true;
          killers.push(heroExitTween.scrollTrigger);
        }
        killers.push(heroExitTween);
      }

      /* ── 3. POSTER — minimal vertical drift (no rotation) ────────────────
       *  The poster has: CSS cardFloat animation + JS onMouseMove 3D transform.
       *  We ONLY add a very subtle y-parallax via a CSS var to avoid conflicts.
       *  Important: we do NOT do gsap.to(posterContainer, {y:...}) because that
       *  would conflict with the onMouseMove handler resetting style.transform.
       */
      const posterWrapper = document.querySelector(".hero-right");
      if (posterWrapper && heroSection) {
        const posterST = ScrollTrigger.create({
          trigger: heroSection,
          start: "top top",
          end: "bottom top",
          scrub: 2.2,
          onUpdate: (self) => {
            const drift = self.progress * 28; // max 28px upward drift
            posterWrapper.style.setProperty("--poster-drift-y", `${-drift}px`);
          },
        });
        posterST._cinematic = true;
        killers.push(posterST);
      }

      /* ── 4. MAIN CONTENT WRAPPER — soft fade-in on enter ─────────────────
       *  A single, one-time reveal for the entire content block. Very subtle.
       *  Does NOT affect .section elements (those are owned by the CSS system).
       *  🛡️ SECURITY FIX: Skip opacity hiding on mobile/tablet to prevent "Beige Void"
       */
      const mainWrapper = document.querySelector(".main-content-wrapper");
      if (mainWrapper) {
        const isMobile = window.innerWidth < 1024;
        
        if (!isMobile) {
          // Set initial state only if not already active (respect CSS)
          gsap.set(mainWrapper, { opacity: 1, y: 0 }); // 🛡️ SECURITY FIX: Start visible to avoid "Void" hangs
          const mainTween = gsap.to(mainWrapper, {
            opacity: 1,
            y: 0,
            duration: 1.1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: mainWrapper,
              start: "top 90%",
              once: true,
            },
          });
          if (mainTween.scrollTrigger) {
            mainTween.scrollTrigger._cinematic = true;
            killers.push(mainTween.scrollTrigger);
          }
          killers.push(mainTween);
        } else {
          // Force reveal immediately on mobile
          gsap.set(mainWrapper, { opacity: 1, y: 0, clearProps: "all" });
        }
      }

      /* ── 5. ORGANIZER SECTION — gentle entrance ──────────────────────────
       *  The organizer card sits in the right column. Subtle scale + fade.
       */
      const organizerSection = document.querySelector(".organizer-section");
      if (organizerSection) {
        const isMobile = window.innerWidth < 1024;
        if (!isMobile) {
          gsap.set(organizerSection, { opacity: 1, y: 0, scale: 0.97 });
          const orgTween = gsap.to(organizerSection, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: {
              trigger: organizerSection,
              start: "top 88%",
              once: true,
            },
          });
          if (orgTween.scrollTrigger) {
            orgTween.scrollTrigger._cinematic = true;
            killers.push(orgTween.scrollTrigger);
          }
          killers.push(orgTween);
        } else {
          gsap.set(organizerSection, { opacity: 1, y: 0, scale: 1, clearProps: "all" });
        }
      }

      /* ── 6. SCHEDULE TIMELINE ITEMS — staggered reveal ──────────────────
       *  timeline-items are inside a .section which the CSS system reveals.
       *  We stagger the internal items after the section becomes active-step.
       *  We only set opacity + translateX, never y (to avoid layout shift).
       */
      const timelineItems = document.querySelectorAll(".timeline-item");
      if (timelineItems.length > 0) {
        const isMobile = window.innerWidth < 1024;
        if (!isMobile) {
          gsap.set(timelineItems, { opacity: 0, x: -16 });
          const tlTween = gsap.to(timelineItems, {
            opacity: 1,
            x: 0,
            duration: 0.55,
            stagger: 0.08,
            ease: "power2.out",
            scrollTrigger: {
              trigger: timelineItems[0].closest(".section"),
              start: "top 78%",
              once: true,
            },
          });
          if (tlTween.scrollTrigger) {
            tlTween.scrollTrigger._cinematic = true;
            killers.push(tlTween.scrollTrigger);
          }
          killers.push(tlTween);
        } else {
          gsap.set(timelineItems, { opacity: 1, x: 0, clearProps: "all" });
        }
      }

      /* ── 7. SCROLL PROGRESS BAR — enhanced via CSS var ──────────────────
       *  The existing JS scroll handler already updates .scroll-progress width.
       *  We just ensure smooth rendering via will-change. No duplication.
       */
      const progressBar = document.querySelector(".scroll-progress");
      if (progressBar) {
        progressBar.style.willChange = "width";
        progressBar.style.transition = "width 0.12s linear";
      }

      /* ── 8. Refresh ScrollTrigger after layout settles ───────────────────*/
      const rafId = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      killers.push({ kill: () => cancelAnimationFrame(rafId) });

      // Store cleanup list
      heroSection && (heroSection.__cinematicKillers = killers);
    }

    // Slight delay to let React + framer-motion finish their entrance animations
    const timer = setTimeout(loadGSAP, 480);

    return () => {
      clearTimeout(timer);
      const heroSection = document.querySelector(".hero-section");
      if (heroSection?.__cinematicKillers) {
        heroSection.__cinematicKillers.forEach(k => {
          if (k && typeof k.kill === "function") k.kill();
        });
        delete heroSection.__cinematicKillers;
      }
      // Also clean up CSS vars
      const heroBgShape  = document.querySelector(".hero-bg-shape");
      const posterWrapper = document.querySelector(".hero-right");
      if (heroBgShape)   heroBgShape.style.removeProperty("--parallax-y");
      if (posterWrapper) posterWrapper.style.removeProperty("--poster-drift-y");

      if (window.ScrollTrigger) {
        window.ScrollTrigger.getAll()
          .filter(st => st._cinematic)
          .forEach(st => st.kill());
      }
    };
  }, [event]);
}
