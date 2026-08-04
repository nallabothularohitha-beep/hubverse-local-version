import { createContext, useContext, useEffect, useMemo, useState, useRef } from "react";
import { db, auth } from "../config/firebase";
import { collection, query, orderBy, onSnapshot, where, getDocs } from "firebase/firestore";
import { AnimatePresence, motion } from "framer-motion";

const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const regMapRef = useRef({});
  const isFirstLoad = useRef(true);

  useEffect(() => {
    let unsubscribe = () => {};

    const setupGlobalListener = async (user) => {
      if (!user) {
        setNotifications([]);
        return;
      }

      const uid = user.uid;
      const email = user.email;

      // 1. Fetch user's registered event IDs (from personal sub-collection for security)
      try {
        const regQ = query(collection(db, "users", uid, "registrations"));
        const regSnap = await getDocs(regQ);
        
        const safeDate = (d) => {
            if (!d) return new Date(0);
            if (typeof d.toDate === 'function') return d.toDate();
            if (d.seconds) return new Date(d.seconds * 1000);
            return new Date(d);
        };

        const regs = regSnap.docs.map(doc => ({
            eventId: doc.data().eventId,
            timestamp: safeDate(doc.data().timestamp || doc.data().createdAt)
        }));
        const regMap = {};
        regs.forEach(r => regMap[r.eventId] = r.timestamp);
        regMapRef.current = regMap;
      } catch (e) {
        console.error("Error fetching registrations for notifications:", e);
      }

      // 2. Set up Real-time listener for announcements
      const q = query(collection(db, "announcements"), orderBy("timestamp", "desc"));
      
      unsubscribe = onSnapshot(q, (snapshot) => {
        const regMap = regMapRef.current;
        const activeEventIds = Object.keys(regMap);

        const filtered = snapshot.docs.map(doc => {
            const data = doc.data();
            const announcementTime = data.timestamp?.toDate() || new Date();
            
            // Basic filtering logic (Global or Targeted or Event-specific)
            const isGlobal = data.type === "global";
            const isTargeted = data.type === "targeted" && (data.targetUid === uid || data.targetEmail === email);
            const isEvent = data.type === "event" && activeEventIds.includes(data.eventId);

            if (!isGlobal && !isTargeted && !isEvent) return null;

            return {
              id: doc.id,
              title: data.title || "New Update",
              description: data.body || "",
              time: announcementTime.toISOString(),
              type: data.visualType || (data.type === "event" ? "reminder" : "info"),
              unread: !localStorage.getItem(`notif_read_${doc.id}`),
              timestamp: announcementTime.getTime()
            };
        }).filter(n => n !== null);

        // 🚀 REAL-TIME SLIDING TOAST TRIGGER
        if (!isFirstLoad.current) {
          snapshot.docChanges().forEach(change => {
            if (change.type === "added") {
              const data = change.doc.data();
              const announcementTime = data.timestamp?.toDate() || new Date();
              
              // Only toast if it's targeted to this user/event and fresh
              const isGlobal = data.type === "global";
              const isTargeted = data.type === "targeted" && (data.targetUid === uid || data.targetEmail === email);
              const isEvent = data.type === "event" && activeEventIds.includes(data.eventId);
              
              if ((isGlobal || isTargeted || isEvent) && (Date.now() - announcementTime.getTime() < 30000)) {
                 const newToast = {
                   id: change.doc.id,
                   title: data.title,
                   description: data.body,
                   type: data.visualType || "info"
                 };
                 setToasts(prev => [...prev, newToast]);
                 // Auto-remove after 5s
                 setTimeout(() => {
                   setToasts(prev => prev.filter(t => t.id !== newToast.id));
                 }, 5000);
              }
            }
          });
        }

        setNotifications(filtered);
        isFirstLoad.current = false;
      });
    };

    let authUnsubscribe = () => {};
    try {
      if (typeof auth?.onAuthStateChanged === 'function') {
        authUnsubscribe = auth.onAuthStateChanged(user => {
          if (user) {
            setupGlobalListener(user);
          } else {
            setNotifications([]);
            isFirstLoad.current = true;
            unsubscribe();
          }
        });
      }
    } catch (e) {
      console.warn("Local notification listener setup fallback");
    }

    return () => {
      if (typeof authUnsubscribe === 'function') authUnsubscribe();
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const markAsRead = (id) => {
    localStorage.setItem(`notif_read_${id}`, "true");
    setNotifications((prev) =>
      prev.map((n) => n.id === id ? { ...n, unread: false } : n)
    );
  };

  const markAllRead = () => {
    notifications.forEach(n => localStorage.setItem(`notif_read_${n.id}`, "true"));
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  const addToast = (title, description, type = "success") => {
    const id = `${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const newToast = { id, title, description, type };
    setToasts(prev => [...prev, newToast]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllRead,
        toasts,
        removeToast,
        addToast
      }}
    >
      {children}
      
      {/* 🥞 TOAST CONTAINER (Sliding UI) */}
      <div className="global-toast-container" style={{
        position: 'fixed', top: '20px', right: '20px', zIndex: 9999,
        display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: 'none'
      }}>
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ x: 300, opacity: 0, scale: 0.8 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: 300, opacity: 0, scale: 0.8 }}
              whileHover={{ scale: 1.02 }}
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'white', borderLeft: '6px solid #8B5A2B',
                padding: '20px', borderRadius: '18px', width: '320px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.15)', cursor: 'pointer',
                pointerEvents: 'auto', display: 'flex', gap: '15px'
              }}
            >
               <div style={{ 
                 width: '40px', height: '40px', borderRadius: '12px', 
                 background: 'rgba(139, 90, 43, 0.1)', flexShrink: 0,
                 display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px'
               }}>
                 {toast.type === 'success' ? '✅' : toast.type === 'reminder' ? '⏳' : '🔔'}
               </div>
               <div style={{ flex: 1 }}>
                 <h4 style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: '800', color: '#1a1a1a' }}>{toast.title}</h4>
                 <p style={{ margin: 0, fontSize: '12px', color: '#666', lineHeight: '1.4' }}>{toast.description}</p>
               </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    return {
      notifications: [],
      unreadCount: 0,
      markAsRead: () => {},
      markAllRead: () => {},
      toasts: [],
      removeToast: () => {},
      addToast: () => {}
    };
  }
  return context;
};
