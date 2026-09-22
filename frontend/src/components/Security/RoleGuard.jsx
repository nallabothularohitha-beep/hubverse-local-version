import React, { useState, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, getDocs, collection, query, where, deleteDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const RoleGuard = ({ children, allowedRoles }) => {
  const [authorized, setAuthorized] = useState(null);
  const location = useLocation();
  const requiredRoles = (allowedRoles || []).map((role) => role?.toLowerCase?.() || role);

  useEffect(() => {
    let unsubSnapshot = () => {};

    const checkAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        unsubSnapshot = onSnapshot(doc(db, "users", user.uid), async (snap) => {
          try {
            if (snap.exists()) {
              const data = snap.data();
              const role = data.role?.toLowerCase() || (data.isAdmin ? 'admin' : 'user');

              // 🔄 Synchronize cache immediately so guarded child components read the updated role
              const updatedLocalUser = { id: snap.id, uid: snap.id, ...data };
              localStorage.setItem("user", JSON.stringify(updatedLocalUser));

              if (requiredRoles.length === 0 || requiredRoles.includes(role) || (data.isAdmin && requiredRoles.includes('admin'))) {
                setAuthorized(true);
                return;
              } else if (location.pathname.startsWith('/host/')) {
                // 🛡️ VOLUNTEER GUARD: Check if user is an active volunteer for scanning on allowed events
                const vSnap = await getDocs(query(collection(db, "event_volunteers"), where("email", "==", user.email.toLowerCase())));
                if (!vSnap.empty) {
                  let hasValidVolunteerRoute = false;
                  for (const vDoc of vSnap.docs) {
                    const vData = vDoc.data();
                    const eventId = vData.eventId;
                    let eSnap = await getDoc(doc(db, "events", eventId));
                    if (!eSnap.exists()) eSnap = await getDoc(doc(db, "fests", eventId));

                    if (eSnap.exists()) {
                      const eData = eSnap.data();
                      const rawDate = eData.endDate || eData.date || eData.startDate;
                      const rawTime = eData.endTime || eData.startTime || eData.time;
                      let isCompleted = false;
                      if (rawDate) {
                        const deadline = rawTime ? new Date(`${rawDate}T${rawTime}`) : new Date(rawDate);
                        if (!isNaN(deadline)) {
                          if (!rawTime) deadline.setHours(23, 59, 59, 999);
                          isCompleted = deadline.getTime() < Date.now();
                        }
                      }

                      if (isCompleted) {
                        // 🛡️ Expire and remove volunteer access upon event completion
                        await deleteDoc(doc(db, "event_volunteers", vDoc.id)).catch(() => {});
                      } else {
                        // Active event: check if path is checkin scanning for this event
                        if (
                          location.pathname === `/host/attendees/${eventId}` ||
                          location.pathname === `/host/attendance/${eventId}`
                        ) {
                          hasValidVolunteerRoute = true;
                        }
                      }
                    } else {
                      // Event deleted: remove volunteer record
                      await deleteDoc(doc(db, "event_volunteers", vDoc.id)).catch(() => {});
                    }
                  }

                  if (hasValidVolunteerRoute) {
                    setAuthorized(true);
                    return;
                  }
                }
              }
              setAuthorized(false);
            } else {
              // 🛡️ FALLBACK: If doc is missing, check for hardcoded Master promotion
              if (user.email === 'mrpk@ieee.org' || user.email?.endsWith('@ieee.org')) {
                const role = 'master';
                if (requiredRoles.length === 0 || requiredRoles.includes(role)) {
                  setAuthorized(true);
                  return;
                }
              }
              setAuthorized(false);
            }
          } catch (e) {
            console.error("Security Guard Failure:", e);
            setAuthorized(false);
          }
        }, (err) => {
          console.error("Security Guard Snapshot Failure:", err);
          setAuthorized(false);
        });
      } else {
        setAuthorized(false);
      }
    });

    return () => {
      checkAuth();
      unsubSnapshot();
    };
  }, [requiredRoles, location.pathname]);

  if (authorized === null) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: '#E6D9C9' }}>
        <div className="hub-loader"></div>
        <p style={{ marginTop: '20px', color: '#8B5A2B', fontWeight: '700' }}>Verifying Authorization...</p>
      </div>
    );
  }

  if (!authorized) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  return children;
};

export default RoleGuard;
