// The visibility table must never hide what should show (DESIGN.md 4.1): at street level in several districts, the same
// still picture (the world held) is drawn with the table and without it, and the two must be the same (fewer than 0.05 % of
// the pixels may differ: a pixel or two of rounding). Prints how many chunks the table hid at each place.
//   SDK=/path/to/mypc-sdk.js node tests/pvs.mjs [out folder]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const sharp = req('sharp');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const OUT = path.resolve(process.argv[2] || 'shots/pvs'); fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const PLACES = [['pasteur', 0, 0], ['medina', 60, -641], ['iberia', -837, -214], ['bni-makada', -645, 3282], ['dradeb', -1730, -648], ['corniche', 1500, 400], ['casabarata', -1099, 1782], ['moulay-ismail', 185, 1143]];
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&cam=1&gfx=2&res=5&opt=people:0`);
await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 400000 });
await page.addStyleTag({ content: '#hud { visibility: hidden !important; } #hud * { visibility: hidden !important; }' });   // only the city is compared
let fails = 0;
const raw = async (file) => { const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true }); return { data, n: info.width * info.height, ch: info.channels }; };
// (0.82.0) the picture of one finished frame: the game waits while it is taken (some were caught half drawn, without sky and palms)
const still = async (file) => { await page.evaluate(() => new Promise(r => { const W = window; W.__raf = W.requestAnimationFrame; W.__held = []; W.requestAnimationFrame = f => { W.__held.push(f); return 0; }; setTimeout(r, 500); })); await page.screenshot({ path: file }); await page.evaluate(() => { const W = window, h = W.__held; W.requestAnimationFrame = W.__raf; for (const f of h) W.requestAnimationFrame(f); return h.length; }); };
for (const [name, x, z] of PLACES) {
    await page.evaluate(([x, z]) => { SK.hold(false); SK.at(x, z, 1.7); }, [x, z]);
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => SK.world.building === 0, null, { polling: 1000, timeout: 180000 }).catch(() => {});
    await page.waitForTimeout(6000);                                       // the detailed buildings near the camera
    await page.evaluate(() => SK.hold(true));
    await page.evaluate(() => { SK.G.pvs = true; }); await page.waitForTimeout(2500);
    const hidden = await page.evaluate(() => SK.stats.pvsCut);
    await still(path.join(OUT, name + '-pvs.png'));
    await page.evaluate(() => { SK.G.pvs = false; }); await page.waitForTimeout(2500);
    await still(path.join(OUT, name + '-all.png'));
    const a = await raw(path.join(OUT, name + '-pvs.png')), b = await raw(path.join(OUT, name + '-all.png'));
    let diff = 0;
    for (let i = 0; i < a.data.length; i += a.ch) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) diff++;
    const share = diff / a.n;
    const ok = share < 0.0005;
    if (!ok) fails++;
    console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name.padEnd(14) + ' chunks hidden ' + String(hidden).padStart(3) + ' · pixels different ' + (share * 100).toFixed(3) + ' %');
    await page.evaluate(() => { SK.G.pvs = true; SK.hold(false); });
}
if (errors.length) { console.log('page errors:', errors.slice(0, 3).join(' | ')); fails++; }
await browser.close(); server.close();
console.log(fails ? 'FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
