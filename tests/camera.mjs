// 0.13.1 (owner's list, Step 2): the cameras and walls. In a car with a building close behind it, the camera stays outside the
// building (pulled in before the wall) and goes back out once the car pulls away; on foot with his back to a wall, the camera
// never comes into him (a minimum distance, lifted over his shoulder; faded out only if it must come closer still).
//   SDK=/path/to/mypc-sdk.js node tests/camera.mjs <out folder>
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



// a spot: a street point with a building facade 5-9 m off its middle (x, z, the way to the facade nx, nz, its distance f)
const spot = (page) => page.evaluate(() => {
    const K = window.SK, D = K.world.cars.drive, P = K.player;
    let best = null;
    for (const r of D) { if (r.p.length < 9 || r.cls > 4) continue; for (let k = 3; k < r.p.length - 3; k += 3) {
        const x = r.p[k], z = r.p[k + 2]; if (Math.hypot(x - P.x, z - P.z) > 160) continue;
        let tx = r.p[k + 3] - r.p[k - 3], tz = r.p[k + 5] - r.p[k - 1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        for (const s of [1, -1]) { const nx = -tz * s, nz = tx * s, y = K.heightAt(x, z) + 2;
            for (let f = 4; f < 10; f += 0.5) if (K.inBuilding(x + nx * f, y, z + nz * f)) { if (f >= 5.5 && f <= 9 && !best) best = { x, z, nx, nz, f }; break; } }
        if (best) return best; } }
    return best; });
{
    const { page, ctx } = await open('en-US', '', true);
    const S = await spot(page);
    check('a spot by a wall', !!S, JSON.stringify(S));
    // the car's back to the facade, 2.6 m from it: its usual 6 m camera would be inside the building
    await page.evaluate((S) => { const K = window.SK, x = S.x + S.nx * (S.f - 2.6), z = S.z + S.nz * (S.f - 2.6); K.drv(x, z, Math.atan2(-S.nx, -S.nz), null, true); }, S);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    let inside = 0, n = 0, dmin = 99;
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); const r = await page.evaluate(() => { const K = window.SK, e = K.eye, v = K.drive.veh; return { in: K.inBuilding(e[0], e[1], e[2]), d: Math.hypot(e[0] - v.px, e[2] - v.pz) }; }); n++; if (r.in) inside++; dmin = Math.min(dmin, r.d); }
    await shot(page, '01-car-wall');
    check('car: camera outside the building', inside === 0, inside + ' of ' + n + ' frames inside, camera ' + dmin.toFixed(1) + ' m from the car');
    // drive off: the camera goes back out
    await page.evaluate(() => { const K = window.SK; K.cruise && K.cruise(9); });
    await page.waitForTimeout(3500);
    const far = await page.evaluate(() => { const K = window.SK, e = K.eye, v = K.drive.veh; K.cruise && K.cruise(0); return Math.hypot(e[0] - v.px, e[2] - v.pz); });
    await shot(page, '02-car-away');
    check('car: back out when clear', far > 4.5, far.toFixed(1) + ' m');
    // on foot, his back to the wall: the camera never in him
    await page.evaluate((S) => { const K = window.SK, x = S.x + S.nx * (S.f - 0.7), z = S.z + S.nz * (S.f - 0.7); K.walkTo(x, z, Math.atan2(-S.nx, -S.nz)); }, S);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const f = await page.evaluate(() => { const K = window.SK, e = K.eye, p = K.player, hx = p.x, hy = p.y + 1.55, hz = p.z; return { d: Math.hypot(e[0] - hx, e[1] - hy, e[2] - hz), drawn: p.P.on && !p.P.hideCam, hide: !!p.P.hideCam, in: K.inBuilding(e[0], e[1], e[2]) }; });
    await shot(page, '03-foot-wall');
    await page.evaluate(() => { const K = window.SK, p = K.player; K.hold(true); K.eye[0] = p.x + Math.sin(p.h) * 3; K.eye[1] = p.y + 1.8; K.eye[2] = p.z + Math.cos(p.h) * 3; K.look[0] = p.x; K.look[1] = p.y + 1; K.look[2] = p.z; });
    await page.waitForTimeout(800); await shot(page, '04-foot-front'); await page.evaluate(() => window.SK.hold(false));
    check('foot: camera not in him', (f.d >= 0.75 || f.hide) && !f.in, JSON.stringify(f));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
