const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET registrations for current user
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const registrations = await dbAll(`
      SELECT r.*, e.title as event_title, e.venue as event_venue, e.date as event_date, e.banner_url
      FROM registrations r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE r.uid = ? OR r.email = ?
      ORDER BY r.created_at DESC
    `, [req.user.uid, req.user.email]);

    res.json(registrations);
  } catch (err) {
    console.error('Fetch my registrations error:', err);
    res.status(500).json({ error: 'Failed to fetch registrations' });
  }
});

// GET attendees for specific event (Host/Admin access)
router.get('/event/:eventId', authMiddleware, async (req, res) => {
  try {
    const attendees = await dbAll(`
      SELECT r.*, u.name, u.phone, u.college, u.branch, u.year
      FROM registrations r
      LEFT JOIN users u ON r.uid = u.uid
      WHERE r.event_id = ?
      ORDER BY r.created_at DESC
    `, [req.params.eventId]);

    res.json(attendees);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch event attendees' });
  }
});

// CREATE registration for event
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { event_id, fest_id, user_name, paid, payment_id } = req.body;
    if (!event_id && !fest_id) {
      return res.status(400).json({ error: 'event_id or fest_id required' });
    }

    const regId = 'reg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const ticketCode = 'TICK-' + Math.floor(100000 + Math.random() * 900000);

    // Check existing registration
    const existing = await dbGet(`
      SELECT * FROM registrations WHERE event_id = ? AND (uid = ? OR email = ?)
    `, [event_id, req.user.uid, req.user.email]);

    if (existing) {
      return res.status(400).json({ error: 'Already registered for this event', registration: existing });
    }

    await dbRun(`
      INSERT INTO registrations (
        id, event_id, fest_id, uid, email, user_name, status, paid, payment_id, ticket_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      regId, event_id || null, fest_id || null, req.user.uid, req.user.email,
      user_name || req.user.name, 'approved', paid ? 1 : 0, payment_id || null, ticketCode
    ]);

    // Increment event registrations count
    if (event_id) {
      await dbRun('UPDATE events SET registrations_count = registrations_count + 1 WHERE id = ?', [event_id]);
    }

    const registration = await dbGet('SELECT * FROM registrations WHERE id = ?', [regId]);
    res.status(201).json(registration);
  } catch (err) {
    console.error('Create registration error:', err);
    res.status(500).json({ error: 'Failed to register for event' });
  }
});

// MARK attendance / food scan / vehicle scan
router.put('/:id/attendance', authMiddleware, async (req, res) => {
  try {
    const { attended, food_scanned, vehicle_scanned, exited } = req.body;
    const reg = await dbGet('SELECT * FROM registrations WHERE id = ?', [req.params.id]);
    if (!reg) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    await dbRun(`
      UPDATE registrations SET
        attended = COALESCE(?, attended),
        attended_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE attended_at END,
        food_scanned = COALESCE(?, food_scanned),
        vehicle_scanned = COALESCE(?, vehicle_scanned),
        exited = COALESCE(?, exited)
      WHERE id = ?
    `, [attended, attended, food_scanned, vehicle_scanned, exited, req.params.id]);

    const updatedReg = await dbGet('SELECT * FROM registrations WHERE id = ?', [req.params.id]);
    res.json(updatedReg);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update attendance' });
  }
});

module.exports = router;
