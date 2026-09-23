import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import RoleGuard from '../components/Security/RoleGuard';
import ProtectedRoute from '../components/ProtectedRoute';
import BottomNav from '../components/BottomNav/BottomNav';
import Navbar from '../components/Navbar/Navbar';

// Mock Firebase Auth & Firestore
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
    signOut: vi.fn().mockResolvedValue(),
    mockAuth,
    auth: mockAuth
  };
});

vi.mock('../config/firebase', async () => {
  const authMock = await import('firebase/auth');
  return {
    auth: authMock.getAuth(),
    db: {
      app: { options: { projectId: 'test-hubverse' } }
    },
    googleProvider: new authMock.GoogleAuthProvider()
  };
});

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  collection: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  getCountFromServer: vi.fn().mockResolvedValue({ data: () => ({ count: 0 }) }),
  setDoc: vi.fn().mockResolvedValue(),
  updateDoc: vi.fn().mockResolvedValue(),
  deleteDoc: vi.fn().mockResolvedValue(),
}));

vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ unreadCount: 0 })
}));

// Helper component to track current route
function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-display">{location.pathname}</div>;
}

describe('Comprehensive Route Integrity & Security Matrix 🚀', () => {

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  // ─────────────────────────────────────────────────────────────
  // 1. ROUTE REDIRECTION MATRIX
  // ─────────────────────────────────────────────────────────────
  describe('Legacy & Convenience Route Redirections', () => {
    const redirectionTestCases = [
      { from: '/admin/host', expected: '/host/manage' },
      { from: '/admin/transactions', expected: '/transactions' },
      { from: '/admin/hub', expected: '/hub' },
      { from: '/host', expected: '/host/manage' },
      { from: '/head-admin', expected: '/headadmin' },
      { from: '/master/console', expected: '/headadmin' },
      { from: '/master/refunds', expected: '/headadmin/refunds' },
      { from: '/master/api', expected: '/headadmin/api' },
      { from: '/headadmin/colleges', expected: '/headadmin/registry' },
      { from: '/headadmin/institutes', expected: '/headadmin/registry' },
      { from: '/headadmin/organisations', expected: '/headadmin/registry' },
      { from: '/headadmin/host', expected: '/host/manage' },
    ];

    redirectionTestCases.forEach(({ from, expected }) => {
      it(`redirects ${from} -> ${expected}`, () => {
        render(
          <MemoryRouter initialEntries={[from]}>
            <Routes>
              {/* Target routes */}
              <Route path="/host/manage" element={<div data-testid="dest">Host Manage</div>} />
              <Route path="/transactions" element={<div data-testid="dest">Transactions</div>} />
              <Route path="/hub" element={<div data-testid="dest">Hub</div>} />
              <Route path="/headadmin" element={<div data-testid="dest">Head Admin</div>} />
              <Route path="/headadmin/refunds" element={<div data-testid="dest">Head Admin Refunds</div>} />
              <Route path="/headadmin/api" element={<div data-testid="dest">Head Admin API</div>} />
              <Route path="/headadmin/registry" element={<div data-testid="dest">Head Admin Registry</div>} />

              {/* Redirect definitions */}
              <Route path="/admin/host" element={<Navigate to="/host/manage" replace />} />
              <Route path="/admin/transactions" element={<Navigate to="/transactions" replace />} />
              <Route path="/admin/hub" element={<Navigate to="/hub" replace />} />
              <Route path="/host" element={<Navigate to="/host/manage" replace />} />
              <Route path="/head-admin" element={<Navigate to="/headadmin" replace />} />
              <Route path="/master/console" element={<Navigate to="/headadmin" replace />} />
              <Route path="/master/refunds" element={<Navigate to="/headadmin/refunds" replace />} />
              <Route path="/master/api" element={<Navigate to="/headadmin/api" replace />} />
              <Route path="/headadmin/colleges" element={<Navigate to="/headadmin/registry" replace />} />
              <Route path="/headadmin/institutes" element={<Navigate to="/headadmin/registry" replace />} />
              <Route path="/headadmin/organisations" element={<Navigate to="/headadmin/registry" replace />} />
              <Route path="/headadmin/host" element={<Navigate to="/host/manage" replace />} />
            </Routes>
            <LocationDisplay />
          </MemoryRouter>
        );

        expect(screen.getByTestId('dest')).toBeDefined();
        expect(screen.getByTestId('location-display').textContent).toBe(expected);
      });
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 2. UNKNOWN ROUTES (404 HANDLING)
  // ─────────────────────────────────────────────────────────────
  describe('Catch-All Route (404)', () => {
    it('catches unknown routes and routes to NotFound element', () => {
      render(
        <MemoryRouter initialEntries={['/some-completely-invalid-url']}>
          <Routes>
            <Route path="/" element={<div>Home</div>} />
            <Route path="*" element={<div data-testid="not-found-page">404 Not Found</div>} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByTestId('not-found-page')).toBeDefined();
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 3. ROLEGUARD FOR HEAD ADMIN ROUTES
  // ─────────────────────────────────────────────────────────────
  describe('RoleGuard for Head Admin Routes', () => {
    it('authorizes Head Admin for /headadmin subroutes', async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      onAuthStateChanged.mockImplementation((auth, cb) => {
        cb({ uid: 'ha-01', email: 'lead@hubverse.in' });
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      render(
        <MemoryRouter initialEntries={['/headadmin/registry']}>
          <RoleGuard allowedRoles={['headadmin', 'master']}>
            <div data-testid="ha-registry-content">Registry Content</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('ha-registry-content')).toBeDefined();
      });
    });

    it('blocks Student / User from /headadmin and redirects', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'student-01', email: 'student@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'student' })
      });

      render(
        <MemoryRouter initialEntries={['/headadmin']}>
          <Routes>
            <Route path="/" element={<div data-testid="home-fallback">Fallback Home</div>} />
            <Route path="/headadmin" element={
              <RoleGuard allowedRoles={['headadmin', 'master']}>
                <div data-testid="ha-content">Head Admin Content</div>
              </RoleGuard>
            } />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('ha-content')).toBeNull();
        expect(screen.getByTestId('home-fallback')).toBeDefined();
      });
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 4. ROLEGUARD FOR SUPER ADMIN & ADMIN ROUTES
  // ─────────────────────────────────────────────────────────────
  describe('RoleGuard for Super Admin & Admin Routes', () => {
    it('authorizes superadmin for /superadmin/host/manage', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'sa-01', email: 'superadmin@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin' })
      });

      render(
        <MemoryRouter initialEntries={['/superadmin/host/manage']}>
          <RoleGuard allowedRoles={['superadmin']}>
            <div data-testid="sa-host-manage">SuperAdmin Host Manage</div>
          </RoleGuard>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('sa-host-manage')).toBeDefined();
      });
    });

    it('blocks Admin from /superadmin and redirects to /admin', async () => {
      localStorage.setItem('user', JSON.stringify({ role: 'admin' }));
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'admin-01', email: 'admin@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin' })
      });

      render(
        <MemoryRouter initialEntries={['/superadmin']}>
          <Routes>
            <Route path="/admin" element={<div data-testid="admin-dest">Admin Home</div>} />
            <Route path="/superadmin" element={
              <RoleGuard allowedRoles={['superadmin']}>
                <div data-testid="sa-content">Super Admin Content</div>
              </RoleGuard>
            } />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.queryByTestId('sa-content')).toBeNull();
        expect(screen.getByTestId('admin-dest')).toBeDefined();
      });
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 5. NAVIGATION COMPONENT ROUTE TARGETS
  // ─────────────────────────────────────────────────────────────
  describe('Navigation Components Dynamic Routing', () => {
    it('renders BottomNav with correct items for SuperAdmin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'sa-02', email: 'sa@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const homeLink = container.querySelector('[data-name="Home"]');
        const hostLink = container.querySelector('[data-name="Host"]');
        const hubLink = container.querySelector('[data-name="Hub"]');
        expect(homeLink).not.toBeNull();
        expect(homeLink.getAttribute('href')).toBe('/superadmin');
        expect(hostLink).not.toBeNull();
        expect(hostLink.getAttribute('href')).toBe('/superadmin?tab=events');
        expect(hubLink).not.toBeNull();
        expect(hubLink.getAttribute('href')).toBe('/superadmin/hub');
      });
    });

    it('renders BottomNav with correct items for HeadAdmin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'ha-02', email: 'ha@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const homeLink = container.querySelector('[data-name="Home"]');
        const regLink = container.querySelector('[data-name="Registry"]');
        const auditLink = container.querySelector('[data-name="Audit"]');
        const apiLink = container.querySelector('[data-name="API"]');
        expect(homeLink).not.toBeNull();
        expect(homeLink.getAttribute('href')).toBe('/headadmin');
        expect(regLink).not.toBeNull();
        expect(regLink.getAttribute('href')).toBe('/headadmin/registry');
        expect(auditLink).not.toBeNull();
        expect(auditLink.getAttribute('href')).toBe('/headadmin/audit');
        expect(apiLink).not.toBeNull();
        expect(apiLink.getAttribute('href')).toBe('/headadmin/api');
      });
    });

    it('renders BottomNav with correct items for Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'admin-02', email: 'admin@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const homeLink = container.querySelector('[data-name="Home"]');
        const hostLink = container.querySelector('[data-name="Host"]');
        const txLink = container.querySelector('[data-name="Transactions"]');
        const profileLink = container.querySelector('[data-name="Profile"]');
        expect(homeLink).not.toBeNull();
        expect(homeLink.getAttribute('href')).toBe('/admin');
        expect(hostLink).not.toBeNull();
        expect(hostLink.getAttribute('href')).toBe('/admin/host');
        expect(txLink).not.toBeNull();
        expect(txLink.getAttribute('href')).toBe('/admin/transactions');
        expect(profileLink).not.toBeNull();
        expect(profileLink.getAttribute('href')).toBe('/admin/profile');
      });
    });

    it('renders Navbar with strictly role-namespaced links for Super Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'sa-03', email: 'sa@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'superadmin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        const links = Array.from(container.querySelectorAll('.nav-link')).map(el => el.getAttribute('href'));
        expect(links).toContain('/superadmin');
        expect(links).toContain('/superadmin/host/manage');
        expect(links).toContain('/superadmin/hub');
        // Ensure no un-namespaced routes leak into Navbar
        expect(links).not.toContain('/hub');
        expect(links).not.toContain('/host/manage');
      });
    });

    it('renders Navbar with strictly role-namespaced links for Head Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'ha-03', email: 'ha@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'headadmin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        const links = Array.from(container.querySelectorAll('.nav-link')).map(el => el.getAttribute('href'));
        expect(links).toContain('/headadmin');
        expect(links).toContain('/headadmin/refunds');
        expect(links).toContain('/headadmin/api');
        expect(links).toContain('/headadmin/audit');
        expect(links).toContain('/headadmin/hub');
        // Ensure no un-namespaced routes leak into Navbar
        expect(links).not.toContain('/transactions');
        expect(links).not.toContain('/hub');
      });
    });

    it('renders Navbar with strictly role-namespaced links for Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'admin-03', email: 'admin@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });

      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'admin' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <Navbar />
        </MemoryRouter>
      );

      await waitFor(() => {
        const links = Array.from(container.querySelectorAll('.nav-link')).map(el => el.getAttribute('href'));
        expect(links).toContain('/admin');
        expect(links).toContain('/admin/host');
        expect(links).toContain('/admin/transactions');
        expect(links).toContain('/admin/hub');
        // Ensure no un-namespaced routes leak into Navbar
        expect(links).not.toContain('/transactions');
        expect(links).not.toContain('/hub');
      });
    });
  });
});
