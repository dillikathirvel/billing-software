const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// List all transporters
router.get('/', (req, res) => {
  try {
    const transporters = db.prepare('SELECT * FROM transporters ORDER BY name COLLATE NOCASE ASC').all();
    res.json({ success: true, count: transporters.length, data: transporters });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create transporter
router.post('/', (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const contact = (req.body.contact || '').trim();
    const phone = (req.body.phone || '').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Transporter Name is required' });
    }

    const existing = db.prepare('SELECT id FROM transporters WHERE name = ? COLLATE NOCASE').get(name);
    if (existing) {
      return res.status(400).json({ success: false, error: `Transporter "${name}" already exists` });
    }

    const stmt = db.prepare('INSERT INTO transporters (name, contact, phone, created_at) VALUES (?, ?, ?, ?)');
    const result = stmt.run(name, contact, phone, new Date().toISOString());

    const created = db.prepare('SELECT * FROM transporters WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, message: 'Transporter created successfully', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update transporter
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = (req.body.name || '').trim();
    const contact = (req.body.contact || '').trim();
    const phone = (req.body.phone || '').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Transporter Name cannot be empty' });
    }

    const existingName = db.prepare('SELECT id FROM transporters WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id);
    if (existingName) {
      return res.status(400).json({ success: false, error: `Transporter name "${name}" is already used by another record` });
    }

    db.prepare('UPDATE transporters SET name = ?, contact = ?, phone = ? WHERE id = ?')
      .run(name, contact, phone, id);

    const updated = db.prepare('SELECT * FROM transporters WHERE id = ?').get(id);
    res.json({ success: true, message: 'Transporter updated successfully', data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete transporter
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT * FROM transporters WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Transporter not found' });
    }

    // Check if used in challans
    const inUse = db.prepare('SELECT COUNT(*) as count FROM challans WHERE transport_name = ? COLLATE NOCASE').get(existing.name).count;
    if (inUse > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete transporter "${existing.name}" because it is referenced in ${inUse} challan(s).`
      });
    }

    db.prepare('DELETE FROM transporters WHERE id = ?').run(id);
    res.json({ success: true, message: `Transporter "${existing.name}" deleted successfully` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
