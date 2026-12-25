// (0.88.0) can every boat place be reached by water? From the ship in the bay to the four moorings and to every place the story sails to, on squares of 10 m of deep
// water. (An island of false heights lay in the bay from 0.2.0 to 0.87.1: Tarik's boats stood still before land nobody could see.) The ground is known only where the
// tiles are loaded, so he is put from tile to tile: about a minute and a half. SDK=/path/to/mypc-sdk.js node tests/sea-ways.mjs <out>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, locale: 'en-US' }), page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 });
const X0 = 300, X1 = 4900, Z0 = -1500, Z1 = 700, ST = 10, W = (X1 - X0) / ST, H = (Z1 - Z0) / ST, M = new Uint8Array(W * H).fill(2), TW = 400;
for (let z = Z0; z < Z1; z += TW) for (let x = X0; x < X1; x += TW) {
    const s = await page.evaluate(async ([x, z, X1, Z1, ST, TW]) => { const K = window.SK, wait = (ms) => new Promise(r => setTimeout(r, ms)); K.player.hp = 9999;
        K.walkTo(x + TW / 2, z + TW / 2, 0); await wait(120); for (let i = 0; i < 300 && K.LOAD.on; i++) await wait(50); await wait(60);
        let o = ''; for (let j = 0; j < TW / ST; j++) for (let i = 0; i < TW / ST; i++) o += K.openSea(x + (i + 0.5) * ST, z + (j + 0.5) * ST) ? 1 : 0; return o; }, [x, z, X1, Z1, ST, TW]);
    for (let j = 0, k = 0; j < TW / ST; j++) for (let i = 0; i < TW / ST; i++, k++) { const a = (x - X0) / ST + i, b = (z - Z0) / ST + j; if (a < W && b < H) M[b * W + a] = +s[k]; }
}
check('the bay is read', M.every(v => v < 2), M.reduce((a, v) => a + (v === 1), 0) + ' squares of deep water of ' + M.length);
const cell = (x, z, r) => { let best = -1, bd = r * r; for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { if (M[b * W + a] !== 1) continue; const dx = X0 + (a + 0.5) * ST - x, dz = Z0 + (b + 0.5) * ST - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = b * W + a; } } return best; };
const D = new Int32Array(W * H).fill(-1), Q = [cell(2500, -450, 200)]; D[Q[0]] = 0;
for (let q = 0; q < Q.length; q++) { const c = Q[q], a = c % W, b = (c - a) / W; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + i, z = b + j, n = z * W + x; if (x < 0 || z < 0 || x >= W || z >= H || M[n] !== 1 || D[n] >= 0) continue; D[n] = D[c] + 1; Q.push(n); } }
const places = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/sim/boat.js'), 'utf8').match(/MOORS = (\[\[.*?\]\]);/)[1]).map((m, i) => ['mooring ' + i, m[0] + m[2] * 6, m[1] + m[3] * 6]);
for (const f of ['act2', 'act3']) for (const m of JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions', f + '.json'))).missions) m.steps.concat(...Object.values(m.alt || {})).forEach((s) => { const k = s[0] === 'sail' ? 2 : s[0] === 'boatat' ? 2 : 0; if (k && typeof s[k] === 'number' && typeof s[k + 1] === 'number') places.push([m.id + ' ' + s[0], s[k], s[k + 1]]); });
const out = []; let far = 0; for (const [n, x, z] of places) { if (x < X0 || x > X1 || z < Z0 || z > Z1) { far++; continue; } const c = cell(x, z, 30); if (c < 0) out.push(n + ' ' + Math.round(x) + ',' + Math.round(z) + ': no deep water within 30 m'); else if (D[c] < 0) out.push(n + ' ' + Math.round(x) + ',' + Math.round(z) + ': no way'); else console.log('     ' + n + ' ' + D[c] * ST + ' m'); }
check('every boat place has a way by water', !out.length && places.length - far > 6, out.join(' | ') || (places.length - far) + ' places' + (far ? ', ' + far + ' outside the bay not looked at' : ''));
// open water near the ship: no land nobody can see (the ship herself is 110 m long)
let dry = 0; for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const x = X0 + (a + 0.5) * ST, z = Z0 + (b + 0.5) * ST; if (x > 1600 && x < 3300 && z > -700 && z < 150 && M[b * W + a] === 0) dry++; }
check('no land out in the bay', dry < 40, dry + ' squares');
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
