// 0.16.28: his own Citroën C3 (the cleaned scan + the cabin built by the game): parked by Ilyas's door on a new game, in
// WAiNK > My vehicles, seen from four sides by day and at night (its lights), driven (wheels turning), no page errors.
//   SDK=/path/to/mypc-sdk.js node tests/c3.mjs <out folder>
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
const { page, ctx } = await open('dev&fresh&nostory&gfx=' + (process.env.GFX || 2) + '&res=' + (process.env.RES || 5) + '&tod=' + (process.env.TOD || 0) + '&weather=clear&nosound' + (process.env.OPT ? '&opt=' + process.env.OPT : ''));
const mine = await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3'), g = K.garage.list.find(g => g.style === 'c3'); return { c: c ? [c.x, c.z, c.h] : null, g: g ? [g.plate, g.at] : null, ready: K.C3.ready, lv: K.C3.lv.map(l => l.ind.length / 3) }; });
check('scan loaded', mine.ready, 'levels ' + mine.lv.join(' / ') + ' triangles');
check('his C3 by the door', !!mine.c && !!mine.g, JSON.stringify(mine));
const look = (a, night, dist, hgt) => page.evaluate(async ([a, night, dist, hgt]) => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3');
    if (!K.isHeld()) { K.walkTo(c.x + Math.cos(c.h) * 4, c.z - Math.sin(c.h) * 4, 0); await new Promise(r => setTimeout(r, 3000)); K.hold(true); }
    K.player.P.on = false;
    const A = c.h + a, e = K.eye, l = K.look;
    e[0] = c.x + Math.sin(A) * dist; e[1] = c.y + hgt; e[2] = c.z + Math.cos(A) * dist; l[0] = c.x; l[1] = c.y + 0.7; l[2] = c.z;
    return true;
}, [a, night, dist || 5.6, hgt || 1.7]);
for (const [n, a] of [['front34', 0.7], ['rear34', 2.5], ['side', 1.5708], ['front', 0], ['rear', 3.1416], ['side-left', -1.5708], ['front34-left', -0.7], ['rear34-left', -2.5]]) { await look(a, false); await page.waitForTimeout(2200); await shot(page, 'c3-' + n + '.png'); }
await look(0.6, false, 3.2, 2.6); await page.waitForTimeout(2000); await shot(page, 'c3-roof.png');
await look(0.35, false, 3.0, 0.75); await page.waitForTimeout(2000); await shot(page, 'c3-bumper-front.png');
await look(2.8, false, 3.0, 0.75); await page.waitForTimeout(2000); await shot(page, 'c3-bumper-rear.png');
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3'); c.lights = 1; });
await look(0.7, true); await page.waitForTimeout(2500); await shot(page, 'c3-night-front.png');
await look(2.6, true); await page.waitForTimeout(2000); await shot(page, 'c3-night-rear.png');
await page.evaluate(() => { const K = window.SK; K.hold(false); K.player.P.on = true; const c = K.world.cars.left.find(q => q.style === 'c3'); K.walkTo(c.x + Math.cos(c.h) * 2.2, c.z - Math.sin(c.h) * 2.2, 0); });
await page.waitForTimeout(2500);
// in: the enter button (A on the pad = button 0 is the jump; the remote's OK / F) then forward
await page.keyboard.press('Enter'); await page.waitForTimeout(6000);
let d = await page.evaluate(() => ({ on: window.SK.drive.on, st: window.SK.drive.style, own: window.SK.drive.own }));
if (!d.on || d.st !== 'c3') { await page.keyboard.press('f'); await page.waitForTimeout(6000); d = await page.evaluate(() => ({ on: window.SK.drive.on, st: window.SK.drive.style, own: window.SK.drive.own })); }
check('in his C3', d.on && d.st === 'c3' && !!d.own, JSON.stringify(d));
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(4000); await page.keyboard.up('ArrowUp');
const v = await page.evaluate(() => window.SK.drive.veh && Math.hypot(window.SK.drive.veh.vx, window.SK.drive.veh.vz));
check('it drives', v > 1, (v || 0).toFixed(1) + ' m/s');
await shot(page, 'c3-drive.png');
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
