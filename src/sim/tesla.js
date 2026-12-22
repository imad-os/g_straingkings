// (0.39.0, owner 2026-12-09: "a Tesla with self driving, rare to find, hard to unlock, with a tracking system so the police
// always know where you are") The one Tesla Model 3 in the city (style 'tesla', index 13; the brand is the owner's request,
// like his own C3). Rare: only after Act 1 and at character level 8, one car at a time, at one of five upmarket kerbs of the
// day (a new place each game day), and its lock is always the hardened electronic one (src/sim/locks.js tier 3: WAiNK's
// hardest hack). The tracker: a stolen one calls the police by itself 12 s after it moves off (2 stars), and while he is
// wanted in a tracked Tesla the police always see where he is (police.js `heat.trk`). Registered, it keeps the tracker
// until Mourad's workshop takes it out (25 000 DH, the bay's 'untrack' row). Autopilot: the phone's Maps > Autopilot with a
// destination: the car drives the GPS route itself (keeps its lane, slows for corners, brakes for the car or the person
// ahead); any steering, brake or handbrake of his takes over. Nothing allocated per step.
import { world, standing, heightAt } from '../world/world.js';
import { drive } from './drive.js';
import { nav } from './nav.js';
import { story } from './missions.js';
import { focus } from './focus.js';
import { heat, setWanted } from './police.js';
import { clock } from './clock.js';
import { findSpot } from './depots.js';

export const TESLA_LEVEL = 8, UNTRACK = 25000;
// Malabata's sea front, the Marina, Californie, the Boulevard Mohammed VI by the Corniche hotels, the Vieille Montagne
const SPOTS = [[2240, 760], [1330, -330], [-700, 1500], [1650, 420], [-1850, -700]];
const PAINTS = [[0.92, 0.92, 0.93], [0.04, 0.04, 0.05], [0.62, 0.05, 0.06], [0.34, 0.36, 0.38], [0.08, 0.2, 0.52]];
export const tesla = { rec: null, day: -1, dayN: 0, lastMin: 0, spot: null, auto: false, tracked: false, moveT: 0, called: false, why: '' };

export function teslaOpen() { return story.idx >= 16 && focus.level >= TESLA_LEVEL; }
// twice a second: the one Tesla placed near where it stands today, when he comes near (out of sight)
export function teslaStep(px, pz, seen, covered) {
    const C = world.cars; if (!C) return;
    trackerStep(0.5);
    const T = tesla;
    if (T.rec) { const dx = T.rec.x - px, dz = T.rec.z - pz; if (C.left.indexOf(T.rec) < 0 || (dx * dx + dz * dz > 600 * 600 && !T.rec.own)) { if (C.left.indexOf(T.rec) >= 0 && !T.rec.own) C.left.splice(C.left.indexOf(T.rec), 1); T.rec = null; } return; }
    if (!teslaOpen()) return;
    if (clock.min < T.lastMin - 600) T.dayN++; T.lastMin = clock.min;                  // (the clock wrapped: a new game day)
    const day = T.dayN; if (day === T.day) return;     // (one a day: taken or left, the next comes tomorrow)
    const S = SPOTS[day % SPOTS.length], dx = S[0] - px, dz = S[1] - pz;
    if (dx * dx + dz * dz > 240 * 240) return;
    const t = world.tiles.get(Math.floor((S[0] - world.bx) / world.T) * 1000 + Math.floor((S[1] - world.bz) / world.T)); if (!t || t.st !== 4) return;
    const s = findSpot(S[0], S[1]); if (!s) { T.day = day; return; }
    const ex = s[0] - px, ez = s[1] - pz, y = heightAt(s[0], s[1]);
    if (ex * ex + ez * ez < 144 || (!covered && ex * ex + ez * ez < 150 * 150 && seen(s[0], y, s[1]))) return;
    T.day = day;
    T.rec = standing({ style: 'tesla', si: C.styles.indexOf('tesla'), kvx: 0, kvz: 0, kw: 0, x: s[0], y, z: s[1], h: s[2], c: PAINTS[day % PAINTS.length], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, fixed: true, tesla: true, trk: 1, v: 0 });
    C.left.push(T.rec);
}
// is the car he drives a tracked Tesla? (his registered one: its record's trk; a stolen one always)
function trackerStep(dt) {
    const T = tesla;
    if (!drive.on || drive.style !== 'tesla') { T.tracked = false; T.moveT = 0; T.called = false; T.auto = false; heat.trk = false; return; }
    T.tracked = drive.trk !== 0;
    heat.trk = T.tracked && heat.level > 0;
    if (T.tracked && !drive.own && !T.called) {
        if (drive.veh && drive.veh.speed > 2) T.moveT += dt;
        if (T.moveT > 12) { T.called = true; T.why = 'called'; if (heat.level < 2) setWanted(2, drive.veh.px, drive.veh.pz); }
    }
}
// ---- autopilot: along nav.route (x, z pairs) ----
let seg = 0, segVer = -1, stopping = false;               // (0.47.0) stopping: the GPS said arrived, the car brakes to a stop
export function autoOn() {
    if (!drive.on || drive.style !== 'tesla' || !nav.on || nav.rn < 2 || nav.walk) return false;
    tesla.auto = true; seg = 0; stopping = false; return true;
}
export function autoOff() { tesla.auto = false; }
// (0.47.0) the speed that stops short of the nearest car of list L ahead in its lane (as the traffic's check below)
function ahead(L, px, pz, fx, fz, vt) {
    for (let k = 0; k < L.length; k++) { const m = L[k]; if (m.far || m.x > 1e8) continue; const rx = m.x - px, rz = m.z - pz, a = rx * fx + rz * fz; if (a > 0 && a < 24) { const s = Math.abs(rx * fz - rz * fx); if (s < 2.2) vt = Math.min(vt, Math.max(0, (a - 7) * 0.6)); } }
    return vt;
}
function wrap(a) { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; }
// the controls for this step into out [steer, throttle, brake]; false = it gave up (arrived, no route)
export function autoControls(dt, out) {
    const v = drive.veh, R = nav.route, n = nav.rn;
    if (!nav.on || n < 2) {                                      // (0.47.0) the GPS ends the route 22 m out (arrived) or near it: brake to a stop there, then 'arrived'; it rolled on with no one braking
        const ax = nav.tx - v.px, az = nav.tz - v.pz;
        if (stopping || ax * ax + az * az < 40 * 40) { stopping = true; out[0] = 0; out[1] = 0; out[2] = 1; if (v.speed < 0.6) { stopping = false; tesla.auto = false; tesla.why = 'arrived'; return false; } return true; }
        tesla.auto = false; return false;
    }
    stopping = false;
    const px = v.px, pz = v.pz, fl = Math.sqrt(v.R[6] * v.R[6] + v.R[8] * v.R[8]) || 1, fx = v.R[6] / fl, fz = v.R[8] / fl;
    if (seg >= n - 1 || segVer !== nav.ver) { seg = 0; segVer = nav.ver; }   // (a new route: from its start)
    // the nearest segment from the last one on (a few ahead at most per step)
    let best = 1e18, bi = seg, bk = 0;
    for (let i = Math.max(0, seg - 2); i < Math.min(n - 1, seg + (seg ? 12 : 60)); i++) {
        const ax = R[i * 2], az = R[i * 2 + 1], bx = R[i * 2 + 2] - ax, bz = R[i * 2 + 3] - az, l2 = bx * bx + bz * bz || 1;
        let k = ((px - ax) * bx + (pz - az) * bz) / l2; k = k < 0 ? 0 : k > 1 ? 1 : k;
        const qx = ax + bx * k - px, qz = az + bz * k - pz, d = qx * qx + qz * qz;
        if (d < best) { best = d; bi = i; bk = k; }
    }
    seg = bi;
    const speed = v.speed || Math.sqrt(v.vx * v.vx + v.vz * v.vz);
    const ex = R[(n - 1) * 2] - px, ez = R[(n - 1) * 2 + 1] - pz, left = Math.sqrt(ex * ex + ez * ez);
    // the point `look` metres on along the route, 1.6 m to the right of its line (its lane)
    const look = 5 + speed * 0.55;
    let i = seg, x = 0, z = 0, d = 0, tx = R[(n - 1) * 2], tz = R[(n - 1) * 2 + 1], dx = 0, dz = 1, turn = 0, ph = 0, got = false;
    x = R[i * 2] + (R[i * 2 + 2] - R[i * 2]) * bk; z = R[i * 2 + 1] + (R[i * 2 + 3] - R[i * 2 + 1]) * bk;   // (from his place on the route, not the segment's start)
    while (i < n - 1) {
        const nx = R[i * 2 + 2], nz = R[i * 2 + 3], l = Math.sqrt((nx - x) * (nx - x) + (nz - z) * (nz - z)) || 0.001;
        const h = Math.atan2(nx - x, nz - z); if (d > 0 && d < 35) turn += Math.abs(wrap(h - ph)); ph = h;
        if (d + l >= look && !got) { got = true; const f = (look - d) / l; tx = x + (nx - x) * f; tz = z + (nz - z) * f; dx = (nx - x) / l; dz = (nz - z) / l; }
        d += l; x = nx; z = nz; i++;
        if (d > 40) break;
    }
    if (got) { tx += -dz * 1.6; tz += dx * 1.6; }                                    // (its lane: right of the way is (-dz, dx))
    const err = wrap(Math.atan2(tx - px, tz - pz) - Math.atan2(fx, fz));
    // the speed: 50 km/h, less for the turns ahead, less still near the end
    let vt = 14 - Math.min(10, turn * 7);
    vt = Math.min(vt, 2 + left * 0.35);
    // the car / the person ahead in its lane
    const M = world.cars.moving;
    for (let k = 0; k < M.length; k++) { const m = M[k]; if (m.far) continue; const rx = m.x - px, rz = m.z - pz, a = rx * fx + rz * fz; if (a > 0 && a < 24) { const s = Math.abs(rx * fz - rz * fx); if (s < 2.2) vt = Math.min(vt, Math.max(0, (a - 7) * 0.6)); } }
    vt = ahead(world.cars.left, px, pz, fx, fz, vt); vt = ahead(world.cars.police, px, pz, fx, fz, vt);   // (0.47.0: a car left or crashed in the road, a police car: it drove into them)
    const PD = world.peds;
    for (let k = 0; k < world.pedN; k++) { const rx = PD[k * 2] - px, rz = PD[k * 2 + 1] - pz, a = rx * fx + rz * fz; if (a > 0 && a < 16 && Math.abs(rx * fz - rz * fx) < 1.8) vt = Math.min(vt, Math.max(0, (a - 5) * 0.5)); }
    out[0] = Math.max(-1, Math.min(1, err * 2.4));
    out[1] = speed < vt ? Math.min(0.8, (vt - speed) * 0.3 + 0.1) : 0;
    out[2] = speed > vt + 0.8 ? Math.min(1, (speed - vt) * 0.3) : left < 6 && speed > 0.5 ? 1 : 0;
    if (left < 8 && speed < 0.6) { tesla.auto = false; tesla.why = 'arrived'; return false; }
    return true;
}
