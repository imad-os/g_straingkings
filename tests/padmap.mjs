// The default controller mapping (0.51.0, the owner's own): a fresh profile has it, an old saved mapping is kept, Settings > Controls >
// Default buttons gives it back. Screenshot of the Controls screen. Must print "all passed".
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/padmap.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(30) + ' ' + (info || '')); if (!ok) fails++; }
const FOOT = '0,10,3,6,7,14,15,8,-1,-1,-1,-1,1,11,13,12,-1,2', DRIVE = '7,6,1,0,-1,-1,3,10,8,2,5,-1,-1,4,11,-1,13,12,-1,14';   // (the last: change seats, 0.65.0)
const OLD_F = [0, 10, 3, 6, 7, 4, 5, 8, -1, -1, -1, -1, 1, 12, 13, 14, 15, 2], OLD_D = [7, 6, 1, 0, -1, -1, 3, 10, 8, 2, 5, 13, 12, 4, 14, -1, 11, 15, -1];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errs = []; page.on('pageerror', e => errs.push(e.message));
const url = `http://localhost:${server.address().port}/index.html?dev&gfx=2&res=5&tod=1&nosound`;
const ready = async () => { await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500); };
const state = () => page.evaluate(() => ({ f: Array.from(window.SK.ctl.b[0]).join(','), d: Array.from(window.SK.ctl.b[1]).join(','), p: Array.from(window.SK.ctl.b[2]).join(','), xc: window.SK.ctl.xcol, saved: MyPC.load('pad', null) }));
await page.goto(url); await ready();
let s = await state();
check('fresh: foot', s.f === FOOT, s.f); check('fresh: driving', s.d === DRIVE, s.d); check('fresh: officer + green crosshair', s.p === '15,10' && s.xc === 1, s.p + ' xc ' + s.xc);
// no two actions on one button inside a set
const dup = (l) => { const u = l.split(',').filter(x => x !== '-1'); return u.length !== new Set(u).size; };
check('no conflicts', !dup(s.f) && !dup(s.d));
// an old saved mapping (the former defaults, white crosshair) is kept
await page.evaluate(([f, d]) => MyPC.save('pad', { v: 1, f, d, p: [15, 10], iy: 1, cs: 3, as: 7, xc: 0, xs: 2 }), [OLD_F, OLD_D]);
await page.reload(); await ready();
s = await state();
check('old save kept', s.f === OLD_F.join(',') && s.d === OLD_D.join(',') + ',-1' && s.xc === 0, s.f + ' | ' + s.d + ' xc ' + s.xc);
// Settings > Controls > Default buttons
await page.evaluate(() => window.SK.menuGo('controls')); await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, 'padmap-old.png') });
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(400);   // (the list wraps: the last row is the reset)
const foc = await page.evaluate(() => (document.querySelector('.gm-list .f') || {}).textContent || '');
check('reset row focused', /Reset controls|Default buttons/i.test(foc), foc);
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
if (await page.evaluate(() => /Reset controls|Default buttons/i.test((document.querySelector('.gm-list .f') || {}).textContent || ''))) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }   // (a confirmation)
s = await state();
check('reset: foot + driving', s.f === FOOT && s.d === DRIVE, s.f + ' | ' + s.d);
check('reset: saved too', s.saved && s.saved.f.join(',') === FOOT && s.saved.xc === 1 && s.saved.iy === 0 && s.saved.cs === 2 && s.saved.as === 5, JSON.stringify(s.saved));
await page.screenshot({ path: path.join(OUT, 'padmap-reset.png') });
check('no page errors', errs.length === 0, errs.join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
