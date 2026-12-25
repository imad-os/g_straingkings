// 0.20.0 (the owner: sounds for crashes against different surfaces, a real ambience): the recordings load; a wall, a car, a
// bus, a motorbike, a hard stop each play their own; the background is the street's, the medina's or the harbour's by where
// he stands; no sound the update adds is over 2 MB. Sound on: SK.snd.log lists what played. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/crashes.mjs <out folder>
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
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const NEW = ['crash_0', 'crash_1', 'crash_light', 'hit_wall', 'scrape', 'glass', 'hit_body', 'hit_bike', 'skid'];
const sizes = NEW.map(n => 'assets/audio/sfx/' + n).concat(['city', 'medina', 'harbour'].map(n => 'assets/audio/loop/amb_' + n)).map(f => fs.statSync(path.join(ROOT, f + '.ogg')).size);
check('twelve recordings, none over 2 MB', sizes.length === 12 && Math.max(...sizes) < 2e6, 'largest ' + Math.max(...sizes) + ' B');
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = () => page.waitForFunction(() => !window.SK.streamingBusy() && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
await settle();
await page.mouse.click(640, 360);
await page.waitForFunction((N) => window.SK.snd.ctx && N.every(n => window.SK.snd.buf[n]), NEW, { polling: 500, timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.talk.first = 1e9; });
const missing = await page.evaluate((N) => N.filter(n => !window.SK.snd.buf[n]), NEW);
check('the nine crash sounds loaded', !missing.length, missing.join(' '));
// a street to crash in: along the tour's path
const street = () => page.evaluate(() => { const P = window.SK.world.tour.path, a = P[3], b = P[6]; return [a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])]; });
await page.evaluate(() => { const P = window.SK.world.tour.path; window.SK.walkTo(P[3][0], P[3][2], 0); });
await page.waitForTimeout(800); await settle();
// drive his car (style st) at speed v (m/s) into: a car of style si 14 m ahead ('car'), or the nearest wall
async function run(name, st, v, what, si) {
    const r = await page.evaluate(async ([st, v, what, si]) => {
        const K = window.SK, W = K.world, P = W.tour.path, a = P[3], b = P[6];
        let x = a[0], z = a[2], h = Math.atan2(b[0] - a[0], b[2] - a[2]);
        W.cars.left.length = 0;
        if (what === 'wall') {                                      // the widest wall near him, met head on
            let best = null, bs = 1e9;
            for (const c of W.chunks) for (const L of c.lots) { const p = L.p; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ex = p[j] - p[i], ez = p[j + 1] - p[i + 1], len = Math.hypot(ex, ez); if (len < 7) continue; const mx = (p[i] + p[j]) / 2, mz = (p[i + 1] + p[j + 1]) / 2; let nx = ez / len, nz = -ex / len; const ins = (X, Z) => { let k = false; for (let q = 0, r = p.length - 2; q < p.length; r = q, q += 2) if ((p[q + 1] > Z) !== (p[r + 1] > Z) && X < (p[r] - p[q]) * (Z - p[q + 1]) / (p[r + 1] - p[q + 1]) + p[q]) k = !k; return k; }; if (ins(mx + nx, mz + nz)) { nx = -nx; nz = -nz; } let free = true; for (const c2 of W.chunks) for (const M of c2.lots) for (let d = 1; d < 13 && free; d += 1.5) { const X = mx + nx * d, Z = mz + nz * d; if (X > M.x0 && X < M.x1 && Z > M.z0 && Z < M.z1) free = false; } if (!free) continue; const s = Math.hypot(mx - a[0], mz - a[2]); if (s < bs) { bs = s; best = [mx + nx * 11, mz + nz * 11, Math.atan2(-nx, -nz)]; } } }
            if (!best) return { none: true }; [x, z, h] = best;
        }
        K.driveIn(x, z, h, st, [0.7, 0.1, 0.1]);
        await new Promise(r => setTimeout(r, 900));
        if (what === 'car') { const ST = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi']; const gap = v < 6 ? 7 : 14, X = K.drive.veh.px + Math.sin(h) * gap, Z = K.drive.veh.pz + Math.cos(h) * gap; W.cars.left.push({ style: ST[si], si, kvx: 0, kvz: 0, kw: 0, x: X, y: K.heightAt(X, Z), z: Z, h: h + Math.PI / 2, c: [0.2, 0.32, 0.55], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0 }); }
        K.snd.log = []; const V = K.drive.veh; V.vx = Math.sin(h) * v; V.vz = Math.cos(h) * v;
        const seen = new Set(); for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 100)); for (const n of K.snd.log) seen.add(n); }
        return { log: [...seen], kind: K.drive.hitKind };
    }, [st, v, what, si]);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    return r;
}
const has = (r, ...n) => !!r.log && n.some(x => r.log.includes(x));
let r = await run('01-wall', 'sedan', 16, 'wall');
check('a wall: the blow on masonry', has(r, 'hit_wall'), JSON.stringify(r));
r = await run('02-car', 'sedan', 17, 'car', 1);
check('a car: metal on metal', has(r, 'crash_0', 'crash_1') && !has(r, 'hit_wall'), JSON.stringify(r));
r = await run('03-car-slow', 'sedan', 4, 'car', 1);
check('a car, gently: the light knock', has(r, 'crash_light') && !has(r, 'crash_1'), JSON.stringify(r));
r = await run('04-moto', 'sedan', 14, 'car', 5);
check('a motorbike: its own', has(r, 'hit_bike'), JSON.stringify(r));
r = await run('05-bus', 'sedan', 17, 'car', 8);
check('a bus', has(r, 'crash_0', 'crash_1', 'crash_light') && r.kind === 4, JSON.stringify(r));
// brakes locked at speed: the tyres
await page.evaluate(async () => { const K = window.SK, P = K.world.tour.path, a = P[3], b = P[6], h = Math.atan2(b[0] - a[0], b[2] - a[2]); K.world.cars.left.length = 0; K.driveIn(a[0], a[2], h, 'sedan'); await new Promise(r => setTimeout(r, 900)); });
await page.keyboard.down('ArrowDown');
r = await page.evaluate(async () => { const K = window.SK, V = K.drive.veh, h = V.yaw(); K.snd.log = []; V.vx = Math.sin(h) * 24; V.vz = Math.cos(h) * 24;
    const seen = new Set(); let top = 0; for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 100)); top = Math.max(top, K.drive.slide); for (const n of K.snd.log) seen.add(n); }
    return { log: [...seen], slide: +top.toFixed(2), kmh: Math.round(K.drive.kmh) }; });
await page.keyboard.up('ArrowDown');
check('a hard stop: the tyres', has(r, 'skid'), JSON.stringify(r));
// the background by the place
for (const [want, x, z, n] of [['city', 0, 0, '07-street'], ['medina', 138, -606, '08-medina'], ['harbour', 688, -873, '09-harbour'], ['city', 0, 0, '10-street-again']]) {
    await page.evaluate(([x, z]) => window.SK.walkTo(x, z, 0), [x, z]); await page.waitForTimeout(1500); await settle();
    const ok = await page.waitForFunction((w) => window.SK.ambienceNow() === w, want, { polling: 500, timeout: 30000 }).then(() => true).catch(() => false);
    await page.screenshot({ path: path.join(OUT, n + '.png') });
    check('the background: ' + want, ok, 'at ' + x + ',' + z + ' -> ' + await page.evaluate(() => window.SK.ambienceNow()));
}
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
