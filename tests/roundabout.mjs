// Roundabouts (0.16.22, owner: "cars block each other and some go the wrong way; on a roundabout they must turn with the island
// on the driver's left"): every ring found (src/world/world.js roundabouts: RINGS) runs one way, anticlockwise seen from above
// (the island on the driver's left); then two minutes of traffic at Place de France: no car on a ring against its way, no car
// near the ring held still for 30 s or more (a deadlock), cars come in and go round. A picture from above.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/roundabout.mjs <out folder>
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
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
// every ring: one way, anticlockwise
const R = await page.evaluate(() => {
    const K = window.SK, G = K.RINGS, roads = K.world.area.roads; let bad = 0, n = 0, notOne = 0;
    for (const r of roads) {
        if (!r.ra) continue; n++; if (!r.one) notOne++;
        let best = -1, bd = 1e18; for (let i = 0; i < G.length; i += 3) { const d = (G[i] - r.p[0]) ** 2 + (G[i + 1] - r.p[2]) ** 2; if (d < bd) { bd = d; best = i; } }
        const cx = G[best], cz = G[best + 1]; let d = 0; const p = r.p;
        for (let k = 0; k + 5 < p.length; k += 3) { const vx = p[k + 3] - p[k], vz = p[k + 5] - p[k + 2], rx = (p[k] + p[k + 3]) / 2 - cx, rz = (p[k + 2] + p[k + 5]) / 2 - cz; d += vx * rz - vz * rx; }
        if (d < 0) bad++;
    }
    return { rings: G.length / 3, pieces: n, bad, notOne };
});
check('rings found', R.rings >= 5, R.rings + ' roundabouts, ' + R.pieces + ' pieces of ring');
check('every ring one way, anticlockwise', R.bad === 0 && R.notOne === 0, R.bad + ' the wrong way, ' + R.notOne + ' two-way');
// traffic at Place de France for two minutes (game time)
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.world.noTraffic = false; K.walkTo(-112, -50, 0.8); });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => {
    const K = window.SK, M = K.world.cars.moving, cx = -92, cz = -29, S = new Map();
    window.__R = { wrong: 0, onRing: 0, samples: 0, stuckMax: 0, entered: 0, ex: [] }; let last = K.world.time;
    window.__iv = setInterval(() => {
        const now = K.world.time, dt = now - last; last = now; if (dt <= 0 || dt > 1) return; const T = window.__R;
        for (const m of M) {
            if (m.far || m.x > 1e8) continue; const d = Math.hypot(m.x - cx, m.z - cz); if (d > 60) { S.delete(m); continue; }
            T.samples++;
            if (m.road.ra) { T.onRing++; if (m.dir < 0) { T.wrong++; if (T.ex.length < 4) T.ex.push(m.road.name); } }
            let s = S.get(m); if (!s) { s = { still: 0, ra: m.road.ra }; S.set(m, s); }
            if (!s.ra && m.road.ra) { T.entered++; s.ra = 1; }
            if (m.v < 0.2) s.still += dt; else s.still = 0;
            if (s.still > T.stuckMax) { T.stuckMax = s.still; T.who = { why: m.why, road: m.road.name, ra: m.road.ra, nx: m.nx && m.nx.name, nxra: m.nx && m.nx.ra, jd: +(m.jd || 0).toFixed(1), x: Math.round(m.x), z: Math.round(m.z), light: !!m.road.light, yT: +(m.yT || 0).toFixed(1), dead: m.dead, park: m.park }; }
        }
    }, 200);
});
const t0 = await page.evaluate(() => window.SK.world.time);
await page.waitForFunction((t0) => window.SK.world.time - t0 > 120, t0, { polling: 2000, timeout: 1200000 });
await page.evaluate(() => { const K = window.SK; K.hold(true); K.eye[0] = -92; K.eye[1] = 75; K.eye[2] = -12; K.look[0] = -92; K.look[1] = 0; K.look[2] = -29; });
await page.waitForTimeout(2500); await page.screenshot({ path: path.join(OUT, '01-place-de-france.png'), timeout: 120000 });
const T = await page.evaluate(() => { clearInterval(window.__iv); return window.__R; });
console.log('      ' + JSON.stringify(T));
check('traffic on the ring', T.onRing > 50, T.onRing + ' samples on the ring, ' + T.entered + ' cars came in');
check('nobody against the ring\'s way', T.wrong === 0, T.wrong + ' samples ' + T.ex.join(', '));
check('no deadlock near the ring', T.stuckMax < 30, 'the longest a car stood still: ' + T.stuckMax.toFixed(1) + ' s');
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
