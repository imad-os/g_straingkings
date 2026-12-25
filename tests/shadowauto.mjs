// (0.16.14, Step 4 item 8: "Detailed 30 steady on the TV"): on Detailed 30, frames coming late at 960x540 or below: the sun shadows
// go off for the moment (before the picture gets smaller), not saved; 15 s without late frames (a minute after): back on.
//   SDK=/path/to/mypc-sdk.js node tests/shadowauto.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&shauto&gfx=0&tod=0&weather=clear&nosound&nostory`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 }).catch(() => {});
// real seconds here: the guard counts the page's own seconds (one check a second)
const waitFor = (fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms }).then(() => true, () => false);
await page.evaluate(() => { window.SK.fakeLate(0); window.SK.talk.first = 1e9; });
await page.waitForTimeout(4000);
const A = await page.evaluate(() => ({ ...window.SK.shadowAuto(), frames: window.SK.stats.shadowFrames }));
await page.screenshot({ path: path.join(OUT, '01-shadows.png') });
check('on time: the shadows stay', !A.off && A.frames > 0, JSON.stringify(A));
await page.evaluate(() => window.SK.fakeLate(0.3));                 // (late frames, as on a slow TV)
const off = await waitFor(() => window.SK.shadowAuto().off, 60000);
const B = await page.evaluate(() => ({ ...window.SK.shadowAuto(), frames: window.SK.stats.shadowFrames }));
check('late at 960x540: the shadows go first', off && B.res === 5 && B.n === 1, JSON.stringify(B));
await page.evaluate(() => window.SK.fakeLate(0));
await page.waitForTimeout(3000);
const C = await page.evaluate(() => ({ ...window.SK.shadowAuto(), frames: window.SK.stats.shadowFrames, hud: (document.querySelector('#hud .stat') || {}).textContent || '' }));
await page.screenshot({ path: path.join(OUT, '02-shadows-off.png') });
check('off: no redraws, the HUD says so', C.off && C.frames === B.frames && /☀✕/.test(C.hud), JSON.stringify(C));
const back = await waitFor(() => !window.SK.shadowAuto().off, 120000);
const D = await page.evaluate(() => ({ ...window.SK.shadowAuto(), S: window.SK.S.shadows }));
await page.waitForTimeout(3000); await page.screenshot({ path: path.join(OUT, '03-shadows-back.png') });
check('on time again: the shadows come back', back && D.S === 1, JSON.stringify(D));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
