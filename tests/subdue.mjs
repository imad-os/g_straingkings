// (0.52.0, owner 2026-12-11) the police career's non-lethal force and the custody run: a suspect shot in the legs goes down at once,
// shot in an arm drops his gun, worn down by blows falls out cold; never killed, lying there alive and stirring (the pose keeps
// moving); cuffed he comes round and stands; arrested he is in custody, gets into his car with him, and is booked at a station's
// door, which closes the call with pay and XP. Pictures of each.   SDK=/path/to/mypc-sdk.js node tests/subdue.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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

const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(Math.max(ms || 0, 450)); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(200); };   // (held long enough for a frame to see it at this machine's few frames a second)
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
async function open(q, locale) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: locale || 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});   // (0.12.0: the loading screen first: nothing pressed behind it goes through)
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const T0 = Date.now();

const { page } = await open('dev&career=badge&fresh&gfx=0&res=2&tod=0&weather=clear&nosound');
const ev = (f, a) => page.evaluate(f, a);
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
await ev(() => { const K = window.SK; K.setClock(11 * 60); K.cop.nextT = 9999; K.world.noTraffic = true; K.crowd.density = 0; for (const P of K.crowd.list) P.on = false; K.ctl.assist = 0; K.ctl.ver++; });
await ev(() => window.SK.stationUse('shift')); await page.waitForTimeout(800);
// 0. (owner: "the drones need to be added to the police vehicles") beside his patrol car with the issued gun in hand: ZR opens its trunk
await page.waitForFunction(() => !!window.SK.myPatrol(), null, { polling: 300, timeout: 30000 }).catch(() => {});
await ev(() => { const K = window.SK, c = K.myPatrol(); if (c) K.walkTo(c.x + Math.cos(c.h) * 2.4, c.z - Math.sin(c.h) * 2.4, 0); });
await settle();
let tk = await ev(() => { const K = window.SK, c = K.myPatrol(); return { car: !!c, d: c ? +Math.hypot(c.x - K.player.x, c.z - K.player.z).toFixed(1) : -1, gun: K.arms.cur, prompt: document.querySelector('#hud .prompt') ? document.querySelector('#hud .prompt').innerText.replace(/\s+/g, ' ') : '' }; });
const mag0 = await ev(() => window.SK.arms.mag[window.SK.arms.cur]);
await press(page, 7, 300);
let tk2 = await ev(() => ({ open: window.SK.pick.open, i: window.SK.pick.i, mag: window.SK.arms.mag[window.SK.arms.cur] }));
check('patrol car trunk with a gun out', tk.car && tk.gun === 2 && tk2.open && tk2.mag === mag0, JSON.stringify(tk) + ' ' + JSON.stringify(tk2));
await shot(page, 'sub_trunk.png');
await press(page, 15, 150);
tk2 = await ev(() => ({ open: window.SK.pick.open, i: window.SK.pick.i }));
check('trunk: the RC plane too', tk2.i === 1, JSON.stringify(tk2));
await press(page, 1, 150);
// an armed call: two armed criminals
await ev(() => { window.SK.cop.want = 'armed'; window.SK.cop.nextT = 0; });
await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
await ev(() => window.SK.copOrder('accept'));
await ev(() => { const K = window.SK, C = K.cop.call; C.kind = 'armed'; K.walkTo(C.x - Math.sin(C.h) * 30, C.z - Math.cos(C.h) * 30, C.h + Math.PI); K.player.camYaw = C.h + Math.PI; });   // (0.53.0: on the street, looking along it: a fixed offset could be against a building)
await settle();
await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 2 && window.SK.cop.call.sus.length === 2, null, { polling: 200, timeout: 15000 }).catch(() => {});
const calm = () => ev(() => { const K = window.SK; for (const A of K.cop.call.sus) { if (A.hostile) { A.hostile = false; A.P.threat = false; } if (A.sus.st === 'hostile' || A.sus.st === 'flee' || A.sus.st === 'calm') { A.sus.st = 'stopped'; A.mode = 4; A.speed = 0; } } K.player.hp = Math.max(K.player.hp, 90); });
let n = await ev(() => window.SK.cop.call ? window.SK.cop.call.sus.length : 0);
check('on scene: 2 armed suspects', n === 2, '' + n);
await calm();

// 1. the legs: the aim held, one suspect standing where the crosshair's line passes at knee height; ZR
await ev(() => { const K = window.SK; K.arms.have[2] = 1; K.arms.mag[2] = 12; K.arms.cur = 2; K.player.camPitch = 0.22; K.aimHold(true); });
await page.waitForTimeout(1500);
const legAt = () => ev(() => {
    const K = window.SK, R = K.aimRay, A = K.cop.call.sus[0];
    let t = 3; for (let k = 0; k < 110; k++) { const x = R.ox + R.dx * t, z = R.oz + R.dz * t, gy = K.heightAt(x, z), y = R.oy + R.dy * t; if (y - gy < 0.55) break; t += 0.25; }
    const x = R.ox + R.dx * t, z = R.oz + R.dz * t; A.x = A.P.x = A.P.rx = A.gx = x; A.z = A.P.z = A.P.rz = A.gz = z; A.h = Math.atan2(K.player.x - x, K.player.z - z); A.freeze = true;
    return { t: +t.toFixed(1), y: +(R.oy + R.dy * t - K.heightAt(x, z)).toFixed(2), on: R.on };
});
await page.waitForFunction(() => window.SK.aimRay.on, null, { polling: 200, timeout: 20000 }).catch(() => {});
let L = await legAt(); await page.waitForTimeout(600); L = await legAt();
await calm();
await press(page, 7, 300); await page.waitForTimeout(400);
let s = await ev(() => { const A = window.SK.cop.call.sus[0]; return { st: A.sus.st, hp: A.P.hp, faint: A.faint, w: A.w, down: A.P.down, mag: window.SK.arms.mag[2], hits: window.SK.arms.shots }; });
if (s.st !== 'faint') { await legAt(); await calm(); await press(page, 7, 300); await page.waitForTimeout(400); s = await ev(() => { const K = window.SK, A = K.cop.call.sus[0], R = K.aimRay; return { st: A.sus.st, hp: A.P.hp, faint: A.faint, w: A.w, down: A.P.down, mag: K.arms.mag[2], shots: K.arms.shots, ay: +A.y.toFixed(2), gy: +K.heightAt(A.x, A.z).toFixed(2), py: +A.P.y.toFixed(2), ry: +(R.oy + R.dy * Math.hypot(A.x - R.ox, A.z - R.oz)).toFixed(2), x: +A.x.toFixed(1), z: +A.z.toFixed(1), px: +A.P.rx.toFixed(1), cur: K.arms.cur }; }); }
check('legs: down at once, alive', s.st === 'faint' && s.hp > 30 && s.down <= 0, JSON.stringify(s) + ' line ' + JSON.stringify(L));
await ev(() => window.SK.aimHold(false));
await page.waitForTimeout(2500);
await shot(page, 'sub_legs_down.png');

// 2. the other one worn down by blows (his fists: the same hurt() as every blow), never killed
const fr = await ev(() => { const K = window.SK, A = K.cop.call.sus[1], p = K.player; A.freeze = true; let k = 0; for (; k < 30 && A.sus.st !== 'faint'; k++) K.hurt(A.P, 14, p.x, p.z, false); for (let j = 0; j < 10; j++) K.hurt(A.P, 40, p.x, p.z, true); return { k, st: A.sus.st, hp: A.P.hp, down: A.P.down, on: A.on, w: A.w }; });
check('blows: out cold, never killed', fr.st === 'faint' && fr.hp >= 1 && fr.down <= 0 && fr.on && fr.w === 0, JSON.stringify(fr));
// lying there, alive and stirring: the drawn frame keeps changing
await page.waitForFunction(() => window.SK.cop.call.sus[1].faint > 3, null, { polling: 300, timeout: 60000 }).catch(() => {});   // (game time: the fall over)
const fs1 = []; for (let i = 0; i < 10; i++) { fs1.push(await ev(() => { const A = window.SK.cop.call.sus[1]; return A.faint.toFixed(1) + 's:' + A.P.frame.toFixed(1); })); await page.waitForTimeout(1500); }
check('lying: alive, moving', new Set(fs1.map(v => v.split(':')[1])).size >= 4, fs1.join(' '));
await ev(() => { const K = window.SK, A = K.cop.call.sus[1]; K.walkTo(A.x + 3.2, A.z + 2.2, Math.atan2(-3.2, -2.2)); K.player.camYaw = Math.atan2(-3.2, -2.2) + 0.5; K.player.camPitch = -0.25; });
await page.waitForTimeout(1500);
await shot(page, 'sub_both_down.png');
const kills = await ev(() => window.SK.game.kills);
check('no one killed', kills === 0, 'kills ' + kills);

// 3. an order to one out cold; cuff; arrest = custody (GPS to a station); comes round and stands
await ev(() => { const K = window.SK, A = K.cop.call.sus[1]; K.walkTo(A.x + 1.2, A.z + 0.8, 0); });
await page.waitForTimeout(500);
const o1 = await ev(() => { window.SK.copOrder('hands'); return window.SK.cop.call.sus[1].sus.st; });
await ev(() => window.SK.copOrder('cuff')); await page.waitForTimeout(1600); await shot(page, 'sub_cuffing.png'); await page.waitForFunction(() => !window.SK.AR.on, null, { polling: 100, timeout: 20000 }); await ev(() => window.SK.copOrder('arrest'));
s = await ev(() => { const K = window.SK, C = K.cop.call, A = C.sus[1]; return { st: A.sus.st, tr: C.tr, nav: K.nav.on && K.nav.id, faint: A.faint }; });
check('cuff + arrest: custody, GPS to a station', o1 === 'faint' && s.st === 'custody' && s.tr && s.nav === 'call', 'order on the ground: ' + o1 + ' ' + JSON.stringify(s));
await page.waitForFunction(() => window.SK.cop.call.sus[1].faint < 0, null, { polling: 300, timeout: 90000 }).catch(() => {});
s = await ev(() => { const A = window.SK.cop.call.sus[1]; return { st: A.sus.st, faint: A.faint, clip: A.P.clip.name }; });
check('comes round: on his feet in cuffs', s.faint < 0 && s.st === 'custody', JSON.stringify(s));
await shot(page, 'sub_custody_up.png');
const card = await ev(() => document.querySelector('.pcall') ? document.querySelector('.pcall').innerText.replace(/\s+/g, ' ') : '');
check('call card: in custody, the station', /custody/.test(card), card);
// the first one too
await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; K.walkTo(A.x + 1.2, A.z + 0.8, 0); });
await page.waitForTimeout(500);
await ev(() => window.SK.copOrder('arrest'));
await page.waitForFunction(() => window.SK.cop.call.sus.every(A => A.faint < 0 && A.sus.st === 'custody'), null, { polling: 300, timeout: 90000 }).catch(() => {});
s = await ev(() => window.SK.cop.call.sus.map(A => A.sus.st + (A.faint >= 0 ? '/lying' : '/up')));
check('both in custody', s.join() === 'custody/up,custody/up', s.join());

// 4. into his car, driven to the station, booked: the call closed, pay and XP
const before = await ev(() => ({ m: window.SK.game.money, xp: window.SK.career.xp, arr: window.SK.career.st.arr }));
await ev(() => { const K = window.SK, p = K.player; K.drv(p.x + 3, p.z, p.h, null, true); });
await page.waitForFunction(() => window.SK.cop.call.sus.every(A => A.sus.st === 'held'), null, { polling: 300, timeout: 30000 }).catch(() => {});
s = await ev(() => window.SK.cop.call.sus.map(A => A.sus.st));
check('into his car with him', s.join() === 'held,held', s.join());
await ev(() => { const K = window.SK, S = K.SHOPS.find(q => q.id === 'police'); K.drv(S.x + 12, S.z + 6, 0, null, false); });
await settle();
await page.waitForFunction(() => !window.SK.cop.call, null, { polling: 300, timeout: 20000 }).catch(() => {});
const after = await ev(() => ({ m: window.SK.game.money, xp: window.SK.career.xp, arr: window.SK.career.st.arr, res: window.SK.cop.lastRes, call: !!window.SK.cop.call }));
check('booked at the station: call closed, paid', !after.call && after.res === 'done' && after.arr === before.arr + 2 && after.m > before.m && after.xp > before.xp, JSON.stringify([before, after]));
await shot(page, 'sub_booked.png');
const inn = await ev(() => window.SK.CUST.length); await ev(() => { const K = window.SK, C = K.CUST[0]; if (C) K.leaveCar(); if (C) { K.player.camYaw = Math.atan2(C.A.x - K.player.x, C.A.z - K.player.z); } }); await page.waitForTimeout(900); await shot(page, 'sub_walkin.png');
await page.waitForFunction(() => !window.SK.CUST.length, null, { polling: 300, timeout: 60000 }).catch(() => {});
check('they walk in at the station', inn === 2 && await ev(() => window.SK.CUST.length) === 0, '' + inn);
check('no page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
