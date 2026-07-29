const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");

/**
 * Triggers when a new event is created.
 * If the event is created with status 'pending_approval', notify the Superadmin of the Fest.
 */
exports.notifyOnEventRequest = functions.firestore
  .document('events/{eventId}')
  .onCreate(async (snap, context) => {
    const data = snap.data();
    if (data.status === 'pending_approval' && data.is_sub_event && data.parentEventId) {
      const db = admin.firestore();
      
      // Get Fest info
      const festDoc = await db.collection('fests').doc(data.parentEventId).get();
      if (!festDoc.exists) return null;
      const festData = festDoc.data();

      // Create a notification for the Superadmin (assuming fest hostUid or college mapping)
      // Since we don't know the exact Superadmin uid easily, we can store a college-wide notification or direct to hostUid.
      const targetUid = festData.hostUid; 

      if (targetUid) {
        await db.collection('notifications').add({
          userId: targetUid,
          title: 'New Sub-Event Request',
          message: `An admin has requested to add "${data.title}" to your fest "${festData.title}".`,
          type: 'event_approval_request',
          eventId: context.params.eventId,
          festId: data.parentEventId,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          read: false
        });
      }
    }
    return null;
  });

/**
 * Triggers when an event is updated.
 * If the status changes to 'approved' or 'rejected', notify the Admin who created it.
 */
exports.notifyOnEventStatusChange = functions.firestore
  .document('events/{eventId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    if (before.status === 'pending_approval' && (after.status === 'approved' || after.status === 'rejected')) {
      const db = admin.firestore();
      
      // Notify the Admin (createdBy)
      const targetUid = after.createdBy || after.hostUid;
      
      if (targetUid) {
        await db.collection('notifications').add({
          userId: targetUid,
          title: `Event ${after.status === 'approved' ? 'Approved' : 'Rejected'}`,
          message: `Your request for the event "${after.title}" has been ${after.status}. ${after.rejectReason ? 'Reason: ' + after.rejectReason : ''}`,
          type: `event_${after.status}`,
          eventId: context.params.eventId,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          read: false
        });
      }
    }
    return null;
  });
