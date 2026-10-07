import React, { useState, useRef, useEffect } from 'react';
import './SmoothSelect.css';

/*
 * SmoothSelect — a themed, animated drop-in replacement for native <select>.
 * Native selects can't be styled or animated (the popup is OS-rendered), so
 * this renders a real button + an absolutely-positioned list instead,
 * matching the same rounded/brown-cream language used across Hubverse modals.
 *
 * Usage:
 *   <SmoothSelect
 *     value={c.discountType}
 *     onChange={(val) => updateCoupon(c.id, 'discountType', val)}
 *     options={[{ value: 'percentage', label: 'Percentage (%)' }, ...]}
 *   />
 */

const ChevronIcon = ({ size = 16, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const SmoothSelect = ({
  value,
  onChange,
  options = [],
  placeholder = 'Select…',
  className = '',
  style,
  disabled = false,
  onOpenChange,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const updateOpen = (nextOpen) => {
    setOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        updateOpen(false);
      }
    };
    const handleEsc = (e) => { 
      if (e.key === 'Escape') updateOpen(false); 
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const selected = options.find(o => String(o.value) === String(value));

  const handleSelect = (e, opt) => {
    e?.preventDefault();
    e?.stopPropagation();
    updateOpen(false);
    onChange?.(opt.value);
  };

  const handleToggle = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!disabled) {
      updateOpen(!open);
    }
  };

  return (
    <div className={`smooth-select ${className} ${open ? 'is-open' : ''}`} style={style} ref={rootRef}>
      <button
        type="button"
        className={`smooth-select-trigger ${open ? 'open' : ''}`}
        onClick={handleToggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`smooth-select-value ${!selected ? 'placeholder' : ''}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronIcon size={16} style={{
          transition: 'transform 0.3s cubic-bezier(0.165, 0.84, 0.44, 1)',
          transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          flexShrink: 0,
        }} />
      </button>

      {open && (
        <ul
          className="smooth-select-menu"
          role="listbox"
        >
          {options.length === 0 ? (
            <li className="smooth-select-empty">No options</li>
          ) : options.map((opt) => (
            <li
              key={opt.value}
              role="option"
              aria-selected={String(opt.value) === String(value)}
              className={`smooth-select-option ${String(opt.value) === String(value) ? 'active' : ''}`}
              onClick={(e) => handleSelect(e, opt)}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SmoothSelect;
