import { useEffect, useRef, useState, useLayoutEffect } from "react";
import "./ProfileMainContent.css";

const ProfileTabs = ({ activeTab, setActiveTab }) => {
  const tabs = ["Overview", "Project", "Events", "Certificates"];
  const tabRefs = useRef([]);
  const [indicator, setIndicator] = useState({ width: 0, x: 0, ready: false });

  const measureIndicator = () => {
    const index = tabs.indexOf(activeTab);
    const el = tabRefs.current[index];
    if (el) {
      setIndicator({ width: el.offsetWidth, x: el.offsetLeft, ready: true });
    }
  };

  useLayoutEffect(() => {
    requestAnimationFrame(measureIndicator);
  }, [activeTab]);

  useEffect(() => {
    window.addEventListener("resize", measureIndicator);
    return () => window.removeEventListener("resize", measureIndicator);
  }, [activeTab]);

  return (
    <nav className="profile-tabs">
      {tabs.map((tab, i) => (
        <button
          key={tab}
          ref={(el) => (tabRefs.current[i] = el)}
          className={`tab-btn${activeTab === tab ? " active" : ""}`}
          onClick={() => setActiveTab(tab)}
          type="button"
        >
          {tab}
        </button>
      ))}

      {indicator.ready && (
        <span
          className="tabs-indicator"
          style={{
            width: indicator.width,
            transform: `translateX(${indicator.x}px)`,
          }}
        />
      )}
    </nav>
  );
};

export default ProfileTabs;
