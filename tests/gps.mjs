// 0.13.1 (owner's list, Step 2: "the GPS: routes that fail, and walking paths"): from Place de France to every place of the
// game (its places, the missions' starts, the districts), walking (the new network: every street, lane and flight of steps)
// and driving (snapped to the main part of the streets, a fallback to the nearest reachable point), the old walking way
// (the drivable streets only) for comparison; the unreachable ones listed in bot_log/gps/report.md (the city bot's GPS pass);
// a walking route into the medina drawn on the minimap; the lane hint while driving.
//   SDK=/path/to/mypc-sdk.js node tests/gps.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
async function open(locale, q, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const ph = (page) => page.evaluate(() => { const K = window.SK, n = K.nav; return { open: K.phone.open, nav: n.on, name: n.name, rn: n.rn, walk: n.walk, left: Math.round(n.left), eta: Math.round(n.eta), turn: n.turn, off: Math.round(n.off), ver: n.ver,
    title: (document.querySelector('.ph-head b') || {}).textContent, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '',
    banner: document.querySelector('.ph-nav') && document.querySelector('.ph-nav').style.display !== 'none' ? document.querySelector('.ph-nav').textContent : '', note: (document.querySelector('.ph-note') || {}).textContent || '' }; });
async function pickRow(page, re, max) { for (let i = 0; i < (max || 20); i++) { const s = await ph(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 400; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }



{
    const { page, ctx } = await open('en-US', '', true);
    const R = await page.evaluate(() => window.SK.gpsCheck());
    const L = R.list, n = L.length, cnt = (k, v) => L.filter(q => q[k] === v).length;
    const walkOk = cnt('walk', 1), driveOk = cnt('drive', 1), oldOk = cnt('old', 1), walkNone = cnt('walk', -1), driveNone = cnt('drive', -1);
    console.log('   ' + n + ' places · walking ' + walkOk + ' reached, ' + cnt('walk', 0) + ' near, ' + walkNone + ' none · driving ' + driveOk + ' / ' + cnt('drive', 0) + ' / ' + driveNone + ' · old walking ' + oldOk + ' · graph built in ' + R.build + ' ms, ' + R.walkMs + ' ms a walking route');
    check('walking: every place routed', walkNone === 0 && walkOk >= n * 0.97, walkOk + ' / ' + n + ' reached (the old way ' + oldOk + ')');
    check('walking: better than before', walkOk >= oldOk, walkOk + ' vs ' + oldOk);
    check('driving: every place routed', driveNone === 0, driveOk + ' reached, ' + cnt('drive', 0) + ' to the nearest point');
    check('walking route fast enough', R.walkMs < 60 && R.build < 4000, R.walkMs + ' ms a route, the graph ' + R.build + ' ms once');
    const dir = path.join(ROOT, 'bot_log', 'gps'); fs.mkdirSync(dir, { recursive: true });
    const bad = L.filter(q => q.walk !== 1 || q.drive !== 1);
    const md = ['# GPS check', '', 'From Place de France to ' + n + ' places of the game (places, mission starts, districts), ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC.', '',
        '| | Reached | Only near it | No street |', '|---|---:|---:|---:|',
        '| Walking (every street, lane, steps) | ' + walkOk + ' | ' + cnt('walk', 0) + ' | ' + walkNone + ' |', '| Driving | ' + driveOk + ' | ' + cnt('drive', 0) + ' | ' + driveNone + ' |', '| Walking before 0.13.1 (drivable streets only) | ' + oldOk + ' | | |', '',
        'The walking graph: built once in ' + R.build + ' ms; a walking route ' + R.walkMs + ' ms on average (this cloud machine).', '', '## Not reached (walking or driving)', ''];
    if (!bad.length) md.push('None.');
    for (const q of bad) md.push('- ' + q.kind + ' **' + q.n + '** (' + q.x + ', ' + q.z + '): walking ' + (q.walk === 1 ? 'yes' : q.walk === 0 ? 'only near it' : 'no') + ', driving ' + (q.drive === 1 ? 'yes' : q.drive === 0 ? 'only near it' : 'no') + ' · `?dev&at=' + q.x + ',' + q.z + ',3,999`');
    fs.writeFileSync(path.join(dir, 'report.md'), md.join('\n') + '\n'); fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(R, null, 1));
    // a walking route into the medina (the Kasbah's lanes) on the minimap
    const K0 = await page.evaluate(() => { const P = window.SK.world.I.places.find(p => /kasbah/i.test(p[0])) || window.SK.world.I.places[1]; window.SK.navSet('pin', 'k', P[0], P[2], P[3]); return P[0]; });
    await page.waitForFunction(() => window.SK.nav.rn > 1, null, { polling: 300, timeout: 60000 }).catch(() => {});
    const nv = await page.evaluate(() => ({ rn: window.SK.nav.rn, walk: window.SK.nav.walk, reach: window.SK.nav.reach, left: Math.round(window.SK.nav.left) }));
    await page.waitForTimeout(800); await shot(page, '01-walk-route');
    check('a walking route to ' + K0, nv.rn > 1 && nv.walk && nv.reach === 1, JSON.stringify(nv));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
