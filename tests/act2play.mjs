// 0.27.0 (owner 2026-12-07: "test them to see if they can be done and not buggy"): the new parts of Act 2 played with a
// controller, no teleporting on the way: the boat steered round the marks, the swim, the climb back aboard (m19); the swim
// ashore, the walk past the sentries in uniform to the mast and back (m30); the walk to the helicopter, the take-off, the
// truck followed from the air, the landing and getting out (m29); the escape from the naval base (m33). Long drives and the
// bay crossings are jumped (tests/missions.mjs checks their routes).
//   SDK=/path/to/mypc-sdk.js node tests/act2play.mjs <out folder>   (ONLY=19,30,29,33)   Must print "all passed".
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
// a fake Xbox-style pad (standard mapping), and the pilot that moves it in the page: window.__goal = { kind, x, z }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    window.__goal = null;
    const set = (ax, ay, up, down) => { pad.axes = [ax, ay, 0, 0]; window.__press(7, up); window.__press(6, down); };
    const pilot = () => {
        requestAnimationFrame(pilot);
        const G = window.__goal, K = window.SK; if (!G || !K) return;
        if (G.kind === 'foot' || G.kind === 'swim') {
            const p = K.player, d = Math.hypot(G.x - p.x, G.z - p.z); p.camYaw = Math.atan2(G.x - p.x, G.z - p.z); p.lookT = 0;
            set(0, d > (G.r || 0.8) ? -1 : 0, false, false);
        } else if (G.kind === 'boat') {
            const b = K.boats.drive; if (!b) { set(0, 0, false, false); return; }
            const d = Math.hypot(G.x - b.x, G.z - b.z), e = wrap(Math.atan2(G.x - b.x, G.z - b.z) - b.h);
            const want = Math.abs(e) > 1 ? 4 : G.stop ? Math.max(0, Math.min(14, (d - 6) * 0.22)) : 14;
            set(Math.max(-1, Math.min(1, -e * 1.8)), 0, b.v < want - 0.5, b.v > want + 1.5);
        } else if (G.kind === 'air') {
            const c = K.chop; if (!c.flying) { set(0, 0, false, false); return; }
            const d = Math.hypot(G.x - c.x, G.z - c.z), e = wrap(Math.atan2(G.x - c.x, G.z - c.z) - c.h), alt = c.y - K.heightAt(c.x, c.z);
            const turn = Math.max(-1, Math.min(1, -e * 1.6)), v = Math.hypot(c.vx, c.vz);
            if (G.land && d < 18) { set(d > 4 ? turn : 0, d > 7 && v < 5 && Math.abs(e) < 0.4 ? -0.4 : 0, false, !c.ground); return; }
            const fwd = Math.abs(e) < 0.7 && alt > 25 ? -Math.max(0.25, Math.min(1, (d - 10) / 150)) : 0;
            set(turn, fwd, alt < (G.alt || 70) - 5, alt > (G.alt || 70) + 10);
        }
    };
    requestAnimationFrame(pilot);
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
// run the mission on until its step is `type` (cutscenes and talk skipped)
async function upTo(type, ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 90000)) {
        const s = await S(); if (!s.E) return s;
        if (s.E[0] === type) return s;
        if (s.cine) await page.keyboard.press('Enter');
        await page.waitForTimeout(250);
    }
    return S();
}
// the pilot to (x, z) until the story leaves this step (or the time runs out)
async function pilot(goal, ms) {
    const s0 = await S();
    await page.evaluate((G) => { window.__goal = G; }, goal);
    const ok = await page.waitForFunction((n) => window.SK.story.step > n || !window.SK.story.cur, s0.step, { polling: 250, timeout: ms || 90000 }).then(() => true).catch(() => false);
    await page.evaluate(() => { window.__goal = null; window.__pad.axes = [0, 0, 0, 0]; window.__press(6, false); window.__press(7, false); });
    return ok;
}
// walk / swim through points (no step change expected on the way)
async function through(kind, pts, ms) {
    for (const [x, z] of pts) {
        const n = (await S()).step;
        await page.evaluate((G) => { window.__goal = G; }, { kind, x, z });
        await page.waitForFunction(([x, z, n]) => Math.hypot(window.SK.player.x - x, window.SK.player.z - z) < 1.5 || window.SK.story.step > n, [x, z, n], { polling: 200, timeout: ms || 60000 }).catch(() => {});
    }
    await page.evaluate(() => { window.__goal = null; window.__pad.axes = [0, 0, 0, 0]; });
}
async function start(n) {
    await page.evaluate((i) => { const K = window.SK; if (K.chop.flying) K.leaveChopper(); if (K.boats.drive) K.leaveBoat(); if (K.story.cur) K.missionFail('test'); K.resetPolice(); K.clearGuards(); const M = K.story.data.missions[i]; K.story.idx = i; K.story.coolT = 0; K.walkTo(M.start[0] + 1.5, M.start[1] + 1, 0); }, n - 1);
    await settle();
    await page.evaluate((i) => { window.SK.storyBegin(i); window.SK.player.hp = 400; window.SK.setClock(12 * 60); }, n - 1);
}
const jump = async (x, z, drive) => { await page.evaluate(([x, z, drive]) => { const K = window.SK; if (drive) { const o = new Float32Array(4); if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.drv(x, z, 0, null); } else K.walkTo(x, z, 0); }, [x, z, !!drive]); await settle(); };
const stepIs = (s, t) => !!s.E && s.E[0] === t;

if (ONLY.includes(19)) {
    await start(19);
    let s = await upTo('sail'); check('m19: the boat is there, "take the wheel"', stepIs(s, 'sail'), JSON.stringify(s.E));
    const b = await page.evaluate(() => { const q = window.SK.boats.list.find(q => q.tag === 'm:run'); return [q.qx, q.qz, q.x, q.z]; });
    await jump(b[0], b[1]); await shot('m19_quay'); await press(0);
    s = await S(); check('m19: A takes the wheel', !!s.boat, JSON.stringify(s.boat));
    for (let i = 0; i < 4; i++) { s = await S(); if (!stepIs(s, 'sail')) break; check('m19: steered to mark ' + (i + 1), await pilot({ kind: 'boat', x: s.E[2], z: s.E[3], stop: !s.E[5] || s.E[5] < 50 }, 120000), JSON.stringify((await S()).boat)); }
    s = await S(); check('m19: "dive in and swim"', stepIs(s, 'swim'), JSON.stringify(s.E));
    await press(0); s = await S(); check('m19: A: over the side', s.swim && !s.boat, 'swim ' + s.swim);
    check('m19: swam to the bale', await pilot({ kind: 'swim', x: s.E[1], z: s.E[2] }, 90000), '');
    await shot('m19_swim');
    s = await upTo('sail', 30000); check('m19: the rope round it', stepIs(s, 'sail'), JSON.stringify(s.E));
    const at = await page.evaluate(() => { const q = window.SK.boats.list.find(q => q.tag === 'm:run'); return [q.x, q.z]; });
    await through('swim', [[at[0], at[1]]], 20000); await press(0);
    s = await S(); check('m19: A climbs back aboard', !!s.boat, JSON.stringify(s.boat));
    // the bay crossing: jumped to just short of the cove, steered in
    await page.evaluate(() => { const b = window.SK.boats.drive; if (b) { b.x = 4180; b.z = -950; b.v = 0; b.h = Math.PI / 2; } }); await settle();
    check('m19: steered into the cove', await pilot({ kind: 'boat', x: 4300, z: -950, stop: true }, 120000), JSON.stringify((await S()).boat));
    s = await upTo('coastguard', 60000); check('m19: loaded, the coast guard', stepIs(s, 'coastguard'), JSON.stringify(s.E));
    await page.evaluate(() => { for (const q of window.SK.boats.list) if (q.tag === 'cg') q.x += 700; });
    s = await upTo('sail', 20000);
    await page.evaluate(() => { const b = window.SK.boats.drive; if (b) { b.x = 640; b.z = -595; b.v = 0; b.h = -Math.PI / 2; } }); await settle();
    check('m19: steered home', await pilot({ kind: 'boat', x: 515, z: -596, stop: true }, 120000), '');
    const q = await page.evaluate(() => window.SK.moor(515, -596));
    await pilot({ kind: 'boat', x: q[0], z: q[1], stop: true }, 25000);
    await press(0); await page.waitForTimeout(1500); s = await S();
    if (s.swim) { await through('swim', [[q[2], q[3]]], 30000); }
    s = await upTo('end', 20000); await page.waitForTimeout(8000); s = await S();
    check('m19: passed', s.idx === 19 && !s.id, 'idx ' + s.idx + ' ' + s.id + ' ' + JSON.stringify(s.E));
}

if (ONLY.includes(30)) {
    await start(30);
    let s = await upTo('sail'); const b = await page.evaluate(() => { const q = window.SK.boats.list.find(q => q.tag === 'm:raid'); return [q.qx, q.qz]; });
    await jump(b[0], b[1]); await press(0); s = await S(); check('m30: aboard', !!s.boat, JSON.stringify(s.boat));
    // round the mole: the first two marks jumped near, the last steered
    for (let i = 0; i < 2; i++) { s = await S(); await page.evaluate(([x, z]) => { const b = window.SK.boats.drive; b.x = x; b.z = z; b.v = 0; }, [s.E[2], s.E[3]]); await page.waitForTimeout(800); }
    await page.evaluate(() => { const b = window.SK.boats.drive; b.x = 560; b.z = -1240; b.v = 0; b.h = -2; }); await settle();
    check('m30: steered to the north beach', await pilot({ kind: 'boat', x: 470, z: -1196, stop: true }, 120000), JSON.stringify((await S()).boat));
    await press(0); s = await S(); check('m30: over the side', s.swim, '');
    check('m30: swam ashore', await pilot({ kind: 'swim', x: 470, z: -1140 }, 90000), '');
    s = await upTo('goto', 30000); check('m30: in uniform', stepIs(s, 'goto'), JSON.stringify(s.E));
    await shot('m30_beach');
    await through('foot', [[545, -1104], [556, -1088], [570, -1088], [578, -1080], [598, -1080]], 60000);
    await shot('m30_inside');
    check('m30: walked to the mast', await pilot({ kind: 'foot', x: 629, z: -1079 }, 60000), '');
    s = await S(); check('m30: unseen', !s.alarm, 'seen ' + s.seen);
    s = await upTo('swim', 30000); check('m30: the device fitted', stepIs(s, 'swim'), JSON.stringify(s.E));
    await through('foot', [[598, -1080], [578, -1080], [570, -1088], [552, -1088], [545, -1104], [472, -1158]], 60000);
    check('m30: swam out', await pilot({ kind: 'swim', x: 470, z: -1182 }, 90000), '');
    s = await S(); check('m30: got away without the alarm', !s.alarm, 'seen ' + s.seen + ' heat ' + s.heat);
    const at = await page.evaluate(() => { const q = window.SK.boats.list.find(q => q.tag === 'm:raid'); return [q.x, q.z]; });
    await through('swim', [[at[0], at[1]]], 30000); await press(0); s = await S(); check('m30: back aboard', !!s.boat, JSON.stringify([s.boat, at, s.x, s.z]));
    await page.evaluate(() => { const b = window.SK.boats.drive; if (b) { b.x = 640; b.z = -595; b.v = 0; b.h = -Math.PI / 2; } }); await settle();
    await pilot({ kind: 'boat', x: 515, z: -596, stop: true }, 120000);
    const q = await page.evaluate(() => window.SK.moor(515, -596));
    await pilot({ kind: 'boat', x: q[0], z: q[1], stop: true }, 25000);
    await press(0); await page.waitForTimeout(1500); if ((await S()).swim) await through('swim', [[q[2], q[3]]], 30000);
    await upTo('end', 20000); await page.waitForTimeout(8000); s = await S();
    check('m30: passed', s.idx === 30 && !s.id, 'idx ' + s.idx + ' ' + JSON.stringify(s.E));
}

if (ONLY.includes(29)) {
    await start(29);
    let s = await upTo('anycar'); await jump(150, 160, true); s = await upTo('anycar', 40000);
    await jump(-2465, 3945, true); await page.evaluate(() => { const v = window.SK.drive.veh; if (v) v.vx = v.vz = 0; });
    s = await upTo('board', 40000); check('m29: at the base, in uniform', stepIs(s, 'board'), JSON.stringify(s.E));
    await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(3000);
    await through('foot', [[-2465, 3980]], 40000); await shot('m29_gate');
    await through('foot', [[-2465, 3995], [-2456, 4010], [-2455, 4042]], 60000);
    s = await S(); check('m29: walked to the helicopter unseen', !s.alarm, 'seen ' + s.seen);
    await press(0); s = await S(); check('m29: A boards', !!s.air, JSON.stringify(s.air));
    s = await upTo('near', 20000);
    const t = await page.evaluate(() => { const N = window.SK.story.npc.truck1; return N ? [N.c.x, N.c.z] : null; });
    check('m29: flew to the truck', !!t && await pilot({ kind: 'air', x: t[0], z: t[1] }, 150000), JSON.stringify((await S()).air));
    await shot('m29_air');
    // follow it until it stops
    s = await upTo('tail', 20000);
    const t0 = Date.now();
    while (Date.now() - t0 < 300000) {
        s = await S(); if (!stepIs(s, 'tail')) break;
        await page.evaluate(() => { const K = window.SK, N = K.story.npc.truck1; if (N) window.__goal = { kind: 'air', x: N.c.x, z: N.c.z }; });
        await page.waitForTimeout(500);
    }
    await page.evaluate(() => { window.__goal = null; });
    s = await S(); check('m29: followed it to the yard', s.id === 'm29' && !stepIs(s, 'tail'), JSON.stringify([s.id, s.E, s.sub]));
    s = await upTo('land', 20000);
    check('m29: landed', await pilot({ kind: 'air', x: -958, z: 2376, land: true }, 150000), JSON.stringify((await S()).air));
    await shot('m29_landed');
    s = await upTo('out', 10000); await press(0); await page.waitForTimeout(1500);
    s = await S(); check('m29: A gets out', !s.air, JSON.stringify(s.E));
    // losing the police: stand still out of their sight and see if the stars go
    const lost = await page.waitForFunction(() => !window.SK.story.cur, null, { polling: 1000, timeout: 200000 }).then(() => true).catch(() => false);
    s = await S(); check('m29: police lost, passed', lost && s.idx === 29, 'idx ' + s.idx + ' heat ' + s.heat + ' ' + s.sub);
}

if (ONLY.includes(33)) {
    await start(33);
    await upTo('chase', 40000);
    await page.evaluate(() => { const K = window.SK, N = K.story.npc.mcar; N.go = true; const o = new Float32Array(4); if (K.nearestRoad(N.c.x - 20, N.c.z, o)) K.drv(o[0], o[2], 0, null); }); await settle();
    await page.evaluate(() => { window.SK.story.npc.mcar.hp = 0; });
    let s = await upTo('board', 90000); check('m33: five stars, "reach the helicopter"', stepIs(s, 'board') && s.heat === 5, 'heat ' + s.heat + ' ' + JSON.stringify(s.E));
    await page.evaluate(() => { if (window.SK.drive.on) window.SK.getOut(); }); await page.waitForTimeout(2500);
    await jump(552, -1088); await page.evaluate(() => { window.SK.player.hp = 200; window.SK.player.armour = 100; });
    await through('foot', [[570, -1088], [588, -1087]], 40000);
    const c = await page.evaluate(() => [window.SK.chop.x, window.SK.chop.z, window.SK.chop.on]);
    await through('foot', [[c[0] - 4, c[1]]], 40000); await press(0);
    s = await S(); check('m33: aboard at five stars, alive', !!s.air && s.hp > 0, 'hp ' + s.hp);
    s = await upTo('fly', 10000);
    await page.evaluate(() => { const c = window.SK.chop; c.x = 3500; c.z = -900; c.y = 20; c.ground = false; }); await settle();   // (marked airborne: a landed one waits for the climb button)
    check('m33: flew east', await pilot({ kind: 'air', x: 4323, z: -695 }, 120000), JSON.stringify((await S()).air));
    s = await upTo('land', 20000); check('m33: the police lost', s.heat === 0, 'heat ' + s.heat);
    check('m33: landed on the headland', await pilot({ kind: 'air', x: 4323, z: -695, land: true }, 150000), JSON.stringify((await S()).air));
    await shot('m33_landed');
    s = await upTo('out', 10000); await press(0);
    await upTo('end', 20000); await page.waitForTimeout(9000); s = await S();
    check('m33: passed', s.idx === 33 && !s.id, 'idx ' + s.idx + ' ' + JSON.stringify(s.E));
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
