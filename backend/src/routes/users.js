const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET all users (Admin/Master access)
router.get('/', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master', 'host'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const users = await dbAll(`
      SELECT id, uid, email, name, role, college, year, branch, phone, is_active, banned, created_at
      FROM users ORDER BY created_at DESC
    `);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// UPDATE user role or status (Admin/Master only)
router.put('/:uid', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { role, banned, is_active } = req.body;

    await dbRun(`
      UPDATE users SET
        role = COALESCE(?, role),
        banned = COALESCE(?, banned),
        is_active = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE uid = ?
    `, [role, banned, is_active, req.params.uid]);

    const updatedUser = await dbGet('SELECT id, uid, email, name, role, college, banned, is_active FROM users WHERE uid = ?', [req.params.uid]);
    res.json(updatedUser);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

module.exports = router;
