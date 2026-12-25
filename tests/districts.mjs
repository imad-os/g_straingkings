// 0.9.0: the studied areas' looks and the south-west (DESIGN.md 2.1b): a street-level and a raised view of each, by day,
// with the frame's triangles and draw calls (to compare against the build before: ROOT=<other checkout>).
//   SDK=/path/to/mypc-sdk.js node tests/districts.mjs <out folder> [view names...]
// Fails on page errors, a view that never becomes ready, or a view with no buildings drawn near it.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const OUT = path.resolve(process.argv[2] || 'shots');
const ONLY = process.argv.slice(3);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// game frame (x east, z south from Boulevard Pasteur), height above the street, heading in degrees (999: along the street)
const VIEWS = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [
    ['pasteur', '0,0,1.7,999'], ['corniche', '1250,150,25,30'], ['corniche-street', '1900,500,1.7,999'],
    ['iberia', '-750,-410,1.7,999'], ['dradeb', '-1600,-560,1.7,999'], ['dradeb-air', '-1500,-300,60,330'],
    ['mesnana-golf', '-3940,2040,1.7,999'], ['mesnana-golf-air', '-3800,2250,55,300'], ['malabata-villas', '3123,1051,1.7,999'],
    ['route-de-rabat', '-4455,3797,1.7,999'], ['boukhalef', '-6449,5209,1.7,999'], ['boukhalef-air', '-6250,5400,60,300'],
    ['al-manzel-2', '-7504,6688,1.7,999'], ['al-manzel-air', '-7350,6850,50,300'], ['free-zone', '-9390,6988,1.7,999'],
    ['free-zone-air', '-9150,7150,60,290'], ['gzenaya', '-7865,7433,1.7,999'], ['bni-makada', '-645,3282,1.7,999']
];
let fails = 0;
{   const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });        // warm-up (see look.mjs)
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    await page.goto(`http://localhost:${server.address().port}/index.html?gfx=2&res=5`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 }).catch(() => {});
    await page.close();
}
const rows = [];
for (const [name, at] of VIEWS) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&at=${at}&tod=${process.env.TOD || 0}&gfx=0&res=0&weather=clear`);
    try { await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 }); }
    catch (e) { console.log('FAIL', name, 'never ready', errors.slice(0, 3).join(' | ')); fails++; await page.close(); continue; }
    // wait until the tiles around are built (streaming done) and the detailed buildings near are made
    await page.waitForFunction(() => window.SK && window.SK.world && !(window.SK.streamingBusy && window.SK.streamingBusy()), null, { polling: 1000, timeout: 240000 }).catch(() => {});
    await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 }).catch(e => errors.push('screenshot ' + e.message.split('\n')[0]));
    const s = await page.evaluate(() => { const S = window.SK.stats; return { tris: S.tris, draws: S.draws, lots: window.SK.lotsNear ? window.SK.lotsNear(150) : -1 }; });
    const real = errors.filter(e => !/GPU stall|WebGL: too many errors|Automatic fallback/.test(e));
    const bad = real.length || (s.lots === 0 && !/air|corniche$/.test(name));          // (raised and sea views may have none within 150 m)
    console.log((bad ? 'FAIL ' : 'ok   ') + name.padEnd(18) + String(s.tris).padStart(8) + ' triangles ' + String(s.draws).padStart(5) + ' draws  ' + s.lots + ' buildings within 150 m' + (real.length ? '  ' + real.slice(0, 2).join(' | ') : ''));
    rows.push({ name, ...s });
    if (bad) fails++;
    await page.close();
}
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(rows, null, 1));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
