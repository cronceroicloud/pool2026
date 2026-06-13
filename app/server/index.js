// Load environment variables from .env (if exists)
const path = require('path');
const fs   = require('fs');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !process.env[key]) process.env[key] = val;
  }
}

const express = require('express');
const cors    = require('cors');
const { initDatabase }  = require('./db/init');
const { startScheduler } = require('./services/sync');

const app  = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// API Routes
app.use('/api/teams', require('./routes/teams'));
app.use('/api/bets',  require('./routes/bets'));
app.use('/api/world', require('./routes/world'));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Boot
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`\n⚽ World Cup Pool 2026 → http://localhost:${PORT}`);
    console.log(`   Press Ctrl+C to stop\n`);
  });
  // Start auto-sync after DB is ready
  startScheduler();
}).catch(err => {
  console.error('Failed to initialize:', err);
  process.exit(1);
});

module.exports = app;
