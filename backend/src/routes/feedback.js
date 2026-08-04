const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

const router = express.Router();

// Submit Platform Feedback
router.post('/platform', optionalAuthMiddleware, async (req, res) => {
  try {
    const { message, rating } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const id = 'pf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const uid = req.user ? req.user.uid : 'anon';
    const userName = req.user ? req.user.name : 'Anonymous User';
    const email = req.user ? req.user.email : '';

    await dbRun(`
      INSERT INTO platform_feedback (id, uid, user_name, email, message, rating)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [id, uid, userName, email, message, rating || 5]);

    res.status(201).json({ id, message: 'Platform feedback submitted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit platform feedback' });
  }
});

// GET platform feedback (Master/Admin)
router.get('/platform', authMiddleware, async (req, res) => {
  try {
    const feedback = await dbAll('SELECT * FROM platform_feedback ORDER BY created_at DESC');
    res.json(feedback);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch platform feedback' });
  }
});

// Submit Event Feedback
router.post('/event', optionalAuthMiddleware, async (req, res) => {
  try {
    const { event_id, rating, comments } = req.body;
    if (!event_id) {
      return res.status(400).json({ error: 'event_id is required' });
    }

    const id = 'ef_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const uid = req.user ? req.user.uid : 'anon';

    await dbRun(`
      INSERT INTO event_feedback (id, event_id, uid, rating, comments)
      VALUES (?, ?, ?, ?, ?)
    `, [id, event_id, uid, rating || 5, comments || '']);

    res.status(201).json({ id, message: 'Event feedback submitted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit event feedback' });
  }
});

// GET Event Feedback
router.get('/event/:eventId', authMiddleware, async (req, res) => {
  try {
    const feedback = await dbAll('SELECT * FROM event_feedback WHERE event_id = ? ORDER BY created_at DESC', [req.params.eventId]);
    res.json(feedback);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch event feedback' });
  }
});

module.exports = router;
