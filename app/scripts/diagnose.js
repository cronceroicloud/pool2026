/**
 * Diagnose: why ranking shows 0 points
 * node scripts/diagnose.js
 */
const { initDatabase, getDb } = require('../server/db/init');

initDatabase().then(() => {
  const { queryAll, queryOne } = getDb();

  console.log('\n=== 1. team_results duplicates ===');
  const dups = queryAll('SELECT team_id, COUNT(*) as cnt FROM team_results GROUP BY team_id HAVING cnt > 1');
  console.log('Teams with duplicate rows:', dups.length);
  dups.slice(0,3).forEach(d => console.log(' ', d.team_id, ':', d.cnt, 'rows'));

  console.log('\n=== 2. team_results points > 0 ===');
  const withPoints = queryAll('SELECT team_id, points, tournament_stage FROM team_results WHERE points > 0');
  console.log('Teams with points > 0:', withPoints.length);
  withPoints.forEach(r => console.log(' ', r.team_id, r.points, 'pts', '-', r.tournament_stage));

  console.log('\n=== 3. finished matches ===');
  const finished = queryAll("SELECT stage, home_team_id, away_team_id, home_score, away_score FROM matches WHERE status='finished'");
  console.log('Finished matches:', finished.length);
  finished.slice(0,5).forEach(m => console.log(' ', m.stage, m.home_team_id, m.home_score, '-', m.away_score, m.away_team_id));

  console.log('\n=== 4. bets and their scores via enrichBet query ===');
  const bets = queryAll('SELECT id, alias FROM bets');
  bets.forEach(bet => {
    const teams = queryAll(`
      SELECT t.id, t.name, MAX(tr.points) as pts
      FROM bet_teams bt
      JOIN teams t ON t.id = bt.team_id
      LEFT JOIN team_results tr ON tr.team_id = t.id
      WHERE bt.bet_id = ?
      GROUP BY t.id
    `, [bet.id]);
    const total = teams.reduce((s, t) => s + (t.pts || 0), 0);
    console.log(` Bet "${bet.alias}": ${teams.length} teams, total_score = ${total}`);
    teams.filter(t => t.pts > 0).forEach(t => console.log(`   ${t.name}: ${t.pts} pts`));
  });

  console.log('\n=== 5. group_standings ===');
  const standing = queryAll('SELECT * FROM group_standings WHERE played > 0 LIMIT 5');
  console.log('Groups with matches played:', standing.length);
  standing.forEach(s => console.log(' ', s.team_id, 'P:', s.played, 'W:', s.won, 'Pts:', s.pts));

  process.exit(0);
}).catch(e => { console.error(e); process.exit(1); });
