// 0.25.0 (owner 2026-12-07: "in the boat I could not get out; add swimming"): with a controller, take a boat out, get off at sea
// (into the water), swim, climb back aboard, get off at a quay, walk off the edge, swim to the beach and walk out.
//   SDK=/path/to/mypc-sdk.js node tests/swim.mjs <out folder>      Must print "all passed".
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
// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;

const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// held at least ms and 3 frames (frames are slow here: a short press can fall between two polls of the pad)
const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(ms || 150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 3); await page.waitForTimeout(200); };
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
const errors = [];
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const until = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 60000 }).then(() => true).catch(() => false);
const last = (page) => page.evaluate(() => (window.SK.wu.th.salma || []).slice(-1).map(m => m.k)[0] || '');
const PT = (page) => page.evaluate(() => { const K = window.SK, P = K.rel.pt, A = P && P.A; return { st: P ? P.st : '', A: !!(A && A.on), d: A && A.on ? Math.round(Math.hypot(A.x - K.player.x, A.z - K.player.z) * 10) / 10 : -1, ally: K.agents.ally === A && !!A, tgt: !!(A && A.tgt), pax: !!(K.gig.pax && K.gig.pax.pt) }; });
const ask = async (page, set) => { await page.evaluate((set) => { const K = window.SK, r = K.rel; Object.assign(r, set); r.pt = null; K.askPartner(); }, set); await until(page, () => !window.SK.rel.pt || window.SK.rel.pt.st !== 'ask', 30000); return last(page); };
const { page, ctx } = await open('en-US');
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; K.setClock(12 * 60); });
const S = () => page.evaluate(() => { const K = window.SK, p = K.player, b = K.boats.drive; return { mode: K.cam(), swim: p.swim, air: p.air, x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, y: Math.round((p.y - K.world.I.seaY) * 100) / 100, v: b ? Math.round(b.v * 10) / 10 : null, sea: K.openSea(p.x, p.z), prompt: (document.querySelector('#hud .prompt') || {}).textContent || '' }; });
const settle = async () => { await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {}); await page.waitForTimeout(1500); };
const stickTo = (x, z) => page.evaluate(([x, z]) => { const K = window.SK, p = K.player; p.camYaw = Math.atan2(x - p.x, z - p.z); p.lookT = 0; window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; }, [x, z]);
const stickOff = () => page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
// the port's mooring
const m = await page.evaluate(() => { const K = window.SK, q = K.moor(469.8, -596); return [q[3], q[4]]; });
await page.evaluate((m) => window.SK.walkTo(m[0], m[1], 0), m); await settle();
await press(page, 0, 200); await page.waitForTimeout(800);
let s = await S(); check('A at the quay: aboard', s.mode === 6, JSON.stringify(s));
await press(page, 0, 200); await page.waitForTimeout(800);
s = await S(); check('A again at the quay: off, dry', s.mode === 5 && !s.swim && !s.sea, JSON.stringify(s));
await press(page, 0, 200); await page.waitForTimeout(800);
// out to sea
await page.evaluate(() => { const K = window.SK, b = K.boats.drive, M = K.MOORS[0]; b.x += M[2] * 45; b.z += M[3] * 45; b.v = 0; });
await settle();
await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(2500);
s = await S(); await press(page, 0, 150); const s2 = await S();
check('moving fast: A says slow down', s.v > 4 && s2.mode === 6, s.v + ' m/s, mode ' + s2.mode);
await page.evaluate(() => window.__press(7, false));
await page.evaluate(() => window.__press(6, true)); await page.waitForFunction(() => Math.abs(window.SK.boats.drive.v) < 1.5, null, { polling: 100, timeout: 20000 }).catch(() => {}); await page.evaluate(() => window.__press(6, false));
await page.waitForTimeout(600); s = await S(); await shot(page, '01-at-sea-in-boat');
check('at sea: the prompt offers to get off', /^A/.test(s.prompt), s.prompt);
await press(page, 0, 200); await page.waitForTimeout(2000);
s = await S(); await shot(page, '02-treading');
check('A at sea: into the water', s.mode === 5 && s.swim && s.y < -0.9 && s.y > -1.6, JSON.stringify(s));
const p0 = s;
const b0 = await page.evaluate(() => { const K = window.SK, p = K.player; let B = null, bd = 1e9; for (const b of K.boats.list) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; B = b; } } return [B.x, B.z]; });
await stickTo(p0.x * 2 - b0[0] * 1 + (p0.x - b0[0]) * 80, p0.z + (p0.z - b0[1]) * 80); await page.waitForTimeout(3500); await shot(page, '03-swimming'); s = await S(); await stickOff();
check('he swims', s.swim && Math.hypot(s.x - p0.x, s.z - p0.z) > 3.5, JSON.stringify(s));
await press(page, 2, 200); await press(page, 3, 200); s = await S();
check('no jump, still swimming', s.swim && !s.air, JSON.stringify(s));
// back to the boat and aboard
const bt = () => page.evaluate(() => { const K = window.SK, p = K.player; let B = null, bd = 1e9; for (const b of K.boats.list) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; B = b; } } return [B.x, B.z, bd]; });
for (let i = 0; i < 20; i++) { const b = await bt(); if (b[2] < 6) break; await stickTo(b[0], b[1]); await page.waitForTimeout(700); }
await stickOff(); await page.waitForTimeout(500); s = await S(); await shot(page, '04-by-the-boat');
await press(page, 0, 200); await page.waitForTimeout(800); s = await S();
check('A by the boat: aboard again', s.mode === 6, JSON.stringify(s));
// off the quay's edge into the water
await page.evaluate(() => { const K = window.SK; K.boats.drive.v = 0; });
await press(page, 0, 200); await page.waitForTimeout(800);
await page.evaluate((m) => window.SK.walkTo(m[0], m[1], 0), m); await settle();
const M0 = await page.evaluate(() => window.SK.MOORS[0]);
for (let i = 0; i < 14; i++) { await stickTo(m[0] + M0[2] * 40, m[1] + M0[3] * 40 + 14); await page.waitForTimeout(500); if ((await S()).swim) break; }
await stickOff(); await page.waitForTimeout(1500); s = await S(); await shot(page, '05-off-the-quay');
check('off the edge: he drops in and swims', s.swim, JSON.stringify(s));
// the beach: swim in and walk out
const beach = await page.evaluate(() => { const K = window.SK, M = K.MOORS[2]; return M; });
await page.evaluate((M) => window.SK.walkTo(M[0] + M[2] * 18 - M[3] * 11, M[1] + M[3] * 18 + M[2] * 11, 0), beach); await settle();
s = await S(); check('placed off the beach: swimming', s.swim, JSON.stringify(s));
for (let i = 0; i < 30; i++) { await stickTo(beach[0] - beach[2] * 15 - beach[3] * 11, beach[1] - beach[3] * 15 + beach[2] * 11); await page.waitForTimeout(600); s = await S(); if (!s.swim) break; }
await page.waitForTimeout(900); await stickOff(); await page.waitForTimeout(900); s = await S(); await shot(page, '06-out-on-the-beach');
check('out of the water, walking', !s.swim && !s.air && s.y > -0.4 && s.mode === 5, JSON.stringify(s));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
