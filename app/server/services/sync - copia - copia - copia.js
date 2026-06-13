/**
 * ─────────────────────────────────────────────────────────────────────────────
 * World Cup 2026 — Sync Service via Wikipedia
 *
 * Fuente: Wikipedia Action API (gratuita, sin key, sin límite práctico)
 * Frecuencia: 1 sync al día (~14 requests Wikipedia)
 *
 * Formato real de Wikipedia WC2026:
 *   Partidos: {{#invoke:football box|main | team1=... | score={{score link|...|2–0}} | team2=... }}
 *   Standings: computed from match results (Wikipedia no expone la tabla directamente)
 *   Score links: "2–1" = jugado | "Match NN" = pendiente
 *
 * Pool scoring:
 *   Grupos → 0 | R32 → 2 | R16 → 4 | QF → 7 | SF → 11 | 3º → 14 | Sub → 17 | Campeón → 22
 * ─────────────────────────────────────────────────────────────────────────────
 */

const https = require('https');
const { getDb } = require('../db/init');
const { v4: uuidv4 } = require('uuid');

const WIKI_HOST  = 'en.wikipedia.org';
const USER_AGENT = 'WorldCupPool2026/1.0 (carlosronce@gmail.com; educational) Node.js';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// ─── State ────────────────────────────────────────────────────────────────────
let syncState = {
  lastSync: null, lastSuccess: null, lastError: null,
  syncing: false, totalSyncs: 0, matchesUpdated: 0, nextSync: null,
};
function getSyncState() { return { ...syncState }; }

// ─── Wikipedia fetch ──────────────────────────────────────────────────────────
function wikiGetWikitext(page) {
  return new Promise((resolve, reject) => {
    const path = `/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json`;
    const req = https.request(
      { hostname: WIKI_HOST, path, headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
      res => {
        let d = '';
        res.on('data', c => d += c);
        res.on('end', () => {
          try {
            const j = JSON.parse(d);
            resolve(j?.parse?.wikitext?.['*'] || '');
          } catch(e) { reject(new Error(`JSON error for ${page}`)); }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(25000, () => { req.destroy(); reject(new Error(`Timeout: ${page}`)); });
    req.end();
  });
}

// ─── Parser: extract football box templates ───────────────────────────────────
/**
 * Finds all {{#invoke:football box|main ... }} blocks and extracts match data.
 * Each block has: team1, team2, score (via score link), date, stadium, etc.
 */
function parseFootballBoxes(wikitext, defaultStage) {
  const matches = [];

  // Find all {{#invoke:football box|main blocks
  let searchFrom = 0;
  while (true) {
    const startIdx = wikitext.indexOf('{{#invoke:football box|main', searchFrom);
    if (startIdx === -1) break;

    // Extract the full template block by counting braces
    let depth = 0;
    let end = startIdx;
    for (let i = startIdx; i < wikitext.length; i++) {
      if (wikitext[i] === '{' && wikitext[i+1] === '{') { depth++; i++; }
      else if (wikitext[i] === '}' && wikitext[i+1] === '}') {
        depth--;
        i++;
        if (depth === 0) { end = i; break; }
      }
    }

    const block = wikitext.slice(startIdx, end + 1);
    const match = parseOneFootballBox(block, defaultStage);
    if (match) matches.push(match);

    searchFrom = end + 1;
  }
  return matches;
}

function parseOneFootballBox(block, defaultStage) {
  // Extract field value from template, handling nested braces
  function getField(name) {
    const pattern = new RegExp(`\\|\\s*${name}\\s*=`, 'i');
    const m = pattern.exec(block);
    if (!m) return null;
    let start = m.index + m[0].length;
    let depth = 0;
    let end = start;
    for (let i = start; i < block.length; i++) {
      if (block[i] === '{') depth++;
      else if (block[i] === '}') depth--;
      else if (block[i] === '|' && depth === 0) { end = i; break; }
      else if (block[i] === '\n' && depth === 0) { end = i; break; }
      end = i + 1;
    }
    return block.slice(start, end).trim();
  }

  // team1 / team2: {{#invoke:flag|fb-rt|MEX}} or {{#invoke:flag|fb|RSA}}
  const team1raw = getField('team1') || '';
  const team2raw = getField('team2') || '';

  // Extract team code from flag invocation
  const t1Code = extractFlagCode(team1raw);
  const t2Code = extractFlagCode(team2raw);

  // score: {{score link|anchor|2–0}} or {{score link|anchor|Match 25}}
  const scoreRaw = getField('score') || '';
  const scoreMatch = scoreRaw.match(/\|([^|}]+)\}\}$/);
  const scoreStr   = scoreMatch ? scoreMatch[1].trim() : '';
  const isPlayed   = /^\d+\s*[–\-]\s*\d+$/.test(scoreStr);

  let homeScore = null, awayScore = null;
  if (isPlayed) {
    const parts = scoreStr.split(/[–\-]/);
    homeScore = parseInt(parts[0].trim());
    awayScore = parseInt(parts[1].trim());
  }

  // date: {{Start date|2026|6|11}} or plain text
  const dateRaw = getField('date') || '';
  const dateMatch = dateRaw.match(/Start date\|(\d{4})\|(\d{1,2})\|(\d{1,2})/);
  let matchDate = null;
  if (dateMatch) {
    const [, y, mo, d] = dateMatch;
    matchDate = new Date(`${y}-${mo.padStart(2,'0')}-${d.padStart(2,'0')}T18:00:00Z`).toISOString();
  }

  // stadium / city: [[Estadio Azteca]], [[Mexico City]]
  const stadiumRaw = getField('stadium') || '';
  const stadParts  = stadiumRaw.split(',');
  const stadium    = cleanWikiLinks(stadParts[0]);
  const city       = stadParts[1] ? cleanWikiLinks(stadParts[1]) : null;

  // aet / penalties
  const aetRaw = getField('aet') || '';
  const penRaw = getField('penaltyscores') || getField('penalties') || '';
  let homePen = null, awayPen = null;
  const penScore = penRaw.match(/(\d+)\s*[–\-]\s*(\d+)/);
  if (penScore) {
    homePen = parseInt(penScore[1]);
    awayPen = parseInt(penScore[2]);
  }

  if (!t1Code && !t2Code) return null;

  return {
    homeCode: t1Code,
    awayCode: t2Code,
    homeScore,
    awayScore,
    homePen,
    awayPen,
    status:   isPlayed ? 'finished' : 'scheduled',
    matchDate: matchDate || new Date('2026-06-11T18:00:00Z').toISOString(),
    stadium,
    city,
    stage: defaultStage,
  };
}

// Extract ISO country code from Wikipedia flag template
// {{#invoke:flag|fb|RSA}} → 'RSA', {{#invoke:flag|fb-rt|MEX}} → 'MEX'
function extractFlagCode(raw) {
  const m = raw.match(/\{\{#invoke:flag\|fb(?:-rt)?\|([A-Z]{2,3})\}\}/);
  return m ? m[1] : null;
}

// {{#invoke:flag|fb|MEX}} → 'mex' internal ID via FIFA code mapping
const FIFA_CODE_TO_ID = {
  MEX:'mex',
  RSA:'rsa',
  KOR:'kor',
  CZE:'cze',

  CAN:'can',
  SUI:'sui',
  QAT:'qat',
  BIH:'bih',

  BRA:'bra',
  MAR:'mar',
  HAI:'hai',
  SCO:'sco',

  USA:'usa',
  PAR:'par',
  AUS:'aus',
  TUR:'tur',

  GER:'ger',
  CUW:'cuw',
  CIV:'civ',
  ECU:'ecu',

  NED:'ned',
  JPN:'jpn',
  SWE:'swe',
  TUN:'tun',

  BEL:'bel',
  EGY:'egy',
  IRN:'irn',
  NZL:'nzl',

  ESP:'esp',
  URU:'uru',
  KSA:'ksa',
  CPV:'cpv',

  FRA:'fra',
  SEN:'sen',
  NOR:'nor',
  IRQ:'irq',

  ARG:'arg',
  ALG:'alg',
  AUT:'aut',
  JOR:'jor',

  POR:'por',
  COL:'col',
  UZB:'uzb',
  JAM:'jam',

  ENG:'eng',
  CRO:'cro',
  GHA:'gha',
  PAN:'pan'
};

function codeToId(code, queryOne) {
  if (!code) return null;
  const direct = FIFA_CODE_TO_ID[code.toUpperCase()];
  if (direct) return direct;
  // Try DB by confederation code / name
  const row = queryOne('SELECT id FROM teams WHERE upper(id)=upper(?)', [code]);
  return row?.id || null;
}

function cleanWikiLinks(raw) {
  if (!raw) return null;
  return raw.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2')
            .replace(/\{\{[^}]+\}\}/g, '')
            .replace(/<[^>]+>/g, '')
            .trim() || null;
}

// ─── Recalculate group standings from finished matches ─────────────────────────
function recalcGroupStandings(db, queryAll) {
  // Reset
  db.run('UPDATE group_standings SET played=0,won=0,drawn=0,lost=0,gf=0,ga=0,pts=0');

  const matches = queryAll(`
    SELECT home_team_id, away_team_id, home_score, away_score
    FROM matches WHERE stage LIKE 'Group %' AND status='finished'
    AND home_score IS NOT NULL AND away_score IS NOT NULL
  `);

  for (const m of matches) {
    if (!m.home_team_id || !m.away_team_id) continue;
    const hs = m.home_score, as_ = m.away_score;
    const [hp, ap, hw, hd, hl, aw, ad, al] =
      hs > as_  ? [3,0,1,0,0,0,0,1] :
      hs < as_  ? [0,3,0,0,1,1,0,0] :
                  [1,1,0,1,0,0,1,0];

    for (const [tid, pts, w, d, l, gf, ga] of [
      [m.home_team_id, hp, hw, hd, hl, hs, as_],
      [m.away_team_id, ap, aw, ad, al, as_, hs],
    ]) {
      db.run('INSERT OR IGNORE INTO group_standings (team_id) VALUES (?)', [tid]);
      db.run(`UPDATE group_standings SET
        played=played+1, won=won+?, drawn=drawn+?, lost=lost+?, gf=gf+?, ga=ga+?, pts=pts+?
      WHERE team_id=?`, [w,d,l,gf,ga,pts,tid]);
    }
  }
}

// ─── Recalculate pool points ───────────────────────────────────────────────────
function recalcPoolPoints(db, queryAll) {
  const STAGE_PTS = { R32: 2, R16: 4, QF: 7, SF: 11 };
  const stageOrder = { R32:1, R16:2, QF:3, SF:4, '3rd':5, Final:6 };

  const koMatches = queryAll(`
    SELECT stage, home_team_id, away_team_id, home_score, away_score, home_penalties, away_penalties
    FROM matches WHERE stage NOT LIKE 'Group %' AND status='finished'
    AND home_score IS NOT NULL AND away_score IS NOT NULL
  `);

  const teamStage = {};
  for (const m of koMatches) {
    const hs  = (m.home_score||0)+(m.home_penalties||0);
    const as_ = (m.away_score||0)+(m.away_penalties||0);
    if (!m.home_team_id || !m.away_team_id) continue;
    const winner = hs >= as_ ? m.home_team_id : m.away_team_id;
    const loser  = hs >= as_ ? m.away_team_id : m.home_team_id;
    const rank = stageOrder[m.stage]||0;
    if (!teamStage[winner] || (stageOrder[teamStage[winner]]||0) < rank) teamStage[winner] = m.stage;
    if (!teamStage[loser]) teamStage[loser] = m.stage;
  }

  const finalM = koMatches.find(m => m.stage==='Final');
  let champion=null, runnerUp=null;
  if (finalM) {
    const hs=(finalM.home_score||0)+(finalM.home_penalties||0);
    const as_=(finalM.away_score||0)+(finalM.away_penalties||0);
    champion=hs>=as_?finalM.home_team_id:finalM.away_team_id;
    runnerUp=hs>=as_?finalM.away_team_id:finalM.home_team_id;
  }
  const thirdM = koMatches.find(m=>m.stage==='3rd');
  let thirdPlace=null;
  if (thirdM) {
    const hs=(thirdM.home_score||0)+(thirdM.home_penalties||0);
    const as_=(thirdM.away_score||0)+(thirdM.away_penalties||0);
    thirdPlace=hs>=as_?thirdM.home_team_id:thirdM.away_team_id;
  }

  const allTeams = queryAll('SELECT id FROM teams');
  for (const team of allTeams) {
    let pts=0, stage='group';
    if (team.id===champion)    { pts=22; stage='Final'; }
    else if (team.id===runnerUp)   { pts=17; stage='Final'; }
    else if (team.id===thirdPlace) { pts=14; stage='3rd'; }
    else if (teamStage[team.id])   { stage=teamStage[team.id]; pts=STAGE_PTS[stage]||0; }
    db.run('UPDATE team_results SET points=?,tournament_stage=?,updated_at=? WHERE team_id=?',
      [pts,stage,new Date().toISOString(),team.id]);
  }
}

// ─── Upsert a match into DB ───────────────────────────────────────────────────
function upsertMatch(m, db, queryOne) {
  const homeId = codeToId(m.homeCode, queryOne);
  const awayId = codeToId(m.awayCode, queryOne);
  if (!homeId && !awayId) return false;

  const existing = queryOne(
    'SELECT id,status FROM matches WHERE home_team_id=? AND away_team_id=? AND stage=?',
    [homeId, awayId, m.stage]
  );

  if (existing) {
    // Only update score if match was played
    if (m.status === 'finished' || existing.status !== 'finished') {
      db.run(`UPDATE matches SET status=?,home_score=?,away_score=?,
              home_penalties=?,away_penalties=?,
              match_date=COALESCE(?,match_date),
              stadium=COALESCE(?,stadium), city=COALESCE(?,city)
              WHERE id=?`,
        [m.status, m.homeScore, m.awayScore, m.homePen, m.awayPen,
         m.matchDate, m.stadium, m.city, existing.id]);
    }
  } else {
    db.run(`INSERT INTO matches
      (id,match_date,stadium,city,stage,status,home_team_id,away_team_id,
       home_score,away_score,home_penalties,away_penalties)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [uuidv4(),m.matchDate,m.stadium,m.city,m.stage,m.status,
       homeId,awayId,m.homeScore,m.awayScore,m.homePen,m.awayPen]);
  }
  return true;
}

// ─── Main sync ────────────────────────────────────────────────────────────────
const GROUPS = ['A','B','C','D','E','F','G','H','I','J','K','L'];
const KO_STAGES = [
  { page: '2026_FIFA_World_Cup_knockout_stage', stage: null }, // has all rounds
];

async function syncWorldCupData() {
  if (syncState.syncing) { console.log('[Sync] Ya en curso, saltando.'); return; }
  syncState.syncing  = true;
  syncState.lastSync = new Date().toISOString();
  syncState.totalSyncs++;
  console.log(`\n[Sync] #${syncState.totalSyncs} — Iniciando sync Wikipedia...`);

  try {
    const { queryOne, queryAll, db } = getDb();
    let total = 0;

    // ── 1. Group pages ─────────────────────────────────────────────────────
    for (const g of GROUPS) {
      const page = `2026_FIFA_World_Cup_Group_${g}`;
      try {
        console.log(`[Sync] Grupo ${g}...`);
        const wt = await wikiGetWikitext(page);
        const matches = parseFootballBoxes(wt, `Group ${g}`);
        for (const m of matches) {
          if (upsertMatch(m, db, queryOne)) total++;
        }
        console.log(`[Sync]   ${matches.length} partidos (${matches.filter(m=>m.status==='finished').length} jugados)`);
        await sleep(500);
      } catch(e) {
        console.warn(`[Sync] Grupo ${g} error: ${e.message}`);
      }
    }

    // ── 2. Recalculate group standings from match results ──────────────────
    recalcGroupStandings(db, queryAll);
    console.log('[Sync] Clasificaciones de grupo recalculadas.');

    // ── 3. Knockout page ───────────────────────────────────────────────────
    try {
      console.log('[Sync] Eliminatorias...');
      const koWt = await wikiGetWikitext('2026_FIFA_World_Cup_knockout_stage');

      // Parse each knockout stage by splitting on section headers
      const koStageMap = [
        { key: 'Round of 32',    stage: 'R32' },
        { key: 'Round of 16',    stage: 'R16' },
        { key: 'Quarterfinals',  stage: 'QF' },
        { key: 'Semifinals',     stage: 'SF' },
        { key: 'Third-place',    stage: '3rd' },
        { key: 'Final',          stage: 'Final' },
      ];

      for (const { key, stage } of koStageMap) {
        const startIdx = koWt.search(new RegExp(`=+\\s*${key}\\s*=+`, 'i'));
        if (startIdx === -1) continue;
        const endIdx = koWt.search(new RegExp(`=+\\s*(${koStageMap.map(s=>s.key).join('|')})\\s*=+`, 'i'));
        const block  = koWt.slice(startIdx, endIdx > startIdx ? endIdx : startIdx + 5000);
        const ms = parseFootballBoxes(block, stage);
        for (const m of ms) { if (upsertMatch(m, db, queryOne)) total++; }
        if (ms.length) console.log(`[Sync]   ${stage}: ${ms.length} partidos`);
      }
    } catch(e) {
      console.warn(`[Sync] Eliminatorias error: ${e.message}`);
    }

    // ── 4. Recalculate pool points ──────────────────────────────────────────
    recalcPoolPoints(db, queryAll);

    getDb().persist();
    syncState.lastSuccess    = new Date().toISOString();
    syncState.matchesUpdated += total;
    console.log(`[Sync] ✓ Completado. ${total} partidos procesados/actualizados.\n`);

  } catch(err) {
    syncState.lastError = err.message;
    console.error(`[Sync] ✗ Error fatal: ${err.message}`);
  } finally {
    syncState.syncing  = false;
    syncState.nextSync = new Date(Date.now() + ONE_DAY_MS).toISOString();
    console.log(`[Sync] Próximo sync: ${syncState.nextSync}`);
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Scheduler ────────────────────────────────────────────────────────────────
let syncTimer = null;

function startScheduler() {
  console.log('[Sync] Auto-sync Wikipedia activado (1 vez/día, gratis, sin key).');
  console.log('[Sync] Primera sync en 5 segundos...');
  setTimeout(() => {
    syncWorldCupData();
    syncTimer = setInterval(syncWorldCupData, ONE_DAY_MS);
  }, 5000);
}

function stopScheduler() {
  if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
}

async function triggerSync() {
  await syncWorldCupData();
  return getSyncState();
}

module.exports = { startScheduler, stopScheduler, triggerSync, getSyncState };
