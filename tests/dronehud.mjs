// 0.35.0 the drone's screen (battery, signal, range, speed, height), warnings near the limit and on a low battery, the drone,
// him and the range ring on both maps, flat battery: it comes down.
//   SDK=/path/to/mypc-sdk.js node tests/dronehud.mjs <out folder>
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
const ONLY = (process.env.ONLY || '19,30,29,33').split(',').map(Number);
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(40) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
const URL0 = `http://localhost:${server.address().port}/index.html?dev&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`;
const ready = async () => { await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on && window.SK.story.data, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500); await settle(); };
const frames = (n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(3)]); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(500); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {}); await page.waitForTimeout(800); };
const axes = (a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const hold = async (a, ms) => { await axes(a); await page.waitForTimeout(ms); await axes([0, 0, 0, 0]); };
const own = () => page.evaluate(() => { const c = window.SK.world.cars.left.find(q => q.own); return c ? { x: +c.x.toFixed(1), z: +c.z.toFixed(1), h: +c.h.toFixed(2), hp: Math.round(c.hp), style: c.style } : null; });
const R = () => page.evaluate(() => { const K = window.SK, r = K.rc, o = r.o; return { on: r.on, kind: r.kind, cam: K.cam(), x: +o.x.toFixed(1), z: +o.z.toFixed(1), h: +(o.y - K.heightAt(o.x, o.z)).toFixed(1), v: +o.v.toFixed(1), man: o.manual, d: Math.round(r.d), air: K.airKind(), px: +K.player.x.toFixed(1), pz: +K.player.z.toFixed(1), pon: K.player.on }; });
const prompt = () => page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
const jump = async (x, z) => { await page.evaluate(([x, z]) => { const K = window.SK, o = new Float32Array(4); if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.walkTo(x, z, 0); }, [x, z]); await settle(); };
const text = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.textContent : ''; }, sel);
// beside the car (2.2 m off its side), facing along the street
const beside = async (side) => { await page.evaluate((side) => { const K = window.SK, c = K.world.cars.left.find(q => q.own); K.clearAgents(); K.walkTo(c.x + Math.cos(c.h) * side, c.z - Math.sin(c.h) * side, c.h); }, side || 2.4); await settle(); };
const launch = async (kind) => { await press(7); const open = await page.evaluate(() => window.SK.pick.open); for (let i = 0; i < 3 && await page.evaluate(() => window.SK.pick.i) !== kind; i++) await press(15); await press(0); await page.waitForTimeout(600); return open; };

await page.goto(URL0 + '&fresh');
await ready();
await page.evaluate(() => window.SK.setClock(12 * 60));
const H = () => page.evaluate(() => { const K = window.SK, r = document.querySelector('.rh'), w = document.querySelector('.rh-warn'); return { on: K.rc.on, shown: !!r && getComputedStyle(r).display !== 'none', text: r ? Array.from(r.querySelectorAll('.rh-row')).filter(e => e.style.display !== 'none').map(e => e.querySelector('span').textContent + ' ' + e.querySelector('b').textContent).join(' | ') : '',
    warn: w && getComputedStyle(w).display !== 'none' ? w.textContent : '', bad: !!w && w.classList.contains('bad'), bat: +K.rc.bat[K.rc.kind].toFixed(1), d: Math.round(K.rc.d) }; });
// the drone moved to share of its range, east of him, 30 m up
const put = (share, up) => page.evaluate(([share, up]) => { const K = window.SK, r = K.rc, R = [500, 700, 220][r.kind]; r.o.x = r.hx + R * share; r.o.z = r.hz; r.o.y = K.heightAt(r.o.x, r.o.z) + up; r.o.vx = r.o.vy = r.o.vz = 0; r.o.ground = false; r.o.camInit = false; }, [share, up]);
await beside(); await launch(0); await hold([0, -1, 0, 0], 1500); await page.waitForTimeout(800);
let h = await H(); check('the drone screen: all five', h.shown && /Battery \d+%/.test(h.text) && /Signal 100%/.test(h.text) && /Range \d+ \/ 500 m/.test(h.text) && /Speed \d+ km\/h/.test(h.text) && /Height \d+ m/.test(h.text) && !h.warn, JSON.stringify(h)); await shot('hud');
check('the battery drains', h.bat < 99.8, String(h.bat));
await put(0.45, 45); await settle(); await page.waitForTimeout(600); h = await H(); await shot('map-mid'); check('mid range: no warning', !h.warn, JSON.stringify(h));
await put(0.84, 45); await settle(); await page.waitForTimeout(600); h = await H(); await shot('warn-far'); check('84 %: turn back', /turn back/.test(h.warn) && !h.bad, JSON.stringify(h));
await put(0.95, 45); await page.waitForTimeout(900); h = await H(); await shot('warn-edge'); check('95 %: signal almost lost', /almost lost/.test(h.warn) && h.bad, JSON.stringify(h));
await page.evaluate(() => window.SK.openBigmap(true)); await page.waitForTimeout(2500); await shot('bigmap'); await page.evaluate(() => window.SK.openBigmap(false)); await page.waitForTimeout(400);
await put(0.1, 25); await settle(); await page.evaluate(() => { window.SK.rc.bat[0] = 20; }); await page.waitForTimeout(600); h = await H(); check('20 %: battery low', /Battery low/.test(h.warn), JSON.stringify(h));
await page.evaluate(() => { window.SK.rc.bat[0] = 8; }); await page.waitForTimeout(600); h = await H(); await shot('warn-battery'); check('8 %: land now', /land now/.test(h.warn) && h.bad, JSON.stringify(h));
await page.evaluate(() => { window.SK.rc.bat[0] = 0.01; });
await page.waitForFunction(() => !window.SK.rc.on, null, { polling: 300, timeout: 60000 }).catch(() => {}); await page.waitForTimeout(500);
h = await H(); check('flat: it comes down, screen gone', !h.on && !h.shown && !h.warn, JSON.stringify(h) + ' ' + await text('#hud .toast'));
await beside(); await press(7); check('the trunk shows the charge', /\d+%/.test(await prompt()), await prompt()); await press(0); await page.waitForTimeout(600);
check('too flat to launch', !(await H()).on, await text('#hud .toast'));
await page.waitForTimeout(9000); await press(7); await press(0); await page.waitForTimeout(800); h = await H(); check('charged a little: flies again', h.on, JSON.stringify(h));
await press(0); await page.waitForTimeout(700);
await beside(); await launch(2); h = await H(); check('the RC car: no height', h.shown && await page.evaluate(() => getComputedStyle(document.querySelector('#hud .speed')).display === 'none') && !/Height/.test(h.text) && /\/ 220 m/.test(h.text), h.text); await shot('car-hud');
await press(0); await page.waitForTimeout(700);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
