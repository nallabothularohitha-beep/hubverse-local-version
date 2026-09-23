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
import { auth, db } from '../../config/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

const BottomNav = () => {
  const location = useLocation();
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [userRole, setUserRole] = React.useState(null);

  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            const rawRole = userDoc.data().role?.toLowerCase() || 'student';
            const role = rawRole === 'master' ? 'headadmin' : rawRole;
            setUserRole(role);
            setIsAdmin(role === 'admin' || role === 'host' || role === 'master' || role === 'headadmin' || role === 'superadmin');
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
    { name: 'Home', path: '/admin', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Host', path: '/admin/host', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Transactions', path: '/admin/transactions', Icon: HiOutlineCreditCard, ActiveIcon: HiCreditCard },
    { name: 'Profile', path: '/admin/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const superAdminItems = [
    { name: 'Home', path: '/superadmin', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Host', path: '/superadmin?tab=events', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Hub', path: '/superadmin/hub', Icon: HiOutlineGlobeAsiaAustralia, ActiveIcon: HiGlobeAsiaAustralia },
    { name: 'Profile', path: '/superadmin/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const headAdminItems = [
    { name: 'Home', path: '/headadmin', Icon: HiOutlineHome, ActiveIcon: HiHome },
    { name: 'Registry', path: '/headadmin/registry', Icon: HiOutlineRectangleGroup, ActiveIcon: HiRectangleGroup },
    { name: 'Audit', path: '/headadmin/audit', Icon: HiOutlineCreditCard, ActiveIcon: HiCreditCard },
    { name: 'API', path: '/headadmin/api', Icon: HiOutlineGlobeAsiaAustralia, ActiveIcon: HiGlobeAsiaAustralia },
    { name: 'Profile', path: '/headadmin/profile', Icon: HiOutlineUserCircle, ActiveIcon: HiUserCircle },
  ];

  const navItems = (userRole === 'headadmin' || userRole === 'master')
    ? headAdminItems
    : userRole === 'superadmin'
    ? superAdminItems
    : isAdmin
    ? adminItems
    : studentItems;

  return (
    <nav className="bottom-nav">
      <div className="bottom-nav-container">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            data-name={item.name}
            state={item.name === 'Profile' ? { from: location.pathname } : undefined}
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
