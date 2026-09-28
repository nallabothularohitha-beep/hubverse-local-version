import { db } from "../config/firebase";
import { 
  collection, 
  addDoc, 
  query,
  where,
  getDocs,
  limit,
  serverTimestamp 
} from "firebase/firestore";

/**
 * NotificationService
 * 
 * 🔐 FIX #6: Added rate limiting + deduplication to prevent flooding.
 * - Deduplication: won't write a notification if one with the same targetUid + title
 *   was created within the last 5 minutes.
 * - In-memory cooldown: tracks recent sends to prevent rapid-fire calls from
 *   the same browser session.
 */
class NotificationService {

  constructor() {
    // In-memory cooldown map: key → timestamp of last send
    this._cooldowns = new Map();
    this._COOLDOWN_MS = 30_000; // 30-second cooldown per unique notification key
  }

  /**
   * Internal: Check if this notification should be throttled.
   * Returns true if the notification is a duplicate and should NOT be sent.
   */
  _isThrottled(key) {
    const lastSent = this._cooldowns.get(key);
    if (lastSent && (Date.now() - lastSent < this._COOLDOWN_MS)) {
      return true;
    }
    return false;
  }

  /**
   * Internal: Mark a notification key as recently sent.
   */
  _markSent(key) {
    this._cooldowns.set(key, Date.now());
    // Prevent unbounded growth: purge old entries
    if (this._cooldowns.size > 100) {
      const now = Date.now();
      for (const [k, v] of this._cooldowns) {
        if (now - v > this._COOLDOWN_MS) this._cooldowns.delete(k);
      }
    }
  }

  /**
   * Internal: Server-side deduplication check.
   * Returns true if a matching notification already exists (within 5 min).
   */
  async _isDuplicate(uid, title, requesterKey = null) {
    try {
      const q = query(
        collection(db, "announcements"),
        where("targetUid", "==", uid),
        where("title", "==", title),
        limit(5)
      );
      const snap = await getDocs(q);
      if (snap.empty) return false;

      const now = Date.now();
      for (const docSnap of snap.docs) {
        const data = docSnap.data();
        const existingTime = data.timestamp?.toDate()?.getTime() || 0;
        if (now - existingTime < 5 * 60 * 1000) {
          if (requesterKey) {
            if (data.requesterKey === requesterKey) {
              return true;
            }
          } else {
            return true;
          }
        }
      }
      return false;
    } catch {
      return false; // On error, allow the write (fail open for UX)
    }
  }

  /**
   * Sends a targeted "Welcome" notification to a new user.
   * This shows up in their Notifications tab instantly.
   * @param {string} uid - The user's unique ID
   * @param {string} name - The user's display name
   */
  async sendWelcomeNotification(uid, name) {
    const key = `welcome_${uid}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, "Welcome to Hubverse! 🚀")) return;

      const announcementsRef = collection(db, "announcements");
      
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title: "Welcome to Hubverse! 🚀",
        body: `Hi ${name || 'there'}, we're thrilled to have you! Explore upcoming fests, register for events, and start building your professional portfolio today.`,
        visualType: "info",
        timestamp: serverTimestamp(),
        sender: "Hubverse System"
      });
      
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send welcome notification:", error);
    }
  }

  /**
   * Sends a notification when a user successfully registers for an event.
   */
  async sendRegistrationNotification(uid, eventTitle, status = 'approved') {
    const isWaitlist = status === 'waitlisted';
    const title = isWaitlist ? "Waitlist Confirmed! ⏳" : "Registration Confirmed! 🎉";
    const key = `reg_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, title)) return;

      const announcementsRef = collection(db, "announcements");
      
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title,
        body: isWaitlist 
          ? `You've been added to the waitlist for "${eventTitle}". We'll notify you if a slot opens up!`
          : `You're officially registered for "${eventTitle}". Your digital pass is now available in your My Events hub. See you there!`,
        visualType: isWaitlist ? "reminder" : "success",
        timestamp: serverTimestamp(),
        sender: "Hubverse Registration"
      });
      
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send registration notification:", error);
    }
  }

  /**
   * Sends a notification when a registration request is submitted for host approval.
   */
  async sendApprovalRequestSubmittedNotification(uid, eventTitle) {
    const title = "Registration Request Submitted ⏳";
    const key = `req_sub_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, title)) return;

      const announcementsRef = collection(db, "announcements");
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title,
        body: `Your registration request for "${eventTitle}" has been submitted for approval. You will be notified once the organizer accepts your request!`,
        visualType: "reminder",
        timestamp: serverTimestamp(),
        sender: "Hubverse Registration"
      });
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send request submitted notification:", error);
    }
  }

  /**
   * Sends a notification when an organizer accepts / approves a registration.
   */
  async sendRegistrationApprovedNotification(uid, eventTitle) {
    const title = "Registration Approved! 🎉";
    const key = `reg_approved_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, title)) return;

      const announcementsRef = collection(db, "announcements");
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title,
        body: `Congratulations! Your registration for "${eventTitle}" has been approved. Your pass and QR ticket are now live in My Events.`,
        visualType: "success",
        timestamp: serverTimestamp(),
        sender: "Hubverse Registration"
      });
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send registration approved notification:", error);
    }
  }

  /**
   * Sends a notification when an organizer declines / rejects a registration.
   */
  async sendRegistrationRejectedNotification(uid, eventTitle) {
    const title = "Registration Request Update";
    const key = `reg_rejected_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, title)) return;

      const announcementsRef = collection(db, "announcements");
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title,
        body: `Your registration request for "${eventTitle}" was not approved by the event organizers.`,
        visualType: "info",
        timestamp: serverTimestamp(),
        sender: "Hubverse Registration"
      });
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send registration rejected notification:", error);
    }
  }

  /**
   * Sends a notification after a successful payment.
   */
  async sendPaymentNotification(uid, amount, eventTitle) {
    const key = `pay_${uid}_${eventTitle}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(uid, "Payment Received! 💳")) return;

      const announcementsRef = collection(db, "announcements");
      
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: uid,
        title: "Payment Received! 💳",
        body: `We've successfully processed your payment of ₹${amount} for "${eventTitle}". Thank you for your transaction!`,
        visualType: "success",
        timestamp: serverTimestamp(),
        sender: "Hubverse Payments"
      });
      
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send payment notification:", error);
    }
  }

  /**
   * Sends a notification to the event host when a user submits an approval request for an event.
   */
  async sendHostApprovalRequestNotification(hostUid, requesterName, eventTitle, eventId, requesterId = null) {
    if (!hostUid) return;
    const title = "New Approval Request ⏳";
    const reqKey = `${eventId}_${requesterId || requesterName}`;
    const key = `host_approval_req_${hostUid}_${reqKey}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(hostUid, title, reqKey)) return;

      const announcementsRef = collection(db, "announcements");
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: hostUid,
        title,
        body: `${requesterName || 'A user'} has submitted a registration request for "${eventTitle}". Please review their request in Host Manage > Attendees.`,
        visualType: "reminder",
        eventId: eventId || null,
        requesterKey: reqKey,
        timestamp: serverTimestamp(),
        sender: "Hubverse Event System"
      });
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send host approval notification:", error);
    }
  }

  /**
   * Sends a notification to the fest host when a sub-event is submitted for fest approval.
   */
  async sendFestHostSubEventApprovalRequestNotification(festHostUid, creatorName, subEventTitle, festTitle, eventId) {
    if (!festHostUid) return;
    const title = "New Sub-Event Pending Approval ⏳";
    const key = `fest_sub_event_req_${festHostUid}_${eventId}`;
    if (this._isThrottled(key)) return;

    try {
      if (await this._isDuplicate(festHostUid, title)) return;

      const announcementsRef = collection(db, "announcements");
      await addDoc(announcementsRef, {
        type: "targeted",
        targetUid: festHostUid,
        title,
        body: `${creatorName || 'A host'} created a sub-event "${subEventTitle}" under your fest "${festTitle}" which requires approval.`,
        visualType: "reminder",
        eventId: eventId || null,
        timestamp: serverTimestamp(),
        sender: "Hubverse Fest System"
      });
      this._markSent(key);
    } catch (error) {
      console.error("❌ Failed to send fest host sub-event approval notification:", error);
    }
  }
}


export default new NotificationService();
