// (0.39.2) the ten car parks (src/world/parkings.js PARKS): a picture of each from the street by day (and the underground ones'
// signs at night), the ground they stand on free of buildings and streets, the screen at the barrier / booth with its rows.
//   SDK=/path/to/mypc-sdk.js node tests/carparks.mjs <out folder>      (ONLY=pk_nations,pk_kasbah for some)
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
const ANGLE = process.env.ANGLE || 'd3d11';
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&gfx=0&res=5&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(1500); };
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (info ? '  ' + info : '')); if (!ok) fails++; };
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const list = await page.evaluate(() => window.SK.shopList.filter(S => S.kind === 'parking').map(S => ({ id: S.id, x: S.x, z: S.z, px: S.px, pz: S.pz, h: S.h })));
check('ten car parks', list.length === 10, list.map(p => p.id).join(' '));
for (const P of list) {
    if (ONLY.length && !ONLY.includes(P.id)) continue;
    const hd = P.h - Math.PI;                                             // (the way in, from the street)
    await page.evaluate(([x, z, h]) => window.SK.walkTo(x - Math.sin(h) * 20, z - Math.cos(h) * 20, h), [P.x, P.z, hd]); await settle();
    const g = await page.evaluate((P) => { const K = window.SK, g = K.geo; let lot = 0, st = 0, n = 0;
        for (let a = -1.5; a <= 1.5; a += 0.75) for (let d = -1.5; d <= 1.5; d += 0.75) { n++; if (g.insideLot(P.x + a, P.z + d)) lot++; if (g.onStreet(P.x + a, P.z + d, 0)) st++; }
        return { lot, st, n }; }, P);
    check(P.id + ': free ground (no building, no street; its own walls aside)', g.lot === 0 && g.st === 0, JSON.stringify(g));
    await page.screenshot({ path: path.join(OUT, P.id + '_day.png') });
    await page.evaluate(([x, z, h]) => window.SK.placePlayer(x, z, h), [P.px, P.pz, P.h]); await page.waitForTimeout(2500);
    const near = await page.evaluate(() => { const n = window.SK.shops.near; return n ? n.id : ''; });
    check(P.id + ': its screen at the barrier', near === P.id, near);
    const rows = await page.evaluate((id) => { const K = window.SK, S = K.shopList.find(q => q.id === id); return K.shopRows(S, '').map(r => r + '=' + K.goodState(S, r)); }, P.id);
    check(P.id + ': rows (a spot to rent)', rows.some(r => r.startsWith('pkbuy=')), rows.join(' '));
}
console.log('errors', errors.slice(0, 5)); if (errors.length) fails++;
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
