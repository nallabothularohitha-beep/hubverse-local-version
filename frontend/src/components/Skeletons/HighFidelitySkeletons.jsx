import React from 'react';

/**
 * High-Fidelity Event Card Skeleton
 * Mirrors components/BrowseEventCard/BrowseEventCard.jsx
 */
export const EventCardSkeleton = () => (
  <div className="browse-event-card" style={{ cursor: 'default' }}>
    <div className="card-image-container skeleton-shimmer" style={{ border: 'none' }}>
      <div className="card-tag skeleton-shimmer" style={{ width: '60px', height: '20px', background: 'rgba(255,255,255,0.2)' }} />
    </div>
    <div className="card-details">
      <div className="card-top-meta">
        <div className="skeleton-shimmer" style={{ width: '40%', height: '16px' }} />
      </div>
      <div className="skeleton-shimmer" style={{ width: '80%', height: '24px', margin: '12px 0' }} />
      <div className="card-bottom-meta">
        <div className="skeleton-shimmer" style={{ width: '60%', height: '16px' }} />
      </div>
      <div className="skeleton-shimmer" style={{ width: '100%', height: '36px', marginTop: '16px', borderRadius: '8px' }} />
    </div>
  </div>
);

/**
 * High-Fidelity Speaker Card Skeleton
 * Mirrors components/Networking/SpeakerCard.jsx
 */
export const SpeakerCardSkeleton = () => (
  <div 
    className="network-user-card speaker-card premium-card skeleton-shimmer" 
    style={{ height: '390px', border: 'none' }}
  >
    <div className="card-overlay-content" style={{ background: 'transparent' }}>
      <div className="speaker-badge skeleton-shimmer" style={{ width: '100px', height: '20px', opacity: 0.3 }} />
      <div className="speaker-info-primary" style={{ marginTop: 'auto' }}>
        <div className="skeleton-shimmer" style={{ width: '70%', height: '28px', marginBottom: '8px' }} />
        <div className="skeleton-shimmer" style={{ width: '40%', height: '16px' }} />
      </div>
      <div className="speaker-details-secondary" style={{ marginTop: '20px' }}>
        <div className="skills-container">
          {[1, 2].map(i => (
            <div key={i} className="skill-pill-premium skeleton-shimmer" style={{ width: '50px', height: '22px', border: 'none' }} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

/**
 * High-Fidelity Member Card Skeleton
 * Mirrors components/Networking/OtherMemberCard.jsx
 */
export const MemberCardSkeleton = () => (
  <div className="network-user-card other-member-card" style={{ height: '390px' }}>
    <div className="card-top-header skeleton-shimmer" style={{ opacity: 0.5 }} />
    <div className="card-content">
      <div className="avatar-wrapper skeleton-shimmer" style={{ background: 'var(--skeleton-bg)', border: 'none' }} />
      <div className="skeleton-shimmer" style={{ width: '60%', height: '20px', margin: '15px auto 8px' }} />
      <div className="skeleton-shimmer" style={{ width: '40%', height: '14px', margin: '0 auto 15px' }} />
      <div className="skills-container" style={{ justifyContent: 'center' }}>
        {[1, 2, 3].map(i => (
          <div key={i} className="skill-pill skeleton-shimmer" style={{ width: '45px', height: '20px' }} />
        ))}
      </div>
      <div className="card-actions" style={{ marginTop: 'auto' }}>
        <div className="skeleton-shimmer" style={{ flex: 1, height: '36px', borderRadius: '8px' }} />
        <div className="skeleton-shimmer" style={{ flex: 1, height: '36px', borderRadius: '8px' }} />
      </div>
    </div>
  </div>
);

/**
 * High-Fidelity Hero Carousel Skeleton
 * Mirrors components/HeroCarousel/HeroCarousel.jsx
 */
export const HeroCarouselSkeleton = () => (
  <div className="hero-slide skeleton-shimmer" style={{ height: '500px', borderRadius: '40px', position: 'relative' }}>
    <div className="hero-content">
      <div className="hero-badge skeleton-shimmer" style={{ width: '100px', height: '24px', opacity: 0.3 }} />
      <div className="skeleton-shimmer" style={{ width: '60%', height: '50px', margin: '20px 0' }} />
      <div className="skeleton-shimmer" style={{ width: '40%', height: '20px', marginBottom: '40px' }} />
      <div className="hero-footer-row">
        <div className="hero-register-btn skeleton-shimmer" style={{ width: '160px', height: '48px', border: 'none' }} />
        <div className="hero-arrow-btn skeleton-shimmer" style={{ width: '48px', height: '48px', border: 'none' }} />
      </div>
    </div>
  </div>
);
