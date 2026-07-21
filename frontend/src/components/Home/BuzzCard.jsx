import React from 'react';
import './BuzzCard.css';

const BuzzCard = ({ event }) => {
  return (
    <div className="buzz-card">
      <div 
        className="buzz-card-image" 
        style={{ backgroundImage: `url(${event.image})` }}
      >
        <div className="buzz-card-overlay">
          <p className="buzz-category">{event.category}</p>
          <h3 className="buzz-title-overlay">{event.title}</h3>
        </div>
      </div>
      <div className="buzz-card-footer">
        <div className="buzz-badge">{event.badge}</div>
        <h3 className="buzz-title-footer">{event.title}</h3>
        <button className="btn-know-more">KNOW MORE</button>
      </div>
    </div>
  );
};

export default BuzzCard;
