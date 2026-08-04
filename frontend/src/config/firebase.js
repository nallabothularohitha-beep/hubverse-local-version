/**
 * Local SQLite Mode Configuration
 * All application operations read/write directly to local Express + SQLite backend.
 */

export const app = { name: "[DEFAULT]", options: {} };

export const auth = {
  currentUser: null,
  onAuthStateChanged: (callback) => {
    // Return no-op unsubscriber
    return () => {};
  }
};

export const googleProvider = {};

export const db = {
  _isLocalSQLite: true
};

export const functions = {};

export const storage = {};

export default app;
