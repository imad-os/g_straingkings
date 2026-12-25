// 0.38.0 touch run + look, electronic vs key locks, the pick's pin indicators and tick
//   SDK=/path/to/mypc-sdk.js node tests/touchlock.mjs <out folder>   (must print "all passed")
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
    window.__pad = pad; window.__padOff = true;      // (a phone has no gamepad: it appears for the lock part)
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => window.__padOff ? [null, null, null, null] : [pad, null, null, null] });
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true, locale: 'en-US' });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
const URL0 = `http://localhost:${server.address().port}/index.html?dev&nostory&gfx=2&res=5&tod=0&weather=clear`;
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

await page.goto(URL0 + '&fresh&locks');
await ready();
await page.evaluate(() => window.SK.setClock(12 * 60));
const L = () => page.evaluate(() => { const K = window.SK, l = K.lock; return { open: l.open, mode: l.mode, done: l.done, tier: l.tier, k: l.k, picks: l.picks, ang: +l.ang.toFixed(0), sweet: +l.sweet.toFixed(0), strikes: l.strikes, round: l.round, show: l.show > 0, cam: K.cam(), seq: K.seq.on, drive: K.drive.on }; });
const toastNow = () => text('#hud .toast');
// stand at the door of the parked car with the wanted lock (0..3), facing it
async function atCar(tier, skip) {
    for (const spot of [[-420, -520], [120, -300], [-900, -150], [300, 500], [-250, 1450], [-1300, -500]]) {
        const found = await page.evaluate(([tier, skip]) => { const K = window.SK;
            if (K.drive.on) return null;
            // (only a few are parked round him: one is given the model and paint that carry that lock)
            const P = K.world.cars.parked.filter(c => !c.picked && !c.hacked && !c.fixed && !c.mission && !c.depot && c !== window.__car && Math.hypot(c.x - K.player.x, c.z - K.player.z) < 160);
            let c = null; for (const q of P) { const si = q.si, col = q.c; q.si = tier === 3 ? 7 : tier === 2 ? 1 : 9; let ok = false; for (let v = 0; v < 400 && !ok; v++) { q.c = [col[0], col[1], (v % 100) / 100, col[3] || 0]; if (v % 100 === 99) q.c[0] = v / 400; ok = K.lockOf(q, false, false) === tier; } if (ok) { c = q; break; } q.si = si; q.c = col; }
            if (!c) return null;
            for (const side of [1, -1]) { const x = c.x + Math.cos(c.h) * 1.7 * side, z = c.z - Math.sin(c.h) * 1.7 * side, h = Math.atan2(c.x - x, c.z - z); K.walkTo(x, z, h); K.player.camYaw = h; if (K.carNear() === c) { window.__car = c; return { si: c.si, side }; } }
            return null; }, [tier, skip]);
        if (found) { await settle(); await page.evaluate(() => { window.SK.clearAgents(); window.SK.carNear(); }); return found; }
        await jump(spot[0], spot[1]); await page.waitForTimeout(4000);
    }
    return null;
}
const waitIn = () => page.waitForFunction(() => window.SK.drive.on && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).then(() => true).catch(() => false);
const leave = async () => { await page.waitForTimeout(500); await page.evaluate(() => { const K = window.SK, v = K.drive.veh; K.walkTo(v.px + 4, v.pz + 4, 0); window.SK.setWanted(0); }); await settle(); };

async function pickIt() {
    for (let pin = 0; pin < 4; pin++) {
        const s = await L(); if (!s.open || s.done) return;
        await page.evaluate(() => new Promise(res => { const K = window.SK; let n = 0; const f = () => { const l = K.lock, d = l.sweet - l.ang; window.__pad.axes = [Math.abs(d) < 3 ? 0 : Math.sign(d) * Math.min(1, 0.25 + Math.abs(d) / 60), 0, 0, 0]; window.__pad.timestamp++; if (Math.abs(d) < 3 || ++n > 900) res(); else requestAnimationFrame(f); }; f(); }));
        await page.waitForTimeout(150);
        const k = s.k; await axes([0, 0, 0, 1]);
        await page.waitForFunction((k) => window.SK.lock.k > k || window.SK.lock.done || !window.SK.lock.open, k, { polling: 100, timeout: 15000 }).catch(() => {});
        await axes([0, 0, 0, 0]); await page.waitForTimeout(300);
    }
}
async function hackIt(how) {
    for (let r = 0; r < 4; r++) {
        const s = await L(); if (!s.open || s.done) return;
        await page.waitForFunction(() => window.SK.lock.show <= 0, null, { polling: 100, timeout: 15000 }).catch(() => {});
        const code = await page.evaluate(() => window.SK.lock.code.slice());
        for (const d of code) {
            if (how === 'stick') { await axes(d === 'up' ? [0, 0, 0, -1] : d === 'down' ? [0, 0, 0, 1] : d === 'left' ? [0, 0, -1, 0] : [0, 0, 1, 0]); await page.waitForTimeout(140); await axes([0, 0, 0, 0]); await page.waitForTimeout(140); }
            else await press(d === 'up' ? 12 : d === 'down' ? 13 : d === 'left' ? 14 : 15);
        }
        await page.waitForTimeout(250);
    }
}

const pos = () => page.evaluate(() => { const p = window.SK.player; return { x: p.x, z: p.z, yaw: p.camYaw, pitch: p.camPitch, h: p.h }; });
const dir = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, m = Math.sqrt(dx * dx + dz * dz) || 1; return [dx / m, dz / m, m]; };
// run with the stick held until he has gone `m` metres (game time runs slowly in the cloud: never a fixed sleep)
async function runFor(a, m) { await tin(a, true); await page.waitForFunction(([x, z, m]) => { const p = window.SK.player; return Math.hypot(p.x - x, p.z - z) >= m; }, [(await pos()).x, (await pos()).z, m], { polling: 100, timeout: 30000 }).catch(() => {}); await tin(a, false); }
const settleStill = () => page.waitForFunction(() => window.SK.player.speed < 0.05, null, { polling: 100, timeout: 15000 }).catch(() => {});
const tin = (a, down) => page.evaluate(([a, down]) => window.SK.onInput(a, down, false, 'touch'), [a, down]);
const drag = (x0, y0, x1, y1, id) => page.evaluate(([x0, y0, x1, y1, id]) => {
    const c = document.getElementById('c'), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: true }));
    ev('pointerdown', x0, y0); for (let i = 1; i <= 6; i++) ev('pointermove', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); ev('pointerup', x1, y1); }, [x0, y0, x1, y1, id]);

// ---- 1. the models: key locks on the old ones, electronic on the modern ones
const eras = await page.evaluate(() => { const K = window.SK, out = {};
    for (const si of [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12]) { const s = new Set(); for (let v = 0; v < 400; v++) s.add(K.lockOf({ si, c: [(v % 97) / 97, (v * 7 % 89) / 89, (v * 13 % 83) / 83], x: v * 3.1, z: v * 1.7 }, false, false)); out[si] = [...s].sort(); }
    const pins = new Set(); for (let v = 0; v < 200; v++) pins.add(K.pinsOf({ si: 9, c: [v / 200, 0.5, 0.5], x: v * 3, z: v }, false)); out.pins = [...pins].sort(); return out; });
const only = (si, ok) => eras[si].every(t => ok.includes(t));
check('taxi / scooter / moto / lorries: key locks only', [9, 4, 5, 11, 12].every(si => only(si, [0, 1])), JSON.stringify(eras));
check('saloon / SUV / C3: electronic only', [1, 7, 10].every(si => only(si, [0, 2, 3]) && eras[si].some(t => t >= 2)), '');
check('hatch / van / pickup: both kinds', [0, 2, 6].every(si => eras[si].includes(1) && eras[si].some(t => t >= 2)), '');
check('pins 2-4, all three come up', JSON.stringify(eras.pins) === '[2,3,4]', JSON.stringify(eras.pins));

// ---- 2. the phone's touch pad on foot: the stick only runs (from the camera), a finger turns the camera
check('no gamepad: touch mode possible', await page.evaluate(() => window.SK.ctl && true), '');
check('on foot and free', await page.evaluate(() => window.SK.touchPlay()), '');
let a = await pos(), cam0 = a.yaw;
await runFor('up', 5); await settleStill(); let b = await pos(); let d = dir(a, b);
check('touch: ▲ runs ahead of the camera', d[2] > 3 && d[0] * Math.sin(cam0) + d[1] * Math.cos(cam0) > 0.9 && await page.evaluate(() => window.SK.TCH.on), 'moved ' + d[2].toFixed(1) + ' m, ' + (d[0] * Math.sin(cam0) + d[1] * Math.cos(cam0)).toFixed(2));
a = await pos();
await runFor('left', 5); await settleStill(); b = await pos(); d = dir(a, b);
check('touch: ◀ runs to the camera\'s left, camera stays', d[2] > 3 && d[0] * Math.cos(cam0) - d[1] * Math.sin(cam0) > 0.9 && Math.abs(b.yaw - cam0) < 0.02, 'moved ' + d[2].toFixed(1) + ' m, yaw ' + (b.yaw - cam0).toFixed(3));
a = await pos();
await runFor('down', 5); await settleStill(); b = await pos(); d = dir(a, b);
check('touch: ▼ runs back, no turn-round', d[2] > 3 && d[0] * Math.sin(cam0) + d[1] * Math.cos(cam0) < -0.9 && Math.abs(b.yaw - cam0) < 0.02, 'moved ' + d[2].toFixed(1) + ' m');
await page.waitForTimeout(500);
a = await pos(); await drag(900, 360, 1028, 288, 7); b = await pos();
let dy = b.yaw - a.yaw; dy -= Math.round(dy / 6.2832) * 6.2832;
check('finger right 10 % of the width: the camera turns right (3.4 x 0.1 rad)', Math.abs(dy + 0.34) < 0.03, 'yaw ' + dy.toFixed(3));
check('finger up 10 % of the height: looks up (1.9 x 0.1 rad)', Math.abs((b.pitch - a.pitch) + 0.19) < 0.03, 'pitch ' + (b.pitch - a.pitch).toFixed(3));
await shot('touch-look');
a = await pos(); await drag(200, 360, 330, 360, 8); b = await pos(); check('a finger on the left 35 %: nothing turns', Math.abs(b.yaw - a.yaw) < 1e-6, '');
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(400); a = await pos(); await drag(900, 360, 1028, 360, 9); b = await pos();
check('menu open: a finger does not turn the camera', Math.abs(b.yaw - a.yaw) < 1e-6, ''); await page.evaluate(() => window.SK.openMenu(false)); await page.waitForTimeout(400);
await page.evaluate(() => window.SK.onInput('left', true, false, 'keys')); await page.evaluate(() => window.SK.onInput('left', false, false, 'keys'));
check('the remote after touch: touch mode off again', await page.evaluate(() => !window.SK.TCH.on), '');
await page.evaluate(() => { window.__padOff = false; window.__pad.timestamp++; window.dispatchEvent(new Event('gamepadconnected')); }); await frames(10); await page.waitForFunction(() => window.SK.ctl && true, null, { polling: 200 }); await page.waitForTimeout(800);

// ---- 3. a key lock (an old car): the pick, a lamp and a number for each pin, a tick on the place
await page.evaluate(() => { window.SK.setClock(12 * 60); });
let f = await atCar(1); check('an old car with a key lock near', !!f && [9].includes(f.si), JSON.stringify(f));
check('its prompt says pick', /Pick the lock/.test(await prompt()), await prompt());
await press(0); await page.waitForTimeout(600);
let s = await page.evaluate(() => ({ ...window.SK.lock, pinsDom: document.querySelectorAll('#lk .lk-pin').length, picksDom: document.querySelectorAll('#lk .lk-pk').length, now: document.querySelectorAll('#lk .lk-pin.now').length }));
check('the lock screen: a tube per pin, picks shown', s.open && s.mode === 'pick' && s.pinsDom === s.pins && s.pins >= 2 && s.picksDom === s.picks0 && s.now === 1, JSON.stringify({ pins: s.pins, dom: s.pinsDom, picks: s.picksDom, now: s.now }));
const cls = () => page.evaluate(() => document.querySelector('#lk .lk-pin.now').className);
const lead = (re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector('#lk .lk-pin.now').className), re, { polling: 100, timeout: 15000 }).catch(() => {});
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet > 90 ? 5 : 175; }); await lead('^lk-pin now$'); let c0 = await cls();
check('far from the place: the LED is off', !/warm|hot/.test(c0), c0); await shot('pick-far');
const t0 = await page.evaluate(() => window.SK.lock.ticks);
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet - l.tol * 1.6; }); await lead('warm'); c0 = await cls();
check('near the place: the LED is amber', /warm/.test(c0) && !/hot/.test(c0), c0); await shot('pick-near');
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet; }); await lead('hot'); c0 = await cls();
check('on the place: the LED is green, one tick', /hot/.test(c0) && await page.evaluate((t0) => window.SK.lock.ticks === t0 + 1, t0), c0 + ' ticks ' + await page.evaluate(() => window.SK.lock.ticks)); await shot('pick-on');
await page.waitForTimeout(300); check('staying on it: no second tick', await page.evaluate((t0) => window.SK.lock.ticks === t0 + 1, t0), '');
await pickIt(); await page.waitForTimeout(100); await shot('pick-set');
check('picked: gets in', await waitIn(), JSON.stringify(await L())); await leave();
f = await atCar(1); await press(0); await page.waitForTimeout(500);
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet; }); await page.waitForTimeout(150);
await axes([0, 0, 0, 1]); await page.waitForFunction(() => window.SK.lock.k >= 1 || !window.SK.lock.open, null, { polling: 100, timeout: 15000 }).catch(() => {}); await axes([0, 0, 0, 0]); await page.waitForTimeout(250);
s = await page.evaluate(() => ({ k: window.SK.lock.k, set: document.querySelectorAll('#lk .lk-pin.set').length, now: document.querySelectorAll('#lk .lk-pin.now').length, hot: document.querySelectorAll('#lk .lk-pin.hot').length }));
check('a pin set: its tube is marked, the next one is the active one', s.k === 1 && s.set === 1 && s.now === 1 && s.hot === 0, JSON.stringify(s)); await shot('pin-one-set');
await press(1); await page.waitForTimeout(400);

// ---- 4. a modern car: electronic only; hacking it opens the doors, no pick afterwards
f = await atCar(2); check('a modern car with an electronic lock near', !!f && f.si === 1, JSON.stringify(f));
await press(0); await page.waitForTimeout(1800);
const ph = () => page.evaluate(() => ({ open: window.SK.phone.open, f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '' }));
let p = await ph(); check('A opens WAiNK with the electronic hack', p.open && p.f === 'Hack the electronic lock', JSON.stringify(p)); await shot('wink');
await press(0); await page.waitForTimeout(500); s = await L(); check('the hack starts', s.open && s.mode === 'hack', JSON.stringify(s));
await shot('hack-title');
await hackIt('dpad'); await page.waitForTimeout(1500);
check('hacked: the car is open, no pick screen', await page.evaluate(() => !!window.__car.picked && !window.SK.lock.open) && (await waitIn()), JSON.stringify(await L()) + ' ' + await toastNow()); await leave();

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
