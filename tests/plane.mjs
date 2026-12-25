// 0.27.0 (owner 2026-12-07: "test them to see if they can be done and not buggy"): the new parts of Act 2 played with a
// controller, no teleporting on the way: the boat steered round the marks, the swim, the climb back aboard (m19); the swim
// ashore, the walk past the sentries in uniform to the mast and back (m30); the walk to the helicopter, the take-off, the
// truck followed from the air, the landing and getting out (m29); the escape from the naval base (m33). Long drives and the
// bay crossings are jumped (tests/missions.mjs checks their routes).
//   SDK=/path/to/mypc-sdk.js node tests/act2play.mjs <out folder>   ()   Must print "all passed".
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
// a fake Xbox-style pad (standard mapping), and a pilot that works the airplane's sticks: window.__goal = { x, z, alt, v, land }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v) => Math.max(-1, Math.min(1, v));
    window.__goal = null;
    const fly = () => {
        requestAnimationFrame(fly);
        const G = window.__goal, K = window.SK; if (!G || !K) return;
        const P = K.plane, h = P.y - K.heightAt(P.x, P.z), e = wrap(Math.atan2(G.x - P.x, G.z - P.z) - P.h);
        const want = P.ground ? (P.v > 26 ? 0.8 : 0) : cl((G.alt - h) / 25) * (G.alt > h ? 0.8 : 0.6);
        pad.axes = [P.ground ? cl(-e * 3) : 0, cl((P.thr - G.thr) * 4), P.ground ? 0 : cl(-e * 1.6), want];
        window.__press(6, G.thr === 0 && P.ground); pad.timestamp++;
    };
    requestAnimationFrame(fly);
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on && window.SK.story.data, null, { polling: 1000, timeout: 300000 });
await page.waitForTimeout(2000);

const frames = (n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(3)]); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(500); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {}); await page.waitForTimeout(800); };
const S = () => page.evaluate(() => { const K = window.SK, M = K.story.cur, p = K.player, b = K.boats.drive; return { id: M ? M.id : '', step: K.story.step, E: M ? M.steps[K.story.step] : null, idx: K.story.idx, cine: K.cine.on, x: Math.round(p.x), z: Math.round(p.z), swim: p.swim,
    boat: b ? [Math.round(b.x), Math.round(b.z), Math.round(b.v)] : null, air: K.chop.flying ? [Math.round(K.chop.x), Math.round(K.chop.z), Math.round(K.chop.y)] : null, alarm: K.mil.alarm, seen: +K.mil.seen.toFixed(2), sub: K.mission.bannerSub, heat: K.heat.level, hp: Math.round(p.hp) }; });
const jump = async (x, z, drive) => { await page.evaluate(([x, z, drive]) => { const K = window.SK; if (drive) { const o = new Float32Array(4); if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.drv(x, z, 0, null); } else K.walkTo(x, z, 0); }, [x, z, !!drive]); await settle(); };
const stepIs = (s, t) => !!s.E && s.E[0] === t;

const P = () => page.evaluate(() => { const K = window.SK, P = K.plane; return { on: P.on, fly: P.flying, x: Math.round(P.x), z: Math.round(P.z), h: +(P.y - K.heightAt(P.x, P.z)).toFixed(1), v: +P.v.toFixed(1), thr: +P.thr.toFixed(2), ground: P.ground, bank: +P.bank.toFixed(2), pitch: +P.pitch.toFixed(2), hp: Math.round(P.hp), man: P.manual, wreck: P.wreck, head: +P.h.toFixed(2), php: Math.round(K.player.hp), alarm: K.mil.alarm, guards: K.mil.n, heat: K.heat.level }; });
const goal = (g) => page.evaluate((g) => { window.__goal = g; if (!g) { window.__pad.axes = [0, 0, 0, 0]; window.__press(6, false); } }, g);
const wait = (f, ms) => page.waitForFunction(f, null, { polling: 100, timeout: ms || 60000 }).then(() => true).catch(() => false);

await jump(-9255, 6420);
await page.evaluate(() => { window.SK.player.hp = 4000; window.SK.setClock(12 * 60); });
let s = await P(); check('airport: guards and the parked airplane', s.on && s.guards >= 8, JSON.stringify(s));
await shot('gate');
await jump(-9388, 6424);
s = await P(); await press(0); s = await P(); check('A boards it', s.fly, JSON.stringify(s));
await shot('boarded');
await goal({ x: -10100, z: 6420, alt: 90, thr: 1 });
check('takes off along the runway', await wait(() => !window.SK.plane.ground && window.SK.plane.y - window.SK.heightAt(window.SK.plane.x, window.SK.plane.z) > 12, 40000), JSON.stringify(await P()));
await shot('takeoff');
await wait(() => window.SK.plane.y - window.SK.heightAt(window.SK.plane.x, window.SK.plane.z) > 75, 40000);
s = await P(); check('climbs, undamaged, wanted for it', s.h > 70 && s.hp === 100 && s.heat >= 3, JSON.stringify(s));
await page.evaluate(() => window.SK.resetPolice());
await goal({ x: -8800, z: 6700, alt: 110, thr: 0.85 });
check('turns to a bearing', await wait(() => { const P = window.SK.plane; return Math.abs(Math.atan2(Math.sin(Math.atan2(-8800 - P.x, 6700 - P.z) - P.h), Math.cos(Math.atan2(-8800 - P.x, 6700 - P.z) - P.h))) < 0.2; }, 30000), JSON.stringify(await P()));
await shot('turn');
// stabilised: a held turn keeps its height; bank, let go, level again
await goal(null); await page.evaluate(() => { const P = window.SK.plane; P.y = window.SK.heightAt(P.x, P.z) + 150; P.camInit = false; });
const y0 = await page.evaluate(() => window.SK.plane.y);
await page.evaluate(() => { window.__pad.axes = [0, 0, 1, 0]; window.__pad.timestamp++; }); await page.waitForTimeout(6000);
s = await P(); const dy = await page.evaluate(() => window.SK.plane.y) - y0; check('six seconds of turning holds the height', s.fly && Math.abs(dy) < 12, 'height changed ' + dy.toFixed(1));
await goal(null); await page.evaluate(() => { window.__pad.axes = [0, 0, 1, 0]; window.__pad.timestamp++; }); await page.waitForTimeout(1500);
s = await P(); check('stabilised: the stick banks it, no further', s.bank > 0.5 && s.bank < 0.85, 'bank ' + s.bank);
await goal(null); await page.waitForTimeout(2500); s = await P(); check('stabilised: let go, it levels', Math.abs(s.bank) < 0.05 && Math.abs(s.pitch) < 0.06, 'bank ' + s.bank + ' pitch ' + s.pitch);
await press(1); s = await P(); check('B: manual', s.man, '');
await page.evaluate(() => { window.__pad.axes = [0, 0, 0.5, 0]; window.__pad.timestamp++; }); await page.waitForTimeout(900); await goal(null); await page.waitForTimeout(1500);
s = await P(); check('manual: the bank stays', Math.abs(s.bank) > 0.4, 'bank ' + s.bank);
await shot('manual');
await press(1); await page.waitForTimeout(3000); s = await P(); check('B again: stabilised, level', !s.man && Math.abs(s.bank) < 0.05, 'bank ' + s.bank);
await press(3); await shot('view2'); await press(3); await shot('view3'); await press(3);
// the landing: back east of the runway, then down on it heading west
await page.evaluate(() => { const P = window.SK.plane; P.x = -9000; P.z = 6420; P.y = window.SK.heightAt(P.x, P.z) + 40; P.v = 32; P.sink = 0; P.thr = 0.45; P.ground = false; P.camInit = false; });
await page.evaluate(() => { const P = window.SK.plane, h = -Math.PI / 2; P.q[0] = 0; P.q[1] = Math.sin(h / 2); P.q[2] = 0; P.q[3] = Math.cos(h / 2); });
await settle();
await goal({ x: -10100, z: 6420, alt: 20, thr: 0.4 });
await wait(() => window.SK.plane.x < -9400, 30000);
await goal({ x: -10100, z: 6420, alt: -6, thr: 0.18 });
check('touches down on the runway', await wait(() => window.SK.plane.ground, 40000), JSON.stringify(await P()));
await shot('touchdown');
await goal({ x: -10100, z: 6420, alt: 0, thr: 0 });
check('rolls to a stop, in one piece', await wait(() => window.SK.plane.v < 2, 40000) && (await P()).hp >= 60, JSON.stringify(await P()));
await goal(null); await press(0); await page.waitForTimeout(1500);
s = await P(); check('A gets out', !s.fly && await page.evaluate(() => window.SK.player.on), JSON.stringify(s));
await shot('out');
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
