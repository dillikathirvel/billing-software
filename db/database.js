const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'challans.db');
const db = new Database(dbPath);

// Enable WAL mode for high performance and durability
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize database schema
function initSchema() {
  db.exec(`
    -- Settings table
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Sequence generator (guarantees monotonic increment, no reuse after delete)
    CREATE TABLE IF NOT EXISTS sequences (
      name TEXT PRIMARY KEY,
      current_val INTEGER NOT NULL DEFAULT 0
    );

    -- Parties Master
    CREATE TABLE IF NOT EXISTS parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      gstin TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- Transporters Master
    CREATE TABLE IF NOT EXISTS transporters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      contact TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- Items Master
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      unit TEXT DEFAULT 'MT',
      default_price REAL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- Locations Master (for loading / unloading quick suggestions)
    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      type TEXT DEFAULT 'both',
      created_at TEXT NOT NULL
    );

    -- Delivery Challans Table
    CREATE TABLE IF NOT EXISTS challans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_no INTEGER NOT NULL UNIQUE,
      ref_code TEXT NOT NULL UNIQUE,
      date_time TEXT NOT NULL,
      date_iso TEXT NOT NULL,
      challan_type TEXT NOT NULL,
      party_name TEXT NOT NULL,
      loading_location TEXT DEFAULT '',
      unloading_location TEXT DEFAULT '',
      transport_name TEXT DEFAULT '',
      truck_state TEXT DEFAULT '',
      truck_rto TEXT DEFAULT '',
      truck_series TEXT DEFAULT '',
      truck_number TEXT DEFAULT '',
      truck_full TEXT DEFAULT '',
      item_name TEXT NOT NULL,
      qty_unit TEXT DEFAULT 'MT',
      empty_qty REAL NOT NULL DEFAULT 0,
      full_qty REAL NOT NULL DEFAULT 0,
      net_qty REAL NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL DEFAULT 0,
      adjustment REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_mode TEXT NOT NULL DEFAULT 'Cash',
      payment_status TEXT NOT NULL DEFAULT 'Unpaid',
      payment_ref TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Indexes for fast filtering and searching
    CREATE INDEX IF NOT EXISTS idx_challans_date_iso ON challans(date_iso);
    CREATE INDEX IF NOT EXISTS idx_challans_ref_code ON challans(ref_code);
    CREATE INDEX IF NOT EXISTS idx_challans_party ON challans(party_name);
    CREATE INDEX IF NOT EXISTS idx_challans_type ON challans(challan_type);
    CREATE INDEX IF NOT EXISTS idx_challans_payment ON challans(payment_status);
  `);

  // Initialize sequence if not present
  const seqStmt = db.prepare('SELECT current_val FROM sequences WHERE name = ?');
  const seq = seqStmt.get('challan_ref');
  if (!seq) {
    db.prepare('INSERT INTO sequences (name, current_val) VALUES (?, ?)').run('challan_ref', 0);
  }

  // Seed default settings if not present
  const defaultSettings = [
    { key: 'doc_heading', value: 'DELIVERY CHALLAN' },
    { key: 'company_name', value: 'SRI BALAJI TRANSPORT & LOGISTICS' },
    { key: 'company_address', value: '45, Industrial Estate, Salem Road, Tamil Nadu' },
    { key: 'company_phone', value: '+91 98420 12345' },
    { key: 'company_gstin', value: '33AABCS1429B1Z' },
    { key: 'ref_prefix', value: 'DC-' },
    { key: 'ref_padding', value: '4' },
    { key: 'default_unit', value: 'MT' },
    { key: 'currency_symbol', value: '₹' },
    { key: 'currency_rounding', value: 'none' }, // 'none', 'round', 'floor', 'ceil'
    { key: 'print_receipt_width', value: '80mm' }, // '80mm', '100mm', 'A4'
    { key: 'terms_and_conditions', value: 'Goods once dispatched cannot be taken back. Driver is responsible for safe transit.' }
  ];

  const checkSettingStmt = db.prepare('SELECT key FROM settings WHERE key = ?');
  const insertSettingStmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');

  for (const item of defaultSettings) {
    if (!checkSettingStmt.get(item.key)) {
      insertSettingStmt.run(item.key, item.value);
    }
  }

  // Seed standard parties if empty
  const partyCount = db.prepare('SELECT COUNT(*) as count FROM parties').get().count;
  if (partyCount === 0) {
    const seedParties = [
      { name: 'Kaveri Steels & Infra', phone: '9842100001', address: 'Plot 12, SIDCO, Coimbatore', gstin: '33AABCK1001A1Z' },
      { name: 'Apex Aggregates & Quarries', phone: '9842100002', address: 'Bhavani Main Road, Erode', gstin: '33AABCA2002B1Z' },
      { name: 'Murugan Builders & Contractors', phone: '9842100003', address: 'Karamadai, Mettupalayam', gstin: '33AABCM3003C1Z' },
      { name: 'Shree Cement Agencies', phone: '9842100004', address: 'Old Bus Stand, Tirupur', gstin: '33AABCS4004D1Z' }
    ];
    const insParty = db.prepare('INSERT INTO parties (name, phone, address, gstin, created_at) VALUES (?, ?, ?, ?, ?)');
    for (const p of seedParties) {
      insParty.run(p.name, p.phone, p.address, p.gstin, new Date().toISOString());
    }
  }

  // Seed standard transporters if empty
  const transCount = db.prepare('SELECT COUNT(*) as count FROM transporters').get().count;
  if (transCount === 0) {
    const seedTransporters = [
      { name: 'Balaji Roadways', contact: 'Ramesh Babu', phone: '9443211111' },
      { name: 'National Goods Carrier', contact: 'Muthuswamy', phone: '9443222222' },
      { name: 'Greenline Logistics', contact: 'Praveen Kumar', phone: '9443233333' }
    ];
    const insTrans = db.prepare('INSERT INTO transporters (name, contact, phone, created_at) VALUES (?, ?, ?, ?)');
    for (const t of seedTransporters) {
      insTrans.run(t.name, t.contact, t.phone, new Date().toISOString());
    }
  }

  // Seed standard items if empty
  const itemCount = db.prepare('SELECT COUNT(*) as count FROM items').get().count;
  if (itemCount === 0) {
    const seedItems = [
      { name: 'M-Sand (Manufactured Sand)', unit: 'MT', default_price: 950 },
      { name: 'P-Sand (Plastering Sand)', unit: 'MT', default_price: 1150 },
      { name: '20mm Blue Metal Gravel', unit: 'MT', default_price: 820 },
      { name: '40mm Ballast Stone', unit: 'MT', default_price: 780 },
      { name: 'Portland Pozzolana Cement', unit: 'MT', default_price: 7200 }
    ];
    const insItem = db.prepare('INSERT INTO items (name, unit, default_price, created_at) VALUES (?, ?, ?, ?)');
    for (const i of seedItems) {
      insItem.run(i.name, i.unit, i.default_price, new Date().toISOString());
    }
  }

  // Seed standard locations if empty
  const locCount = db.prepare('SELECT COUNT(*) as count FROM locations').get().count;
  if (locCount === 0) {
    const seedLocations = [
      { name: 'Quarry Unit - 1, Sankari', type: 'loading' },
      { name: 'Central Stockyard, Salem', type: 'both' },
      { name: 'Metro Project Site, Coimbatore', type: 'unloading' },
      { name: 'Highway Bypass Km 42 Site', type: 'unloading' },
      { name: 'Industrial Warehouse, Hosur', type: 'both' }
    ];
    const insLoc = db.prepare('INSERT INTO locations (name, type, created_at) VALUES (?, ?, ?)');
    for (const l of seedLocations) {
      insLoc.run(l.name, l.type, new Date().toISOString());
    }
  }
}

initSchema();

module.exports = {
  db,
  dbPath
};
