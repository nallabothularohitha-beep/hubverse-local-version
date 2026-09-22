import React, { useState, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, getDocs, collection, query, where, deleteDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const RoleGuard = ({ children, allowedRoles }) => {
  const [authorized, setAuthorized] = useState(null);
  const location = useLocation();
  const requiredRolesKey = (allowedRoles || []).map((r) => (r?.toLowerCase?.() || r)).sort().join(',');

  useEffect(() => {
    const requiredList = requiredRolesKey ? requiredRolesKey.split(',') : [];
    const normalizedRequired = requiredList.map(r => r === 'master' ? 'headadmin' : r);

    const checkAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            const rawRole = data.role?.toLowerCase() || 'user';
            const role = rawRole === 'master' ? 'headadmin' : rawRole;

            if (normalizedRequired.length === 0 || normalizedRequired.includes(role)) {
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
            // 🛡️ FALLBACK: If doc is missing, check for hardcoded Master / Head Admin promotion
            if (user.email === 'mrpk@ieee.org' || user.email.endsWith('@ieee.org')) {
                const role = 'headadmin';
                if (normalizedRequired.length === 0 || normalizedRequired.includes(role)) {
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
      } else {
        setAuthorized(false);
      }
    });

    return () => checkAuth();
  }, [requiredRolesKey, location.pathname]);

  if (authorized === null) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: '#E6D9C9' }}>
        <div className="hub-loader"></div>
        <p style={{ marginTop: '20px', color: '#8B5A2B', fontWeight: '700' }}>Verifying Authorization...</p>
      </div>
    );
  }

  if (!authorized) {
    if (!auth.currentUser) {
      return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }
    try {
      const localUser = JSON.parse(localStorage.getItem('user') || '{}');
      const role = (localUser?.role || localStorage.getItem('userRole') || '').toLowerCase();
      if ((role === 'headadmin' || role === 'master') && !location.pathname.startsWith('/headadmin')) {
        const dest = (location.pathname.includes('/host') || location.pathname.includes('/event')) ? '/headadmin/events' : '/headadmin';
        return <Navigate to={dest} replace />;
      }
      if (role === 'superadmin' && !location.pathname.startsWith('/superadmin')) {
        const dest = (location.pathname.includes('/host') || location.pathname.includes('/event')) ? '/superadmin?tab=events' : '/superadmin';
        return <Navigate to={dest} replace />;
      }
      if (role === 'admin' && !location.pathname.startsWith('/admin')) {
        const dest = (location.pathname.includes('/host') || location.pathname.includes('/event')) ? '/admin/host' : '/admin';
        return <Navigate to={dest} replace />;
      }
    } catch (_) {}
    return <Navigate to="/" replace />;
  }

  return children;
};

export default RoleGuard;
