// 0.16.35: the C3 from behind (the owner's photos): the rounded rear window, its seal, the spoiler and the third brake light (lit braking at night), the wiper
// WAiNK > My vehicles, seen from four sides by day and at night (its lights), driven (wheels turning), no page errors.
//   SDK=/path/to/mypc-sdk.js node tests/c3.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;

const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms || 150); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(200); };
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
async function open(q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const T0 = Date.now();
const { page, ctx } = await open('dev&fresh&nostory&gfx=' + (process.env.GFX || 3) + '&res=' + (process.env.RES || 1280) + '&tod=' + (process.env.TOD || 0) + '&weather=clear&nosound');
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
const look = (a, dist, hgt, ly, brake) => page.evaluate(([a, dist, hgt, ly, brake]) => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3' && q.own);
    c.bk = brake ? 1 : 0; c.lights = brake ? 1 : 0;
    K.hold(true); K.player.P.on = false;
    const A = c.h + a;
    K.eye[0] = c.x + Math.sin(A) * dist; K.eye[1] = c.y + hgt; K.eye[2] = c.z + Math.cos(A) * dist; K.look[0] = c.x; K.look[1] = c.y + ly; K.look[2] = c.z;
}, [a, dist, hgt, ly, brake ? 1 : 0]);
await look(Math.PI, 5.5, 1.0, 0.8); await page.waitForTimeout(8000); await shot(page, 'rear-low.png');
await look(Math.PI, 6.5, 2.2, 0.8); await page.waitForTimeout(2000); await shot(page, 'rear-game.png');
await look(Math.PI - 0.6, 5.0, 1.6, 0.9); await page.waitForTimeout(2000); await shot(page, 'rear-34.png');
await look(Math.PI, 2.6, 1.55, 1.2); await page.waitForTimeout(2000); await shot(page, 'rear-close.png');
await look(Math.PI, 6.5, 2.0, 0.8, true); await page.waitForTimeout(2000); await shot(page, 'rear-brake.png');
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
