const express = require('express');
const { dbAll, dbGet, dbRun } = require('../db');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET all Hub Links (Staff access)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const links = await dbAll('SELECT * FROM hub_links ORDER BY created_at DESC');
    res.json(links);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hub links' });
  }
});

// CREATE short link
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { code, title, original_url, qr_url } = req.body;
    if (!original_url) {
      return res.status(400).json({ error: 'Original URL required' });
    }

    const shortCode = code || Math.random().toString(36).substring(2, 8);

    await dbRun(`
      INSERT INTO hub_links (code, title, original_url, qr_url, created_by)
      VALUES (?, ?, ?, ?, ?)
    `, [shortCode, title || '', original_url, qr_url || '', req.user.email]);

    const created = await dbGet('SELECT * FROM hub_links WHERE code = ?', [shortCode]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create short link' });
  }
});

// GET single hub link & track click
router.get('/:code', async (req, res) => {
  try {
    const link = await dbGet('SELECT * FROM hub_links WHERE code = ?', [req.params.code]);
    if (!link) {
      return res.status(404).json({ error: 'Link not found' });
    }

    // Record click count async
    await dbRun(`
      UPDATE hub_links SET clicks = clicks + 1, last_click_at = CURRENT_TIMESTAMP WHERE code = ?
    `, [req.params.code]);

    res.json(link);
  } catch (err) {
    res.status(500).json({ error: 'Server error processing short link' });
  }
});

module.exports = router;
