// 0.16.31: Developer tools > Spawn a vehicle (every kind, in front of him, then driven) and the save when My PC pauses / closes the game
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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
// the menu row
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(800);
const devRow = await page.evaluate(async () => { const K = window.SK; K.menuState; return [...document.querySelectorAll('.gm-item .l')].map(e => e.textContent); });
const n = await page.evaluate(() => window.SK.SPAWN.length);
const res = [];
for (let i = 0; i < n; i++) {
    if (await page.evaluate((i) => ['heli', 'plane'].includes(window.SK.SPAWN[i][0]), i)) continue;   // (0.21.0, 0.23.0: they fly: tests/chopper.mjs, plane.mjs)
    const r = await page.evaluate((i) => { const K = window.SK, L = K.world.cars.left, before = L.length; K.spawnVehicle(i); const c = L[L.length - 1]; const d = Math.hypot(c.x - K.player.x, c.z - K.player.z); const ok = L.length === before + 1 && d < 6; L.pop(); return ok ? '' : i + ':' + d; }, i);
    if (r) res.push(r);
}
await page.evaluate(() => window.SK.openMenu(false));
check('every kind spawns in front of him', res.length === 0, n + ' kinds ' + res.join(' '));
// one C3 (black + white) spawned, looked at, got into
await page.evaluate(() => { const K = window.SK; K.spawnVehicle(K.SPAWN.findIndex(s => s[0] === 'c3' && K.C3_VARS[s[1]][3] === 3)); });
await page.waitForTimeout(2500); await shot(page, 'spawned.png');
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left[K.world.cars.left.length - 1]; for (const q of K.world.cars.parked) if (Math.hypot(q.x - c.x, q.z - c.z) < 12) { q.x += 300; } K.walkTo(c.x + Math.cos(c.h) * 2.1, c.z - Math.sin(c.h) * 2.1, 0); });
await page.waitForTimeout(2500);
let d = null;
for (let k = 0; k < 3; k++) { await page.keyboard.press(k === 1 ? 'f' : 'Enter'); await page.waitForTimeout(7000); d = await page.evaluate(() => ({ on: window.SK.drive.on, st: window.SK.drive.style, acc: window.SK.drive.paint[3] })); if (d.on) break; }
check('in the spawned C3 (black + white)', d.on && d.st === 'c3' && d.acc === 3, JSON.stringify(d));
// the save on pause: walk off, then My PC's pause
const sv = await page.evaluate(async () => {
    const K = window.SK; K.walkTo(K.player.x + 40, K.player.z + 25, 0); await new Promise(r => setTimeout(r, 3000));
    const want = [K.drive.on ? K.drive.veh.px : K.player.x, K.drive.on ? K.drive.veh.pz : K.player.z];
    K.quitSave(); const s = MyPC.load('auto', null);
    return { want, p: s && s.p };
});
check('saved where he is on pause / quit', sv.p && Math.hypot(sv.p[0] / 10 - sv.want[0], sv.p[1] / 10 - sv.want[1]) < 1, JSON.stringify(sv));
// the row in Developer tools
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(1200);
for (let k = 0; k < 12; k++) { const t = await page.evaluate(() => { const f = document.querySelector('.gm-item.f .l'); return f ? f.textContent : ''; }); if (/Developer/.test(t)) break; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(400); }
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
for (let k = 0; k < 10; k++) { const t = await page.evaluate(() => { const f = document.querySelector('.gm-item.f .l'); return f ? f.textContent : ''; }); if (/Spawn/.test(t)) break; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(400); }
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(800);
const row = await page.evaluate(() => { const f = document.querySelector('.gm-item.f'); return f ? f.textContent : ''; });
await shot(page, 'menu.png');
check('Developer tools > Spawn a vehicle', /Spawn a vehicle/.test(row) && /Kargo/.test(row), row);
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
