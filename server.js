const express = require('express');
const cors = require('cors');
const path = require('path');

// Initialize database
require('./db/database');
const { seedInitialChallans } = require('./db/seed');
seedInitialChallans();

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static frontend
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/challans', require('./routes/challans'));
app.use('/api/parties', require('./routes/parties'));
app.use('/api/transport', require('./routes/transport'));
app.use('/api/items', require('./routes/items'));
app.use('/api/locations', require('./routes/locations'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/backup', require('./routes/backup'));

// Single Page Application Fallback
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  next();
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal Server Error'
  });
});

app.listen(PORT, HOST, () => {
  console.log('===========================================================');
  console.log('  LOCAL DELIVERY CHALLAN MANAGEMENT SYSTEM');
  console.log('-----------------------------------------------------------');
  console.log(`  Application is running at: http://${HOST}:${PORT}`);
  console.log(`  Local Database: ./data/challans.db`);
  console.log('  Bound securely to localhost (offline Windows PC usage)');
  console.log('===========================================================');
});
