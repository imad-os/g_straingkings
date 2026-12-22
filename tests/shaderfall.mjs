// 0.17.1 (owner's TV refused a shader: "Type mismatch, cannot convert from 'float' to 'vec4'", the game would not start): a driver
// refusing the car's and the people's full shaders (dev ?reject=name) -> the game still starts with their simpler versions,
// people and cars still drawn, the fallback counted for bug reports. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/shaderfall.mjs <out>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(30) + ' ' + (info || '')); if (!ok) fails++; }
for (const rej of ['people', 'car']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=1&res=5&tod=0&weather=clear&nosound&reject=${rej}`);
    const up = await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 1000, timeout: 300000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(2500);
    const L = await page.evaluate(() => ({ n: window.SK.lite.n, why: window.SK.lite.why.slice(0, 60) }));
    await page.screenshot({ path: path.join(OUT, 'reject-' + rej + '.png') });
    check(rej + ': the game starts', up);
    check(rej + ': the simpler shader used', L.n > 0 && L.why.startsWith(rej), JSON.stringify(L));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
