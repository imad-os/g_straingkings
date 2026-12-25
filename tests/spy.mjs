// 0.37.0 spy contracts: taken at a drone shop's counter (needs the vehicle, one at a time, cancel), each done with its vehicle:
// film the meeting, tail the man in red, photograph three sites, record beside two men; too near / seen by the lookout: lost.
//   SDK=/path/to/mypc-sdk.js node tests/spy.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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

await page.goto(URL0 + '&fresh&rcshop');
await ready();
await page.evaluate(() => window.SK.setClock(12 * 60));
const T = () => text('#hud .toast');
const obj = () => page.evaluate(() => document.querySelector('#hud').innerText.replace(/\s+/g, ' '));
const S = () => page.evaluate(() => { const K = window.SK, s = K.spy; return { kind: K.jobs.kind, m: s.m, p: +s.p.toFixed(2), sus: +s.sus.toFixed(2), got: s.got, lost: +s.lost.toFixed(1), watch: s.watching, walk: +s.walk.toFixed(1), i: s.i, n: s.n, x: Math.round(s.x), z: Math.round(s.z), money: Math.round(K.game.money), men: [s.A, s.B, s.L].filter(a => a && a.on).length }; });
// the shop's counter
const counter = async () => {
    await page.evaluate(() => { const K = window.SK, S = K.shopList.find(q => q.id === 'drones1'); K.clearAgents(); K.walkTo(S.px, S.pz, S.h); }); await settle(); await page.waitForTimeout(1500);
    await page.evaluate(() => { const K = window.SK, S = K.shopList.find(q => q.id === 'drones1'); K.walkTo(S.px, S.pz, S.h); }); await settle(); await press(0); await page.waitForTimeout(2500);
    await page.evaluate(() => { const K = window.SK, c = K.club; K.walkTo(c.ox + c.zx * 3.2, c.oz + c.zz * 3.2, c.h); }); await page.waitForTimeout(1200); await press(0); await page.waitForTimeout(1200);
};
const rows = () => page.evaluate(() => Array.from(document.querySelectorAll('.gm-item')).filter(e => e.offsetParent).map(e => e.textContent));
await counter();
let r = await rows(); check('counter: three vehicles, four jobs', r.length === 7 && /meeting.*Needs: Quadcopter/.test(r[3]), r.join(' | ')); await shot('counter');
await press(1); await page.evaluate(() => { const K = window.SK; K.leaveClub(); for (const k of [0, 1, 2]) K.shops.owned['rc' + k] = true; }); await settle();
await counter(); r = await rows(); check('with them: the pay', /7.?500 DH/.test(r[3]) && /11.?000 DH/.test(r[4]) && /9.?000 DH/.test(r[5]) && /9.?500 DH/.test(r[6]), r.slice(3).join(' | ')); await shot('counter-pay');
for (let i = 0; i < 3; i++) await press(13);
await press(0); await page.waitForTimeout(1500);
let s = await S(); check('taken: out of the shop, a spot', s.kind === 'spy' && s.m === 0 && !(await page.evaluate(() => window.SK.room.on)), JSON.stringify(s) + ' ' + await T());
check('the objective says what to take', /launch the Quadcopter/.test(await obj())); await shot('go');
await counter(); r = await rows(); check('taken: the row cancels, others busy', /Taken: cancel/.test(r[3]) && !/DH/.test(r[4]), r.slice(3).join(' | '));
for (let i = 0; i < 3; i++) await press(13);
await press(0); await page.waitForTimeout(800); s = await S(); check('cancelled', !s.kind && s.m < 0, JSON.stringify(s)); await press(1); await page.evaluate(() => window.SK.leaveClub()); await settle();
// each job: started, he launches by his car, then the vehicle is put where the work is (its signal's home moved with it)
const fly = async (m, kind) => {
    await page.evaluate((m) => { const K = window.SK; K.clearAgents(); K.startSpy(m, K.shopList.find(q => q.id === 'drones1')); K.rc.bat.fill(100); }, m);
    await beside(); await press(7); for (let i = 0; i < 3 && await page.evaluate(() => window.SK.pick.i) !== kind; i++) await press(15); await press(0); await page.waitForTimeout(900);
    return page.evaluate(() => window.SK.rc.on);
};
// the drone d m from the first man (or the spot), up m high, looking at it
const hover = (d, up) => page.evaluate(([d, up]) => { const K = window.SK, s = K.spy, o = K.rc.o, A = s.A, tx = A ? A.x : s.x, tz = A ? A.z : s.z, h = A ? s.h0 : 0;
    const x = tx - Math.sin(h) * d, z = tz - Math.cos(h) * d; K.rc.hx = x; K.rc.hz = z; o.x = x; o.z = z; o.y = K.heightAt(tx, tz) + up; o.vx = o.vy = o.vz = 0; o.ground = false; o.h = Math.atan2(tx - x, tz - z); o.q[0] = 0; o.q[1] = Math.sin(o.h / 2); o.q[2] = 0; o.q[3] = Math.cos(o.h / 2); o.camInit = false; }, [d, up]);
const until = (fn, ms) => page.waitForFunction(fn, null, { polling: 200, timeout: ms }).then(() => true, () => false);
// ---- meet
check('meet: launched', await fly(0, 0));
await hover(30, 25); await settle(); await hover(30, 25); await page.waitForTimeout(1500); await hover(24, 22); await page.waitForTimeout(2500);
s = await S(); check('meet: two men, filming', s.men === 2 && s.watch && s.p > 0.05 && s.sus === 0, JSON.stringify(s)); await shot('meet');
await hover(6, 8); await page.waitForTimeout(1500); s = await S(); check('meet: too near, noticed', s.sus > 0.1, JSON.stringify(s));
let money = s.money; await hover(24, 22); await page.evaluate(() => { window.SK.spy.p = 0.96; });
check('meet: done and paid', await until(() => window.SK.spy.m < 0, 20000) && (await S()).money === money + 7500, JSON.stringify(await S()) + ' ' + await T()); await shot('done');
await press(0); await page.waitForTimeout(700);
// ---- blown
await fly(0, 0); await hover(30, 25); await settle(); await hover(6, 8); await page.waitForTimeout(1000); await hover(6, 8);
money = (await S()).money; check('stayed too near: lost, no pay', await until(() => window.SK.spy.m < 0, 20000) && (await S()).money === money && /saw it/.test(await T()), await T());
await press(0); await page.waitForTimeout(700);
// ---- tail
check('tail: launched', await fly(1, 0));
await hover(28, 24); await settle(); await hover(28, 24); await page.waitForTimeout(1500);
const follow = async (n) => { for (let i = 0; i < n; i++) { await hover(24, 22); await page.waitForTimeout(700); if (await page.evaluate(() => window.SK.spy.m < 0)) break; } };
await follow(6); s = await S(); check('tail: he walks, followed', s.men === 1 && s.walk > 2 && s.i >= 1 && s.n > 4, JSON.stringify(s)); await shot('tail');
money = s.money; await follow(200); s = await S(); check('tail: arrived, paid', s.m < 0 && s.money === money + 11000, JSON.stringify(s) + ' ' + await T());
await press(0); await page.waitForTimeout(700);
// ---- survey
check('survey: launched', await fly(2, 1));
money = (await S()).money;
for (let k = 0; k < 3; k++) {
    await page.evaluate((k) => { const K = window.SK, s = K.spy, o = K.rc.o, x = s.pts[k * 2], z = s.pts[k * 2 + 1]; K.rc.hx = x; K.rc.hz = z; o.x = x; o.z = z; o.y = K.heightAt(x, z) + 40; o.camInit = false; }, k);
    await page.waitForTimeout(700); if (k === 1) await shot('survey');
}
s = await S(); check('survey: three, paid', s.m < 0 && s.money === money + 9000, JSON.stringify(s) + ' ' + await T());
await press(0); await page.waitForTimeout(700);
// ---- ear
check('ear: launched', await fly(3, 2));
// the car put dm m to the side of the two men's middle (away from the lookout), still
const park = (dm) => page.evaluate((dm) => { const K = window.SK, s = K.spy, o = K.rc.o, mx = s.A ? (s.A.x + s.B.x) / 2 : s.x, mz = s.A ? (s.A.z + s.B.z) / 2 : s.z, f = Math.sin(s.h0), c = Math.cos(s.h0);
    const x = mx + f * dm, z = mz + c * dm; K.rc.hx = x; K.rc.hz = z; o.x = x; o.z = z; o.y = K.heightAt(x, z); o.v = 0; o.vx = o.vy = o.vz = 0; o.camInit = false; }, dm);
await park(30); await settle(); await park(30); await page.waitForTimeout(1500);
s = await S(); check('ear: three men', s.men === 3, JSON.stringify(s)); await shot('ear-far');
await page.evaluate(() => { const K = window.SK, s = K.spy, L = s.L, o = K.rc.o; K.rc.hx = o.x = L.x + Math.sin(s.h0) * 4; K.rc.hz = o.z = L.z + Math.cos(s.h0) * 4; o.y = K.heightAt(o.x, o.z); o.v = 0; });
check('ear: the lookout sees it', await until(() => window.SK.spy.sus > 0.15, 14000), JSON.stringify(await S())); await shot('ear-seen');
await park(2.2); await page.waitForTimeout(2500); s = await S(); check('ear: recording beside them', s.p > 0.05, JSON.stringify(s)); await shot('ear');
money = s.money; await page.evaluate(() => { window.SK.spy.p = 0.97; window.SK.spy.sus = 0; });
check('ear: done and paid', await until(() => window.SK.spy.m < 0, 20000) && (await S()).money === money + 9500, JSON.stringify(await S()) + ' ' + await T());
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
