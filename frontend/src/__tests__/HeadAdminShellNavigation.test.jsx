import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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

  it('renders persistent shell with unified navigation items (Head Admin, Registry, Events, Audit, Transactions, Hub)', async () => {
    const AdminConsole = (await import('../pages/AdminConsole/AdminConsole')).default;

    render(
      <MemoryRouter initialEntries={['/headadmin']}>
        <AdminConsole isHeadAdminView={true} />
      </MemoryRouter>
    );

    // Verify brand
    expect(screen.getByText('HUBVERSE')).toBeDefined();

    // Verify unified navigation links in navbar
    const navLinks = document.querySelector('.ah-nav-links');
    expect(navLinks).toBeDefined();
    expect(navLinks.textContent).toContain('Head Admin');
    expect(navLinks.textContent).toContain('Registry');
    expect(navLinks.textContent).toContain('Events');
    expect(navLinks.textContent).toContain('Audit');
    expect(navLinks.textContent).toContain('Transactions');
    expect(navLinks.textContent).toContain('Hub');

    // Verify persistent ambient blobs exist
    expect(document.querySelector('.ah-blob-1')).toBeDefined();
    expect(document.querySelector('.ah-blob-5')).toBeDefined();
  });

  it('navigates seamlessly across the sequence: Head Admin → Registry → Events → Audit → Transactions → Hub', async () => {
    const AdminConsole = (await import('../pages/AdminConsole/AdminConsole')).default;

    render(
      <MemoryRouter initialEntries={['/headadmin']}>
        <Routes>
          <Route path="/headadmin/*" element={<AdminConsole isHeadAdminView={true} />} />
        </Routes>
      </MemoryRouter>
    );

    // Initial state: Head Admin / pulse
    expect(screen.getByText('Head Admin Console')).toBeDefined();

    const navLinks = document.querySelector('.ah-nav-links');
    const getNavLink = (text) => {
      const links = navLinks.querySelectorAll('.ah-nav-link');
      return Array.from(links).find(el => el.textContent.trim() === text);
    };

    // 1. Click Registry
    fireEvent.click(getNavLink('Registry'));
    await waitFor(() => {
      expect(screen.getByText('Colleges & Institutes')).toBeDefined();
      expect(screen.getByText('User Registry')).toBeDefined();
    });

    // 2. Click Events
    fireEvent.click(getNavLink('Events'));
    await waitFor(() => {
      expect(screen.getByText('Global Event Registry')).toBeDefined();
    });

    // 3. Click Audit
    fireEvent.click(getNavLink('Audit'));
    await waitFor(() => {
      expect(screen.getByText('Master Audit Ledger')).toBeDefined();
    });

    // 4. Click Transactions
    fireEvent.click(getNavLink('Transactions'));
    await waitFor(() => {
      expect(screen.getByText('Track and review all financial activity across the institution.')).toBeDefined();
      // Verify 6 summary cards
      expect(screen.getByText('TOTAL TRANSACTIONS')).toBeDefined();
      expect(screen.getByText('TOTAL CREDITS')).toBeDefined();
      expect(screen.getByText('TOTAL DEBITS')).toBeDefined();
      expect(screen.getByText('PENDING')).toBeDefined();
      expect(screen.getByText('FAILED')).toBeDefined();
      expect(screen.getByText('REFUNDED')).toBeDefined();
    });

    // 5. Click Hub
    fireEvent.click(getNavLink('Hub'));
    await waitFor(() => {
      expect(screen.getByText('Create, manage and access your institutional utilities.')).toBeDefined();
      expect(screen.getByText('Institutional Utilities')).toBeDefined();
    });

    // 6. Navigate back to Transactions → Registry
    fireEvent.click(getNavLink('Transactions'));
    await waitFor(() => {
      expect(screen.getByText('Track and review all financial activity across the institution.')).toBeDefined();
    });

    fireEvent.click(getNavLink('Registry'));
    await waitFor(() => {
      expect(screen.getByText('Colleges & Institutes')).toBeDefined();
    });

    // Verify navbar & logo remained unchanged throughout
    expect(screen.getByText('HUBVERSE')).toBeDefined();
  });
});
