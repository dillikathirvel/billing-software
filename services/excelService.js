const ExcelJS = require('exceljs');
const { db } = require('../db/database');
const challanService = require('./challanService');

// Style helpers for Excel worksheets
function applyHeaderStyle(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Segoe UI' };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' } // Slate 800
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
    };
  });
  row.height = 28;
}

function autoFitColumns(worksheet, minWidths = {}) {
  worksheet.columns.forEach((column, index) => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const cellLength = cell.value ? String(cell.value).length : 0;
      if (cellLength > maxLength) {
        maxLength = cellLength;
      }
    });
    const colHeader = column.header ? String(column.header).length : 0;
    const key = column.key || String(index);
    const minW = minWidths[key] || 12;
    column.width = Math.max(maxLength + 3, colHeader + 4, minW);
  });
}

// Generate full Excel export workbook
async function exportToExcel(records = null) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Delivery Challan System';
  workbook.created = new Date();

  // 1. Challans Worksheet
  const challanWs = workbook.addWorksheet('Challans', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });

  challanWs.columns = [
    { header: 'DC / Ref No', key: 'ref_code', width: 14 },
    { header: 'Date & Time', key: 'date_time', width: 20 },
    { header: 'Challan Type', key: 'challan_type', width: 16 },
    { header: 'Party Name', key: 'party_name', width: 28 },
    { header: 'Loading Location', key: 'loading_location', width: 24 },
    { header: 'Unloading Location', key: 'unloading_location', width: 24 },
    { header: 'Transport Name', key: 'transport_name', width: 22 },
    { header: 'Truck Number', key: 'truck_full', width: 18 },
    { header: 'Item Name', key: 'item_name', width: 24 },
    { header: 'Unit', key: 'qty_unit', width: 10 },
    { header: 'Empty Qty', key: 'empty_qty', width: 14 },
    { header: 'Full Qty', key: 'full_qty', width: 14 },
    { header: 'Net Qty', key: 'net_qty', width: 14 },
    { header: 'Unit Price (₹)', key: 'unit_price', width: 16 },
    { header: 'Subtotal (₹)', key: 'subtotal', width: 16 },
    { header: 'Adjustment (₹)', key: 'adjustment', width: 16 },
    { header: 'Total Amount (₹)', key: 'total_amount', width: 18 },
    { header: 'Payment Mode', key: 'payment_mode', width: 16 },
    { header: 'Payment Status', key: 'payment_status', width: 16 },
    { header: 'Payment Ref', key: 'payment_ref', width: 18 },
    { header: 'Notes', key: 'notes', width: 28 }
  ];

  applyHeaderStyle(challanWs.getRow(1));

  const challans = records || db.prepare('SELECT * FROM challans ORDER BY id ASC').all();

  challans.forEach((ch, idx) => {
    const row = challanWs.addRow({
      ref_code: ch.ref_code,
      date_time: ch.date_time,
      challan_type: ch.challan_type,
      party_name: ch.party_name,
      loading_location: ch.loading_location || '',
      unloading_location: ch.unloading_location || '',
      transport_name: ch.transport_name || '',
      truck_full: ch.truck_full || '',
      item_name: ch.item_name,
      qty_unit: ch.qty_unit || 'MT',
      empty_qty: Number(ch.empty_qty || 0),
      full_qty: Number(ch.full_qty || 0),
      net_qty: Number(ch.net_qty || 0),
      unit_price: Number(ch.unit_price || 0),
      subtotal: Number(ch.subtotal || 0),
      adjustment: Number(ch.adjustment || 0),
      total_amount: Number(ch.total_amount || 0),
      payment_mode: ch.payment_mode || 'Cash',
      payment_status: ch.payment_status || 'Unpaid',
      payment_ref: ch.payment_ref || '',
      notes: ch.notes || ''
    });

    // Formatting for numbers
    row.getCell('empty_qty').numFmt = '#,##0.000';
    row.getCell('full_qty').numFmt = '#,##0.000';
    row.getCell('net_qty').numFmt = '#,##0.000';
    row.getCell('unit_price').numFmt = '#,##0.00';
    row.getCell('subtotal').numFmt = '#,##0.00';
    row.getCell('adjustment').numFmt = '#,##0.00';
    row.getCell('total_amount').numFmt = '#,##0.00';

    // Cell alignments and borders
    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Segoe UI', size: 10 };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };

      if ([1, 2, 3, 8, 10, 18, 19].includes(colNumber)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if ([11, 12, 13, 14, 15, 16, 17].includes(colNumber)) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      }

      // Zebra striping
      if (idx % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' }
        };
      }
    });

    row.height = 22;
  });

  // 2. Parties Worksheet
  const partiesWs = workbook.addWorksheet('Parties', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });
  partiesWs.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Party Name', key: 'name', width: 30 },
    { header: 'Phone', key: 'phone', width: 18 },
    { header: 'Address', key: 'address', width: 36 },
    { header: 'GSTIN', key: 'gstin', width: 20 },
    { header: 'Created At', key: 'created_at', width: 24 }
  ];
  applyHeaderStyle(partiesWs.getRow(1));
  const parties = db.prepare('SELECT * FROM parties ORDER BY id ASC').all();
  parties.forEach((p) => {
    partiesWs.addRow(p);
  });

  // 3. Transporters Worksheet
  const transWs = workbook.addWorksheet('Transporters', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });
  transWs.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Transporter Name', key: 'name', width: 30 },
    { header: 'Contact Person', key: 'contact', width: 22 },
    { header: 'Phone', key: 'phone', width: 18 },
    { header: 'Created At', key: 'created_at', width: 24 }
  ];
  applyHeaderStyle(transWs.getRow(1));
  const transporters = db.prepare('SELECT * FROM transporters ORDER BY id ASC').all();
  transporters.forEach((t) => {
    transWs.addRow(t);
  });

  // 4. Items Worksheet
  const itemsWs = workbook.addWorksheet('Items', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });
  itemsWs.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Item Name', key: 'name', width: 30 },
    { header: 'Unit', key: 'unit', width: 12 },
    { header: 'Default Price (₹)', key: 'default_price', width: 18 },
    { header: 'Created At', key: 'created_at', width: 24 }
  ];
  applyHeaderStyle(itemsWs.getRow(1));
  const items = db.prepare('SELECT * FROM items ORDER BY id ASC').all();
  items.forEach((i) => {
    const r = itemsWs.addRow(i);
    r.getCell('default_price').numFmt = '#,##0.00';
  });

  // 5. Settings Worksheet
  const settingsWs = workbook.addWorksheet('Settings', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });
  settingsWs.columns = [
    { header: 'Setting Key', key: 'key', width: 24 },
    { header: 'Setting Value', key: 'value', width: 40 }
  ];
  applyHeaderStyle(settingsWs.getRow(1));
  const settings = db.prepare('SELECT * FROM settings').all();
  settings.forEach((s) => {
    settingsWs.addRow(s);
  });

  return workbook;
}

// Generate sample Excel template for users to fill and import
async function generateSampleTemplate() {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet('Challan Import Template');

  ws.columns = [
    { header: 'DC / Ref No (Optional)', key: 'ref_code', width: 22 },
    { header: 'Date & Time (DD-MM-YYYY HH:MM am/pm)', key: 'date_time', width: 32 },
    { header: 'Challan Type (Outgoing Slip / Incoming Slip)', key: 'challan_type', width: 35 },
    { header: 'Party Name *', key: 'party_name', width: 28 },
    { header: 'Loading Location', key: 'loading_location', width: 24 },
    { header: 'Unloading Location', key: 'unloading_location', width: 24 },
    { header: 'Transport Name', key: 'transport_name', width: 22 },
    { header: 'Truck Number (e.g. TN 20 DL 6717)', key: 'truck_full', width: 28 },
    { header: 'Item Name *', key: 'item_name', width: 24 },
    { header: 'Unit', key: 'qty_unit', width: 10 },
    { header: 'Empty Qty', key: 'empty_qty', width: 14 },
    { header: 'Full Qty *', key: 'full_qty', width: 14 },
    { header: 'Unit Price (₹) *', key: 'unit_price', width: 16 },
    { header: 'Adjustment (₹)', key: 'adjustment', width: 16 },
    { header: 'Payment Mode (Cash/UPI/Bank Transfer/Credit)', key: 'payment_mode', width: 35 },
    { header: 'Payment Status (Paid/Unpaid/Partially Paid)', key: 'payment_status', width: 35 },
    { header: 'Payment Ref', key: 'payment_ref', width: 18 },
    { header: 'Notes', key: 'notes', width: 28 }
  ];

  applyHeaderStyle(ws.getRow(1));

  // Add sample rows
  const samples = [
    {
      ref_code: '',
      date_time: '27-10-2026 10:30 am',
      challan_type: 'Outgoing Slip',
      party_name: 'Kaveri Steels & Infra',
      loading_location: 'Quarry Unit - 1, Sankari',
      unloading_location: 'Metro Project Site, Coimbatore',
      transport_name: 'Balaji Roadways',
      truck_full: 'TN 20 DL 6717',
      item_name: 'M-Sand (Manufactured Sand)',
      qty_unit: 'MT',
      empty_qty: 12.35,
      full_qty: 35.85,
      unit_price: 950.0,
      adjustment: 0,
      payment_mode: 'Cash',
      payment_status: 'Paid',
      payment_ref: 'CASH-REC-101',
      notes: 'Driver confirmed receipt in good condition'
    },
    {
      ref_code: '',
      date_time: '27-10-2026 11:15 am',
      challan_type: 'Outgoing Slip',
      party_name: 'Murugan Builders & Contractors',
      loading_location: 'Central Stockyard, Salem',
      unloading_location: 'Highway Bypass Km 42 Site',
      transport_name: 'Greenline Logistics',
      truck_full: 'TN 30 AK 4590',
      item_name: '20mm Blue Metal Gravel',
      qty_unit: 'MT',
      empty_qty: 14.2,
      full_qty: 42.6,
      unit_price: 820.0,
      adjustment: 0,
      payment_mode: 'UPI / GPay',
      payment_status: 'Unpaid',
      payment_ref: '',
      notes: 'Payment terms: 7 days credit'
    }
  ];

  samples.forEach(s => ws.addRow(s));

  return workbook;
}

// Parse and validate Excel file for preview or import
async function parseAndValidateExcel(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  // Look for 'Challans' sheet or fallback to first sheet
  const worksheet = workbook.getWorksheet('Challans') || workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('No valid worksheet found in the uploaded Excel file.');
  }

  const rows = [];
  const errors = [];
  let headerMap = {};

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      // Map headers to normalized keys
      row.eachCell((cell, colNumber) => {
        const val = String(cell.value || '').trim().toLowerCase();
        if (val.includes('ref') || val.includes('dc')) headerMap['ref_code'] = colNumber;
        else if (val.includes('date') || val.includes('time')) headerMap['date_time'] = colNumber;
        else if (val.includes('type')) headerMap['challan_type'] = colNumber;
        else if (val.includes('party')) headerMap['party_name'] = colNumber;
        else if (val.includes('load') && !val.includes('unload')) headerMap['loading_location'] = colNumber;
        else if (val.includes('unload')) headerMap['unloading_location'] = colNumber;
        else if (val.includes('transport')) headerMap['transport_name'] = colNumber;
        else if (val.includes('truck')) headerMap['truck_full'] = colNumber;
        else if (val.includes('item')) headerMap['item_name'] = colNumber;
        else if (val.includes('unit') && !val.includes('price')) headerMap['qty_unit'] = colNumber;
        else if (val.includes('empty')) headerMap['empty_qty'] = colNumber;
        else if (val.includes('full')) headerMap['full_qty'] = colNumber;
        else if (val.includes('net')) headerMap['net_qty'] = colNumber;
        else if (val.includes('price')) headerMap['unit_price'] = colNumber;
        else if (val.includes('adjust')) headerMap['adjustment'] = colNumber;
        else if (val.includes('mode')) headerMap['payment_mode'] = colNumber;
        else if (val.includes('status')) headerMap['payment_status'] = colNumber;
        else if (val.includes('ref') && val.includes('pay')) headerMap['payment_ref'] = colNumber;
        else if (val.includes('note')) headerMap['notes'] = colNumber;
      });
      return;
    }

    const getVal = (key) => {
      const col = headerMap[key];
      if (!col) return '';
      const cellVal = row.getCell(col).value;
      if (cellVal === null || cellVal === undefined) return '';
      if (typeof cellVal === 'object' && cellVal.result !== undefined) return cellVal.result;
      if (cellVal instanceof Date) return challanService.formatDisplayDateTime(cellVal);
      return String(cellVal).trim();
    };

    const partyName = getVal('party_name');
    const itemName = getVal('item_name');
    const fullQtyRaw = getVal('full_qty');
    const emptyQtyRaw = getVal('empty_qty');
    const unitPriceRaw = getVal('unit_price');
    const refCode = getVal('ref_code');

    const rowErrors = [];

    if (!partyName) rowErrors.push('Party Name is required');
    if (!itemName) rowErrors.push('Item Name is required');

    const fullQty = parseFloat(fullQtyRaw) || 0;
    const emptyQty = parseFloat(emptyQtyRaw) || 0;
    const unitPrice = parseFloat(unitPriceRaw) || 0;

    if (fullQty <= 0 && (!getVal('net_qty') || parseFloat(getVal('net_qty')) <= 0)) {
      rowErrors.push('Full Qty must be greater than zero');
    }
    if (emptyQty > fullQty) {
      rowErrors.push('Empty Qty cannot exceed Full Qty');
    }
    if (unitPrice < 0) {
      rowErrors.push('Unit Price cannot be negative');
    }

    // Check if ref_code already exists
    let existingChallan = null;
    if (refCode) {
      existingChallan = db.prepare('SELECT id, ref_code FROM challans WHERE ref_code = ?').get(refCode);
    }

    const netQty = Math.max(0, fullQty - emptyQty);
    const adjustment = parseFloat(getVal('adjustment')) || 0;
    const subtotal = Number((netQty * unitPrice).toFixed(2));
    const totalAmount = Number((subtotal + adjustment).toFixed(2));

    // Parse truck pieces from truck_full
    const truckFull = getVal('truck_full') || '';
    const truckParts = truckFull.split(/\s+/);
    const truckState = truckParts[0] || '';
    const truckRto = truckParts[1] || '';
    const truckSeries = truckParts.length === 4 ? truckParts[2] : '';
    const truckNumber = truckParts.length === 4 ? truckParts[3] : (truckParts[2] || '');

    const record = {
      rowNumber,
      ref_code: refCode,
      existsInDb: !!existingChallan,
      existingId: existingChallan ? existingChallan.id : null,
      date_time: getVal('date_time') || challanService.formatDisplayDateTime(),
      challan_type: getVal('challan_type') || 'Outgoing Slip',
      party_name: partyName,
      loading_location: getVal('loading_location'),
      unloading_location: getVal('unloading_location'),
      transport_name: getVal('transport_name'),
      truck_full: truckFull,
      truck_state: truckState,
      truck_rto: truckRto,
      truck_series: truckSeries,
      truck_number: truckNumber,
      item_name: itemName,
      qty_unit: getVal('qty_unit') || 'MT',
      empty_qty: Number(emptyQty.toFixed(3)),
      full_qty: Number(fullQty.toFixed(3)),
      net_qty: Number(netQty.toFixed(3)),
      unit_price: Number(unitPrice.toFixed(2)),
      subtotal,
      adjustment,
      total_amount: totalAmount,
      payment_mode: getVal('payment_mode') || 'Cash',
      payment_status: getVal('payment_status') || 'Unpaid',
      payment_ref: getVal('payment_ref'),
      notes: getVal('notes'),
      isValid: rowErrors.length === 0,
      errors: rowErrors
    };

    rows.push(record);
    if (rowErrors.length > 0) {
      errors.push({ rowNumber, errors: rowErrors });
    }
  });

  return {
    totalRows: rows.length,
    validCount: rows.filter(r => r.isValid).length,
    invalidCount: rows.filter(r => !r.isValid).length,
    existingCount: rows.filter(r => r.existsInDb).length,
    rows,
    errors
  };
}

// Execute import based on parsed rows and chosen strategy ('skip_duplicates', 'update_existing', 'generate_new_refs')
function executeImport(rows, strategy = 'skip_duplicates') {
  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const failureLog = [];

  const importTx = db.transaction(() => {
    for (const row of rows) {
      if (!row.isValid) {
        skippedCount++;
        failureLog.push({ rowNumber: row.rowNumber, reason: row.errors.join(', ') });
        continue;
      }

      if (row.existsInDb) {
        if (strategy === 'skip_duplicates') {
          skippedCount++;
          continue;
        } else if (strategy === 'update_existing') {
          try {
            challanService.updateChallan(row.existingId, row);
            updatedCount++;
          } catch (err) {
            skippedCount++;
            failureLog.push({ rowNumber: row.rowNumber, reason: err.message });
          }
          continue;
        }
      }

      // If no conflict or strategy is generate_new_refs: create fresh challan
      try {
        challanService.createChallan(row);
        importedCount++;
      } catch (err) {
        skippedCount++;
        failureLog.push({ rowNumber: row.rowNumber, reason: err.message });
      }
    }
  });

  importTx();

  return {
    importedCount,
    updatedCount,
    skippedCount,
    failures: failureLog
  };
}

module.exports = {
  exportToExcel,
  generateSampleTemplate,
  parseAndValidateExcel,
  executeImport
};
