// 0.13.1 (owner: "the steering by the stick's angle: a little = a slight curve, all the way = a circle"): on a scooter and in a
// car at a steady speed on an empty open road, the stick held at 10 %, 50 % and 100 %: the turn grows with the stick (10 %
// about a tenth of full), on two wheels too (before, the grip capped it past ~5 %).
//   SDK=/path/to/mypc-sdk.js node tests/steer.mjs <out folder>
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
async function open(locale, q, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const ph = (page) => page.evaluate(() => { const K = window.SK, n = K.nav; return { open: K.phone.open, nav: n.on, name: n.name, rn: n.rn, walk: n.walk, left: Math.round(n.left), eta: Math.round(n.eta), turn: n.turn, off: Math.round(n.off), ver: n.ver,
    title: (document.querySelector('.ph-head b') || {}).textContent, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '',
    banner: document.querySelector('.ph-nav') && document.querySelector('.ph-nav').style.display !== 'none' ? document.querySelector('.ph-nav').textContent : '', note: (document.querySelector('.ph-note') || {}).textContent || '' }; });
async function pickRow(page, re, max) { for (let i = 0; i < (max || 20); i++) { const s = await ph(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 400; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }



async function rate(page, style, frac, speed) {
    await page.evaluate(([style]) => { const K = window.SK, x = 980, z = 256, h = Math.atan2(142, 90);
        for (const m of K.world.cars.moving) { m.far = true; m.x = 1e9; } K.world.noTraffic = true;
        if (K.drive.on) K.getOut && 0; K.walkTo(x, z, h); K.ride(style); }, [style]);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 60000 }).catch(() => {});
    const a = frac ? 0.12 + 0.88 * frac : 0;
    await page.evaluate((a) => { window.__pad.axes = [a, 0, 0, 0]; window.__pad.timestamp++; }, a);
    const yaw = () => page.evaluate((sp) => { const v = window.SK.drive.veh, h = v.bike ? v.yawA : Math.atan2(v.R[6], v.R[8]), f = v.bike ? 1 : 1; const hx = Math.sin(h), hz = Math.cos(h); v.vx = hx * sp; v.vz = hz * sp; return h; }, speed);
    const head = () => page.evaluate(() => { const v = window.SK.drive.veh; return v.bike ? v.yawA : Math.atan2(v.R[6], v.R[8]); });
    await yaw(); await page.waitForTimeout(700); await yaw();             // (up to speed once, then free: the tyres' slip builds as on the road)
    const t0 = Date.now(), y0 = await head(); let y1 = y0, prev = y0, acc = 0;
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(150); y1 = await head(); let d = y1 - prev; d -= Math.round(d / 6.2832) * 6.2832; acc += d; prev = y1; }
    const wt = await page.evaluate(() => window.SK.world.time);
    await page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
    return Math.abs(acc) / ((Date.now() - t0) / 1000);
}
{
    const { page, ctx } = await open('en-US', '', true);
    for (const [style, sp] of [['scooter', 12], ['hatch', 12]]) {
        await rate(page, style, 0, sp);                                   // (a first run: on the vehicle, the place loaded)
        const r = []; for (const f of [0.1, 0.5, 1]) r.push(await rate(page, style, f, sp));
        const k1 = r[0] / r[2], k5 = r[1] / r[2], bike = style === 'scooter';
        check(style + ': turn grows with the stick', r[0] > 0.005 && k1 < 0.3 && r[1] > r[0] * 2 && r[2] > r[1] && (!bike || (k5 > 0.35 && k5 < 0.7)), '10 % ' + r[0].toFixed(3) + ', 50 % ' + r[1].toFixed(3) + ', 100 % ' + r[2].toFixed(3) + ' rad/s (10 % = ' + (k1 * 100).toFixed(0) + ' % of full, 50 % = ' + (k5 * 100).toFixed(0) + ' %)');
    }
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
