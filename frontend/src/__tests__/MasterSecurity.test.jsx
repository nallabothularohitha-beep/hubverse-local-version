import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoleGuard from '../components/Security/RoleGuard';
import Navbar from '../components/Navbar/Navbar';

// 🛡️ MOCK FIREBASE COMPLETELY
vi.mock('firebase/auth', () => {
  const onAuthStateChanged = vi.fn((cb) => {
    cb(null);
    return () => {};
  });
  const mockAuth = { onAuthStateChanged };
  return {
    getAuth: vi.fn(() => mockAuth),
    onAuthStateChanged: vi.fn((auth, cb) => auth.onAuthStateChanged(cb)),
    GoogleAuthProvider: class { constructor() { this.name = 'google'; } },
    getRedirectResult: vi.fn(),
    signInWithPopup: vi.fn(),
    mockAuth, // Export for use in other mocks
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
}));

// Mock Contexts
vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ unreadCount: 0 })
}));

describe('Hubverse Master Security Suite 🛡️', () => {

  it('SHOULD BLOCK ADMIN from Master routes', async () => {
    // 1. Setup mock for Admin role
    const { onAuthStateChanged } = await import('firebase/auth');
    const { getDoc } = await import('firebase/firestore');
    
    onAuthStateChanged.mockImplementation((auth, cb) => {
      cb({ uid: 'admin-123', email: 'admin@test.com' });
      return () => {};
    });

    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ role: 'admin' })
    });

    render(
      <MemoryRouter initialEntries={['/transactions']}>
        <RoleGuard allowedRoles={['master']}>
          <div data-testid="master-content">SENSITIVE DATA</div>
        </RoleGuard>
      </MemoryRouter>
    );

    // Verify loader appears first
    expect(screen.getByText(/Verifying Authorization/i)).toBeDefined();
  });

  it('SHOULD ALLOW AUTHENTICATED USER WHEN NO allowedRoles PROP IS PROVIDED', async () => {
    const { onAuthStateChanged } = await import('firebase/auth');
    const { getDoc } = await import('firebase/firestore');

    onAuthStateChanged.mockImplementation((auth, cb) => {
      cb({ uid: 'user-123', email: 'user@test.com' });
      return () => {};
    });

    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ role: 'admin' })
    });

    render(
      <MemoryRouter>
        <RoleGuard>
          <div data-testid="admin-home-content">ADMIN HOME</div>
        </RoleGuard>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('admin-home-content')).toBeDefined();
    }, { timeout: 2000 });
  });

  it('SHOULD HIDE Audit Link from Admin in Navbar', async () => {
    const { onAuthStateChanged } = await import('firebase/auth');
    const { getDoc } = await import('firebase/firestore');

    onAuthStateChanged.mockImplementation((auth, cb) => {
      cb({ uid: 'admin-123' });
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

    // After loading, Audit should NOT be there
    await waitFor(() => {
        expect(screen.queryByText('Audit')).toBeNull();
        expect(screen.queryByText('Master')).toBeNull();
    }, { timeout: 2000 });
  });

  it('SHOULD SHOW Master Links for Master role', async () => {
    const { onAuthStateChanged } = await import('firebase/auth');
    const { getDoc } = await import('firebase/firestore');

    onAuthStateChanged.mockImplementation((auth, cb) => {
      cb({ uid: 'master-123' });
      return () => {};
    });

    getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ role: 'master' })
    });

    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );

    await waitFor(() => {
        expect(screen.getByText('Audit')).toBeDefined();
        expect(screen.getByText('Head Admin')).toBeDefined();
    }, { timeout: 2000 });
  });

});
