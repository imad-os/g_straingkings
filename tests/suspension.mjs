// 0.16.32: the sprung body. His car: nose down braking, tail down pulling away, rolled out in a bend, settles after; traffic near: moving bodies; the drive unchanged; pictures braking with and without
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
const { page, ctx } = await open('dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound');
await page.waitForTimeout(3000);
await page.waitForFunction(() => !window.SK.LOAD || !window.SK.LOAD.on, null, { polling: 1000, timeout: 120000 }).catch(() => {});
// in a C3 on the street he stands by, along it
await page.evaluate(() => { const K = window.SK, x = K.player.x, z = K.player.z; K.drv(x, z, K.player.h, [0.93, 0.93, 0.92, 0]); });
await page.waitForTimeout(2500);
const sample = async (key, ms) => {
    if (key) await page.keyboard.down(key);
    const out = { p: [], r: [], h: [], v: [] }, t0 = Date.now();
    while (Date.now() - t0 < ms) { const s = await page.evaluate(() => { const K = window.SK, n = K.susNow(); return [n[0], n[1], n[2], K.drive.veh.fwdSpeed]; }); out.p.push(s[0]); out.r.push(s[1]); out.h.push(s[2]); out.v.push(s[3]); await page.waitForTimeout(120); }
    if (key) await page.keyboard.up(key);
    return out;
};
const deg = (a) => (a * 180 / Math.PI).toFixed(2);
const acc = await sample('ArrowUp', 5000);
const minP = Math.min(...acc.p);
check('pulling away: the tail squats (nose up)', minP < -0.004, 'pitch min ' + deg(minP) + '°, speed ' + acc.v[acc.v.length - 1].toFixed(1) + ' m/s');
// braking: the nose dives; a picture at the deepest moment
await page.keyboard.down('ArrowDown');
let maxP = 0; const t0 = Date.now();
while (Date.now() - t0 < 2500) { const p = await page.evaluate(() => window.SK.susNow()[0]); if (p > maxP) maxP = p; if (p > 0.02) break; await page.waitForTimeout(60); }
await page.evaluate(() => { const K = window.SK; K.hold(true); const v = K.drive.veh, R = v.R; K.eye[0] = v.px + R[0] * 6.5 + R[6] * 0.5; K.eye[1] = v.py + 0.6; K.eye[2] = v.pz + R[2] * 6.5 + R[8] * 0.5; K.look[0] = v.px; K.look[1] = v.py; K.look[2] = v.pz; });
await page.waitForTimeout(1500); await shot(page, 'brake-on.png');
await page.evaluate(() => { window.SK.SUS.on = false; }); await page.waitForTimeout(1500); await shot(page, 'brake-off.png');
await page.evaluate(() => { const K = window.SK; K.SUS.on = true; K.hold(false); });
await page.keyboard.up('ArrowDown');
check('braking: the nose dives', maxP > 0.01, 'pitch max ' + deg(maxP) + '°');
// a bend: roll
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2500);
const bend = await sample('ArrowLeft', 2500);
await page.keyboard.up('ArrowUp');
const maxR = Math.max(...bend.r.map(Math.abs));
check('a bend: the body rolls out', maxR > 0.008, 'roll max ' + deg(maxR) + '°');
// stopped: it settles
await page.keyboard.down('ArrowDown'); await page.waitForTimeout(3500); await page.keyboard.up('ArrowDown'); await page.waitForTimeout(4000);
const rest = await page.evaluate(() => window.SK.susNow());
check('stopped: it settles level', Math.abs(rest[0]) < 0.007 && Math.abs(rest[1]) < 0.007, rest.map(deg).join(' / '));
// traffic near: bodies move on their springs, none folded
const tm = await page.evaluate(async () => { const K = window.SK, S = K.susMoving.s, p = K.susMoving.p; let mp = 0, mr = 0, n = 0; for (let k = 0; k < 50; k++) { await new Promise(r => setTimeout(r, 100)); for (let i = 0; i < 48; i++) { if (p[i * 8 + 6] < 1) continue; n++; mp = Math.max(mp, Math.abs(S[i * 6])); mr = Math.max(mr, Math.abs(S[i * 6 + 2])); } } return { mp, mr, n }; });
check('traffic near: bodies on their springs, never folded', tm.n > 0 && (tm.mp > 0.002 || tm.mr > 0.002) && tm.mp < 0.076 && tm.mr < 0.076, 'pitch ' + deg(tm.mp) + '°, roll ' + deg(tm.mr) + '° (' + tm.n + ' samples)');
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
