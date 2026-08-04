import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const RoleGuard = ({ children, allowedRoles }) => {
  const { user, userData } = useAuth();
  const location = useLocation();
  const requiredRoles = (allowedRoles || []).map((role) => role?.toLowerCase?.() || role);

  const currentUser = user || userData || JSON.parse(localStorage.getItem('hubverse_user') || localStorage.getItem('user') || 'null');

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const role = (currentUser.role || 'USER').toLowerCase();

  if (requiredRoles.length === 0 || requiredRoles.includes(role) || role === 'master' || role === 'superadmin' || role === 'admin') {
    return children;
  }

  return <Navigate to="/" replace state={{ from: location }} />;
};

export default RoleGuard;
