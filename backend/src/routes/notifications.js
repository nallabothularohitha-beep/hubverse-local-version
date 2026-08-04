const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET notifications/announcements
router.get('/', optionalAuthMiddleware, async (req, res) => {
  try {
    const uid = req.user ? req.user.uid : null;
    const announcements = await dbAll(`
      SELECT * FROM announcements
      WHERE type = 'broadcast' OR target_uid = ? OR target_uid IS NULL
      ORDER BY created_at DESC LIMIT 50
    `, [uid]);
    res.json(announcements);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

// CREATE announcement / notification
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, content, type, target_uid, event_id } = req.body;
    const id = 'ann_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

    await dbRun(`
      INSERT INTO announcements (id, title, content, type, target_uid, event_id, sender_name)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id, title, content || '', type || 'broadcast', target_uid || null, event_id || null, req.user.name || req.user.email]);

    const created = await dbGet('SELECT * FROM announcements WHERE id = ?', [id]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

module.exports = router;
