// 0.12.0 (owner: "a loading screen on every spawning action"): the loading screen at the start, on a far teleport, at a place's
// door (in and out) and on a respawn after a death: shown at once, the world held behind it, lifted only when the tiles and the
// detailed buildings round the camera are built.
//   SDK=/path/to/mypc-sdk.js node tests/loading.mjs <out folder>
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



const L = (page) => page.evaluate(() => { const K = window.SK, e = document.getElementById('ldc'); return { on: K.LOAD.on, vis: !!e && e.classList.contains('on'), busy: K.streamingBusy(), tip: e ? e.textContent : '', t: K.world.time }; });
async function lifted(page, sec) { for (let i = 0; i < sec * 5; i++) { const s = await L(page); if (!s.on) return s; await page.waitForTimeout(200); } return null; }
{
    const { page, ctx } = await open('en-US', '', false);
    let s = await L(page);
    check('start: covered', s.on && s.vis, s.tip.slice(0, 60));
    await shot(page, '01-start');
    s = await lifted(page, 60);
    check('start: lifted once built', !!s && !s.busy);
    await page.waitForTimeout(600); await shot(page, '02-start-ready');
    // a far teleport: covered at once, the world held, lifted when built
    await page.evaluate(() => window.SK.walkTo(-900, 1100, 0)); await frames(page, 2);
    s = await L(page);
    const t0 = s.t; await page.waitForTimeout(300); const s2 = await L(page);
    check('teleport: covered, world held', s.on && s.vis && s2.t === t0, 'world ' + (s2.t - t0).toFixed(2) + ' s');
    await shot(page, '03-teleport-cover');
    s = await lifted(page, 60);
    check('teleport: lifted when what is close is built', !!s && await page.evaluate(() => { const K = window.SK; return K.nearReady(K.eye[0], K.eye[2], 100); }));   // (0.23.0: the far tiles come while he plays)
    await page.waitForTimeout(500); await shot(page, '04-teleport-ready');
    // a place's door: in and out
    await page.evaluate(() => { const K = window.SK; K.setClock && K.setClock(22 * 60); K.enterPlace('club2'); });
    let seen = false; for (let i = 0; i < 40 && !seen; i++) { await page.waitForTimeout(100); seen = (await L(page)).on; }
    check('a place: covered going in', seen);
    s = await lifted(page, 30); check('a place: inside, lifted', !!s && await page.evaluate(() => window.SK.room.on));
    await page.waitForTimeout(900);
    await page.evaluate(() => window.SK.leaveClub()); seen = false;
    for (let i = 0; i < 40 && !seen; i++) { await page.waitForTimeout(100); seen = (await L(page)).on; }
    check('a place: covered going out', seen);
    s = await lifted(page, 30); check('a place: out, lifted', !!s && await page.evaluate(() => !window.SK.room.on));
    // a death: the hospital behind the loading screen
    await page.evaluate(() => window.SK.respawnNow()); await frames(page, 1);
    s = await L(page); check('respawn: covered', s.on);
    s = await lifted(page, 60); check('respawn: lifted', !!s && !s.busy);
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '', false);
    const s = await L(page);
    check('arabic: a tip', /[؀-ۿ]/.test(s.tip), s.tip.slice(0, 50));
    await shot(page, '05-ar');
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
