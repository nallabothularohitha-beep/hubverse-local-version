import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import './DiscoveryTour.css';

const DiscoveryTour = () => {
  const [currentStep, setCurrentStep] = useState(-1); // -1 is Welcome, 0+ are steps
  const [isVisible, setIsVisible] = useState(false);
  const location = useLocation();

  const TOUR_COMPLETED_KEY = 'hubverse_tour_v1_completed';

  const steps = [
    {
      target: '.navbar-logo',
      title: 'Welcome to Hubverse',
      content: 'Your gateway to the campus pulse. Discover, register, and connect in one place.',
      position: 'bottom'
    },
    {
      target: '.nav-actions .bell-icon',
      title: 'Live Updates',
      content: 'Get real-time notifications for event approvals, updates, and networking invites.',
      position: 'bottom'
    },
    {
      target: '.bottom-nav-item[data-name="Browse"], .nav-links a[href="/browse"]',
      title: 'Discover Events',
      content: 'Explore technical fests, cultural nights, and professional workshops curated for you.',
      position: 'top'
    },
    {
      target: '.bottom-nav-item[data-name="My Events"], .nav-links a[href="/my-events"]',
      title: 'Your Tickets',
      content: 'Access all your QR passes and registration details instantly, even offline.',
      position: 'top'
    },
    {
      target: '.bottom-nav-item[data-name="Profile"], .profile-icon-wrapper',
      title: 'Digital Identity',
      content: 'View your verified Hubverse Identity Pass and professional networking profile.',
      position: 'top'
    }
  ];

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const forceTour = searchParams.get('tour') === 'true';
    
    // Check if this is the very first time the user has logged in and completed setup
    const isFirstTimeLogin = sessionStorage.getItem('hubverse_first_login') === 'true';
    
    // 🔥 ROBUST CHECK: Always fetch fresh from storage
    const isCompleted = localStorage.getItem(TOUR_COMPLETED_KEY) === 'true';
    const isHomePage = location.pathname === '/' || location.pathname === '' || location.pathname === '/home';

    // Only show tour if forced by URL, OR if it's a brand new user on the home page who hasn't completed it
    if (forceTour || (isFirstTimeLogin && isHomePage && !isCompleted)) {
      const timer = setTimeout(() => {
        // Double check before showing (in case user finished/skipped during the 1s delay)
        if (localStorage.getItem(TOUR_COMPLETED_KEY) === 'true' && !forceTour) return;
        
        setIsVisible(true);
        
        // 🧹 URL CLEANUP: Remove ?tour=true so it doesn't trigger on refresh
        if (forceTour) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [location.pathname]);

  const findVisibleElement = (selector) => {
    const selectors = selector.split(',').map(s => s.trim());
    for (const s of selectors) {
      const el = document.querySelector(s);
      if (el && el.getBoundingClientRect().width > 0) return el;
    }
    return null;
  };

  const findNextStep = (index) => {
    for (let i = index; i < steps.length; i++) {
      if (findVisibleElement(steps[i].target)) return i;
    }
    return -1;
  };

  const handleNext = () => {
    const nextIdx = findNextStep(currentStep + 1);
    if (nextIdx !== -1) {
      setCurrentStep(nextIdx);
    } else {
      completeTour();
    }
  };

  const completeTour = () => {
    setIsVisible(false);
    localStorage.setItem(TOUR_COMPLETED_KEY, 'true');
    sessionStorage.removeItem('hubverse_first_login');
  };

  const getTargetPosition = (selector) => {
    const element = findVisibleElement(selector);
    if (!element) return { top: 0, left: 0, width: 0, height: 0 };
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height
    };
  };

  if (!isVisible) return null;

  const currentTarget = currentStep >= 0 ? getTargetPosition(steps[currentStep].target) : null;

  return (
    <div className="tour-overlay-root">
      <AnimatePresence>
        {/* Backdrop Spotlight */}
        <motion.div 
          className="tour-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={completeTour}
        >
          {currentTarget && (
            <motion.div 
              className="tour-spotlight"
              animate={{
                top: currentTarget.top - 8,
                left: currentTarget.left - 8,
                width: currentTarget.width + 16,
                height: currentTarget.height + 16,
              }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            />
          )}
        </motion.div>

        {/* Welcome Card */}
        {currentStep === -1 && (
          <motion.div 
            className="tour-card welcome-card"
            initial={{ opacity: 0, scale: 0.9, x: "-50%", y: "-40%" }}
            animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
            exit={{ opacity: 0, scale: 0.9, x: "-50%", y: "-40%" }}
            style={{ left: "50%", top: "50%", position: "fixed" }}
          >
            <div className="tour-badge">NEW USER GUIDE</div>
            <h2>Ready to explore Hubverse? 🚀</h2>
            <p>Take a 30-second tour to discover how to find events and access your tickets.</p>
            <div className="tour-actions">
              <button className="tour-btn-skip" onClick={completeTour}>Skip</button>
              <button className="tour-btn-next" onClick={() => setCurrentStep(findNextStep(0))}>Start Tour</button>
            </div>
          </motion.div>
        )}

        {/* Step Tooltip */}
        {currentStep >= 0 && currentTarget && (
          <motion.div 
            key={`tour-step-${currentStep}`}
            className={`tour-tooltip ${currentTarget.top < window.innerHeight / 2 ? 'bottom' : 'top'}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ 
              opacity: 1, 
              y: 0,
              top: currentTarget.top < window.innerHeight / 2 
                ? currentTarget.top + currentTarget.height + 20 
                : 'auto',
              bottom: currentTarget.top >= window.innerHeight / 2 
                ? window.innerHeight - currentTarget.top + 20 
                : 'auto',
              left: Math.max(20, Math.min(window.innerWidth - 300, currentTarget.left + currentTarget.width / 2 - 140))
            }}
            exit={{ opacity: 0, y: 10 }}
          >
            <div className="tooltip-header">
              <span className="step-count">{currentStep + 1}/{steps.length}</span>
              <h3>{steps[currentStep].title}</h3>
            </div>
            <p>{steps[currentStep].content}</p>
            <div className="tour-actions">
              <button className="tour-btn-skip" onClick={completeTour}>Skip</button>
              <button className="tour-btn-next" onClick={handleNext}>
                {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
              </button>
            </div>
            <div className="tooltip-arrow" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DiscoveryTour;
