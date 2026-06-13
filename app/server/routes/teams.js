const express = require('express');
const router = express.Router();
const { getDb } = require('../db/init');

// GET /api/teams
router.get('/', (req, res) => {
  try {
    const { queryAll } = getDb();
    const teams = queryAll(`
      SELECT 
        t.id,
        t.name,
        t.group_name,
        t.value,
        t.flag_code,
        t.confederation,
        COALESCE(tr.tournament_stage, 'group') as tournament_stage,
        COALESCE(tr.points, 0) as points
      FROM teams t
      LEFT JOIN team_results tr ON tr.team_id = t.id
      ORDER BY t.value DESC, t.name ASC
    `);
    res.json({ success: true, data: teams });
  } catch (error) {
    console.error('Error fetching teams:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch teams' });
  }
});

// GET /api/teams/:id
router.get('/:id', (req, res) => {
  try {
    const { queryOne } = getDb();
    const team = queryOne(`
      SELECT 
        t.id, t.name, t.group_name, t.value, t.flag_code, t.confederation,
        COALESCE(tr.tournament_stage, 'group') as tournament_stage,
        COALESCE(tr.points, 0) as points
      FROM teams t
      LEFT JOIN team_results tr ON tr.team_id = t.id
      WHERE t.id = ?
    `, [req.params.id]);

    if (!team) return res.status(404).json({ success: false, error: 'Team not found' });
    res.json({ success: true, data: team });
  } catch (error) {
    console.error('Error fetching team:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch team' });
  }
});

module.exports = router;
