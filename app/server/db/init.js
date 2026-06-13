const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { TEAMS } = require('./teams-data');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'pool.db');

let db = null;
let SQL = null;

function persist() {
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) {
    console.error('Failed to persist DB:', e);
  }
}

function runWrite(sql, params = []) {
  db.run(sql, params);
  persist();
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function initDatabase() {
  if (db) return;

  const initSqlJs = require('sql.js');
  SQL = await initSqlJs();

  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
    console.log('Database loaded from disk.');
  } else {
    db = new SQL.Database();
    console.log('New database created.');
  }

  // ── Core tables ──────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    group_name TEXT NOT NULL,
    value INTEGER NOT NULL,
    flag_code TEXT NOT NULL,
    confederation TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS bets (
    id TEXT PRIMARY KEY,
    alias TEXT NOT NULL,
    display_name TEXT NOT NULL,
    total_value INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS bet_teams (
    id TEXT PRIMARY KEY,
    bet_id TEXT NOT NULL,
    team_id TEXT NOT NULL,
    UNIQUE(bet_id, team_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS team_results (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    tournament_stage TEXT NOT NULL DEFAULT 'group',
    points INTEGER NOT NULL DEFAULT 0,
    matches_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    goals_scored INTEGER NOT NULL DEFAULT 0,
    goals_conceded INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`);

  // ── World Cup tables ──────────────────────────────────────────────────────
 db.run(`CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    api_fixture_id TEXT UNIQUE,
    match_date TEXT NOT NULL,
    stadium TEXT,
    city TEXT,
    stage TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled',
    home_team_id TEXT,
    away_team_id TEXT,
    home_score INTEGER,
    away_score INTEGER,
    home_penalties INTEGER,
    away_penalties INTEGER,
    home_rule TEXT,   -- Guardará la regla, ej: '1E' o 'W74'
    away_rule TEXT    -- Guardará la regla, ej: '3ABCDF' o 'W77'
  )`);
  
  // Si estás actualizando un esquema anterior, añade las columnas
  try { db.run('ALTER TABLE matches ADD COLUMN home_rule TEXT'); } catch(_) {}
  try { db.run('ALTER TABLE matches ADD COLUMN away_rule TEXT'); } catch(_) {}
  // New columns for real scoring system
  try { db.run('ALTER TABLE matches ADD COLUMN home_red_cards INTEGER DEFAULT 0'); } catch(_) {}
  try { db.run('ALTER TABLE matches ADD COLUMN away_red_cards INTEGER DEFAULT 0'); } catch(_) {}
  try { db.run('ALTER TABLE matches ADD COLUMN has_extra_time INTEGER DEFAULT 0'); } catch(_) {}

  db.run(`CREATE TABLE IF NOT EXISTS group_standings (
    team_id TEXT PRIMARY KEY,
    played INTEGER NOT NULL DEFAULT 0,
    won    INTEGER NOT NULL DEFAULT 0,
    drawn  INTEGER NOT NULL DEFAULT 0,
    lost   INTEGER NOT NULL DEFAULT 0,
    gf     INTEGER NOT NULL DEFAULT 0,
    ga     INTEGER NOT NULL DEFAULT 0,
    pts    INTEGER NOT NULL DEFAULT 0
  )`);

  // ── Seed teams ────────────────────────────────────────────────────────────
  const teamCount = queryOne('SELECT COUNT(*) as count FROM teams');
  if (!teamCount || teamCount.count === 0) {
    console.log('Seeding teams data...');
    for (const team of TEAMS) {
      db.run(
        'INSERT OR IGNORE INTO teams (id, name, group_name, value, flag_code, confederation) VALUES (?, ?, ?, ?, ?, ?)',
        [team.id, team.name, team.group_name, team.value, team.flag_code, team.confederation]
      );
    }
    console.log(`Seeded ${TEAMS.length} teams.`);
  } else {
    // Update values in case they changed (FIFA points update)
    for (const team of TEAMS) {
      db.run(
        'UPDATE teams SET value = ?, group_name = ?, confederation = ? WHERE id = ?',
        [team.value, team.group_name, team.confederation, team.id]
      );
      // Insert if not exists
      db.run(
        'INSERT OR IGNORE INTO teams (id, name, group_name, value, flag_code, confederation) VALUES (?, ?, ?, ?, ?, ?)',
        [team.id, team.name, team.group_name, team.value, team.flag_code, team.confederation]
      );
    }
  }

  // ── Seed team_results ─────────────────────────────────────────────────────
  // First, remove duplicate rows (safety — prevents JOIN-based score doubling)
  db.run(`DELETE FROM team_results WHERE rowid NOT IN (
    SELECT MIN(rowid) FROM team_results GROUP BY team_id
  )`);

  // Ensure every team has exactly one row
  for (const team of TEAMS) {
    const exists = queryOne('SELECT id FROM team_results WHERE team_id = ?', [team.id]);
    if (!exists) {
      db.run(
        `INSERT INTO team_results 
         (id, team_id, tournament_stage, points, matches_played, wins, draws, losses, goals_scored, goals_conceded, updated_at)
         VALUES (?, ?, 'group', 0, 0, 0, 0, 0, 0, 0, ?)`,
        [uuidv4(), team.id, new Date().toISOString()]
      );
    }
  }

  // ── Seed group_standings ─────────────────────────────────────────────────
  for (const team of TEAMS) {
    db.run('INSERT OR IGNORE INTO group_standings (team_id) VALUES (?)', [team.id]);
  }

  // ── Seed matches (group stage) ────────────────────────────────────────────
  const matchCount = queryOne('SELECT COUNT(*) as count FROM matches');
  if (!matchCount || matchCount.count === 0) {
    console.log('Seeding group stage matches...');
    seedGroupMatches();
    seedKnockoutSlots();
    console.log('Matches seeded.');
  }

  persist();
  console.log('Database initialized successfully.');
}

/**
 * Semilla oficial de los 72 partidos de la Fase de Grupos del Mundial 2026.
 * Mapeo exacto de estadios, fechas y selecciones según el sorteo de la FIFA.
 */
function seedGroupMatches() {
  const groupMatches = [
    // GRUPO A
    { id: 'M01', date: '2026-06-11T19:00:00Z', stage: 'Group A', home: 'mex', away: 'rsa', stadium: 'Estadio Azteca', city: 'Mexico City' },
    { id: 'M02', date: '2026-06-12T02:00:00Z', stage: 'Group A', home: 'kor', away: 'cze', stadium: 'Estadio Akron', city: 'Guadalajara' },
    { id: 'M25', date: '2026-06-18T16:00:00Z', stage: 'Group A', home: 'cze', away: 'rsa', stadium: 'Mercedes-Benz Stadium', city: 'Atlanta' },
    { id: 'M28', date: '2026-06-19T01:00:00Z', stage: 'Group A', home: 'mex', away: 'kor', stadium: 'Estadio Akron', city: 'Guadalajara' },
    { id: 'M53', date: '2026-06-25T01:00:00Z', stage: 'Group A', home: 'cze', away: 'mex', stadium: 'Estadio Azteca', city: 'Mexico City' },
    { id: 'M54', date: '2026-06-25T01:00:00Z', stage: 'Group A', home: 'rsa', away: 'kor', stadium: 'Estadio BBVA', city: 'Monterrey' },

    // GRUPO B
    { id: 'M03', date: '2026-06-12T19:00:00Z', stage: 'Group B', home: 'can', away: 'bih', stadium: 'BMO Field', city: 'Toronto' },
    { id: 'M05', date: '2026-06-13T19:00:00Z', stage: 'Group B', home: 'qat', away: 'sui', stadium: 'Levi Stadium', city: 'San Francisco' },
    { id: 'M26', date: '2026-06-18T19:00:00Z', stage: 'Group B', home: 'sui', away: 'bih', stadium: 'SoFi Stadium', city: 'Los Angeles' },
    { id: 'M27', date: '2026-06-18T22:00:00Z', stage: 'Group B', home: 'can', away: 'qat', stadium: 'BC Place', city: 'Vancouver' },
    { id: 'M49', date: '2026-06-24T19:00:00Z', stage: 'Group B', home: 'sui', away: 'can', stadium: 'BC Place', city: 'Vancouver' },
    { id: 'M50', date: '2026-06-24T19:00:00Z', stage: 'Group B', home: 'bih', away: 'qat', stadium: 'Lumen Field', city: 'Seattle' },

    // GRUPO C
    { id: 'M06', date: '2026-06-13T22:00:00Z', stage: 'Group C', home: 'bra', away: 'mar', stadium: 'MetLife Stadium', city: 'New York/New Jersey' },
    { id: 'M07', date: '2026-06-14T01:00:00Z', stage: 'Group C', home: 'hai', away: 'sco', stadium: 'Gillette Stadium', city: 'Boston' },
    { id: 'M30', date: '2026-06-19T22:00:00Z', stage: 'Group C', home: 'sco', away: 'mar', stadium: 'Gillette Stadium', city: 'Boston' },
    { id: 'M31', date: '2026-06-20T00:30:00Z', stage: 'Group C', home: 'bra', away: 'hai', stadium: 'Lincoln Financial Field', city: 'Philadelphia' },
    { id: 'M51', date: '2026-06-24T22:00:00Z', stage: 'Group C', home: 'sco', away: 'bra', stadium: 'Hard Rock Stadium', city: 'Miami' },
    { id: 'M52', date: '2026-06-24T22:00:00Z', stage: 'Group C', home: 'mar', away: 'hai', stadium: 'Mercedes-Benz Stadium', city: 'Atlanta' },

    // GRUPO D
    { id: 'M04', date: '2026-06-13T01:00:00Z', stage: 'Group D', home: 'usa', away: 'par', stadium: 'SoFi Stadium', city: 'Los Angeles' },
    { id: 'M08', date: '2026-06-14T04:00:00Z', stage: 'Group D', home: 'aus', away: 'tur', stadium: 'BC Place', city: 'Vancouver' },
    { id: 'M29', date: '2026-06-19T19:00:00Z', stage: 'Group D', home: 'usa', away: 'aus', stadium: 'Lumen Field', city: 'Seattle' },
    { id: 'M32', date: '2026-06-20T03:00:00Z', stage: 'Group D', home: 'tur', away: 'par', stadium: 'Levi Stadium', city: 'San Francisco' },
    { id: 'M59', date: '2026-06-26T02:00:00Z', stage: 'Group D', home: 'tur', away: 'usa', stadium: 'SoFi Stadium', city: 'Los Angeles' },
    { id: 'M60', date: '2026-06-26T02:00:00Z', stage: 'Group D', home: 'par', away: 'aus', stadium: 'Levi Stadium', city: 'San Francisco' },

    // GRUPO E
    { id: 'M09', date: '2026-06-14T17:00:00Z', stage: 'Group E', home: 'ger', away: 'cuw', stadium: 'NRG Stadium', city: 'Houston' },
    { id: 'M11', date: '2026-06-14T23:00:00Z', stage: 'Group E', home: 'civ', away: 'ecu', stadium: 'Lincoln Financial Field', city: 'Philadelphia' },
    { id: 'M34', date: '2026-06-20T20:00:00Z', stage: 'Group E', home: 'ger', away: 'civ', stadium: 'BMO Field', city: 'Toronto' },
    { id: 'M35', date: '2026-06-21T00:00:00Z', stage: 'Group E', home: 'ecu', away: 'cuw', stadium: 'Arrowhead Stadium', city: 'Kansas City' },
    { id: 'M55', date: '2026-06-25T20:00:00Z', stage: 'Group E', home: 'cuw', away: 'civ', stadium: 'Lincoln Financial Field', city: 'Philadelphia' },
    { id: 'M56', date: '2026-06-25T20:00:00Z', stage: 'Group E', home: 'ecu', away: 'ger', stadium: 'MetLife Stadium', city: 'New York/New Jersey' },

    // GRUPO F
    { id: 'M10', date: '2026-06-14T20:00:00Z', stage: 'Group F', home: 'ned', away: 'jpn', stadium: 'AT&T Stadium', city: 'Dallas' },
    { id: 'M12', date: '2026-06-15T02:00:00Z', stage: 'Group F', home: 'swe', away: 'tun', stadium: 'Estadio BBVA', city: 'Monterrey' },
    { id: 'M33', date: '2026-06-20T17:00:00Z', stage: 'Group F', home: 'ned', away: 'swe', stadium: 'NRG Stadium', city: 'Houston' },
    { id: 'M36', date: '2026-06-21T04:00:00Z', stage: 'Group F', home: 'tun', away: 'jpn', stadium: 'Estadio BBVA', city: 'Monterrey' },
    { id: 'M57', date: '2026-06-25T23:00:00Z', stage: 'Group F', home: 'jpn', away: 'swe', stadium: 'AT&T Stadium', city: 'Dallas' },
    { id: 'M58', date: '2026-06-25T23:00:00Z', stage: 'Group F', home: 'tun', away: 'ned', stadium: 'Arrowhead Stadium', city: 'Kansas City' },

    // GRUPO G
    { id: 'M14', date: '2026-06-15T19:00:00Z', stage: 'Group G', home: 'bel', away: 'egy', stadium: 'Lumen Field', city: 'Seattle' },
    { id: 'M16', date: '2026-06-16T01:00:00Z', stage: 'Group G', home: 'irn', away: 'nzl', stadium: 'SoFi Stadium', city: 'Los Angeles' },
    { id: 'M38', date: '2026-06-21T19:00:00Z', stage: 'Group G', home: 'bel', away: 'irn', stadium: 'SoFi Stadium', city: 'Los Angeles' },
    { id: 'M40', date: '2026-06-22T01:00:00Z', stage: 'Group G', home: 'nzl', away: 'egy', stadium: 'BC Place', city: 'Vancouver' },
    { id: 'M65', date: '2026-06-27T03:00:00Z', stage: 'Group G', home: 'egy', away: 'irn', stadium: 'Lumen Field', city: 'Seattle' },
    { id: 'M66', date: '2026-06-27T03:00:00Z', stage: 'Group G', home: 'nzl', away: 'bel', stadium: 'BC Place', city: 'Vancouver' },

    // GRUPO H
    { id: 'M13', date: '2026-06-15T16:00:00Z', stage: 'Group H', home: 'esp', away: 'cpv', stadium: 'Mercedes-Benz Stadium', city: 'Atlanta' },
    { id: 'M15', date: '2026-06-15T22:00:00Z', stage: 'Group H', home: 'ksa', away: 'uru', stadium: 'Hard Rock Stadium', city: 'Miami' },
    { id: 'M37', date: '2026-06-21T16:00:00Z', stage: 'Group H', home: 'esp', away: 'ksa', stadium: 'Mercedes-Benz Stadium', city: 'Atlanta' },
    { id: 'M39', date: '2026-06-21T22:00:00Z', stage: 'Group H', home: 'uru', away: 'cpv', stadium: 'Hard Rock Stadium', city: 'Miami' },
    { id: 'M63', date: '2026-06-27T00:00:00Z', stage: 'Group H', home: 'cpv', away: 'ksa', stadium: 'NRG Stadium', city: 'Houston' },
    { id: 'M64', date: '2026-06-27T00:00:00Z', stage: 'Group H', home: 'uru', away: 'esp', stadium: 'Estadio Akron', city: 'Guadalajara' },

    // GRUPO I
    { id: 'M17', date: '2026-06-16T19:00:00Z', stage: 'Group I', home: 'fra', away: 'sen', stadium: 'MetLife Stadium', city: 'New York/New Jersey' },
    { id: 'M18', date: '2026-06-16T22:00:00Z', stage: 'Group I', home: 'irq', away: 'nor', stadium: 'Gillette Stadium', city: 'Boston' },
    { id: 'M42', date: '2026-06-22T21:00:00Z', stage: 'Group I', home: 'fra', away: 'irq', stadium: 'Lincoln Financial Field', city: 'Philadelphia' },
    { id: 'M43', date: '2026-06-23T00:00:00Z', stage: 'Group I', home: 'nor', away: 'sen', stadium: 'MetLife Stadium', city: 'New York/New Jersey' },
    { id: 'M61', date: '2026-06-26T19:00:00Z', stage: 'Group I', home: 'nor', away: 'fra', stadium: 'Gillette Stadium', city: 'Boston' },
    { id: 'M62', date: '2026-06-26T19:00:00Z', stage: 'Group I', home: 'sen', away: 'irq', stadium: 'BMO Field', city: 'Toronto' },

    // GRUPO J
    { id: 'M19', date: '2026-06-17T01:00:00Z', stage: 'Group J', home: 'arg', away: 'alg', stadium: 'Arrowhead Stadium', city: 'Kansas City' },
    { id: 'M20', date: '2026-06-17T04:00:00Z', stage: 'Group J', home: 'aut', away: 'jor', stadium: 'Levi Stadium', city: 'San Francisco' },
    { id: 'M41', date: '2026-06-22T17:00:00Z', stage: 'Group J', home: 'arg', away: 'aut', stadium: 'AT&T Stadium', city: 'Dallas' },
    { id: 'M44', date: '2026-06-23T03:00:00Z', stage: 'Group J', home: 'jor', away: 'alg', stadium: 'Levi Stadium', city: 'San Francisco' },
    { id: 'M71', date: '2026-06-28T02:00:00Z', stage: 'Group J', home: 'alg', away: 'aut', stadium: 'Arrowhead Stadium', city: 'Kansas City' },
    { id: 'M72', date: '2026-06-28T02:00:00Z', stage: 'Group J', home: 'jor', away: 'arg', stadium: 'AT&T Stadium', city: 'Dallas' },

    // GRUPO K
    { id: 'M21', date: '2026-06-17T17:00:00Z', stage: 'Group K', home: 'por', away: 'jam', stadium: 'NRG Stadium', city: 'Houston' },
    { id: 'M24', date: '2026-06-18T02:00:00Z', stage: 'Group K', home: 'uzb', away: 'col', stadium: 'Estadio Azteca', city: 'Mexico City' },
    { id: 'M45', date: '2026-06-23T17:00:00Z', stage: 'Group K', home: 'por', away: 'uzb', stadium: 'NRG Stadium', city: 'Houston' },
    { id: 'M48', date: '2026-06-24T02:00:00Z', stage: 'Group K', home: 'col', away: 'jam', stadium: 'Estadio Akron', city: 'Guadalajara' },
    { id: 'M69', date: '2026-06-27T23:30:00Z', stage: 'Group K', home: 'col', away: 'por', stadium: 'Hard Rock Stadium', city: 'Miami' },
    { id: 'M70', date: '2026-06-27T23:30:00Z', stage: 'Group K', home: 'jam', away: 'uzb', stadium: 'Mercedes-Benz Stadium', city: 'Atlanta' },

    // GRUPO L
    { id: 'M22', date: '2026-06-17T20:00:00Z', stage: 'Group L', home: 'eng', away: 'cro', stadium: 'AT&T Stadium', city: 'Dallas' },
    { id: 'M23', date: '2026-06-17T23:00:00Z', stage: 'Group L', home: 'gha', away: 'pan', stadium: 'BMO Field', city: 'Toronto' },
    { id: 'M46', date: '2026-06-23T20:00:00Z', stage: 'Group L', home: 'eng', away: 'gha', stadium: 'Gillette Stadium', city: 'Boston' },
    { id: 'M47', date: '2026-06-23T23:00:00Z', stage: 'Group L', home: 'pan', away: 'cro', stadium: 'BMO Field', city: 'Toronto' },
    { id: 'M67', date: '2026-06-27T21:00:00Z', stage: 'Group L', home: 'pan', away: 'eng', stadium: 'MetLife Stadium', city: 'New York/New Jersey' },
    { id: 'M68', date: '2026-06-27T21:00:00Z', stage: 'Group L', home: 'cro', away: 'gha', stadium: 'Lincoln Financial Field', city: 'Philadelphia' }
  ];

  for (const match of groupMatches) {
    db.run(
      `INSERT OR IGNORE INTO matches 
        (id, api_fixture_id, match_date, stadium, city, stage, status, home_team_id, away_team_id)
        VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
      [uuidv4(), match.id, match.date, match.stadium, match.city, match.stage, match.home, match.away]
    );
  }
}


/**
 * Seed knockout stage slots (TBD teams until group stage finishes)
 * R32 = 16 matches, R16 = 8, QF = 4, SF = 2, 3rd = 1, Final = 1
 */
function seedKnockoutSlots() {
  const knockoutMatches = [
    // Dieciseisavos de final (R32)
    { id: 'P73', date: '2026-06-28T19:00:00Z', stage: 'R32', home: '2A', away: '2B' },
    { id: 'P74', date: '2026-06-29T20:30:00Z', stage: 'R32', home: '1E', away: '3ABCDF' },
    { id: 'P76', date: '2026-06-29T17:00:00Z', stage: 'R32', home: '1C', away: '2F' },
    { id: 'P75', date: '2026-06-30T01:00:00Z', stage: 'R32', home: '1F', away: '2C' },
    { id: 'P78', date: '2026-06-30T17:00:00Z', stage: 'R32', home: '2E', away: '2I' },
    { id: 'P77', date: '2026-06-30T21:00:00Z', stage: 'R32', home: '1I', away: '3CDFGH' },
    { id: 'P79', date: '2026-07-01T01:00:00Z', stage: 'R32', home: '1A', away: '3CEFHI' },
    { id: 'P80', date: '2026-07-01T16:00:00Z', stage: 'R32', home: '1L', away: '3EHIJK' },
    { id: 'P82', date: '2026-07-01T20:00:00Z', stage: 'R32', home: '1G', away: '3AEHIJ' },
    { id: 'P81', date: '2026-07-02T00:00:00Z', stage: 'R32', home: '1D', away: '3BEFIJ' },
    { id: 'P84', date: '2026-07-02T19:00:00Z', stage: 'R32', home: '1H', away: '2J' },
    { id: 'P83', date: '2026-07-02T23:00:00Z', stage: 'R32', home: '2K', away: '2L' },
    { id: 'P87', date: '2026-07-04T01:30:00Z', stage: 'R32', home: '1K', away: '3DEIJL' },
    { id: 'P85', date: '2026-07-03T03:00:00Z', stage: 'R32', home: '1B', away: '3EFGIJ' },
    { id: 'P88', date: '2026-07-03T18:00:00Z', stage: 'R32', home: '2D', away: '2G' },
    { id: 'P86', date: '2026-07-03T22:00:00Z', stage: 'R32', home: '1J', away: '2H' },

    // Octavos de final (R16)
    { id: 'P90', date: '2026-07-04T17:00:00Z', stage: 'R16', home: 'W73', away: 'W75' },
    { id: 'P89', date: '2026-07-04T21:00:00Z', stage: 'R16', home: 'W74', away: 'W77' },
    { id: 'P91', date: '2026-07-05T20:00:00Z', stage: 'R16', home: 'W76', away: 'W78' },
    { id: 'P92', date: '2026-07-06T00:00:00Z', stage: 'R16', home: 'W79', away: 'W80' },
    { id: 'P93', date: '2026-07-06T19:00:00Z', stage: 'R16', home: 'W83', away: 'W84' },
    { id: 'P94', date: '2026-07-07T00:00:00Z', stage: 'R16', home: 'W81', away: 'W82' },
    { id: 'P95', date: '2026-07-07T16:00:00Z', stage: 'R16', home: 'W86', away: 'W88' },
    { id: 'P96', date: '2026-07-07T20:00:00Z', stage: 'R16', home: 'W85', away: 'W87' },

    // Cuartos de final (QF)
    { id: 'P97', date: '2026-07-09T20:00:00Z', stage: 'QF', home: 'W89', away: 'W90' },
    { id: 'P98', date: '2026-07-10T19:00:00Z', stage: 'QF', home: 'W93', away: 'W94' },
    { id: 'P99', date: '2026-07-11T21:00:00Z', stage: 'QF', home: 'W91', away: 'W92' },
    { id: 'P100', date: '2026-07-12T01:00:00Z', stage: 'QF', home: 'W95', away: 'W96' },

    // Semifinales (SF)
    { id: 'P101', date: '2026-07-14T19:00:00Z', stage: 'SF', home: 'W97', away: 'W98' },
    { id: 'P102', date: '2026-07-15T19:00:00Z', stage: 'SF', home: 'W99', away: 'W100' },

    // Tercer puesto (3RD)
    { id: 'P103', date: '2026-07-18T21:00:00Z', stage: '3rd', home: 'RU101', away: 'RU102' },

    // Final
    { id: 'P104', date: '2026-07-19T19:00:00Z', stage: 'Final', home: 'W101', away: 'W102' }
  ];

  for (const match of knockoutMatches) {
    db.run(
      `INSERT OR IGNORE INTO matches 
        (id, api_fixture_id, match_date, stage, status, home_rule, away_rule, home_team_id, away_team_id)
        VALUES (?, ?, ?, ?, 'scheduled', ?, ?, NULL, NULL)`,
      [uuidv4(), match.id, match.date, match.stage, match.home, match.away]
    );
  }
}


function getDb() {
  return { db, persist, runWrite, queryAll, queryOne };
}

module.exports = { initDatabase, getDb };

// Si el archivo se ejecuta directamente desde la terminal (node init.js),
// llamamos a la función. Si se importa desde otro archivo, no hace nada automático.
if (require.main === module) {
  initDatabase().catch(console.error);
}