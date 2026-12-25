// 0.14.0 (Step 3: RydeMe, in the inDrive app): a GPS destination; inDrive > Order a petit taxi (the fare shown); it drives to
// him and waits; OK at its door: in; the ride (the camera behind the taxi); OK skips it (the loading screen, the clock moved
// on); there: paid, out on the pavement near the destination, the taxi gone; refused while the police are after him; Arabic.
//   SDK=/path/to/mypc-sdk.js node tests/ryde.mjs <out folder>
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



const R = (page) => page.evaluate(() => { const K = window.SK, r = K.ryde, c = r.N && r.N.c, p = K.player; return { st: r.st, fare: r.fare, money: K.game.money, d: c ? Math.round(Math.hypot(c.x - p.x, c.z - p.z)) : -1, on: p.on, clock: Math.round(K.clock.min), obj: K.mission.obj, load: K.LOAD.on }; });
{
    const { page, ctx } = await open('en-US', '', true);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    // a destination 1.5 km away (a place of the city)
    const D = await page.evaluate(() => { const K = window.SK, p = K.player, L = K.world.I.places; let b = null; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][2] - p.x, L[i][3] - p.z); if (d > 1200 && d < 2200) { b = L[i]; break; } } K.navSet('pin', 'dest', b[0], b[2], b[3]); return { n: b[0], x: b[2], z: b[3] }; });
    await page.evaluate(() => window.SK.openAppId('yalla')); await page.waitForTimeout(700);
    const rows = await ph(page);
    check('inDrive: order a taxi', rows.rows[0] === 'Go somewhere' && rows.rows[1] === 'Order a petit taxi', rows.rows.slice(0, 3).join(' | '));
    await shot(page, '01-order');
    await pickRow(page, /Order a petit taxi/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(800);
    let r = await R(page);
    check('ordered: on its way', r.st === 1 && !(await page.evaluate(() => window.SK.phone.open)) && r.fare > 30, JSON.stringify(r));
    const came = await page.waitForFunction(() => window.SK.ryde.st === 2, null, { polling: 500, timeout: 150000 }).then(() => true).catch(() => false);
    r = await R(page);
    await page.evaluate(() => { const K = window.SK, c = K.ryde.N.c, h = c.h; K.walkTo(c.x - Math.cos(h) * 2.4, c.z + Math.sin(h) * 2.4, h); });   // (to its passenger side)
    await page.waitForTimeout(1200); await shot(page, '02-taxi-here');
    check('the taxi came and waits', came && r.d < 15, 'came to ' + r.d + ' m · ' + r.obj);
    // OK at its door: in
    await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    r = await R(page);
    check('in: riding', r.st === 3 && !r.on, JSON.stringify(r));
    await page.waitForTimeout(5000); await shot(page, '03-riding');
    const moved = await page.evaluate(() => window.SK.ryde.N.v);
    check('it drives him', moved > 1, 'speed ' + moved.toFixed(1) + ' m/s');
    // OK: skip the ride
    const m0 = r.money, c0 = r.clock;
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.SK.ryde.st === 4 || window.SK.ryde.st === 0, null, { polling: 500, timeout: 120000 }).catch(() => {});
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1500);
    r = await R(page);
    const dd = await page.evaluate((D) => { const p = window.SK.player; return Math.round(Math.hypot(p.x - D.x, p.z - D.z)); }, D);
    await shot(page, '04-arrived');
    check('skipped: there, paid, time passed', r.on && dd < 60 && r.money === m0 - r.fare && r.clock > c0 + 1, dd + ' m from ' + D.n + ', paid ' + (m0 - r.money) + ' DH, clock +' + (r.clock - c0) + ' min');
    // wanted: no driver comes
    await page.evaluate(() => window.SK.setWanted(1)); await page.waitForTimeout(300);
    const w = await page.evaluate(() => window.SK.rydeOrder(0, 0, 'x', false));
    check('wanted: refused', w === 'police', w);
    await page.evaluate(() => window.SK.setWanted(0));
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '', true);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.openAppId('yalla')); await page.waitForTimeout(600);
    const s = await ph(page);
    check('arabic', /اذهب/.test(s.rows[0] || ''), s.rows.slice(0, 2).join(' | '));
    await shot(page, '05-ar');
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
