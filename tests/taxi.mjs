// Tangier's petit taxi (0.8.2): a parked one seen by day and by night (light blue, the yellow band, the roof sign lit at night), one
// in traffic, and driven. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/taxi.mjs <out folder>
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
const { page, ctx } = await open('dev&fresh&story=1&gfx=2&res=5&tod=0&weather=clear&nosound');
const look = (night) => page.evaluate(async (night) => {
    const K = window.SK, p = K.player, P = K.world.cars.parked;
    let c = null, bd = 1e18; for (const q of P) { if (q.si !== 9) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; c = q; } }
    if (!c) return null;
    K.setClock(night ? 22 * 60 : 12 * 60);
    // stand near it on the street side, then hold the world and look at it from a three-quarter view
    const sx = Math.cos(c.h), sz = -Math.sin(c.h); let side = 1; if (K.insideBuilding(c.x + sx * 3, c.y + 1, c.z + sz * 3)) side = -1;
    K.walkTo(c.x + sx * 3.2 * side, c.z + sz * 3.2 * side, 0);
    await new Promise(r => setTimeout(r, 2500));
    K.hold(true);
    const a = Math.atan2(sx * side, sz * side) + 0.75, e = K.eye, l = K.look;
    e[0] = c.x + Math.sin(a) * 5.2 + Math.sin(c.h) * 1.2; e[1] = c.y + 1.9; e[2] = c.z + Math.cos(a) * 5.2 + Math.cos(c.h) * 1.2; l[0] = c.x; l[1] = c.y + 0.75; l[2] = c.z;
    K.player.P.on = false;
    return { d: Math.sqrt(bd), n: P.filter(q => q.si === 9).length, of: P.length };
}, night);
let r = await look(false); await page.waitForTimeout(2000);
check('parked taxis', r && r.n > 0, r ? r.n + ' of ' + r.of + ' parked cars are petit taxis; the nearest ' + r.d.toFixed(0) + ' m away' : 'none');
await shot(page, 'taxi-day.png');
await page.evaluate(() => { window.SK.hold(false); window.SK.player.P.on = true; });
r = await look(true); await page.waitForTimeout(2500);
await shot(page, 'taxi-night.png');
await page.evaluate(() => { window.SK.hold(false); window.SK.player.P.on = true; window.SK.setClock(12 * 60); });
const tr = await page.evaluate(() => window.SK.world.cars.moving.filter(m => m.si === 9).length);
check('taxis in traffic', tr > 0, tr + ' of 26');
await page.evaluate(() => window.SK.ride('taxi')); await page.waitForTimeout(1500);
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(3000); await page.keyboard.up('ArrowUp');
const d = await page.evaluate(() => ({ st: window.SK.drive.style, v: window.SK.drive.veh && Math.hypot(window.SK.drive.veh.vx, window.SK.drive.veh.vz) }));
check('driving a taxi', d.st === 'taxi', d.st + ', ' + (d.v || 0).toFixed(1) + ' m/s');
await shot(page, 'taxi-drive.png');
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
