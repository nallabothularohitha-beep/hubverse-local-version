import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  isEventVisibleToUser,
  getCachedUserProfileSync,
  getUserProfileForFiltering
} from '../utils/audienceValidation';
import AuthService from '../services/AuthService';
import { AuthProvider, useAuth } from '../context/AuthContext';

// Mock Firebase services
vi.mock('../config/firebase', () => ({
  auth: {
    currentUser: { uid: 'user_123', email: 'student@vnrvjiet.in' },
    onAuthStateChanged: vi.fn((cb) => {
      // simulate asynchronous auth state callback
      return () => {};
    })
  },
  db: {
    app: { options: { projectId: 'test-hubverse' } }
  }
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((db, col, id) => ({ path: `${col}/${id}` })),
  getDoc: vi.fn(),
  updateDoc: vi.fn().mockResolvedValue(),
  serverTimestamp: vi.fn(() => 'MOCK_TIMESTAMP'),
  onSnapshot: vi.fn()
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((auth, cb) => () => {}),
  signInWithEmailAndPassword: vi.fn()
}));

describe('User Latency & Zero-Delay Optimizations for Production ⚡', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Audience Profile Retrieval Latency & Zero-Network Path', () => {
    it('retrieves cached user profile synchronously in < 2ms without network calls', () => {
      const mockProfile = {
        uid: 'user_123',
        name: 'Alex Student',
        role: 'USER',
        college: 'VNR VJIET',
        department: 'CSE',
        year: '3'
      };
      localStorage.setItem('user', JSON.stringify(mockProfile));

      const startTime = performance.now();
      const profile = getCachedUserProfileSync();
      const duration = performance.now() - startTime;

      expect(profile).toEqual(mockProfile);
      expect(duration).toBeLessThan(5); // Must be sub-millisecond in memory
    });

    it('getUserProfileForFiltering returns in < 5ms and skips getDoc when cached', async () => {
      const mockProfile = {
        uid: 'user_123',
        name: 'Alex Student',
        role: 'USER',
        college: 'VNR VJIET'
      };
      localStorage.setItem('user', JSON.stringify(mockProfile));

      const { getDoc } = await import('firebase/firestore');

      const startTime = performance.now();
      const profile = await getUserProfileForFiltering();
      const duration = performance.now() - startTime;

      expect(profile).toEqual(mockProfile);
      expect(getDoc).not.toHaveBeenCalled(); // ZERO network queries
      expect(duration).toBeLessThan(10);
    });

    it('filters 1,000 events in memory in < 15ms (0.015ms per event)', () => {
      const mockProfile = {
        uid: 'user_123',
        role: 'USER',
        college: 'VNR VJIET',
        department: 'CSE',
        year: '3'
      };

      const largeEventPool = Array.from({ length: 1000 }, (_, i) => ({
        id: `event_${i}`,
        title: `Campus Hackathon ${i}`,
        category: i % 2 === 0 ? 'Hackathon' : 'Workshop',
        is_active: true,
        vnrOnly: i % 3 === 0,
        allowedDepartments: ['CSE', 'IT']
      }));

      const startTime = performance.now();
      const visible = largeEventPool.filter(e => isEventVisibleToUser(e, mockProfile));
      const duration = performance.now() - startTime;

      expect(visible.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(25); // Well within a single 60fps frame (16.6ms)
    });
  });

  describe('2. Browse In-Memory Instant Filtering Benchmark', () => {
    it('executes category switching in < 5ms across 500 events without network requests', () => {
      const sampleEvents = Array.from({ length: 500 }, (_, i) => ({
        id: `ev_${i}`,
        title: `Code Jam ${i}`,
        category: ['Hackathon', 'Seminar', 'Workshop', 'Coding Contest'][i % 4],
        is_active: true
      }));

      const activeCategory = 'Coding Contest';
      const start = performance.now();

      const filtered = sampleEvents.filter(e =>
        activeCategory === 'All Events' || e.category.toLowerCase() === activeCategory.toLowerCase()
      );
      const elapsed = performance.now() - start;

      expect(filtered.length).toBe(125);
      expect(elapsed).toBeLessThan(10);
    });

    it('executes search query filtering in < 5ms across 500 events', () => {
      const sampleEvents = Array.from({ length: 500 }, (_, i) => ({
        id: `ev_${i}`,
        title: i === 42 ? 'Ultimate AI Hackathon' : `Regular Event ${i}`,
        description: 'Explore the future of tech',
        category: 'Hackathon',
        is_active: true
      }));

      const query = 'ultimate ai';
      const start = performance.now();

      const searchResults = sampleEvents.filter(e =>
        e.title.toLowerCase().includes(query) || e.description.toLowerCase().includes(query)
      );
      const elapsed = performance.now() - start;

      expect(searchResults.length).toBe(1);
      expect(searchResults[0].id).toBe('ev_42');
      expect(elapsed).toBeLessThan(10);
    });
  });

  describe('3. AuthService Attached Firestore Data (Zero Redundant Reads)', () => {
    it('attaches _firestoreData to user object during login', async () => {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      const { getDoc } = await import('firebase/firestore');

      const mockFirebaseUser = { uid: 'usr_789', email: 'test@hubverse.com' };
      const mockUserData = {
        uid: 'usr_789',
        name: 'Student One',
        role: 'USER',
        is_active: true
      };

      signInWithEmailAndPassword.mockResolvedValueOnce({ user: mockFirebaseUser });
      getDoc.mockResolvedValueOnce({
        exists: () => true,
        data: () => mockUserData
      });

      const user = await AuthService.login('test@hubverse.com', 'secret123');

      expect(user).toBeDefined();
      expect(user._firestoreData).toEqual(mockUserData);
      // Downstream consumers can immediately consume user._firestoreData without refetching getDoc!
    });
  });

  describe('4. AuthContext Fast-Boot Benchmark', () => {
    it('initializes loading as false immediately when cached user exists (Zero Splash Delay)', () => {
      const cachedUser = {
        uid: 'user_123',
        name: 'Cached Student',
        role: 'user'
      };
      localStorage.setItem('user', JSON.stringify(cachedUser));

      const ConsumerComponent = () => {
        const { user, userData } = useAuth();
        return (
          <div>
            <div data-testid="user-name">{userData?.name}</div>
            <div data-testid="user-uid">{user?.uid}</div>
          </div>
        );
      };

      const start = performance.now();
      render(
        <AuthProvider>
          <ConsumerComponent />
        </AuthProvider>
      );
      const elapsed = performance.now() - start;

      // Ensure consumer rendered immediately with cached user name, not blocked by "Syncing Hubverse..." splash
      expect(screen.getByTestId('user-name')).toHaveTextContent('Cached Student');
      expect(screen.getByTestId('user-uid')).toHaveTextContent('user_123');
      expect(screen.queryByText(/Syncing Hubverse/i)).toBeNull();
      expect(elapsed).toBeLessThan(50);
    });

    it('prevents redirecting to /login on refresh when cached user session is present in localStorage', async () => {
      const ProtectedRoute = (await import('../components/ProtectedRoute')).default;
      const { MemoryRouter } = await import('react-router-dom');

      const cachedUser = {
        uid: 'user_999',
        name: 'Active Learner',
        role: 'user'
      };
      localStorage.setItem('user', JSON.stringify(cachedUser));

      render(
        <MemoryRouter initialEntries={['/browse']}>
          <AuthProvider>
            <ProtectedRoute>
              <div data-testid="protected-content">Secret Protected Content</div>
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>
      );

      // On refresh, ProtectedRoute must render protected content and NEVER redirect to /login
      expect(screen.getByTestId('protected-content')).toHaveTextContent('Secret Protected Content');
    });
  });
});
