// 0.22.2 (the owner: "why is the loading screen so long now?", "places should have a ring on the ground and a banner over the
// door, now none"): a loading screen that comes while a sun-shadow redraw is half done still loads the city; the shadows going
// off mid-redraw (night, the automatic guard) do not stop it either; a tile dropped half built leaves nothing "busy"; places
// get their door, sign, ring and badge, also while the city is still streaming. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/loadfix.mjs <out folder>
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=0&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
// the tile under him is built (a loading that never starts looks idle too)
const here = () => page.evaluate(() => { const K = window.SK, W = K.world, t = W.tiles.get(Math.floor((K.player.x - W.bx) / W.T) * 1000 + Math.floor((K.player.z - W.bz) / W.T)); return !t || t.st === 4; });
const idle = () => page.waitForFunction(() => !window.SK.streamingBusy() && !window.SK.LOAD.on, null, { polling: 200, timeout: 60000 }).then(() => true).catch(() => false);
await idle();
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.talk.first = 1e9; const p = K.player; window.FAR = K.shopList.map(S => [S.px, S.pz, Math.hypot(S.px - p.x, S.pz - p.z)]).filter(v => v[2] > 900).sort((a, b) => a[2] - b[2]); });
// a far jump (a spawn, a respawn) while the sun's shadow map is half redrawn: the loading screen comes by itself
async function cover(k, what) {
    await idle();
    const r = await page.evaluate(([k, what]) => new Promise((res) => {
        const K = window.SK, v = window.FAR[(k * 7) % window.FAR.length]; let tries = 0, h = 0;
        const f = () => {
            if (!K.SJOB.on && tries++ < 300) { h += 20; K.walkTo(K.player.x + (tries % 2 ? 18 : -18), K.player.z + 3, 0); setTimeout(f, 60); return; }
            const mid = K.SJOB.on; K.walkTo(v[0], v[1], 0); const t0 = performance.now(); let up = false;
            const g = () => { up = up || K.LOAD.on; if (!up && performance.now() - t0 > 5000) res({ mid, s: 99, built: false }); else if (up && !K.LOAD.on) { const W = K.world, t = W.tiles.get(Math.floor((v[0] - W.bx) / W.T) * 1000 + Math.floor((v[1] - W.bz) / W.T)); res({ mid, s: +((performance.now() - t0) / 1000).toFixed(1), built: !t || t.st === 4 }); } else setTimeout(g, 50); }; g();
        };
        f();
    }), [k, what]);
    await page.screenshot({ path: path.join(OUT, 'cover' + k + '.png') });
    return r;
}
for (let k = 1; k <= 3; k++) { const r = await cover(k); check('loading screen ' + k + ': short', r.mid && r.s < 8 && r.built, JSON.stringify(r)); }
// the shadows go off in the middle of a redraw (here: night falls): the city goes on loading
await idle();
const n = await page.evaluate(() => new Promise((res) => {
    const K = window.SK; let tries = 0;
    const f = () => { if (!K.SJOB.on && tries++ < 300) { K.walkTo(K.player.x + (tries % 2 ? 18 : -18), K.player.z + 3, 0); setTimeout(f, 60); return; } const mid = K.SJOB.on; K.G.shadow = false; const v = window.FAR[3]; K.walkTo(v[0], v[1], 0); setTimeout(() => res(mid), 200); };
    f();
}));
await page.waitForTimeout(1500);
const went = await idle() && await here();
check('shadows off mid-redraw: still loads', n && went, JSON.stringify(await page.evaluate(() => ({ mid: window.SK.SJOB.on, busy: window.SK.streamingBusy(), load: window.SK.LOAD.on }))));
await page.evaluate(() => { window.SK.G.shadow = true; });
// a tile dropped while half built
await idle();
const leak = await page.evaluate(() => new Promise((res) => { const K = window.SK, F = window.FAR; let n = 0; const go = () => { const v = F[F.length - 1 - (n * 11) % F.length]; K.walkTo(v[0], v[1], 0); const t0 = performance.now(); const f = () => { const r = K.dropHalfBuilt(); if (r) res(r); else if (performance.now() - t0 < 1500) setTimeout(f, 2); else if (++n < 12) go(); else res(null); }; f(); }; go(); }));   // (far places one after another until a tile is caught half built)
check('a half-built tile dropped: not busy', leak && leak.after === leak.before - 1, JSON.stringify(leak));
// the places: a door and a sign built, the ring and badge in view
const KINDS = ['biz', 'clothes', 'guns', 'courier', 'club', 'safe', 'respray', 'fight'];
for (const kind of KINDS) {
    await idle();
    const id = await page.evaluate((kind) => { const K = window.SK, p = K.player; const S = K.shopList.filter(S => (kind === 'biz' ? S.id === 'zarqa' : S.kind === kind)).sort((a, b) => Math.hypot(a.px - p.x, a.pz - p.z) - Math.hypot(b.px - p.x, b.pz - p.z))[0]; if (!S) return null; window.AT = S; K.walkTo(S.px, S.pz, 0); return S.id; }, kind);
    if (!id) { console.log('none open of ' + kind); continue; }
    await page.waitForTimeout(600); await idle();
    const ok = await page.waitForFunction(() => window.AT.front, null, { polling: 300, timeout: 20000 }).then(() => true).catch(() => false);
    if (ok) await page.evaluate(() => { const K = window.SK, F = window.AT.front; const sx = -F.nz, sz = F.nx; K.walkTo(F.x + F.nx * 7 + sx * 3, F.z + F.nz * 7 + sz * 3, Math.atan2(-F.nx * 7 - sx * 3, -F.nz * 7 - sz * 3)); K.lookAt(F.x, F.z); });
    await page.waitForTimeout(1200); await idle(); await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ marks: window.SK.MK.n, sign: !!(window.AT.front && window.AT.front.face) }));
    check('the place marked: ' + kind + ' ' + id, ok && (kind === 'club' || m.marks > 0) && (kind === 'safe' || m.sign), JSON.stringify(m));
    await page.screenshot({ path: path.join(OUT, 'place-' + kind + '.png') });
}
// and from the wheel, down the street
await page.evaluate(() => { const K = window.SK, S = K.shopList.find(S => S.id === 'zarqa'); window.AT = S; K.walkTo(S.px, S.pz, 0); });
await page.waitForTimeout(600); await idle();
await page.waitForFunction(() => window.AT.front, null, { polling: 300, timeout: 20000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK, F = window.AT.front, tx = -F.nz, tz = F.nx; const x = F.x + F.nx * 6 + tx * 38, z = F.z + F.nz * 6 + tz * 38; K.driveIn(x, z, Math.atan2(F.x + F.nx * 3 - x, F.z + F.nz * 3 - z), 'sedan', [0.7, 0.1, 0.1]); });
await page.waitForTimeout(1500); await idle(); await page.waitForTimeout(1200);
check('marked from the car, 38 m away', await page.evaluate(() => window.SK.MK.n > 0), '');
await page.screenshot({ path: path.join(OUT, 'from-car.png') });
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
