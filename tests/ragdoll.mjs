// 0.9.2: people hit by vehicles (src/sim/ragdoll.js). On a long straight street, his car held at a speed (SK.cruise) drives
// into someone placed ahead (SK.placePed), and the checks read the ragdoll's measures:
//   very low speed: a stumble, no ragdoll; low: a ragdoll, up again; medium: onto the bonnet, up again limping; high: thrown
//   high and far, dead; a glancing hit at the corner: pushed aside; reversing into him; hit again while lying (no reset);
//   a body thrown into someone else (a second ragdoll); six at once (the time per step).
// Every ragdoll: no length stretched over 12 %, no jump of the pelvis, nothing below the ground, no NaN. Pictures of the moments.
//   SDK=/path/to/mypc-sdk.js node tests/ragdoll.mjs <out folder> [case names...]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : process.argv.slice(3);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!(f === process.env.GAMEJS || f.startsWith(ROOT)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
await page.waitForTimeout(2000);
// a long straight street near the centre: the first main-street piece of 70 m without a bend
const spot = await page.evaluate(() => {
    const R = window.SK.world.area.roads;
    for (const r of R) {
        if (r.cls > 2 || r.cls < 1) continue;
        const p = r.p;
        for (let i = 0; i + 3 < p.length; i += 3) for (let j = i + 3; j < p.length; j += 3) {
            const dx = p[j] - p[i], dz = p[j + 2] - p[i + 2], L = Math.hypot(dx, dz);
            if (L < 75) continue;
            let ok = true; for (let k = i + 3; k < j; k += 3) { const ex = p[k] - p[i], ez = p[k + 2] - p[i + 2]; if (Math.abs(ex * dz - ez * dx) / L > 0.6) { ok = false; break; } }
            if (!ok) break;
            if (Math.hypot(p[i], p[i + 2]) > 900) break;
            return { x: p[i], z: p[i + 2], h: Math.atan2(dx, dz), L };
        }
    }
    return null;
});
check('a straight street', !!spot, spot ? `at ${spot.x.toFixed(0)}, ${spot.z.toFixed(0)}, ${spot.L.toFixed(0)} m` : 'none');
if (!spot) { await browser.close(); server.close(); process.exit(1); }

// one run: the car from 18 m back of the spot (along h), the person at the spot (offset to the side, facing ph), the car held
// at `speed` (< 0: reversing: the car placed past him, its tail toward him). Returns the person's ragdoll measures over time.
// the car (first call: placed, then the tiles load) and the person(s) ahead of it on its line (second call)
const PLACE = ({ spot, speed, side, back, ped2, walk, ph }) => {
        const K = window.SK, sh = Math.sin(spot.h), ch = Math.cos(spot.h);
        K.cruise(null); window.__T = { log: [] };
        if (K.setWanted) K.setWanted(0); if (K.resetPolice) K.resetPolice(); K.ragClear();   // (each case starts clean: no police after the last one's crimes)
        const rev = speed < 0, cx = spot.x - sh * back * (rev ? -1 : 1), cz = spot.z - ch * back * (rev ? -1 : 1);
        if (!window.__settled) { K.drv(cx, cz, spot.h, null); return null; }
        // (the car is put on the nearest lane: the person on its actual line, `back` ahead of it, `side` to its right)
        const v = K.drive.veh, fl = Math.hypot(v.R[6], v.R[8]), fx = v.R[6] / fl, fz = v.R[8] / fl, dir = rev ? -1 : 1;
        const ox = v.px + fx * back * dir, oz = v.pz + fz * back * dir, hh = Math.atan2(fx, fz);
        const px = ox + fz * side, pz = oz - fx * side;
        const i = K.placePed(px, pz, ph === undefined ? hh + Math.PI / 2 : hh + ph, walk || 0);
        let j = -1; if (ped2) j = K.placePed(ox + fx * 7.5 * dir, oz + fz * 7.5 * dir, hh + Math.PI, 0);   // (beyond where the car, braking at once, stops: only the body thrown reaches him)
        window.__T.line = [ox, oz, fx, fz]; window.__T.i = i; window.__T.j = j;
        K.cruise(speed);
        return { i, j };
    };
async function run(name, speed, opts = {}) {
    const side = opts.side || 0, back = opts.back || 16, ped2 = !!opts.second;
    const args = { spot, speed, side, back, ped2, walk: opts.walk, ph: opts.ph };
    await page.evaluate(() => { window.__settled = false; });
    await page.evaluate(PLACE, args); await settle(); await page.evaluate(() => { window.__settled = true; });
    const res = await page.evaluate(PLACE, args);
    const t0 = Date.now(); let shotTaken = 0, slot = -1, hist = [];
    while (Date.now() - t0 < (opts.secs || 14) * 1000) {
        const r = await page.evaluate(({ i, j, speed, brakeAfter }) => {
            const K = window.SK, P = K.crowd.list[i], Q = j >= 0 ? K.crowd.list[j] : null, R = K.rag.list, T = window.__T;
            const s = P.rag >= 0 ? R[P.rag] : null;
            const car = K.drive.veh;
            // the driver brakes ~0.5 s after the hit (8 m/s², as a real one), to a stop
            const now = K.world.time * 1000;                            // (game time: the machine without a GPU draws few frames)
            if ((P.rag >= 0 || P.stag > 0) && !T.hitAt) T.hitAt = now;
            if (T.hitAt && now - T.hitAt > brakeAfter) { const t = (now - T.hitAt - brakeAfter) / 1000, v = Math.sign(speed) * Math.max(0, Math.abs(speed) - 8 * t); K.cruise(v); }
            return { st: s ? s.st : 0, rag: P.rag, stag: P.stag, down: P.down, on: P.on, limp: P.limp, x: P.rx, z: P.rz, y: P.y,
                m: s ? { maxH: s.maxH, stretch: s.stretch, jump: s.jump, top: s.top, dist: s.dist, sev: s.sev, dead: s.dead, pel: Array.from(s.x.slice(0, 3)), g: s.g[0], nan: s.x.some(v => !isFinite(v)), low: s.x[1] - s.g[0] } : null,
                q: Q ? Q.rag : -2, sec: K.rag.secondary, stg: K.rag.staggers, car: Math.hypot(car.vx, car.vz) };
        }, { i: res.i, j: res.j, speed, brakeAfter: opts.brakeAfter === undefined ? 500 : opts.brakeAfter });
        hist.push(r);
        if (r.rag >= 0 && slot < 0) slot = r.rag;
        if (opts.shots && r.st === 1 && shotTaken < opts.shots.length && (Date.now() - t0) / 1000 > opts.shots[shotTaken]) {
            await page.screenshot({ path: path.join(OUT, name + '-' + (shotTaken + 1) + '.png') }); shotTaken++;
        }
        if (opts.until && opts.until(r, hist)) break;
        await page.waitForTimeout(120);
    }
    await page.evaluate(() => window.SK.cruise(null));
    await page.screenshot({ path: path.join(OUT, name + '-end.png') });
    return hist;
}
// after placing the car: the tiles around loaded (the street's heights as drawn) before anyone is placed
async function settle() { await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); }
const best = (h, f) => h.reduce((m, r) => r.m ? Math.max(m, f(r.m)) : m, 0);
const sane = (name, h) => {
    const st = best(h, m => m.stretch), jm = best(h, m => m.jump), nan = h.some(r => r.m && r.m.nan), below = h.reduce((m, r) => r.m ? Math.min(m, r.m.low) : m, 9);
    check(name + ': physical', st < 0.12 && jm < 1.2 && !nan && below > -0.05, `stretch ${(st * 100).toFixed(1)} %, pelvis step ${jm.toFixed(2)} m, lowest ${below.toFixed(2)} m, NaN ${nan}`);
};
const want = (n) => !ONLY.length || ONLY.includes(n);

if (want('stumble')) {
    const h = await run('stumble', 2.0, { secs: 30, back: 6, brakeAfter: 300, until: (r, H) => H.length > 25 && r.stag <= 0 && r.rag < 0 });
    check('very low speed: a stumble', h.some(r => r.stag > 0) && !h.some(r => r.rag >= 0), `staggers ${h[h.length - 1].stg}, ragdoll ${h.some(r => r.rag >= 0)}`);
}
if (want('low')) {
    const h = await run('low', 4.5, { secs: 16, shots: [1.2, 1.7], until: (r, H) => H.some(q => q.rag >= 0) && r.rag < 0 && r.down <= 0 });
    const any = h.some(r => r.rag >= 0), up = h.some(r => r.rag >= 0) && h[h.length - 1].rag < 0 && h[h.length - 1].on;
    check('low speed: knocked, up again', any && up, `max pelvis ${best(h, m => m.maxH).toFixed(2)} m, thrown ${best(h, m => m.dist).toFixed(1)} m, up ${up}`);
    sane('low', h);
}
if (want('medium')) {
    const h = await run('medium', 9, { secs: 22, shots: [0.9, 1.2, 1.6, 2.2], until: (r, H) => H.some(q => q.rag >= 0) && r.rag < 0 && r.down <= 0 });
    const top = best(h, m => m.top), last = h[h.length - 1];
    check('medium: onto the bonnet', top > 0, `top contacts ${top}, max pelvis ${best(h, m => m.maxH).toFixed(2)} m, thrown ${best(h, m => m.dist).toFixed(1)} m`);
    check('medium: up again, limping', last.rag < 0 && last.on && h.some(r => r.limp > 0), `rag ${last.rag}, limp ${h.some(r => r.limp > 0)}`);
    sane('medium', h);
}
if (want('high')) {
    const h = await run('high', 19, { secs: 20, back: 30, shots: [1.2, 1.5, 1.8, 2.3, 3], until: (r) => r.m && r.st === 2 });
    const mh = best(h, m => m.maxH), dist = best(h, m => m.dist), dead = h.some(r => r.m && r.m.dead);
    check('high speed: airborne, far', mh > 1.4 && dist > 8, `max pelvis ${mh.toFixed(2)} m, thrown ${dist.toFixed(1)} m` + (mh ? '' : ' (' + await page.evaluate(() => window.SK.rag.last) + ')'));
    check('high speed: killed', dead, `dead ${dead}`);
    sane('high', h);
}
if (want('side')) {
    // (up to three tries: how far a grazed person ends from the car's line differs from hit to hit, 0.9 to 5 m in 40 of them, and some are not touched at all)
    for (let k = 0; k < 3; k++) {
    const h = await run('side', 7, { side: 0.95, secs: 14, ph: 0, until: (r, H) => H.some(q => q.rag >= 0 || q.stag > 0) && r.rag < 0 && r.stag <= 0 && r.down <= 0 });
    const s0 = h[0], hit = h.find(r => r.m) || h.find(r => r.stag > 0);
    const lat = await page.evaluate(() => { const T = window.__T, P = window.SK.crowd.list[T.i], L = T.line; return (P.rx - L[0]) * L[3] - (P.rz - L[1]) * L[2]; });
    if (k < 2 && !(hit && Math.abs(lat) > 1.3)) continue;
    check('glancing hit: pushed aside', !!hit && Math.abs(lat) > 1.3, `lateral ${lat.toFixed(2)} m from the car's line (started 0.95)`);
    if (h.some(r => r.m)) sane('side', h);
    break;
    }
}
if (want('reverse')) {
    const h = await run('reverse', -5, { secs: 14, back: 10, until: (r, H) => H.some(q => q.rag >= 0) && r.rag < 0 && r.down <= 0 });
    const hit = h.some(r => r.rag >= 0), thrown = best(h, m => m.dist);
    check('reversing into him', hit && thrown > 0.5, `ragdoll ${hit}, thrown ${thrown.toFixed(1)} m back`);
    sane('reverse', h);
}
if (want('again')) {
    // knocked at 8 m/s, lying: the car comes back and touches him again at 3 m/s
    // (he may be up again before the car is there: then once more, up to four times; lying when it came and not moved is a fault)
    for (let k0 = 0; k0 < 4; k0++) {
    let h = await run('again1', 8, { secs: 20, until: (r) => r.st === 2 });
    const w0 = await page.evaluate(() => window.SK.rag.wakes);
    const before = await page.evaluate(() => { const P = window.SK.crowd.list[window.__T.i]; return [P.rx, P.rz, P.rag]; });
    h = await page.evaluate(({ b }) => {
        const K = window.SK, P = K.crowd.list[window.__T.i], car = K.drive.veh, h = Math.atan2(P.rx - car.px, P.rz - car.pz);
        if (K.setWanted) K.setWanted(0); if (K.resetPolice) K.resetPolice();
        K.drv(P.rx - Math.sin(h) * 7, P.rz - Math.cos(h) * 7, h, null, true); K.cruise(3.5); return [h];   // (exactly there: aimed at him)
    }, { b: before });
    const log = [];
    for (let k = 0; k < 40; k++) { log.push(await page.evaluate(() => { const K = window.SK, P = K.crowd.list[window.__T.i], s = P.rag >= 0 ? K.rag.list[P.rag] : null; return { rag: P.rag, st: s ? s.st : 0, x: P.rx, z: P.rz, jump: s ? s.jump : 0 }; })); await page.waitForTimeout(120); if (k === 14) await page.screenshot({ path: path.join(OUT, 'again-2.png') }); }
    await page.evaluate(() => window.SK.cruise(null));
    const woke = (await page.evaluate(() => window.SK.rag.wakes)) > w0, moved = Math.hypot(log[log.length - 1].x - before[0], log[log.length - 1].z - before[1]);
    const maxStep = Math.max(...log.map(r => r.jump));
    const lay = log.findIndex(r => r.rag < 0), there = lay < 0 || lay > 16;                                  // (7 m at 3.5 m/s: about 16 looks)
    console.log('      try ' + (k0 + 1) + ': ' + (there ? 'lying when the car came' : 'up again after look ' + lay) + ', woke ' + woke);
    if (!there && !woke && k0 < 3) continue;
    check('hit again while lying', woke && moved > 0.3 && maxStep < 0.35, `woke ${woke}, moved ${moved.toFixed(2)} m, largest move of the pelvis in one step ${maxStep.toFixed(2)} m (no reset, no snap)`);
    break;
    }
}
if (want('secondary')) {
    // someone thrown (as a car would, 8 m/s along the street, a little up; no car in it) at a person standing 2 m ahead: he goes
    // down too, from the body
    const s0 = await page.evaluate(() => window.SK.rag.secondary);
    await page.evaluate(({ spot }) => { const K = window.SK; K.cruise(null); if (K.setWanted) K.setWanted(0); if (K.resetPolice) K.resetPolice(); K.ragClear();
        K.drv(spot.x - Math.sin(spot.h) * 30, spot.z - Math.cos(spot.h) * 30, spot.h, null); }, { spot });
    await settle();
    await page.evaluate(({ spot }) => { const K = window.SK, fx = Math.sin(spot.h), fz = Math.cos(spot.h);
        const i = K.placePed(spot.x, spot.z, spot.h + Math.PI, 0), q = K.placePed(spot.x + fx * 2, spot.z + fz * 2, spot.h + Math.PI, 0);
        window.__S = { i, q }; K.devThrow(K.crowd.list[i], fx * 8, 1.2, fz * 8); }, { spot });
    let sec = 0;
    for (let k = 0; k < 60; k++) { sec = (await page.evaluate(() => window.SK.rag.secondary)) - s0; if (sec > 0) break; await page.waitForTimeout(100); if (k === 3) await page.screenshot({ path: path.join(OUT, 'secondary.png') }); }
    check('a body into someone else', sec > 0, `secondary ragdolls ${sec} (a body thrown at 8 m/s at someone 2 m ahead)`);
}
if (want('six')) {
    // six people knocked at once (placed in a row across his path, a wide pass at 10 m/s) and the time per step
    const r = await page.evaluate(async ({ spot }) => {
        const K = window.SK, sh = Math.sin(spot.h), ch = Math.cos(spot.h);
        if (K.setWanted) K.setWanted(0); if (K.resetPolice) K.resetPolice(); K.ragClear();
        K.cruise(null); K.drv(spot.x - sh * 20, spot.z - ch * 20, spot.h, null);
        await new Promise(r => { const t0 = performance.now(); const w = () => (!K.streamingBusy() && performance.now() - t0 > 600) || performance.now() - t0 > 60000 ? r() : setTimeout(w, 300); w(); });
        const v = K.drive.veh, fl = Math.hypot(v.R[6], v.R[8]), fx = v.R[6] / fl, fz = v.R[8] / fl;
        const ids = [];
        for (let k = 0; k < 6; k++) { const a = 14 + k * 1.3, o = k % 2 ? 0.35 : -0.35; ids.push(K.placePed(v.px + fx * a + fz * o, v.pz + fz * a - fx * o, k, 0)); }
        K.cruise(10);
        return ids;
    }, { spot });
    const t0 = Date.now(); let peak = 0, ms = []; const ever = new Set();
    while (Date.now() - t0 < 12000) {
        const s = await page.evaluate(({ ids }) => { const K = window.SK; let n = 0, who = []; for (const i of ids) if (K.crowd.list[i].rag >= 0) { who.push(i); if (K.rag.list[K.crowd.list[i].rag].st === 1) n++; } return { n, who, ms: K.rag.ms || 0 }; }, { ids: r });
        peak = Math.max(peak, s.n); if (s.n) ms.push(s.ms); for (const w of s.who) ever.add(w);
        if (peak >= 3 && Date.now() - t0 > 2500 && Date.now() - t0 < 2700) await page.screenshot({ path: path.join(OUT, 'six.png') });
        await page.waitForTimeout(150);
    }
    await page.evaluate(() => window.SK.cruise(null));
    const avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0, mx = ms.length ? Math.max(...ms) : 0;
    const diag = await page.evaluate(() => { const K = window.SK; return K.rag.list.map(q => q.on ? q.st + (q.dead ? 'd' : '') + '@' + Math.round(Math.hypot(q.P.rx - K.drive.veh.px, q.P.rz - K.drive.veh.pz)) : '-').join(' ') + ' | last: ' + K.rag.last; });
    const sec6 = await page.evaluate(() => window.SK.rag.secondary);
    check('bodies knock others down', sec6 > 0, `${sec6} people knocked down by a thrown body (not the car) in all the cases`);
    check('several at once', ever.size >= 4, `${ever.size} of 6 thrown, ${peak} in the air in one sample` + (ever.size >= 4 ? '' : ' [' + diag + ']'));
    check('the physics\' time per step', avg < 1 && mx < 8, `average ${avg.toFixed(3)} ms, worst ${mx.toFixed(3)} ms per game step (SwiftShader machine; no GPU work in it)`);
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
