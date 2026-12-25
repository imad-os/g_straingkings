// 0.23.0 (the owner: "pay attention to the performance and the too long loading screen"): with his TV's settings the start and
// a loading screen wait only for what is close (a few tiles), the rest streaming in after; late frames at the smallest picture
// bring the near detail in (fewer triangles). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/perfload.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&tod=0&weather=clear&gfx=0&shauto&opt=shadows:0,surface:0,build:2,view:2,people:2,cars:3,carq:2,fps:30`);
await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 500, timeout: 300000 });
const T = await page.evaluate(() => window.SK.TIMES);
check('the start timed (sent with reports)', T.boot.length >= 7 && T.boot.some(b => b[0] === 'tiles'), JSON.stringify(T.boot));
for (let k = 0; k < 3; k++) {
    await page.waitForTimeout(4000);
    const r = await page.evaluate((k) => new Promise((res) => { const K = window.SK, p = K.player; const L = K.shopList.filter(S => Math.hypot(S.px - p.x, S.pz - p.z) > 900); const S = L[(k * 17) % L.length]; K.walkTo(S.px, S.pz, 0); const t0 = performance.now(); let up = false; const g = () => { up = up || K.LOAD.on; if (up && !K.LOAD.on) res({ s: +((performance.now() - t0) / 1000).toFixed(2), near: K.nearReady(K.player.x, K.player.z, 110), tiles: K.world.loadedTiles }); else if (performance.now() - t0 > 20000) res({ s: 99 }); else setTimeout(g, 50); }; g(); }), k);
    check('loading screen: short, the close city there', r.s < 3 && r.near, JSON.stringify(r));
    await page.screenshot({ path: path.join(OUT, 'lifted' + k + '.png') });
}
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.walkTo(K.world.tour.path[3][0], K.world.tour.path[3][2], 1.2); K.fakeLate(0); });
await page.waitForTimeout(12000);
const avg = () => page.evaluate(async () => { const K = window.SK; let s = 0, c = 0; for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 100)); s += K.stats.tris; c += K.stats.tc[1]; } return { tris: Math.round(s / 20), detailed: Math.round(c / 20), k: K.DC.k, res: K.shadowAuto().res }; });
const a = await avg();
await page.screenshot({ path: path.join(OUT, 'full.png') });
await page.evaluate(() => window.SK.fakeLate(0.3));
await page.waitForFunction(() => window.SK.DC.k < 1, null, { polling: 500, timeout: 40000 }).catch(() => {});
await page.waitForTimeout(3000);
const b = await avg();
await page.screenshot({ path: path.join(OUT, 'cut.png') });
check('late at the smallest picture: detail in', a.k === 1 && b.k === 0.7 && b.tris < a.tris * 0.93, 'before ' + JSON.stringify(a) + ' after ' + JSON.stringify(b));
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
