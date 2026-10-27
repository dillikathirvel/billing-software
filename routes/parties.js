const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// List all parties
router.get('/', (req, res) => {
  try {
    const parties = db.prepare('SELECT * FROM parties ORDER BY name COLLATE NOCASE ASC').all();
    res.json({ success: true, count: parties.length, data: parties });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create party (validates unique name case-insensitive)
router.post('/', (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const phone = (req.body.phone || '').trim();
    const address = (req.body.address || '').trim();
    const gstin = (req.body.gstin || '').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Party Name is required' });
    }

    const existing = db.prepare('SELECT id FROM parties WHERE name = ? COLLATE NOCASE').get(name);
    if (existing) {
      return res.status(400).json({ success: false, error: `Party "${name}" already exists` });
    }

    const stmt = db.prepare('INSERT INTO parties (name, phone, address, gstin, created_at) VALUES (?, ?, ?, ?, ?)');
    const result = stmt.run(name, phone, address, gstin, new Date().toISOString());

    const created = db.prepare('SELECT * FROM parties WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, message: 'Party created successfully', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update party
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = (req.body.name || '').trim();
    const phone = (req.body.phone || '').trim();
    const address = (req.body.address || '').trim();
    const gstin = (req.body.gstin || '').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Party Name cannot be empty' });
    }

    const existingName = db.prepare('SELECT id FROM parties WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id);
    if (existingName) {
      return res.status(400).json({ success: false, error: `Party name "${name}" is already used by another record` });
    }

    db.prepare('UPDATE parties SET name = ?, phone = ?, address = ?, gstin = ? WHERE id = ?')
      .run(name, phone, address, gstin, id);

    const updated = db.prepare('SELECT * FROM parties WHERE id = ?').get(id);
    res.json({ success: true, message: 'Party updated successfully', data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete party
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT * FROM parties WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Party not found' });
    }

    // Check if used in challans
    const inUse = db.prepare('SELECT COUNT(*) as count FROM challans WHERE party_name = ? COLLATE NOCASE').get(existing.name).count;
    if (inUse > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete party "${existing.name}" because it is referenced in ${inUse} challan(s).`
      });
    }

    db.prepare('DELETE FROM parties WHERE id = ?').run(id);
    res.json({ success: true, message: `Party "${existing.name}" deleted successfully` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
