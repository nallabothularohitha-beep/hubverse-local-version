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
        <img src={searchIcon} alt="Search" className="search-icon" />
        <input 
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
