import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import './BottomNav.css';
import { 
  HiHome, HiOutlineHome,
  HiMagnifyingGlass, HiOutlineMagnifyingGlass,
  HiUserGroup, HiOutlineUserGroup,
  HiCalendarDays, HiOutlineCalendarDays,
  HiUserCircle, HiOutlineUserCircle,
  HiRectangleGroup, HiOutlineRectangleGroup,
  HiCreditCard, HiOutlineCreditCard,
  HiGlobeAsiaAustralia, HiOutlineGlobeAsiaAustralia
} from "react-icons/hi2";
import { useAuth } from '../../context/AuthContext';
import { auth, db } from '../../config/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const BottomNav = () => {
  const location = useLocation();
  const { user: authUser, userData } = useAuth();
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [userRole, setUserRole] = React.useState(null);

  React.useEffect(() => {
    if (authUser && userData) {
      const role = userData.role?.toLowerCase() || (userData.isAdmin ? 'admin' : 'student');
      setUserRole(role);
      setIsAdmin(role === 'admin' || role === 'host' || role === 'master' || role === 'superadmin' || userData.isAdmin === true);
    } else if (!authUser) {
      setIsAdmin(false);
      setUserRole(null);
    }
  }, [authUser, userData]);

  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            const role = data.role?.toLowerCase() || (data.isAdmin ? 'admin' : 'student');
            setUserRole(role);
            setIsAdmin(role === 'admin' || role === 'host' || role === 'master' || role === 'superadmin' || data.isAdmin === true);
          }
        } catch (e) {
          console.error("BottomNav Auth Failure:", e);
        }
      } else {
        setIsAdmin(false);
        setUserRole(null);
      }
    });
    return () => unsub();
  }, []);

  const studentItems = [
    { name: 'Home', path: '/', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Browse', path: '/browse', Icon: HiOutlineMagnifyingGlass, ActiveIcon: HiMagnifyingGlass },
    { name: 'My Events', path: '/my-events', Icon: HiOutlineCalendarDays, ActiveIcon: HiCalendarDays },
    { name: 'Profile', path: '/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const adminItems = [
    { name: 'Home', path: '/', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Admin', path: '/admin', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Host', path: '/host/manage', Icon: HiOutlineCalendarDays, ActiveIcon: HiCalendarDays },
    { name: 'Profile', path: '/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const superAdminItems = [
    { name: 'Home', path: '/', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'SuperAdmin', path: '/superadmin', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Host', path: '/superadmin/host/manage', Icon: HiOutlineCalendarDays, ActiveIcon: HiCalendarDays },
    { name: 'Profile', path: '/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const masterItems = [
    { name: 'Home', path: '/', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Master', path: '/master/console', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Audit', path: '/transactions', Icon: HiOutlineCreditCard, ActiveIcon: HiCreditCard },
    { name: 'API', path: '/master/api', Icon: HiOutlineGlobeAsiaAustralia, ActiveIcon: HiGlobeAsiaAustralia },
    { name: 'Profile', path: '/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const navItems = userRole === 'master' ? masterItems : (userRole === 'superadmin' ? superAdminItems : (isAdmin ? adminItems : studentItems));

  return (
    <nav className="bottom-nav">
      <div className="bottom-nav-container">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            data-name={item.name}
            state={item.path === '/profile' ? { from: location.pathname === '/profile' ? location.state?.from || '/' : location.pathname } : undefined}
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
            end={item.path === '/'}
          >
            {({ isActive }) => (
              <div className="icon-wrapper">
                {isActive ? (
                  <item.ActiveIcon className="nav-icon" />
                ) : (
                  <item.Icon className="nav-icon" />
                )}
                {isActive && <div className="active-indicator" />}
              </div>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
