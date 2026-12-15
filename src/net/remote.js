// The friend's body on my screen (0.66.0, docs/MULTIPLAYER_PLAN.md phase 2): a person of the crowd's kind, dressed as he is, put
// where his device draws him and posed as he is (his clip and frame), eased toward each message (15 a second) so he never jumps;
// in a car, the car drawn under him (src/main.js fillCars: a parked car's record, no physics, nothing to hit yet: phase 3 shares
// cars). Only in the same town as me. Nothing here allocates per frame.
import { newPerson, dress, clipOf, crowd } from '../world/people.js';
import { rng } from '../engine/math.js';

export const mate = {
    on: false, seen: false,         // seen: a message came and he is in my town
    x: 0, y: 0, z: 0, h: 0,         // where he is drawn (eased)
    tx: 0, ty: 0, tz: 0, th: 0,     // where his last message put him
    w: 0, aim: false, hp: 100, rg: 'tanger', name: '',
    paused: false,                  // (0.70.0) My PC's menu is over his game: drawn still, no target
    car: false, P: null,
    net: 0, seat: -1,               // (0.67.0) his car's id and his seat in it (-1 on foot)
    t: 0,                           // when his last message came (performance.now)
    stars: 0, fate: 0               // (0.68.0) his wanted level; 0 in play, 1 down, 2 arrested
};
// his car: the fields src/main.js fillCars reads from a car record
export const MCAR = { x: 0, y: 0, z: 0, h: 0, si: 0, c: new Float32Array(4), lights: 0, bk: 0, hp: 100, dk: 0, lean: 0, own: 0, mdl: 0, patrol: false, tx: 0, ty: 0, tz: 0, th: 0, seat: 0,
    v: 0, net: 0, seatsT: 0 };      // (0.67.0 src/sim/enter.js coopCars: v its speed, net its id, seatsT the seat he is in, as a bit)
// (0.67.0) his car's last state as his device has it, for my copy of it when I ride in it (src/main.js coopPuppet): its origin,
// rotation (quaternion), velocity, forward speed, and when it came
export const MT = { t: 0, ox: 0, oy: 0, oz: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, fwd: 0, flags: 0 };
let clip = '', frame = 0, clip2 = '', frame2 = 0, w2 = 0, lean = 0, body = 0;
const COL = new Uint8Array(32);
let colN = 0, dressed = false;

function person() {
    if (mate.P) return mate.P;
    const P = newPerson(); dress(P, rng(9090)); P.stand = true; P.rider = true; P.on = false;   // (rider: not a target of fights or traffic)
    crowd.extra.push(P); mate.P = P; return P;
}
export function mateOutfit(b, col) { body = b | 0; colN = Math.min(COL.length, col ? col.length : 0); for (let i = 0; i < colN; i++) COL[i] = col[i] | 0; dressed = false; }
// a message from his device (checked in src/net/link.js)
export function mateMsg(m, now) {
    const first = !mate.seen;
    mate.tx = m[1]; mate.ty = m[2]; mate.tz = m[3]; mate.th = m[4];
    clip = m[5]; frame = m[6]; clip2 = m[7] || ''; frame2 = m[8]; w2 = m[9]; lean = m[10]; mate.w = m[11] | 0; mate.aim = !!m[12]; mate.hp = m[13]; mate.stars = m[15] | 0; mate.fate = m[16] | 0;
    const c = m[14];
    mate.car = c !== 0;
    if (mate.car) {
        const was = MCAR.si, wasNet = MCAR.net, n = Math.hypot(c[5], c[6], c[7], c[8]) || 1;
        MCAR.net = c[0] | 0; MCAR.si = (c[1] | 0) % 100; MCAR.mdl = ((c[1] | 0) / 100) | 0; MCAR.tx = c[2]; MCAR.ty = c[3]; MCAR.tz = c[4];
        MT.qx = c[5] / n; MT.qy = c[6] / n; MT.qz = c[7] / n; MT.qw = c[8] / n;
        MCAR.th = Math.atan2(2 * (MT.qx * MT.qz + MT.qy * MT.qw), 1 - 2 * (MT.qx * MT.qx + MT.qy * MT.qy));   // (its heading: the rotation's forward, R[6] / R[8])
        MT.ox = c[2]; MT.oy = c[3]; MT.oz = c[4]; MT.vx = c[9]; MT.vy = c[10]; MT.vz = c[11]; MT.fwd = c[17]; MT.flags = c[16] | 0; MT.t = now;
        MCAR.c[0] = c[12]; MCAR.c[1] = c[13]; MCAR.c[2] = c[14]; MCAR.seat = c[15] | 0; MCAR.seatsT = 1 << MCAR.seat; MCAR.patrol = !!(MT.flags & 1);
        MCAR.v = Math.hypot(c[9], c[11]); MCAR.lights = MCAR.patrol ? 2 : 0;
        mate.net = MCAR.net; mate.seat = MCAR.seat;
        if (first || was !== MCAR.si || wasNet !== MCAR.net || Math.abs(MCAR.x - MCAR.tx) + Math.abs(MCAR.z - MCAR.tz) > 12) { MCAR.x = MCAR.tx; MCAR.y = MCAR.ty; MCAR.z = MCAR.tz; MCAR.h = MCAR.th; }
    } else { mate.net = 0; mate.seat = -1; }
    if (first || Math.abs(mate.x - mate.tx) + Math.abs(mate.z - mate.tz) > 12) { mate.x = mate.tx; mate.y = mate.ty; mate.z = mate.tz; mate.h = mate.th; }
    mate.seen = true; mate.t = now;
}
function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }
// every step: eased toward his last message; drawn while he is in my town and his messages come
export function mateStep(dt, sameTown, now) {
    const P = person(), live = mate.on && mate.seen && sameTown && now - mate.t < 3000;
    if (!live) { P.on = false; return; }
    if (!dressed && colN && P.col) { for (let i = 0; i < colN && i < P.col.length; i++) P.col[i] = COL[i]; if (body > 0) P.scale = body / 50; dressed = true; }
    const k = Math.min(1, dt * 12);
    mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k; mate.z += (mate.tz - mate.z) * k; mate.h = turn(mate.h, mate.th, k);
    if (mate.car) { const a = Math.min(0.3, (now - MT.t) / 1000); MCAR.x += (MCAR.tx + MT.vx * a - MCAR.x) * k; MCAR.y += (MCAR.ty + MT.vy * a - MCAR.y) * k; MCAR.z += (MCAR.tz + MT.vz * a - MCAR.z) * k; MCAR.h = turn(MCAR.h, MCAR.th, k); }   // (0.67.0: ahead by his speed since his last message)
    const c = clipOf(clip) || clipOf('idle');
    P.on = true; P.x = P.rx = mate.x; P.y = mate.y; P.z = P.rz = mate.z; P.h = P.rh = mate.h; P.lean = lean;
    if (c) { P.clip = c; P.frame = Math.max(0, Math.min(c.n - 1, frame)); }
    const c2 = clip2 ? clipOf(clip2) : null;
    if (c2) { P.clip2 = c2; P.frame2 = Math.max(0, Math.min(c2.n - 1, frame2)); P.w2 = w2; } else { P.clip2 = null; P.w2 = 0; }
}
export function mateOff() { mate.on = mate.seen = mate.car = mate.paused = false; mate.net = 0; mate.seat = -1; mate.stars = 0; mate.fate = 0; dressed = false; if (mate.P) mate.P.on = false; }
// the name of a clip object (his own clips, to send): the people.json key, found once and kept on the clip
export function clipName(c) {
    if (!c) return '';
    if (c.nm !== undefined) return c.nm;
    const C = crowd.J && crowd.J.clips; if (C) for (const k in C) C[k].nm = k;
    return c.nm || '';
}
