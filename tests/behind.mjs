// 0.16.34: look behind while a button is held: on foot (▶ by default), in a car (the right stick pulled down), from the seat (view 3)
//   SDK=/path/to/mypc-sdk.js node tests/behind.mjs <out folder>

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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.addInitScript(FAKE);
await page.addInitScript(() => { window.__axis = (i, v) => { const p = navigator.getGamepads()[0]; p.axes[i] = v; p.timestamp++; }; });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
const press = (i, on) => page.evaluate(([i, on]) => window.__press(i, on), [i, on]);
// the camera's looking direction along his / the car's heading: + ahead, - behind
const dirFoot = () => page.evaluate(() => { const K = window.SK, dx = K.look[0] - K.eye[0], dz = K.look[2] - K.eye[2], l = Math.hypot(dx, dz) || 1; return (dx * Math.sin(K.player.camYaw) + dz * Math.cos(K.player.camYaw)) / l; });
const dirCar = () => page.evaluate(() => { const K = window.SK, v = K.drive.veh, R = v.R, dx = K.look[0] - K.eye[0], dz = K.look[2] - K.eye[2], l = Math.hypot(dx, dz) || 1; return (dx * R[6] + dz * R[8]) / l; });
await press(0, true); await page.waitForTimeout(200); await press(0, false); await page.waitForTimeout(1000);   // (a button: the pad is the one in use)
const f0 = await dirFoot();
await press(15, true); await page.waitForTimeout(1500); const f1 = await dirFoot();
await page.screenshot({ path: path.join(OUT, 'foot-behind.png') });
await press(15, false); await page.waitForTimeout(1500); const f2 = await dirFoot();
check('on foot: ▶ held looks behind', f0 > 0.5 && f1 < -0.5 && f2 > 0.5, [f0, f1, f2].map(v => v.toFixed(2)).join(' -> '));
await page.evaluate(() => { const K = window.SK; K.driveIn(K.player.x, K.player.z, K.player.h, 'c3', [0.93, 0.93, 0.92, 0]); });
await page.waitForTimeout(3000);
const c0 = await dirCar();
await page.evaluate(() => window.__axis(3, 1)); await page.waitForTimeout(1500); const c1 = await dirCar();
await page.screenshot({ path: path.join(OUT, 'car-behind.png') });
await page.evaluate(() => window.__axis(3, 0)); await page.waitForTimeout(1500); const c2 = await dirCar();
check('in a car: the right stick down looks behind', c0 > 0.5 && c1 < -0.5 && c2 > 0.5, [c0, c1, c2].map(v => v.toFixed(2)).join(' -> '));
// from the seat, with the action bound to a button (here R, the radio's next track moved off for the check)
await page.evaluate(() => { const K = window.SK; K.drive.view = 3; K.ctl.b[1][10] = -1; K.ctl.b[1][18] = 5; K.ctl.rev[1][5] = 18; });
await page.waitForTimeout(1500); const s0 = await dirCar();
await press(5, true); await page.waitForTimeout(1500); const s1 = await dirCar();
await page.screenshot({ path: path.join(OUT, 'seat-behind.png') });
await press(5, false); await page.waitForTimeout(1500); const s2 = await dirCar();
check('from the seat: the bound button looks back', s0 > 0.5 && s1 < -0.5 && s2 > 0.5, [s0, s1, s2].map(v => v.toFixed(2)).join(' -> '));
const names = await page.evaluate(() => { const t = window.SK.text(); return t.a_behind; });
check('its name in the button list', !!names, names);
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
