/**
 * CacheStore.js
 * Async IndexedDB wrapper for large cache payloads.
 *
 * 🔧 FIX #8: localStorage is synchronous and blocks the main thread.
 * For large datasets (Browse events list, 50k+ events), this causes jank
 * on low-end devices. IndexedDB is async and doesn't block rendering.
 *
 * This utility provides a simple key-value API with TTL (time-to-live)
 * support. Falls back to localStorage if IndexedDB is unavailable.
 *
 * Usage:
 *   import CacheStore from '../utils/CacheStore';
 *   await CacheStore.set('browse_events', data, 60 * 60 * 1000); // 1 hour TTL
 *   const data = await CacheStore.get('browse_events');
 */

const DB_NAME = 'hubverse_cache';
const STORE_NAME = 'kv_store_v2';
const DB_VERSION = 2;

class CacheStore {
  constructor() {
    this._db = null;
    this._supported = typeof indexedDB !== 'undefined';
  }

  /**
   * Opens (or creates) the IndexedDB database.
   * @returns {Promise<IDBDatabase>}
   */
  async _getDb() {
    if (this._db) return this._db;
    if (!this._supported) return null;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = (e) => {
        this._db = e.target.result;
        resolve(this._db);
      };

      request.onerror = () => {
        console.warn('IndexedDB unavailable, falling back to localStorage');
        this._supported = false;
        resolve(null);
      };
    });
  }

  /**
   * Retrieves a value from the cache.
   * Returns null if the key doesn't exist or has expired.
   *
   * @param {string} key
   * @returns {Promise<any|null>}
   */
  async get(key) {
    try {
      const db = await this._getDb();

      if (!db) {
        // Fallback: localStorage
        const raw = localStorage.getItem(`idb_${key}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
          localStorage.removeItem(`idb_${key}`);
          return null;
        }
        return parsed.value;
      }

      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);

        req.onsuccess = () => {
          const record = req.result;
          if (!record) return resolve(null);

          // Check TTL expiry
          if (record.expiresAt && Date.now() > record.expiresAt) {
            // Expired — purge async (non-blocking)
            this.remove(key).catch(() => {});
            return resolve(null);
          }

          resolve(record.value);
        };

        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Stores a value in the cache with an optional TTL.
   *
   * @param {string} key
   * @param {any} value - Must be serializable (IndexedDB structured clone)
   * @param {number} [ttlMs] - Time-to-live in milliseconds. Omit for permanent.
   */
  async set(key, value, ttlMs) {
    try {
      const record = {
        value,
        storedAt: Date.now(),
        expiresAt: ttlMs ? Date.now() + ttlMs : null
      };

      const db = await this._getDb();

      if (!db) {
        // Fallback: localStorage
        localStorage.setItem(`idb_${key}`, JSON.stringify(record));
        return;
      }

      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve(); // Fail silently for cache
      });
    } catch {
      // Cache writes should never throw
    }
  }

  /**
   * Removes a key from the cache.
   * @param {string} key
   */
  async remove(key) {
    try {
      const db = await this._getDb();

      if (!db) {
        localStorage.removeItem(`idb_${key}`);
        return;
      }

      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Fail silently
    }
  }

  /**
   * Purges all expired entries from the cache.
   * Call periodically (e.g., on app startup) for housekeeping.
   */
  async purgeExpired() {
    try {
      const db = await this._getDb();
      if (!db) return;

      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      const now = Date.now();

      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (!cursor) return;

        const record = cursor.value;
        if (record.expiresAt && now > record.expiresAt) {
          cursor.delete();
        }
        cursor.continue();
      };
    } catch {
      // Housekeeping — non-critical
    }
  }
}

export default new CacheStore();
