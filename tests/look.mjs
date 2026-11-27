// Opens the look test in Chromium (standalone, SDK from a local copy) and saves screenshots of each camera and time.
//   SDK=/path/to/mypc-sdk.js node tests/look.mjs <out folder> [shot names...]      (GPU=1: the machine's own chip)
// Fails on page errors or when the game never becomes ready. SwiftShader (no GPU) is slow: frame rates mean nothing here.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const ONLY = process.argv.slice(3);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const gpu = !!process.env.GPU;
const browser = await chromium.launch({ args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] :
    ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SHOTS = [
    ['drive-day', 'cam=0&tod=0&gfx=0&res=0', 4000], ['drive-sunset', 'cam=0&tod=1&gfx=0&res=0', 4000], ['drive-night', 'cam=0&tod=2&gfx=0&res=0', 4000],
    ['view-place', 'cam=2&tod=0&gfx=0&res=0', 3000], ['performance-day', 'cam=0&tod=0&gfx=2&res=3', 4000], ['auto-res', 'cam=0&tod=0&gfx=0', 6000]
];
let fails = 0;
for (const [name, q, wait] of SHOTS) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
    const t0 = Date.now();
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    try { await page.waitForSelector('#hud .title', { timeout: 240000 }); }
    catch (e) { console.log('FAIL', name, 'never ready', errors.slice(0, 5).join(' | ')); fails++; await page.close(); continue; }
    const loadS = ((Date.now() - t0) / 1000).toFixed(1);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    const stat = await page.textContent('#hud .stat').catch(() => '');
    const real = errors.filter(e => !/GPU stall|WebGL: too many errors|Automatic fallback/.test(e));
    console.log((real.length ? 'FAIL ' : 'ok   ') + name.padEnd(16) + ' ready in ' + loadS + ' s  ' + stat + (real.length ? '  ' + real.slice(0, 3).join(' | ') : ''));
    if (real.length) fails++;
    await page.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
