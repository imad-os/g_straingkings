// (0.84.0) places that lie far under or over the nearest street (the cave's hall, the beach under its bank, the terraces): what stands, lies or looks there
// uses the ground as drawn, never the street's height: the camera stays by him, a car stays on the sand, a body lies on it.
//   SDK=/path/to/mypc-sdk.js node tests/low-ground.mjs <out folder>      Must print "all passed".
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js'), GAMEJS = process.env.GAMEJS, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = GAMEJS && u === '/dist/game.js' ? GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + ' ' + (info || '')); if (!ok) fails++; };
const browser = await chromium.launch({ executablePath: process.env.PWCHROME, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' })); page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=1&res=1280&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 60000 });
const settle = async () => { await page.waitForTimeout(700); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 60, timeout: 40000 }).catch(() => {}); await page.waitForTimeout(900); };
const shot = async (n) => { await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT, n + '.png') }); await page.evaluate(() => window.SK.hold(false)); };
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; });
// [name, x, z, a car can stand there]
const AT = [['hall', -11524, 2322.4, 0], ['terrace', -11497, 2306, 0], ['bank', -11095, 1200, 1], ['beach', -11110, 1200, 1], ['cityBeach', 2946, 310, 1], ['villa', -5990, -1240, 0], ['kasbah', -300, -790, 0]];
for (const [n, x, z, car] of AT) {
    await page.evaluate(([x, z]) => window.SK.walkTo(x, z, 0), [x, z]); await settle();
    const r = { up: 0, dn: 0 }; for (let k = 0; k < 8; k++) { await page.evaluate((h) => { window.SK.player.camYaw = h; }, k * 0.7854); await page.waitForTimeout(260);
        const q = await page.evaluate(() => { const K = window.SK, p = K.player, e = p.eye; return [e[1] - p.y, K.geo.heightAt(p.x, p.z) - p.y]; }); r.up = Math.max(r.up, q[0]); r.st = q[1]; if (k === 3) await shot(n); }
    check(n + ': the camera stays by him', r.up < 4.2, `at most ${r.up.toFixed(1)} m over his feet (the street's height is ${r.st.toFixed(1)} m over them)`);
    if (!car) continue;
    const c = await page.evaluate(async ([x, z]) => { const K = window.SK, w = ms => new Promise(f => setTimeout(f, ms)), D = K.drive, g = K.geo.footAt(x, z); K.driveIn(x, z, 0.5, 'hatch'); D.veh.setPose(x, g + 0.9, z, 0.5); D.camInit = false; await w(2500);
        const v = D.veh, o = { d: Math.hypot(v.px - x, v.pz - z), h: v.py - K.geo.footAt(v.px, v.pz), eye: D.eye[1] - v.py }; return o; }, [x, z]);
    await shot(n + '_car'); check(n + ': a car stays on the ground there', c.d < 6 && c.h > 0 && c.h < 1.3 && c.eye < 5, JSON.stringify(c, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
    // someone standing there is thrown by it
    const b = await page.evaluate(async () => { const K = window.SK, w = ms => new Promise(f => setTimeout(f, ms)), v = K.drive.veh, s = Math.sin(v.yaw()), co = Math.cos(v.yaw()), x = v.px + s * 7, z = v.pz + co * 7; const i = K.placePed(x, z, 0, 0), P = K.crowd.list[i]; P.y = K.geo.footAt(x, z);
        v.vx = s * 11; v.vz = co * 11; let hit = 0, top = -9, end = 9; for (let k = 0; k < 60; k++) { await w(80); if (P.rag >= 0) { hit = 1; const R = K.rag.list[P.rag], y = R.x[1] - K.geo.footAt(R.x[0], R.x[2]); top = Math.max(top, y); end = y; } } K.ragClear(); return { hit, top, end }; });
    check(n + ': a body lies on the ground there', !b.hit || (b.top < 4 && b.end < 1.4 && b.end > -0.4), JSON.stringify(b, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
}
// a car left on the beach comes back on the sand after a load
const s = await page.evaluate(async () => { const K = window.SK, w = ms => new Promise(f => setTimeout(f, ms)), x = -11106, z = 1203; const c = { style: 'hatch', si: 0, kvx: 0, kvz: 0, kw: 0, x, y: K.geo.heightAt(x, z), z, h: 0, c: [0.6, 0.1, 0.1, 0], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, lay: 1 }; K.world.cars.left.push(c); const d0 = c.y - K.geo.footAt(x, z); K.walkTo(-11095, 1200, 0); await w(6000); return { before: d0, after: c.y - K.geo.footAt(x, z), lay: c.lay | 0 }; });
check('a car from the save is set on the sand', !!s && Math.abs(s.after) < 0.05 && !s.lay, JSON.stringify(s));
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
