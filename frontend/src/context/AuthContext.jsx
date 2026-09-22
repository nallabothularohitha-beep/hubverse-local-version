import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../config/firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <AuthContext.Provider value={{ user, userData }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};