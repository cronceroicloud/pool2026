/**
 * Debug: ver formato exacto del template football box y standings
 * node scripts/debug-wiki.js
 */
const https = require('https');
const HEADERS = { 'User-Agent': 'WorldCupPool2026/1.0 (carlosronce@gmail.com) Node.js', 'Accept': 'application/json' };

function wikiGet(page, prop) {
  return new Promise((resolve, reject) => {
    const path = `/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=${prop}&format=json`;
    const req = https.request({ hostname: 'en.wikipedia.org', path, headers: HEADERS }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch(e) { reject(e); } });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => { req.destroy(); reject(new Error('Timeout')); });
    req.end();
  });
}

async function main() {
  const r = await wikiGet('2026_FIFA_World_Cup_Group_A', 'wikitext');
  const wt = r?.parse?.wikitext?.['*'] || '';

  // 1. Find the full {{#invoke:football box block
  console.log('\n══ Bloque completo #invoke:football box ══\n');
  const idx = wt.indexOf('{{#invoke:football box');
  if (idx !== -1) {
    // Find the matching closing }}
    let depth = 0, end = idx;
    for (let i = idx; i < Math.min(idx + 3000, wt.length); i++) {
      if (wt[i] === '{' && wt[i+1] === '{') { depth++; i++; }
      else if (wt[i] === '}' && wt[i+1] === '}') { depth--; i++; if (depth === 0) { end = i; break; } }
    }
    console.log(wt.slice(idx, end + 1));
  } else {
    console.log('No encontrado. Buscando "invoke"...');
    const invokeIdx = wt.indexOf('invoke');
    if (invokeIdx !== -1) console.log(wt.slice(Math.max(0, invokeIdx-10), invokeIdx + 500));
  }

  // 2. Find the standings table  
  console.log('\n\n══ Tabla de clasificación (fb cl header o standings) ══\n');
  const fbClIdx = wt.indexOf('{{Fb cl');
  if (fbClIdx !== -1) {
    console.log(wt.slice(fbClIdx, fbClIdx + 1500));
  } else {
    // Look for "group table" template
    const gtIdx = wt.indexOf('2026 FIFA World Cup group tables');
    if (gtIdx !== -1) {
      console.log('Encontrado group tables template:');
      console.log(wt.slice(Math.max(0, gtIdx - 5), gtIdx + 200));
    }
    // Try to find standings wikitable
    const tables = wt.split('{| class="wikitable');
    for (let i = 1; i < tables.length; i++) {
      if (tables[i].includes('Pts') || tables[i].includes('pts') || tables[i].includes('GD') || tables[i].includes('Pld')) {
        console.log('\nFound standings table:');
        console.log('{| class="wikitable' + tables[i].slice(0, 1000));
        break;
      }
    }
  }

  // 3. Look for score links and extract scores
  console.log('\n\n══ score links encontrados ══\n');
  const scoreLinks = [...wt.matchAll(/\{\{score link\|([^|]+)\|([^}]+)\}\}/g)];
  scoreLinks.forEach(m => console.log(`  anchor: "${m[1]}" | score: "${m[2]}"`));

  // 4. Look for the match section anchors
  console.log('\n\n══ Secciones de partido (== ... ==) ══\n');
  const sectionLines = wt.split('\n').filter(l => /^===/.test(l));
  sectionLines.forEach(l => console.log(' ', l.trim()));
}
main().catch(console.error);
