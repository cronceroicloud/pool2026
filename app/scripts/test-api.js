/**
 * Test Wikipedia wikitext para parsear resultados del Mundial 2026
 * node scripts/test-api.js
 */
const https = require('https');

const HEADERS = {
  'User-Agent': 'WorldCupPool2026/1.0 (https://pool2026; carlosronce@gmail.com) Node.js',
  'Accept': 'application/json',
};

function httpGet(hostname, path) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path, headers: HEADERS }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch(e) { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => { req.destroy(); reject(new Error('Timeout')); });
    req.end();
  });
}

async function main() {
  // ── Get wikitext of section 23 (Group A) from main WC2026 page ───────────
  console.log('\n[1] Wikitext of Group A section (section=23)...');
  const r1 = await httpGet('en.wikipedia.org',
    '/w/api.php?action=parse&page=2026_FIFA_World_Cup&prop=wikitext&section=23&format=json'
  );
  console.log('Status:', r1.status);
  if (r1.body?.parse?.wikitext) {
    const wt = r1.body.parse.wikitext['*'];
    console.log('=== Group A wikitext (first 1500 chars) ===');
    console.log(wt.slice(0, 1500));
  } else {
    console.log('Error:', JSON.stringify(r1.body).slice(0, 300));
  }

  // ── Get wikitext of section 22 (Group stage) ─────────────────────────────
  console.log('\n[2] Wikitext of Group Stage section (section=22)...');
  const r2 = await httpGet('en.wikipedia.org',
    '/w/api.php?action=parse&page=2026_FIFA_World_Cup&prop=wikitext&section=22&format=json'
  );
  if (r2.body?.parse?.wikitext) {
    const wt = r2.body.parse.wikitext['*'];
    console.log('=== Group Stage wikitext (first 800 chars) ===');
    console.log(wt.slice(0, 800));
  }

  // ── Get HTML render of section 23 ────────────────────────────────────────
  console.log('\n[3] HTML of Group A section (section=23)...');
  const r3 = await httpGet('en.wikipedia.org',
    '/w/api.php?action=parse&page=2026_FIFA_World_Cup&prop=text&section=23&format=json'
  );
  if (r3.body?.parse?.text) {
    const html = r3.body.parse.text['*'];
    console.log('=== HTML (first 2000 chars) ===');
    console.log(html.slice(0, 2000));
  }

  console.log('\n[4] Round of 32 wikitext (section=38)...');
  const r4 = await httpGet('en.wikipedia.org',
    '/w/api.php?action=parse&page=2026_FIFA_World_Cup&prop=wikitext&section=38&format=json'
  );
  if (r4.body?.parse?.wikitext) {
    console.log(r4.body.parse.wikitext['*'].slice(0, 1000));
  }

  console.log('\n✅ Tests completados.');
}
main().catch(console.error);
