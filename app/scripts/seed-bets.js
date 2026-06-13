/**
 * Seed some sample bets for demo/testing purposes.
 * Run with: node scripts/seed-bets.js
 */

const http = require('http');

const bets = [
  // 10+10+10+10+8+8+7+7 = 70
  { alias: 'messi_fan', display_name: 'Carlos Gomez', team_ids: ['arg','bra','fra','esp','ger','ned','ita','col'] },
  // 10+10+10+8+8+7+6+6+5 = 70
  { alias: 'euro_lover', display_name: 'Anna Schmidt', team_ids: ['fra','eng','esp','ger','por','usa','cro','den','aus'] },
  // 10+10+8+7+7+7+6+5+5+5 = 70
  { alias: 'underdog42', display_name: 'Pedro Silva', team_ids: ['bra','arg','ned','uru','mex','col','sen','swi','pol','ecu'] },
  // 10+10+10+10+10+8+7+5 = 70
  { alias: 'allstars', display_name: 'Maria Torres', team_ids: ['bra','fra','eng','esp','arg','ger','ita','swi'] },
  // 10+8+8+7+7+6+6+5+5+4+4 = 70
  { alias: 'tactical_pedro', display_name: 'Pedro Alves', team_ids: ['bra','ger','por','uru','usa','cro','jpn','aus','irn','can','tun'] },
];

async function post(data) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(data);
    const req = http.request({
      hostname: 'localhost', port: 3000, path: '/api/bets', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, res => {
      let raw = '';
      res.on('data', d => raw += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch(e) { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('Seeding sample bets...\n');
  for (const bet of bets) {
    // Verify total
    const total = bet.team_ids.reduce((sum, id) => {
      const values = {bra:10,fra:10,eng:10,esp:10,arg:10,ger:8,por:8,ned:8,bel:8,ita:7,uru:7,col:7,mex:7,usa:7,cro:6,den:6,sen:6,mor:6,jpn:6,aus:5,swi:5,pol:5,irn:5,ecu:5,tun:4,cmr:4,kor:4,can:4,gha:4,crc:4,nig:3,ser:3,qat:3,civ:3,par:3,swa:2,egy:2,ang:2,nzl:2,bol:2,pan:1,tai:1,ind:1,yem:1,lib:1};
      return sum + (values[id] || 0);
    }, 0);
    console.log(`${bet.alias}: total = ${total}`);
    const result = await post(bet);
    if (result.status === 201) {
      console.log(`  ✓ Created: ${result.body.data.alias}`);
    } else if (result.status === 409) {
      console.log(`  ~ Skipped (already exists): ${bet.alias}`);
    } else {
      console.log(`  ✗ Failed: ${result.body.error}`);
    }
  }
  console.log('\nDone!');
}

main().catch(console.error);
