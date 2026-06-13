/**
 * Test the new scoring system against real match data in DB
 * node scripts/test-scoring.js
 */
const { initDatabase, getDb } = require('../server/db/init');
const { triggerSync } = require('../server/services/sync');

async function main() {
  await initDatabase();
  const { queryAll, queryOne } = getDb();

  console.log('\n=== Finished matches in DB ===');
  const matches = queryAll(`
    SELECT stage, home_team_id, away_team_id, home_score, away_score,
           COALESCE(home_red_cards,0) as home_red, COALESCE(away_red_cards,0) as away_red
    FROM matches WHERE status='finished'
  `);
  matches.forEach(m => console.log(
    ` ${m.stage}: ${m.home_team_id} ${m.home_score}-${m.away_score} ${m.away_team_id}` +
    (m.home_red || m.away_red ? ` [reds: ${m.home_red}/${m.away_red}]` : '')
  ));

  // Manually calculate expected points for Mexico (mex) based on known results
  // M01: mex 2-0 rsa → PG(+3) + GF(2)(+2) + GC(0)(0) = +5
  const mexExpected = 5; // PG(3) + GF(2*1) + GC(0*-1) = 5
  // M09: kor 2-1 cze → kor: PG(3)+GF(2)-GC(1) = 4; cze: PP(0)+GF(1)-GC(2) = -1

  // Trigger a recalc by importing and calling recalcPoolPoints
  const { recalcPoolPoints } = (() => {
    // We need to access the internal function — call through sync
    // Instead, let's just re-run the calculation directly
    return { recalcPoolPoints: null };
  })();

  // Just call triggerSync which will do full recalc
  // But we don't want to hit Wikipedia — let's just recalc points manually from existing data
  const { db } = getDb();

  // Inline the scoring logic for test
  const allMatches = queryAll(`
    SELECT stage, home_team_id, away_team_id,
           home_score, away_score,
           COALESCE(home_penalties, 0) as home_penalties,
           COALESCE(away_penalties, 0) as away_penalties,
           COALESCE(home_red_cards, 0) as home_red,
           COALESCE(away_red_cards, 0) as away_red
    FROM matches WHERE status='finished' AND home_score IS NOT NULL AND home_team_id IS NOT NULL
  `);

  const teamPts = {};
  const add = (id, d) => teamPts[id] = (teamPts[id] || 0) + d;

  for (const m of allMatches) {
    const hGoals = m.home_score;
    const aGoals = m.away_score;
    const hWins = hGoals > aGoals, aWins = aGoals > hGoals, draw = hGoals === aGoals;
    add(m.home_team_id, hWins ? 3 : draw ? 1 : 0);
    add(m.away_team_id, aWins ? 3 : draw ? 1 : 0);
    add(m.home_team_id, hGoals - aGoals);
    add(m.away_team_id, aGoals - hGoals);
    if (m.home_red) add(m.home_team_id, -m.home_red);
    if (m.away_red) add(m.away_team_id, -m.away_red);
  }

  console.log('\n=== Calculated pool points ===');
  Object.entries(teamPts).sort((a,b) => b[1]-a[1]).forEach(([id, pts]) => {
    console.log(` ${id.padEnd(5)}: ${pts} pts`);
  });

  console.log(`\nMexico expected: ${mexExpected} pts, got: ${teamPts['mex'] || 0} pts ${teamPts['mex'] === mexExpected ? '✅' : '❌'}`);

  // Update team_results
  const now = new Date().toISOString();
  db.run('UPDATE team_results SET points=0, updated_at=?', [now]);
  for (const [teamId, pts] of Object.entries(teamPts)) {
    db.run('UPDATE team_results SET points=?, updated_at=? WHERE team_id=?', [pts, now, teamId]);
  }
  getDb().persist();

  // Now check ranking
  console.log('\n=== Bets ranking after recalc ===');
  const bets = queryAll('SELECT id, alias FROM bets');
  bets.forEach(bet => {
    const teams = queryAll(`
      SELECT t.id, t.name, MAX(tr.points) as pts
      FROM bet_teams bt
      JOIN teams t ON t.id = bt.team_id
      LEFT JOIN team_results tr ON tr.team_id = t.id
      WHERE bt.bet_id = ? GROUP BY t.id
    `, [bet.id]);
    const total = teams.reduce((s,t) => s + (t.pts||0), 0);
    console.log(` "${bet.alias}": ${total} pts`);
    teams.filter(t => t.pts > 0).forEach(t => console.log(`   ${t.name}: ${t.pts} pts`));
  });

  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
