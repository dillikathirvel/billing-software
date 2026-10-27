const { db } = require('../db/database');

// Helper to get a setting value with fallback
function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

// Generate formatted reference code
function formatRefCode(seq, prefix = null, padding = null) {
  const pfx = prefix !== null ? prefix : getSetting('ref_prefix', 'DC-');
  const pad = padding !== null ? parseInt(padding, 10) : parseInt(getSetting('ref_padding', '4'), 10);
  return `${pfx}${String(seq).padStart(pad, '0')}`;
}

// Apply currency rounding rule
function applyCurrencyRounding(amount, rule) {
  const roundingRule = rule || getSetting('currency_rounding', 'none');
  let rounded = amount;
  if (roundingRule === 'round') {
    rounded = Math.round(amount);
  } else if (roundingRule === 'floor') {
    rounded = Math.floor(amount);
  } else if (roundingRule === 'ceil') {
    rounded = Math.ceil(amount);
  }
  return Number(rounded.toFixed(2));
}

// Save Party to master if not exists
function ensureParty(name) {
  if (!name || !name.trim()) return;
  const trimmed = name.trim();
  const existing = db.prepare('SELECT id FROM parties WHERE name = ? COLLATE NOCASE').get(trimmed);
  if (!existing) {
    db.prepare('INSERT INTO parties (name, created_at) VALUES (?, ?)').run(trimmed, new Date().toISOString());
  }
}

// Save Transporter to master if not exists
function ensureTransporter(name) {
  if (!name || !name.trim()) return;
  const trimmed = name.trim();
  const existing = db.prepare('SELECT id FROM transporters WHERE name = ? COLLATE NOCASE').get(trimmed);
  if (!existing) {
    db.prepare('INSERT INTO transporters (name, created_at) VALUES (?, ?)').run(trimmed, new Date().toISOString());
  }
}

// Save Item to master if not exists
function ensureItem(name, unit = 'MT', defaultPrice = 0) {
  if (!name || !name.trim()) return;
  const trimmed = name.trim();
  const existing = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE').get(trimmed);
  if (!existing) {
    db.prepare('INSERT INTO items (name, unit, default_price, created_at) VALUES (?, ?, ?, ?)').run(
      trimmed,
      unit || 'MT',
      defaultPrice || 0,
      new Date().toISOString()
    );
  }
}

// Save Location to master if not exists
function ensureLocation(name, type = 'both') {
  if (!name || !name.trim()) return;
  const trimmed = name.trim();
  const existing = db.prepare('SELECT id FROM locations WHERE name = ? COLLATE NOCASE').get(trimmed);
  if (!existing) {
    db.prepare('INSERT INTO locations (name, type, created_at) VALUES (?, ?, ?)').run(
      trimmed,
      type,
      new Date().toISOString()
    );
  }
}

// Format combined truck string
function formatTruckNumber(state, rto, series, number) {
  const parts = [
    (state || '').trim().toUpperCase(),
    (rto || '').trim().toUpperCase(),
    (series || '').trim().toUpperCase(),
    (number || '').trim().toUpperCase()
  ].filter(p => p.length > 0);
  return parts.join(' ');
}

// Format Date-Time to "DD-MM-YYYY HH:MM am/pm"
function formatDisplayDateTime(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 becomes 12
  const formattedHours = String(hours).padStart(2, '0');
  return `${day}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;
}

// Parse display date time or ISO string to ISO format
function toIsoDate(dateStr) {
  if (!dateStr) return new Date().toISOString();
  // Check if it's already ISO format (e.g. 2026-10-27T11:27:00)
  if (dateStr.includes('T')) {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  // Check if DD-MM-YYYY format
  const match = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{1,2}):(\d{2})\s*(am|pm)?)?$/i);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const year = parseInt(match[3], 10);
    let hours = match[4] ? parseInt(match[4], 10) : 0;
    const minutes = match[5] ? parseInt(match[5], 10) : 0;
    const ampm = (match[6] || '').toLowerCase();
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    const d = new Date(year, month, day, hours, minutes);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Get the next reference sequence and code without consuming it
function getNextRefNumber() {
  const row = db.prepare("SELECT current_val FROM sequences WHERE name = 'challan_ref'").get();
  const nextSeq = (row ? row.current_val : 0) + 1;
  const nextCode = formatRefCode(nextSeq);
  return { nextSeq, nextCode };
}

// Create Challan transaction
function createChallan(data) {
  const insertTx = db.transaction(() => {
    // 1. Advance sequence
    const seqRow = db.prepare("SELECT current_val FROM sequences WHERE name = 'challan_ref'").get();
    const newSeq = (seqRow ? seqRow.current_val : 0) + 1;
    db.prepare("UPDATE sequences SET current_val = ? WHERE name = 'challan_ref'").run(newSeq);

    const refCode = formatRefCode(newSeq);

    // 2. Prepare truck components
    const truckState = (data.truck_state || '').trim().toUpperCase();
    const truckRto = (data.truck_rto || '').trim().toUpperCase();
    const truckSeries = (data.truck_series || '').trim().toUpperCase();
    const truckNumber = (data.truck_number || '').trim().toUpperCase();
    const truckFull = data.truck_full || formatTruckNumber(truckState, truckRto, truckSeries, truckNumber);

    // 3. Quantities and calculations
    const emptyQty = Math.max(0, parseFloat(data.empty_qty) || 0);
    const fullQty = Math.max(0, parseFloat(data.full_qty) || 0);
    const netQty = Math.max(0, fullQty - emptyQty);

    const unitPrice = Math.max(0, parseFloat(data.unit_price) || 0);
    const rawSubtotal = Number((netQty * unitPrice).toFixed(2));
    const adjustment = parseFloat(data.adjustment) || 0;
    const rawTotal = rawSubtotal + adjustment;
    const totalAmount = applyCurrencyRounding(Math.max(0, rawTotal));

    // 4. Dates
    const nowIso = new Date().toISOString();
    const dateDisplay = data.date_time && data.date_time.trim() ? data.date_time.trim() : formatDisplayDateTime();
    const dateIso = data.date_iso ? data.date_iso : toIsoDate(dateDisplay);

    // 5. Ensure masters
    ensureParty(data.party_name);
    if (data.transport_name) ensureTransporter(data.transport_name);
    if (data.item_name) ensureItem(data.item_name, data.qty_unit || 'MT', unitPrice);
    if (data.loading_location) ensureLocation(data.loading_location, 'loading');
    if (data.unloading_location) ensureLocation(data.unloading_location, 'unloading');

    // 6. Insert Challan
    const stmt = db.prepare(`
      INSERT INTO challans (
        ref_no, ref_code, date_time, date_iso, challan_type,
        party_name, loading_location, unloading_location,
        transport_name, truck_state, truck_rto, truck_series, truck_number, truck_full,
        item_name, qty_unit, empty_qty, full_qty, net_qty,
        unit_price, subtotal, adjustment, total_amount,
        payment_mode, payment_status, payment_ref, notes,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?
      )
    `);

    const result = stmt.run(
      newSeq,
      refCode,
      dateDisplay,
      dateIso,
      data.challan_type || 'Outgoing Slip',
      (data.party_name || '').trim(),
      (data.loading_location || '').trim(),
      (data.unloading_location || '').trim(),
      (data.transport_name || '').trim(),
      truckState,
      truckRto,
      truckSeries,
      truckNumber,
      truckFull,
      (data.item_name || '').trim(),
      data.qty_unit || getSetting('default_unit', 'MT'),
      Number(emptyQty.toFixed(3)),
      Number(fullQty.toFixed(3)),
      Number(netQty.toFixed(3)),
      Number(unitPrice.toFixed(2)),
      rawSubtotal,
      adjustment,
      totalAmount,
      data.payment_mode || 'Cash',
      data.payment_status || 'Unpaid',
      (data.payment_ref || '').trim(),
      (data.notes || '').trim(),
      nowIso,
      nowIso
    );

    return db.prepare('SELECT * FROM challans WHERE id = ?').get(result.lastInsertRowid);
  });

  return insertTx();
}

// Update existing Challan (preserves original ref_no and ref_code)
function updateChallan(id, data) {
  const existing = db.prepare('SELECT * FROM challans WHERE id = ?').get(id);
  if (!existing) {
    throw new Error(`Challan with ID ${id} not found`);
  }

  // Quantities and calculations
  const emptyQty = Math.max(0, parseFloat(data.empty_qty !== undefined ? data.empty_qty : existing.empty_qty) || 0);
  const fullQty = Math.max(0, parseFloat(data.full_qty !== undefined ? data.full_qty : existing.full_qty) || 0);
  const netQty = Math.max(0, fullQty - emptyQty);

  const unitPrice = Math.max(0, parseFloat(data.unit_price !== undefined ? data.unit_price : existing.unit_price) || 0);
  const rawSubtotal = Number((netQty * unitPrice).toFixed(2));
  const adjustment = parseFloat(data.adjustment !== undefined ? data.adjustment : existing.adjustment) || 0;
  const rawTotal = rawSubtotal + adjustment;
  const totalAmount = applyCurrencyRounding(Math.max(0, rawTotal));

  // Truck
  const truckState = (data.truck_state !== undefined ? data.truck_state : existing.truck_state).trim().toUpperCase();
  const truckRto = (data.truck_rto !== undefined ? data.truck_rto : existing.truck_rto).trim().toUpperCase();
  const truckSeries = (data.truck_series !== undefined ? data.truck_series : existing.truck_series).trim().toUpperCase();
  const truckNumber = (data.truck_number !== undefined ? data.truck_number : existing.truck_number).trim().toUpperCase();
  const truckFull = data.truck_full || formatTruckNumber(truckState, truckRto, truckSeries, truckNumber);

  // Dates
  const dateDisplay = (data.date_time || existing.date_time).trim();
  const dateIso = data.date_iso ? data.date_iso : toIsoDate(dateDisplay);
  const nowIso = new Date().toISOString();

  // Ensure masters
  const partyName = (data.party_name !== undefined ? data.party_name : existing.party_name).trim();
  const transportName = (data.transport_name !== undefined ? data.transport_name : existing.transport_name).trim();
  const itemName = (data.item_name !== undefined ? data.item_name : existing.item_name).trim();
  const loadingLoc = (data.loading_location !== undefined ? data.loading_location : existing.loading_location).trim();
  const unloadingLoc = (data.unloading_location !== undefined ? data.unloading_location : existing.unloading_location).trim();

  ensureParty(partyName);
  if (transportName) ensureTransporter(transportName);
  if (itemName) ensureItem(itemName, data.qty_unit || existing.qty_unit || 'MT', unitPrice);
  if (loadingLoc) ensureLocation(loadingLoc, 'loading');
  if (unloadingLoc) ensureLocation(unloadingLoc, 'unloading');

  const stmt = db.prepare(`
    UPDATE challans SET
      date_time = ?,
      date_iso = ?,
      challan_type = ?,
      party_name = ?,
      loading_location = ?,
      unloading_location = ?,
      transport_name = ?,
      truck_state = ?,
      truck_rto = ?,
      truck_series = ?,
      truck_number = ?,
      truck_full = ?,
      item_name = ?,
      qty_unit = ?,
      empty_qty = ?,
      full_qty = ?,
      net_qty = ?,
      unit_price = ?,
      subtotal = ?,
      adjustment = ?,
      total_amount = ?,
      payment_mode = ?,
      payment_status = ?,
      payment_ref = ?,
      notes = ?,
      updated_at = ?
    WHERE id = ?
  `);

  stmt.run(
    dateDisplay,
    dateIso,
    data.challan_type || existing.challan_type,
    partyName,
    loadingLoc,
    unloadingLoc,
    transportName,
    truckState,
    truckRto,
    truckSeries,
    truckNumber,
    truckFull,
    itemName,
    data.qty_unit || existing.qty_unit || 'MT',
    Number(emptyQty.toFixed(3)),
    Number(fullQty.toFixed(3)),
    Number(netQty.toFixed(3)),
    Number(unitPrice.toFixed(2)),
    rawSubtotal,
    adjustment,
    totalAmount,
    data.payment_mode || existing.payment_mode,
    data.payment_status || existing.payment_status,
    (data.payment_ref !== undefined ? data.payment_ref : existing.payment_ref).trim(),
    (data.notes !== undefined ? data.notes : existing.notes).trim(),
    nowIso,
    id
  );

  return db.prepare('SELECT * FROM challans WHERE id = ?').get(id);
}

// Delete Challan (Sequences are NEVER decremented or reused!)
function deleteChallan(id) {
  const existing = db.prepare('SELECT id, ref_code FROM challans WHERE id = ?').get(id);
  if (!existing) {
    throw new Error(`Challan with ID ${id} not found`);
  }
  db.prepare('DELETE FROM challans WHERE id = ?').run(id);
  return { success: true, deletedId: id, deletedCode: existing.ref_code };
}

// Get single Challan
function getChallanById(id) {
  return db.prepare('SELECT * FROM challans WHERE id = ?').get(id);
}

// List and filter Challans
function listChallans(options = {}) {
  let query = 'SELECT * FROM challans WHERE 1=1';
  const params = [];

  // Search filter
  if (options.search && options.search.trim()) {
    const s = `%${options.search.trim()}%`;
    query += ` AND (
      ref_code LIKE ? OR
      party_name LIKE ? OR
      truck_full LIKE ? OR
      item_name LIKE ? OR
      loading_location LIKE ? OR
      unloading_location LIKE ? OR
      transport_name LIKE ? OR
      payment_ref LIKE ?
    )`;
    params.push(s, s, s, s, s, s, s, s);
  }

  // Type filter
  if (options.type && options.type !== 'all') {
    query += ' AND challan_type = ?';
    params.push(options.type);
  }

  // Payment status filter
  if (options.payment_status && options.payment_status !== 'all') {
    query += ' AND payment_status = ?';
    params.push(options.payment_status);
  }

  // Date range filter
  if (options.from_date) {
    // from_date format YYYY-MM-DD
    query += ' AND date_iso >= ?';
    params.push(`${options.from_date}T00:00:00.000Z`);
  }
  if (options.to_date) {
    // to_date format YYYY-MM-DD
    query += ' AND date_iso <= ?';
    params.push(`${options.to_date}T23:59:59.999Z`);
  }

  // Sort
  const sortBy = options.sort_by || 'id';
  const sortOrder = (options.sort_order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const validSortColumns = ['id', 'ref_no', 'date_iso', 'total_amount', 'net_qty', 'party_name'];
  const safeSort = validSortColumns.includes(sortBy) ? sortBy : 'id';

  query += ` ORDER BY ${safeSort} ${sortOrder}`;

  // Pagination if requested
  if (options.limit) {
    const limit = parseInt(options.limit, 10);
    const offset = parseInt(options.offset || 0, 10);
    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);
  }

  return db.prepare(query).all(...params);
}

// Get Dashboard Statistics
function getDashboardStats() {
  const totalChallans = db.prepare('SELECT COUNT(*) as count FROM challans').get().count;

  // Today's challans (local date comparison)
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = db.prepare('SELECT COUNT(*) as count FROM challans WHERE date_iso LIKE ?').get(`${todayStr}%`).count;

  const outgoingCount = db.prepare("SELECT COUNT(*) as count FROM challans WHERE challan_type = 'Outgoing Slip'").get().count;
  const incomingCount = db.prepare("SELECT COUNT(*) as count FROM challans WHERE challan_type = 'Incoming Slip'").get().count;

  const paidCount = db.prepare("SELECT COUNT(*) as count FROM challans WHERE payment_status = 'Paid'").get().count;
  const unpaidCount = db.prepare("SELECT COUNT(*) as count FROM challans WHERE payment_status = 'Unpaid'").get().count;
  const partialCount = db.prepare("SELECT COUNT(*) as count FROM challans WHERE payment_status = 'Partially Paid'").get().count;

  const sums = db.prepare('SELECT COALESCE(SUM(net_qty), 0) as total_net_qty, COALESCE(SUM(total_amount), 0) as total_val FROM challans').get();

  const recentChallans = db.prepare('SELECT * FROM challans ORDER BY id DESC LIMIT 5').all();

  return {
    totalChallans,
    todayCount,
    outgoingCount,
    incomingCount,
    paidCount,
    unpaidCount,
    partialCount,
    totalNetQty: Number(sums.total_net_qty.toFixed(3)),
    totalAmount: Number(sums.total_val.toFixed(2)),
    recentChallans
  };
}

module.exports = {
  getSetting,
  formatRefCode,
  formatTruckNumber,
  formatDisplayDateTime,
  toIsoDate,
  getNextRefNumber,
  createChallan,
  updateChallan,
  deleteChallan,
  getChallanById,
  listChallans,
  getDashboardStats,
  ensureParty,
  ensureTransporter,
  ensureItem,
  ensureLocation
};
