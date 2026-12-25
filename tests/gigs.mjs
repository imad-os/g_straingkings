// 0.12.0: the gig apps and the mini-games (src/sim/gigs.js, src/ui/minigames.js): the home screen with the new apps; Glovo
// online, an order, accepted, picked up from someone at the door, the client coming down to take it, paid; inDrive: a fare
// asked higher, the passenger walking to the car, seated beside him, driven, out and paid; Ghost: a hit, a car delivered, a
// package; Arcade: Dood Arena and Kasbah Stack played with the controller; the phone held still in his hand while he walks; Arabic.
//   SDK=/path/to/mypc-sdk.js node tests/gigs.mjs <out folder>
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


const G = (page) => page.evaluate(() => { const g = window.SK.gig, C = g.cur; return { cur: C ? C.O.kind : '', s: C ? C.s : -1, handT: C ? C.handT : 0, offers: g.offers.length, money: window.SK.game.money, obj: window.SK.mission.obj, pax: !!g.pax,
    st: JSON.parse(JSON.stringify(g.st)), A: C && C.A && C.A.on ? Math.round(Math.hypot(C.A.x - (window.SK.player.on ? window.SK.player.x : window.SK.drive.veh.px), C.A.z - (window.SK.player.on ? window.SK.player.z : window.SK.drive.veh.pz)) * 10) / 10 : -1 }; });
async function until(page, fn, sec) { for (let i = 0; i < sec * 5; i++) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(200); } return false; }
{
    const { page, ctx } = await open('en-US', '', true);
    // the home screen: the new apps
    await page.evaluate(() => window.SK.openPhone(true)); await page.waitForTimeout(700);
    const apps = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-app span')).map(e => e.textContent));
    check('home: the new apps', ['Glovo', 'inDrive', 'Ghost', 'Arcade'].every(a => apps.indexOf(a) >= 0), apps.join(', '));
    await shot(page, '01-home');
    const fit = await page.evaluate(() => { const b = document.querySelector('.ph-body').getBoundingClientRect(), d = document.querySelector('.ph-dock').getBoundingClientRect(); return d.bottom <= b.bottom + 1; });
    check('home: the dock fits', fit);
    // Glovo: online, an order
    await page.evaluate(() => window.SK.openAppId('yummo')); await page.waitForTimeout(500);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300);
    let g = await page.evaluate(() => window.SK.gig.on.yummo);
    check('yummo: online with OK', g === true);
    const O = await page.evaluate(() => { const O = window.SK.gigOffer('yummo', 'food'); return O && { ax: O.ax, az: O.az, bx: O.bx, bz: O.bz, pay: O.pay, from: O.from }; });
    check('yummo: an order comes', !!O, O ? O.from + ' · ' + O.pay + ' DH' : '');
    await page.waitForTimeout(900);
    await shot(page, '02-yummo-orders');
    const rows = await ph(page); check('yummo: the order listed', rows.rows.some(r => r === O.from), rows.rows.join(' | '));
    await pickRow(page, new RegExp(O.from.replace(/[()]/g, '.')));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(600);
    await shot(page, '03-yummo-offer');
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(600);   // Accept
    g = await G(page); check('yummo: accepted, phone shut', g.cur === 'food' && !(await page.evaluate(() => window.SK.phone.open)), g.obj);
    // (0.16.22) to the restaurant by car: park, walk into its doorway, the order brought to him there
    await page.evaluate((O) => { const K = window.SK, o = new Float32Array(4); let x = O.ax, z = O.az; if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.drv(x, z, 0, null); }, O);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    g = await G(page); check('yummo: at the shop in a car: park and walk in', g.s === 0 && /walk|Park/i.test(g.obj), g.obj);
    await page.evaluate(() => { const C = window.SK.gig.cur; window.SK.walkTo(C.door[0], C.door[1], 0); });
    let ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s >= 1, 20);
    check('yummo: in the doorway: the order is brought', ok, (await G(page)).obj);
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.handT > 0, 25);
    await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(400); await shot(page, '04-yummo-pickup'); await page.evaluate(() => window.SK.hold(false));
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 2, 20);
    check('yummo: picked up', ok, (await G(page)).obj);
    // to the client by car: waiting on the pavement; out of the car, the order handed over on foot
    const m0 = (await G(page)).money;
    await page.evaluate((O) => { const K = window.SK, o = new Float32Array(4); let x = O.bx, z = O.bz; if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.drv(x, z, 0, null); }, O);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.B && window.SK.gig.cur.B.on, 20);
    await page.waitForTimeout(1000);
    g = await G(page); check('yummo: the client waits on the pavement', ok && g.s === 2 && /Get out|hand/i.test(g.obj), g.obj);
    await page.evaluate(() => window.SK.stopWhen(() => window.SK.gig.cur && window.SK.gig.cur.handT > 0));
    await page.evaluate(() => { const C = window.SK.gig.cur, B = C.B, O = C.O; window.SK.walkTo(B.x - O.bnz * 1.3 + O.bnx * 0.3, B.z + O.bnx * 1.3 + O.bnz * 0.3, Math.atan2(O.bnz, -O.bnx)); });   // (beside him along the pavement, looking at him: the client comes to the spot before his face)
    ok = await until(page, () => window.SK.isHeld(), 25);
    await page.waitForTimeout(400); await shot(page, '05-yummo-client');
    const at = await page.evaluate(() => { const K = window.SK, C = K.gig.cur, A = C && C.A, p = K.player, O = C && C.O, f = (x, z) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, K.onStreet(x, z, 0)]; return A ? { client: f(A.x, A.z), he: f(p.x, p.z), spot: f(O.bx, O.bz), t: Math.round(C.t) } : null; });
    check('yummo: handed over on foot, on the pavement', ok && at && !at.client[2], JSON.stringify({ held: ok, ...at }));
    await page.evaluate(() => window.SK.hold(false));
    ok = await until(page, () => !window.SK.gig.cur, 20);
    g = await G(page); check('yummo: delivered and paid', ok && g.money >= m0 + O.pay && g.st.yummo.n === 1, '+' + (g.money - m0) + ' DH, rated ' + g.st.yummo.rated);
    // inDrive: a ride in a car, asked +15 %
    await page.evaluate(() => { window.SK.gig.on.yummo = false; window.SK.gig.on.yalla = true; });
    const R = await page.evaluate(() => { const O = window.SK.gigOffer('yalla', 'ride'); return O && { ax: O.ax, az: O.az, bx: O.bx, bz: O.bz, pay: O.pay, who: O.who, nx: O.anx, nz: O.anz }; });
    const notCar = await page.evaluate(() => window.SK.gigAccept(window.SK.gig.offers[window.SK.gig.offers.length - 1], 0));
    check('yalla: on foot: needs a car', notCar === 'car', notCar);
    await page.evaluate((R) => { const h = Math.atan2(R.nz, -R.nx); window.SK.drv(R.ax - R.nx * 4, R.az - R.nz * 4, h); }, R);
    await page.evaluate(() => window.SK.openAppId('yalla')); await page.waitForTimeout(600);
    await pickRow(page, new RegExp(R.who)); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(600);
    await shot(page, '06-yalla-offer');
    let r = 'declined';
    for (let k = 0; k < 6 && r === 'declined'; k++) { const Q = k ? await page.evaluate(() => window.SK.gigOffer('yalla', 'ride')) : null; r = await page.evaluate((k) => { const L = window.SK.gig.offers.filter(o => o.app === 'yalla'); return window.SK.gigAccept(L[L.length - 1], 1); }, k); }
    check('yalla: a higher fare asked and taken', r === '', r);
    const R2 = await page.evaluate(() => { const O = window.SK.gig.cur.O; return { ax: O.ax, az: O.az, bx: O.bx, bz: O.bz, pay: O.pay, nx: O.anx, nz: O.anz, bnx: O.bnx, bnz: O.bnz }; });
    await page.evaluate(() => window.SK.openPhone(false));
    await page.evaluate((R) => { const h = Math.atan2(R.nz, -R.nx); window.SK.drv(R.ax - R.nx * 4, R.az - R.nz * 4, h); }, R2);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s >= 1, 20);
    check('yalla: the passenger walks to the car', ok, (await G(page)).obj + ' ' + JSON.stringify(await page.evaluate(() => { const K = window.SK, C = K.gig.cur, v = K.drive.veh; return C && { d: Math.hypot(v.px - C.O.ax, v.pz - C.O.az), sp: v.speed, A: !!C.A, drive: K.drive.on, s: C.s, ax: C.O.ax, az: C.O.az, vx: v.px, vz: v.pz }; })));
    await page.waitForTimeout(1500); await shot(page, '07-yalla-walks');
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 2, 25);
    g = await G(page); check('yalla: in the passenger seat', ok && g.pax && await page.evaluate(() => !!window.SK.paxP() && window.SK.paxP().on), g.obj);
    await page.waitForTimeout(800); await page.evaluate(() => window.SK.hold(true));
    await page.evaluate(() => { const K = window.SK, v = K.drive.veh, yw = v.yaw(), fx = Math.sin(yw), fz = Math.cos(yw), rx = -Math.cos(yw), rz = Math.sin(yw);
        K.eye[0] = v.px + rx * 3.2 + fx * 0.6; K.eye[1] = v.py + 1.1; K.eye[2] = v.pz + rz * 3.2 + fz * 0.6; K.look[0] = v.px; K.look[1] = v.py + 0.5; K.look[2] = v.pz; });
    await page.waitForTimeout(500); await shot(page, '08-yalla-seated'); await page.evaluate(() => window.SK.hold(false));
    await page.evaluate(() => { window.SK.drive.view = 0; });
    const m1 = (await G(page)).money;
    await page.evaluate((R) => { const h = Math.atan2(R.bnz, -R.bnx); window.SK.drv(R.bx - R.bnx * 4, R.bz - R.bnz * 4, h); }, R2);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
    ok = await until(page, () => !window.SK.gig.cur, 20);
    g = await G(page); check('yalla: dropped off and paid', ok && g.money >= m1 + R2.pay && !g.pax, '+' + (g.money - m1) + ' DH');
    await page.waitForTimeout(1200); await shot(page, '09-yalla-out');
    // Ghost: a hit
    await page.evaluate(() => { window.SK.gig.on.yalla = false; window.SK.gig.on.ghost = true; });
    const H = await page.evaluate(() => { const O = window.SK.gigOffer('ghost', 'hit'); return O && { ax: O.ax, az: O.az, pay: O.pay, mark: O.mark, nx: O.anx, nz: O.anz }; });
    await page.evaluate(() => window.SK.openAppId('ghost')); await page.waitForTimeout(600); await shot(page, '10-ghost');
    r = await page.evaluate(() => { const L = window.SK.gig.offers.filter(o => o.app === 'ghost'); return window.SK.gigAccept(L[L.length - 1], 0); });
    await page.evaluate(() => window.SK.openPhone(false));
    await page.evaluate((H) => window.SK.walkTo(H.ax - H.nx * 30, H.az - H.nz * 30, 0), H);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.A && window.SK.gig.cur.A.on, 15);
    check('ghost: the mark and his guard', ok && r === '', H.mark + ' ' + r + (ok ? '' : ' ' + JSON.stringify(await page.evaluate((H) => { const K = window.SK, C = K.gig.cur, n = K.agents.list.filter(a => a.on); return { cur: C && { kind: C.O.kind, app: C.O.app, s: C.s, t: Math.round(C.t), ax: C.O.ax, az: C.O.az }, H, x: K.player.x, z: K.player.z, on: K.player.on, drive: K.drive.on, load: K.LOAD.on, phone: K.phone.open, heat: K.heat.level, agents: n.map(a => a.tag + ':' + a.role + ':' + a.hostile) }; }, H))));
    if (!ok) { await ctx.close(); throw new Error('no mark'); }
    await shot(page, '11-ghost-mark');
    const m2 = (await G(page)).money;
    await page.evaluate(() => { const A = window.SK.gig.cur.A; A.P.hp = 0; A.P.down = 3; });
    ok = await until(page, () => !window.SK.gig.cur, 10);
    g = await G(page); check('ghost: contract paid', ok && g.money >= m2 + H.pay, '+' + (g.money - m2) + ' DH');
    await page.evaluate(() => window.SK.clearAgents());
    // Ghost: a car to bring
    const S = await page.evaluate(() => { const O = window.SK.gigOffer('ghost', 'steal'); return O && { bx: O.bx, bz: O.bz, si: O.si, p: O.p, pay: O.pay, nx: O.bnx, nz: O.bnz }; });
    await page.evaluate(() => { const L = window.SK.gig.offers.filter(o => o.app === 'ghost'); window.SK.gigAccept(L[L.length - 1], 0); });
    const m3 = (await G(page)).money;
    await page.evaluate((S) => { const st = ['hatch', 'sedan', 'van', 'pickup', 'suv'][S.si]; window.SK.walkTo(S.bx - S.nx * 5, S.bz - S.nz * 5, 0); window.SK.ride(st); window.SK.drive.paint = window.SK.PAINTS[S.p]; }, S);
    ok = await until(page, () => !window.SK.gig.cur, 12);
    g = await G(page); check('ghost: car delivered', ok && g.money >= m3 + S.pay, '+' + (g.money - m3) + ' DH');
    // Ghost: a package
    const K = await page.evaluate(() => { const O = window.SK.gigOffer('ghost', 'pkg'); return O && { ax: O.ax, az: O.az, bx: O.bx, bz: O.bz, pay: O.pay }; });
    await page.evaluate(() => { window.SK.gig.noTip = true; const L = window.SK.gig.offers.filter(o => o.app === 'ghost'); window.SK.gigAccept(L[L.length - 1], 0); });
    await page.evaluate((K) => window.SK.walkTo(K.ax, K.az, 0), K);
    ok = await until(page, () => window.SK.gig.cur && window.SK.gig.cur.s === 2, 30);
    const m4 = (await G(page)).money;
    await page.evaluate((K) => window.SK.walkTo(K.bx, K.bz, 0), K);
    ok = ok && await until(page, () => !window.SK.gig.cur, 35);
    g = await G(page); check('ghost: package delivered', ok && g.money >= m4 + K.pay, '+' + (g.money - m4) + ' DH · ' + JSON.stringify({ cur: g.cur, s: g.s, A: g.A, obj: g.obj }));
    await page.evaluate(() => { window.SK.gig.on.ghost = false; window.SK.setWanted && window.SK.setWanted(0); window.SK.clearAgents(); });
    // the save keeps the apps' numbers
    await page.evaluate(() => window.SK.saveGame());
    const sv = await page.evaluate(() => MyPC.load('auto', null).gg);
    check('save: the apps\' numbers', sv && sv.yummo[0] === 1 && sv.yalla[0] === 1 && sv.ghost[0] === 3, JSON.stringify(sv));
    // Arcade: Dood Arena with the controller (A starts, ▶ held steers, A held sprints)
    await page.evaluate(() => window.SK.openAppId('games')); await page.waitForTimeout(500);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
    check('arcade: Dood Arena open, world held', await page.evaluate(() => window.SK.phone.game === 'dood'));
    await shot(page, '12-dood-title');
    await press(page, 0);
    const t0 = await page.evaluate(() => window.SK.world.time);
    await page.evaluate(() => window.__press(15, true)); await page.waitForTimeout(1500); await page.evaluate(() => window.__press(15, false));
    await page.evaluate(() => window.__press(0, true)); await page.waitForTimeout(800); await page.evaluate(() => window.__press(0, false));
    await page.waitForTimeout(1500);
    const dd = await page.evaluate(() => ({ st: window.SK.mg.st, t: window.SK.world.time }));
    check('arcade: dood plays, world waits', dd.st === 'play' || dd.st === 'over', dd.st + ', world ' + (dd.t - t0).toFixed(2) + ' s');
    await shot(page, '13-dood-play');
    await page.evaluate(() => window.SK.phoneInput('cancel')); await page.waitForTimeout(400);
    await page.evaluate(() => window.SK.phoneInput('down')); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
    check('arcade: Kasbah Stack open', await page.evaluate(() => window.SK.phone.game === 'stack'));
    await press(page, 0);
    for (let k = 0; k < 8; k++) {                                   // drop when the storey is over the last one (the frame rate here is low)
        await until(page, () => { const S = window.SK.mgState(); return S.st !== 'play' || Math.abs(S.mx - S.lx) < Math.max(6, S.lw * 0.25); }, 20);
        await press(page, 0);
    }
    const sc = await page.evaluate(() => ({ st: window.SK.mg.st, s: window.SK.mg.score }));
    check('arcade: storeys stacked', sc.s >= 1, sc.st + ', ' + sc.s);
    await shot(page, '14-stack');
    await page.evaluate(() => window.SK.phoneInput('cancel')); await page.waitForTimeout(300);
    check('arcade: Back quits the game', await page.evaluate(() => !window.SK.phone.game));
    await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(400);
    await ctx.close();
}
// ---------------------------------------------------------------- the phone in his hand while he walks: held still
{
    const { page, ctx } = await open('en-US', '', true);
    await page.evaluate(() => window.SK.openPhone(true)); await page.waitForTimeout(900);
    await page.evaluate(() => { window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; }); await page.waitForTimeout(1200);
    const hand = [];
    for (let k = 0; k < 8; k++) { await page.waitForTimeout(120); hand.push(await page.evaluate(() => { const K = window.SK, P = K.player.P, sp = K.player.speed; return { sp, ph: K.phoneHold(), f: P.frame }; })); }
    check('walking with the phone up', hand[7].sp > 0.8 && hand[7].ph > 0.95, 'speed ' + hand[7].sp.toFixed(2) + ', held ' + hand[7].ph.toFixed(2));
    const fp = await page.evaluate(() => { const K = window.SK, p = K.player, r = document.querySelector('.ph').getBoundingClientRect(); return { d: Math.hypot(K.eye[0] - p.x, K.eye[2] - p.z), h: K.eye[1] - p.y, fpv: document.querySelector('.ph').classList.contains('fpv'), hand: getComputedStyle(document.querySelector('.ph-hand')).display, r: [r.left, r.top] }; });
    check('first person while the phone is out', fp.d < 0.4 && fp.h > 1.4 && fp.fpv && fp.hand === 'block', JSON.stringify(fp));
    await page.waitForTimeout(600);
    const fp2 = await page.evaluate(() => { const r = document.querySelector('.ph').getBoundingClientRect(); return [r.left, r.top]; });
    check('the phone does not move on screen', Math.abs(fp2[0] - fp.r[0]) < 0.5 && Math.abs(fp2[1] - fp.r[1]) < 0.5, JSON.stringify([fp.r, fp2]));
    await shot(page, '15-walk-phone');
    await page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
    await ctx.close();
}
// ---------------------------------------------------------------- Arabic
{
    const { page, ctx } = await open('ar', '', true);
    await page.evaluate(() => { window.SK.gig.on.yummo = true; window.SK.gigOffer('yummo', 'food'); window.SK.openAppId('yummo'); }); await page.waitForTimeout(800);
    const s = await ph(page);
    check('arabic: Glovo', s.title === 'غلوفو' && s.rows.some(r => /متصل/.test(r)), s.title + ' · ' + s.rows.slice(0, 2).join(' | '));
    await shot(page, '16-ar-yummo');
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
