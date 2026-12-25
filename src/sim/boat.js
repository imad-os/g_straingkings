// Boats on the bay (0.17.0, Act 2: "boat runs across the bay at night"): an open speedboat shaped in code (src/world/boat.js),
// on the water of the bay (the terrain under the sea's level): thrust along the hull, a strong grip sideways (it carves), drag
// that grows with the speed, the bow lifting as it planes, heeling into turns, bobbing on the swell; the shore stops it with a
// bump. He takes the wheel standing next to it on the water's edge (A / OK), steps off at a stop near the shore (A / OK again):
// onto the nearest dry ground. Boats wait at the moorings (MOORS) and where the story puts them; the coast guard chases him at
// heat (story step 'coastguard'). All state in plain numbers on a few records: no allocation per step.
import { world, heightAt, footAt, onStreet, openSea } from '../world/world.js';

export const BOAT = { len: 7.2, beam: 2.4, vmax: 21, accel: 6.5, turn: 0.85 };
// (0.23.0, owner 2026-12-05: "did you add boats?": the old slips had two boats under the drawn ground and one out in the open sea)
// the moorings: real quay edges of the city's data (the walls where the land ends at the water, tools run over assets/city/t/),
// each x, z of the edge and the way out to sea: the port's quay, the marina's pontoon by the Corniche, the Corniche's beach, the
// cove past Malabata (0.76.0: the last two 10 and 14 m further along their quays: the beach beside them runs on under the water; tests/shore.mjs)
export const MOORS = [[469.8, -596, 1, 0], [873.7, -294.4, 0.82, -0.58], [2651.9, 424.7, -0.26, -0.97], [4607.1, -935.8, -0.47, -0.88]];
export const boats = { list: [], drive: null, eye: new Float32Array(3), dir: new Float32Array(2), camInit: false, t: 0, wake: 0, clk: null, tick: 0 };   // (0.47.0 clk: the boat whose steps run the swell's clock; tick: boats stepped so far)
function sea() { return world.I ? world.I.seaY : -57.6; }
// open water: where the sea is what is drawn (src/world/world.js openSea)
export function water(x, z) { return openSea(x, z); }
// dry ground he can stand on: above the water by a street (its pavement, a quay's road): always drawn
export function quay(x, z) { return heightAt(x, z) > sea() + 0.8 && onStreet(x, z, 3); }
export function makeBoat(x, z, h, paint, tag) {
    const b = { x, z, h, v: 0, vs: 0, w: 0, y: sea(), pitch: 0, roll: 0, steer: 0, thr: 0, paint: paint || [0.92, 0.92, 0.9], tag: tag || '', npc: false, hp: 100, bump: 0, tk: 0, pw: 1, sunk: 0, avT: 0, av: 0, avS: 1 };   // (0.88.0 pw: its engines (1: as every boat's); sunk: how deep it has gone down)
      // (0.47.0 tk: the step count when it was last stepped)
    boats.list.push(b); return b;
}
export function removeBoats(tag) { const L = boats.list; for (let i = L.length - 1; i >= 0; i--) if (L[i].tag === tag && L[i] !== boats.drive) L.splice(i, 1); }
export function setupBoats() { if (boats.list.length) return; for (const m of MOORS) { moorAt(m, 0); const b = makeBoat(MO[0], MO[1], MO[2], null, 'slip'); b.qx = MO[3]; b.qz = MO[4]; } }
// moored side on at mooring m, `along` m along its quay: MO = boat x, z, heading, quay x, z
const MO = new Float32Array(5);
function moorAt(m, along) {
    const ux = m[2], uz = m[3], l = Math.sqrt(ux * ux + uz * uz), a = ux / l, c = uz / l, x = m[0] - c * along, z = m[1] + a * along;
    MO[0] = x + a * 3; MO[1] = z + c * 3; MO[2] = Math.atan2(c, -a); MO[3] = x - a * 2; MO[4] = z - c * 2;
    return MO;
}
// the mooring nearest (x, z); beside a boat already there when its place is taken
export function moor(x, z) {
    let m = MOORS[0], best = 1e18;
    for (const q of MOORS) { const d = (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z); if (d < best) { best = d; m = q; } }
    for (let k = 0; k < 5; k++) {
        moorAt(m, (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 8.5);
        let free = true; for (const b of boats.list) if ((b.x - MO[0]) * (b.x - MO[0]) + (b.z - MO[1]) * (b.z - MO[1]) < 36) { free = false; break; }
        if (free) break;
    }
    return MO;
}
// (0.25.0) a swimmer is kept out of the hulls: p pushed out of any boat's outline
export function hullPush(p) {
    for (let i = 0; i < boats.list.length; i++) {
        const b = boats.list[i], rx = p.x - b.x, rz = p.z - b.z; if (rx * rx + rz * rz > 36) continue;
        const fx = Math.sin(b.h), fz = Math.cos(b.h), lx = rx * fz - rz * fx, lz = rx * fx + rz * fz, HX = BOAT.beam / 2 + 0.35, HZ = BOAT.len / 2 + 0.3;
        if (Math.abs(lx) >= HX || Math.abs(lz) >= HZ) continue;
        let mx = 0, mz = 0; if (HX - Math.abs(lx) < HZ - Math.abs(lz)) mx = (lx < 0 ? -HX : HX) - lx; else mz = (lz < 0 ? -HZ : HZ) - lz;
        p.x += fz * mx + fx * mz; p.z += -fx * mx + fz * mz;
    }
}
// over a hull at (x, z): the height the camera must be above (else -1e9)
export function hullTop(x, z) {
    for (let i = 0; i < boats.list.length; i++) { const b = boats.list[i]; if ((x - b.x) * (x - b.x) + (z - b.z) * (z - b.z) < 20) return b.y + 2.9; }
    return -1e9;
}
// the boat he can take: on foot by its quay (within 8 m) or beside it (12 m)
export function boatNear(x, z) {
    let best = null, bd = 1e9;
    for (const b of boats.list) {
        if (b.npc) continue;
        const d = (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z), q = b.qx !== undefined ? (b.qx - x) * (b.qx - x) + (b.qz - z) * (b.qz - z) : 1e9;
        if ((d < 144 || (q < 64 && d < 225)) && Math.min(d, q) < bd) { bd = Math.min(d, q); best = b; }
    }
    return best;
}
// one fixed step of a boat: steer (+ left), throttle 0..1, brake / reverse 0..1
export function stepBoat(b, dt, steer, thr, brk) {
    const fx = Math.sin(b.h), fz = Math.cos(b.h);
    b.steer += (steer - b.steer) * Math.min(1, dt * 4); b.thr = thr;
    const drag = 0.018 * b.v * Math.abs(b.v) + 0.25 * b.v;
    b.v += (thr * BOAT.accel * b.pw - brk * (b.v > 0.5 ? 9 : 3.2) - drag) * dt;
    if (b.v < -4) b.v = -4;
    // the rudder bites with the water passing it: little turn at rest, most at a cruise, a little less flat out
    const bite = Math.min(1, Math.abs(b.v) / 6) * (1 - 0.25 * Math.min(1, Math.max(0, (Math.abs(b.v) - 12) / 9)));
    b.w += (b.steer * BOAT.turn * bite * Math.sign(b.v || 1) - b.w) * Math.min(1, dt * 3);
    b.h -= b.w * dt;
    b.vs += (-b.w * b.v * 0.12 - b.vs * 2.5) * dt;               // a little slide out of a turn
    const nx = b.x + (fx * b.v + fz * b.vs) * dt, nz = b.z + (fz * b.v - fx * b.vs) * dt;
    // the shore: the bow's point and the middle must stay on deep water
    const bx = nx + fx * BOAT.len * 0.45 * Math.sign(b.v || 1), bz = nz + fz * BOAT.len * 0.45 * Math.sign(b.v || 1);
    if (water(bx, bz) && water(nx, nz)) { b.x = nx; b.z = nz; }
    else { b.bump = Math.max(b.bump, Math.abs(b.v)); b.v *= -0.25; b.vs = 0; b.w *= 0.3; }
    // the swell, the bow up as it planes, heeling into the turn
    b.tk = ++boats.tick; const c = boats.clk;                    // (0.47.0) the swell's clock runs once a step: with one boat's steps (another's once it is no longer stepped); each boat moved it: 2-3 boats = a faster sea
    if (!c || c === b || boats.tick - c.tk > 8) { boats.clk = b; boats.t += dt * 0.25; }
    const sw = Math.sin(b.x * 0.09 + boats.t * 6.1) * 0.12 + Math.sin(b.z * 0.07 - boats.t * 4.3) * 0.08;
    const plane = Math.min(1, Math.max(0, (b.v - 4) / 8)) * (1 - Math.min(1, Math.max(0, (b.v - 16) / 10)) * 0.5);
    b.y = sea() + 0.05 + sw + plane * 0.18;
    b.pitch += ((0.1 * plane + Math.sin(boats.t * 5.3 + b.x * 0.05) * 0.025 - brk * 0.04 * Math.min(1, b.v / 6)) - b.pitch) * Math.min(1, dt * 3);
    b.roll += ((b.w * b.v * 0.018 + Math.sin(boats.t * 4.1 + b.z * 0.04) * 0.03) - b.roll) * Math.min(1, dt * 3);
}
// open water from (x, z) for r metres on the heading a
export function openWay(x, z, a, r) { const s = Math.sin(a), c = Math.cos(a); for (let q = 9; q < r; q += 11) if (!water(x + s * q, z + c * q)) return false; return true; }
// a chasing boat (the coast guard's, Tarik's): toward him, a little ahead of where he goes; round what lies in between, and back off it when its bow is
// against it (0.88.0: it braked before the shore and stood there for good: a boat at rest does not answer its rudder)
export function chaseBoat(b, dt, tx, tz, tvx, tvz) {
    const ax = tx + tvx * 1.2 - b.x, az = tz + tvz * 1.2 - b.z, d = Math.sqrt(ax * ax + az * az) || 1, want = Math.atan2(ax, az);
    if ((b.avT -= dt) <= 0) {                                    // four times a second: the free way nearest to his, on the side it has begun with
        b.avT = 0.25; b.av = 0; const r = Math.min(d, 60);
        if (!openWay(b.x, b.z, want, r)) for (let k = 1; k < 9; k++) { if (openWay(b.x, b.z, want + b.avS * k * 0.36, 60)) { b.av = b.avS * k * 0.36; break; } if (openWay(b.x, b.z, want - b.avS * k * 0.36, 60)) { b.avS = -b.avS; b.av = b.avS * k * 0.36; break; } }
    }
    let a = want + b.av - b.h; a -= Math.round(a / 6.283185) * 6.283185;
    const st = Math.max(-1, Math.min(1, -a * 2)), blocked = !openWay(b.x, b.z, b.h, 10 + Math.max(0, b.v) * 1.3);
    if (blocked) stepBoat(b, dt, b.v < 0 ? -st : st, 0, 1);
    else stepBoat(b, dt, st, Math.abs(a) > 1.2 ? 0.45 : d > 30 ? 0.92 : 0.6, 0);
    return d;
}
// the nearest quay within 90 m of the boat (stepping off at a stop by the shore): out[0..1]; false when there is none (out at sea)
export function landNear(b, out) {
    let best = 1e9;
    if (b.qx !== undefined && (b.qx - b.x) * (b.qx - b.x) + (b.qz - b.z) * (b.qz - b.z) < 40 * 40) { out[0] = b.qx; out[1] = b.qz; return true; }
    for (let r = 2; r <= 90 && best === 1e9; r += 4) for (let k = 0; k < 24; k++) {
        const a = k / 24 * 6.283185, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r;
        if (quay(x, z)) { best = r; out[0] = x; out[1] = z; b.qx = x; b.qz = z; break; }
    }
    return best < 1e9;
}
// (0.88.0) at a mooring, no more than r from its quay's edge and 22 m along it: she is laid alongside and out = where he steps ashore. (landNear looks for a street,
// and these quays are none: at the end of three missions he got out into the water)
export function alongside(b, r, out) {
    for (const m of MOORS) {
        const l = Math.sqrt(m[2] * m[2] + m[3] * m[3]), a = m[2] / l, c = m[3] / l, dx = b.x - m[0], dz = b.z - m[1], off = dx * a + dz * c, al = dz * a - dx * c;
        if (off < -1 || off > r || al < -22 || al > 22) continue;
        moorAt(m, al); let x = MO[0], z = MO[1], h = MO[2], qx = MO[3], qz = MO[4], ok = water(x, z);
        for (const o of boats.list) if (o !== b && (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 36) ok = false;
        if (!ok) { moor(m[0], m[1]); x = MO[0]; z = MO[1]; h = MO[2]; qx = MO[3]; qz = MO[4]; }          // (a boat lies there, or the quay ends: a free place)
        if (Math.cos(h - b.h) < 0) h += Math.PI; b.x = x; b.z = z; b.h = h; b.v = b.vs = b.w = 0; b.qx = qx; b.qz = qz; out[0] = qx; out[1] = qz; return true;
    }
    return false;
}
// the camera behind the boat, higher than a car's, swinging with it
export function boatCamera(b, dt, eye, look) {
    const fx = Math.sin(b.h), fz = Math.cos(b.h), D = boats.dir;
    if (!boats.camInit) { D[0] = fx; D[1] = fz; }
    const a = 1 - Math.exp(-dt * 4); D[0] += (fx - D[0]) * a; D[1] += (fz - D[1]) * a;
    const l = Math.sqrt(D[0] * D[0] + D[1] * D[1]) || 1, dx = D[0] / l, dz = D[1] / l, sp = Math.max(0, b.v);
    const dist = 10 + sp * 0.12, hgt = 3.6 + sp * 0.03, E = boats.eye;
    const tx = b.x - dx * dist, ty = b.y + hgt, tz = b.z - dz * dist;
    if (!boats.camInit) { E[0] = tx; E[1] = ty; E[2] = tz; boats.camInit = true; }
    else { const k = 1 - Math.exp(-dt * 6); E[0] += (tx - E[0]) * k; E[1] += (ty - E[1]) * k; E[2] += (tz - E[2]) * k; }
    eye[0] = E[0]; eye[1] = Math.max(E[1], footAt(E[0], E[2]) + 0.8, sea() + 0.8); eye[2] = E[2];
    look[0] = b.x + dx * 8; look[1] = b.y + 1.2; look[2] = b.z + dz * 8;
}
// its rotation (x, y, z, w): q = qYaw(Y) * qPitch(X) * qRoll(Z), as the helicopter's (+ pitch about x = the bow down)
export function boatQuat(b, q) {
    const hy = b.h * 0.5, hp = -b.pitch * 0.5, hr = b.roll * 0.5;
    const cy = Math.cos(hy), sy = Math.sin(hy), cp = Math.cos(hp), sp = Math.sin(hp), cr = Math.cos(hr), sr = Math.sin(hr);
    const x1 = cy * sp, y1 = sy * cp, z1 = -sy * sp, w1 = cy * cp;
    q[0] = x1 * cr + y1 * sr; q[1] = y1 * cr - x1 * sr; q[2] = w1 * sr + z1 * cr; q[3] = w1 * cr - z1 * sr;
}
