import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { initializeFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getStorage, connectStorageEmulator } from "firebase/storage";

// Force redirect from localhost to 127.0.0.1 in development to prevent Auth Emulator origin mismatch errors
if (typeof window !== "undefined" && window.location.hostname === "localhost" && import.meta.env.DEV) {
  window.location.replace(window.location.href.replace("//localhost", "//127.0.0.1"));
}

const firebaseConfig = {
  apiKey: "AIzaSyD-WRX1l8xhnFbnDiJSKrap_ZEXh9kVm-o",
  authDomain: "hubverse-8d4e2.firebaseapp.com",
  projectId: "hubverse-8d4e2",
  storageBucket: "hubverse-8d4e2.firebasestorage.app",
  messagingSenderId: "153496662425",
  appId: "1:153496662425:web:fd59492f1ab255210e6308",
  measurementId: "G-2W1LSV2B3P"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account"
});

// Initialize Firestore with Force Long Polling for maximum network stability
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true
});

export const functions = getFunctions(app);
export const storage = getStorage(app);

// EMULATOR SYNC: (Enabled only for local development environments, never in production)
const isLocalEnv =
  import.meta.env.MODE !== 'test' &&
  (
    (import.meta.env.DEV && (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname.endsWith(".local")
    )) ||
    import.meta.env.VITE_USE_EMULATORS === "true"
  );

if (isLocalEnv) {
  // Normalize host to 127.0.0.1 to guarantee consistent origin matching in Auth Emulator
  const currentHost = typeof window !== "undefined" ? window.location.hostname : "127.0.0.1";
  const host = (currentHost === "localhost" || !currentHost) ? "127.0.0.1" : currentHost;

  console.log(`🛠️ Hubverse: Connecting to Local Firestore Emulator (Port 8080) at ${host}`);
  connectFirestoreEmulator(db, host, 8080);

  console.log(`🛠️ Hubverse: Connecting to Local Functions Emulator (Port 5001) at ${host}`);
  connectFunctionsEmulator(functions, host, 5001);

  console.log(`🛠️ Hubverse: Connecting to Local Auth Emulator (Port 9099) at http://${host}:9099`);
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });

  console.log(`🛠️ Hubverse: Connecting to Local Storage Emulator (Port 9199) at ${host}`);
  connectStorageEmulator(storage, host, 9199);
}

export default app;
