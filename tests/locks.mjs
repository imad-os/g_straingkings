// 0.34.0 locked cars: open ones as before; locked ones picked with the sticks (or the remote); immobilisers hacked from
// WAiNK first; failing sets off the alarm; traffic drivers lock up unless he has a gun out.
//   SDK=/path/to/mypc-sdk.js node tests/locks.mjs <out folder>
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
            let c = null; for (const q of P) { const si = q.si, col = q.c; q.si = tier === 3 ? 7 : 1; let ok = false; for (let v = 0; v < 400 && !ok; v++) { q.c = [col[0], col[1], (v % 100) / 100, col[3] || 0]; if (v % 100 === 99) q.c[0] = v / 400; ok = K.lockOf(q, false, false) === tier; } if (ok) { c = q; break; } q.si = si; q.c = col; }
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
// set the pick on the spot with the left stick, then pull the right stick down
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
// open: straight in
let f = await atCar(0); check('an open car near', !!f, JSON.stringify(f));
await press(0); check('open: A gets in', await waitIn(), JSON.stringify(await L()));
await leave();
// locked: the prompt, the screen, picked with the sticks
f = await atCar(1); check('a locked car near', !!f, JSON.stringify(f));
check('prompt says pick', /Pick the lock/.test(await prompt()), await prompt()); await shot('prompt-locked');
await press(0); await page.waitForTimeout(500); let s = await L(); check('A opens the lock screen', s.open && s.mode === 'pick' && !s.seq && s.k === 0, JSON.stringify(s)); await shot('pick');
await press(1); s = await L(); check('B leaves it', !s.open && !s.drive, JSON.stringify(s));
await press(0); await page.waitForTimeout(400); await pickIt(); await shot('picked'); check('picked with the sticks: gets in', await waitIn(), JSON.stringify(await L()));
await leave();
// forced at the wrong angle: picks break, the alarm
f = await atCar(1); await press(0); await page.waitForTimeout(400);
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet > 90 ? 5 : 175; });
for (let i = 0; i < 3; i++) { await axes([0, 0, 0, 1]); await page.waitForTimeout(1500); if (i === 0) await shot('bending'); await axes([0, 0, 0, 0]); await page.waitForTimeout(400); }
s = await L(); check('forced: the picks break, alarm, not in', !s.drive && s.picks === 0, JSON.stringify(s) + ' ' + await toastNow());
await page.waitForTimeout(1200); await page.evaluate(() => window.SK.setWanted(0));
// immobiliser: A sends him to WAiNK, hack there, then pick
f = await atCar(2); check('an immobiliser car near', !!f, JSON.stringify(f));
await press(0); await page.waitForTimeout(1800);
const ph = () => page.evaluate(() => ({ open: window.SK.phone.open, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '' }));
let p = await ph(); check('A opens WAiNK with the hack', p.open && p.f === 'Hack the immobiliser', JSON.stringify(p)); await shot('wink');
for (let i = 0; i < 6 && (await ph()).f !== 'Hack the immobiliser'; i++) await press(13);
await press(0); await page.waitForTimeout(500); s = await L(); check('the hack starts', s.open && s.mode === 'hack', JSON.stringify(s)); await shot('hack-show');
await page.waitForFunction(() => window.SK.lock.show <= 0, null, { polling: 100, timeout: 15000 }).catch(() => {}); await shot('hack-enter');
await hackIt('dpad'); await page.waitForTimeout(1200); s = await L(); check('hacked with the D-pad', !s.open && await page.evaluate(() => !!window.__car.hacked), JSON.stringify(s) + ' ' + await toastNow());
await press(0); await page.waitForTimeout(500); s = await L(); check('then the lock', s.open && s.mode === 'pick' && s.tier === 2, JSON.stringify(s));
await pickIt(); check('picked: gets in', await waitIn(), JSON.stringify(await L())); await leave();
// high security: the codes by stick flicks, then three pins
f = await atCar(3);
if (f) {
    for (let i = 0; i < 3; i++) await press(1);
    await press(0); await page.waitForTimeout(1800); for (let i = 0; i < 6 && (await ph()).f !== 'Hack the immobiliser'; i++) await press(13); await press(0); await page.waitForTimeout(500);
    await hackIt('stick'); await page.waitForTimeout(1200); check('high security: three codes by stick', await page.evaluate(() => !!window.__car.hacked), JSON.stringify(await L()));
    await press(0); await page.waitForTimeout(500); await pickIt(); check('three pins: gets in', await waitIn(), JSON.stringify(await L())); await leave();
} else console.log('     (no high-security car parked round the spots)');
// the remote: arrows and ▲
f = await atCar(1); await page.evaluate(() => window.SK.input('confirm')); await page.waitForTimeout(500);
const a0 = (await L()).ang; await page.keyboard.down('ArrowRight'); await page.waitForTimeout(600); await page.keyboard.up('ArrowRight'); s = await L(); check('remote: arrows move the pick', s.open && s.ang > a0 + 5, a0 + ' -> ' + s.ang);
await page.evaluate(() => { const l = window.SK.lock; l.ang = l.sweet; }); await page.waitForTimeout(100);
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1200); await page.keyboard.up('ArrowUp'); s = await L(); check('remote: ▲ turns a pin', s.k >= 1, JSON.stringify(s));
await page.evaluate(() => window.SK.input('cancel')); await page.waitForTimeout(500); check('remote: Back leaves', !(await L()).open, JSON.stringify(await L()));
// traffic: a secured car's driver has locked up; with a gun out he gives in
{
    await jump(-420, -520); await page.waitForTimeout(4000);
    const tr = () => page.evaluate(() => { const K = window.SK, M = K.world.cars.moving;
        for (const c of M) { if (!(c.x < 1e8) || c.npc || K.lockOf(c, true, false) < 2) continue; c.v = 0; K.walkTo(c.x + Math.cos(c.h) * 1.9, c.z - Math.sin(c.h) * 1.9, c.h - Math.PI / 2); c.v = 0; if (K.carNear() === c) { window.__car = c; return true; } }
        return false; });
    let ok = false; for (let i = 0; i < 20 && !ok; i++) { ok = await tr(); if (!ok) await page.waitForTimeout(1000); }
    if (ok) {
        await page.evaluate(() => { window.__car.v = 0; window.SK.tryEnter(); }); await page.waitForTimeout(300);
        let q = await page.evaluate(() => ({ seq: window.SK.seq.on, t: (document.querySelector('#hud .toast') || {}).textContent }));
        check('traffic: doors locked', !q.seq && /locked the doors/.test(q.t), JSON.stringify(q)); await shot('driver');
    } else console.log('     (no secured car stopped within reach in traffic)');
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
