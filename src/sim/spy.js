// (0.37.0, owner: "there must be use of them like missions to just use them like spying") Paid spy contracts, taken at a drone
// shop's counter. He drives near with his own car, takes the vehicle out of the trunk and does the work with it:
//   meet   (quadcopter): hold the camera on two men talking, from 15-60 m; nearer than that they hear it
//   tail   (quadcopter): a man in a red top walks off; keep him in view to where he is going
//   survey (RC plane):   fly low over three sites (one picture each)
//   ear    (RC car):     park beside two men and record, without their lookout seeing it
//   drop   (quadcopter, 0.39.0, the Ghost app only): carry a package onto a roof terrace and set it down on the mark
// (0.39.0, owner: "more jobs on the Ghost app using the drones") the same contracts come through the Ghost app too, for the
// underworld's money (spy.via 'ghost': paid as a Ghost job). Every man here is invented. One job at a time (jobs.kind 'spy'). No allocation per step.
import { why } from './bank.js';
import { world, sightBlocked, heightAt, onStreet, insideLot } from '../world/world.js';
import { agents, spawnAgent, freeAgent, walkAgent, dressAgent } from './agents.js';
import { player } from './player.js';
import { game } from './state.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { jobs, jobTarget, jobEnd } from './jobs.js';
import { rc } from './rc.js';
import { roofUnder } from './chopper.js';

// pay: at a drone shop's counter (0.39.0: a private detective's fee); the Ghost app names its own (spy.pay)
export const SPY = [{ id: 'meet', kind: 0, pay: 7500 }, { id: 'tail', kind: 0, pay: 11000 }, { id: 'survey', kind: 1, pay: 9000 }, { id: 'ear', kind: 2, pay: 9500 }, { id: 'drop', kind: 0, pay: 14000 }];
export const spyHooks = { ghost: null };                             // (src/sim/gigs.js: a Ghost job done counts in the app)
const NEAR = 15, FAR = 60, LIMIT = 600;
export const spy = { pay: 0, via: '', hold: 0, ry: 0, m: -1, x: 0, z: 0, nx: 0, nz: 0, lock: false, aim: 0, p: 0, sus: 0, lost: 0, seen: 0, walk: 0, t: 0, watching: false, A: null, B: null, L: null, h0: 0,
    path: new Float32Array(128), n: 0, i: 0, pts: new Float32Array(6), got: 0, ping: false };
let seed = 4177;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
const OFF = new Float32Array(5);

// a pavement spot beside a road's point k: out from the middle until off the asphalt (false: a building is there)
function pavement(r, k, side) {
    const p = r.p, a = k ? k - 3 : 0, b = k ? k : 3;
    let dx = p[b] - p[a], dz = p[b + 2] - p[a + 2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const nx = dz * side, nz = -dx * side;
    let o = r.hw || 3; while (o < 14 && onStreet(p[k] + nx * o, p[k + 2] + nz * o, 0)) o += 0.5;
    OFF[0] = p[k] + nx * (o + 0.9); OFF[1] = p[k + 2] + nz * (o + 0.9); OFF[2] = Math.atan2(dx, dz); OFF[3] = nx; OFF[4] = nz;
    // (not a strip between two carriageways: no asphalt 2.5 m further out)
    return !onStreet(OFF[0], OFF[1], 0.3) && !onStreet(OFF[0] + nx * 2.5, OFF[1] + nz * 2.5, 0) && !insideLot(OFF[0], OFF[1]);
}
// every street point 150-450 m from the shop (found once per contract: road, point)
const CR = new Int32Array(1024), CK = new Int32Array(1024);
function candidates(from) {
    const D = world.cars.drive; let n = 0, seen = 0;
    for (let i = 0; i < D.length; i++) {
        const r = D[i]; if (!r.name || r.cls > 4 || r.p.length < 6) continue;
        for (let k = 0; k < r.p.length; k += 3) {
            const dx = r.p[k] - from.px, dz = r.p[k + 2] - from.pz, d = dx * dx + dz * dz; if (d < 150 * 150 || d > 450 * 450) continue;
            const j = n < CR.length ? n++ : Math.floor(rnd() * (seen + 1)); seen++;
            if (j < CR.length) { CR[j] = i; CK[j] = k; }
        }
    }
    return n;
}
// one of them with a pavement; walk: with 120 m of it to walk along
function pick(from, walk, roof) {
    const D = world.cars.drive, nc = candidates(from);
    for (let tries = 0; nc && tries < 600; tries++) {
        const c = Math.floor(rnd() * nc) % nc, r = D[CR[c]], k = CK[c];
        const side = rnd() < 0.5 ? 1 : -1;
        if (!pavement(r, k, side)) continue;
        const x = OFF[0], z = OFF[1], h = OFF[2]; spy.nx = OFF[3]; spy.nz = OFF[4];
        let m = 0;
        if (walk) {
            let len = 0, px = x, pz = z;
            for (let j = k + 3; j < r.p.length && m < 64 && len < 170; j += 3) {
                if (!pavement(r, j, side)) break;
                len += Math.hypot(OFF[0] - px, OFF[1] - pz); px = OFF[0]; pz = OFF[1];
                spy.path[m * 2] = px; spy.path[m * 2 + 1] = pz; m++;
            }
            if (len < 120) continue;
        }
        if (roof) {                                                   // (0.39.0 the drop) a roof terrace behind that pavement
            let rx = x, rz = z, k2 = 0; while (k2 < 40 && !insideLot(rx, rz)) { rx += spy.nx * 0.75; rz += spy.nz * 0.75; k2++; }
            if (k2 >= 40) continue;
            rx += spy.nx * 5; rz += spy.nz * 5;
            const ry = roofUnder(rx, rz, 400); if (ry < heightAt(rx, rz) + 5) continue;
            spy.x = rx; spy.z = rz; spy.ry = ry; spy.h0 = h; spy.n = 0;
            return true;
        }
        spy.x = x; spy.z = z; spy.h0 = h; spy.n = m;
        return true;
    }
    return false;
}

// via: '' a drone shop's contract, 'ghost' the Ghost app's (pay: its own)
export function startSpy(i, from, pay, via) {
    if (jobs.kind || !SPY[i] || !pick(from, i === 1, i === 4)) return false;
    spy.pay = pay || SPY[i].pay; spy.via = via || ''; spy.hold = 0;
    jobs.kind = 'spy'; jobs.t = 0; jobs.pay = spy.pay;
    spy.m = i; spy.p = spy.sus = spy.lost = spy.seen = spy.walk = spy.t = 0; spy.i = 0; spy.got = 0; spy.A = spy.B = spy.L = null; spy.watching = false; spy.lock = false; spy.aim = 0;
    if (i === 2) for (let k = 0; k < 3; k++) {                       // three sites round the spot, 130 m apart
        const a = spy.h0 + k * 2.094; spy.pts[k * 2] = spy.x + Math.sin(a) * 75; spy.pts[k * 2 + 1] = spy.z + Math.cos(a) * 75;
    }
    return true;
}
function man(x, z, h) {
    const A = spawnAgent(1, 0, x, z, h); if (!A) return null;
    A.tag = 'spy'; return A;
}
function people() {
    const m = spy.m, s = Math.sin(spy.h0), c = Math.cos(spy.h0);
    for (let i = 0; i < 12 && insideLot(spy.x, spy.z); i++) { spy.x -= spy.nx * 0.5; spy.z -= spy.nz * 0.5; }   // (its tile there now: out of the wall)
    spy.A = man(spy.x, spy.z, spy.h0);
    if (!spy.A) return;
    if (m === 1) { dressAgent(spy.A, [196, 28, 30, 30, 34, 44, 230, 230, 226, 0, 1]); return; }
    spy.B = man(spy.x + s * 1.3, spy.z + c * 1.3, spy.h0 + Math.PI);
    spy.A.talk = spy.B ? 1e9 : 0; if (spy.B) spy.B.talk = 1e9;
    if (m === 3) spy.L = man(spy.x - s * 8, spy.z - c * 8, spy.h0 + Math.PI);
}
// they go their ways (done, or onto him): walking off, gone once he is far
function release(run) {
    for (const A of [spy.A, spy.B, spy.L]) {
        if (!A || !A.on || A.tag !== 'spy') continue;
        A.tag = ''; A.talk = 0; A.mode = 3; A.civ = true; if (run) A.walkV = 4;
    }
    spy.A = spy.B = spy.L = null; mission.look = null;
}
export function spyDrop() { release(false); spy.m = -1; }             // cancelled from outside (jobs ended)
function finish(msg) {
    const S = SPY[spy.m], ok = msg === 'spyDone', pay = spy.pay || S.pay;
    if (ok) { why(spy.via === 'ghost' ? 'ghost' : 'spy', spy.via === 'ghost' ? 'ghost' : S.id); game.money += pay; game.rep += spy.via === 'ghost' ? 30 : 15; }
    if (spy.via === 'ghost' && spyHooks.ghost) spyHooks.ghost(ok ? pay : 0);
    release(msg === 'spyBlown'); spy.m = -1;
    jobEnd(msg, ok ? pay : 0);
}

// does the flying camera have (x, y, z) in view? (and how near it is: -1 not seeing)
function view(x, y, z) {
    const o = rc.o, dx = x - o.x, dy = y - o.y, dz = z - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let a = Math.atan2(dx, dz) - o.h; a -= Math.round(a / 6.283185) * 6.283185;
    if (d < NEAR) return d;
    if (d > FAR || (Math.abs(a) > 0.9 && dx * dx + dz * dz > 36) || sightBlocked(o.x, o.y, o.z, x, y, z)) return -1;
    return d;
}
function watch(dt, A) {
    const d = view(A.x, A.y + 1.4, A.z);
    spy.watching = d >= NEAR; spy.lock = d >= 0;
    if (d >= 0 && d < NEAR) spy.sus = Math.min(1, spy.sus + dt / 5); else spy.sus = Math.max(0, spy.sus - dt / 12);
}

export function spyStep(dt, t) {
    const m = spy.m; if (m < 0) return;
    const S = SPY[m], flying = rc.on && rc.kind === S.kind;
    jobs.t += dt; spy.t += dt;
    mission.timer = -1;
    // where he is and where the camera is: close enough, the men are there
    const ex = flying ? rc.o.x : player.x, ez = flying ? rc.o.z : player.z;
    if (m !== 2 && m !== 4 && !spy.A && Math.hypot(ex - spy.x, ez - spy.z) < 260) people();
    if (spy.A && (!spy.A.on || spy.A.P.hp <= 0 || (spy.B && spy.B.P.hp <= 0))) { finish('spyBlown'); return; }
    const k = m === 2 ? spy.got : 0, tx = m === 2 ? spy.pts[k * 2] : spy.A ? spy.A.x : spy.x, tz = m === 2 ? spy.pts[k * 2 + 1] : spy.A ? spy.A.z : spy.z;
    const dT = Math.hypot(ex - tx, ez - tz);
    if (!flying) {                                                    // on the way: the beam and the GPS
        spy.watching = false; spy.sus = Math.max(0, spy.sus - dt / 12);
        jobTarget(tx, tz);
        mission.obj = t.spy_go.replace('%s', t['rc_' + (S.kind === 0 ? 'quad' : S.kind === 1 ? 'rcplane' : 'rccar')]);
    } else {                                                          // at work: the mark on the map, a beam while it is far
        mission.on = true; mission.target = true; mission.tx = tx; mission.tz = tz; mission.rn = 0;
        fx.goal.on = dT > 45; fx.goal.x = tx; fx.goal.z = tz; fx.goal.y = heightAt(tx, tz);
    }
    if (m === 0) {
        if (flying && spy.A) { watch(dt, spy.A); if (spy.watching) spy.p = Math.min(1, spy.p + dt / 15); }
        if (flying) mission.obj = line(t.spy_meet);
        if (spy.p >= 1) { finish('spyDone'); return; }
    } else if (m === 1) {
        const A = spy.A;
        if (flying && A) watch(dt, A);
        if (spy.watching && !spy.walk) spy.walk = 1;                  // (he sets off once the camera has found him)
        if (spy.walk && A) {
            spy.seen += spy.watching ? dt : 0; spy.walk += dt;
            spy.lost = spy.watching ? 0 : spy.lost + dt;
            if (A.mode !== 5) { if (spy.i < spy.n) { walkAgent(A, spy.path[spy.i * 2], spy.path[spy.i * 2 + 1], 1.5); spy.i++; } else { finish(spy.seen > (spy.walk - 1) * 0.5 ? 'spyDone' : 'spyLost'); return; } }
            spy.p = spy.i / Math.max(1, spy.n);
            if (spy.lost > 0.5) mission.timer = Math.max(0, 20 - spy.lost);
            if (spy.lost > 20) { finish('spyLost'); return; }
        }
        if (flying) mission.obj = line(t.spy_tail);
    } else if (m === 2) {
        if (flying) {
            const up = rc.o.y - heightAt(rc.o.x, rc.o.z);
            if (dT < 40 && up > 6 && up < 75) { spy.got++; spy.ping = true; }
            spy.p = spy.got / 3;
            mission.obj = t.spy_survey.replace('%p', Math.min(3, spy.got));
        }
        if (spy.got >= 3) { finish('spyDone'); return; }
    } else if (m === 4) {                                            // (0.39.0) the drop: onto the roof's mark, still, 2 s
        fx.goal.y = spy.ry;
        if (flying) {
            const o = rc.o, dh = Math.hypot(o.x - spy.x, o.z - spy.z), up = o.y - spy.ry, v = Math.hypot(o.vx, o.vz);
            const on = dh < 2.6 && up > -0.5 && up < 3.5 && v < 1.6;
            spy.hold = on ? spy.hold + dt : Math.max(0, spy.hold - dt * 2);
            spy.watching = on; spy.p = Math.min(1, spy.hold / 2);
            if (dh < 40 && up > 25) spy.sus = Math.min(1, spy.sus + dt / 40); else spy.sus = Math.max(0, spy.sus - dt / 20);   // (seen against the sky from the street when it lingers high above)
            mission.obj = line(t.spy_drop);
        }
        if (spy.p >= 1) { spy.ping = true; finish('spyDone'); return; }
    } else {
        const L = spy.L;
        mission.look = L;
        if (L && L.on) L.h = spy.h0 + Math.sin(spy.t * 0.55) * 1.7;   // the lookout's head: along the pavement and across
        if (flying && spy.A) {
            const o = rc.o, mx = spy.B ? (spy.A.x + spy.B.x) / 2 : spy.A.x, mz = spy.B ? (spy.A.z + spy.B.z) / 2 : spy.A.z, dm = Math.hypot(o.x - mx, o.z - mz), v = Math.abs(o.v);
            spy.watching = dm < 3.5 && v < 0.6;
            if (spy.watching) spy.p = Math.min(1, spy.p + dt / 12);
            let heard = dm < 7 && v > 6 ? dt / 2 : 0;
            if (L && L.on) {
                const dx = o.x - L.x, dz = o.z - L.z, dl = Math.hypot(dx, dz);
                let a = Math.atan2(dx, dz) - L.h; a -= Math.round(a / 6.283185) * 6.283185;
                if (dl < 13 && Math.abs(a) < 0.6 && !sightBlocked(L.x, L.y + 1.6, L.z, o.x, o.y + 0.15, o.z)) heard += dt / 2.5;
            }
            spy.sus = heard ? Math.min(1, spy.sus + heard) : Math.max(0, spy.sus - dt / 9);
            mission.obj = line(t.spy_ear);
        }
        if (spy.p >= 1) { finish('spyDone'); return; }
    }
    if (spy.sus >= 1) { finish('spyBlown'); return; }
    if (jobs.t > LIMIT) finish('spyLate');
}
// the quadcopter's own camera while it has the man in view: it turns down on him and zooms in (over the usual view)
export function spyCamera(dt, eye, look) {
    const A = spy.A, on = (spy.m === 0 || spy.m === 1) && spy.lock && rc.on && rc.kind === 0 && !!A && A.on;
    spy.aim += ((on ? 1 : 0) - spy.aim) * Math.min(1, dt * 3);
    if (spy.aim < 0.01 || !rc.on || !A) return;
    const o = rc.o, w = spy.aim, tx = A.x, ty = A.y + 1.1, tz = A.z, y0 = o.y - 0.4, d = Math.hypot(tx - o.x, ty - y0, tz - o.z) || 1;
    const f = Math.max(0, Math.min(0.62, (d - 10) / d));
    eye[0] += (o.x + (tx - o.x) * f - eye[0]) * w; eye[1] += (y0 + (ty - y0) * f - eye[1]) * w; eye[2] += (o.z + (tz - o.z) * f - eye[2]) * w;
    look[0] += (tx - look[0]) * w; look[1] += (ty - look[1]) * w; look[2] += (tz - look[2]) * w;
}
// the text with its numbers, rebuilt only when they change
let lastS = '', lastK = -1;
function line(s) {
    const k = Math.floor(spy.p * 100) * 1000 + Math.floor(spy.sus * 100);
    if (k !== lastK || s !== line.s) { lastK = k; line.s = s; lastS = s.replace('%p', Math.floor(spy.p * 100)).replace('%s', Math.floor(spy.sus * 100)); }
    return lastS;
}
