const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET all events
router.get('/', optionalAuthMiddleware, async (req, res) => {
  try {
    const events = await dbAll('SELECT * FROM events ORDER BY created_at DESC');
    res.json(events);
  } catch (err) {
    console.error('Fetch events error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// GET single event by ID
router.get('/:id', optionalAuthMiddleware, async (req, res) => {
  try {
    const event = await dbGet('SELECT * FROM events WHERE id = ?', [req.params.id]);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch event details' });
  }
});

// CREATE new event
router.post('/', authMiddleware, async (req, res) => {
  try {
    const {
      id, title, description, category, type, venue, date,
      start_timestamp, end_timestamp, ticket_price, banner_url
    } = req.body;

    const eventId = id || 'evt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

    await dbRun(`
      INSERT INTO events (
        id, title, description, category, type, venue, date,
        start_timestamp, end_timestamp, ticket_price, host_uid, host_name, banner_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      eventId, title, description || '', category || 'General', type || 'event',
      venue || 'Online', date || '', start_timestamp || Date.now(),
      end_timestamp || null, ticket_price || 0, req.user.uid,
      req.user.name || req.user.email, banner_url || ''
    ]);

    const createdEvent = await dbGet('SELECT * FROM events WHERE id = ?', [eventId]);
    res.status(201).json(createdEvent);
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// UPDATE event
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const event = await dbGet('SELECT * FROM events WHERE id = ?', [req.params.id]);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.host_uid !== req.user.uid && !['admin', 'master', 'host'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: You do not own this event' });
    }

    const {
      title, description, category, venue, date, start_timestamp,
      end_timestamp, ticket_price, registration_closed, banner_url, status
    } = req.body;

    await dbRun(`
      UPDATE events SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        category = COALESCE(?, category),
        venue = COALESCE(?, venue),
        date = COALESCE(?, date),
        start_timestamp = COALESCE(?, start_timestamp),
        end_timestamp = COALESCE(?, end_timestamp),
        ticket_price = COALESCE(?, ticket_price),
        registration_closed = COALESCE(?, registration_closed),
        banner_url = COALESCE(?, banner_url),
        status = COALESCE(?, status)
      WHERE id = ?
    `, [
      title, description, category, venue, date, start_timestamp,
      end_timestamp, ticket_price, registration_closed, banner_url, status,
      req.params.id
    ]);

    const updatedEvent = await dbGet('SELECT * FROM events WHERE id = ?', [req.params.id]);
    res.json(updatedEvent);
  } catch (err) {
    console.error('Update event error:', err);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// DELETE event
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const event = await dbGet('SELECT * FROM events WHERE id = ?', [req.params.id]);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.host_uid !== req.user.uid && !['admin', 'master', 'host'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await dbRun('DELETE FROM events WHERE id = ?', [req.params.id]);
    res.json({ message: 'Event deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

// FESTS ROUTES
router.get('/fests/all', optionalAuthMiddleware, async (req, res) => {
  try {
    const fests = await dbAll('SELECT * FROM fests ORDER BY created_at DESC');
    res.json(fests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch fests' });
  }
});

module.exports = router;
