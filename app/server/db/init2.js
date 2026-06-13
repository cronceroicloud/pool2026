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
    away_penalties INTEGER
  )`);

  // Add api_fixture_id column if upgrading from older schema
  try { db.run('ALTER TABLE matches ADD COLUMN api_fixture_id TEXT'); } catch(_) {}
  // Add api_team_id column to teams if upgrading
  try { db.run('ALTER TABLE teams ADD COLUMN api_team_id TEXT'); } catch(_) {}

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
  const resultsCount = queryOne('SELECT COUNT(*) as count FROM team_results');
  if (!resultsCount || resultsCount.count === 0) {
    for (const team of TEAMS) {
      db.run(
        `INSERT OR IGNORE INTO team_results 
         (id, team_id, tournament_stage, points, matches_played, wins, draws, losses, goals_scored, goals_conceded, updated_at)
         VALUES (?, ?, 'group', 0, 0, 0, 0, 0, 0, 0, ?)`,
        [uuidv4(), team.id, new Date().toISOString()]
      );
    }
  } else {
    // Ensure new teams have results rows
    for (const team of TEAMS) {
      db.run(
        `INSERT OR IGNORE INTO team_results 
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
 * Generate round-robin group matches for all 12 groups (3 matches per group = 36 total)
 * World Cup 2026: 12 groups × 4 teams × 3 matches = 36 group matches
 */
function seedGroupMatches() {
  // Group stage match schedule (simplified dates)
  // Real WC2026 starts June 11, 2026
  const groupTeams = {};
  for (const t of TEAMS) {
    if (!groupTeams[t.group_name]) groupTeams[t.group_name] = [];
    groupTeams[t.group_name].push(t.id);
  }

  const stadiums = {
    A: { city: 'New York', stadium: 'MetLife Stadium' },
    B: { city: 'Los Angeles', stadium: 'SoFi Stadium' },
    C: { city: 'Dallas', stadium: 'AT&T Stadium' },
    D: { city: 'San Francisco', stadium: "Levi's Stadium" },
    E: { city: 'Miami', stadium: 'Hard Rock Stadium' },
    F: { city: 'Seattle', stadium: 'Lumen Field' },
    G: { city: 'Boston', stadium: 'Gillette Stadium' },
    H: { city: 'Philadelphia', stadium: 'Lincoln Financial Field' },
    I: { city: 'Kansas City', stadium: 'Arrowhead Stadium' },
    J: { city: 'Houston', stadium: 'NRG Stadium' },
    K: { city: 'Vancouver', stadium: 'BC Place' },
    L: { city: 'Mexico City', stadium: 'Estadio Azteca' },
  };

  let dayOffset = 0;
  const baseDate = new Date('2026-06-12T18:00:00Z');

  for (const [group, teams] of Object.entries(groupTeams)) {
    if (teams.length < 2) continue;
    const venue = stadiums[group] || { city: 'TBD', stadium: 'TBD' };

    // Round-robin pairs for 4 teams: (0,1),(2,3),(0,2),(1,3),(0,3),(1,2)
    const pairs = [[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];

    pairs.forEach(([i, j], matchIdx) => {
      if (!teams[i] || !teams[j]) return;
      const d = new Date(baseDate);
      d.setDate(d.getDate() + dayOffset + Math.floor(matchIdx / 2));
      d.setHours(d.getHours() + (matchIdx % 2) * 3);

      db.run(`INSERT OR IGNORE INTO matches 
        (id, match_date, stadium, city, stage, status, home_team_id, away_team_id)
        VALUES (?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
        [uuidv4(), d.toISOString(), venue.stadium, venue.city, `Group ${group}`, teams[i], teams[j]]
      );
    });
    dayOffset += 4;
  }
}

/**
 * Seed knockout stage slots (TBD teams until group stage finishes)
 * R32 = 16 matches, R16 = 8, QF = 4, SF = 2, 3rd = 1, Final = 1
 */
function seedKnockoutSlots() {
  const stages = [
    { stage: 'R32',   count: 16, baseDate: '2026-07-05T18:00:00Z' },
    { stage: 'R16',   count: 8,  baseDate: '2026-07-12T18:00:00Z' },
    { stage: 'QF',    count: 4,  baseDate: '2026-07-17T18:00:00Z' },
    { stage: 'SF',    count: 2,  baseDate: '2026-07-22T18:00:00Z' },
    { stage: '3rd',   count: 1,  baseDate: '2026-07-25T18:00:00Z' },
    { stage: 'Final', count: 1,  baseDate: '2026-07-26T18:00:00Z' },
  ];

  for (const { stage, count, baseDate } of stages) {
    const base = new Date(baseDate);
    for (let i = 0; i < count; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + Math.floor(i / 2));
      d.setHours(d.getHours() + (i % 2) * 3);
      db.run(`INSERT OR IGNORE INTO matches 
        (id, match_date, stage, status)
        VALUES (?, ?, ?, 'scheduled')`,
        [uuidv4(), d.toISOString(), stage]
      );
    }
  }
}

function getDb() {
  return { db, persist, runWrite, queryAll, queryOne };
}

module.exports = { initDatabase, getDb };
