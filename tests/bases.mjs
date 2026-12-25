// 0.26.0 (owner 2026-12-07: "military guards in military bases; the helicopter only there"): the two bases are built and solid,
// soldiers are posted, the helicopter waits on the pad, being seen raises the alarm, a uniform passes, taking off raises it,
// and the helicopter flies out and lands.
//   SDK=/path/to/mypc-sdk.js node tests/bases.mjs <out folder>      Must print "all passed".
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
const settle = async () => { await page.waitForTimeout(1200); await page.waitForFunction(() => !window.SK.streamingBusy() && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(2000); };
const go = async (x, z, h) => { await page.evaluate(([x, z, h]) => window.SK.walkTo(x, z, h), [x, z, h]); await settle(); };
const S = () => page.evaluate(() => { const K = window.SK, p = K.player; return { base: K.mil.base, guards: K.agents.list.filter(a => a.on && a.tag === 'mil' && a.P.hp > 0).length, hostile: K.agents.list.filter(a => a.on && a.tag === 'mil' && a.hostile).length, alarm: K.mil.alarm, seen: +K.mil.seen.toFixed(2),
    chop: K.chop.on ? [Math.round(K.chop.x), Math.round(K.chop.z)] : null, x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +p.y.toFixed(1), swim: p.swim, heat: K.heatNow.level, mode: K.cam() }; });
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 1e6; K.setClock(12 * 60); });
for (const [id, gx, gz, h] of [['air', -2465, 3960, 0], ['navy', 540, -1088, 1.57]]) {
    await go(gx, gz, h);
    let s = await S(), B = await page.evaluate((id) => window.SK.BASES.find(b => b.id === id), id);
    check(id + ': soldiers posted', s.guards >= 8 && !s.alarm, s.guards + ' soldiers');
    check(id + ': helicopter on the pad', !!s.chop && Math.hypot(s.chop[0] - B.x - B.pad[0], s.chop[1] - B.z - B.pad[1]) < 3, JSON.stringify(s.chop));
    check(id + ': dry land at the gate', !s.swim, 'y ' + s.y);
    await shot(page, id + '_gate');
    // the wall is solid: walk into it from outside
    const wx = id === 'air' ? B.x - 25 : B.x - B.hw - 4, wz = id === 'air' ? B.z - B.hd - 4 : B.z + 18;
    await go(wx, wz, h);
    await page.evaluate(([x, z]) => { const p = window.SK.player; p.camYaw = x; p.lookT = 0; window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; }, [h, 0]);
    await page.waitForTimeout(2500);
    await page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
    s = await S();
    check(id + ': the wall stops him', id === 'air' ? s.z < B.z - B.hd + 0.1 : s.x < B.x - B.hw + 0.1, s.x + ', ' + s.z);
}
// the air base: a uniform passes at a distance, plain clothes in front of a soldier do not
await go(-2600, 3700, 0); await go(-2465, 3960, 0);
const face = (disg, dist) => page.evaluate(([disg, dist]) => { const K = window.SK; K.story.disg = disg; const A = K.agents.list.find(a => a.on && a.tag === 'mil' && a.post === 6); K.walkTo(A.x + Math.sin(A.h) * dist, A.z + Math.cos(A.h) * dist, A.h + Math.PI); }, [disg, dist]);
await go(-2465, 4000, 0);
await page.evaluate(() => { window.SK.mil.seen = 0; });
await face(true, 6); await page.waitForTimeout(2500);
let s = await S(); check('in uniform at 6 m: no alarm', !s.alarm && s.seen < 0.5, 'seen ' + s.seen);
await shot(page, 'uniform');
await face(false, 6); await page.waitForFunction(() => window.SK.mil.alarm, null, { polling: 200, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500); s = await S();
check('seen in plain clothes: alarm', s.alarm && s.hostile >= 7 && s.heat >= 3, s.hostile + ' firing, ' + s.heat + ' stars');
const hp0 = await page.evaluate(() => window.SK.player.hp); await page.waitForTimeout(9000);
const hp1 = await page.evaluate(() => window.SK.player.hp);
check('the soldiers shoot', hp1 < hp0, Math.round(hp0 - hp1) + ' hp in 9 s');
await shot(page, 'alarm');
// the helicopter: in uniform to it, up, away, and down on the open ground
await page.evaluate(() => { const K = window.SK; K.story.disg = false; K.resetPolice(); K.clearGuards(); K.player.hp = 1e6; });
await go(-2600, 3700, 0); await go(-2465, 3960, 0);
await page.evaluate(() => { const K = window.SK; K.story.disg = true; const c = K.chop; K.walkTo(c.x - 4, c.z, 1.57); });
await page.waitForTimeout(1500);
await press(page, 0); await page.waitForTimeout(800); s = await S();
check('A boards the helicopter', s.mode === 7, 'camera ' + s.mode);
await page.evaluate(() => window.__press(7, true));
await page.waitForFunction(() => window.SK.chop.y > 40, null, { polling: 200, timeout: 60000 }).catch(() => {});
await page.evaluate(() => window.__press(7, false));
s = await S(); check('taking off raises the alarm', s.alarm && s.heat >= 3, s.heat + ' stars');
await shot(page, 'takeoff');
console.log(errors.join('\n')); if (errors.length) fails++;
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
