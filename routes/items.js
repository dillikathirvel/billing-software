const express = require('express');
const router = express.Router();
const { db } = require('../db/database');

// List all items
router.get('/', (req, res) => {
  try {
    const items = db.prepare('SELECT * FROM items ORDER BY name COLLATE NOCASE ASC').all();
    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create item
router.post('/', (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const unit = (req.body.unit || 'MT').trim();
    const default_price = parseFloat(req.body.default_price) || 0;

    if (!name) {
      return res.status(400).json({ success: false, error: 'Item Name is required' });
    }

    const existing = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE').get(name);
    if (existing) {
      return res.status(400).json({ success: false, error: `Item "${name}" already exists` });
    }

    const stmt = db.prepare('INSERT INTO items (name, unit, default_price, created_at) VALUES (?, ?, ?, ?)');
    const result = stmt.run(name, unit, default_price, new Date().toISOString());

    const created = db.prepare('SELECT * FROM items WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, message: 'Item created successfully', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update item
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = (req.body.name || '').trim();
    const unit = (req.body.unit || 'MT').trim();
    const default_price = parseFloat(req.body.default_price) || 0;

    if (!name) {
      return res.status(400).json({ success: false, error: 'Item Name cannot be empty' });
    }

    const existingName = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id);
    if (existingName) {
      return res.status(400).json({ success: false, error: `Item name "${name}" is already used by another record` });
    }

    db.prepare('UPDATE items SET name = ?, unit = ?, default_price = ? WHERE id = ?')
      .run(name, unit, default_price, id);

    const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    res.json({ success: true, message: 'Item updated successfully', data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete item
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    // Check if used in challans
    const inUse = db.prepare('SELECT COUNT(*) as count FROM challans WHERE item_name = ? COLLATE NOCASE').get(existing.name).count;
    if (inUse > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete item "${existing.name}" because it is referenced in ${inUse} challan(s).`
      });
    }

    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    res.json({ success: true, message: `Item "${existing.name}" deleted successfully` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
