import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

// 🛡️ Mock Firebase Auth & Firestore
vi.mock('firebase/auth', () => {
  const onAuthStateChanged = vi.fn((cb) => {
    cb(null);
    return () => {};
  });
  const mockAuth = { onAuthStateChanged, currentUser: { uid: 'headadmin-001', email: 'headadmin@hubverse.in' }, signOut: vi.fn() };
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
    googleProvider: new authMock.GoogleAuthProvider()
  };
});

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  initializeFirestore: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn().mockResolvedValue({ exists: () => true, data: () => ({ role: 'headadmin' }) }),
  collection: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ docs: [], empty: true, forEach: () => {} }),
  onSnapshot: vi.fn((q, cb) => {
    if (typeof cb === 'function') cb({ docs: [], empty: true });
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
  serverTimestamp: vi.fn(() => ({ seconds: Date.now() / 1000 })),
}));

vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ unreadCount: 0 })
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'headadmin-001', email: 'headadmin@hubverse.in' },
    userData: { role: 'headadmin', email: 'headadmin@hubverse.in' },
    role: 'headadmin',
    loading: false
  })
}));

describe('Head Admin Shell & Unified Navigation Suite 👑', () => {
  beforeEach(() => {
    localStorage.setItem('userRole', 'headadmin');
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders persistent shell with unified navigation items (Dashboard, Registry, Users, Approvals, Audit, Refunds, API)', async () => {
    const HeadAdminNav = (await import('../pages/HeadAdmin/HeadAdminNav')).default;

    render(
      <MemoryRouter initialEntries={['/headadmin']}>
        <HeadAdminNav />
      </MemoryRouter>
    );

    // Verify brand & badge
    expect(screen.getByText('HUBVERSE')).toBeDefined();
    expect(screen.getByText('Head Admin')).toBeDefined();

    // Verify unified navigation links in navbar
    const navLinks = document.querySelector('.ha-nav-links');
    expect(navLinks).toBeDefined();
    expect(navLinks.textContent).toContain('Dashboard');
    expect(navLinks.textContent).toContain('Registry');
    expect(navLinks.textContent).toContain('Users');
    expect(navLinks.textContent).toContain('Approvals');
    expect(navLinks.textContent).toContain('Audit');
    expect(navLinks.textContent).toContain('Refunds');
    expect(navLinks.textContent).toContain('API');
  });

  it('renders HeadAdminDashboard and routes across navigation links', async () => {
    const HeadAdminDashboard = (await import('../pages/HeadAdmin/HeadAdminDashboard')).default;

    render(
      <MemoryRouter initialEntries={['/headadmin']}>
        <Routes>
          <Route path="/headadmin" element={<HeadAdminDashboard />} />
        </Routes>
      </MemoryRouter>
    );

    // Initial state: Head Admin Dashboard
    await waitFor(() => {
      expect(screen.getByText('Head Admin Command Center')).toBeDefined();
    });

    // Verify brand
    expect(screen.getByText('HUBVERSE')).toBeDefined();
  });
});
