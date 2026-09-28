import React from 'react';
import searchIcon from '../../assets/streamline_magnifying-glass-remix.svg';

const NetworkingFilterBar = ({ activeFilter, setActiveFilter, searchQuery, setSearchQuery }) => {
  const filters = [
    { id: 'all', label: 'All' },
    { id: 'speaker', label: 'Speaker' },
    { id: 'student', label: 'Student' },
    { id: 'coordinator', label: 'Coordinator' },
    { id: 'alumni', label: 'Alumni' },
    { id: 'faculty', label: 'Faculty' }
  ];

  return (
    <div className="networking-filter-bar">
      <div className="filter-pills">
        {filters.map(filter => (
          <button
            key={filter.id}
            className={`filter-pill ${activeFilter === filter.id ? 'active' : ''}`}
            onClick={() => setActiveFilter(filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      
      <div className="search-container">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="search-icon" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
          <path
            d="M21 21L15 15M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10Z"
            stroke="#8E5945"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <input 
          id="networking-search-input"
          name="searchQuery"
          type="text" 
          className="networking-search-input" 
          placeholder="Search by name,major,or skill..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>
    </div>
  );
};

export default NetworkingFilterBar;
