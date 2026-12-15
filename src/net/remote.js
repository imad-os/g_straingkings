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
    car: false, P: null,
    t: 0                            // when his last message came (performance.now)
};
// his car: the fields src/main.js fillCars reads from a car record
export const MCAR = { x: 0, y: 0, z: 0, h: 0, si: 0, c: new Float32Array(4), lights: 0, bk: 0, hp: 100, dk: 0, lean: 0, own: 0, mdl: 0, patrol: false, tx: 0, ty: 0, tz: 0, th: 0, seat: 0 };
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
    clip = m[5]; frame = m[6]; clip2 = m[7] || ''; frame2 = m[8]; w2 = m[9]; lean = m[10]; mate.w = m[11] | 0; mate.aim = !!m[12]; mate.hp = m[13];
    const c = m[14];
    mate.car = c !== 0;
    if (mate.car) {
        const was = MCAR.si; MCAR.si = (c[0] | 0) % 100; MCAR.mdl = ((c[0] | 0) / 100) | 0; MCAR.tx = c[1]; MCAR.ty = c[2]; MCAR.tz = c[3]; MCAR.th = c[4]; MCAR.c[0] = c[5]; MCAR.c[1] = c[6]; MCAR.c[2] = c[7]; MCAR.seat = c[8] | 0;
        if (first || was !== MCAR.si || Math.abs(MCAR.x - MCAR.tx) + Math.abs(MCAR.z - MCAR.tz) > 12) { MCAR.x = MCAR.tx; MCAR.y = MCAR.ty; MCAR.z = MCAR.tz; MCAR.h = MCAR.th; }
    }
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
    if (mate.car) { MCAR.x += (MCAR.tx - MCAR.x) * k; MCAR.y += (MCAR.ty - MCAR.y) * k; MCAR.z += (MCAR.tz - MCAR.z) * k; MCAR.h = turn(MCAR.h, MCAR.th, k); }
    const c = clipOf(clip) || clipOf('idle');
    P.on = true; P.x = P.rx = mate.x; P.y = mate.y; P.z = P.rz = mate.z; P.h = P.rh = mate.h; P.lean = lean;
    if (c) { P.clip = c; P.frame = Math.max(0, Math.min(c.n - 1, frame)); }
    const c2 = clip2 ? clipOf(clip2) : null;
    if (c2) { P.clip2 = c2; P.frame2 = Math.max(0, Math.min(c2.n - 1, frame2)); P.w2 = w2; } else { P.clip2 = null; P.w2 = 0; }
}
export function mateOff() { mate.on = mate.seen = mate.car = false; dressed = false; if (mate.P) mate.P.on = false; }
// the name of a clip object (his own clips, to send): the people.json key, found once and kept on the clip
export function clipName(c) {
    if (!c) return '';
    if (c.nm !== undefined) return c.nm;
    const C = crowd.J && crowd.J.clips; if (C) for (const k in C) C[k].nm = k;
    return c.nm || '';
}
