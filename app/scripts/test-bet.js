/**
 * Test end-to-end: crear apuesta con 7 equipos que sumen 70 puntos
 * node scripts/test-bet.js
 */
const http = require('http');

function post(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({
      hostname: 'localhost', port: 3000, path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, res => {
      let raw = '';
      res.on('data', d => raw += d);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
    });
    req.on('error', reject);
    req.write(data); req.end();
  });
}

function get(path) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: 'localhost', port: 3000, path }, res => {
      let raw = '';
      res.on('data', d => raw += d);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  // First get the teams to build a valid 7-team, 70-point selection
  console.log('Fetching teams...');
  const teamsRes = await get('/api/teams');
  const teams = teamsRes.body.data;
  console.log(`Got ${teams.length} teams`);

  // Build a 7-team selection totaling exactly 70
  // Strategy: greedy — pick highest value first, stop at 7 or 70
  let selected = [];
  let total = 0;
  for (const t of [...teams].sort((a,b) => b.value - a.value)) {
    if (selected.length >= 7) break;
    if (total + t.value <= 70) {
      selected.push(t);
      total += t.value;
    }
  }
  // If not exactly 70 with 7 teams, try smarter
  if (total !== 70 || selected.length !== 7) {
    console.log(`Greedy gave ${selected.length} teams, ${total} pts. Trying brute force for small sets...`);
    // Fallback: find any 7 from teams that sum to 70
    selected = [];
    total = 0;
    // Simple: use specific known combinations from our 48 teams
    // arg=22, esp=21, fra=20, eng=20 are top values
    // Need exactly 7 teams = 70 pts
    // e.g. arg(22) + cze(5) + rsa(3) + bih(3) + hai(3) + jor(2) + cpv(2) = 40 — nope
    // Try: ned(18) + bel(15) + jpn(12) + aus(6) + tun(5) + cpv(2) + jor(2) = 60 — nope
    // Try: fra(20) + ned(18) + kor(7) + ecu(7) + bih(3) + rsa(3) + cpv(2) = wait...20+18+7+7+3+3+2=60
    // Better: fra(20)+ned(18)+bra(17)+kor(7)+ecu(7) = 69... + nzl(2) = 71 too much
    // OK: arg(22)+esp(21)+por(19)+ned(18)+bra(17) = 97 way too much with 5 teams
    // Best 7 = 70: try lower values
    // arg(22)+ger(18)+bel(15)+sui(10)+kor(7)+ecu(7)+jor(2) = 81 too much
    // mex(13)+por(19)+ned(18)+bel(15)+sui(10)+rsa(3)+jor(2) = 80
    // fra(20)+col(13)+jpn(12)+irn(8)+den(8)+bih(3)+cpv(2) = wait actually...
    // col=13? check
    const teamMap = Object.fromEntries(teams.map(t => [t.id, t.value]));
    // Try: esp(21)+col(13)+ecu(7)+kor(7)+sco(5)+rsa(3)+jor(2) = 58 nope
    // fra(20)+ned(18)+col(13)+kor(7)+ecu(7)+rsa(3)+jor(2) = 70 ✓ YES
    const ids70 = ['fra','ned','col','kor','ecu','rsa','jor'];
    const check = ids70.reduce((s,id) => s + (teamMap[id]||0), 0);
    if (check === 70) {
      selected = ids70.map(id => teams.find(t => t.id === id)).filter(Boolean);
      total = check;
      console.log('Using: fra(20)+ned(18)+col(13)+kor(7)+ecu(7)+rsa(3)+jor(2) = 70');
    }
  }

  console.log(`\nSelected ${selected.length} teams, total = ${total} pts`);
  selected.forEach(t => console.log(`  ${t.id}: ${t.name} (${t.value})`));

  if (total !== 70 || selected.length !== 7) {
    console.error('Could not build valid 7-team 70-pt selection. Check teams data.');
    return;
  }

  // Test 1: valid bet
  const alias = 'test_' + Date.now();
  console.log(`\n[Test 1] Creating bet: alias="${alias}"`);
  const r1 = await post('/api/bets', {
    alias,
    display_name: 'Test User',
    team_ids: selected.map(t => t.id)
  });
  console.log('  Status:', r1.status);
  console.log('  Body:', JSON.stringify(r1.body));

  if (r1.status !== 201) {
    console.error('  ❌ FAIL — expected 201');
    return;
  }
  console.log('  ✅ Bet created');

  // Test 2: retrieve by alias
  console.log(`\n[Test 2] Fetching bet by alias "${alias}"`);
  const r2 = await get(`/api/bets/${alias}`);
  console.log('  Status:', r2.status);
  console.log('  Teams:', r2.body.data?.teams?.length);
  console.log('  Total value:', r2.body.data?.total_value);
  console.log(r2.status === 200 ? '  ✅ Found' : '  ❌ NOT FOUND');

  // Test 3: wrong team count (6 teams)
  console.log('\n[Test 3] 6 teams — should reject');
  const r3 = await post('/api/bets', {
    alias: 'test_bad_' + Date.now(),
    display_name: 'Bad User',
    team_ids: selected.map(t => t.id).slice(0, 6)
  });
  console.log('  Status:', r3.status, '— Error:', r3.body.error);
  console.log(r3.status === 400 ? '  ✅ Correctly rejected' : '  ❌ Should have been rejected');

  // Test 4: duplicate alias
  console.log(`\n[Test 4] Duplicate alias "${alias}" — should reject`);
  const r4 = await post('/api/bets', {
    alias,
    display_name: 'Dup User',
    team_ids: selected.map(t => t.id)
  });
  console.log('  Status:', r4.status, '— Error:', r4.body.error);
  console.log(r4.status === 409 ? '  ✅ Correctly rejected' : '  ❌ Should have been 409');

  // Test 5: ranking
  console.log('\n[Test 5] Ranking');
  const r5 = await get('/api/bets/ranking');
  console.log('  Status:', r5.status);
  console.log('  Bets in ranking:', r5.body.data?.length);
  console.log(r5.status === 200 ? '  ✅ OK' : '  ❌ FAIL');

  console.log('\nAll tests done.');
}
main().catch(e => console.error('Fatal:', e));
