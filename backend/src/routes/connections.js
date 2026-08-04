const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET my connections (sent or received)
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const connections = await dbAll(`
      SELECT c.*, 
        u1.name as sender_name, u1.email as sender_email, u1.college as sender_college, u1.avatar_url as sender_avatar,
        u2.name as receiver_name, u2.email as receiver_email, u2.college as receiver_college, u2.avatar_url as receiver_avatar
      FROM connections c
      LEFT JOIN users u1 ON c.sender_id = u1.uid
      LEFT JOIN users u2 ON c.receiver_id = u2.uid
      WHERE c.sender_id = ? OR c.receiver_id = ?
      ORDER BY c.updated_at DESC
    `, [req.user.uid, req.user.uid]);

    res.json(connections);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch connections' });
  }
});

// SEND connection request
router.post('/connect', authMiddleware, async (req, res) => {
  try {
    const { receiver_id } = req.body;
    if (!receiver_id || receiver_id === req.user.uid) {
      return res.status(400).json({ error: 'Invalid receiver ID' });
    }

    const id = 'conn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

    await dbRun(`
      INSERT INTO connections (id, sender_id, receiver_id, status)
      VALUES (?, ?, ?, 'pending')
    `, [id, req.user.uid, receiver_id]);

    const created = await dbGet('SELECT * FROM connections WHERE id = ?', [id]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to send connection request' });
  }
});

// UPDATE connection status (accept/reject)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    await dbRun(`
      UPDATE connections SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND receiver_id = ?
    `, [status, req.params.id, req.user.uid]);

    const updated = await dbGet('SELECT * FROM connections WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update connection request' });
  }
});

module.exports = router;
