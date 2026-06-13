// Diagnose duplicate team_results rows
const { initDatabase, getDb } = require('../server/db/init');

initDatabase().then(() => {
  const { queryAll, queryOne, db } = getDb();

  // Check duplicates in team_results
  const dups = queryAll(`
    SELECT team_id, COUNT(*) as cnt FROM team_results GROUP BY team_id HAVING cnt > 1
  `);
  console.log('Duplicate team_results rows:', dups.length);
  dups.slice(0,3).forEach(d => console.log(' ', d.team_id, ':', d.cnt, 'rows'));

  // Check a specific bet
  const bets = queryAll('SELECT id, alias FROM bets');
  console.log('\nBets in DB:', bets.length);

  if (bets.length > 0) {
    const bet = bets[0];
    console.log('Checking bet:', bet.alias);

    const rawBetTeams = queryAll('SELECT * FROM bet_teams WHERE bet_id = ?', [bet.id]);
    console.log('  bet_teams rows:', rawBetTeams.length);

    const withJoin = queryAll(`
      SELECT t.id, t.name, COUNT(*) as cnt
      FROM bet_teams bt
      JOIN teams t ON t.id = bt.team_id
      LEFT JOIN team_results tr ON tr.team_id = t.id
      WHERE bt.bet_id = ?
      GROUP BY bt.id
    `, [bet.id]);
    console.log('  rows after JOIN (no GROUP BY t.id):', withJoin.length);

    const withGroupBy = queryAll(`
      SELECT t.id, t.name, MAX(tr.points) as pts, COUNT(tr.id) as tr_rows
      FROM bet_teams bt
      JOIN teams t ON t.id = bt.team_id
      LEFT JOIN team_results tr ON tr.team_id = t.id
      WHERE bt.bet_id = ?
      GROUP BY t.id
    `, [bet.id]);
    console.log('  rows after GROUP BY t.id:', withGroupBy.length);
    withGroupBy.forEach(r => console.log(`    ${r.name}: ${r.tr_rows} team_results rows`));
  }

  // Fix: delete duplicate team_results
  console.log('\nFixing duplicates...');
  db.run(`
    DELETE FROM team_results WHERE rowid NOT IN (
      SELECT MIN(rowid) FROM team_results GROUP BY team_id
    )
  `);
  getDb().persist();

  const afterFix = queryAll(`
    SELECT team_id, COUNT(*) as cnt FROM team_results GROUP BY team_id HAVING cnt > 1
  `);
  console.log('Duplicates after fix:', afterFix.length);
  console.log('Done.');
}).catch(console.error);
