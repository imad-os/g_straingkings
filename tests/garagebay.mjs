// 0.32.0 the drive-in workshops: drive in, the door rolls down, repair / paint / upgrade, the police lose him when unseen,
// drive out, colour and upgrades kept over a reload.
//   SDK=/path/to/mypc-sdk.js node tests/garagebay.mjs <out folder>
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

await page.goto(URL0 + '&fresh');
await ready();
await page.evaluate(() => { window.SK.setClock(12 * 60); window.SK.game.money = 50000; });
const st = () => page.evaluate(() => { const K = window.SK, b = K.bay; return { st: b.st, k: +b.k.toFixed(2), i: b.i, menu: K.menuState.open, money: K.game.money, hp: Math.round(K.drive.hp), paint: String(K.drive.paint), up: K.drive.up, wl: K.heat.level, v: +K.drive.veh.speed.toFixed(1), x: +K.drive.veh.px.toFixed(1), z: +K.drive.veh.pz.toFixed(1), safe: K.drive.safe }; });
// the C3 put 12 m before the door of bay n, he gets in
async function approach(n) {
    if (await page.evaluate(() => window.SK.drive.on)) { await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(400); await page.evaluate(() => window.__press(6, false)); await page.waitForTimeout(1500); await press(0); await page.waitForFunction(() => window.SK.cam() === 5 && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).catch(() => {}); }
    await page.evaluate((n) => { const K = window.SK, B = K.BAYS[n]; const c = K.world.cars.left.find(q => q.own);
        c.h = B.h; c.x = B.x - B.fx * 13; c.z = B.z - B.fz * 13; c.y = K.heightAt(c.x, c.z); K.walkTo(c.x - Math.cos(c.h) * 1.7, c.z + Math.sin(c.h) * 1.7, c.h); }, n);
    await settle(); await page.evaluate(() => { window.SK.clearAgents(); window.SK.world.noTraffic = true; });
}
const getIn = async () => { await press(0); await page.waitForFunction(() => window.SK.cam() === 3 && window.SK.drive.on && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(600); console.log('in', JSON.stringify(await page.evaluate(() => { const v = window.SK.drive.veh; return [window.SK.cam(), +v.px.toFixed(1), +v.pz.toFixed(1), v.heading ?? v.h, window.SK.BAYS[0].y]; }))); };
async function driveIn(n) {
    await page.evaluate((n) => new Promise(res => { const K = window.SK, B = K.BAYS[n]; let t = 0; const f = () => {
        const lz = (K.drive.veh.px - B.x) * B.fx + (K.drive.veh.pz - B.z) * B.fz, v = K.drive.veh.speed;
        const go = lz < -1.0 && v < 2.8, stop = lz >= -0.7 && v > 0.8; window.__pad.buttons[7].value = go ? 0.45 : 0; window.__pad.buttons[7].pressed = go; window.__pad.buttons[6].value = stop ? 1 : 0; window.__pad.buttons[6].pressed = stop; window.__pad.timestamp++;
        if (K.bay.st || ++t > 600) { window.__pad.buttons[6].pressed = window.__pad.buttons[7].pressed = false; window.__pad.buttons[6].value = window.__pad.buttons[7].value = 0; window.__pad.timestamp++; res(); } else requestAnimationFrame(f); }; f(); }), n);
}
const shut = () => page.waitForFunction(() => window.SK.bay.st === 2 && window.SK.menuState.open, null, { polling: 200, timeout: 30000 }).then(() => true).catch(() => false);
const pick = async (re) => { for (let i = 0; i < 24; i++) { const f = await page.evaluate(() => { const e = document.querySelector('.gm-list .f'); return e ? e.textContent : ''; }); if (re.test(f)) { await press(0); await page.waitForTimeout(500); return f; } await press(13); } return ''; };
// 0.48.0: the bay's goods in categories (Paint, Upgrades...): OK on the category opens its list in the panel, OK there buys, B leaves
const pickIn = async (grp, re) => {
    if (!(await pick(grp))) return '';
    for (let i = 0; i < 12; i++) { const f = await page.evaluate(() => { const e = document.querySelector('.gm-opts .op.f .ot'); return e ? e.textContent : ''; }); if (re.test(f)) { await press(0); await page.waitForTimeout(500); await press(1); await page.waitForTimeout(300); return f; } await press(13); }
    await press(1); return '';
};
await approach(0); await shot('front-0'); await getIn();
await page.evaluate(() => window.SK.setCondition(40));
await driveIn(0); let s = await st(); check('drives in: the door starts down', s.st === 1 || s.st === 2, JSON.stringify(s));
await page.waitForTimeout(350); await shot('closing');
check('door shut, screen open', await shut(), JSON.stringify(await st()));
await page.waitForTimeout(1200); await shot('menu');

const s0 = await st();
let f = await pick(/^Repair/); s = await st(); check('repair', s.hp === 100 && s.money < s0.money, f + ' ' + JSON.stringify(s));
f = await pickIn(/^Paint/, /^Red/); s = await st(); check('paint', s.paint !== s0.paint, f + ' ' + JSON.stringify(s));
f = await pickIn(/^Upgrades/, /^Engine/); f = await pickIn(/^Upgrades/, /^Armoured/); s = await st(); check('engine and armour', s.up > 0 && s.safe, f + ' ' + JSON.stringify(s));
await page.waitForTimeout(800); await shot('menu-after');
const done = s;
await press(1); await page.waitForTimeout(500); await shot('opening'); await page.waitForTimeout(500); await shot('open');
await page.waitForFunction(() => window.SK.bay.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
s = await st(); check('B: door up again, not shutting on him', s.st === 0 && !s.menu, JSON.stringify(s));
await page.waitForTimeout(2500); check('stays open while he is inside', (await st()).st === 0, '');
await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(900); await shot('leaving'); await page.waitForTimeout(1700); await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(1000);
const out = await st(); check('drives out', Math.hypot(out.x - done.x, out.z - done.z) > 7, JSON.stringify(out)); await shot('driven-out');
await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(500); await page.evaluate(() => window.__press(6, false)); await page.waitForTimeout(1200);
await page.evaluate(() => window.SK.saveGame()); await page.waitForTimeout(1000);
await page.goto(URL0); await ready();
await page.evaluate(() => { const c = window.SK.world.cars.left.find(q => q.own); window.SK.walkTo(c.x - Math.cos(c.h) * 1.7, c.z + Math.sin(c.h) * 1.7, c.h); }); await settle(); await getIn();
s = await st(); check('after a reload: colour and upgrades kept', s.paint === done.paint && s.up === done.up, JSON.stringify(s) + ' / ' + done.paint + ' ' + done.up);
// the police: not seen -> lost with the new colour
await page.evaluate(() => { window.SK.game.money = 50000; });
await approach(1); await getIn(); await driveIn(1); await shut();
await page.evaluate(() => { const K = window.SK; K.setWanted(3); K.bay.seen = false; }); await page.waitForTimeout(400);
await pickIn(/^Paint/, /^Black/); s = await st(); check('unseen: a new colour loses the police', s.wl === 0, JSON.stringify(s)); await shot('lost');
await press(1); await page.waitForFunction(() => window.SK.bay.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
await approach(2); await getIn(); await driveIn(2); await shut();
await page.evaluate(() => { const K = window.SK; K.setWanted(3); K.bay.seen = true; }); await page.waitForTimeout(400);
await pickIn(/^Paint/, /^Blue/); s = await st(); check('seen driving in: still wanted', s.wl === 3, JSON.stringify(s));
await press(1); await page.waitForFunction(() => window.SK.bay.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
await page.evaluate(() => window.SK.setWanted(0));
// every workshop: the front, and inside
for (let n = 0; n < 7; n++) {
    await approach(n); await page.evaluate((n) => { const K = window.SK, B = K.BAYS[n]; K.walkTo(B.x - B.fx * 13 - B.fz * 4, B.z - B.fz * 13 + B.fx * 4, B.h - 0.3); K.player.camYaw = B.h - 0.3; }, n); await settle(); await shot('bay' + n);
    await approach(n); await getIn(); await driveIn(n); const ok = await shut(); await page.waitForTimeout(700); await shot('in' + n);
    check('workshop ' + n, ok, JSON.stringify(await st()));
    await press(1); await page.waitForFunction(() => window.SK.bay.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
