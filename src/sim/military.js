// (0.26.0, owner 2026-12-07) The soldiers of the two military bases (src/world/bases.js) and the helicopter there. Guards
// stand at the gate and walk their rounds; seen inside the walls he fills the "Seen" meter, then the alarm: they open fire and
// he is wanted. A uniform (the story's disguise) passes unless a soldier is right beside him. Taking the helicopter off the
// ground raises the alarm. The helicopter exists only at a base: left elsewhere, it is gone once he is far from it.
import { agents, spawnAgent, dressAgent, setHostile, freeAgent, walkAgent } from './agents.js';
import { chop, putChopper } from './chopper.js';
import { plane, putPlane } from './flight.js';
import { BASES, inBase } from '../world/bases.js';
import { sightBlocked, heightAt } from '../world/world.js';

export const mil = { base: -1, alarm: false, seen: 0, inside: false, msg: '', meter: false, away: false, hold: false, warnT: 0, n: 0 };
const LOOK = [86, 96, 58, 74, 82, 50, 28, 24, 20, 0, 2];
const LOOK_AIR = [34, 46, 76, 30, 36, 56, 20, 20, 22, 0, 2];       // (the airport's security: dark blue)
// per base: [x, z, facing, weapon] a post at the gate, or [x, z, x2, z2, weapon] a round (all from the base's centre)
const POSTS = {
    air: [[-3.5, -39, Math.PI, 6], [3.5, -39, Math.PI, 6], [-14, -28, -14, 12, 3], [-30, 12, -2, 12, 3], [23, 24, 23, 6, 6], [20, -2, 44, -2, 3], [-6, 34, 34, 34, 3], [49, -2, 49, 22, 3], [4, -22, 4, 0, 6]],
    navy: [[-35, -3.5, -Math.PI / 2, 6], [-35, 3.5, -Math.PI / 2, 6], [-24, -20, -2, -20, 3], [-24, 20, -2, 20, 3], [4, -8, 4, 11, 6], [11, -8, 11, 10, 3], [35, -18, 35, 18, 3], [-18, -6, -18, 12, 3]],
    airport: [[67, -3.5, Math.PI / 2, 6], [67, 3.5, Math.PI / 2, 6], [-22, -22, 30, -22, 3], [-52, 20, -8, 20, 6], [30, 18, 30, -14, 3], [48, 14, 22, 14, 3], [-62, -36, -62, -18, 6], [-62, 20, -62, 38, 3], [-20, -12, -46, -12, 6], [10, 4, 54, 4, 3]]
};
function spawnGuards(i) {
    const B = BASES[i], L = POSTS[B.id]; mil.n = 0;
    for (let k = 0; k < L.length; k++) {
        const P = L[k], round = P.length === 5, x = B.x + P[0], z = B.z + P[1];
        const A = spawnAgent(1, P[P.length - 1], x, z, round ? 0 : P[2]); if (!A) continue;
        A.tag = 'mil'; A.accK = 0.55; A.dmgK = 0.55; A.P.hp = 90; A.post = k; A.leg = 0; A.patT = Math.random() * 4; A.mode = 4;
        dressAgent(A, B.id === 'airport' ? LOOK_AIR : LOOK); mil.n++;
    }
    mil.base = i; mil.alarm = false; mil.seen = 0;
}
export function clearGuards() {
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === 'mil') freeAgent(A); }
    mil.base = -1; mil.alarm = false; mil.seen = 0; mil.n = 0; mil.inside = false;
}
export function milAlarm(wanted) {
    if (mil.alarm || mil.base < 0) return;
    mil.alarm = true; mil.seen = 1; mil.msg = BASES[mil.base].id === 'airport' ? 'air_alarm' : 'mil_alarm';
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === 'mil' && A.P.hp > 0) setHostile(A, true); }
    if (wanted) wanted(3);
}
export function baseNear(x, z, r) { for (let i = 0; i < BASES.length; i++) if (Math.hypot(BASES[i].x - x, BASES[i].z - z) < r) return i; return -1; }
export function padOf(i, out) { const B = BASES[i]; out[0] = B.x + B.pad[0]; out[1] = B.z + B.pad[1]; return out; }
const PAD = [0, 0];
// the helicopter on a base's pad, its nose to the gate
export function parkAtBase(i) { const B = BASES[i]; if (B.park) { putPlane(plane, B.x + B.park[0], B.z + B.park[1], -Math.PI / 2); return; } padOf(i, PAD); putChopper(PAD[0], PAD[1], B.gate === 'n' ? Math.PI : -Math.PI / 2); }
// the airport's Cessna, as the helicopter: waiting on the apron when he comes, gone if left elsewhere and he is far
function planeHome(x, z) {
    const B = BASES[2], px = B.x + B.park[0], pz = B.z + B.park[1];
    if (plane.on && Math.hypot(plane.x - x, plane.z - z) < 320) return;
    if (Math.hypot(B.x - x, B.z - z) < 260) { if (!plane.on || plane.wreck || Math.hypot(plane.x - px, plane.z - pz) > 3) parkAtBase(2); }
    else if (plane.on && Math.hypot(plane.x - px, plane.z - pz) > 3) plane.on = false;
}

// one fixed step. x, z: where he is; flying: at the helicopter's stick; disg: in uniform; indoors: in a room; wanted(l); auth: an
// officer on one of the commissioner's cases (0.56.0): let in, the aircraft his to fly, never challenged (shooting a guard still is)
export function militaryStep(dt, x, y, z, flying, disg, indoors, wanted, auth) {
    if (indoors) return;
    if (mil.warnT > 0) mil.warnT -= dt;
    // the guards come when he is near, go when he is far (never in sight: 170 m out, gone past 240 m)
    if (mil.base >= 0) { const B = BASES[mil.base]; if (Math.hypot(B.x - x, B.z - z) > 240) clearGuards(); }
    if (mil.base < 0) { const i = baseNear(x, z, 170); if (i >= 0) spawnGuards(i); }
    // the helicopter: only at a base (a mission may hold it elsewhere: mil.hold)
    if (!flying && !mil.hold) planeHome(x, z);
    if (!flying && !mil.hold) {
        const far = !chop.on || Math.hypot(chop.x - x, chop.z - z) > 260;
        if (far) {
            const i = baseNear(x, z, 150);
            if (i >= 0 && BASES[i].pad) { padOf(i, PAD); if (!chop.on || Math.hypot(chop.x - PAD[0], chop.z - PAD[1]) > 3) parkAtBase(i); }
            else if (chop.on) { padOf(0, PAD); const a = Math.hypot(chop.x - PAD[0], chop.z - PAD[1]); padOf(1, PAD); if (a > 3 && Math.hypot(chop.x - PAD[0], chop.z - PAD[1]) > 3) chop.on = false; }
        }
    }
    if (mil.base < 0) { mil.meter = false; return; }
    const B = BASES[mil.base];
    mil.inside = inBase(B, x, z, -0.3) && !flying && !auth;
    if (!mil.inside && !mil.alarm && mil.warnT <= 0 && !flying && !auth && inBase(B, x, z, 14)) { mil.msg = disg ? '' : B.id === 'airport' ? 'air_zone' : 'mil_zone'; mil.warnT = 25; }
    // taken off with it from inside the base
    if (flying && !auth && !mil.alarm && inBase(B, x, z, 30) && (y - heightAt(x, z) > 5 || (B.park && plane.flying && plane.v > 7))) milAlarm(wanted);
    let rate = 0;
    const L = agents.list;
    for (let i = 0; i < L.length; i++) {
        const A = L[i]; if (!A.on || A.tag !== 'mil') continue;
        if (A.P.hp <= 0 || A.hostile) { if (!mil.alarm) milAlarm(wanted); continue; }
        // the round: at the end of a leg a look about, then back
        const P = POSTS[B.id][A.post];
        if (P && P.length === 5 && A.mode === 4 && (A.patT -= dt) <= 0) { A.leg ^= 1; walkAgent(A, B.x + P[A.leg ? 2 : 0], B.z + P[A.leg ? 3 : 1], 1.15); A.patT = 2 + Math.random() * 3; }
        else if (P && P.length === 4 && A.mode === 4) A.h = P[2];
        if (mil.alarm || !mil.inside) continue;
        const dx = x - A.x, dz = z - A.z, d = Math.sqrt(dx * dx + dz * dz); if (d > 22) continue;
        const close = disg ? 2.2 : 3;
        if (d > close && (disg || (dx * Math.sin(A.h) + dz * Math.cos(A.h)) / (d || 1) < 0.45)) continue;
        if (sightBlocked(A.x, A.y + 1.6, A.z, x, y + 1.2, z)) continue;
        rate = Math.max(rate, d < close ? (disg ? 0.45 : 1.5) : 1.15 - d / 24);   // (in uniform: over 2 s right beside him)
    }
    if (!mil.alarm) {
        mil.seen = Math.max(0, Math.min(1, mil.seen + (rate > 0 ? rate * dt : -0.3 * dt)));
        if (mil.seen >= 1) milAlarm(wanted);
    }
    mil.meter = !mil.alarm && mil.seen > 0.02;
}
