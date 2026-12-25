// todo (smarter people: routines by the hour, 0.16.10): the café terraces' share, the walking pace and how busy the streets are
// follow the hour (morning rush, afternoon terraces, empty nights), and passers-by go into the open places they pass (a café by
// day). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/routine.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.world.noTraffic = true; });
const at = (min) => page.evaluate(async (min) => { const K = window.SK; K.setClock(min); K.routines(); await new Promise(r => setTimeout(r, 1500)); return { seat: K.crowd.seatP, pace: K.crowd.pace, density: +K.crowd.density.toFixed(2) }; }, min);
const morning = await at(8 * 60), afternoon = await at(17 * 60), night = await at(3 * 60);
console.log('      8:00 ' + JSON.stringify(morning) + '  17:00 ' + JSON.stringify(afternoon) + '  3:00 ' + JSON.stringify(night));
check('the hour: terraces, pace, streets', afternoon.seat > morning.seat && morning.seat > night.seat && morning.pace > afternoon.pace && night.density < afternoon.density * 0.6, 'terraces ' + [morning.seat, afternoon.seat, night.seat].join(' / ') + ', pace ' + [morning.pace, afternoon.pace].join(' / ') + ', busy ' + [morning.density, afternoon.density, night.density].join(' / '));
// people go into an open place they pass: a door put on the busiest pavement near him (the start: Boulevard Pasteur)
const cafe = 'a door on the pavement';
await page.evaluate(() => { const K = window.SK; K.setClock(11 * 60); K.routines();
    const L = K.crowd.list.filter(P => P.on && !P.stand && !P.seatArr && !P.lead && P.road >= 0);
    const P = L.sort((a, b) => Math.hypot(a.x - K.player.x, a.z - K.player.z) - Math.hypot(b.x - K.player.x, b.z - K.player.z))[0];
    const hx = Math.sin(P.h), hz = Math.cos(P.h); K.crowd.doorsHold = true; K.crowd.doors[0] = P.x + hx * 10 + hz * 1.5; K.crowd.doors[1] = P.z + hz * 10 - hx * 1.5; K.crowd.doorN = 1; K.crowd.social.entered = 0;
    for (const Q of K.crowd.list) if (Q.on) Q.socT = 0; });
let goingShot = false;
for (let k = 0; k < 20; k++) { await page.waitForTimeout(3000);
    const g = await page.evaluate(() => window.SK.crowd.list.some(P => P.on && P.goIn));
    if (k % 6 === 0) console.log('      ' + await page.evaluate(() => { const K = window.SK, D = K.crowd.doors, L = K.crowd.list.filter(P => P.on && !P.stand && !P.seatArr); const ds = L.map(P => Math.hypot(P.x - D[0], P.z - D[1])); return 'walkers ' + L.length + ', nearest to the door ' + Math.round(Math.min(...ds)) + ' m, socT<=0: ' + L.filter(P => P.socT <= 0).length + ', lead: ' + L.filter(P => P.lead).length; }));
    if (g && !goingShot) { await page.screenshot({ path: path.join(OUT, '01-going-in.png') }); goingShot = true; } }
const ent = await page.evaluate(() => ({ entered: window.SK.crowd.social.entered, doors: window.SK.crowd.doorN })); await page.evaluate(() => { window.SK.crowd.doorsHold = false; });
check('passers-by go into the café', ent.entered > 0 && ent.doors > 0, JSON.stringify(ent) + ' (' + cafe + ')');
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
