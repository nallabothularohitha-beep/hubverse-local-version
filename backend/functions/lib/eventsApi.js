/**
 * lib/eventsApi.js
 * HTTP onRequest handler for REST API endpoints targeting /events/:id/settings
 * Enforces organizer and admin security boundaries.
 */

const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { db, checkIsAdmin } = require("./helpers");

exports.eventSettingsApi = onRequest({ cors: true, memory: "256MiB" }, async (req, res) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  try {
    // Match route: PATCH /events/:id/settings or /:id/settings
    const match = req.path.match(/^(?:\/events)?\/([^\/]+)\/settings\/?$/);
    if (!match) {
      return res.status(404).json({ success: false, error: "Not found." });
    }
    const eventId = match[1];

    if (req.method !== "PATCH" && req.method !== "POST") {
      return res.status(405).json({ success: false, error: "Method not allowed. Use PATCH." });
    }

    // Verify Authentication Header
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, error: "Missing or invalid Authorization header." });
    }
    const idToken = authHeader.split("Bearer ")[1];
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch (authErr) {
      return res.status(401).json({ success: false, error: "Unauthorized or expired token." });
    }
    const uid = decodedToken.uid;

    // Fetch existing event
    const eventRef = db.collection("events").doc(eventId);
    const eventSnap = await eventRef.get();
    if (!eventSnap.exists) {
      return res.status(404).json({ success: false, error: "Event not found." });
    }
    const eventData = eventSnap.data();

    // Enforce Organizer or Admin permission
    const isOrganizer = eventData.hostUid === uid || eventData.hostId === uid || eventData.organizerId === uid || eventData.uid === uid;
    const isAdminUser = await checkIsAdmin(uid);
    if (!isOrganizer && !isAdminUser) {
      return res.status(403).json({ success: false, error: "Forbidden. Only the event organizer or an admin can modify settings." });
    }

    // Parse JSON body
    let payload = req.body;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch (parseErr) {
        return res.status(400).json({ success: false, error: "Invalid JSON body format." });
      }
    }

    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ success: false, error: "Payload must be a JSON object." });
    }

    const updateData = {
      updatedAt: FieldValue.serverTimestamp()
    };

    // Process each toggle if present, maintaining dual compatibility with legacy fields
    if (typeof payload.registrationEnabled === "boolean") {
      updateData.registrationEnabled = payload.registrationEnabled;
      updateData.registrationClosed = !payload.registrationEnabled;
    }

    if (typeof payload.qrScanningEnabled === "boolean") {
      updateData.qrScanningEnabled = payload.qrScanningEnabled;
      updateData.qrScanning = payload.qrScanningEnabled;
    }

    if (typeof payload.feedbackEnabled === "boolean") {
      updateData.feedbackEnabled = payload.feedbackEnabled;
      updateData.feedbackOpen = payload.feedbackEnabled;
    }

    await eventRef.update(updateData);

    // Fetch updated document for clean response
    const updatedSnap = await eventRef.get();
    const updatedData = updatedSnap.data();

    const responseSettings = {
      registrationEnabled: updatedData.registrationEnabled !== undefined ? updatedData.registrationEnabled : !updatedData.registrationClosed,
      qrScanningEnabled: updatedData.qrScanningEnabled !== undefined ? updatedData.qrScanningEnabled : !!updatedData.qrScanning,
      feedbackEnabled: updatedData.feedbackEnabled !== undefined ? updatedData.feedbackEnabled : !!updatedData.feedbackOpen
    };

    return res.status(200).json({
      success: true,
      settings: responseSettings
    });

  } catch (err) {
    console.error("Error inside eventSettingsApi:", err);
    return res.status(500).json({ success: false, error: "Internal server error updating event settings." });
  }
});
