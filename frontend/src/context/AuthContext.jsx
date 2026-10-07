import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../config/firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import logo from "../assets/Fotter_logo.png";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const cached = localStorage.getItem("user");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.uid || parsed.id)) {
          return {
            uid: parsed.uid || parsed.id,
            id: parsed.id || parsed.uid,
            email: parsed.email || "",
            displayName: parsed.name || "",
            photoURL: parsed.picture || "",
            isSynthetic: true
          };
        }
      }
    } catch {}
    return null;
  });
  const [userData, setUserData] = useState(() => {
    try {
      const cached = localStorage.getItem("user");
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      return !localStorage.getItem("user");
    } catch {
      return true;
    }
  });

  useEffect(() => {
    let unsubscribeDoc = () => {};

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        // Listen to Firestore doc for real-time profile updates
        unsubscribeDoc = onSnapshot(doc(db, "users", currentUser.uid), (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            const rawRole = (data.role || 'user').toLowerCase();
            const normalizedRole = rawRole === 'master' ? 'headadmin' : rawRole;
            const updatedProfile = { id: snap.id, ...data, role: normalizedRole };
            setUserData(updatedProfile);
            // 🔄 KEEP CACHE SYNCED: Ensure all modules read consistent, normalized role
            localStorage.setItem("user", JSON.stringify(updatedProfile));
            localStorage.setItem("userRole", normalizedRole);
          }
          setLoading(false);
        }, (err) => {
          console.error("Auth Profile Sync Error:", err);
          setLoading(false);
        });
      } else {
        setUserData(null);
        localStorage.removeItem("user");
        localStorage.removeItem("userRole");
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      unsubscribeDoc();
    };
  }, []);

  if (loading) {
    return (
      <div style={{
        display: "flex", flexDirection: "column",
        justifyContent: "center", alignItems: "center",
        height: "100vh", background: "#EAD9C5",
        fontFamily: "'Outfit', sans-serif"
      }}>
        <div style={{
          width: "80px", height: "80px",
          background: "linear-gradient(135deg, #8B5E3C, #4A2C1A)",
          borderRadius: "22px",
          boxShadow: "0 20px 40px rgba(74, 44, 26, 0.2)",
          display: "flex", alignItems: "center",
          justifyContent: "center", marginBottom: "24px",
          animation: "hub-pulse 1.4s ease-in-out infinite"
        }}>
          <img src={logo} alt="Hubverse" style={{ width: "40px", height: "40px" }} />
        </div>
        <p style={{
          color: "#4A2C1A", fontWeight: "700",
          fontSize: "14px", letterSpacing: "2px",
          textTransform: "uppercase"
        }}>Syncing Hubverse...</p>
        <style>{`@keyframes hub-pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.7;transform:scale(.92)} }`}</style>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, userData }}>
      {children}
    </AuthContext.Provider>
  );
};