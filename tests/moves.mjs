// 0.74.0 (docs/XBOX_TV_PLAN.md step 3): nobody changes pose or turns round in a single frame, and feet stay where they are put
// down. Every drawn frame a person's joints (head, hands, feet) and heading are read as they are drawn (SK.boneNow); the jump of
// a joint from one frame to the next is compared with the fades on and off (SK.EASE.on). Pictures of each move, step by step.
//   SDK=/path/to/mypc-sdk.js [PART=street|hero|acts|film] node tests/moves.mjs <out folder>     Must print "all passed".
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots'), PART = process.env.PART || '';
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(40) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => { const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] }); })();`;
const errors = [];
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })).newPage();
if (PART !== 'street') await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&tod=0&weather=clear&nosound&arms`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 500, timeout: 120000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {});
// what is read each drawn frame: V.rec(P, seconds) -> the largest jump of a joint (m), of the heading (rad), the planted foot's slide
await page.evaluate(() => {
    const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; K.talk.first = 1e9; K.crowd.frozen = true;
    const B = new Float32Array(12), J = [5, 9, 13, 17, 21], V = window.V = {};
    // the joints as drawn, in the world: head, left / right hand, the feet
    V.joints = (P, W) => {
        const c = Math.cos(P.rh), s = Math.sin(P.rh), sc = 0.9 + P.col[3] / 255 * 0.2, out = [];
        for (const b of J) { if (P.live >= 0) { const o = (P.live * 22 + b) * 12; for (let i = 0; i < 12; i++) B[i] = K.liveF[o + i]; } else K.boneNow(P, b, B, 0); const r = K.crowd.J.rest[P.body][b], x = (B[0] * r[0] + B[1] * r[1] + B[2] * r[2] + B[3]) * sc, y = (B[4] * r[0] + B[5] * r[1] + B[6] * r[2] + B[7]) * sc, z = (B[8] * r[0] + B[9] * r[1] + B[10] * r[2] + B[11]) * sc;
            out.push(W ? [P.rx + c * x + s * z, P.y + y, P.rz - s * x + c * z] : [x, y, z]); }
        return out; };
    V.log = null;
    K.EASE.tap = () => { const L = V.log; if (!L || !L.P.on || K.EASE.t === L.t0) return; L.t += L.t0 < 0 ? 0 : K.EASE.t - L.t0; L.t0 = K.EASE.t;
        L.rows.push({ t: L.t, j: V.joints(L.P, false), w: V.joints(L.P, true), h: L.P.rh, x: L.P.rx, z: L.P.rz, sp: L.P.sp, lw: L.P.lw, fr: L.P.free, e: L.P.e, c: Object.keys(K.crowd.J.clips).find(k => K.crowd.J.clips[k] === L.P.clip) }); };
    V.start = (P) => { V.log = { P, t: 0, t0: -1, rows: [] }; };
    V.stop = () => { const R = V.log.rows; V.log = null; let jump = 0, at = '', turn = 0; const slide = [], sp = [];
        for (let i = 1; i < R.length; i++) {
            const a = R[i - 1], b = R[i], n = Math.max(1, Math.round((b.t - a.t) * 60)); let m = 0;
            for (let k = 0; k < 5; k++) m = Math.max(m, Math.hypot(b.j[k][0] - a.j[k][0], b.j[k][1] - a.j[k][1], b.j[k][2] - a.j[k][2]) / n);
            if (m > jump) { jump = m; at = a.c + '>' + b.c + ' @' + (b.t - R[0].t).toFixed(2); }
            let d = Math.abs(b.h - a.h) % 6.2832; if (d > Math.PI) d = 6.2832 - d; turn = Math.max(turn, d / n);
            const v = Math.hypot(b.x - a.x, b.z - a.z) / (b.t - a.t);
            if (v > 0.8 && b.e <= 0) sp.push(v); }
        // a foot is down when its ball is within 2 cm of its lowest height in the run: then it should not move over the ground
        const V0 = R.map((r, i) => i ? Math.hypot(r.x - R[i - 1].x, r.z - R[i - 1].z) / (r.t - R[i - 1].t) : 0), even = (i) => i > 22 && Math.abs(V0[i] - V0[i - 20]) < 0.25 && Math.abs(R[i].h - R[i - 20].h) < 0.05;   // (at an even speed, straight on)
        for (const f of [3, 4]) { let lo = 9; for (let i = 0; i < R.length; i++) if (even(i) && R[i].e <= 0) lo = Math.min(lo, R[i].j[f][1]);
            for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], v = Math.hypot(b.x - a.x, b.z - a.z) / (b.t - a.t); if (v < 0.8 || !even(i) || b.e > 0 || Math.max(a.j[f][1], b.j[f][1]) > lo + 0.02) continue; slide.push(Math.hypot(b.w[f][0] - a.w[f][0], b.w[f][2] - a.w[f][2]) / (b.t - a.t) / v); } }
        slide.sort((a, b) => a - b);
        return { n: R.length, jump: +jump.toFixed(3), at, turn: +(turn * 57.3).toFixed(1), slide: slide.length ? +slide[slide.length >> 1].toFixed(2) : -1, sp: sp.length ? +Math.max(...sp).toFixed(1) : 0, lw: +Math.max(...R.map(r => r.lw || 0)).toFixed(2) }; };
    // the biggest changes from one drawn frame to the next, in his own space and in the world, each with its moment
    V.tops = () => { const R = V.log.rows; V.log = null; const a = [];
        for (let i = 1; i < R.length; i++) { const p = R[i - 1], q = R[i], n = Math.max(1, Math.round((q.t - p.t) * 60)); let m = 0, w = 0; for (let k = 0; k < 5; k++) { m = Math.max(m, Math.hypot(q.j[k][0] - p.j[k][0], q.j[k][1] - p.j[k][1], q.j[k][2] - p.j[k][2]) / n); w = Math.max(w, Math.hypot(q.w[k][0] - p.w[k][0], q.w[k][1] - p.w[k][1], q.w[k][2] - p.w[k][2]) / n); } a.push([+m.toFixed(3), +w.toFixed(3), p.c + '>' + q.c, +q.t.toFixed(2)]); }
        const top = (k) => { const o = []; for (const r of a.slice().sort((x, y) => y[k] - x[k])) { if (o.every(z => Math.abs(z[3] - r[3]) > 0.12)) o.push(r); if (o.length > 2) break; } return o; };
        return { pose: top(0), world: top(1) }; };
    V.until = (t) => new Promise(r => { const q = () => K.world.time >= t ? r() : setTimeout(q, 5); q(); });
    V.eye = null;
    V.cam = (P, side, dist, up) => { const a = P.rh + side; K.eye[0] = P.rx + Math.sin(a) * dist; K.eye[2] = P.rz + Math.cos(a) * dist; K.eye[1] = P.y + (up || 1.1); K.look[0] = P.rx; K.look[1] = P.y + 0.9; K.look[2] = P.rz; };
});
const sleep = (ms) => page.waitForTimeout(ms);
// n pictures of P, `every` seconds apart, from the side (rad from his front), put side by side in one file
const film = async (name, get, n, every, side, dist, W) => {
    const shots = []; const w = W || 200;
    for (let i = 0; i < n; i++) {
        await page.evaluate(async ([get, every, side, dist, i]) => { const K = window.SK, P = eval(get); if (i) { const t = K.world.time + every - 0.001; K.stopWhen(() => K.world.time >= t); K.hold(false); const t0 = performance.now(); while (!K.isHeld() && performance.now() - t0 < 4000) await new Promise(r => setTimeout(r, 4)); } else K.hold(true); window.V.cam(P, side, dist); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); window.V.cam(P, side, dist); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, [get, every, side, dist, i]);
        shots.push((await page.screenshot({ clip: { x: 480 - w / 2, y: 90, width: w, height: 400 }, type: 'png' })).toString('base64'));
    }
    await page.evaluate(() => window.SK.hold(false));
    const p2 = await page.context().newPage(); await p2.setViewportSize({ width: Math.min(n, 9) * w, height: 400 * Math.ceil(n / 9) });
    await p2.setContent('<body style="margin:0;background:#000;line-height:0;font-size:0">' + shots.map(s => `<img src="data:image/png;base64,${s}">`).join('') + '</body>'); await p2.waitForTimeout(100);
    await p2.screenshot({ path: path.join(OUT, name + '.png') }); await p2.close();
};
// an open straight stretch: the longest clear run near where he starts
const spot = await page.evaluate(() => { const K = window.SK, p = K.player, r = K.roadAt(p.x, p.z); K.walkTo(r[0] - Math.sin(r[2]) * 3, r[1] - Math.cos(r[2]) * 3, r[2]); return r; });
await sleep(500);

if (!PART || PART === 'street') {
    const put = (o) => page.evaluate(([S, o]) => { const K = window.SK, dx = Math.sin(S[2]), dz = Math.cos(S[2]); for (const P of K.crowd.list) if (!P.agent) P.on = false; const P = K.crowd.list[K.placePed(S[0] + dx * o.a, S[1] + dz * o.a, S[2] + (o.h || 0), 0)]; window.P = P; if (o.clip) { P.clip = K.crowd.J.clips[o.clip]; P.pc = null; } return true; }, [spot, o]);
    const run = async (label, setup, act, secs, on) => { await page.evaluate((on) => { window.SK.EASE.on = on; }, on); await put(setup); await sleep(250); await page.evaluate(() => window.V.start(window.P)); await sleep(80); await page.evaluate(act); await sleep(secs * 1000); return page.evaluate(() => window.V.stop()); };
    const H = 'const K = window.SK, P = window.P;';
    const cases = [
        ['talking, then runs from behind', { a: 6, clip: 'talk' }, H + 'K.flee(P, P.h + Math.PI, 2);', 2.6],
        ['standing, then hurries off', { a: 6, clip: 'idle' }, H + 'K.flee(P, P.h + 1.6, 1);', 2.2],
        ['running, changes his mind', { a: 6, clip: 'talk' }, H + 'K.flee(P, P.h, 2); setTimeout(() => K.flee(P, P.h + 2.6, 2), 900);', 2.8]
    ];
    for (const [name, setup, act, secs] of cases) {
        const a = await run(name, setup, act, secs, true), b = await run(name, setup, act, 0.7, false);
        check(name, a.jump < 0.13 && a.jump < b.jump && a.turn < 8.5 && a.slide < 0.25, 'jump ' + a.jump + ' m (' + a.at + '), without fades ' + b.jump + ' (' + b.at + '); turn ' + a.turn + ' deg a frame; foot slide ' + a.slide + ' of ' + a.sp + ' m/s; run in the walk ' + a.lw);
    }
    // a shot near them: down on the ground, then off at a run
    for (const on of [true, false]) {
        const r = await run('cower', { a: 6, clip: 'talk' }, H + "P.fear = 1.2; P.stand = true; P.speed = 0; P.clip = K.crowd.J.clips.cower; P.frame = 20; P.h += 2;", on ? 2.8 : 0.7, on);
        if (on) check('covers up, then runs', r.jump < 0.13 && r.turn < 10, JSON.stringify(r)); else console.log('     without fades: ' + JSON.stringify(r));
    }
    await page.evaluate(() => { window.SK.EASE.on = true; });
    await put({ a: 6, clip: 'talk' }); await sleep(200);
    await page.evaluate(() => { const K = window.SK, P = window.P; K.hold(true); K.flee(P, P.h + Math.PI, 2); });
    await film('01-talk-to-run', 'window.P', 18, 0.05, 1.57, 3.4);
    await put({ a: 2, clip: 'talk' }); await page.evaluate(() => { const K = window.SK, P = window.P; K.flee(P, P.h, 2); }); await sleep(1600);
    await film('02-running', 'window.P', 9, 0.075, 1.57, 3.4);
    await page.evaluate(() => { const P = window.P; P.speed = 3.2; P.free = 3; }); await sleep(900);
    await film('03-jogging', 'window.P', 9, 0.085, 1.57, 3.4);
    await put({ a: 2, clip: 'idle' }); await page.evaluate(() => { const K = window.SK, P = window.P; K.flee(P, P.h, 1); }); await sleep(1200);
    await film('04-hurrying', 'window.P', 9, 0.1, 1.57, 3.4);
}
if (!PART || PART === 'hero') {
    // the hero at each speed: walking, jogging, sprinting (a held speed, along the street)
    await page.evaluate(() => { window.SK.EASE.on = true; for (const P of window.SK.crowd.list) P.on = false; });
    const stick = (y) => page.evaluate((y) => { window.__pad.axes[1] = y; window.__pad.timestamp++; }, y);
    const press = async (i) => { await page.evaluate((i) => window.__press(i, true), i); await sleep(120); await page.evaluate((i) => window.__press(i, false), i); };
    for (const [name, y, run, wait, lo, hi] of [['he walks', -0.5, false, 900, 1.0, 1.6], ['he jogs', -1, false, 1000, 3.2, 4], ['he sprints', -1, true, 1500, 5.8, 8]]) {
        await page.evaluate((S) => window.SK.walkTo(S[0], S[1], S[2]), spot); await sleep(300);
        await stick(y); if (run) { await sleep(300); await press(10); } await sleep(wait);
        await page.evaluate(() => window.V.start(window.SK.player.P)); await sleep(1200);
        const r = await page.evaluate(() => window.V.stop());
        check(name + ': his feet stay put', r.sp >= lo && r.sp <= hi && r.slide >= 0 && r.slide < 0.25 && r.jump < 0.16, JSON.stringify(r));
        await film({ 'he walks': '05', 'he jogs': '06', 'he sprints': '07' }[name] + name.replace(/ /g, '-'), 'window.SK.player.P', 9, 0.075, 1.57, 3.6);
        await stick(0); await sleep(500);
    }
}
if (!PART || PART === 'acts' || PART === 'film') {
    const HERO = 'window.SK.player.P', D = 'const K = window.SK, p = K.player;';
    const home = () => page.evaluate((S) => { const K = window.SK; K.EASE.on = true; K.aimHold(false); K.arms.act = 0; K.arms.have[1] = K.arms.have[2] = K.arms.have[6] = true; K.arms.cur = 0; if (K.drive.on) K.onFoot(); K.world.cars.left.length = 0; K.walkTo(S[0], S[1], S[2]); K.player.knockT = 0; K.player.act = null; }, spot);
    const car = D + "const h = p.h + Math.PI / 2, x = p.x - Math.cos(h) * 2.4 + Math.sin(h) * 0.3, z = p.z + Math.sin(h) * 2.4 + Math.cos(h) * 0.3; K.world.cars.left.push({ style: 'sedan', si: 1, x, y: K.heightAt(x, z), z, h, c: K.PAINTS[6], lights: 0, lean: 0 });";
    // (the bat's blow is that fast in the library's own clip: 0.59 m in a frame, more or less as the frames fall; the rest of it is what is checked)
    // name, set up, start, how long (s), pictures: how many, every (s), side, distance
    const acts = [
        ['jump', '', 'window.SK.jump();', 1.6, 9, 0.12, 1.57, 3.4],
        ['aim', D + 'K.arms.cur = 2;', 'window.SK.aimHold(true); setTimeout(() => window.SK.aimHold(false), 700);', 1.5, 9, 0.05, 0.9, 3],
        ['rifle', D + 'K.arms.cur = 6;', 'window.SK.aimHold(true); setTimeout(() => window.SK.aimHold(false), 700);', 1.5, 9, 0.05, 0.9, 3],
        ['knocked-down', '', D + 'p.knockT = p.knockDur = 2.6;', 3.2, 18, 0.18, 1.57, 3.6],
        ['getting-in', car, D + 'K.startEnter();', 3.2, 18, 0.13, 2.6, 4.6],
        ['getting-out', car, '', 2.6, 18, 0.11, 2.6, 4.6],
        ['rifle-taken', '', D + 'K.arms.cur = 6; setTimeout(() => { K.arms.cur = 0; }, 700);', 1.5, 9, 0.05, 0.9, 3],
        ['bat', D + 'K.arms.cur = 1;', 'window.__press(3, true); setTimeout(() => window.__press(3, false), 120);', 1.6, 9, 0.1, 1.57, 3.2]
    ];
    for (const [name, setup, act, secs, n, every, side, dist] of acts) {
        if (only.length && !only.includes(name)) continue;
        const prep = async () => { await home(); if (setup) await page.evaluate(setup); await sleep(700);
            if (name === 'getting-out') { await page.evaluate(() => window.SK.getIn()); await page.waitForFunction(() => window.SK.drive.on && !window.SK.seq.on, null, { polling: 50, timeout: 8000 }).catch(() => {}); await sleep(700); } };
        const start = name === 'getting-out' ? 'window.SK.getOut();' : act;
        if (PART !== 'film') {
            const got = {};
            for (const on of [true, false]) { await prep(); await page.evaluate((on) => { window.SK.EASE.on = on; window.V.start(window.SK.player.P); }, on); await sleep(60); await page.evaluate(start); await sleep(secs * 1000); got[on] = await page.evaluate(() => window.V.tops()); }
            const a = got.true, b = got.false;
            check(name, a.pose.length > 0 && a.pose[0][0] <= ({ jump: 0.26, 'knocked-down': 0.35, bat: 0.65 }[name] || 0.16) && (name === 'bat' ? (a.pose[1] || [0])[0] < 0.25 : a.pose[0][0] < b.pose[0][0]), 'pose ' + JSON.stringify(a.pose) + ' world ' + JSON.stringify(a.world)); console.log('     without fades: ' + JSON.stringify(b.pose));
        } else { await prep(); await page.evaluate(start); await film('act-' + name, HERO, n, every, side, dist, 220); }
    }
}
check('no errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
