// 0.16.30: the C3s' colour variants (body + accent: roof, mirrors, fog lamps' rings), a line-up, each up close, and the accent row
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
const { page, ctx } = await open('dev&fresh&nostory&gfx=' + (process.env.GFX || 2) + '&res=' + (process.env.RES || 5) + '&tod=0&weather=clear&nosound');
await page.waitForTimeout(100);
const n = await page.evaluate(() => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3'); K.walkTo(c.x - Math.cos(c.h) * 5, c.z + Math.sin(c.h) * 5, 0);
    return K.C3_VARS.length;
});
check('six colour variants', n === 6, n);
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
await page.waitForTimeout(4000);
const cam = (i, a, dist, hgt, along) => page.evaluate(([i, a, dist, hgt, along]) => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3' && q.own);
    if (i >= 0) c.c = K.C3_VARS[i];
    K.hold(true); K.player.P.on = false;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), cx = c.x + fx * along, cz = c.z + fz * along, A = c.h + a;
    K.eye[0] = cx + Math.sin(A) * dist; K.eye[1] = c.y + hgt; K.eye[2] = cz + Math.cos(A) * dist; K.look[0] = cx; K.look[1] = c.y + 0.6; K.look[2] = cz;
}, [i, a, dist, hgt, along || 0]);
for (let i = 0; i < n; i++) {
    await cam(i, 0.6, 5.2, 1.9); await page.waitForTimeout(1800); await shot(page, 'v' + i + '-front.png');
    await cam(i, 2.55, 5.2, 2.1); await page.waitForTimeout(1500); await shot(page, 'v' + i + '-rear.png');
    if (i < 3) { await cam(i, 0.42, 2.0, 0.55, 1.6); await page.waitForTimeout(1500); await shot(page, 'v' + i + '-fog.png'); }
}
// a line-up behind his car: the others' C3s (their middle level, as in the streets)
await page.evaluate(() => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3' && q.own), fx = Math.sin(c.h), fz = Math.cos(c.h);
    c.c = K.C3_VARS[0];
    for (let i = 1; i < 6; i++) K.world.cars.left.push({ style: 'c3', si: 10, kvx: 0, kvz: 0, kw: 0, x: c.x - fx * 4.6 * i, y: c.y, z: c.z - fz * 4.6 * i, h: c.h, c: K.C3_VARS[i], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0 });
});
await cam(-1, 1.35, 9, 4, -9); await page.waitForTimeout(2500); await shot(page, 'lineup.png');
// the accent row at a respray garage, in his C3
const acc = await page.evaluate(() => {
    const K = window.SK, c = K.world.cars.left.find(q => q.style === 'c3' && q.own); K.hold(false); K.player.P.on = true;
    K.enterCar(c.x, c.z, c.h, 'c3', [0.93, 0.93, 0.92, 0], false);
    const S = K.SHOPS.find(s => s.id === 'mourad'); K.game.money = 5000000;   /* (0.39.0: a paint job costs what one costs) */
    const rows = K.shopRows(S, ''), out = [];
    for (let i = 0; i < 9; i++) { K.useGood(S, 'accent', { save() {}, newPaint: (p) => p, loseHeat() {} }); out.push(K.drive.paint[3]); }
    K.useGood(S, 'respray', { save() {}, newPaint: () => [0.07, 0.07, 0.08], loseHeat() {} });
    return { rows, out, after: K.drive.paint, money: K.game.money };
});
check('the accent row in a C3', acc.rows.includes('accent'), acc.rows.join(','));
check('accents cycle through 8', acc.out.join(',') === '1,2,3,4,5,6,7,0,1', acc.out.join(','));
check('a respray keeps the accent', acc.after[3] === 1 && acc.after[0] === 0.07, JSON.stringify(acc.after));
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
