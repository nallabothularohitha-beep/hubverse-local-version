/**
 * NotificationService Test Suite
 * 
 * Tests the notification dispatch system's rate limiting and deduplication.
 * Uses mocked Firestore to avoid real database calls.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Firebase before importing NotificationService
vi.mock('../config/firebase', () => ({
  db: {}
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'announcements_ref'),
  addDoc: vi.fn(() => Promise.resolve({ id: 'mock_doc_id' })),
  query: vi.fn(),
  where: vi.fn(),
  getDocs: vi.fn(() => Promise.resolve({ empty: true, docs: [] })),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIMESTAMP')
}));

// Import after mocking
import NotificationService from '../services/NotificationService';
import { addDoc, getDocs } from 'firebase/firestore';

describe('NotificationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset internal cooldown state
    NotificationService._cooldowns.clear();
  });

  describe('Rate Limiting (In-Memory Cooldown)', () => {
    it('should send the first notification', async () => {
      await NotificationService.sendWelcomeNotification('uid_001', 'Test User');
      expect(addDoc).toHaveBeenCalledTimes(1);
    });

    it('should throttle duplicate notifications within cooldown window', async () => {
      await NotificationService.sendWelcomeNotification('uid_002', 'Test User');
      expect(addDoc).toHaveBeenCalledTimes(1);

      // Immediate second call — should be throttled
      await NotificationService.sendWelcomeNotification('uid_002', 'Test User');
      expect(addDoc).toHaveBeenCalledTimes(1); // Still 1, not 2
    });

    it('should allow different notification types for the same user', async () => {
      await NotificationService.sendWelcomeNotification('uid_003', 'Test User');
      await NotificationService.sendRegistrationNotification('uid_003', 'Tech Fest 2026');
      await NotificationService.sendPaymentNotification('uid_003', 500, 'Tech Fest 2026');

      // All three should fire (different keys)
      expect(addDoc).toHaveBeenCalledTimes(3);
    });

    it('should allow same notification type for different users', async () => {
      await NotificationService.sendWelcomeNotification('uid_100', 'User A');
      await NotificationService.sendWelcomeNotification('uid_200', 'User B');

      // Both should fire (different UIDs)
      expect(addDoc).toHaveBeenCalledTimes(2);
    });
  });

  describe('Deduplication (Firestore Check)', () => {
    it('should skip sending if a recent duplicate exists in Firestore', async () => {
      // Simulate: Firestore returns a recent matching document
      getDocs.mockResolvedValueOnce({
        empty: false,
        docs: [{
          data: () => ({
            timestamp: { toDate: () => new Date() } // Just now
          })
        }]
      });

      await NotificationService.sendWelcomeNotification('uid_dedup', 'Dedup User');
      
      // Should NOT write because the dedup check found an existing one
      expect(addDoc).not.toHaveBeenCalled();
    });
  });

  describe('Notification Content', () => {
    it('should create a welcome notification with correct fields', async () => {
      await NotificationService.sendWelcomeNotification('uid_content', 'Pavan');

      expect(addDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          type: 'targeted',
          targetUid: 'uid_content',
          title: 'Welcome to Hubverse! 🚀',
          visualType: 'info',
          sender: 'Hubverse System'
        })
      );
    });

    it('should create a waitlist notification when status is waitlisted', async () => {
      await NotificationService.sendRegistrationNotification('uid_wl', 'Event XYZ', 'waitlisted');

      expect(addDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          title: 'Waitlist Confirmed! ⏳',
          visualType: 'reminder'
        })
      );
    });

    it('should create a payment notification with amount', async () => {
      await NotificationService.sendPaymentNotification('uid_pay', 299, 'Workshop 101');

      expect(addDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          title: 'Payment Received! 💳',
          visualType: 'success'
        })
      );

      // Verify the body contains the amount
      const callArgs = addDoc.mock.calls[0][1];
      expect(callArgs.body).toContain('₹299');
      expect(callArgs.body).toContain('Workshop 101');
    });
  });

  describe('Error Handling', () => {
    it('should not throw even if Firestore write fails', async () => {
      addDoc.mockRejectedValueOnce(new Error('Firestore unavailable'));

      // Should not throw
      await expect(
        NotificationService.sendWelcomeNotification('uid_err', 'Error User')
      ).resolves.not.toThrow();
    });
  });
});
