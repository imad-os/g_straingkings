// 0.18.0 the bus and the trucks: got into (from the far side too), driven, the driver's view, out at the door; parked in town and in the traffic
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;

const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms || 150); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(200); };
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
async function open(q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const T0 = Date.now();
const { page, ctx } = await open('dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound');
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
const wait = (ms) => page.waitForTimeout(ms);
const ST = ['bus', 'truck', 'tipper'];
for (let n = 0; n < 3; n++) {
    const st = ST[n];
    await page.evaluate((i) => { const K = window.SK; if (K.drive.on) throw new Error('still driving');
        for (const q of K.world.cars.parked) if (Math.hypot(q.x - K.player.x, q.z - K.player.z) < 25) q.x += 600;
        K.world.cars.left.length = 0; K.spawnVehicle(i); }, n + 1);
    await wait(2000); await shot(page, st + '-1-spawned.png');
    // he stands on the side away from its door: he must walk round its nose
    await page.evaluate(() => { const K = window.SK, c = K.world.cars.left[0], side = c.style === 'bus' ? 1 : -1, s = Math.sin(c.h), k = Math.cos(c.h); K.walkTo(c.x + k * side * 2.4, c.z - s * side * 2.4, c.h); });
    await wait(2500);
    const near = await page.evaluate(() => ({ p: document.querySelector('#hud .prompt') && document.querySelector('#hud .prompt').textContent }));
    await page.keyboard.press('Enter'); await wait(1500); await shot(page, st + '-2-walking.png');
    await page.waitForFunction(() => window.SK.drive.on && !window.SK.seq.on, null, { polling: 500, timeout: 40000 }).catch(() => {});
    const d = await page.evaluate(() => ({ on: window.SK.drive.on, st: window.SK.drive.style, w: window.SK.drive.dims.l }));
    check(st + ': in from the far side', d.on && d.st === st, JSON.stringify({ ...d, ...near }));
    if (!d.on) continue;
    await wait(1500); await shot(page, st + '-3-chase.png');
    // drive: on a long wide street (Boulevard / avenue), straight ahead on the gas
    await page.evaluate((st) => { const K = window.SK; K.world.noTraffic = true; for (const m of K.world.cars.moving) { m.far = true; m.x = 1e9; m.road = null; }
        K.world.cars.left.length = 0; for (const q of K.world.cars.parked) q.x += 900;
        // the longest straight stretch of a main street near him
        let best = null, bl = 0; const px = K.drive.veh.px, pz = K.drive.veh.pz;
        for (const r of K.world.cars.drive) { const p = r.p; for (let i = 3; i < p.length; i += 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); if (r.cls <= 3 && l > bl && Math.hypot(p[i] - px, p[i + 2] - pz) < 500) { bl = l; best = [p[i - 3], p[i - 1], Math.atan2(p[i] - p[i - 3], p[i + 2] - p[i - 1])]; } } }
        K.driveIn(best[0] + Math.sin(best[2]) * 6, best[1] + Math.cos(best[2]) * 6, best[2], st, K.drive.paint); K.drive.view = 0; }, st);
    await wait(1500);
    const a = await page.evaluate(() => [window.SK.drive.veh.px, window.SK.drive.veh.pz]);
    await page.evaluate(() => { window.__pad.buttons[7].pressed = true; window.__pad.buttons[7].value = 1; window.__pad.timestamp++; });
    let top = 0;
    for (let k = 0; k < 8; k++) { await wait(500); top = Math.max(top, await page.evaluate(() => window.SK.drive.kmh)); }
    await page.evaluate(() => window.__press(7, false));
    const b = await page.evaluate(() => { const v = window.SK.drive.veh; return [v.px, v.pz, v.R[4], v.py, v.wheels.filter(w => w.contact).length]; });
    check(st + ': drives, upright', Math.hypot(b[0] - a[0], b[1] - a[1]) > 8 && b[2] > 0.95 && b[4] >= 3, 'moved ' + Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1) + ' m, top ' + top.toFixed(0) + ' km/h, up ' + b[2].toFixed(3) + ', wheels ' + b[4]);
    await shot(page, st + '-4-driving.png');
    await page.evaluate(() => { window.SK.drive.view = 3; }); await wait(1500); await shot(page, st + '-5-seat.png');
    check(st + ': driver\'s view', await page.evaluate(() => window.SK.cockpitOn()), '');
    await page.evaluate(() => { window.SK.drive.view = 0; window.__press(6, true); }); await wait(2500); await page.evaluate(() => window.__press(6, false)); await wait(1500);
    // out again: A
    await page.keyboard.press('Enter'); await wait(900); await shot(page, st + '-6-door.png');
    await page.waitForFunction(() => !window.SK.drive.on && !window.SK.seq.on, null, { polling: 500, timeout: 40000 }).catch(() => {});
    const o = await page.evaluate(() => { const K = window.SK, c = K.world.cars.left[K.world.cars.left.length - 1]; if (!c) return null; const s = Math.sin(c.h), k = Math.cos(c.h); return { on: K.drive.on, st: c.style, lx: +((K.player.x - c.x) * k - (K.player.z - c.z) * s).toFixed(2), lz: +((K.player.x - c.x) * s + (K.player.z - c.z) * k).toFixed(2), hp: K.player.hp }; });
    check(st + ': out at its door', o && !o.on && o.st === st && (st === 'bus' ? o.lx < -1.2 : o.lx > 1.2), JSON.stringify(o));
    await wait(2000); await shot(page, st + '-7-out.png');
}
// the parked ones round the city
const dp = await page.evaluate(async () => {
    const K = window.SK, out = [];
    for (const i of [0, 1, 2]) {
        const D = K.depots[i]; K.walkTo(D.x + 30, D.z + 30, 0);
        for (let k = 0; k < 40 && !D.rec; k++) await new Promise(r => setTimeout(r, 1000));
        out.push(D.rec ? { st: D.rec.style, d: +Math.hypot(D.rec.x - D.x, D.rec.z - D.z).toFixed(0) } : { st: D.style, spot: D.spot });
    }
    return out;
});
check('buses and trucks parked in town', dp.every(d => d.d != null), JSON.stringify(dp));
await page.evaluate(() => { const K = window.SK, c = K.depots[2].rec; if (!c) return; const s = Math.sin(c.h), k = Math.cos(c.h); K.walkTo(c.x + k * 3.5 + s * 7, c.z - s * 3.5 + k * 7, Math.atan2(-k * 3.5 - s * 7, s * 3.5 - k * 7)); });
await wait(3000); await shot(page, 'depot.png');
await page.evaluate(() => { window.SK.world.noTraffic = false; }); await wait(6000);
const tr = await page.evaluate(() => window.SK.world.cars.moving.filter(m => m.si === 8 || m.si > 10).map(m => m.style));
check('buses and trucks in the traffic', tr.includes('bus') && tr.includes('truck') && tr.includes('tipper'), tr.join(' '));
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
