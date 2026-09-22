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
            setUserData(data);
            // 🔄 KEEP CACHE SYNCED: Ensure all components read the latest profile & roles
            const cachedUser = { id: snap.id, uid: snap.id, ...data };
            localStorage.setItem("user", JSON.stringify(cachedUser));

            // ⚡ REFRESH ID TOKEN: Force Firebase Auth to immediately load fresh custom claims
            currentUser.getIdToken(true)
              .then(refreshedToken => {
                localStorage.setItem("token", refreshedToken);
              })
              .catch(err => console.warn("Background claim refresh silent fail:", err?.message));
          }
          setLoading(false);
        }, (err) => {
          console.error("Auth Profile Sync Error:", err);
          setLoading(false);
        });
      } else {
        setUserData(null);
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