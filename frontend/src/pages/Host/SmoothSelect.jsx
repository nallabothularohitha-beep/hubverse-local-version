import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './SmoothSelect.css';

/*
 * SmoothSelect — a themed, animated drop-in replacement for native <select>.
 * Native selects can't be styled or animated (the popup is OS-rendered), so
 * this renders a real button + an absolutely-positioned animated list instead,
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
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const handleEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const selected = options.find(o => String(o.value) === String(value));

  const handleSelect = (opt) => {
    onChange?.(opt.value);
    setOpen(false);
  };

  return (
    <div className={`smooth-select ${className} ${open ? 'is-open' : ''}`} style={style} ref={rootRef}>
      <button
        type="button"
        className={`smooth-select-trigger ${open ? 'open' : ''}`}
        onClick={() => !disabled && setOpen(o => !o)}
        disabled={disabled}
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

      <AnimatePresence>
        {open && (
          <motion.ul
            className="smooth-select-menu"
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.165, 0.84, 0.44, 1] }}
          >
            {options.length === 0 ? (
              <li className="smooth-select-empty">No options</li>
            ) : options.map((opt) => (
              <li
                key={opt.value}
                role="option"
                aria-selected={String(opt.value) === String(value)}
                className={`smooth-select-option ${String(opt.value) === String(value) ? 'active' : ''}`}
                onClick={() => handleSelect(opt)}
              >
                {opt.label}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SmoothSelect;
