import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./SearchableSelect.css";

const SearchableSelect = ({ options, placeholder, value, onChange, label, searchPlaceholder = "Search..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef(null);

  // Filter options based on search
  const filteredOptions = options.filter(opt => 
    opt.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (opt.short && opt.short.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Close when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="searchable-select-container" ref={containerRef}>
      <label className="select-label">{label}</label>
      
      <div 
        className={`select-trigger ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={!value ? "placeholder" : ""}>
          {value || placeholder}
        </span>
        <svg className={`chevron ${isOpen ? "rotate" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M6 9l6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            className="select-dropdown"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <div className="search-box">
              <input 
                id="searchable-select-input"
                name="searchTerm"
                type="text" 
                placeholder={searchPlaceholder} 
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            
            <div className="options-list">
              {filteredOptions.map((opt, index) => (
                <div 
                  key={index} 
                  className={`option-item ${value === opt.name ? "selected" : ""}`}
                  onClick={() => {
                    onChange(opt.name);
                    setIsOpen(false);
                    setSearchTerm("");
                  }}
                >
                  <div className="opt-name">{opt.name}</div>
                  <div className="opt-short">{opt.short}</div>
                </div>
              ))}
              
              <div 
                className="option-item other-option"
                onClick={() => {
                  onChange("Other");
                  setIsOpen(false);
                  setSearchTerm("");
                }}
              >
                <div className="opt-name">Other / Institute not listed</div>
                <div className="opt-short">Type name manually</div>
              </div>

              {filteredOptions.length === 0 && (
                <div className="no-results">No matches found for "{searchTerm}"</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SearchableSelect;
