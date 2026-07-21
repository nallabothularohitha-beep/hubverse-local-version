import { useCallback, useRef, useState, useEffect } from 'react';

/**
 * useDebounce Hook
 * Delays the execution of a function until after 'delay' ms have passed
 * since the last time it was invoked.
 * Best for: Search Inputs, Auto-saving profile fields.
 */
export const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
};

/**
 * useThrottle Hook
 * Ensures a function is called at most once every 'limit' ms.
 * Best for: Action buttons (Connect, Register), Scroll listeners.
 */
export const useThrottle = (callback, limit) => {
  const lastRun = useRef(0);
  const cbRef = useRef(callback);

  // Update the ref to always point to the latest callback (with latest state)
  useEffect(() => {
    cbRef.current = callback;
  }, [callback]);

  return useCallback((...args) => {
    const now = Date.now();
    if (now - lastRun.current >= limit) {
      cbRef.current(...args);
      lastRun.current = now;
    }
  }, [limit]);
};
