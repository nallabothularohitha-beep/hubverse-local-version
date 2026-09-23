import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// ── Mock Firebase Modules ───────────────────────────────────────────────────
vi.mock('firebase/auth', () => {
  const onAuthStateChanged = vi.fn((cb) => {
    cb({ uid: 'test-user-123', email: 'admin@vnrvjiet.in' });
    return () => {};
  });
  const mockAuth = {
    currentUser: { uid: 'test-user-123', email: 'admin@vnrvjiet.in' },
    onAuthStateChanged
  };
  return {
    getAuth: vi.fn(() => mockAuth),
    onAuthStateChanged: vi.fn((auth, cb) => auth.onAuthStateChanged(cb)),
    GoogleAuthProvider: class { constructor() { this.name = 'google'; } },
    signOut: vi.fn().mockResolvedValue(),
    mockAuth,
    auth: mockAuth
  };
});

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((db, col, id) => ({ path: `${col}/${id}`, id })),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false, data: () => ({}) }),
  collection: vi.fn((db, col) => ({ path: col })),
  query: vi.fn((...args) => ({ queryArgs: args })),
  where: vi.fn((field, op, val) => ({ field, op, val })),
  getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => 'MOCK_TIMESTAMP'),
  addDoc: vi.fn().mockResolvedValue({ id: 'new-doc-id' }),
  updateDoc: vi.fn().mockResolvedValue(),
  setDoc: vi.fn().mockResolvedValue(),
  onSnapshot: vi.fn((q, cb) => {
    cb({ docs: [] });
    return () => {};
  })
}));

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(() => ({})),
  httpsCallable: vi.fn(() => vi.fn().mockResolvedValue({ data: { success: true } }))
}));

vi.mock('../config/firebase', async () => {
  const authMock = await import('firebase/auth');
  return {
    auth: authMock.getAuth(),
    db: {
      app: { options: { projectId: 'test-hubverse' } }
    },
    functions: {},
    googleProvider: new authMock.GoogleAuthProvider()
  };
});

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate
  };
});

// Mock Auth Context
const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

// Mock Notification Context
vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({
    unreadCount: 0,
    notifications: [],
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn()
  })
}));

// Mock Profile component to test wrapper boundaries cleanly
vi.mock('../pages/Profile/Profile', () => ({
  default: () => <div data-testid="profile-inner-view">Profile Component Mounted</div>
}));

// Import Components Under Test
import AdminProfile from '../pages/Profile/AdminProfile';
import HeadAdminProfile from '../pages/Profile/HeadAdminProfile';
import StudentProfile from '../pages/Profile/StudentProfile';
import SuperAdminProfile from '../pages/Profile/SuperAdminProfile';
import AcademicManagement from '../pages/SuperAdminConsole/AcademicManagement';
import Hub from '../pages/Hub/Hub';
import TransactionCenter from '../pages/TransactionCenter/TransactionCenter';

describe('Profile Wrappers & Academic Management Suite 🛡️', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Role-Specific Profile Page Wrappers', () => {
    it('mounts AdminProfile cleanly and renders inner Profile component', () => {
      render(
        <MemoryRouter>
          <AdminProfile />
        </MemoryRouter>
      );
      expect(screen.getByTestId('profile-inner-view')).toBeInTheDocument();
    });

    it('mounts HeadAdminProfile cleanly and renders inner Profile component', () => {
      render(
        <MemoryRouter>
          <HeadAdminProfile />
        </MemoryRouter>
      );
      expect(screen.getByTestId('profile-inner-view')).toBeInTheDocument();
    });

    it('mounts StudentProfile cleanly and renders inner Profile component', () => {
      render(
        <MemoryRouter>
          <StudentProfile />
        </MemoryRouter>
      );
      expect(screen.getByTestId('profile-inner-view')).toBeInTheDocument();
    });

    it('mounts SuperAdminProfile cleanly and renders inner Profile component', () => {
      render(
        <MemoryRouter>
          <SuperAdminProfile />
        </MemoryRouter>
      );
      expect(screen.getByTestId('profile-inner-view')).toBeInTheDocument();
    });
  });

  describe('2. Hub Navbar Profile Button Navigation (userRole Defect Prevention)', () => {
    it('navigates to /superadmin/profile for SuperAdmin without ReferenceError', async () => {
      mockUseAuth.mockReturnValue({
        currentUser: { uid: 'sa-1' },
        userData: { role: 'superadmin', name: 'Super Admin User' }
      });

      render(
        <MemoryRouter initialEntries={['/superadmin/hub']}>
          <Hub />
        </MemoryRouter>
      );

      // Find profile button by title
      const profileBtn = screen.getByTitle('Profile');
      expect(profileBtn).toBeInTheDocument();

      fireEvent.click(profileBtn);
      expect(mockNavigate).toHaveBeenCalledWith('/superadmin/profile');
    });

    it('navigates to /admin/profile for Admin without ReferenceError', async () => {
      mockUseAuth.mockReturnValue({
        currentUser: { uid: 'adm-1' },
        userData: { role: 'admin', name: 'Admin User' }
      });

      render(
        <MemoryRouter initialEntries={['/admin/hub']}>
          <Hub />
        </MemoryRouter>
      );

      const profileBtn = screen.getByTitle('Profile');
      fireEvent.click(profileBtn);
      expect(mockNavigate).toHaveBeenCalledWith('/admin/profile');
    });

    it('navigates to /profile for student without ReferenceError', async () => {
      mockUseAuth.mockReturnValue({
        currentUser: { uid: 'stu-1' },
        userData: { role: 'student', name: 'Student User' }
      });

      render(
        <MemoryRouter initialEntries={['/hub']}>
          <Hub />
        </MemoryRouter>
      );

      const profileBtn = screen.getByTitle('Profile');
      fireEvent.click(profileBtn);
      expect(mockNavigate).toHaveBeenCalledWith('/profile');
    });
  });

  describe('3. TransactionCenter Profile Button Navigation', () => {
    it('navigates to /superadmin/profile for SuperAdmin in TransactionCenter', async () => {
      mockUseAuth.mockReturnValue({
        currentUser: { uid: 'sa-1' },
        userData: { role: 'superadmin', college: 'VNR VJIET' }
      });

      render(
        <MemoryRouter initialEntries={['/superadmin/transactions']}>
          <TransactionCenter />
        </MemoryRouter>
      );

      const profileBtn = screen.getByTitle('Profile');
      expect(profileBtn).toBeInTheDocument();

      fireEvent.click(profileBtn);
      expect(mockNavigate).toHaveBeenCalledWith('/superadmin/profile');
    });
  });

  describe('4. AcademicManagement Component Integration', () => {
    it('mounts cleanly with default departments and period generation', async () => {
      mockUseAuth.mockReturnValue({
        currentUser: { uid: 'sa-1' },
        userData: { role: 'superadmin', college: 'VNR VJIET' }
      });

      render(
        <MemoryRouter>
          <AcademicManagement />
        </MemoryRouter>
      );

      // Verify section titles exist
      expect(screen.getByText(/Timetable Management/i)).toBeInTheDocument();
      expect(screen.getByText(/Manage class schedules and notifications/i)).toBeInTheDocument();

      // Verify department selector includes CSE
      expect(screen.getByText(/Computer Science Engineering \(CSE\)/i)).toBeInTheDocument();

      // Verify Year buttons exist
      expect(screen.getByRole('button', { name: 'Year 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Year 2' })).toBeInTheDocument();
    });

    it('allows switching year filter pills without crashing', async () => {
      render(
        <MemoryRouter>
          <AcademicManagement />
        </MemoryRouter>
      );

      const year1Btn = screen.getByRole('button', { name: 'Year 1' });
      fireEvent.click(year1Btn);
      expect(year1Btn).toBeInTheDocument();
    });
  });
});
