// 0.14.0 (Step 3: people): seven people up close, standing and walking, front and back: a thin man in fitted clothes, one as
// modelled, a heavy man in a loose cut (a belly), a djellaba with its hood up, one with the hood down on his back, a heavy woman,
// loose chinos (folds down the legs, creases at the knees and elbows). Pictures; must print "all passed" (no shader errors).
//   SDK=/path/to/mypc-sdk.js node tests/clothes.mjs <out folder>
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
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];

const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
for (const clipN of ['idle', 'walk']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&lineup=${clipN}&gfx=2&res=5&tod=0&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => { const L = window.SK.crowd.list, set = (i, body, top, bot, fl, build, fit) => { const c = L[i].col; L[i].body = body; c.set([...top, fl], 4); c.set([...bot, 1], 8); c[15] = build; c[19] = fit; };
        set(0, 0, [200, 200, 196], [40, 50, 80], 0, 25, 0);          // thin, fitted
        set(1, 0, [60, 90, 140], [50, 50, 54], 1, 0, 0);              // as modelled
        set(2, 0, [140, 40, 40], [70, 64, 56], 1, 250, 255);          // heavy, loose
        set(3, 0, [150, 120, 96], [150, 120, 96], 1 | 16 | 64 | 32, 150, 120);   // djellaba, hood up
        set(4, 0, [220, 214, 196], [220, 214, 196], 1 | 16 | 64, 128, 120);      // djellaba, hood down
        set(5, 1, [110, 60, 90], [40, 40, 50], 1, 235, 230);          // a heavy woman, loose
        set(6, 0, [235, 235, 232], [180, 160, 120], 0, 110, 255);     // loose chinos
    });
    await page.evaluate(() => { const K = window.SK, T = K.world.tour.path, a = T[2], b = T[5], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
        K.walkTo(a[0] + dx * 1.2, a[2] + dz * 1.2, Math.atan2(dx, dz)); });
    await page.waitForTimeout(2500); await page.evaluate(() => window.SK.camOpen()); await page.waitForTimeout(3000); await shot(page, 'lineup-' + clipN);
    await page.evaluate(() => { for (const P of window.SK.crowd.list) if (P.on) { P.h += 2.4; P.rh = P.h; } });
    await page.waitForTimeout(2000); await shot(page, 'lineup-back-' + clipN);
    await ctx.close();
}
console.log(errors.length ? errors.slice(0, 5).join('\n') + '\nFAIL' : 'all passed');
await browser.close(); server.close();
