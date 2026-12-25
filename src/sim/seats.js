// Seats and doors of every vehicle (0.65.0, the multiplayer plan's Phase 1, docs/MULTIPLAYER_PLAN.md section 5; owner
// 2026-12-15: "riding a car will use the nearest seat: if I'm at the top right door it should go to that seat, so I can let my
// friend go to the driving place and I take the next one"). Each style has its seats (0 = the driver's, 1 = the front
// passenger's, 2 / 3 = the back seats; a bus has rows) and its doors (0 = the driver's door, 1 = the front passenger's,
// 2 = the back door on the driver's side, 3 = the back door on the other side). A seat says which door it is reached by.
// In the car's frame: x toward the driver's side, y up, z ahead (src/sim/enter.js). Morocco drives on the right: the driver
// sits on the left (x > 0), except that a bus's only door is on its right (doorDims side -1). Two-wheelers: the rider and a
// pillion, no doors. Built once per style; nothing is allocated when it is read.
import { STYLES as DIMS, doorDims } from '../world/car.js';

export const STYLES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];
// his origin (the feet) when seated, by style (as src/sim/enter.js had it, 0.8.0)
export const SEAT_Y = { hatch: -0.1, sedan: -0.12, police: -0.12, van: 0.12, pickup: 0.14, suv: 0.1, taxi: -0.1, c3: -0.06, bus: 0.35, truck: 0.8, tipper: 0.8, tesla: -0.4 };
const FOUR = { hatch: 1, sedan: 1, police: 1, taxi: 1, suv: 1, pickup: 1, c3: 1 };   // four doors, four seats
const BIKE = { scooter: [0.31, -0.2], moto: [0.33, -0.28], pmoto: [0.35, -0.24] };    // the rider's seat (height, ahead), as src/main.js RSEAT
export const MAX_SEATS = 5;

const L = [];                                         // style index -> { seats: [{ x, y, z, door }], doors: [door dims or null] }
function make(si) {
    const st = STYLES[si], S = DIMS[st], D = doorDims(st), seats = [], doors = [null, null, null, null];
    if (BIKE[st]) {                                   // the rider, the pillion behind him (no doors: he swings on from the left)
        const b = BIKE[st];
        seats.push({ x: 0, y: b[0], z: b[1], door: -1 }, { x: 0, y: b[0] + 0.05, z: b[1] - 0.42, door: -1 });
        return { seats, doors };
    }
    if (!D || !S) { seats.push({ x: 0.35, y: 0.1, z: 0, door: -1 }); return { seats, doors }; }
    const y = SEAT_Y[st] || 0.1;
    doors[0] = D;
    seats.push({ x: D.sx, y, z: D.sz, door: 0 });
    if (S.bus) {                                      // a bus: its one door by the driver; rows of seats behind
        for (let r = 0; r < 4; r++) seats.push({ x: (r & 1 ? 1 : -1) * (D.W2 - 0.55), y, z: D.sz - 1.4 - (r >> 1) * 0.9 - (r & 1 ? 0.45 : 0), door: 0 });
        return { seats, doors };
    }
    doors[1] = Object.assign({}, D, { side: -D.side });                 // the other front door, mirrored
    seats.push({ x: -D.sx, y, z: D.sz, door: 1 });
    if (FOUR[st]) {                                   // the back doors: from just behind the front ones, back to the roof's end
        const hz = D.bz - 0.02, len = Math.max(0.45, Math.min(D.hz - D.bz, hz - (S.zr + 0.1)));
        doors[2] = Object.assign({}, D, { hz, bz: hz - len });
        doors[3] = Object.assign({}, D, { hz, bz: hz - len, side: -D.side });
        const z = Math.max(S.zr + (st === 'pickup' ? 0.35 : 0.15), Math.min(D.sz - 0.6, D.sz - 0.85)), x = D.sx - 0.04;
        seats.push({ x, y: y + 0.03, z, door: 2 }, { x: -x, y: y + 0.03, z, door: 3 });
    }
    return { seats, doors };
}
export function layout(si) { let o = L[si]; if (!o) o = L[si] = make(si); return o; }
export function seatCount(si) { return layout(si).seats.length; }
// seat s of style si in the car's frame -> out (x, y, z); an unknown seat: the driver's
export function seatAt(si, s, out) {
    const T = layout(si).seats, q = T[s] || T[0];
    out[0] = q.x; out[1] = q.y; out[2] = q.z; return out;
}
// (0.87.0) how much higher than the driver somebody sits who only rides (the clip 'sit' sits lower down on its chair than 'drive'): the head, 1.36 m over the feet times
// his size, stays 7 cm under the roof (its height over the front and the back seats, measured on the cars' shapes): in a saloon the heads stuck out of the roof
const ROOF = { hatch: [1.46, 1.36], sedan: [1.43, 1.38], police: [1.43, 1.38], taxi: [1.46, 1.36], c3: [1.46, 1.38], suv: [1.71, 1.71], tesla: [1.17, 1.17] };
export function rideUp(si, s, size) { const R = ROOF[STYLES[si]], q = layout(si).seats[s]; return R && q ? Math.min(0.28, R[s > 1 ? 1 : 0] - 0.07 - 1.36 * size - q.y) : 0.28; }
// the door that seat s is reached by (-1: none, a two-wheeler) and that door's dims (null: none)
export function doorOfSeat(si, s) { const q = layout(si).seats[s]; return q ? q.door : -1; }
export function doorOf(si, d) { return d >= 0 && d < 4 ? layout(si).doors[d] : null; }
// where he stands by door d, in the car's frame: 0.45 m out from its side, by its middle
// (a car: 1.25 m out, just ahead of the door's front edge, clear of its swing, as since 0.8.0; a bus or a truck: by its middle)
const BIG = { bus: 1, truck: 1, tipper: 1 };
export function doorStand(si, d, out) {
    const D = doorOf(si, d);
    if (!D) { out[0] = 0.72; out[1] = 0; out[2] = -0.15; return out; }   // (a two-wheeler: by its left side)
    if (BIG[STYLES[si]]) { out[0] = D.side * (D.W2 + 0.45); out[1] = 0; out[2] = (D.hz + D.bz) / 2; return out; }
    out[0] = D.side * 1.25; out[1] = 0; out[2] = D.hz + 0.09; return out;
}
const ST = new Float32Array(3);
// the seat he takes coming from (lx, lz) in the car's frame: the seat of the nearest door, else the next free seat by the next
// nearest door. taken: a bit mask of the seats already sat in (bit s); only: -1 any seat, else that one (the driver's when he
// takes a car from its driver). -1: none free.
export function pickSeat(si, lx, lz, taken, only) {
    const T = layout(si).seats;
    if (only >= 0) return only < T.length && !(taken >> only & 1) ? only : -1;
    let best = -1, bd = 1e9;
    for (let s = 0; s < T.length; s++) {
        if (taken >> s & 1) continue;
        doorStand(si, T[s].door, ST);
        const d = (ST[0] - lx) * (ST[0] - lx) + (ST[2] - lz) * (ST[2] - lz) + s * 1e-3;   // (two seats by one door: the first)
        if (d < bd) { bd = d; best = s; }
    }
    return best;
}
// the next free seat after s (round the car), -1: none
export function nextSeat(si, s, taken) {
    const n = layout(si).seats.length;
    for (let k = 1; k < n; k++) { const q = (s + k) % n; if (!(taken >> q & 1)) return q; }
    return -1;
}
// the car's frame <-> the world: a car at (cx, cz) facing h
export function toLocal(cx, cz, h, x, z, out) { const c = Math.cos(h), s = Math.sin(h), dx = x - cx, dz = z - cz; out[0] = dx * c - dz * s; out[2] = dx * s + dz * c; return out; }
export function toWorld(cx, cz, h, lx, lz, out) { const c = Math.cos(h), s = Math.sin(h); out[0] = cx + lx * c + lz * s; out[2] = cz - lx * s + lz * c; return out; }
