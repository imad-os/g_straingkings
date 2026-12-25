// Every mission of Acts 1, 2 and 3 played through, fast (0.16.20, owner: "some missions are not doable: do them all one by one and fix
// what makes them impossible; the GPS must reach the place and the clock must know the real way"). A bot runs each mission
// from its start: cutscenes skipped, him put in a car / on foot at each place (a teleport, not a drive), the crews and the
// cars he must stop taken down, the police dropped, kept alive. At every place to reach it checks the GPS first: a route
// that ends at the place (within 25 m) and, on a clock, that the clock leaves time for the real way (~31 km/h). Fails a
// mission that fails, sticks on a step for 90 s, or does not end in its pass.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/missions.mjs <out folder>   (ONLY=4,9: some missions, 1-based)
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&gfx=2&res=5&tod=0&weather=clear&nosound&nostory`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on && window.SK.story.data, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(1500);
const wait = (fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 250, timeout: ms || 60000 }).then(() => true).catch(() => false);
const ready = async () => { await wait(() => window.SK.LOAD.on, null, 3000); return wait(() => !window.SK.LOAD.on, null, 120000); };
const N = await page.evaluate(() => window.SK.story.data.missions.length);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(v => +v - 1) : null;

for (let mi = 0; mi < N; mi++) {
    if (ONLY && !ONLY.includes(mi)) continue;
    const id = await page.evaluate((mi) => {
        const K = window.SK, M = K.story.data.missions[mi];
        K.heat.level = 0; if (K.drive.on) K.getOut && K.getOut();
        K.story.cur = null; K.story.idx = mi; K.story.coolT = 0;
        const s = Array.isArray(M.start) ? M.start : [K.player.x, K.player.z];
        K.walkTo(s[0] + 1.5, s[1] + 1, 0);
        return M.id;
    }, mi);
    await page.waitForTimeout(150); await ready();
    await page.evaluate((mi) => window.SK.storyBegin(mi), mi);
    const log = [], gps = []; let lastKey = '', since = Date.now(), outcome = '', seen = new Set(), wave = -1; const shots = new Set();
    const t0 = Date.now();
    while (Date.now() - t0 < 900000) {
        const s = await page.evaluate((mi) => {
            const K = window.SK, S = K.story, M = S.cur, P = K.player;
            if (!M || S.idx > mi) return { over: true, idx: S.idx, banner: K.mission.banner, sub: K.mission.bannerSub };
            P.hp = Math.max(P.hp, K.F.stats.hp); P.armour = 100; P.dead = false;
            const E = M.steps[S.step] || ['?'], R = K.mission.route, n = K.mission.rn;
            return { step: S.step, E, cine: K.cine.on, gx: S.gx, gz: S.gz, tx: K.mission.tx, tz: K.mission.tz, target: K.mission.target, rn: n,
                end: n ? Math.hypot(R[n * 2 - 2] - K.mission.tx, R[n * 2 - 1] - K.mission.tz) : -1, timer: K.mission.timer, tlen: S.timerLen,
                car: K.drive.on, x: K.drive.on ? K.drive.veh.px : P.x, z: K.drive.on ? K.drive.veh.pz : P.z, ride: !!S.ride, load: K.LOAD.on };
        }, mi);
        if (s.over) { outcome = s.idx > mi ? 'passed' : 'failed: ' + s.sub; break; }
        const key = s.step + ':' + s.E[0];
        if (key !== lastKey) { lastKey = key; since = Date.now(); log.push(s.E[0]); }
        if (Date.now() - since > (s.E[0] === 'tail' || s.E[0] === 'chase' ? 400000 : 90000)) { outcome = 'stuck at step ' + s.step + ' ' + JSON.stringify(s.E).slice(0, 80); break; }
        if (s.load) { await page.waitForTimeout(400); continue; }
        if (s.cine) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); continue; }
        const t = s.E[0];
        // the GPS at each place to reach, once its route is there (from where the last step left him)
        if ((t === 'goto' || t === 'deliver' || t === 'drop') && !seen.has(s.step) && Date.now() - since > 1200) {
            seen.add(s.step);
            const far = Math.hypot(s.tx - s.x, s.tz - s.z);
            const off = await page.evaluate(([x, z, car]) => { const o = new Float32Array(4), d = window.SK.R.snapTo(x, z, car, o); return d < 1e8 ? d : 0; }, [s.tx, s.tz, s.car]);   // (how far the place itself is from the streets: an airfield, a beach)
            gps.push({ off: Math.round(off), step: s.step, t, far: Math.round(far), rn: s.rn, end: Math.round(s.end), timer: Math.round(s.timer), tlen: s.timer > 0 ? Math.round(s.tlen) : 0 });
        }
        if (t === 'anycar') await page.evaluate(() => { const K = window.SK, P = K.player, o = new Float32Array(4); if (K.nearestRoad(P.x, P.z, o)) K.drv(o[0], o[2], 0, null); });
        else if (t === 'goto') {
            if (Date.now() - since < 1500) { await page.waitForTimeout(300); continue; }
            const foot = s.E[4] === 'foot' || s.E[4] === 'ashore';
            if (s.E[4] === 'ashore') await page.evaluate(() => { const K = window.SK; if (K.boats.drive) K.leaveBoat(); });
            await page.evaluate(([x, z, foot]) => { const K = window.SK; if (foot) K.walkTo(x, z, 0); else { const o = new Float32Array(4); if (K.nearestRoad(x, z, o) && Math.hypot(o[0] - x, o[2] - z) < 6) { x = o[0]; z = o[2]; } K.drv(x, z, 0, K.drive.on ? K.drive.paint : null); const v = K.drive.veh; v.vx = v.vz = 0; } }, [s.gx, s.gz, foot]);
            await page.waitForTimeout(150); await ready();
        } else if (t === 'enter') {
            await page.evaluate((key) => { const K = window.SK, c = K.story.cars[key]; if (c) K.drv(c.x, c.z, c.h, c.c); }, s.E[1]);
            await page.waitForTimeout(150); await ready();
        } else if (t === 'deliver' || t === 'drop') {
            if (Date.now() - since < 1500) { await page.waitForTimeout(300); continue; }
            await page.evaluate(([x, z, key]) => { const K = window.SK, c = key === '_ride' ? K.story.cars._ride : K.story.cars[key]; K.drv(x, z, 0, c ? c.c : K.drive.paint); const v = K.drive.veh; v.vx = v.vz = 0; }, [s.gx, s.gz, t === 'drop' ? '_ride' : s.E[1]]);
            await page.waitForTimeout(150); await ready();
            for (let i = 0; i < 8; i++) { await page.evaluate(() => { const v = window.SK.drive.veh; if (v) { v.vx = v.vz = 0; } }); await page.waitForTimeout(250); }
        } else if (t === 'pickup') {
            const a = await page.evaluate((tag) => { const A = window.SK.agents.list.find(a => a.on && a.tag === tag); return A ? { x: A.x, z: A.z } : null; }, s.E[1]);
            if (a && !s.car || a && Math.hypot(a.x - s.x, a.z - s.z) > (s.E[2] || 10) * 0.7) {
                await page.evaluate(([x, z]) => { const K = window.SK, o = new Float32Array(4); if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.drv(x, z, 0, K.drive.on ? K.drive.paint : null); }, [a.x, a.z]);
                await page.waitForTimeout(150); await ready();
            }
            await page.evaluate(() => { const v = window.SK.drive.veh; if (v) { v.vx = v.vz = 0; } });
        } else if (t === 'kill') await page.evaluate((tag) => { const K = window.SK; for (const A of K.agents.list) if (A.on && A.tag === tag && A.P.hp > 0) K.hurt(A.P, 999, A.x + 1, A.z, true); }, s.E[1]);
        // (Act 3) the crews that come in waves: he stands at the place, those out for three seconds go down; a film with the drone: Leila's car parked 80 m off, he gets out, the drone from its boot over them
        else if (t === 'waves') {
            const far = await page.evaluate(([x, z]) => { const K = window.SK, P = K.player; if (K.drive.on || Math.hypot(P.x - x, P.z - z) > 12) { K.walkTo(x, z, 0); return true; } return false; }, [s.E[2], s.E[3]]);
            if (far) { await page.waitForTimeout(150); await ready(); }
            const w = await page.evaluate((tag) => { const K = window.SK, T = performance.now(); let n = 0; for (const A of K.agents.list) if (A.on && A.tag === tag && A.P.hp > 0) { n++; if (!A._bt || A._bs !== A.sid && A._bw !== K.story.wv) { A._bt = T; A._bw = K.story.wv; } if (T - A._bt > 3000) { K.hurt(A.P, 999, A.x + 1, A.z, true); A._bt = 0; } } return K.story.wv; }, s.E[1]);
            if (w !== wave) { wave = w; since = Date.now(); }
            if (Date.now() - since > 2500 && !shots.has(s.step + ':' + w)) { shots.add(s.step + ':' + w); await page.screenshot({ path: path.join(OUT, 'wave-' + (mi + 1) + '-' + s.step + '-' + w + '.png') }).catch(() => {}); }
        }
        else if (t === 'watch') {
            const near = await page.evaluate(([tag, r]) => { const K = window.SK, N = K.story.npc[tag], A = K.agents.list.find(a => a.on && a.tag === tag), x = N ? N.c.x : A ? A.x : 0, z = N ? N.c.z : A ? A.z : 0, P = K.player; if (!x) return 0; const d = Math.hypot(P.x - x, P.z - z); if (K.rc.on || !K.drive.on && d > r + 10 && d < 150) return 0;
                const o = new Float32Array(4); for (let q = 0; q < 16; q++) { const a = q * 0.785, D = q < 8 ? 80 : 110, X = x + Math.sin(a) * D, Z = z + Math.cos(a) * D; if (K.nearestRoad(X, Z, o) && Math.hypot(o[0] - x, o[2] - z) > r + 20) { K.drv(o[0], o[2], 0, K.story.cars.drone ? K.story.cars.drone.c : K.drive.paint); return 1; } } return 2; }, [s.E[1], s.E[6] || 0]);
            if (near === 1) { await page.waitForTimeout(150); await ready(); await page.evaluate(() => { const v = window.SK.drive.veh; v.vx = v.vz = 0; window.SK.getOut(); }); await page.waitForTimeout(2500); }
            await page.evaluate((tag) => { const K = window.SK, N = K.story.npc[tag], A = K.agents.list.find(a => a.on && a.tag === tag); if (!K.rc.on) K.rcStart(0); if (!K.rc.on) return; const x = N ? N.c.x : A.x, y = N ? N.c.y : A.y, z = N ? N.c.z : A.z, o = K.rc.o; o.x = x - 14; o.z = z - 10; o.y = y + 20; o.vx = o.vy = o.vz = 0; }, s.E[1]);
            if (Date.now() - since > 4000 && !shots.has('w' + s.step)) { shots.add('w' + s.step); await page.screenshot({ path: path.join(OUT, 'watch-' + (mi + 1) + '-' + s.step + '.png') }).catch(() => {}); }
        }
        // (0.87.0) everybody into his car (he stops beside the one furthest off); the parked cars set on fire, him 9 m off; the envelopes: to each on foot, unseen
        else if (t === 'crew') {
            const far = await page.evaluate(() => { const K = window.SK, W = K.agents.list.find(a => a.on && a.bro && !a.hold && !a.inCar && a.faint < 0) || K.agents.list.find(a => a.on && a.bro && !a.hold && !a.inCar); if (!W) return 0; const v = K.drive.on ? K.drive.veh : null; if (v) { v.vx = v.vz = 0; } if (v && Math.hypot(v.px - W.x, v.pz - W.z) < 14) return 0; const o = new Float32Array(4), at = K.nearestRoad(W.x, W.z, o) ? [o[0], o[2]] : [W.x, W.z]; if (v && Math.hypot(v.px - at[0], v.pz - at[1]) < 3) return 0; const S = K.story.cars, keep = K.drive.on ? K.drive.paint : (S.c38 || {}).c; K.drv(at[0], at[1], 0, keep || null); return 1; });
            if (far) { await page.waitForTimeout(150); await ready(); }
            await page.waitForTimeout(1000);
        }
        else if (t === 'burn') {
            const done = await page.evaluate((L) => { const K = window.SK, S = K.story; for (const q of L) { const c = S.cars[q]; if (!c || c.hp !== undefined && c.hp <= 0) continue; if (K.drive.on) K.getOut(); if (Math.hypot(K.player.x - c.x, K.player.z - c.z) > 30) { K.walkTo(c.x + 9, c.z + 6, 0); return 1; } K.carDamage(c, 400); return 2; } return 0; }, s.E[1]);
            if (done === 1) { await page.waitForTimeout(150); await ready(); await page.waitForTimeout(3000); await page.screenshot({ path: path.join(OUT, 'burn-' + (mi + 1) + '-' + s.step + 'a.png') }).catch(() => {}); }
            if (done === 2) { await page.waitForTimeout(2500); await page.screenshot({ path: path.join(OUT, 'burn-' + (mi + 1) + '-' + s.step + 'b.png') }).catch(() => {}); }
        }
        else if (t === 'rounds') {
            const w = await page.evaluate((L) => { const K = window.SK, S = K.story; if (S.rk < 0) return [0, 0]; const q = L[S.rk], A = K.agents.list.find(a => a.on && a.tag === q[2]), x = A ? A.x + 1.4 : q[0], z = A ? A.z + 1 : q[1]; for (const B of K.agents.list) if (B.on && B.role === 0 && Math.hypot(B.x - x, B.z - z) < 40) K.freeAgent(B); if (K.drive.on || Math.hypot(K.player.x - x, K.player.z - z) > 3) { K.walkTo(x, z, 0); return [S.rd, 1]; } return [S.rd, S.rl >= 0 ? 2 : 0]; }, s.E[3]);
            if (w[0] !== wave) { wave = w[0]; since = Date.now(); }
            if (w[1] === 1) { await page.waitForTimeout(150); await ready(); }
            if (w[1] === 2 && !shots.has('r' + w[0])) { shots.add('r' + w[0]); await page.screenshot({ path: path.join(OUT, 'round-' + (mi + 1) + '-' + w[0] + '.png') }).catch(() => {}); }
        }
        else if (t === 'lose') await page.evaluate(() => { window.SK.heat.level = 0; });
        else if (t === 'tail') await page.evaluate((nm) => { const K = window.SK, N = K.story.npc[nm]; if (!N) return; if (K.chop.flying) { K.chop.x = N.c.x - 40; K.chop.z = N.c.z; K.chop.y = N.c.y + 40; K.chop.vx = K.chop.vz = 0; return; } const c = N.c, b = 45, o = new Float32Array(4); if (K.nearestRoad(c.x - Math.sin(c.h) * b, c.z - Math.cos(c.h) * b, o)) K.drv(o[0], o[2], c.h, K.drive.on ? K.drive.paint : null); }, s.E[1]);
        else if (t === 'chase') await page.evaluate(([nm, r]) => { const K = window.SK, N = K.story.npc[nm]; if (!N) return; const c = N.c;
            if (!N.go || Math.hypot(c.x - (K.drive.on ? K.drive.veh.px : K.player.x), c.z - (K.drive.on ? K.drive.veh.pz : K.player.z)) > 60) { const o = new Float32Array(4); if (K.nearestRoad(c.x - Math.sin(c.h) * 20, c.z - Math.cos(c.h) * 20, o)) K.drv(o[0], o[2], c.h, K.drive.on ? K.drive.paint : null); }
            else N.hp = 0; }, [s.E[1], s.E[5] || 0]);
        else if (t === 'hold') await page.evaluate(([x, z]) => { const K = window.SK, P = K.player, b = K.boats.drive; if (b) { if (K.openSea(x, z)) { b.x = x; b.z = z; b.v = 0; return; } K.leaveBoat(); } if (P.swim && Math.hypot(P.x - x, P.z - z) < 4) return; if (K.drive.on || Math.hypot(P.x - x, P.z - z) > 3) K.walkTo(x, z, 0); }, [s.E[1], s.E[2]]);
        // (Act 2) a photo from the pavement near the place, the lens on it; to the place unseen; the safe's numbers; the boat
        else if (t === 'photo') { await page.evaluate(([x, z]) => { const K = window.SK, o = new Float32Array(4); if (K.nearestRoad(x, z, o)) K.walkTo(o[0], o[2], 0); }, [s.E[1], s.E[2]]); await ready();
            await page.evaluate(([x, z]) => { const K = window.SK, P = K.player, ey = P.y + 1.6, dx = x - P.x, dz = z - P.z, dy = K.heightAt(x, z) + 2.5 - ey, l = Math.hypot(dx, dy, dz) || 1; K.storyPhoto(P.x, ey, P.z, dx / l, dy / l, dz / l); }, [s.E[1], s.E[2]]); }
        else if (t === 'sneak') { await page.evaluate(() => { const K = window.SK, S = K.story; if (S.sx) K.walkTo(S.sx, S.sz, 0); }); await ready(); }
        else if (t === 'safe') {
            const open = await page.evaluate(() => window.SK.safe.open);
            if (!open) { await page.evaluate(() => { const K = window.SK, S = K.story; K.walkTo(S.sx + 0.4, S.sz, 0); }); await ready(); }
            else { await page.screenshot({ path: path.join(OUT, 'safe-' + (mi + 1) + '.png') }).catch(() => {}); await page.evaluate(() => { const K = window.SK, F = K.safe; for (let i = 0; i < 6 && F.open; i++) { F.pos = F.code[F.k]; K.safeInput('confirm'); } }); }
        }
        else if (t === 'sail') await page.evaluate(([id, x, z]) => { const K = window.SK; let b = K.boats.drive; if (!b) { b = K.boats.list.find(q => q.tag === 'm:' + id); if (!b) return; if (K.drive.on) K.getOut && K.getOut(); K.boardBoat(b); } b.x = x; b.z = z; b.v = 0; }, [s.E[1], s.E[2], s.E[3]]);
        // (0.27.0) swimming and the helicopter: off the boat into the water there; to the helicopter and aboard; flown there and
        // set down; out
        else if (t === 'swim') await page.evaluate(([x, z]) => { const K = window.SK; if (K.boats.drive) { K.boats.drive.v = 0; K.leaveBoat(); } if (Math.hypot(K.player.x - x, K.player.z - z) > 3) K.walkTo(x, z, 0); }, [s.E[1], s.E[2]]);
        else if (t === 'near') await page.evaluate((nm) => { const K = window.SK, N = K.story.npc[nm]; if (!N) return; if (K.chop.flying) { K.chop.x = N.c.x - 30; K.chop.z = N.c.z; K.chop.y = N.c.y + 30; return; } const o = new Float32Array(4); if (K.nearestRoad(N.c.x - 25, N.c.z - 5, o)) K.drv(o[0], o[2], 0, null); }, s.E[1]);
        else if (t === 'board') { await page.evaluate(([id]) => { const K = window.SK, c = K.chop, B = K.BASES.find(q => q.id === id) || K.BASES[0]; if (K.drive.on) K.getOut(); if (!c.on || Math.hypot(c.x - K.player.x, c.z - K.player.z) > 6) K.walkTo(c.on ? c.x - 4 : B.x, c.on ? c.z : B.z - B.hd - 6, 0); }, [s.E[1]]); await page.waitForTimeout(1500); await ready(); await page.evaluate(() => window.SK.flyChopper()); }
        else if (t === 'fly') await page.evaluate(([x, z]) => { const c = window.SK.chop; c.x = x; c.z = z; c.y = window.SK.groundAt(x, z) + 60; c.vx = c.vz = c.vy = 0; }, [s.E[1], s.E[2]]);
        else if (t === 'land') await page.evaluate(([x, z]) => { const K = window.SK, c = K.chop; if (Math.hypot(c.x - x, c.z - z) > 8) { c.x = x; c.z = z; c.y = K.groundAt(x, z) + 0.2; } c.vx = c.vz = 0; c.vy = -1; }, [s.E[1], s.E[2]]);
        else if (t === 'plane') await page.evaluate(() => { const K = window.SK, P = K.plane; if (!P.on) { K.walkTo(-9388, 6424, 0); return; } if (Math.hypot(K.player.x - P.x, K.player.z - P.z) > 5) K.walkTo(P.x + 4, P.z + 3, 0); else K.flyPlane(); });
        else if (t === 'pfly') await page.evaluate(([x, z]) => { const K = window.SK, P = K.plane; P.x = x; P.z = z; P.y = K.groundAt(x, z) + 150; P.v = 40; P.ground = false; }, [s.E[1], s.E[2]]);
        else if (t === 'ditch') await page.evaluate(([x, z]) => { const K = window.SK, P = K.plane; if (P.wet || (!P.ground && P.y < K.world.I.seaY + 4 && P.v > 10)) return; P.x = x + 100; P.z = z; P.y = K.world.I.seaY + 1; P.v = 24; P.ground = false; P.sink = 3; }, [s.E[1], s.E[2]]);
        else if (t === 'out') await page.evaluate(() => { const K = window.SK; if (K.chop.flying) { K.leaveChopper(); return; } const b = K.boats.drive; if (b) { const M = K.moor(b.x, b.z); b.x = M[0]; b.z = M[1]; b.v = 0; K.leaveBoat(); return; } if (K.player.swim) K.walkTo(340, -560, 0); });
        else if (t === 'coastguard') await page.evaluate(() => { for (const q of window.SK.boats.list) if (q.tag === 'cg') { q.x += 600; } });
        await page.waitForTimeout(t === 'tail' ? 1200 : 400);
    }
    const g = gps.map(q => q.t + '@' + q.step + ' ' + (q.far < 40 ? 'near' : 'route ' + q.rn + ' pts, ends ' + q.end + ' m off' + (q.off > 25 ? ' (the nearest street: ' + q.off + ' m)' : '')) + (q.tlen ? ', clock ' + q.timer + ' s for ' + q.tlen + ' m' : '')).join('; ');
    const bad = gps.filter(q => q.far >= 40 && (q.rn < 2 || q.end > q.off + 25) || q.tlen && q.timer < q.tlen / 9);
    await page.screenshot({ path: path.join(OUT, 'mission-' + (mi + 1) + '-' + id + '.png'), timeout: 120000 }).catch(() => {});
    check('m' + (mi + 1) + ' ' + id, outcome === 'passed' && !bad.length, outcome + (g ? ' | GPS: ' + g : '') + (outcome === 'passed' ? '' : ' | steps: ' + log.join(',')));
}
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
