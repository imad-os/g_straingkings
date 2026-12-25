// 0.24.0 (owner 2026-12-05): "wait here" keeps Salma there (walking off, the car, far away and back); "see you" sends her home;
// out of the car there is one Salma, not a second one left in the seat; on a controller ZR talks (and no longer punches), ZL
// only aims, A no longer talks, Y punches; with a gun ZR fires; the street's people stand neither in walls nor in cars.
//   SDK=/path/to/mypc-sdk.js node tests/salmaorders.mjs <out folder>      Must print "all passed".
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
// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;

const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// held at least ms and 3 frames (frames are slow here: a short press can fall between two polls of the pad)
const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(ms || 150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 3); await page.waitForTimeout(200); };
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
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const until = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 60000 }).then(() => true).catch(() => false);
const last = (page) => page.evaluate(() => (window.SK.wu.th.salma || []).slice(-1).map(m => m.k)[0] || '');
const PT = (page) => page.evaluate(() => { const K = window.SK, P = K.rel.pt, A = P && P.A; return { st: P ? P.st : '', A: !!(A && A.on), d: A && A.on ? Math.round(Math.hypot(A.x - K.player.x, A.z - K.player.z) * 10) / 10 : -1, ally: K.agents.ally === A && !!A, tgt: !!(A && A.tgt), pax: !!(K.gig.pax && K.gig.pax.pt) }; });
const ask = async (page, set) => { await page.evaluate((set) => { const K = window.SK, r = K.rel; Object.assign(r, set); r.pt = null; K.askPartner(); }, set); await until(page, () => !window.SK.rel.pt || window.SK.rel.pt.st !== 'ask', 30000); return last(page); };
const { page, ctx } = await open('en-US');
await page.evaluate(() => { const K = window.SK, r = K.rel; r.met = true; r.dangerT = 1e9; r.nextMsg = 1e9; K.setClock(15 * 60); K.world.noTraffic = true; K.player.hp = 9999; K.game.money = 1000; });
await page.evaluate(() => { window.__start = [window.SK.player.x, window.SK.player.z]; });
const S = () => page.evaluate(() => { const K = window.SK, P = K.rel.pt, A = P && P.A, p = K.player; return { st: P ? P.st : '', wait: !!(P && P.wait), A: !!(A && A.on), d: A && A.on ? Math.round(Math.hypot(A.x - p.x, A.z - p.z) * 10) / 10 : -1, off: P && P.wait && A && A.on ? Math.round(Math.hypot(A.x - P.wait.x, A.z - P.wait.z) * 10) / 10 : -1, pax: !!(K.gig.pax && K.gig.pax.pt), seat: !!(K.paxP() && K.paxP().on), her: K.agents.list ? K.agents.list.filter(a => a.on && /^gf/.test(a.tag)).length : -1, on: p.on }; });
await page.evaluate(() => { const K = window.SK, r = K.rel; Object.assign(r, { stage: 3, love: 90, trust: 90, hurtDay: -9, day: 6 }); r.pt = null; K.askPartner(); });
check('she joins him', await until(page, () => window.SK.rel.pt && window.SK.rel.pt.st === 'with', 150000), JSON.stringify(await S()));
await page.waitForTimeout(2500);
const o = await page.evaluate(() => window.SK.salmaOpts({}));
check('offered: wait, let’s go, see you', o[0] === 'wait' && o.includes('on') && o[o.length - 1] === 'bye' && o.length <= 4, o.join(','));
// ------------------------------------------------ the controller: ZR talks, ZL and A do not, Y punches
await page.evaluate(() => { const K = window.SK, A = K.rel.pt.A, p = K.player; K.walkTo(A.x - 1.6, A.z, Math.PI / 2); p.camYaw = Math.PI / 2; });
await page.waitForTimeout(2500);
const talkNow = () => page.evaluate(() => { const K = window.SK; return { talk: !!K.talk.on, m: K.fighter.m ? K.fighter.m.id : '', act: K.player.act, prompt: (document.querySelector('#hud .prompt') || {}).textContent || '', shots: K.arms.shots }; });
const faceHer = () => page.evaluate(() => { const K = window.SK, A = K.rel.pt.A, p = K.player; A.x = A.px = p.x + Math.sin(p.h) * 1.6; A.z = A.pz = p.z + Math.cos(p.h) * 1.6; });
const watch = () => page.evaluate(() => { const K = window.SK; window.__hit = ''; window.__talked = false; const f = () => { if (K.fighter.m) window.__hit = K.fighter.m.id; if (K.talk.on) window.__talked = true; if (window.__w) requestAnimationFrame(f); }; window.__w = true; requestAnimationFrame(f); });
const seen = () => page.evaluate(() => { window.__w = false; return { hit: window.__hit, talked: window.__talked }; });
const tryButton = async (i, name) => { await page.evaluate(() => window.SK.talkClose()); await page.waitForTimeout(1500); await faceHer(); await page.waitForTimeout(600); await watch(); await press(page, i, 250); await page.waitForTimeout(900); const r = await seen(); if (name) await shot(page, name); return r; };
await faceHer(); await page.waitForTimeout(800); await shot(page, '01-prompt');
let pr = (await talkNow()).prompt; check('prompt: talking shows ZR (RT)', /^(ZR|RT|R2)/.test(pr) && /Salma/.test(pr), pr);
let r = await tryButton(6); check('ZL: no talking, no punch', !r.talked && !r.hit, JSON.stringify(r));
r = await tryButton(0); check('A: no talking', !r.talked && !r.hit, JSON.stringify(r));
r = await tryButton(7, '02-zr-talks'); check('ZR: talks, no punch', r.talked && !r.hit, JSON.stringify(r) + ' ' + JSON.stringify(await talkNow()));
await page.evaluate(() => window.SK.talkClose()); await page.waitForTimeout(1500);
// ------------------------------------------------ wait here
await page.evaluate(() => window.SK.salmaPick('wait')); await page.waitForTimeout(1500);
let s = await S(); const spot = await page.evaluate(() => ({ ...window.SK.rel.pt.wait }));
r = await tryButton(3); check('Y: punches', !!r.hit, JSON.stringify(r));
await page.waitForTimeout(2500);
await page.evaluate((w) => { const K = window.SK; K.walkTo(w.x + 45, w.z, K.player.h); }, spot); await page.waitForTimeout(9000);
s = await S(); check('wait: he walks off, she stays', s.wait && s.A && s.off < 2.5, JSON.stringify(s));
await page.evaluate((w) => { const K = window.SK; K.drv(w.x + 5, w.z, K.player.h); }, spot); await page.waitForTimeout(9000);
s = await S(); check('wait: his car, she stays out', s.wait && s.A && !s.pax && !s.seat && s.off < 4, JSON.stringify(s));
await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(1500);
await page.evaluate((w) => { const K = window.SK; K.walkTo(w.x + 330, w.z + 40, K.player.h); }, spot); await page.waitForTimeout(12000);
s = await S(); check('wait: far away', s.wait && s.st === 'with', JSON.stringify(s));
await page.evaluate((w) => { const K = window.SK; K.walkTo(w.x + 7, w.z, -Math.PI / 2); K.player.camYaw = -Math.PI / 2; }, spot); await page.waitForTimeout(9000); await shot(page, '03-still-waiting');
s = await S(); check('wait: back, she is there', s.wait && s.A && s.off < 2.5, JSON.stringify(s));
// ------------------------------------------------ come with me, the car, out again: one of her
await page.evaluate(() => window.SK.salmaPick('follow')); await page.waitForTimeout(5000);
s = await S(); check('come: she is with him', !s.wait && s.A && s.d < 7, JSON.stringify(s));
await page.evaluate(() => { const K = window.SK; K.drv(K.player.x, K.player.z, K.player.h); });
check('car: she gets in', await until(page, () => window.SK.gig.pax && window.SK.gig.pax.pt && window.SK.paxP() && window.SK.paxP().on, 30000), JSON.stringify(await S()));
await page.waitForTimeout(1200); await shot(page, '04-in-car');
await page.evaluate(() => window.SK.getOut()); await until(page, () => { const P = window.SK.rel.pt; return window.SK.player.on && P && P.A && P.A.on; }, 15000); await page.waitForTimeout(1500); await shot(page, '05-out-of-car');
s = await S(); check('out: no second Salma in the seat', s.A && !s.pax && !s.seat, JSON.stringify(s));
// ------------------------------------------------ see you
await page.evaluate(() => { const K = window.SK; window.__her = K.rel.pt.A; K.salmaPick('bye'); });
await until(page, () => { const K = window.SK, a = window.__her; return !a.on || Math.hypot(a.x - K.player.x, a.z - K.player.z) > 16; }, 45000); await shot(page, '06-see-you');
const g = await page.evaluate(() => { const K = window.SK, a = window.__her; return { pt: !!K.rel.pt, tag: a.on ? a.tag : 'gone', d: a.on ? Math.round(Math.hypot(a.x - K.player.x, a.z - K.player.z)) : -1 }; });
check('see you: she goes', !g.pt && (g.tag === 'gfGo' ? g.d > 15 : g.tag !== 'gfPt'), JSON.stringify(g));
// ------------------------------------------------ a gun: ZR fires, Y still strikes
await page.evaluate(() => { const K = window.SK; K.arms.have[2] = true; K.arms.cur = 2; K.arms.mag[2] = 12; K.arms.ammo[2] = 60; });
await page.waitForTimeout(800); const sh0 = (await talkNow()).shots; await press(page, 7, 700); await page.waitForTimeout(500); const sh1 = (await talkNow()).shots;
check('with a pistol: ZR fires', sh1 > sh0, sh0 + ' -> ' + sh1);
await page.evaluate(() => { window.SK.arms.cur = 0; window.SK.resetPolice(); window.SK.heatNow.level = 0; });
// ------------------------------------------------ the street's people: not in walls, not in cars
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = false; K.setClock(13 * 60); K.walkTo(window.__start[0], window.__start[1], 0); });
await page.waitForTimeout(15000);
console.log('     crowd', JSON.stringify(await page.evaluate(() => { const K = window.SK, p = K.player; return { active: K.crowd.active, on: K.crowd.list.filter(P => P.on).length, near: K.crowd.list.filter(P => P.on && Math.hypot(P.rx - p.x, P.rz - p.z) < 35).length, at: [Math.round(p.x), Math.round(p.z)] }; })));
await page.evaluate(() => {
    const K = window.SK, W = K.world; window.__c = { n: 0, wall: 0, car: 0, worst: [] };
    window.__w2 = true;
    const f = () => {
        const p = K.player, C = window.__c, cars = [];
        for (const t of W.tiles.values()) for (const c of t.parked) if (Math.hypot(c.x - p.x, c.z - p.z) < 45) cars.push(c);
        for (const L of [W.cars.moving, W.cars.left, W.cars.police]) for (const c of L) if (Math.hypot(c.x - p.x, c.z - p.z) < 45) cars.push(c);
        for (const P of K.crowd.list) {
            if (!P.on || P.down > 0 || P.free > 0 || P.seatArr || P.inRoom || Math.hypot(P.rx - p.x, P.rz - p.z) > 35) continue;
            C.n++;
            if (K.inBuilding(P.rx, p.y + 0.8, P.rz)) C.wall++;
            for (const ch of W.chunks) { let hit = false; for (let i = 0; i < ch.posts.length; i += 3) if (Math.hypot(P.rx - ch.posts[i], P.rz - ch.posts[i + 1]) < ch.posts[i + 2]) { hit = true; break; } if (hit) { C.post = (C.post || 0) + 1; break; } }
            for (const c of cars) { const ox = Math.sin(c.h), oz = Math.cos(c.h), rx = P.rx - c.x, rz = P.rz - c.z, lx = rx * oz - rz * ox, lz = rx * ox + rz * oz; if (Math.abs(lx) < 0.75 && Math.abs(lz) < 1.8) { C.car++; break; } }
        }
        if (window.__w2) setTimeout(f, 100);
    };
    f();
});
for (let k = 0; k < 4; k++) { await page.evaluate(() => { const K = window.SK, p = K.player; let B = null, bd = 1e9; for (const P of K.crowd.list) { if (!P.on || P.seatArr || P.inRoom) continue; const d = Math.hypot(P.rx - p.x, P.rz - p.z); if (d < bd) { bd = d; B = P; } } if (B) { K.walkTo(B.rx + 5, B.rz, -Math.PI / 2); p.camYaw = -Math.PI / 2; } }); await page.waitForTimeout(9000); await shot(page, '07-street-' + k); }
const c = await page.evaluate(() => { window.__w2 = false; return window.__c; });
// put someone in the middle of a parked car, and in the middle of a building: moved out of both
const put = await page.evaluate(() => {
    const K = window.SK, W = K.world, p = K.player; let car = null, bd = 1e9;
    for (const t of W.tiles.values()) for (const c of t.parked) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; car = c; } }
    const Q = { x: 0, z: 0, ox: 0, oz: 0, rx: car.x, rz: car.z }; W.solid(Q, false);
    let n = 0, out = 0;                                          // the first point inside, along 60 rays from him
    for (let a = 0; a < 6.28; a += 0.105) for (let r = 3; r < 60; r += 0.2) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!K.inBuilding(x, p.y + 0.8, z)) continue; const R = { x: 0, z: 0, ox: 0, oz: 0, rx: x, rz: z }; W.solid(R, false); n++; if (!K.inBuilding(R.rx, p.y + 0.8, R.rz)) out++; break; }
    return { car: Math.round(Math.hypot(Q.rx - car.x, Q.rz - car.z) * 100) / 100, walls: n, out };
});
check('inside a car or a wall: moved out', put.car > 0.55 && put.walls > 10 && put.out >= put.walls * 0.85, JSON.stringify(put));
// put people on the posts round him: moved off
const po = await page.evaluate(() => { const K = window.SK, W = K.world, p = K.player; let n = 0, out = 0; for (const ch of W.chunks) for (let i = 0; i < ch.posts.length; i += 3) { const x = ch.posts[i], z = ch.posts[i + 1]; if (Math.hypot(x - p.x, z - p.z) > 60) continue; const R = { x: 0, z: 0, ox: 0, oz: 0, rx: x + 0.05, rz: z }; W.solid(R, false); n++; if (Math.hypot(R.rx - x, R.rz - z) > ch.posts[i + 2] + 0.1) out++; } return { n, out }; });
check('on a pole, a trunk, a table: off', po.n > 8 && po.out >= po.n * 0.85, JSON.stringify(po));
check('people: not in posts', (c.post || 0) <= c.n * 0.004, JSON.stringify(c));
check('people: not in walls', c.n > 200 && c.wall <= c.n * 0.002, JSON.stringify(c));
check('people: not in cars', c.n > 200 && c.car <= c.n * 0.004, JSON.stringify(c));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
