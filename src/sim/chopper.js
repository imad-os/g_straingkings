// (0.21.0, owner 2026-12-04: "add a small helicopter that can be driven by the player") Flying it: the rotor spools up when
// he climbs in (about 3 s), then it lifts; forward / back tips it into the flight, left / right turns it, up / down climbs
// and sinks; let go and it hovers. It sets down on the streets and on roofs (he gets out only on the ground), skims no lower
// than a metre over the sea, flies up to 300 m above the ground, and is stopped by the buildings (a knock, a dent in its
// condition). Not an aircraft's simulator: made to be flown with a TV remote. No allocation per step.
import { world, groundAt, heightAt, insideBuilding } from '../world/world.js';
import { water } from './boat.js';

export const FLY = { vmax: 38, vback: 10, climb: 8, sink: 6.5, accel: 8, turn: 1.25, ceil: 300 };
export const chop = { on: false, flying: false, x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, rpm: 0, rot: 0, trot: 0,
    ground: true, roof: false, power: 0, knock: 0, thump: 0, hp: 100, hold: 0, view: 0, yaw: 0, camInit: false, eye: new Float32Array(3), dir: new Float32Array(2) };
function sea() { return world.I ? world.I.seaY : -57.6; }

// the roof under (x, z) that is below y + 1.5 (a building higher than that is a wall to it, not a floor)
export function roofUnder(x, z, y) {
    const C = world.chunks; let top = -1e9;
    for (let i = 0; i < C.length; i++) {
        const c = C[i]; if (x < c.lx0 || x > c.lx1 || z < c.lz0 || z > c.lz1) continue;
        const L = c.lots;
        for (let l = 0; l < L.length; l++) {
            const b = L[l]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
            const h = b.y + 5.3 + (b.n - 1) * 3.1; if (h <= top || h > y + 1.5) continue;
            const q = b.p, n = q.length; let ins = false;
            for (let a = 0, j = n - 2; a < n; j = a, a += 2) if ((q[a + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[a]) * (z - q[a + 1]) / (q[j + 1] - q[a + 1]) + q[a]) ins = !ins;
            if (ins) top = h;
        }
    }
    return top;
}
// the skids' floor at (x, z), heading h, flying at y: the highest of the ground, the sea and any roof under them
const SKID = [0, 0, 1, 1.6, -1, 1.6, 1, -1.4, -1, -1.4];       // (side, along) pairs
let FLOOR_ROOF = false;
export function floorAt(x, z, h, y) {
    const s = Math.sin(h), c = Math.cos(h); let top = -1e9; FLOOR_ROOF = false;
    for (let i = 0; i < SKID.length; i += 2) {
        const px = x + c * SKID[i] + s * SKID[i + 1], pz = z - s * SKID[i] + c * SKID[i + 1];
        const g = water(px, pz) ? sea() + 1 : groundAt(px, pz), r = roofUnder(px, pz, y);
        if (g > top) { top = g; FLOOR_ROOF = false; }
        if (r > top) { top = r; FLOOR_ROOF = true; }
    }
    return top;
}
// would the airframe at (x, y, z, h) be inside a building: its nose, its tail, its sides, the rotor's reach
const PTS = [0, 0, 0, 2.8, 0, -6.2, 3.6, 0, -3.6, 0, 1.1, 1.8, -1.1, 1.8];
function blocked(x, y, z, h) {
    const s = Math.sin(h), c = Math.cos(h);
    for (let i = 0; i < PTS.length; i += 2) {
        const px = x + c * PTS[i] + s * PTS[i + 1], pz = z - s * PTS[i] + c * PTS[i + 1];
        if (insideBuilding(px, y + 0.6, pz)) return true;
    }
    return false;
}
// put it down at (x, z) heading h (the developer's spawn), still
export function putChopper(x, z, h) {
    const C = chop; C.on = true; C.flying = false; C.x = x; C.z = z; C.h = h; C.vx = C.vy = C.vz = 0; C.pitch = C.roll = 0; C.rpm = 0; C.hp = 100; C.hold = 0; C.knock = C.thump = 0;
    C.y = floorAt(x, z, h, heightAt(x, z) + 2); C.ground = true; C.roof = FLOOR_ROOF;
}
export function boardChopper() { chop.flying = true; chop.hold = 0; chop.yaw = 0; chop.camInit = false; }
export function chopperNear(x, z) { const C = chop; return C.on && !C.flying && (C.x - x) * (C.x - x) + (C.z - z) * (C.z - z) < 6.5 * 6.5; }
export function canLeave() { return chop.ground && !chop.roof && Math.abs(chop.vx) + Math.abs(chop.vz) < 1.5; }
// where he steps out: beside the cabin's right door, clear of the buildings
export function exitSpot(out) {
    const C = chop, s = Math.sin(C.h), c = Math.cos(C.h);
    for (let k = 0; k < 4; k++) {
        const side = k & 1 ? 2.4 : -2.4, along = k < 2 ? 0.8 : -1.5, x = C.x + c * side + s * along, z = C.z - s * side + c * along;
        if (!insideBuilding(x, C.y + 1, z) && !water(x, z)) { out[0] = x; out[1] = z; return true; }
    }
    return false;
}
// one fixed step. fwd -1..1 (forward +), turn -1..1 (left +), lift -1..1 (up +)
export function stepChopper(dt, fwd, turn, lift) {
    const C = chop; if (!C.on) return;
    C.knock = 0; C.thump = 0;
    const want = C.flying && C.hp > 0 ? 1 : 0;
    C.rpm += Math.max(-dt / 7, Math.min(dt / 3.2, want - C.rpm));
    const spin = C.rpm * C.rpm * (3 - 2 * C.rpm);
    C.rot = (C.rot + dt * 24 * spin) % 6.283185; C.trot = (C.trot + dt * 33 * spin) % 6.283185;
    if (!C.flying) { fwd = turn = lift = 0; }
    const able = C.rpm > 0.92;
    if (C.hold < 0 && C.ground) C.hold = 0;
    if (C.ground && (!able || (lift <= 0.05 && C.hold <= 0))) {          // standing on its skids
        C.vx = C.vy = C.vz = 0; C.pitch += (0 - C.pitch) * Math.min(1, dt * 4); C.roll += (0 - C.roll) * Math.min(1, dt * 4);
        C.power += (0 - C.power) * Math.min(1, dt * 2);
        return;
    }
    if (Math.abs(lift) > 0.05) C.hold = 0;
    let vy = lift > 0.05 ? lift * FLY.climb : lift < -0.05 ? lift * FLY.sink : 0;
    if (C.hold !== 0 && able) { const up = C.hold > 0 ? 1 : -1, left = C.hold * up; vy = up * Math.min(FLY.climb * 0.7, left * 1.5 + 0.6); const next = left - Math.max(0, C.vy * up) * dt; C.hold = next < 0.15 ? 0 : next * up; }   // (CH + / CH -: a step up or down by itself)
    if (!able) vy = -5;                                                // (the rotor not up to speed, or broken: it settles)
    const floor0 = floorAt(C.x, C.z, C.h, C.y);
    if (C.y > heightAt(C.x, C.z) + FLY.ceil && vy > 0) vy = 0;
    C.vy += Math.max(-FLY.accel * dt, Math.min(FLY.accel * dt, vy - C.vy));
    // the horizontal flight: its own axes, forward driven, sideways drift bled off
    const air = C.ground ? 0 : 1;
    let s = Math.sin(C.h), c = Math.cos(C.h), f = C.vx * s + C.vz * c, r = C.vx * c - C.vz * s;
    const tf = air && able ? (fwd > 0 ? fwd * FLY.vmax : fwd * FLY.vback) : 0;
    const rate = Math.abs(fwd) > 0.05 ? FLY.accel : FLY.accel * 0.8;
    const df = Math.max(-rate * dt, Math.min(rate * dt, tf - f)); f += df; r -= r * Math.min(1, dt * 1.8);
    // turning: the heading, kept only if the airframe stays clear
    let h = C.h + (able && air ? turn * FLY.turn * dt : 0);
    const was = blocked(C.x, C.y, C.z, C.h);
    if (!was && h !== C.h && blocked(C.x, C.y, C.z, h)) h = C.h;
    C.h = h - Math.round(h / 6.283185) * 6.283185;
    s = Math.sin(C.h); c = Math.cos(C.h);
    C.vx = s * f + c * r; C.vz = c * f - s * r;
    let nx = C.x + C.vx * dt, nz = C.z + C.vz * dt;
    const lim = world.half + 200; nx = Math.max(-lim, Math.min(lim, nx)); nz = Math.max(-lim, Math.min(lim, nz));
    if (!was && blocked(nx, C.y, nz, C.h)) {                           // a building: stopped, thrown back a little
        const sp = Math.sqrt(C.vx * C.vx + C.vz * C.vz);
        if (sp > 2.5) { C.knock = Math.min(1, sp / 16); C.hp = Math.max(1, C.hp - sp * 0.9); }
        C.vx *= -0.3; C.vz *= -0.3; nx = C.x; nz = C.z;
    }
    C.x = nx; C.z = nz;
    if (was) C.vy = Math.max(C.vy, 3);                                 // (found inside one, e.g. streamed in round it: up and out)
    C.y += C.vy * dt;
    const floor = Math.max(floorAt(C.x, C.z, C.h, Math.max(C.y, floor0)), -1e8);
    if (C.y <= floor && C.vy > -0.05 && !C.ground) { C.y = floor + 0.2; C.ground = false; }   // (a roof's edge or a rise met in level flight: over it, not parked on it)
    else if (C.y <= floor) {
        if (!C.ground && C.vy < -4.5) { C.thump = Math.min(1, -C.vy / 9); C.hp = Math.max(1, C.hp + C.vy * 2.2); }
        C.y = floor; if (C.vy < 0) C.vy = 0; C.ground = !water(C.x, C.z); C.roof = FLOOR_ROOF;
        if (C.ground) { C.vx *= 0.5; C.vz *= 0.5; }
    } else C.ground = C.y < floor + 0.06 && C.vy <= 0;
    // the attitude: nose down to go, tail down to stop, banked into the turns
    const sp = f / FLY.vmax;
    const tp = C.ground ? 0 : sp * 0.2 + df / Math.max(1e-4, dt) * 0.014, tr = C.ground ? 0 : -turn * (0.08 + 0.22 * Math.min(1, Math.abs(sp) * 1.5)) - r * 0.02;
    C.pitch += (Math.max(-0.3, Math.min(0.3, tp)) - C.pitch) * Math.min(1, dt * 2.5);
    C.roll += (Math.max(-0.35, Math.min(0.35, tr)) - C.roll) * Math.min(1, dt * 2.5);
    C.power += ((C.ground ? 0.25 : 1) - C.power) * Math.min(1, dt * 1.5);
}
const ROOFTOP = 4;                          // (the camera keeps this far over a roof: its railings, huts and washing)
// the camera: view 0 behind it, 1 farther and higher, 2 from the nose. look: the right stick turns round it (chop.yaw)
export function chopperCamera(dt, eye, look) {
    const C = chop, s = Math.sin(C.h + C.yaw), c = Math.cos(C.h + C.yaw), D = C.dir;
    if (C.view === 2) {
        const fx = Math.sin(C.h + C.yaw), fz = Math.cos(C.h + C.yaw), n = 3.1;
        eye[0] = C.x + Math.sin(C.h) * n; eye[1] = C.y + 1.55 - Math.sin(C.pitch) * n; eye[2] = C.z + Math.cos(C.h) * n;
        look[0] = eye[0] + fx * 20; look[1] = eye[1] - Math.sin(C.pitch) * 20 - 3; look[2] = eye[2] + fz * 20;
        C.camInit = false; return;
    }
    if (!C.camInit) { D[0] = s; D[1] = c; }
    const a = 1 - Math.exp(-dt * 3.5); D[0] += (s - D[0]) * a; D[1] += (c - D[1]) * a;
    const l = Math.sqrt(D[0] * D[0] + D[1] * D[1]) || 1, dx = D[0] / l, dz = D[1] / l;
    const dist = C.view ? 24 : 14, up = C.view ? 8.5 : 4.6, E = C.eye;
    let k = 1;                                                        // pulled in, then lifted, where a building would be between
    while (k > 0.45 && insideBuilding(C.x - dx * dist * k, C.y + up - ROOFTOP, C.z - dz * dist * k)) k -= 0.1;
    const tx = C.x - dx * dist * k, tz = C.z - dz * dist * k;
    let ty = C.y + up; for (let i = 0; i < 12 && insideBuilding(tx, ty - ROOFTOP, tz); i++) ty += 2;
    if (!C.camInit) { E[0] = tx; E[1] = ty; E[2] = tz; C.camInit = true; }
    else { const m = 1 - Math.exp(-dt * 8); E[0] += (tx - E[0]) * m; E[1] += (ty - E[1]) * m; E[2] += (tz - E[2]) * m; }
    eye[0] = E[0]; eye[1] = Math.max(E[1], groundAt(E[0], E[2]) + 1.2, sea() + 1.2); eye[2] = E[2];
    look[0] = C.x + dx * 6; look[1] = C.y + 1.6; look[2] = C.z + dz * 6;
}
// the body's rotation (x, y, z, w): yaw, then pitch about its x (+ the nose down), then roll about its z
export function chopperQuat(q) {
    const C = chop, hy = C.h * 0.5, hp = C.pitch * 0.5, hr = C.roll * 0.5;
    const cy = Math.cos(hy), sy = Math.sin(hy), cp = Math.cos(hp), sp = Math.sin(hp), cr = Math.cos(hr), sr = Math.sin(hr);
    const x1 = cy * sp, y1 = sy * cp, z1 = -sy * sp, w1 = cy * cp;
    q[0] = x1 * cr + y1 * sr; q[1] = y1 * cr - x1 * sr; q[2] = w1 * sr + z1 * cr; q[3] = w1 * cr - z1 * sr;
}
