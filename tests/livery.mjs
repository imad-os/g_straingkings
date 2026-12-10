// (0.44.0) the police's look after the owner's photos: the arm patch (red shield, green star, POLICE) close up, and the
// Sûreté Nationale livery on the white police saloon and the black patrol SUV from the side, the front and the back. Pictures.
//   SDK=/path/to/mypc-sdk.js node tests/livery.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=3&tod=0&weather=clear&nosound&fresh&nostory`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
const sleep = (ms) => page.waitForTimeout(ms);
await ev(() => { window.SK.setClock(12 * 60); if (window.SK.cop) window.SK.cop.nextT = 9999; });
await settle();
const lite = await ev(() => window.SK.lite || null);
check(!lite || !lite.n, 'the car and people shaders compiled in full (' + JSON.stringify(lite) + ')');
// two cars before the camera: the police saloon (style 3) and his black patrol SUV, turned by a (0 side, 1 front, 2 back)
const cars = (a) => ev((a) => {
    const K = window.SK, p = K.player, h = Math.atan2(p.x - K.eye[0], p.z - K.eye[2]), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), L = K.world.cars.left;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].lvt) L.splice(i, 1);
    const turn = a === 0 ? Math.PI / 2 : a === 1 ? h + Math.PI : h, mk = (style, si, c, s, d, mdl) => { const x = p.x + fx * (d - 3) + rx * s, z = p.z + fz * (d - 3) + rz * s; L.push({ style, si, kvx: 0, kvz: 0, kw: 0, x, y: K.heightAt(x, z), z, h: a === 0 ? h + Math.PI / 2 : turn, c, lights: 2, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, lvt: true, fixed: true, mdl }); };
    const W = [0.94, 0.94, 0.93], B = [0.025, 0.025, 0.03];
    if (a === 0) { mk('police', 3, W, -7.8, 11, 1); mk('police', 3, B, -2.6, 11, 2); mk('police', 3, W, 2.8, 11, 3); mk('police', 3, W, 8.2, 11, 4); }
    else { mk('police', 3, W, -3.3, 8, 1); mk('police', 3, B, -1.1, 8, 2); mk('police', 3, W, 1.1, 8, 3); mk('police', 3, W, 3.3, 8, 4); }
    p.P.on = false; return L.filter(c => c.lvt).length;
}, a);
await ev(() => { const K = window.SK, r = K.roadAt(K.player.x + 30, K.player.z); if (r) K.walkTo(r[0], r[1], r[2]); });
await settle(); await sleep(1500);
const n0 = await cars(0);
check(n0 === 4, 'the four police models placed');
const pc = await ev(() => ({ ready: window.SK.PCARS && window.SK.PCARS.ready, err: window.SK.PCARS && window.SK.PCARS.err }));
check(pc.ready, 'the police models loaded ' + JSON.stringify(pc));
await sleep(1500); await shot('livery_side');
await cars(1); await sleep(1200); await shot('livery_front');
// (0.44.1) the middle and far levels forced up close: whole bodies, the livery still on them
for (const [f, n] of [[2, 'livery_mid'], [3, 'livery_far']]) { await ev((f) => { window.SK.CARDIAG.force = f; }, f); await sleep(800); await shot(n); }
await ev(() => { window.SK.CARDIAG.force = 0; });
const tri = await ev(() => { const P = window.SK.PCARS; return P.cars.map((c) => c.lv.map((l) => l.ind.length / 3).join('/')).join(' '); });
check(tri.split(' ').every((s) => { const [a, , c] = s.split('/').map(Number); return c < a * 0.4; }), 'the far levels a fraction of the near (' + tri + ')');
await cars(2); await sleep(1200); await shot('livery_back');
// the other side
await ev(() => { const K = window.SK; K.player.camYaw += Math.PI; }); await cars(0); await sleep(1200); await shot('livery_side2');
await ev(() => { const L = window.SK.world.cars.left; for (let i = L.length - 1; i >= 0; i--) if (L[i].lvt) L.splice(i, 1); window.SK.player.P.on = true; });
// the patch: an officer of the urban police 2.2 m before the camera, side on (his left arm, then his right), held still
const arm = (side) => ev((side) => {
    const K = window.SK, p = K.player, h = Math.atan2(p.x - K.eye[0], p.z - K.eye[2]);
    for (const A of K.agents.list) if (A.tag === 'lv') { A.on = false; A.P.on = false; A.tag = ''; }
    K.agents.uni = 0; const A = K.spawnAgent(0, 0, K.eye[0] + Math.sin(h) * 2.4, K.eye[2] + Math.cos(h) * 2.4, h); K.agents.uni = -1;
    if (!A) return false; A.tag = 'lv'; A.friend = true; A.mode = 9; A.speed = 0; p.P.on = false; window.__lvA = [A, h + Math.PI / 2 * side]; return true;
}, side);
const hold = async (n) => { for (let i = 0; i < n; i++) { await ev(() => { const [A, w] = window.__lvA; A.h = A.P.h = A.P.rh = w; }); await sleep(100); } };
check(await arm(-1), 'an officer for the patch');
await hold(10); await shot('patch_a');
await arm(1); await hold(10); await shot('patch_b');
// (0.44.1) the helicopters in the police's colours: the light one he flies (an officer's) and the police's own, side by side, held there
const air = () => ev(() => {
    const K = window.SK, p = K.player, h = Math.atan2(p.x - K.eye[0], p.z - K.eye[2]), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const ax = K.eye[0] + fx * 13 - rx * 0.5, az = K.eye[2] + fz * 13 - rz * 0.5, bx = K.eye[0] + fx * 30 + rx * 1, bz = K.eye[2] + fz * 30 + rz * 1;
    const C = K.chop; C.x = ax; C.z = az; C.y = K.heightAt(ax, az) + 0.05; C.h = h + Math.PI / 2;
    const H = K.heli; H.on = true; H.army = false; H.x = bx; H.z = bz; H.y = K.heightAt(bx, bz) + 3.5; H.h = h + Math.PI / 2; H.pitch = 0; H.roll = 0;
    return C.on;
});
await ev(() => { const K = window.SK; if (!K.chop.on) K.spawnChopper(); });
check(await air(), 'his helicopter out');
for (let i = 0; i < 12; i++) { await air(); await sleep(80); }
await shot('heli_police');
check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
