import { useNavigate, useLocation } from 'react-router-dom';

/**
 * Checks whether a given path strictly belongs to the permitted namespace for a given role.
 * Prevents route-history contamination and cross-role privilege/UI leakage.
 */
export const isRoleSafePath = (targetPath, rawRole) => {
  if (!targetPath || typeof targetPath !== 'string') return false;
  const path = targetPath.trim().toLowerCase();
  const role = (rawRole || '').toLowerCase();

  // Clean query string and hashes for prefix inspection, but allow query variations
  const basePath = path.split('?')[0].split('#')[0];

  if (role === 'superadmin') {
    // Super Admin can ONLY accept /superadmin or /superadmin/*
    // Must reject /admin, /admin/*, /headadmin, /headadmin/*, /host/manage, /transactions, /hub
    if (basePath === '/admin' || basePath.startsWith('/admin/')) return false;
    if (basePath === '/headadmin' || basePath.startsWith('/headadmin/')) return false;
    if (basePath === '/host/manage' || basePath === '/transactions' || basePath === '/hub') return false;
    return basePath === '/superadmin' || basePath.startsWith('/superadmin/');
  }

  if (role === 'headadmin' || role === 'master') {
    // Head Admin can ONLY accept /headadmin or /headadmin/*
    if (basePath === '/admin' || basePath.startsWith('/admin/')) return false;
    if (basePath === '/superadmin' || basePath.startsWith('/superadmin/')) return false;
    if (basePath === '/host/manage' || basePath === '/transactions' || basePath === '/hub') return false;
    return basePath === '/headadmin' || basePath.startsWith('/headadmin/');
  }

  if (role === 'admin') {
    // Admin can ONLY accept /admin or /admin/*
    if (basePath === '/superadmin' || basePath.startsWith('/superadmin/')) return false;
    if (basePath === '/headadmin' || basePath.startsWith('/headadmin/')) return false;
    return basePath === '/admin' || basePath.startsWith('/admin/') || basePath === '/host/manage';
  }

  // General user/student: reject all admin consoles
  if (basePath.startsWith('/admin') || basePath.startsWith('/superadmin') || basePath.startsWith('/headadmin')) {
    return false;
  }

  return true;
};

/**
 * Returns the canonical home route for a given user role.
 */
export const getRoleHomeRoute = (rawRole) => {
  const role = (rawRole || '').toLowerCase();
  if (role === 'headadmin' || role === 'master') return '/headadmin';
  if (role === 'superadmin') return '/superadmin';
  if (role === 'admin') return '/admin';
  if (role === 'host') return '/host/manage';
  return '/';
};

/**
 * Returns the canonical events management route for a given user role.
 */
export const getRoleEventsRoute = (rawRole) => {
  const role = (rawRole || '').toLowerCase();
  if (role === 'headadmin' || role === 'master') return '/headadmin/events';
  if (role === 'superadmin') return '/superadmin?tab=events';
  if (role === 'admin') return '/admin/host';
  if (role === 'host') return '/host/manage';
  if (role === 'volunteer') return '/my-events';
  return '/my-events';
};

/**
 * Returns the canonical transactions route for a given user role.
 */
export const getRoleTransactionsRoute = (rawRole) => {
  const role = (rawRole || '').toLowerCase();
  if (role === 'headadmin' || role === 'master') return '/headadmin/transactions';
  if (role === 'superadmin') return '/superadmin/transactions';
  if (role === 'admin') return '/admin/transactions';
  return '/transactions';
};

/**
 * Returns the canonical Hub route for a given user role.
 */
export const getRoleHubRoute = (rawRole) => {
  const role = (rawRole || '').toLowerCase();
  if (role === 'headadmin' || role === 'master') return '/headadmin/hub';
  if (role === 'superadmin') return '/superadmin/hub';
  if (role === 'admin') return '/admin/hub';
  return '/hub';
};

/**
 * Returns the canonical Profile route for a given user role.
 */
export const getRoleProfileRoute = (rawRole) => {
  const role = (rawRole || '').toLowerCase();
  if (role === 'headadmin' || role === 'master') return '/headadmin/profile';
  if (role === 'superadmin') return '/superadmin/profile';
  if (role === 'admin' || role === 'host') return '/admin/profile';
  return '/profile';
};


/**
 * Returns the namespaced sub-route for nested event actions
 * (e.g. resources, attendees, schedule, budget, volunteers, feedback, attendance, create, edit).
 */
export const getRoleEventSubRoute = (rawRole, subpage, eventId = '', search = '') => {
  const role = (rawRole || '').toLowerCase();
  const searchPart = search ? (search.startsWith('?') ? search : `?${search}`) : '';

  if (role === 'superadmin') {
    return eventId
      ? `/superadmin/host/${subpage}/${eventId}${searchPart}`
      : `/superadmin/host/${subpage}${searchPart}`;
  }

  if (role === 'headadmin' || role === 'master') {
    return eventId
      ? `/headadmin/host/${subpage}/${eventId}${searchPart}`
      : `/headadmin/host/${subpage}${searchPart}`;
  }

  if (role === 'admin') {
    return eventId
      ? `/admin/host/${subpage}/${eventId}${searchPart}`
      : `/admin/host/${subpage}${searchPart}`;
  }

  // Host or fallback
  return eventId
    ? `/host/${subpage}/${eventId}${searchPart}`
    : `/host/${subpage}${searchPart}`;
};

/**
 * Hook providing a robust, role-aware back-navigation handler.
 * Prevents route-history contamination, validates caller context against
 * role boundaries, and ensures safe fallbacks.
 */
export const useSmartBack = (defaultFallback) => {
  const navigate = useNavigate();
  const location = useLocation();

  const getEffectiveRole = () => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return (user?.role || localStorage.getItem('userRole') || '').toLowerCase();
    } catch (_) {
      return (localStorage.getItem('userRole') || '').toLowerCase();
    }
  };

  const handleBack = (overrideFallback) => {
    const role = getEffectiveRole();
    const candidateFrom = location.state?.from;

    // 1. If explicit caller path was provided in route state, ensure it is role-safe
    if (candidateFrom && isRoleSafePath(candidateFrom, role)) {
      navigate(candidateFrom);
      return;
    }

    // 2. If override fallback was provided and is role-safe
    if (overrideFallback && isRoleSafePath(overrideFallback, role)) {
      navigate(overrideFallback);
      return;
    }

    // 3. If default fallback was provided and is role-safe
    if (defaultFallback && isRoleSafePath(defaultFallback, role)) {
      navigate(defaultFallback);
      return;
    }

    // 4. Fallback to role-aware canonical events route
    const fallback = getRoleEventsRoute(role);
    navigate(fallback, { replace: true });
  };

  return {
    handleBack,
    role: getEffectiveRole(),
    getRoleEventsRoute,
    getRoleHomeRoute,
    getRoleTransactionsRoute,
    getRoleHubRoute,
    getRoleEventSubRoute,
    isRoleSafePath
  };
};

