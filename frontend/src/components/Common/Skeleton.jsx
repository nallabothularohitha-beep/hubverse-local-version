import React from "react";
import "./Skeleton.css";

const Skeleton = ({ type }) => {
  const skeletons = {
    card: (
      <div className="skeleton-card">
        <div className="skeleton-img shimmer"></div>
        <div className="skeleton-text-lg shimmer"></div>
        <div className="skeleton-text-sm shimmer"></div>
      </div>
    ),
    hero: <div className="skeleton-hero shimmer"></div>,
    profile: <div className="skeleton-profile-circle shimmer"></div>,
    'stat-card': (
      <div className="skeleton-stat-card shimmer" style={{ height: '140px', borderRadius: '24px' }}></div>
    ),
    'table-row': (
      <div className="skeleton-table-row shimmer" style={{ height: '80px', borderRadius: '16px', marginBottom: '12px' }}></div>
    ),
    default: <div className="skeleton-box shimmer"></div>
  };

  return skeletons[type] || skeletons.default;
};

export default Skeleton;
