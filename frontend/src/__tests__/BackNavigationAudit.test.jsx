import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { 
  getRoleHomeRoute, 
  getRoleEventsRoute, 
  getRoleTransactionsRoute, 
  getRoleHubRoute, 
  getRoleEventSubRoute, 
  isRoleSafePath, 
  useSmartBack 
} from '../utils/navigation';
import HostEventManagementCard from '../components/Host/HostEventManagementCard';

// 🛡️ Mock Firebase Auth & Firestore
vi.mock('firebase/auth', () => {
  const onAuthStateChanged = vi.fn((cb) => {
    cb(null);
    return () => {};
  });
  const mockAuth = { onAuthStateChanged, currentUser: { uid: 'sa-001', email: 'superadmin@hubverse.in' }, signOut: vi.fn() };
  return {
    getAuth: vi.fn(() => mockAuth),
    onAuthStateChanged: vi.fn((auth, cb) => auth.onAuthStateChanged(cb)),
    signOut: vi.fn().mockResolvedValue(),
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
    db: {
      app: { options: { projectId: 'hubverse-test' } }
    },
    functions: {},
    storage: {},
    googleProvider: new authMock.GoogleAuthProvider()
  };
});

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  doc: vi.fn(() => ({ id: 'mock-doc' })),
  getDoc: vi.fn().mockResolvedValue({ exists: () => true, data: () => ({ role: 'superadmin' }) }),
  collection: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ docs: [], empty: true, forEach: () => {} }),
  onSnapshot: vi.fn((q, cb) => {
    if (typeof cb === 'function') cb({ docs: [], empty: true, exists: () => true, data: () => ({}) });
    return () => {};
  }),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  getCountFromServer: vi.fn().mockResolvedValue({ data: () => ({ count: 0 }) }),
  setDoc: vi.fn().mockResolvedValue(),
  updateDoc: vi.fn().mockResolvedValue(),
  addDoc: vi.fn().mockResolvedValue({ id: 'test-doc' }),
  deleteDoc: vi.fn().mockResolvedValue(),
  serverTimestamp: vi.fn(() => ({ seconds: Date.now() / 1000 })),
}));

vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ unreadCount: 0, addToast: vi.fn() })
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'sa-001', email: 'superadmin@hubverse.in' },
    userData: { role: 'superadmin', email: 'superadmin@hubverse.in' },
    role: 'superadmin',
    loading: false
  })
}));

describe('Role-Aware Back-Navigation & Context Isolation Suite 🛡️', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe('1. Canonical Role Route Resolution', () => {
    it('resolves home routes accurately for all 4 roles', () => {
      expect(getRoleHomeRoute('superadmin')).toBe('/superadmin');
      expect(getRoleHomeRoute('SUPERADMIN')).toBe('/superadmin');
      expect(getRoleHomeRoute('headadmin')).toBe('/headadmin');
      expect(getRoleHomeRoute('master')).toBe('/headadmin');
      expect(getRoleHomeRoute('admin')).toBe('/admin');
      expect(getRoleHomeRoute('host')).toBe('/host/manage');
      expect(getRoleHomeRoute('student')).toBe('/');
    });

    it('resolves event management routes accurately without cross-role leakage', () => {
      expect(getRoleEventsRoute('superadmin')).toBe('/superadmin?tab=events');
      expect(getRoleEventsRoute('headadmin')).toBe('/headadmin/events');
      expect(getRoleEventsRoute('master')).toBe('/headadmin/events');
      expect(getRoleEventsRoute('admin')).toBe('/admin/host');
      expect(getRoleEventsRoute('host')).toBe('/host/manage');
      expect(getRoleEventsRoute('volunteer')).toBe('/my-events');
    });

    it('resolves namespaced sub-routes accurately', () => {
      expect(getRoleEventSubRoute('superadmin', 'resources', 'evt-101')).toBe('/superadmin/host/resources/evt-101');
      expect(getRoleEventSubRoute('superadmin', 'attendees', 'evt-101')).toBe('/superadmin/host/attendees/evt-101');
      expect(getRoleEventSubRoute('superadmin', 'create')).toBe('/superadmin/host/create');
      expect(getRoleEventSubRoute('admin', 'resources', 'evt-101')).toBe('/admin/host/resources/evt-101');
      expect(getRoleEventSubRoute('headadmin', 'resources', 'evt-101')).toBe('/headadmin/host/resources/evt-101');
      expect(getRoleEventSubRoute('host', 'resources', 'evt-101')).toBe('/host/resources/evt-101');
    });
  });

  describe('2. Role-Safe State Validation (isRoleSafePath)', () => {
    it('strictly accepts only superadmin routes for superadmin', () => {
      expect(isRoleSafePath('/superadmin', 'superadmin')).toBe(true);
      expect(isRoleSafePath('/superadmin?tab=events', 'superadmin')).toBe(true);
      expect(isRoleSafePath('/superadmin/host/resources/123', 'superadmin')).toBe(true);

      // Must reject cross-role routes
      expect(isRoleSafePath('/admin', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/admin/host', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/host/manage', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/headadmin', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/transactions', 'superadmin')).toBe(false);
    });

    it('strictly accepts only admin routes for admin', () => {
      expect(isRoleSafePath('/admin', 'admin')).toBe(true);
      expect(isRoleSafePath('/admin/host', 'admin')).toBe(true);
      expect(isRoleSafePath('/admin/transactions', 'admin')).toBe(true);

      // Must reject cross-role routes
      expect(isRoleSafePath('/superadmin', 'admin')).toBe(false);
      expect(isRoleSafePath('/headadmin', 'admin')).toBe(false);
    });

    it('rejects administrative routes for normal students/users', () => {
      expect(isRoleSafePath('/', 'student')).toBe(true);
      expect(isRoleSafePath('/browse', 'student')).toBe(true);
      expect(isRoleSafePath('/admin', 'student')).toBe(false);
      expect(isRoleSafePath('/superadmin', 'student')).toBe(false);
      expect(isRoleSafePath('/headadmin', 'student')).toBe(false);
    });
  });

  describe('3. useSmartBack Hook Behavior', () => {
    it('returns to location.state.from when caller context is present and role-safe', () => {
      localStorage.setItem('user', JSON.stringify({ role: 'superadmin' }));
      let backInvoked = false;
      const TestBackComponent = () => {
        const { handleBack } = useSmartBack();
        return (
          <button onClick={() => { handleBack(); backInvoked = true; }}>
            Back
          </button>
        );
      };

      const DestinationComponent = () => <div data-testid="returned-to-superadmin">Returned!</div>;

      render(
        <MemoryRouter initialEntries={[{ pathname: '/superadmin/host/resources/test-event', state: { from: '/superadmin?tab=events' } }]}>
          <Routes>
            <Route path="/superadmin/host/resources/:eventId" element={<TestBackComponent />} />
            <Route path="/superadmin" element={<DestinationComponent />} />
          </Routes>
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Back'));
      expect(backInvoked).toBe(true);
      expect(screen.getByTestId('returned-to-superadmin')).toBeDefined();
    });

    it('REJECTS cross-role location.state.from (e.g. /host/manage or /admin) and falls back to /superadmin?tab=events', () => {
      localStorage.setItem('user', JSON.stringify({ role: 'superadmin' }));
      const TestBackComponent = () => {
        const { handleBack } = useSmartBack();
        return <button onClick={() => handleBack()}>Back</button>;
      };

      const DestinationSafe = () => <div data-testid="safe-superadmin">Safe Return</div>;
      const DestinationForbidden = () => <div data-testid="forbidden-admin">Admin Reached</div>;

      render(
        <MemoryRouter initialEntries={[{ pathname: '/superadmin/host/resources/test-event', state: { from: '/admin/host' } }]}>
          <Routes>
            <Route path="/superadmin/host/resources/:eventId" element={<TestBackComponent />} />
            <Route path="/superadmin" element={<DestinationSafe />} />
            <Route path="/admin/host" element={<DestinationForbidden />} />
          </Routes>
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Back'));
      // Must NOT navigate to /admin/host; must navigate to /superadmin?tab=events
      expect(screen.getByTestId('safe-superadmin')).toBeDefined();
      expect(screen.queryByTestId('forbidden-admin')).toBeNull();
    });

    it('falls back cleanly to role-aware route when location.state is missing (direct access / refresh)', () => {
      localStorage.setItem('user', JSON.stringify({ role: 'superadmin' }));

      const TestBackComponent = () => {
        const { handleBack } = useSmartBack();
        return <button onClick={() => handleBack()}>Back</button>;
      };

      const DestinationComponent = () => <div data-testid="fallback-superadmin">SuperAdmin Fallback</div>;

      render(
        <MemoryRouter initialEntries={['/superadmin/host/resources/test-event']}>
          <Routes>
            <Route path="/superadmin/host/resources/:eventId" element={<TestBackComponent />} />
            <Route path="/superadmin" element={<DestinationComponent />} />
          </Routes>
        </MemoryRouter>
      );

      fireEvent.click(screen.getByText('Back'));
      expect(screen.getByTestId('fallback-superadmin')).toBeDefined();
    });
  });

  describe('4. HostEventManagementCard Role-Namespaced Navigation', () => {
    const mockEvent = {
      id: 'event-xyz',
      title: 'Dev Innovation Conclave',
      date: new Date().toISOString(),
      venue: 'Auditorium A',
      type: 'event',
      price: 'Free',
      registrationsCount: 42,
      capacity: 100,
    };

    it('navigates to /superadmin/host/resources/:eventId when inside superadmin context', () => {
      const Inspector = () => {
        return (
          <div data-testid="target">
            Namespaced Resources Reached
          </div>
        );
      };

      render(
        <MemoryRouter initialEntries={['/superadmin?tab=events']}>
          <Routes>
            <Route
              path="/superadmin"
              element={
                <HostEventManagementCard
                  event={mockEvent}
                  onShare={vi.fn()}
                  onAnnounce={vi.fn()}
                  onDelete={vi.fn()}
                  onExportStats={vi.fn()}
                />
              }
            />
            <Route path="/superadmin/host/resources/:eventId" element={<Inspector />} />
            <Route path="/superadmin/host/attendees/:eventId" element={<Inspector />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify card rendered
      expect(screen.getByText('Dev Innovation Conclave')).toBeDefined();

      // Click Resources button
      const resourcesBtn = screen.getByText('Resources');
      fireEvent.click(resourcesBtn);

      expect(screen.getByTestId('target')).toBeDefined();
    });
  });

  describe('5. SuperAdminConsole Tab Synchronization', () => {
    it('restores activeTab=events directly from search params (?tab=events)', async () => {
      const SuperAdminConsole = (await import('../pages/SuperAdminConsole/SuperAdminConsole')).default;

      render(
        <MemoryRouter initialEntries={['/superadmin?tab=events']}>
          <Routes>
            <Route path="/superadmin" element={<SuperAdminConsole />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify Manage Events header is active
      expect(screen.getByText('Manage Events')).toBeDefined();
      expect(screen.getByText('Host Operations')).toBeDefined();
    }, 15000);
  });

  describe('6. Peripheral Module Role-Aware Navigation', () => {
    it('ensures TransactionCenter navigates to /superadmin?tab=events when superadmin clicks Host', async () => {
      const TransactionCenter = (await import('../pages/TransactionCenter/TransactionCenter')).default;
      localStorage.setItem('user', JSON.stringify({ role: 'superadmin' }));

      const Destination = () => <div data-testid="sa-events">SuperAdmin Events</div>;

      render(
        <MemoryRouter initialEntries={['/superadmin/transactions']}>
          <Routes>
            <Route path="/superadmin/transactions" element={<TransactionCenter />} />
            <Route path="/superadmin" element={<Destination />} />
          </Routes>
        </MemoryRouter>
      );

      const navLinks = document.querySelector('.tc-nav-links');
      expect(navLinks).toBeDefined();

      const hostLink = Array.from(navLinks.querySelectorAll('.tc-nav-link')).find(el => el.textContent.trim() === 'Host');
      expect(hostLink).toBeDefined();

      fireEvent.click(hostLink);
      expect(screen.getByTestId('sa-events')).toBeDefined();
    });
  });
});
