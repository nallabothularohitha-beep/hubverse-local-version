import api from './api';

class NotificationService {
  constructor() {
    this._cooldowns = new Map();
    this._COOLDOWN_MS = 30_000;
  }

  _isThrottled(key) {
    const lastSent = this._cooldowns.get(key);
    return !!(lastSent && (Date.now() - lastSent < this._COOLDOWN_MS));
  }

  _markSent(key) {
    this._cooldowns.set(key, Date.now());
  }

  async sendWelcomeNotification(uid, name) {
    const key = `welcome_${uid}`;
    if (this._isThrottled(key)) return;

    try {
      await api.post('/announcements', {
        type: 'targeted',
        target_uid: uid,
        title: 'Welcome to Hubverse! 🚀',
        content: `Hi ${name || 'there'}, we're thrilled to have you! Explore upcoming fests, register for events, and start building your portfolio today.`
      });
      this._markSent(key);
    } catch (error) {
      console.error('❌ Failed to send welcome notification:', error);
    }
  }

  async sendRegistrationNotification(uid, eventTitle, status = 'approved') {
    const isWaitlist = status === 'waitlisted';
    const title = isWaitlist ? 'Waitlist Confirmed! ⏳' : 'Registration Confirmed! 🎉';
    const key = `reg_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      await api.post('/announcements', {
        type: 'targeted',
        target_uid: uid,
        title,
        content: isWaitlist
          ? `You've been added to the waitlist for "${eventTitle}". We'll notify you if a slot opens up!`
          : `You're officially registered for "${eventTitle}". Your digital pass is now available in your My Events hub.`
      });
      this._markSent(key);
    } catch (error) {
      console.error('❌ Failed to send registration notification:', error);
    }
  }

  async sendPaymentNotification(uid, amount, eventTitle) {
    const key = `pay_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      await api.post('/announcements', {
        type: 'targeted',
        target_uid: uid,
        title: 'Payment Received! 💳',
        content: `We've successfully processed your payment of ₹${amount} for "${eventTitle}". Thank you!`
      });
      this._markSent(key);
    } catch (error) {
      console.error('❌ Failed to send payment notification:', error);
    }
  }
}

export default new NotificationService();
