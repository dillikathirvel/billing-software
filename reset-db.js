const path = require('path');
const fs = require('fs');
const readline = require('readline');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'data', 'challans.db');

if (!fs.existsSync(dbPath)) {
  console.log('Database file does not exist yet. It will be created fresh when the server starts.');
  process.exit(0);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('=======================================================');
console.log('   Delivery Challan System - Database Reset Utility    ');
console.log('=======================================================');
console.log('This will:');
console.log('  1. Delete all test challan records.');
console.log('  2. Reset the sequence so your first new challan will be DC-0001.');
console.log('  3. Keep your Master Parties, Transporters, Items, and Settings.');
console.log('-------------------------------------------------------');

rl.question('Are you sure you want to reset all challans to start clean? (yes/no): ', (answer) => {
  if (answer.trim().toLowerCase() === 'yes' || answer.trim().toLowerCase() === 'y') {
    try {
      const db = new Database(dbPath);
      db.pragma('journal_mode = WAL');

      // Backup existing database before clearing
      const backupPath = path.join(__dirname, 'data', `challans_backup_before_reset_${Date.now()}.db`);
      fs.copyFileSync(dbPath, backupPath);

      db.exec(`
        DELETE FROM challans;
        UPDATE sequences SET current_val = 0 WHERE name = 'challan_ref';
        DELETE FROM sqlite_sequence WHERE name = 'challans';
      `);

      db.close();

      console.log('\n[SUCCESS] All test challans have been cleared.');
      console.log('[SUCCESS] Next challan reference number reset to 1 (DC-0001).');
      console.log(`[INFO] Safety backup created at: ${path.basename(backupPath)}`);
    } catch (err) {
      console.error('[ERROR] Reset failed:', err.message);
    }
  } else {
    console.log('\nOperation cancelled. No changes were made.');
  }
  rl.close();
});
