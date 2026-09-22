/**
 * lib/eventsApi.js
 * HTTP onRequest handler for REST API endpoints targeting /events, /events/:id, /events/:id/settings
 * Supports /api/v1, /api, /events, and root prefixes with full Fest & Event duality.
 * Enforces organizer and admin security boundaries.
 */

const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { db, checkIsAdmin, resolveEventRef } = require("./helpers");

exports.eventSettingsApi = onRequest({ cors: true, memory: "256MiB" }, async (req, res) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  try {
    const rawPath = req.path || "/";

    // 1. Health Check Endpoints (/health, /api/health, /)
    if (rawPath === "/health" || rawPath === "/api/health" || rawPath === "/" || rawPath === "") {
      if (req.method === "GET" || req.method === "HEAD") {
        return res.status(200).json({
          status: "ok",
          service: "hubverse-events-api",
          timestamp: new Date().toISOString()
        });
      }
      return res.status(405).json({ success: false, error: "Method not allowed. Use GET." });
    }

    // 2. Event Settings Route: (GET|PATCH|POST) /events/:id/settings, /api/events/:id/settings, /api/v1/events/:id/settings, /:id/settings
    const matchSettings = rawPath.match(/^(?:\/api)?(?:\/v1)?(?:\/events)?\/([^\/]+)\/settings\/?$/);
    if (matchSettings) {
      const eventId = matchSettings[1];

      // Verify Supported HTTP Methods
      if (req.method !== "PATCH" && req.method !== "POST" && req.method !== "GET") {
        return res.status(405).json({
          success: false,
          error: "Method not allowed. Use GET, PATCH, or POST."
        });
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

      // Resolve event or fest reference
      const resolved = await resolveEventRef(eventId);
      if (!resolved) {
        return res.status(404).json({ success: false, error: "Event not found." });
      }
      const { ref: eventRef, data: eventData } = resolved;

      // Enforce Organizer or Admin permission
      const isOrganizer = eventData.hostUid === uid || eventData.hostId === uid || eventData.organizerId === uid || eventData.uid === uid;
      const isAdminUser = await checkIsAdmin(uid);
      if (!isOrganizer && !isAdminUser) {
        return res.status(403).json({ success: false, error: "Forbidden. Only the event organizer or an admin can access or modify settings." });
      }

      // ─── GET /events/:id/settings ───
      if (req.method === "GET") {
        const responseSettings = {
          registrationEnabled: eventData.registrationEnabled !== undefined ? eventData.registrationEnabled : !eventData.registrationClosed,
          qrScanningEnabled: eventData.qrScanningEnabled !== undefined ? eventData.qrScanningEnabled : !!eventData.qrScanning,
          feedbackEnabled: eventData.feedbackEnabled !== undefined ? eventData.feedbackEnabled : !!eventData.feedbackOpen
        };

        return res.status(200).json({
          success: true,
          eventId,
          type: resolved.type,
          settings: responseSettings
        });
      }

      // ─── PATCH / POST /events/:id/settings ───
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

      // Process each toggle maintaining dual compatibility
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

      // Fetch fresh updated document
      const updatedSnap = await eventRef.get();
      const updatedData = updatedSnap.data();

      const responseSettings = {
        registrationEnabled: updatedData.registrationEnabled !== undefined ? updatedData.registrationEnabled : !updatedData.registrationClosed,
        qrScanningEnabled: updatedData.qrScanningEnabled !== undefined ? updatedData.qrScanningEnabled : !!updatedData.qrScanning,
        feedbackEnabled: updatedData.feedbackEnabled !== undefined ? updatedData.feedbackEnabled : !!updatedData.feedbackOpen
      };

      return res.status(200).json({
        success: true,
        eventId,
        type: resolved.type,
        settings: responseSettings
      });
    }

    // 3. Event Details Route: GET /events/:id, /api/events/:id, /api/v1/events/:id
    const matchEvent = rawPath.match(/^(?:\/api)?(?:\/v1)?(?:\/events)?\/([^\/]+)\/?$/);
    if (matchEvent && matchEvent[1] !== "health" && matchEvent[1] !== "settings") {
      const eventId = matchEvent[1];
      if (req.method !== "GET" && req.method !== "HEAD") {
        return res.status(405).json({ success: false, error: "Method not allowed. Use GET." });
      }

      const resolved = await resolveEventRef(eventId);
      if (!resolved) {
        return res.status(404).json({ success: false, error: "Event not found." });
      }

      const { data: eventData, type } = resolved;
      return res.status(200).json({
        success: true,
        eventId,
        type,
        event: {
          id: eventId,
          title: eventData.title || eventData.name,
          description: eventData.description,
          banner_url: eventData.banner_url || eventData.posterUrl || eventData.poster,
          category: eventData.category,
          price: eventData.price !== undefined ? eventData.price : eventData.eventFee,
          status: eventData.status || "published",
          registrationEnabled: eventData.registrationEnabled !== undefined ? eventData.registrationEnabled : !eventData.registrationClosed,
          start_time: eventData.start_time,
          end_time: eventData.end_time
        }
      });
    }

    // 4. Fallback 404
    return res.status(404).json({ success: false, error: "Not found." });

  } catch (err) {
    console.error("Error inside eventSettingsApi:", err);
    return res.status(500).json({ success: false, error: "Internal server error." });
  }
});
