const express = require('express');
const router = express.Router();
const challanService = require('../services/challanService');

// Get next sequence reference number preview
router.get('/next-ref', (req, res) => {
  try {
    const data = challanService.getNextRefNumber();
    res.json({ success: true, ...data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get dashboard statistics
router.get('/stats', (req, res) => {
  try {
    const stats = challanService.getDashboardStats();
    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// List / filter challans
router.get('/', (req, res) => {
  try {
    const options = {
      search: req.query.search,
      type: req.query.type,
      payment_status: req.query.payment_status,
      from_date: req.query.from_date,
      to_date: req.query.to_date,
      sort_by: req.query.sort_by,
      sort_order: req.query.sort_order,
      limit: req.query.limit,
      offset: req.query.offset
    };
    const challans = challanService.listChallans(options);
    res.json({ success: true, count: challans.length, data: challans });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get single challan
router.get('/:id', (req, res) => {
  try {
    const challan = challanService.getChallanById(req.params.id);
    if (!challan) {
      return res.status(404).json({ success: false, error: 'Challan not found' });
    }
    res.json({ success: true, data: challan });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create new challan
router.post('/', (req, res) => {
  try {
    const { party_name, item_name, full_qty, empty_qty, unit_price } = req.body;

    if (!party_name || !party_name.trim()) {
      return res.status(400).json({ success: false, error: 'Party Name is required' });
    }
    if (!item_name || !item_name.trim()) {
      return res.status(400).json({ success: false, error: 'Item Name is required' });
    }

    const full = parseFloat(full_qty) || 0;
    const empty = parseFloat(empty_qty) || 0;

    if (full <= 0) {
      return res.status(400).json({ success: false, error: 'Full Quantity must be greater than zero' });
    }
    if (empty > full) {
      return res.status(400).json({ success: false, error: 'Empty Quantity cannot exceed Full Quantity' });
    }

    const challan = challanService.createChallan(req.body);
    res.status(201).json({
      success: true,
      message: `Challan ${challan.ref_code} created successfully`,
      data: challan
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update existing challan (preserves reference number)
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { party_name, item_name, full_qty, empty_qty } = req.body;

    if (party_name !== undefined && !party_name.trim()) {
      return res.status(400).json({ success: false, error: 'Party Name cannot be empty' });
    }
    if (item_name !== undefined && !item_name.trim()) {
      return res.status(400).json({ success: false, error: 'Item Name cannot be empty' });
    }

    const full = parseFloat(full_qty);
    const empty = parseFloat(empty_qty);
    if (!isNaN(full) && !isNaN(empty) && empty > full) {
      return res.status(400).json({ success: false, error: 'Empty Quantity cannot exceed Full Quantity' });
    }

    const challan = challanService.updateChallan(id, req.body);
    res.json({
      success: true,
      message: `Challan ${challan.ref_code} updated successfully`,
      data: challan
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete challan (sequence number is NEVER reused!)
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const result = challanService.deleteChallan(id);
    res.json({
      success: true,
      message: `Challan ${result.deletedCode} deleted permanently. Note: Its reference number will never be reused.`,
      data: result
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
