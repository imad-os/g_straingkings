// 0.30.0 (owner 2026-12-07: "new drones: quadcopter and plane and car RC; when launched the camera switches to them; stored
// in the player's own car; make sure the owned car's position in the map is saved, and its state"): the trunk and the three
// RC vehicles worked with a controller (and the remote's CH + / -), then the C3 driven away, damaged, saved and reloaded.
//   SDK=/path/to/mypc-sdk.js node tests/rc.mjs <out folder>   ()   Must print "all passed".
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
let c = await own(); check('a new game: his C3 parked in the street', !!c && c.style === 'c3', JSON.stringify(c));
await beside();
await shot('beside');
check('prompt offers the RC vehicles', /RC vehicles/.test(await prompt()), await prompt());
await press(7); check('ZR opens the trunk', await page.evaluate(() => window.SK.pick.open), await prompt()); await shot('trunk');
await press(15); check('D-pad chooses', await page.evaluate(() => window.SK.pick.i) === 1, await prompt());
await press(14); await press(1); check('B closes it', !await page.evaluate(() => window.SK.pick.open), '');
// the quadcopter
await launch(0); let r = await R(); check('A launches the quadcopter, camera with it', r.on && r.kind === 0 && r.cam === 7 && r.air === 2 && r.pon, JSON.stringify(r));
await shot('quad-ground');
await hold([0, -1, 0, 0], 1500); await page.waitForTimeout(1200); r = await R(); check('left stick: climbs', r.h > 3, JSON.stringify(r));
const h0 = r.h; await page.waitForTimeout(2000); r = await R(); check('let go: it hovers', Math.abs(r.h - h0) < 0.6 && r.v < 0.5, JSON.stringify(r));
await shot('quad-hover');
const x0 = r.x, z0 = r.z; await hold([0, 0, 0, -1], 1500); r = await R(); check('right stick: flies', Math.hypot(r.x - x0, r.z - z0) > 5, JSON.stringify(r));
await shot('quad-fly'); await page.waitForTimeout(1500);
const h1 = (await R()).h; await page.evaluate(() => window.SK.input('pageUp')); await page.waitForTimeout(1800); r = await R(); check('remote CH +: climbs', r.h > h1 + 1.5, h1 + ' -> ' + r.h);
await page.evaluate(() => window.SK.input('pageDown')); await page.waitForTimeout(1800); const h2 = (await R()).h; check('remote CH -: sinks', h2 < r.h - 1.5, r.h + ' -> ' + h2);
await press(1); r = await R(); check('B: manual', r.man, await text('#hud .hint')); await press(1); r = await R(); check('B again: stabilised', !r.man, '');
await press(3); await shot('quad-view2'); await press(3); await shot('quad-view3'); await press(3);
await press(0); await page.waitForTimeout(800); r = await R(); check('A packs it up: back on foot', !r.on && r.cam === 5 && r.pon, JSON.stringify(r));
// the RC plane
await beside();
await launch(1); await page.waitForTimeout(800); r = await R(); check('the RC plane is thrown and flies', r.on && r.kind === 1 && r.h > 1 && r.v > 7, JSON.stringify(r));
await hold([0, -1, 0, 0.6], 2200); await page.waitForTimeout(800); r = await R(); check('it climbs', r.on && r.h > 6, JSON.stringify(r));
await shot('rcplane');
await hold([0, 0, 0.8, 0], 2500); r = await R(); check('it turns, still flying', r.on && r.h > 3, JSON.stringify(r));
await shot('rcplane-turn');
await press(0); await page.waitForTimeout(800); r = await R(); check('A packs it up', !r.on && r.cam === 5, '');
// the RC car
await beside();
await launch(2); r = await R(); check('the RC car is out', r.on && r.kind === 2, JSON.stringify(r));
await shot('rccar');
const a0 = await R(); await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(900); await shot('rccar-drive'); await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(800);
r = await R(); check('ZR drives it', Math.hypot(r.x - a0.x, r.z - a0.z) > 3, JSON.stringify(r));
await page.evaluate(() => { const K = window.SK; K.rc.o.x = K.rc.hx + 260; }); await page.waitForTimeout(800);
r = await R(); check('out of range: signal lost, camera back', !r.on && r.cam === 5, await text('#hud .toast'));
// the C3: drive it off, damage it, get out, save, reload
// (away from the safehouse door, where getting out would put it back in the garage)
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.own), o = new Float32Array(4); K.nearestRoad(-420, -520, o); c.h = K.streetHeading(o[0], o[2]); c.x = o[0] - Math.cos(c.h) * 1.7; c.z = o[2] + Math.sin(c.h) * 1.7; c.y = K.heightAt(c.x, c.z); });
await beside(); const before = await own();
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.own); K.walkTo(c.x - Math.cos(c.h) * 1.7, c.z + Math.sin(c.h) * 1.7, c.h); }); await settle();
await press(0); await page.waitForFunction(() => window.SK.cam() === 3 && window.SK.drive.on && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).catch(() => {});
check('A gets into the C3', await page.evaluate(() => window.SK.drive.on && !!window.SK.drive.own), '');
await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(3500); await page.evaluate(() => window.__press(7, false));
await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(1200); await page.evaluate(() => window.__press(6, false)); await page.waitForTimeout(1500);
await page.evaluate(() => window.SK.setCondition(55));
await press(0); await page.waitForFunction(() => window.SK.cam() === 5 && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1000);
const left = await own(); check('left somewhere else, damaged', !!left && Math.hypot(left.x - before.x, left.z - before.z) > 8 && left.hp <= 56, JSON.stringify(left));
await page.evaluate(() => window.SK.saveGame()); await page.waitForTimeout(1000);
await page.goto(URL0); await ready();
const back = await own(); check('after a reload: same place, heading, state', !!back && Math.hypot(back.x - left.x, back.z - left.z) < 0.3 && Math.abs(back.h - left.h) < 0.05 && Math.abs(back.hp - left.hp) <= 1, JSON.stringify(back) + ' / ' + JSON.stringify(left));
await beside(-2.4); await shot('restored');
// (seen from 90 m away: the blue car on both maps)
await jump(back.x + 60, back.z + 65); await shot('minimap-away');
await page.evaluate(() => window.SK.openBigmap(true)); await page.waitForTimeout(2500); await shot('bigmap'); for (let i = 0; i < 4; i++) { await press(0); } await page.waitForTimeout(2500); await shot('bigmap-near'); await page.evaluate(() => window.SK.openBigmap(false));
// saved while at the wheel: the car stays there and he stands by its door
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.own); K.walkTo(c.x - Math.cos(c.h) * 1.7, c.z + Math.sin(c.h) * 1.7, c.h); }); await settle();
await press(0); await page.waitForFunction(() => window.SK.cam() === 3 && window.SK.drive.on && !window.SK.seq.on, null, { polling: 200, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(800);
const at = await page.evaluate(() => { const K = window.SK; K.saveGame(); return [K.drive.veh.px, K.drive.veh.pz]; }); await page.waitForTimeout(1000);
await page.goto(URL0); await ready();
const b2 = await own(), who = await page.evaluate(() => [window.SK.player.x, window.SK.player.z]);
check('saved at the wheel: car there, he beside it', !!b2 && Math.hypot(b2.x - at[0], b2.z - at[1]) < 0.5 && Math.hypot(who[0] - b2.x, who[1] - b2.z) < 4.2 && Math.hypot(who[0] - b2.x, who[1] - b2.z) > 1, JSON.stringify(b2) + ' him ' + who.map(v => v.toFixed(1)));
await shot('restored-wheel');
// burnt out, then a reload: towed home (not lost), also after a second reload
await page.evaluate(() => { const c = window.SK.world.cars.left.find(q => q.own); c.wreck = true; c.hp = 0; window.SK.saveGame(); }); await page.waitForTimeout(1000);
await page.goto(URL0); await ready();
const g = await page.evaluate(() => window.SK.garageList().find(v => v.style === 'c3')); check('burnt out: towed home, barely alive', !await own() && g && g.at === 'home' && g.hp === 15, JSON.stringify(g));
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
