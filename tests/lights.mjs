// 0.9.3: vehicles' lights (src/engine/shaders.js CAR_FS flags, src/world/carlights.js glows, main.js HL / lightsStep / cycleLights).
// In his car on a straight street: the modes (auto, dipped, high beam, off) and the tell-tale, braking, reversing, his LED tail
// lights and their trails at speed, the beam on the road, the traffic's brake lights; by night and by day. Pictures of each.
//   SDK=/path/to/mypc-sdk.js node tests/lights.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(28) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
async function open(tod) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=${tod}&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
    await page.evaluate(() => { const K = window.SK; K.drv(-541, 656, 0.5, null); });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return page;
}
const st = (page) => page.evaluate(() => { const K = window.SK, f = K.myLights(); return { mode: K.HL.mode, f, on: f & 1, brk: (f & 16) > 0, rev: (f & 32) > 0, hi: (f & 64) > 0, me: (f & 128) > 0, glows: K.CARL.n,
    hl: (document.querySelector('#hud .speed .hl') || {}).className || '', kmh: Math.round(Math.hypot(K.drive.veh.vx, K.drive.veh.vz) * 3.6),
    tb: K.world.cars.moving.filter(c => c.x < 1e8 && c.bk > 0).length, tm: K.world.cars.moving.filter(c => c.x < 1e8).length }; });
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

// ---- by night
{
    const page = await open(2);
    let s = await st(page);
    check('night: auto = dipped on', s.mode === 0 && s.on && s.me && /m2/.test(s.hl), JSON.stringify(s));
    await shot(page, 'night-rear');
    await page.evaluate(() => window.SK.cycleLights(1)); s = await st(page);
    check('dipped', s.mode === 1 && s.on && !s.hi && /m2/.test(s.hl), JSON.stringify(s));
    await page.evaluate(() => window.SK.cycleLights(1)); await page.waitForTimeout(800); s = await st(page);
    check('high beam', s.mode === 2 && s.on && s.hi && /m3/.test(s.hl), JSON.stringify(s));
    await shot(page, 'night-highbeam');
    await page.evaluate(() => window.SK.cycleLights(1)); await page.waitForTimeout(800); s = await st(page);
    check('off', s.mode === 3 && !s.on && !/m[123]/.test(s.hl), JSON.stringify(s));
    await shot(page, 'night-off');
    await page.evaluate(() => window.SK.cycleLights(1)); s = await st(page);
    check('back to auto', s.mode === 0 && s.on, JSON.stringify(s));
    // at speed: the trails; then braking hard (the driver's foot: slowing over 3.5 m/s²)
    await page.evaluate(() => window.SK.cruise(16));
    await page.waitForTimeout(3500); s = await st(page); await shot(page, 'night-trails'); const gmax = s.glows;
    check('at speed: no brake lights', !s.brk && s.kmh > 40, JSON.stringify(s));
    let br = false;
    for (let k = 0; k < 30 && !br; k++) {
        await page.evaluate((k) => window.SK.cruise(Math.max(0, 16 - (k + 1) * 1.2)), k);
        await page.waitForTimeout(90); s = await st(page); if (s.brk) { br = true; await shot(page, 'night-braking'); }
    }
    check('braking: brake lights', br, JSON.stringify(s));
    await page.evaluate(() => window.SK.cruise(-3)); await page.waitForTimeout(1500); s = await st(page); await shot(page, 'night-reversing');
    check('reversing: reversing lights', s.rev && !s.brk, JSON.stringify(s));
    await page.evaluate(() => window.SK.cruise(0)); await page.waitForTimeout(1200); await page.evaluate(() => window.SK.cruise(null)); await page.waitForTimeout(600); s = await st(page);
    check('stopped: no reversing light', !s.rev, JSON.stringify(s));
    check('glows drawn', gmax > 8, gmax + ' glows at most (halos, beams, trails) in one draw');
    // the traffic: some brake lights (slowing, held in the queue / at the lights) over half a minute
    let tb = 0; for (let k = 0; k < 20; k++) { const q = await st(page); tb = Math.max(tb, q.tb); await page.waitForTimeout(300); }
    check('traffic brake lights', tb > 0, tb + ' cars braking at once (of ' + s.tm + ')');
    await shot(page, 'night-traffic');
    await page.close();
}
// ---- by day: lights off in auto, brake and reversing lights still
{
    const page = await open(0);
    let s = await st(page);
    check('day: auto = off', s.mode === 0 && !s.on && /m1/.test(s.hl), JSON.stringify(s));
    await page.evaluate(() => window.SK.cruise(12)); await page.waitForTimeout(2500);
    let br = false;
    for (let k = 0; k < 30 && !br; k++) { await page.evaluate((k) => window.SK.cruise(Math.max(0, 12 - (k + 1) * 1.2)), k); await page.waitForTimeout(90); s = await st(page); if (s.brk) { br = true; await shot(page, 'day-braking'); } }
    check('day: brake lights', br, JSON.stringify(s));
    await page.evaluate(() => window.SK.cruise(0)); await page.waitForTimeout(800); await page.evaluate(() => { window.SK.HL.bT = 30; }); await page.waitForTimeout(700); await shot(page, 'day-braking-held');   // (the pedal held: the lamps lit by day)
    await page.evaluate(() => { window.SK.HL.bT = 0; });
    await page.evaluate(() => window.SK.cruise(-3)); await page.waitForTimeout(1500); s = await st(page); await shot(page, 'day-reversing');
    check('day: reversing lights', s.rev, JSON.stringify(s));
    await page.evaluate(() => window.SK.cruise(null));
    await page.close();
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
