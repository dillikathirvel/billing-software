const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const excelService = require('../services/excelService');
const challanService = require('../services/challanService');
const { db, dbPath } = require('../db/database');

// Memory storage for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25 MB
});

// Format filename timestamp YYYY-MM-DD_HHMM
function getTimestampString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}_${h}${min}`;
}

// 1. Export Challans to Excel
router.get('/export/excel', async (req, res) => {
  try {
    const isFiltered = req.query.filtered === 'true';
    let records = null;

    if (isFiltered) {
      records = challanService.listChallans({
        search: req.query.search,
        type: req.query.type,
        payment_status: req.query.payment_status,
        from_date: req.query.from_date,
        to_date: req.query.to_date
      });
    }

    const workbook = await excelService.exportToExcel(records);
    const filename = `Delivery_Challans_${isFiltered ? 'Filtered_' : ''}Backup_${getTimestampString()}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 2. Download Sample Import Template
router.get('/template', async (req, res) => {
  try {
    const workbook = await excelService.generateSampleTemplate();
    const filename = 'Delivery_Challan_Import_Template.xlsx';

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 3. Import Preview
router.post('/import/preview', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, error: 'No Excel file uploaded' });
    }

    const preview = await excelService.parseAndValidateExcel(req.file.buffer);
    res.json({ success: true, ...preview });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 4. Import Execute
router.post('/import/execute', (req, res) => {
  try {
    const { rows, strategy } = req.body;
    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, error: 'No rows provided to import' });
    }

    const result = excelService.executeImport(rows, strategy || 'skip_duplicates');
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Download SQLite Database File Backup
router.get('/database/download', (req, res) => {
  try {
    // Checkpoint WAL first to flush changes to disk
    db.pragma('wal_checkpoint(TRUNCATE)');

    const filename = `challans_backup_${getTimestampString()}.db`;
    res.download(dbPath, filename);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 6. Restore SQLite Database from uploaded file
const dbUpload = multer({
  dest: path.join(__dirname, '..', 'data', 'temp_uploads'),
  limits: { fileSize: 100 * 1024 * 1024 }
});

router.post('/database/restore', dbUpload.single('dbfile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No SQLite file uploaded' });
    }

    const tempFilePath = req.file.path;

    // Verify valid SQLite file
    const Database = require('better-sqlite3');
    try {
      const testDb = new Database(tempFilePath, { readonly: true });
      const testRow = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='challans'").get();
      testDb.close();
      if (!testRow) {
        fs.unlinkSync(tempFilePath);
        return res.status(400).json({
          success: false,
          error: 'The uploaded file is not a valid Delivery Challan database (missing challans table).'
        });
      }
    } catch (testErr) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ success: false, error: 'Invalid SQLite database format: ' + testErr.message });
    }

    // Create a safety backup of existing DB before replacing
    const safetyBackupPath = path.join(__dirname, '..', 'data', `pre_restore_backup_${getTimestampString()}.db`);
    fs.copyFileSync(dbPath, safetyBackupPath);

    // Replace db file
    db.close(); // Close active connection
    fs.copyFileSync(tempFilePath, dbPath);
    fs.unlinkSync(tempFilePath);

    // Tell user to restart server or reload
    res.json({
      success: true,
      message: 'Database restored successfully! A safety backup was created at: ' + path.basename(safetyBackupPath) + '. Please refresh the page.'
    });

    // Reopen connection on the next tick
    setTimeout(() => {
      process.exit(0); // On Windows/local, if started by script or supervisor it can exit, or we can reopen
    }, 1000);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
