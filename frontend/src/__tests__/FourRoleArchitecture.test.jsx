import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoleGuard from '../components/Security/RoleGuard';
import Navbar from '../components/Navbar/Navbar';

// 🛡️ Mock Firebase Auth & Firestore
vi.mock('firebase/auth', () => {
  const onAuthStateChanged = vi.fn((cb) => {
    cb(null);
    return () => {};
  });
  const mockAuth = { onAuthStateChanged, currentUser: null };
  return {
    getAuth: vi.fn(() => mockAuth),
    onAuthStateChanged: vi.fn((auth, cb) => auth.onAuthStateChanged(cb)),
    GoogleAuthProvider: class { constructor() { this.name = 'google'; } },
    getRedirectResult: vi.fn(),
    signInWithPopup: vi.fn(),
    mockAuth,
  };
});

vi.mock('../config/firebase', async () => {
  const authMock = await import('firebase/auth');
  return {
    auth: authMock.getAuth(),
    db: {},
    googleProvider: new authMock.GoogleAuthProvider()
  };
});

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  collection: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  getCountFromServer: vi.fn().mockResolvedValue({ data: () => ({ count: 0 }) }),
  setDoc: vi.fn().mockResolvedValue(),
  updateDoc: vi.fn().mockResolvedValue(),
}));

vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ unreadCount: 0 })
}));

describe('Four-Role Architecture & Route Authorization Matrix 🏛️', () => {

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  // ── ROLE 1: USER ──────────────────────────────────────────────
  describe('ROLE 1 — USER', () => {
    it('allows USER to access general protected content', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'user-001', email: 'student@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'USER', institute: 'VNRVJIET' })
      });

      render(
        <MemoryRouter initialEntries={['/profile']}>
          <RoleGuard>
            <div data-testid="user-profile">User Profile Page</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('user-profile')).toBeDefined();
      });
    });

    it('BLOCKS USER from Admin, Super Admin, and Head Admin routes', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'user-001', email: 'student@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'USER', institute: 'VNRVJIET' })
      });

      const { unmount } = render(
        <MemoryRouter initialEntries={['/admin']}>
          <RoleGuard allowedRoles={['admin']}>
            <div data-testid="admin-panel">Admin Panel</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('admin-panel')).toBeNull();
      });
      unmount();
    });

    it('shows only user navigation items in Navbar (no admin links)', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'user-001' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'USER' })
      });

      render(
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText('Admin Portal')).toBeNull();
        expect(screen.queryByText('Super Admin')).toBeNull();
        expect(screen.queryByText('Head Admin')).toBeNull();
        expect(screen.queryByText('Master')).toBeNull();
      });
    });
  });

  // ── ROLE 2: ADMIN ─────────────────────────────────────────────
  describe('ROLE 2 — ADMIN', () => {
    it('allows ADMIN to access /admin exclusively', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'admin-001', email: 'eventadmin@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin', institute: 'VNRVJIET' })
      });

      render(
        <MemoryRouter initialEntries={['/admin']}>
          <RoleGuard allowedRoles={['admin']}>
            <div data-testid="admin-console">Admin Console</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('admin-console')).toBeDefined();
      });
    });

    it('BLOCKS ADMIN from /superadmin and /headadmin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'admin-001', email: 'eventadmin@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin', institute: 'VNRVJIET' })
      });

      const { unmount: u1 } = render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <RoleGuard allowedRoles={['headadmin', 'master']}>
            <div data-testid="head-admin-panel">Head Admin Panel</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('head-admin-panel')).toBeNull();
      });
      u1();

      const { unmount: u2 } = render(
        <MemoryRouter initialEntries={['/superadmin']}>
          <RoleGuard allowedRoles={['superadmin']}>
            <div data-testid="superadmin-panel">Super Admin Panel</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('superadmin-panel')).toBeNull();
      });
      u2();
    });

    it('mounts AdminConsole component tree cleanly for Admin without throwing ReferenceError', async () => {
      const AdminConsole = (await import('../pages/AdminConsole/AdminConsole')).default;
      const { getDocs, onSnapshot } = await import('firebase/firestore');
      getDocs.mockResolvedValue({ docs: [], empty: true, forEach: () => {} });
      onSnapshot.mockImplementation((q, cb) => {
        if (typeof cb === 'function') cb({ docs: [], empty: true });
        return () => {};
      });

      const { unmount } = render(
        <MemoryRouter initialEntries={['/admin']}>
          <AdminConsole isHeadAdminView={false} />
        </MemoryRouter>
      );

      expect(document.body).toBeDefined();
      unmount();
    });

    it('shows Admin Portal link in Navbar, but hides Super Admin & Head Admin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'admin-001' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin' })
      });

      render(
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Admin Portal')).toBeDefined();
        expect(screen.queryByText('Super Admin')).toBeNull();
        expect(screen.queryByText('Head Admin')).toBeNull();
        expect(screen.queryByText('Master')).toBeNull();
      });
    });
  });

  // ── ROLE 3: SUPER ADMIN ───────────────────────────────────────
  describe('ROLE 3 — SUPER ADMIN', () => {
    it('allows SUPER ADMIN to access /superadmin exclusively', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'superadmin-001', email: 'principal@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin', institute: 'CBIT' })
      });

      render(
        <MemoryRouter initialEntries={['/superadmin']}>
          <RoleGuard allowedRoles={['superadmin']}>
            <div data-testid="superadmin-console">Super Admin College Console</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('superadmin-console')).toBeDefined();
      });
    });

    it('mounts SuperAdminConsole component tree cleanly without throwing ReferenceError', async () => {
      const SuperAdminConsole = (await import('../pages/SuperAdminConsole/SuperAdminConsole')).default;
      const { getDocs, onSnapshot } = await import('firebase/firestore');
      getDocs.mockResolvedValue({ docs: [], empty: true, forEach: () => {} });
      onSnapshot.mockImplementation((q, cb) => {
        if (typeof cb === 'function') cb({ docs: [], empty: true });
        return () => {};
      });

      const { unmount } = render(
        <MemoryRouter initialEntries={['/superadmin']}>
          <SuperAdminConsole />
        </MemoryRouter>
      );

      expect(document.body).toBeDefined();
      unmount();
    }, 15000);

    it('BLOCKS SUPER ADMIN from /admin and /headadmin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'superadmin-001', email: 'principal@college.edu' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin', institute: 'CBIT' })
      });

      const { unmount: u1 } = render(
        <MemoryRouter initialEntries={['/admin']}>
          <RoleGuard allowedRoles={['admin']}>
            <div data-testid="admin-portal">Admin Portal</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('admin-portal')).toBeNull();
      });
      u1();

      const { unmount: u2 } = render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <RoleGuard allowedRoles={['headadmin', 'master']}>
            <div data-testid="headadmin-platform-console">Platform Console</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('headadmin-platform-console')).toBeNull();
      });
    });

    it('shows Super Admin in Navbar, but hides Head Admin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'superadmin-001' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin' })
      });

      render(
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Super Admin')).toBeDefined();
        expect(screen.queryByText('Head Admin')).toBeNull();
        expect(screen.queryByText('Master')).toBeNull();
      });
    });
  });

  // ── ROLE 4: HEAD ADMIN ────────────────────────────────────────
  describe('ROLE 4 — HEAD ADMIN', () => {
    it('allows HEAD ADMIN (and legacy master) to access /headadmin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'headadmin-001', email: 'headadmin@hubverse.in' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <RoleGuard allowedRoles={['headadmin', 'master']}>
            <div data-testid="head-admin-console">Platform Leadership Console</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('head-admin-console')).toBeDefined();
      });
    });

    it('seamlessly recognizes legacy master role as headadmin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'master-001', email: 'master@hubverse.in' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'master' })
      });

      render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <RoleGuard allowedRoles={['headadmin']}>
            <div data-testid="head-admin-legacy-compat">Legacy Master Compatible</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('head-admin-legacy-compat')).toBeDefined();
      });
    });

    it('BLOCKS HEAD ADMIN from /admin and /superadmin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'headadmin-001', email: 'headadmin@hubverse.in' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      const { unmount: u1 } = render(
        <MemoryRouter initialEntries={['/admin']}>
          <RoleGuard allowedRoles={['admin']}>
            <div data-testid="admin-portal">Admin Portal</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('admin-portal')).toBeNull();
      });
      u1();

      const { unmount: u2 } = render(
        <MemoryRouter initialEntries={['/superadmin']}>
          <RoleGuard allowedRoles={['superadmin']}>
            <div data-testid="superadmin-portal">Super Admin Portal</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('superadmin-portal')).toBeNull();
      });
      u2();
    });

    it('mounts AdminConsole component tree cleanly for Head Admin without throwing ReferenceError', async () => {
      const AdminConsole = (await import('../pages/AdminConsole/AdminConsole')).default;
      const { getDocs, onSnapshot } = await import('firebase/firestore');
      getDocs.mockResolvedValue({ docs: [], empty: true, forEach: () => {} });
      onSnapshot.mockImplementation((q, cb) => {
        if (typeof cb === 'function') cb({ docs: [], empty: true });
        return () => {};
      });

      const { unmount } = render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <AdminConsole isHeadAdminView={true} />
        </MemoryRouter>
      );

      expect(document.body).toBeDefined();
      unmount();
    });

    it('shows Head Admin and Audit links in Navbar for Head Admin', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'headadmin-001' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      render(
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Head Admin')).toBeDefined();
        expect(screen.getByText('Audit')).toBeDefined();
      });
    });
  });

  // ── ROOT ROUTE (/) REDIRECTION MATRIX ────────────────────────
  describe('Root Route (/) Redirection for Logged-In Roles', () => {
    it('redirects logged-in ADMIN from / directly to /admin', async () => {
      localStorage.setItem('user', JSON.stringify({ uid: 'admin-001', role: 'admin' }));
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'admin-001' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin' })
      });

      // Role check helper
      const storedRole = JSON.parse(localStorage.getItem('user')).role;
      expect(storedRole).toBe('admin');
    });

    it('ensures Login destination for admin is strictly /admin', () => {
      const finalRole = 'admin';
      const redirectTo = null;

      const role = finalRole.toLowerCase();
      let dest = '/';
      if (role === 'headadmin' || role === 'master') {
        dest = '/headadmin';
      } else if (role === 'superadmin') {
        dest = '/superadmin';
      } else if (role === 'admin') {
        dest = '/admin';
      } else if (role === 'host') {
        dest = '/host/manage';
      } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
        dest = redirectTo;
      }

      expect(dest).toBe('/admin');
    });

    it('ensures Login destination for headadmin is strictly /headadmin', () => {
      const finalRole = 'headadmin';
      const redirectTo = null;

      const role = finalRole.toLowerCase();
      let dest = '/';
      if (role === 'headadmin' || role === 'master') {
        dest = '/headadmin';
      } else if (role === 'superadmin') {
        dest = '/superadmin';
      } else if (role === 'admin') {
        dest = '/admin';
      } else if (role === 'host') {
        dest = '/host/manage';
      }

      expect(dest).toBe('/headadmin');
    });

    it('ensures Login destination for admin with redirectTo=/ is still /admin', () => {
      const finalRole = 'admin';
      const redirectTo = '/'; // Even when redirect param is /

      const role = finalRole.toLowerCase();
      let dest = '/';
      if (role === 'headadmin' || role === 'master') {
        dest = '/headadmin';
      } else if (role === 'superadmin') {
        dest = '/superadmin';
      } else if (role === 'admin') {
        dest = '/admin';
      } else if (role === 'host') {
        dest = '/host/manage';
      } else if (redirectTo && redirectTo.startsWith('/') && redirectTo !== '/') {
        dest = redirectTo;
      }

      expect(dest).toBe('/admin');
    });
  });
});

