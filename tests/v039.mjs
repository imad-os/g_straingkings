// (0.39.0) the release's visible things, each with a picture: the Tesla (its body, hardened lock, tracker, autopilot along the GPS),
// a street race's three rivals waiting and racing, a quadcopter circuit's glowing gates (and a run through them), the sea
// see-through near a swimmer, a traffic scooter knocked out of the traffic by his car.
//   SDK=/path/to/mypc-sdk.js node tests/v039.mjs <out folder>   (ONLY=tesla,race,gates,swim,knock)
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
const ONLY = (process.env.ONLY || 'tesla,race,gates,swim,knock').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const ANGLE = process.env.ANGLE || 'd3d11';
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&gfx=0&res=5&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
await page.evaluate(() => { const K = window.SK; K.setClock(12 * 60); });

if (ONLY.includes('tesla')) {
    await page.evaluate(() => window.SK.walkTo(1250, 330, 1.2)); await settle();
    await page.evaluate(() => window.SK.spawnVehicle(17)); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => { const K = window.SK, c = K.world.cars.left[K.world.cars.left.length - 1]; c.tesla = true; c.fixed = false; K.locks.on = true; const L = K.lockOf(c, false, false); K.locks.on = false; return { style: c.style, lock: L }; });
    check(r.style === 'tesla', 'Tesla spawned (' + r.style + ')'); check(r.lock === 3, 'Tesla lock tier ' + r.lock);
    await shot('tesla_parked');
    // autopilot: in a Tesla on the avenue, a destination 400 m on
    await page.evaluate(() => { const K = window.SK, a = K.roadAt(1250, 330); K.driveIn(a[0], a[1], a[2], 'tesla', [0.92, 0.92, 0.93]); });
    await settle();
    const go = await page.evaluate(() => { const K = window.SK, v = K.drive.veh, h = v.yaw(); K.navSet('pin', 'pin', 'test', v.px + Math.sin(h) * 400, v.pz + Math.cos(h) * 400); return true; });
    await page.waitForTimeout(2500);
    const on = await page.evaluate(() => window.SK.autoOn());
    check(on, 'autopilot engages with a destination');
    const p0 = await page.evaluate(() => [window.SK.drive.veh.px, window.SK.drive.veh.pz, window.SK.drive.trk]);
    check(p0[2] === 1, 'a Tesla has its tracker');
    await page.waitForTimeout(12000);
    const p1 = await page.evaluate(() => [window.SK.drive.veh.px, window.SK.drive.veh.pz, window.SK.tesla.auto, Math.round(window.SK.drive.veh.speed * 3.6)]);
    const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    check(moved > 40, 'autopilot drove ' + Math.round(moved) + ' m (' + p1[3] + ' km/h, still on: ' + p1[2] + ')');
    await shot('tesla_autopilot');
    await page.evaluate(() => { window.SK.autoOff(); window.SK.setWanted(1); });
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => window.SK.heat.trk === true || window.SK.tesla.tracked), 'wanted in a tracked Tesla: the police know');
    await page.evaluate(() => { window.SK.resetPolice(); window.SK.walkTo(1250, 330, 0); });
}
if (ONLY.includes('race')) {
    const S = await page.evaluate(() => { const S = window.SK.SHOPS.find(q => q.id === 'corniche'); return [S.px, S.pz]; });
    await page.evaluate((S) => window.SK.walkTo(S[0] - 6, S[1] - 6, 0.6), S); await settle();
    await page.waitForTimeout(1500);
    const n = await page.evaluate(() => window.SK.racers.N.length);
    check(n === 3, 'three rivals wait at the race start (' + n + ')');
    await shot('race_waiting');
    await page.evaluate((S) => { const K = window.SK, a = K.roadAt(S[0], S[1]); K.driveIn(a[0], a[1], a[2], 'sedan'); }, S); await settle();
    const ok = await page.evaluate(() => { const K = window.SK; return K.startRace(K.SHOPS.find(q => q.id === 'corniche')); });
    check(ok, 'race started');
    await page.waitForTimeout(9000);
    const r = await page.evaluate(() => { const K = window.SK; return { place: K.jobs.place, moved: K.racers.N.map(N => Math.round(N.cum[N.i] + N.s)), obj: K.mission.obj }; });
    check(r.moved.every(d => d > 20), 'rivals racing: ' + r.moved.join(', ') + ' m; ' + r.obj);
    await shot('race_running');
    await page.evaluate(() => window.SK.cancelJob && window.SK.cancelJob());
}
if (ONLY.includes('gates')) {
    await page.evaluate(() => { const K = window.SK; if (K.drive.on) K.leaveCar(); const C = K.CIRCUITS[0]; K.walkTo(C.x - C.sx * 0.6, C.z - C.sz * 0.62, 0.6); }); await settle();
    await page.evaluate(() => { const K = window.SK, p = K.player; K.droneAt(0, p.x, p.z, 0.6); }); await page.waitForTimeout(1500);
    const g = await page.evaluate(() => { const K = window.SK, c = K.circ; return { id: c.C && c.C.id, n: c.n }; });
    check(g.id === 'dq_mendoubia' && g.n === 10, 'Mendoubia circuit shown: ' + g.id + ' ' + g.n + ' gates');
    // the drone lifted to the first gate's height, behind it, looking through
    await page.evaluate(() => { const K = window.SK, c = K.circ, o = K.rc.o, h = c.gh[0]; o.x = c.gx[0] - Math.sin(h) * 14; o.z = c.gz[0] - Math.cos(h) * 14; o.y = c.gy[0]; o.ground = false; o.vx = o.vy = o.vz = 0; });
    await page.waitForTimeout(1200); await shot('gates_start');
    // through every gate in turn (placed either side of each gate's plane)
    for (let i = 0; i < g.n; i++) {
        await page.evaluate((i) => { const K = window.SK, c = K.circ, o = K.rc.o, h = c.gh[i], fl = c.gk[i] === 2; o.x = c.gx[i] - (fl ? 0 : Math.sin(h) * 1.5); o.z = c.gz[i] - (fl ? 0 : Math.cos(h) * 1.5); o.y = c.gy[i] + (fl ? 1.5 : 0); o.vx = o.vy = o.vz = 0; }, i);
        await page.waitForTimeout(250);
        await page.evaluate((i) => { const K = window.SK, c = K.circ, o = K.rc.o, h = c.gh[i], fl = c.gk[i] === 2; o.x = c.gx[i] + (fl ? 0 : Math.sin(h) * 1.5); o.z = c.gz[i] + (fl ? 0 : Math.cos(h) * 1.5); o.y = c.gy[i] - (fl ? 1.5 : 0); o.vx = o.vy = o.vz = 0; }, i);
        await page.waitForTimeout(250);
        if (i === 3) await shot('gates_run');
    }
    const fin = await page.evaluate(() => { const K = window.SK; return { on: K.circ.on, last: K.circ.last, best: K.jobs.best.dq_mendoubia }; });
    check(!fin.on && fin.best > 0, 'circuit finished: ' + fin.last.toFixed(1) + ' s, best ' + fin.best);
    await shot('gates_done');
    await page.evaluate(() => window.SK.rcEnd && window.SK.rcEnd(''));
}
if (ONLY.includes('swim')) {
    const m = await page.evaluate(() => { const K = window.SK, q = K.moor(469.8, -596); return [q[3], q[4]]; });
    await page.evaluate((m) => window.SK.walkTo(m[0], m[1], 0), m); await settle();
    await page.evaluate(() => { const K = window.SK, M = K.MOORS[0], p = K.player; p.x += M[2] * 12; p.z += M[3] * 12; });
    await page.waitForTimeout(4000);
    const s = await page.evaluate(() => window.SK.player.swim);
    check(!!s, 'swimming');
    await shot('swim_a'); await page.waitForTimeout(300); await shot('swim_b');
}
if (ONLY.includes('knock')) {
    // a scooter of the traffic put 12 m ahead of his car on the avenue, his car driven into it at ~50 km/h
    await page.evaluate(() => { const K = window.SK, a = K.roadAt(1250, 330); K.driveIn(a[0], a[1], a[2], 'suv'); }); await settle();
    const r = await page.evaluate(async () => {
        const K = window.SK, M = K.world.cars.moving, n0 = K.world.cars.left.length;
        let m = null; for (let t = 0; t < 40 && !m; t++) { const v = K.drive.veh; m = M.find(q => !q.far && (q.si === 4 || q.si === 5) && Math.hypot(q.x - v.px, q.z - v.pz) < 150); if (!m) await new Promise(r => setTimeout(r, 250)); }
        if (!m) m = M.find(q => !q.far && q.si !== 3);
        // his car put 11 m behind it, on its heading, then driven into it
        K.driveIn(m.x - Math.sin(m.h) * 11, m.z - Math.cos(m.h) * 11, m.h, 'suv');
        K.cruise(24); for (let t = 0; t < 30 && !K.world.cars.left.slice(n0).some(c => c.knocked); t++) await new Promise(r => setTimeout(r, 200)); K.cruise(null);
        const L = K.world.cars.left, k = L.slice(n0).find(c => c.knocked);
        return { si: m.si, out: !!k, kv: k ? Math.round(Math.hypot(k.kvx, k.kvz) * 10) / 10 : 0, lean: k ? k.lean : 0 };
    });
    check(r.out, 'traffic vehicle (si ' + r.si + ') knocked out of the traffic, sliding ' + r.kv + ' m/s, lean ' + r.lean);
    await page.waitForTimeout(500); await shot('knock');
}
console.log(errors.length ? 'page errors:\n' + errors.slice(0, 5).join('\n') : 'no page errors');
console.log(fails.length || errors.length ? 'FAILED: ' + fails.join('; ') : 'all passed');
await browser.close(); server.close();
