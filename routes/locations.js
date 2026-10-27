const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// List all locations
router.get('/', (req, res) => {
  try {
    const locations = db.prepare('SELECT * FROM locations ORDER BY name COLLATE NOCASE ASC').all();
    res.json({ success: true, count: locations.length, data: locations });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create location
router.post('/', (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const type = (req.body.type || 'both').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Location Name is required' });
    }

    const existing = db.prepare('SELECT id FROM locations WHERE name = ? COLLATE NOCASE').get(name);
    if (existing) {
      return res.status(400).json({ success: false, error: `Location "${name}" already exists` });
    }

    const stmt = db.prepare('INSERT INTO locations (name, type, created_at) VALUES (?, ?, ?)');
    const result = stmt.run(name, type, new Date().toISOString());

    const created = db.prepare('SELECT * FROM locations WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, message: 'Location created successfully', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
