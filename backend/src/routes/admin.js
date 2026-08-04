const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET Institutes
router.get('/institutes', async (req, res) => {
  try {
    const institutes = await dbAll('SELECT * FROM institutes ORDER BY name ASC');
    res.json(institutes);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch institutes' });
  }
});

// CREATE Institute (Admin/Master)
router.post('/institutes', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { name, code, city, state } = req.body;
    const id = 'inst_' + Date.now();

    await dbRun(`
      INSERT INTO institutes (id, name, code, city, state)
      VALUES (?, ?, ?, ?, ?)
    `, [id, name, code || '', city || '', state || '']);

    const created = await dbGet('SELECT * FROM institutes WHERE id = ?', [id]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create institute' });
  }
});

// GET Refunds (Master only)
router.get('/refunds', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'master') {
      return res.status(403).json({ error: 'Forbidden: Master access required' });
    }

    const refunds = await dbAll('SELECT * FROM refunds ORDER BY created_at DESC');
    res.json(refunds);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch refunds' });
  }
});

// GET Audit Logs (Admin/Master only)
router.get('/audit-logs', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const logs = await dbAll('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// GET Pulse Stats
router.get('/pulse', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const usersCount = await dbGet('SELECT COUNT(*) as count FROM users');
    const regsCount = await dbGet('SELECT COUNT(*) as count FROM registrations');
    const eventsCount = await dbGet('SELECT COUNT(*) as count FROM events');
    const revenueSum = await dbGet('SELECT SUM(CAST(finalPrice AS NUMERIC)) as total FROM registrations WHERE paymentStatus = "Success"');
    
    res.json({
      users: usersCount.count || 0,
      registrations: regsCount.count || 0,
      events: eventsCount.count || 0,
      revenue: revenueSum.total || 0,
      checkinsToday: 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pulse stats' });
  }
});

// GET Users
router.get('/users', authMiddleware, async (req, res) => {
  try {
    if (!['admin', 'master'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const users = await dbAll('SELECT * FROM users ORDER BY created_at DESC LIMIT 200');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

module.exports = router;
