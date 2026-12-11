// (0.49.0) the Tesla from the owner's roadster model: the model loaded, its triangle counts, and pictures of it from the side, the
// front, the back and three-quarter at the near, middle and far levels, close to the windows (nothing of an interior shows), in two
// paints, by night with its lights on. Driving it: the driven body + wheels.
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/tesla.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 420000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && /shader|GLSL|compile/i.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&gfx=0&res=3&tod=0&weather=clear&nosound&fresh&nostory`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
const sleep = (ms) => page.waitForTimeout(ms);
await ev(() => { window.SK.setClock(12 * 60); if (window.SK.cop) window.SK.cop.nextT = 9999; });
await settle();
const lite = await ev(() => window.SK.lite || null);
check(!lite || !lite.n, 'the shaders compiled in full (' + JSON.stringify(lite) + ')');
const T = await ev(() => ({ ready: window.SK.TCAR.ready, err: window.SK.TCAR.err, tri: window.SK.TCAR.cars[0] && window.SK.TCAR.cars[0].lv.map(l => l.ind.length / 3) }));
check(T.ready && T.tri && T.tri[0] <= 10000 && T.tri[1] < T.tri[0] * 0.55 && T.tri[2] < T.tri[0] * 0.25, 'the Tesla model loaded, triangles per level ' + JSON.stringify(T));
const lvl = await ev(() => window.SK.carDiag().levels.find(x => /^tesla/.test(x)));
const nt = lvl.split(' ').slice(1).map(x => +x.split('/')[1]);
check(nt[0] <= 10000, 'the Tesla as drawn (body + its 4 wheels): ' + lvl);
// a Tesla (style 13) before the camera, turned a: 0 side, 1 front, 2 back, 3 three-quarter; d metres ahead of the camera, s to the right
const put = (a, d, s, paint, lights) => ev(([a, d, s, paint, lights]) => {
    const K = window.SK, p = K.player, h = Math.atan2(p.x - K.eye[0], p.z - K.eye[2]), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), L = K.world.cars.left;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].lvt) L.splice(i, 1);
    const x = K.eye[0] + fx * d + rx * s, z = K.eye[2] + fz * d + rz * s, yaw = [h + Math.PI / 2, h + Math.PI, h, h + Math.PI * 0.75][a];
    L.push({ style: 'tesla', si: 13, kvx: 0, kvz: 0, kw: 0, x, y: K.heightAt(x, z), z, h: yaw, c: paint, lights, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, lvt: true, fixed: true });
    p.P.on = false; return L.filter(c => c.lvt).length;
}, [a, d, s, paint, lights]);
const [DX, DZ] = (process.env.TESLA_AT || '0,-60').split(',').map(Number);
await ev(([DX, DZ]) => { const K = window.SK, r = K.roadAt(K.player.x + DX, K.player.z + DZ); if (r) K.walkTo(r[0], r[1], r[2]); }, [DX, DZ]);
await settle(); await sleep(1500);
// placed twice with a pause: a car record the world drops on its own is put back before the picture
const snap = async (n, a, d, s, paint, lights) => { await put(a, d, s, paint, lights); await sleep(900); const k = await put(a, d, s, paint, lights); await sleep(700); await shot(n); return k; };
const RED = [0.75, 0.04, 0.05], WHITE = [0.94, 0.94, 0.93], BLUE = [0.05, 0.12, 0.45];
const views = [['side', 0, 9, 0], ['front', 1, 9, 0], ['back', 2, 9, 0], ['threeq', 3, 8, 0]];
for (const [lv, ln] of [[0, 'near'], [2, 'mid'], [3, 'far']]) {
    await ev((f) => { window.SK.CARDIAG.force = f; }, lv);
    for (const [n, a, d] of views) check(await snap('tesla_' + n + '_' + ln, a, d, 0, RED, 0) === 1, 'placed ' + n + ' ' + ln);
}
await ev(() => { window.SK.CARDIAG.force = 0; });
// close to the windows: the side glass 3.2 m away, then the windscreen from the front 4 m, the rear window from the back
for (const [n, a, d] of [['win_side', 0, 5.4], ['win_front', 1, 5.2], ['win_back', 2, 6.5], ['win_threeq', 3, 4.2]]) await snap('tesla_' + n, a, d, 0, WHITE, 0);
await snap('tesla_blue', 3, 7, 0, BLUE, 1);
await ev(() => { window.SK.setClock(21 * 60 + 30); }); await settle();
await snap('tesla_night_back', 2, 8, 0, RED, 1);
await snap('tesla_night_front', 1, 8, 0, RED, 1);
await ev(() => { const L = window.SK.world.cars.left; for (let i = L.length - 1; i >= 0; i--) if (L[i].lvt) L.splice(i, 1); window.SK.player.P.on = true; window.SK.setClock(12 * 60); });
// driving it: the driven body and its wheels at the model's wheel places
await ev(() => { const K = window.SK; K.driveIn(K.player.x, K.player.z, 0, 'tesla', [0.75, 0.04, 0.05]); });
await sleep(2500); await shot('tesla_drive');
const dr = await ev(() => { const K = window.SK; return { style: K.drive.style, w: K.drive.dims.wheels.map(w => [w.x, w.z].map(v => +v.toFixed(2)).join(',')).join(' | ') }; });
check(dr.style === 'tesla', 'driving the Tesla: wheels ' + dr.w);
await ev(() => { window.SK.drive.view = 3; }); await sleep(2000); await shot('tesla_seat');
await ev(() => { window.SK.COCK.yaw = -1.4; }); await sleep(1500); await shot('tesla_seat_right');
check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
