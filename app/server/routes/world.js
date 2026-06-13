/**
 * World Cup routes
 * GET  /api/world/matches       — all matches
 * GET  /api/world/groups        — group standings
 * GET  /api/world/knockout      — knockout bracket
 * GET  /api/world/sync-status   — last sync info
 * POST /api/world/sync          — manual trigger (admin)
 */

const express = require('express');
const router  = express.Router();
const { getDb } = require('../db/init');
const { triggerSync, getSyncState } = require('../services/sync');

// ─── GET /api/world/sync-status ──────────────────────────────────────────────
router.get('/sync-status', (req, res) => {
  res.json({ success: true, data: getSyncState() });
});

// ─── POST /api/world/sync (manual trigger) ───────────────────────────────────
router.post('/sync', async (req, res) => {
  try {
    const state = await triggerSync();
    res.json({ success: true, data: state });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/world/matches ───────────────────────────────────────────────────
router.get('/matches', (req, res) => {
  try {
    const { queryAll } = getDb();
    const matches = queryAll(`
      SELECT 
        m.id, m.match_date, m.stadium, m.city, m.stage, m.status,
        m.home_team_id, m.away_team_id,
        m.home_score, m.away_score,
        m.home_penalties, m.away_penalties,
        ht.name as home_team_name, ht.flag_code as home_flag,
        at.name as away_team_name, at.flag_code as away_flag
      FROM matches m
      LEFT JOIN teams ht ON ht.id = m.home_team_id
      LEFT JOIN teams at ON at.id = m.away_team_id
      WHERE m.home_team_id IS NOT NULL OR m.away_team_id IS NOT NULL
      ORDER BY m.match_date ASC, m.id ASC
    `);
    res.json({ success: true, data: matches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch matches' });
  }
});

// ─── GET /api/world/groups ────────────────────────────────────────────────────
router.get('/groups', (req, res) => {
  try {
    const { queryAll } = getDb();

    const teams = queryAll(`
      SELECT 
        t.id, t.name, t.flag_code, t.group_name, t.value,
        COALESCE(gs.played, 0)                        as played,
        COALESCE(gs.won, 0)                           as won,
        COALESCE(gs.drawn, 0)                         as drawn,
        COALESCE(gs.lost, 0)                          as lost,
        COALESCE(gs.gf, 0)                            as gf,
        COALESCE(gs.ga, 0)                            as ga,
        COALESCE(gs.gf, 0) - COALESCE(gs.ga, 0)     as gd,
        COALESCE(gs.pts, 0)                           as pts
      FROM teams t
      LEFT JOIN group_standings gs ON gs.team_id = t.id
      ORDER BY t.group_name ASC, pts DESC, gd DESC, gf DESC, t.name ASC
    `);

    const groups = {};
    for (const team of teams) {
      if (!groups[team.group_name]) groups[team.group_name] = [];
      groups[team.group_name].push(team);
    }

    const result = Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, gteams]) => ({
        name,
        teams: gteams.map((t, i) => ({ ...t, position: i + 1 }))
      }));

    res.json({ success: true, data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch groups' });
  }
});

// ─── GET /api/world/knockout ──────────────────────────────────────────────────
router.get('/knockout', (req, res) => {
  try {
    const { queryAll } = getDb();

    const matches = queryAll(`
      SELECT 
        m.id, m.match_date, m.stadium, m.city, m.stage, m.status,
        m.home_team_id, m.away_team_id,
        m.home_score, m.away_score,
        m.home_penalties, m.away_penalties,
        ht.name as home_team_name, ht.flag_code as home_flag,
        at.name as away_team_name, at.flag_code as away_flag
      FROM matches m
      LEFT JOIN teams ht ON ht.id = m.home_team_id
      LEFT JOIN teams at ON at.id = m.away_team_id
      WHERE m.stage NOT LIKE 'Group %' AND m.stage != 'group'
      ORDER BY 
        CASE m.stage
          WHEN 'R32'    THEN 1
          WHEN 'R16'    THEN 2
          WHEN 'QF'     THEN 3
          WHEN 'SF'     THEN 4
          WHEN '3rd'    THEN 5
          WHEN 'Final'  THEN 6
          ELSE 99
        END,
        m.match_date ASC
    `);

    const stages = {};
    for (const m of matches) {
      if (!stages[m.stage]) stages[m.stage] = [];
      stages[m.stage].push(m);
    }

    res.json({ success: true, data: stages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch knockout' });
  }
});

module.exports = router;
