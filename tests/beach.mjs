// (0.76.0) the beach: he walks down the sand into the water to his waist, swims, walks out again; a car driven into the sea sinks and is
// set back on land, never driven on the water.   SDK=/path/to/mypc-sdk.js node tests/beach.mjs <out folder>      Must print "all passed".
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js'), GAMEJS = process.env.GAMEJS;
const FAKE = `(() => { const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] }); })();`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = GAMEJS && u === '/dist/game.js' ? GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + ' ' + (info || '')); if (!ok) fails++; };
const browser = await chromium.launch({ executablePath: process.env.PWCHROME, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
await page.addInitScript(FAKE); await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' })); page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=1&res=1280&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 60000 });
const until = (fn, ms, a) => page.waitForFunction(fn, a, { polling: 60, timeout: ms }).then(() => true).catch(() => false);
const settle = async () => { await page.waitForTimeout(700); await until(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), 40000); await page.waitForTimeout(800); };
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; K.walkTo(2950, 330); }); await settle();
// the way to the sea from there: the first open water in 24 directions
const W = await page.evaluate(() => { const K = window.SK, p = K.player; let best = null; for (let a = 0; a < 24; a++) { const h = a * Math.PI / 12, sx = Math.sin(h), sz = Math.cos(h); for (let d = 2; d < 160; d += 1) if (K.openSea(p.x + sx * d, p.z + sz * d)) { if (!best || d < best.d) best = { d, h, sx, sz }; break; } } return best && { ...best, x: p.x, z: p.z }; });
check('there is a sea', !!W, JSON.stringify(W)); if (!W) { await browser.close(); process.exit(1); }
await page.evaluate((W) => { const K = window.SK; K.walkTo(W.x + W.sx * (W.d - 16), W.z + W.sz * (W.d - 16), W.h); window.__log = []; window.__t = setInterval(() => { const p = K.player; window.__log.push([p.swim ? 1 : 0, p.y - K.world.I.seaY, p.air ? 1 : 0]); }, 50); }, W); await settle();
const go = (h) => page.evaluate((h) => { const K = window.SK; K.player.camYaw = h; K.player.lookT = 0; window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; }, h), stop = () => page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
const shot = async (n) => { await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT, n + '.png') }); await page.evaluate(() => window.SK.hold(false)); };   // (the world held: a picture stalls the page)
await shot('1_sand'); await page.evaluate(() => { window.__log.length = 0; }); await go(W.h);
await until(() => window.SK.player.y < window.SK.world.I.seaY - 0.55, 15000); await shot('2_wading');
const swam = await until(() => window.SK.player.swim, 15000); await page.waitForTimeout(1500); await shot('3_swimming');
let L = await page.evaluate(() => window.__log.splice(0)); const wade = L.filter(q => !q[0]), deep = Math.min(...wade.map(q => q[1]));
check('he wades to his waist, then swims', swam && deep < -0.8 && deep > -1.3, 'deepest on foot ' + deep.toFixed(2) + ' m');
let jump = 0; for (let i = 1; i < L.length; i++) jump = Math.max(jump, Math.abs(L[i][1] - L[i - 1][1])); check('his height never jumps', jump < 0.45, jump.toFixed(2) + ' m in 50 ms');
await go(W.h + Math.PI); const out = await until(() => !window.SK.player.swim && window.SK.player.y > window.SK.world.I.seaY, 25000); await stop();
L = await page.evaluate(() => { clearInterval(window.__t); return window.__log; }); jump = 0; for (let i = 1; i < L.length; i++) jump = Math.max(jump, Math.abs(L[i][1] - L[i - 1][1]));
check('and walks out again', out && jump < 0.45, jump.toFixed(2) + ' m in 50 ms');
// the car (on the sand itself: driveIn may take a street 140 m away)
await page.evaluate((W) => { const K = window.SK, L = window.__car = []; const cx = W.x + W.sx * (W.d - 45), cz = W.z + W.sz * (W.d - 45); K.driveIn(cx, cz, W.h, 'hatch'); K.drive.veh.setPose(cx, K.geo.footAt(cx, cz) + 0.9, cz, W.h); window.__t = setInterval(() => { const v = K.drive.veh; if (v && K.drive.on) L.push([v.py - K.world.I.seaY, K.openSea(v.px, v.pz) ? 1 : 0, v.px, v.pz]); }, 50); }, W); await page.waitForTimeout(1500);
await page.evaluate(() => window.__press(7, true)); const into = await until(() => window.__car.some(q => q[0] < 0.1), 15000); await shot('4_car_in_the_water');
const sunk = await until(() => window.__car.some(q => q[0] < -1.2), 8000); await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(1800); await shot('5_car_back');
const C = await page.evaluate(() => { clearInterval(window.__t); return window.__car; }), onSea = C.filter(q => q[1] && q[0] > 0.9).length, end = C[C.length - 1];
check('the car goes down into the sea', into && sunk, 'lowest ' + Math.min(...C.map(q => q[0])).toFixed(1) + ' m'); check('it never drives on the water', onSea < 4, onSea + ' samples');
check('it is set back on land', end[0] > 0.4 && !end[1], end.map(v => +v.toFixed(1)).join(', '));
check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
