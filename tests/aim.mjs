// 0.8.2 (owner 2026-11-30): the free aim (ZL over the shoulder, the right stick moves the aim, a crosshair, red on someone; a
// shot goes where it points), the jump (X), the camera beside a parked car and a wall (never inside), the clock (time passes,
// night comes, the HUD clock), people who hit back / back off / run and the fallen who stay, crashes by weight (a scooter, a
// parked car, a wall at 14 m/s). Must print "all passed".   ONLY=aim,jump,camera,clock,npc,crash to run some.
//   SDK=/path/to/mypc-sdk.js node tests/aim.mjs <out folder>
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
    if (process.env.GAMEJS) await page.route('**/dist/game.js*', r => r.fulfill({ path: process.env.GAMEJS, contentType: 'text/javascript' }));      // (another build, to compare)
await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});   // (0.12.0: the loading screen first: nothing pressed behind it goes through)
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const T0 = Date.now(), ONLY = (process.env.ONLY || 'aim,jump,camera,clock,npc,crash,menu').split(',');
const { page, ctx } = await open('dev&fresh&story=1&arms&gfx=2&res=5&tod=0&weather=clear&nosound');
await page.mouse.click(640, 360).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.resetPolice(); });
// a clear street ahead of him: turn him (and the camera) along it
await page.evaluate(() => {
    const K = window.SK, p = K.player, h = K.streetHeading(p.x, p.z);
    K.walkTo(p.x, p.z, h); p.camYaw = h; p.camPitch = -0.1;
});
await page.waitForTimeout(1500);
const fwd = () => page.evaluate(() => { const K = window.SK, e = K.eye, l = K.look; let dx = l[0] - e[0], dz = l[2] - e[2]; const d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; });

// ---------------------------------------------------------------- 1. the free aim: the right stick moves the aim, a crosshair, hits where it points
if (ONLY.includes('aim')) {
    await page.evaluate(() => { const K = window.SK; K.arms.cur = 2; K.player.camPitch = 0.02; K.crowd.density = 0; for (const P of K.crowd.list) P.on = false; });   // the pistol, the camera level; nobody else in the line of fire (a passer-by under the crosshair reads as a hit)
    await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(1500);   // ZL held: over the shoulder
    let s = await page.evaluate(() => { const K = window.SK, x = document.querySelector('.xhair'); return { on: K.aimRay.on, x: x && x.className, cam: K.player.aimCam, k: K.player.aimK }; });
    check('aim: over the shoulder', s.on && /\bon\b/.test(s.x), 'ray ' + s.on + ', crosshair "' + s.x + '", aimK ' + s.k.toFixed(2));
    // someone standing where the crosshair points, 10 m out
    const A = await page.evaluate(() => {
        const K = window.SK, R = K.aimRay, p = K.player, x = R.ox + R.dx * 11, z = R.oz + R.dz * 11;
        const A = K.spawnAgent(1, 0, x, z, Math.atan2(p.x - x, p.z - z)); A.hostile = false; A.P.threat = false; A.P.hp = 85; A.freeze = true;
        return K.agents.list.indexOf(A);
    });
    await page.waitForTimeout(1200);
    s = await page.evaluate(() => document.querySelector('.xhair').className);
    check('aim: crosshair on him', /hit/.test(s), '"' + s + '"');
    await shot(page, 'aim-on.png');
    // the right stick turns the aim off him (it used to stay locked on him)
    const y0 = await page.evaluate(() => window.SK.player.camYaw);
    await axes(page, [0, 0, 0.7, 0]); await page.waitForTimeout(700); await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(500);
    s = await page.evaluate(() => ({ y: window.SK.player.camYaw, x: document.querySelector('.xhair').className }));
    check('aim: right stick moves it', Math.abs(s.y - y0) > 0.15 && !/hit/.test(s.x), 'yaw turned ' + ((s.y - y0) * 57.3).toFixed(0) + '°, crosshair "' + s.x + '"');
    await shot(page, 'aim-off.png');
    // a shot now misses him
    const hp0 = await page.evaluate((i) => window.SK.agents.list[i].P.hp, A);
    await press(page, 7, 120); await page.waitForTimeout(600);
    const hp1 = await page.evaluate((i) => { const K = window.SK; for (const a of K.agents.list) { a.hostile = false; a.P.threat = false; } return K.agents.list[i].P.hp; }, A);
    check('aim: off him = a miss', hp1 === hp0, 'hp ' + hp0 + ' -> ' + hp1);
    // back on him with the stick: a hit
    await axes(page, [0, 0, -0.7, 0]); await page.waitForTimeout(700); await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(600);
    await page.evaluate((i) => { const K = window.SK, R = K.aimRay, a = K.agents.list[i]; const x = R.ox + R.dx * 11, z = R.oz + R.dz * 11; a.x = a.P.x = a.P.rx = x; a.z = a.P.z = a.P.rz = z; }, A);
    let hp2 = hp1, red = '';
    for (let t = 0; t < 3 && hp2 >= hp1; t++) {
        await page.evaluate((i) => { const K = window.SK, R = K.aimRay, a = K.agents.list[i]; const x = R.ox + R.dx * 11, z = R.oz + R.dz * 11; a.x = a.P.x = a.P.rx = x; a.z = a.P.z = a.P.rz = z; a.hostile = false; a.P.threat = false; }, A);
        await page.waitForTimeout(800);
        red = await page.evaluate(() => document.querySelector('.xhair').className);
        if (t === 0) await shot(page, 'aim-arms.png');
        await press(page, 7, 120); await page.waitForTimeout(700);
        hp2 = await page.evaluate((i) => window.SK.agents.list[i].P.hp, A);
    }
    check('aim: on him = a hit', hp2 < hp1, 'hp ' + hp1 + ' -> ' + Math.round(hp2) + ', crosshair "' + red + '"');
    await page.evaluate(() => window.__press(6, false));
    await page.evaluate(() => { const K = window.SK; for (const a of K.agents.list) { a.on = false; a.P.on = false; a.hostile = false; } K.arms.cur = 0; K.resetPolice(); });
    await page.waitForTimeout(1500);
    s = await page.evaluate(() => document.querySelector('.xhair').className);
    check('aim: crosshair gone after', !/\bon\b/.test(s), '"' + s + '"');
}
// ---------------------------------------------------------------- 1b. moving while aiming: he faces the aim, walks / runs lightly, never sprints;
// the assist levels (0: nothing pulls the aim; 10: it is drawn to someone near the crosshair); the crosshair's colour and size
if (ONLY.includes('aim')) {
    await page.evaluate(() => { const K = window.SK; K.arms.cur = 2; K.player.camPitch = 0.02; K.ctl.assist = 5; K.ctl.ver++; });
    await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(1200);
    const y0 = await page.evaluate(() => window.SK.player.camYaw);
    await axes(page, [0, -1, 0, 0]); await press(page, 10, 120); await page.waitForTimeout(1500);   // full push + L3 (the sprint)
    let s = await page.evaluate(() => { const p = window.SK.player; let d = p.h - p.camYaw; d -= Math.round(d / 6.2832) * 6.2832; return { sp: p.speed, d }; });
    check('aim+move: no sprint', s.sp > 1.8 && s.sp < 2.7, 'full push + L3 while aiming: ' + s.sp.toFixed(2) + ' m/s (a light run)');
    check('aim+move: faces the aim', Math.abs(s.d) < 0.05, 'body ' + (s.d * 57.3).toFixed(1) + '° from the aim');
    await axes(page, [1, 0, 0, 0]); await page.waitForTimeout(1500);
    s = await page.evaluate(() => { const p = window.SK.player; let d = p.h - p.camYaw; d -= Math.round(d / 6.2832) * 6.2832; return { sp: p.speed, d, vx: p.vx, vz: p.vz, cy: p.camYaw }; });
    const side = (s.vx * -Math.cos(s.cy) + s.vz * Math.sin(s.cy)) / (Math.hypot(s.vx, s.vz) || 1);
    check('aim+move: strafes', Math.abs(s.d) < 0.05 && Math.abs(side) > 0.9, 'stick right: moving ' + (side * 100).toFixed(0) + ' % sideways, body ' + (s.d * 57.3).toFixed(1) + '° from the aim');
    await shot(page, 'aim-strafe.png');
    await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(800);
    // the assist: someone ~2° off the line; level 0 leaves the aim alone, level 10 draws it to him
    const pull = async (lv) => page.evaluate(async (lv) => {
        const K = window.SK, R = K.aimRay, p = K.player; K.ctl.assist = lv;
        for (const a of K.agents.list) { a.on = false; a.P.on = false; a.hostile = false; }
        const yaw = Math.atan2(R.dx, R.dz) + 0.035, x = R.ox + Math.sin(yaw) * 12, z = R.oz + Math.cos(yaw) * 12;
        const A = K.spawnAgent(1, 0, x, z, 0); A.hostile = false; A.P.threat = false; A.P.y = K.heightAt(x, z);
        const y0 = p.camYaw; await new Promise(r => setTimeout(r, 2500));
        A.on = false; A.P.on = false;
        let d = p.camYaw - y0; d -= Math.round(d / 6.2832) * 6.2832; return d;
    }, lv);
    const p0 = await pull(0); let p10 = 0; for (let k = 0; k < 3 && Math.abs(p10) <= 0.01; k++) p10 = await pull(10);   // (a slow frame in the cloud can miss the pull: up to three tries)
    check('assist 0: no pull', Math.abs(p0) < 0.005, 'aim moved ' + (p0 * 57.3).toFixed(2) + '°');
    check('assist 10: pulled', Math.abs(p10) > 0.01, 'aim moved ' + (p10 * 57.3).toFixed(2) + '° toward him');
    // the crosshair's colour and size
    await page.evaluate(() => { const K = window.SK; K.ctl.assist = 5; K.ctl.xcol = 1; K.ctl.xsize = 3; K.ctl.ver++; });
    await page.waitForTimeout(800);
    s = await page.evaluate(() => { const x = document.querySelector('.xhair'), cs = getComputedStyle(x.firstChild); return { c: cs.backgroundColor, w: x.getBoundingClientRect().width }; });
    check('crosshair: colour, size', /92, 255, 122/.test(s.c) && s.w > 60, s.c + ', ' + s.w.toFixed(0) + ' px wide');
    await shot(page, 'aim-green-xl.png');
    await page.evaluate(() => { const K = window.SK; K.ctl.xcol = 0; K.ctl.xsize = 1; K.ctl.ver++; });
    await page.evaluate(() => window.__press(6, false)); await page.waitForTimeout(800);
}
// ---------------------------------------------------------------- 2. the jump
if (ONLY.includes('jump')) {
    const y0 = await page.evaluate(() => window.SK.player.y);
    await page.evaluate(() => { const K = window.SK, p = K.player; window.__top = p.y; K.stopWhen(() => { if (p.y > window.__top) window.__top = p.y; return p.air && p.vy < 0.3 && p.vy > -0.3; }); });
    await press(page, await page.evaluate(() => window.SK.ctl.b[0][12]), 120);      // (0.21.1: X is Kick; the jump has a button of its own)
    await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 200, timeout: 30000 }).catch(() => {});
    const top = await page.evaluate(() => window.SK.player.y);
    await shot(page, 'jump.png');
    await page.evaluate(() => window.SK.hold(false)); await page.waitForTimeout(2500);
    const s = await page.evaluate(() => ({ y: window.SK.player.y, air: window.SK.player.air }));
    check('jump: the button jumps', top - y0 > 0.4, 'up ' + (top - y0).toFixed(2) + ' m');
    check('jump: lands', !s.air && Math.abs(s.y - y0) < 0.3, 'back at ' + (s.y - y0).toFixed(2) + ' m');
}
// ---------------------------------------------------------------- 3. the camera beside a parked car and a wall: never inside them
if (ONLY.includes('camera')) {
    const r = await page.evaluate(async () => {
        const K = window.SK, p = K.player, P = K.world.cars.parked;
        let c = null, bd = 1e9; for (const q of P) { if (q.si > 3) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; c = q; } }
        if (!c) return null;
        // stand beside it on the street's side (0.9 m from its flank)
        const sx = Math.cos(c.h), sz = -Math.sin(c.h);
        let side = 1; if (K.insideBuilding(c.x + sx * 2.2, c.y + 1, c.z + sz * 2.2)) side = -1;
        K.walkTo(c.x + sx * 2.0 * side, c.z + sz * 2.0 * side, c.h);
        return { x: c.x, z: c.z, y: c.y, h: c.h, si: c.si, side };
    });
    const bad = [];
    let worst = null;
    if (r) for (let k = 0; k < 12; k++) {
        await page.evaluate((k) => { const p = window.SK.player; p.camYaw = k * Math.PI / 6; p.camPitch = -0.15; }, k);
        await page.waitForTimeout(700);
        const q = await page.evaluate((r) => {
            const K = window.SK, e = K.eye, dx = e[0] - r.x, dz = e[2] - r.z, sh = Math.sin(r.h), ch = Math.cos(r.h);
            const lz = dx * sh + dz * ch, lx = dx * ch - dz * sh;
            const inCar = Math.abs(lz) < 2.2 && Math.abs(lx) < 0.9 && e[1] < r.y + 1.5;
            const p = K.player; return { inCar, inWall: K.insideBuilding(e[0], e[1], e[2]), d: Math.hypot(e[0] - p.x, e[2] - p.z) };
        }, r);
        if (q.inCar || q.inWall) bad.push(k * 30 + '°' + (q.inCar ? ' car' : ' wall'));
        if (!worst || q.d < worst.d) { worst = { d: q.d, k }; }
    }
    check('camera: never in the car', r && bad.length === 0, r ? '12 directions round him beside a parked car: ' + (bad.join(', ') || 'none inside') + '; nearest ' + worst.d.toFixed(2) + ' m' : 'no parked car');
    if (worst) { await page.evaluate((k) => { const p = window.SK.player; p.camYaw = k * Math.PI / 6; }, worst.k); await page.waitForTimeout(900); await shot(page, 'camera-car.png'); }
    // against a building's wall: back to it, camera behind him = into the wall
    const w = await page.evaluate(() => {
        const K = window.SK, p = K.player;
        for (let r = 4; r < 40; r += 2) for (let a = 0; a < 16; a++) {
            const h = a * Math.PI / 8, x = p.x + Math.sin(h) * r, z = p.z + Math.cos(h) * r;
            if (K.insideBuilding(x, K.heightAt(x, z) + 1, z)) {
                // step back out of it to 0.7 m from the wall, facing away
                for (let t = r; t > 0; t -= 0.1) { const bx = p.x + Math.sin(h) * t, bz = p.z + Math.cos(h) * t; if (!K.insideBuilding(bx, K.heightAt(bx, bz) + 1, bz)) { const ox = p.x + Math.sin(h) * (t - 0.7), oz = p.z + Math.cos(h) * (t - 0.7); K.walkTo(ox, oz, h + Math.PI); p.camYaw = h + Math.PI; p.camPitch = -0.1; return { h }; } }
            }
        }
        return null;
    });
    await page.waitForTimeout(1500);
    const q = w && await page.evaluate(() => { const K = window.SK, e = K.eye, p = K.player; return { inWall: K.insideBuilding(e[0], e[1], e[2]), d: Math.hypot(e[0] - p.x, e[2] - p.z) }; });
    check('camera: never in a wall', w && !q.inWall, w ? 'back to a wall, camera ' + q.d.toFixed(2) + ' m behind him, ' + (q.inWall ? 'INSIDE' : 'outside') : 'no wall found');
    if (w) await shot(page, 'camera-wall.png');
}
// ---------------------------------------------------------------- 4. the clock: time passes, night comes
if (ONLY.includes('clock')) {
    await page.evaluate(() => window.SK.setClock(19 * 60 + 50));
    const a = await page.evaluate(() => ({ m: window.SK.clock.min, t: window.SK.todNow() }));
    await page.waitForTimeout(8000);
    const b = await page.evaluate(() => ({ m: window.SK.clock.min, t: window.SK.todNow(), txt: (document.querySelector('.clk') || {}).textContent }));
    check('clock: runs', b.m > a.m + 1, (a.m / 60).toFixed(2) + ' h -> ' + (b.m / 60).toFixed(2) + ' h in 8 s, light ' + a.t.toFixed(2) + ' -> ' + b.t.toFixed(2) + ', HUD "' + b.txt + '"');
    await page.evaluate(() => window.SK.setClock(22 * 60 + 30)); await page.waitForTimeout(2500);
    const n = await page.evaluate(() => ({ t: window.SK.todNow(), txt: (document.querySelector('.clk') || {}).textContent }));
    check('clock: night', n.t > 1.95 && /^22:3/.test(n.txt || ''), 'light ' + n.t.toFixed(2) + ' (2 = night), HUD "' + n.txt + '"');
    await shot(page, 'clock-night.png');
    await page.evaluate(() => window.SK.setClock(12 * 60)); await page.waitForTimeout(1500);
}
// ---------------------------------------------------------------- 5. people: hit with fists, some hit back, some back off, some run; the fallen stay on the ground
if (ONLY.includes('npc')) {
    const r = await page.evaluate(() => {
        const K = window.SK, p = K.player, C = K.crowd, near = [];
        for (let i = 0; i < C.active; i++) { const P = C.list[i]; if (P.on && !P.agent && P.down <= 0 && !P.inRoom && !P.seatArr) near.push(P); }
        near.sort((a, b) => ((a.rx - p.x) ** 2 + (a.rz - p.z) ** 2) - ((b.rx - p.x) ** 2 + (b.rz - p.z) ** 2));
        // three of them brought to him, a step apart along where he faces (on the street he stands on)
        const fx = Math.sin(p.h), fz = Math.cos(p.h);
        for (let k = 0; k < 3 && k < near.length; k++) { const P = near[k], x = p.x + fx * 1.1 + fz * (k - 1) * 1.2, z = p.z + fz * 1.1 - fx * (k - 1) * 1.2; P.x = P.rx = x; P.z = P.rz = z; P.y = K.heightAt(x, z); P.free = 0; P.watch = 0; P.fear = 0; P.ox = P.oz = 0; }
        if (near.length < 3) return { n: near.length };
        K.arms.cur = 0;
        const n0 = K.agents.list.filter(a => a.on && a.hostile).length;
        const A = near[0], B = near[1], D = near[2];
        // move them to him (fists reach)
        A.brave = 0.95; K.hurt(A, 18, p.x, p.z, false);
        const fought = K.agents.list.filter(a => a.on && a.hostile).length > n0;
        B.brave = 0.6; K.hurt(B, 18, p.x, p.z, false); const backs = { stag: B.stag > 0 || B.hurtT > 0, sp: 0, free: 0 }; window.__B = B;   // (0.9.4: a stagger first, then away)
        D.brave = 0.6; K.hurt(D, 200, p.x, p.z, false);
        window.__D = D;
        for (const a of K.agents.list) if (a.on && a.hostile) { a.on = false; a.P.on = false; a.hostile = false; }
        return { n: near.length, fought, backs, down: D.down > 0, d0: [D.rx, D.rz] };
    });
    if (r.n < 3) check('people: near him', false, r.n + ' people in the crowd');
    else {
        check('people: a bold one hits back', r.fought, 'became a fighter: ' + r.fought);
        await page.waitForTimeout(3500);
        const b2 = await page.evaluate(() => { const B = window.__B, p = window.SK.player; return { free: B.free, fear: B.fear, sp: B.speed, d: Math.hypot(B.rx - p.x, B.rz - p.z) }; });
        check('people: others back off', r.backs.stag && (b2.free > 0 || b2.fear > 0 || b2.d > 3), 'staggered ' + r.backs.stag + ', then ' + (b2.free > 0 ? 'off at ' + b2.sp.toFixed(1) + ' m/s' : b2.fear > 0 ? 'cowering' : 'at ' + b2.d.toFixed(1) + ' m'));
        await page.waitForTimeout(9000);
        const d = await page.evaluate(() => { const K = window.SK, D = window.__D; return { on: D.on, down: D.down, y: D.y, g: K.heightAt(D.rx, D.rz), wall: K.insideBuilding(D.rx, D.y + 0.3, D.rz), x: D.rx, z: D.rz }; });
        check('people: the fallen stay', d.on && Math.abs(d.y - d.g) < 0.3 && !d.wall, 'still there ' + d.on + ', ' + Math.hypot(d.x - r.d0[0], d.z - r.d0[1]).toFixed(1) + ' m from where he fell, ' + (d.y - d.g).toFixed(2) + ' m above the ground, in a wall: ' + d.wall);
    }
    await page.evaluate(() => window.SK.resetPolice());
}
// ---------------------------------------------------------------- 6. crashes: a scooter, a parked car and a wall at the same speed
if (ONLY.includes('crash')) {
    const res = {};
    for (const kind of ['none', 'scooter', 'car', 'wall']) {
        const out = await page.evaluate((kind) => {
            const K = window.SK, p = K.player, D = K.drive;
            // a straight, empty 30 m of street
            let sx = p.x, sz = p.z, h = K.streetHeading(sx, sz), ok = false;
            for (let t = 0; t < 2 && !ok; t++, h += Math.PI) {
                ok = true; for (let d = -3; d < 30; d += 1) { const x = sx + Math.sin(h) * d, z = sz + Math.cos(h) * d; if (K.insideBuilding(x, K.heightAt(x, z) + 1, z) || !K.onStreet(x, z, 0)) { ok = false; break; } }
            }
            if (!ok) h -= Math.PI;
            if (D.on) K.getOut && 0;
            K.drv(sx, sz, h);
            return { sx, sz, h, ok };
        }, kind);
        await page.waitForTimeout(1800);
        const r = await page.evaluate(({ kind, out }) => {
            const K = window.SK, D = K.drive, v = D.veh, fx = Math.sin(out.h), fz = Math.cos(out.h);
            let o = null;
            if (kind === 'scooter' || kind === 'car') {
                const want = kind === 'scooter' ? 4 : 1, P = K.world.cars.parked;
                o = P.find(c => c.si === want && (c.x - v.px) ** 2 + (c.z - v.pz) ** 2 > 400) || P.find(c => c.si === want);
                // (since 0.10.8 only 2-4 parked vehicles are near him: none of the kind wanted, one of the others made it)
                if (!o) { o = P.find(c => c.si !== 1 && c.si !== 4) || P.find(c => c.si !== want); if (o) { o.si = want; o.style = want === 4 ? 'scooter' : 'sedan'; o.lean = 0; } }
                if (!o) return { err: 'no parked ' + kind };
                o.x = v.px + fx * 9; o.z = v.pz + fz * 9; o.h = out.h + 1.57; o.y = K.heightAt(o.x, o.z); o.kvx = o.kvz = o.kw = 0;
                window.__o = o; window.__o0 = [o.x, o.z];
            }
            if (kind === 'wall') {                                // a wall: the nearest building straight ahead of a chosen heading
                const ray = (h) => { for (let d = 3; d < 25; d += 0.25) { const x = v.px + Math.sin(h) * d, z = v.pz + Math.cos(h) * d; if (K.insideBuilding(x, K.heightAt(x, z) + 1, z)) return d; } return -1; };
                for (let a = 0; a < 64; a++) {                       // (a wall met head-on: the rays either side hit at about the same distance)
                    const h = a * Math.PI / 32, hit = ray(h), l = ray(h - 0.12), r2 = ray(h + 0.12);
                    if (hit > 9 && hit < 20 && l > 0 && r2 > 0 && Math.abs(l - hit) < 0.8 && Math.abs(r2 - hit) < 0.8) { K.drv(v.px + Math.sin(h) * (hit - 9.5), v.pz + Math.cos(h) * (hit - 9.5), h); out.h = h; break; }
                }
            }
            const V = K.drive.veh, f2x = Math.sin(out.h), f2z = Math.cos(out.h);
            V.vx = f2x * 14; V.vz = f2z * 14; V.wx = V.wy = V.wz = 0;
            const S = []; window.__S = S; let n = 0;
            K.stopWhen(() => { S.push(Math.sqrt(V.vx * V.vx + V.vz * V.vz)); return ++n >= 75; });
            return { h: out.h };
        }, { kind, out });
        if (r.err) { check('crash: ' + kind, false, r.err); continue; }
        await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 200, timeout: 60000 }).catch(() => {});
        const m = await page.evaluate((kind) => {
            const S = window.__S, o = window.__o, K = window.SK;
            let drop = 0; for (let i = 1; i < S.length; i++) drop = Math.max(drop, S[i - 1] - S[i]);
            const end = S[S.length - 1], res = { start: S[0], end, drop, hp: K.drive.hp };
            if (o && kind !== 'none' && kind !== 'wall') { res.moved = Math.hypot(o.x - window.__o0[0], o.z - window.__o0[1]); res.ov = Math.hypot(o.kvx, o.kvz); res.lean = o.lean || 0; }
            return res;
        }, kind);
        if (kind === 'car' || kind === 'scooter') await shot(page, 'crash-' + kind + '.png');
        if (kind === 'wall') await shot(page, 'crash-wall.png');
        res[kind] = m;
        console.log('     ' + kind.padEnd(8) + ' speed ' + m.start.toFixed(1) + ' -> ' + m.end.toFixed(1) + ' m/s, biggest drop in a step ' + m.drop.toFixed(2) + (m.moved !== undefined ? ', it moved ' + m.moved.toFixed(2) + ' m, sliding ' + m.ov.toFixed(1) + ' m/s, lean ' + m.lean.toFixed(2) : '') + ', condition ' + m.hp.toFixed(0));
        await page.evaluate(() => { window.SK.hold(false); window.__o = null; });
        await page.waitForTimeout(600);
    }
    if (res.scooter && res.car && res.wall && res.none) {
        const lost = k => res.none.end - res[k].end;
        check('crash: scooter < car < wall', lost('scooter') < lost('car') && lost('car') < lost('wall'), 'speed lost: scooter ' + lost('scooter').toFixed(1) + ', car ' + lost('car').toFixed(1) + ', wall ' + lost('wall').toFixed(1) + ' m/s');
        check('crash: scooter flung', res.scooter.moved > 1 && Math.abs(res.scooter.lean) > 1, 'moved ' + res.scooter.moved.toFixed(1) + ' m, on its side ' + (Math.abs(res.scooter.lean) > 1));
        check('crash: car shoved', res.car.moved > 0.3, 'moved ' + res.car.moved.toFixed(2) + ' m');
    }
}
// ---------------------------------------------------------------- 7. Settings > Controls > Aiming (screenshots: the assist bar, the crosshair preview), English and Arabic
if (ONLY.includes('menu')) {
    for (const lang of ['en', 'ar']) {
        const pg = lang === 'en' ? page : (await open('dev&fresh&story=1&gfx=2&res=5&tod=0&weather=clear&nosound', 'ar')).page;
        const key = async (k, n) => { for (let i = 0; i < (n || 1); i++) { await pg.keyboard.press(k); await pg.waitForTimeout(150); } };
        const focusTo = async (re) => { for (let i = 0; i < 40; i++) { const t = await pg.evaluate(() => { const f = document.querySelector('.gm-list .f'); return f ? f.textContent : ''; }); if (re.test(t)) return true; await key('ArrowDown'); } return false; };
        await pg.mouse.click(640, 360).catch(() => {}); await pg.waitForTimeout(300);
        for (let t = 0; t < 3 && !(await pg.evaluate(() => window.SK.menuState.open)); t++) { await press(pg, 9, 450); await pg.waitForTimeout(800); }
        await focusTo(/Settings|الإعدادات/); await key('Enter'); await pg.waitForTimeout(400);
        await focusTo(/Controls|التحكم/); await key('Enter'); await pg.waitForTimeout(400);
        const a = await focusTo(/Aim assist|مساعدة التصويب/);
        await key(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft', 2); await pg.waitForTimeout(300);
        const v = await pg.evaluate(() => window.SK.ctl.assist);
        check(lang + ': aim assist row', a && v === 3, 'level ' + v + ' after two presses toward less');
        await shot(pg, 'menu-assist-' + lang + '.png');
        await focusTo(/Crosshair colour|لون علامة/); const c0 = await pg.evaluate(() => window.SK.ctl.xcol); await key(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight'); await pg.waitForTimeout(400);
        const xc = await pg.evaluate(() => ({ c: window.SK.ctl.xcol, prev: document.querySelectorAll('.xhair.prev').length }));
        check(lang + ': crosshair colour row', xc.c === c0 + 1 && xc.prev === 2, 'colour ' + c0 + ' -> ' + xc.c + ', previews ' + xc.prev);
        await shot(pg, 'menu-xcol-' + lang + '.png');
        await pg.evaluate(() => { const K = window.SK; K.ctl.assist = 5; K.ctl.xcol = 0; K.ctl.ver++; });
        check(lang + ': no page errors', pg.errors.length === 0, pg.errors.slice(0, 3).join(' | '));
    }
}
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
