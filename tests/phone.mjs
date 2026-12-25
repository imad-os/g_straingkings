// 0.10.0: the phone, stage A (docs/phone_funcs.md): opened with a controller's ◀, the home screen, Maps (a destination from
// the lists: a real street route on foot, the turn banner, the minimap; strayed: found again; in a car: one-way streets kept;
// arrived: a notification), a waypoint from the city map, saved destinations in the save, Weather (its forecast from the
// weather set), Settings (keep the game running off: the world waits), the remote's way in (Pause menu > Phone), Arabic.
//   SDK=/path/to/mypc-sdk.js node tests/phone.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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

// ---------------------------------------------------------------- a controller: ◀ opens it
{
    const { page, ctx } = await open('en-US', '', true);
    // the turn's side on a made-up L: heading +z, then toward -x (the screen's right of a way f is (-fz, fx))
    const lr = await page.evaluate(() => { const K = window.SK, n = K.nav, R = n.route; const pts = [0, 0, 0, 30, 0, 60, -30, 60, -60, 60];
        for (let i = 0; i < pts.length; i++) R[i] = pts[i]; n.rn = 5; K.navAlong(0, 5); const a = n.turn; pts[4] = 0; pts[6] = 30; pts[8] = 60;
        for (let i = 0; i < pts.length; i++) R[i] = pts[i]; K.navAlong(0, 5); const b = n.turn; n.rn = 0; return [a, b, Math.round(n.turnD)]; });
    check('turn sides', lr[0] === 1 && lr[1] === -1, 'toward -x: ' + (lr[0] > 0 ? 'right' : 'left') + ', toward +x: ' + (lr[1] > 0 ? 'right' : 'left') + ', at ' + lr[2] + ' m');
    await press(page, 12); await page.waitForTimeout(500);   // (0.51.0: the phone is on ▲)
    let s = await ph(page);
    check('▲ opens the phone', s.open, '');
    await shot(page, 'home');
    await press(page, 0); await page.waitForTimeout(400); s = await ph(page);
    check('A opens Maps', s.title === 'Maps', s.title + ' · rows ' + s.rows.slice(0, 4).join(' | '));
    await shot(page, 'maps');
    // a destination from Districts and landmarks: the nearest one more than 300 m away
    check('Maps lists', await pickRow(page, /Districts/), s.rows.join(' | '));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(400);
    await shot(page, 'places');
    s = await ph(page);
    let r = await page.evaluate(() => { const rows = document.querySelectorAll('.ph-row'); for (let i = 0; i < rows.length; i++) { const em = rows[i].querySelector('em'); if (em && /km/.test(em.textContent)) return i; } return -1; });
    for (let i = 0; i < r; i++) await page.evaluate(() => window.SK.phoneInput('down'));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await simWait(page, 0.8); await page.waitForTimeout(600);
    s = await ph(page);
    check('destination set, a walking route', s.nav && s.rn > 1 && s.walk, s.name + ' · ' + s.rn + ' points, ' + s.left + ' m, ' + s.eta + ' s');
    await shot(page, 'maps-route');
    await press(page, 1); await press(page, 1); await press(page, 1); await page.waitForTimeout(800); s = await ph(page);
    check('B closes it', !s.open, '');
    check('the turn banner', /m/.test(s.banner), s.banner);
    await shot(page, 'route-foot');
    // strayed: 80 m off the line -> found again
    const v0 = s.ver;
    await page.evaluate(() => { const K = window.SK, p = K.player, R = K.nav.route, o = [0, 0, 0]; let x = R[2] + 70, z = R[3] + 70; if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.placePlayer(x, z, p.h); });
    await simWait(page, 1.5); s = await ph(page);
    await simWait(page, 2); const s2 = await ph(page);
    check('strayed: the route found again', s.ver > v0 && s2.ver === s.ver, 'found again (' + s.rn + ' points, starts ' + s.off + ' m away on the nearest street), then steady');
    // in a car: a driving route
    await page.evaluate(() => { const K = window.SK, p = K.player; K.drv(p.x, p.z, p.h, null); });
    await simWait(page, 1.5); s = await ph(page);
    check('in a car: a driving route', s.nav && !s.walk && s.rn > 1, s.rn + ' points, ' + s.left + ' m');
    await shot(page, 'route-car');
    // arrived
    await page.evaluate(() => { const K = window.SK; K.getOut && K.getOut(); });
    await simWait(page, 2);
    await page.evaluate(() => { const K = window.SK, n = K.nav; K.placePlayer(n.tx + 3, n.tz + 3, 0); });
    await simWait(page, 1); await page.waitForTimeout(500); s = await ph(page);
    check('arrived: off, a notification', !s.nav && /arrived/i.test(s.note), s.note);
    await shot(page, 'arrived');
    // a waypoint from the city map: A under the crosshair
    await page.evaluate(() => { const K = window.SK; K.openBigmap(true, 'pick'); });
    await page.waitForTimeout(500); await page.evaluate(() => { window.SK.bigmapInput('right'); window.SK.bigmapInput('down'); }); await page.waitForTimeout(300); await press(page, 0); await page.waitForTimeout(500);
    s = await ph(page);
    check('a waypoint from the city map', s.nav && s.name.length > 0, s.name + ' · ' + s.left + ' m');
    await page.evaluate(() => { const K = window.SK, p = K.player; K.navSet('pin', 'pin', 'Test', p.x + 600, p.z + 400); });
    await simWait(page, 1);
    await page.evaluate(() => window.SK.openBigmap(true)); await page.waitForTimeout(600); await shot(page, 'citymap-route'); await page.evaluate(() => window.SK.openBigmap(false));
    // saved destinations go into the save
    await page.evaluate(() => { const K = window.SK; K.openPhone(true); }); await page.waitForTimeout(300);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    await pickRow(page, /Save this/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    const saved = await page.evaluate(() => { const o = MyPC.load('phone', null); return o && o.g && o.g.s ? o.g.s.map(d => d.n).join(',') : ''; });
    check('saved destination in the save', /Test/.test(saved), saved);
    // Weather
    await page.evaluate(() => { window.SK.phoneInput('cancel'); }); await page.waitForTimeout(300);
    await page.evaluate(() => { window.SK.phoneInput('right'); window.SK.phoneInput('confirm'); }); await page.waitForTimeout(400);
    s = await ph(page);
    check('Weather: forecast', s.title === 'Weather' && s.rows.length >= 1, s.rows.join(' | '));
    await shot(page, 'weather');
    // Settings: keep the game running off -> the world waits
    await page.evaluate(() => window.SK.openAppId('settings')); await page.waitForTimeout(400);
    s = await ph(page); check('Settings', s.title === 'Settings', s.rows.join(' | '));
    await shot(page, 'settings');
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    const t0 = await page.evaluate(() => window.SK.world.time); await page.waitForTimeout(1500); const t1 = await page.evaluate(() => window.SK.world.time);
    check('keep running off: the world waits', t1 - t0 < 0.05 && !(await page.evaluate(() => window.SK.phone.keep)), 'world time +' + (t1 - t0).toFixed(2) + ' s');
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    const t2 = await page.evaluate(() => window.SK.world.time); await page.waitForTimeout(1500); const t3 = await page.evaluate(() => window.SK.world.time);
    check('keep running on: the world goes on', t3 - t2 > 0.1, 'world time +' + (t3 - t2).toFixed(2) + ' s');
    await ctx.close();
}
// ---------------------------------------------------------------- the remote: Pause menu > Phone; Arabic
{
    const { page, ctx } = await open('ar', '');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    for (let i = 0; i < 8; i++) { const f = await page.evaluate(() => (document.querySelector('.gm-list .f') || {}).textContent || ''); if (/الهاتف/.test(f)) break; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); }
    await page.keyboard.press('Enter'); await page.waitForTimeout(600);
    let s = await ph(page);
    check('remote: Pause menu > Phone', s.open, '');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    s = await ph(page);
    check('Arabic Maps', s.title === 'الخرائط', s.title + ' · ' + s.rows.slice(0, 3).join(' | '));
    await shot(page, 'ar-maps');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await shot(page, 'ar-home');
    await ctx.close();
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
