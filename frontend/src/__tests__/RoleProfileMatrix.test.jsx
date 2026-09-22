import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  getRoleProfileRoute,
  getRoleEventsRoute,
  getRoleEventSubRoute,
  isRoleSafePath
} from '../utils/navigation';
import BottomNav from '../components/BottomNav/BottomNav';
import ProfileHeader from '../components/Profile/ProfileHeader';
import { AdminQuickActions } from '../components/Profile/ProfileAdminSections';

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
  doc: vi.fn(),
  getDoc: vi.fn()
}));

const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

describe('Role-Specific Profile Pages & Navigation Matrix 🛡️', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Canonical Profile Route Generation', () => {
    it('maps Super Admin to /superadmin/profile', () => {
      expect(getRoleProfileRoute('superadmin')).toBe('/superadmin/profile');
      expect(getRoleProfileRoute('SUPERADMIN')).toBe('/superadmin/profile');
    });

    it('maps Head Admin & Master to /headadmin/profile', () => {
      expect(getRoleProfileRoute('headadmin')).toBe('/headadmin/profile');
      expect(getRoleProfileRoute('master')).toBe('/headadmin/profile');
      expect(getRoleProfileRoute('HEADADMIN')).toBe('/headadmin/profile');
    });

    it('maps Admin & Host to /admin/profile', () => {
      expect(getRoleProfileRoute('admin')).toBe('/admin/profile');
      expect(getRoleProfileRoute('host')).toBe('/admin/profile');
      expect(getRoleProfileRoute('ADMIN')).toBe('/admin/profile');
    });

    it('maps User / Student / undefined to /profile', () => {
      expect(getRoleProfileRoute('student')).toBe('/profile');
      expect(getRoleProfileRoute('user')).toBe('/profile');
      expect(getRoleProfileRoute('')).toBe('/profile');
      expect(getRoleProfileRoute(null)).toBe('/profile');
      expect(getRoleProfileRoute(undefined)).toBe('/profile');
    });
  });

  describe('2. Role Boundary & Safety Isolation', () => {
    it('validates Super Admin boundary strictly', () => {
      expect(isRoleSafePath('/superadmin/profile', 'superadmin')).toBe(true);
      expect(isRoleSafePath('/admin/profile', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/headadmin/profile', 'superadmin')).toBe(false);
      expect(isRoleSafePath('/profile', 'superadmin')).toBe(false);
    });

    it('validates Head Admin boundary strictly', () => {
      expect(isRoleSafePath('/headadmin/profile', 'headadmin')).toBe(true);
      expect(isRoleSafePath('/headadmin/profile', 'master')).toBe(true);
      expect(isRoleSafePath('/admin/profile', 'headadmin')).toBe(false);
      expect(isRoleSafePath('/superadmin/profile', 'headadmin')).toBe(false);
      expect(isRoleSafePath('/profile', 'headadmin')).toBe(false);
    });

    it('validates Admin boundary strictly', () => {
      expect(isRoleSafePath('/admin/profile', 'admin')).toBe(true);
      expect(isRoleSafePath('/superadmin/profile', 'admin')).toBe(false);
      expect(isRoleSafePath('/headadmin/profile', 'admin')).toBe(false);
    });

    it('rejects all administrative profiles for normal students/users', () => {
      expect(isRoleSafePath('/profile', 'student')).toBe(true);
      expect(isRoleSafePath('/admin/profile', 'student')).toBe(false);
      expect(isRoleSafePath('/superadmin/profile', 'student')).toBe(false);
      expect(isRoleSafePath('/headadmin/profile', 'student')).toBe(false);
    });
  });

  describe('3. BottomNav Role-Specific Profile Links', () => {
    it('renders BottomNav Profile pointing to /superadmin/profile for Super Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'sa-profile-01', email: 'superadmin@hubverse.in' };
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
        <MemoryRouter initialEntries={['/superadmin']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const profileLink = container.querySelector('[data-name="Profile"]');
        expect(profileLink).not.toBeNull();
        expect(profileLink.getAttribute('href')).toBe('/superadmin/profile');
      });
    });

    it('renders BottomNav Profile pointing to /admin/profile for Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'admin-profile-01', email: 'admin@college.edu' };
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
        <MemoryRouter initialEntries={['/admin']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const profileLink = container.querySelector('[data-name="Profile"]');
        expect(profileLink).not.toBeNull();
        expect(profileLink.getAttribute('href')).toBe('/admin/profile');
      });
    });

    it('renders BottomNav Profile pointing to /headadmin/profile for Head Admin', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'headadmin-profile-01', email: 'headadmin@hubverse.in' };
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
        <MemoryRouter initialEntries={['/headadmin']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const profileLink = container.querySelector('[data-name="Profile"]');
        expect(profileLink).not.toBeNull();
        expect(profileLink.getAttribute('href')).toBe('/headadmin/profile');
      });
    });

    it('renders BottomNav Profile pointing to /profile for normal student', async () => {
      const { auth, onAuthStateChanged } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockUser = { uid: 'student-profile-01', email: 'student@college.edu' };
      auth.currentUser = mockUser;
      onAuthStateChanged.mockImplementation((_, cb) => {
        cb(mockUser);
        return () => {};
      });
      getDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({ role: 'student' })
      });

      const { container } = render(
        <MemoryRouter initialEntries={['/']}>
          <BottomNav />
        </MemoryRouter>
      );

      await waitFor(() => {
        const profileLink = container.querySelector('[data-name="Profile"]');
        expect(profileLink).not.toBeNull();
        expect(profileLink.getAttribute('href')).toBe('/profile');
      });
    });
  });

  describe('4. ProfileHeader Role Context & Badges', () => {
    it('renders Super Admin badge for superadmin role', () => {
      const userData = {
        name: 'Alex SuperAdmin',
        role: 'superadmin',
        university: 'Hubverse Global'
      };

      render(
        <MemoryRouter initialEntries={['/superadmin/profile']}>
          <ProfileHeader userData={userData} setUserData={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText('Super Admin')).toBeDefined();
      expect(screen.getByText('Alex SuperAdmin')).toBeDefined();
    });

    it('renders Head Admin badge for headadmin role', () => {
      const userData = {
        name: 'Jordan HeadAdmin',
        role: 'headadmin',
        university: 'Hubverse Executive'
      };

      render(
        <MemoryRouter initialEntries={['/headadmin/profile']}>
          <ProfileHeader userData={userData} setUserData={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText('Head Admin')).toBeDefined();
      expect(screen.getByText('Jordan HeadAdmin')).toBeDefined();
    });

    it('renders Admin badge for admin role', () => {
      const userData = {
        name: 'Taylor Admin',
        role: 'admin',
        university: 'VNR VJIET'
      };

      render(
        <MemoryRouter initialEntries={['/admin/profile']}>
          <ProfileHeader userData={userData} setUserData={() => {}} />
        </MemoryRouter>
      );

      expect(screen.getByText('Admin')).toBeDefined();
      expect(screen.getByText('Taylor Admin')).toBeDefined();
    });
  });

  describe('5. Profile Admin Quick Actions Role Routing', () => {
    it('routes Super Admin to /superadmin/host/create and /superadmin?tab=events', () => {
      mockUseAuth.mockReturnValue({
        userData: { role: 'superadmin' }
      });

      expect(getRoleEventSubRoute('superadmin', 'create')).toBe('/superadmin/host/create');
      expect(getRoleEventsRoute('superadmin')).toBe('/superadmin?tab=events');
    });

    it('routes Head Admin to /headadmin/host/create and /headadmin/events', () => {
      mockUseAuth.mockReturnValue({
        userData: { role: 'headadmin' }
      });

      expect(getRoleEventSubRoute('headadmin', 'create')).toBe('/headadmin/host/create');
      expect(getRoleEventsRoute('headadmin')).toBe('/headadmin/events');
    });

    it('routes Admin to /admin/host/create and /admin/host', () => {
      mockUseAuth.mockReturnValue({
        userData: { role: 'admin' }
      });

      expect(getRoleEventSubRoute('admin', 'create')).toBe('/admin/host/create');
      expect(getRoleEventsRoute('admin')).toBe('/admin/host');
    });
  });
});
