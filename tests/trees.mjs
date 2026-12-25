// 0.16.3 (owner: "the trees are a lot and crowded: longer space between them, nicer and better for performance"): the same leafy
// street with every tree (?trees=all, as before) and with the trees thinned to 20 m apart: how many trees, the triangles drawn,
// a picture of each. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/trees.mjs <out folder>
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
async function view(q, at) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=0&res=5&tod=0&weather=clear&nosound${q}`);
    await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    if (!at) at = await page.evaluate(() => { const L = window.SK.world.treeLog, px = window.SK.player.x, pz = window.SK.player.z; let best = 0, bn = -1;
        for (let i = 0; i < L.length; i += 2) { if (Math.hypot(L[i] - px, L[i + 1] - pz) > 400) continue; let n = 0; for (let j = 0; j < L.length; j += 2) if (Math.abs(L[j] - L[i]) < 40 && Math.abs(L[j + 1] - L[i + 1]) < 40) n++; if (n > bn) { bn = n; best = i; } }
        return [L[best], L[best + 1]]; });
    await page.evaluate((at) => { const K = window.SK; K.world.noTraffic = true; K.crowd.density = 0; const r = K.roadAt(at[0], at[1]) || [at[0], at[1], 0]; K.walkTo(r[0], r[1], r[2]); }, at);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(4000);
    const st = await page.evaluate(() => { const K = window.SK; let near = 0; const L = K.world.treeLog; for (let i = 0; i < L.length; i += 2) if (Math.hypot(L[i] - K.player.x, L[i + 1] - K.player.z) < 150) near++;
        return { read: K.world.treeStat[0], kept: K.world.treeStat[1], near, tri: K.stats.tris || 0, tc: K.stats.tc ? Array.from(K.stats.tc) : [] }; });
    await page.screenshot({ path: path.join(OUT, (q ? 'all' : 'thinned') + '.png'), timeout: 120000 });
    await ctx.close();
    return { at, st };
}
const A = await view('&trees=all', null), B = await view('', A.at);
console.log('      every tree ' + JSON.stringify(A.st) + '\n      thinned    ' + JSON.stringify(B.st));
check('fewer trees, kept apart', B.st.kept < A.st.kept * 0.7 && B.st.near < A.st.near * 0.7, 'kept ' + B.st.kept + ' of ' + B.st.read + ' read; within 150 m ' + A.st.near + ' -> ' + B.st.near);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
