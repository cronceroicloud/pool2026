const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/init');

const MAX_POINTS = 70;

/**
 * Enrich a bet with its teams and calculated score.
 * Uses GROUP BY t.id to prevent duplicate rows when team_results has multiple entries per team.
 */
function enrichBet(bet, queryAll) {
  const teams = queryAll(`
    SELECT 
      t.id, t.name, t.flag_code, t.value, t.confederation,
      COALESCE(t.group_name, '') AS group_name,
      COALESCE(MAX(tr.points), 0) AS result_points,
      COALESCE(MAX(tr.tournament_stage), 'group') AS tournament_stage
    FROM bet_teams bt
    JOIN teams t ON t.id = bt.team_id
    LEFT JOIN team_results tr ON tr.team_id = t.id
    WHERE bt.bet_id = ?
    GROUP BY t.id, t.name, t.flag_code, t.value, t.confederation, t.group_name
    ORDER BY t.value DESC
  `, [bet.id]);

  const total_score = teams.reduce((sum, t) => sum + (t.result_points || 0), 0);
  return { ...bet, teams, total_score };
}
// GET /api/bets/ranking — must be before /:alias
router.get('/ranking', (req, res) => {
  try {
    const { queryAll } = getDb();

    const bets = queryAll(`
      SELECT id, alias, display_name, total_value, created_at FROM bets ORDER BY created_at ASC
    `);

    const enriched = bets.map(b => enrichBet(b, queryAll));

    enriched.sort((a, b) => {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      return new Date(a.created_at) - new Date(b.created_at);
    });

    const ranked = enriched.map((bet, idx) => ({ ...bet, position: idx + 1 }));
    res.json({ success: true, data: ranked });
  } catch (error) {
    console.error('Error fetching ranking:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch ranking' });
  }
});

// GET /api/bets/:alias
router.get('/:alias', (req, res) => {
  try {
    const { queryAll, queryOne } = getDb();
    const { alias } = req.params;

    const bet = queryOne(
      `SELECT id, alias, display_name, total_value, created_at FROM bets WHERE lower(alias) = lower(?)`,
      [alias]
    );

    if (!bet) {
      return res.status(404).json({ success: false, error: 'Bet not found. Check your alias and try again.' });
    }

    const enriched = enrichBet(bet, queryAll);

    // Calculate position
    const allBets = queryAll('SELECT id, created_at FROM bets ORDER BY created_at ASC');
    const scores = allBets.map(b => {
      const row = queryOne(
        `SELECT COALESCE(SUM(tr.points), 0) as total 
         FROM bet_teams bt 
         LEFT JOIN (SELECT team_id, MAX(points) as points FROM team_results GROUP BY team_id) tr 
           ON tr.team_id = bt.team_id 
         WHERE bt.bet_id = ?`,
        [b.id]
      );
      return { id: b.id, score: row ? row.total : 0 };
    });
    scores.sort((a, b) => b.score - a.score);
    const position = scores.findIndex(s => s.id === bet.id) + 1;

    res.json({
      success: true,
      data: {
        ...enriched,
        position,
        total_participants: allBets.length
      }
    });
  } catch (error) {
    console.error('Error fetching bet:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch bet' });
  }
});

// POST /api/bets
router.post('/', (req, res) => {
  try {
    const { queryAll, queryOne, runWrite } = getDb();
    const { alias, display_name, team_ids } = req.body;

    // Input validation
    if (!alias || typeof alias !== 'string' || alias.trim().length < 3) {
      return res.status(400).json({ success: false, error: 'Alias must be at least 3 characters.' });
    }
    if (!display_name || typeof display_name !== 'string' || display_name.trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Display name must be at least 2 characters.' });
    }
    if (!Array.isArray(team_ids) || team_ids.length === 0) {
      return res.status(400).json({ success: false, error: 'You must select at least one team.' });
    }

    // Sanitize alias
    const cleanAlias = alias.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanAlias.length < 3) {
      return res.status(400).json({ success: false, error: 'Alias must contain at least 3 alphanumeric characters.' });
    }

    // Check alias uniqueness
    const existing = queryOne('SELECT id FROM bets WHERE lower(alias) = lower(?)', [cleanAlias]);
    if (existing) {
      return res.status(409).json({ success: false, error: 'This alias is already taken. Choose a different one.' });
    }

    // Validate teams count
    if (team_ids.length !== 7) {
      return res.status(400).json({ success: false, error: `You must select exactly 7 teams (you selected ${team_ids.length}).` });
    }

    // Validate teams exist in DB
    const placeholders = team_ids.map(() => '?').join(',');
    const teams = queryAll(`SELECT id, value FROM teams WHERE id IN (${placeholders})`, team_ids);

    if (teams.length !== team_ids.length) {
      return res.status(400).json({ success: false, error: 'One or more selected teams are invalid.' });
    }

    const totalValue = teams.reduce((sum, t) => sum + t.value, 0);
    if (totalValue > MAX_POINTS) {
      return res.status(400).json({
        success: false,
        error: `La selección no puede superar ${MAX_POINTS} puntos. Tu selección suma ${totalValue} puntos.`
      });
    }

    // Create bet — write everything then persist once
    const betId = uuidv4();
    const now = new Date().toISOString();

    const { db, persist } = getDb();

    db.run(
      'INSERT INTO bets (id, alias, display_name, total_value, created_at) VALUES (?, ?, ?, ?, ?)',
      [betId, cleanAlias, display_name.trim(), totalValue, now]
    );

    for (const teamId of team_ids) {
      db.run(
        'INSERT INTO bet_teams (id, bet_id, team_id) VALUES (?, ?, ?)',
        [uuidv4(), betId, teamId]
      );
    }

    // Single persist to disk after all writes
    persist();

    res.status(201).json({
      success: true,
      data: { id: betId, alias: cleanAlias, display_name: display_name.trim(), total_value: totalValue, created_at: now },
      message: 'Bet created successfully!'
    });
  } catch (error) {
    console.error('Error creating bet:', error);
    res.status(500).json({ success: false, error: 'Failed to create bet. Please try again.' });
  }
});

module.exports = router;
