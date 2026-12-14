// The sprung body (0.16.32, owner: "a lightweight, realistic suspension on top of the existing physics; heavier, smoother, more
// realistic, the driving feel kept"). What the cars already had: his car (src/sim/vehicle.js) is a rigid body on four ray-cast
// wheels with a spring and a damper each (rebound stiffer than bump, a bump stop), so its loads move between the wheels; the
// traffic and the police are moved along the streets (world.js placeCar) with no suspension at all, as if on rails.
//
// What this adds, without touching any force the car is driven by (its acceleration, steering, grip, collisions and crashes stay
// exactly as they were): the body drawn above the wheels as a sprung mass, three spring-damper modes per car (pitch, roll, heave)
// at a firm car's body frequency (~1.6 Hz) and damping (ζ ~ 0.42: one soft overshoot, then still). Each is pushed by what the
// chassis does: braking dives the nose, pulling away squats the tail, a bend rolls the body outward, a bump or a dip in the street
// heaves it (the vertical acceleration of the chassis, which for his car comes from the physics' own wheel springs on the drawn
// ground: no new ground queries; for traffic from the street heights it already follows). The wheels stay where the physics /
// the street puts them; only the body moves on them.
//
// Cost: a few multiplications per car per frame, state in typed arrays (no allocation), and only for cars within the middle
// level of detail (G.carL[1]); farther cars are drawn as before and their state starts again when they come near.
export const SUS = { on: true, w: 10, z: 0.42 };       // (dev: SK.SUS.on = false shows the cars without it)
const N = 6;                                            // per car: pitch, its speed, roll, its speed, heave, its speed
const P = 8;                                            // per car: last x, z, y, h, speed, vertical speed, its frames seen, (spare)
// traffic: a slot per index of world.cars.moving / police (fixed lists, records reused)
export const SLOTS = 48;
export const susMoving = { s: new Float64Array(SLOTS * N), p: new Float64Array(SLOTS * P) };
export const susPolice = { s: new Float64Array(SLOTS * N), p: new Float64Array(SLOTS * P) };
const DRV = new Float64Array(N), DP = new Float64Array(8);      // his car
export const OUT = new Float64Array(5);                         // the drawn rotation (qx, qy, qz, qw) and the heave (m, up)
// (0.24.0, owner: "too soft": 30 % firmer, w up by the root of 1.3 and every lean / 1.3)
// the targets per m/s² of acceleration (pitch / roll in radians, about 1.5° / 2° a g for his car, whose rigid body already
// pitches a little on its springs; 2° / 2.2° for traffic, which has nothing else; its accelerations clamped at 6 m/s²), and the heave per m/s² of vertical acceleration
const KP_D = 0.0027, KR_D = 0.0035, KH_D = 0.00215, KP_T = 0.0035, KR_T = 0.0038, KH_T = 0.0031, AT = 6;   // (AT: traffic's accelerations clamped: its speed is set, not driven, and steps)
const AMAX = 11, ANG = 0.075, HMAX = 0.05;              // (clamped: a crash's spike never folds the body)

function clamp(v, a) { return v > a ? a : v < -a ? -a : v === v ? v : 0; }   // (0.55.1: a NaN reads 0: it stayed in his car's springs and broke the first-person view)
// one step of the three spring-damper modes toward their targets (semi-implicit: stable at the frame steps used here)
function modes(S, o, tp, tr, th, dt) {
    const w2 = SUS.w * SUS.w, c = 2 * SUS.z * SUS.w;
    S[o + 1] += (w2 * (tp - S[o]) - c * S[o + 1]) * dt; S[o] = clamp(S[o] + S[o + 1] * dt, ANG);
    S[o + 3] += (w2 * (tr - S[o + 2]) - c * S[o + 3]) * dt; S[o + 2] = clamp(S[o + 2] + S[o + 3] * dt, ANG);
    S[o + 5] += (w2 * (th - S[o + 4]) - c * S[o + 5]) * dt; S[o + 4] = clamp(S[o + 4] + S[o + 5] * dt, HMAX);
}
// q (ax, ay, az, aw) x pitch about the car's x (left) x roll about its z (forward) -> OUT[0..3]
function compose(ax, ay, az, aw, pitch, roll) {
    const sp = Math.sin(pitch * 0.5), cp = Math.cos(pitch * 0.5), sr = Math.sin(roll * 0.5), cr = Math.cos(roll * 0.5);
    const bx = sp * cr, by = -sp * sr, bz = cp * sr, bw = cp * cr;
    OUT[0] = aw * bx + ax * bw + ay * bz - az * by; OUT[1] = aw * by - ax * bz + ay * bw + az * bx;
    OUT[2] = aw * bz + ax * by - ay * bx + az * bw; OUT[3] = aw * bw - ax * bx - ay * by - az * bz;
}
// (stepped in the fixed 60 Hz update with the game's own time, so a slow frame or Focus' slow motion never fakes an acceleration;
// drawing only reads the state)
// traffic / police: every car of the list within r of (ex, ez) steps its modes; the others start again when they come near
export function susStepTraffic(list, T, dt, ex, ez, r) {
    const S = T.s, p = T.p, r2 = r * r, n = list.length < SLOTS ? list.length : SLOTS;
    for (let i = 0; i < n; i++) {
        const c = list[i], q = i * P, o = i * N;
        const ox = c.x - ex, oz = c.z - ez;
        if (!SUS.on || dt <= 0 || c.si === 4 || c.si === 5 || c.si === 14 || ox * ox + oz * oz > r2) { p[q + 6] = 0; continue; }
        const dx = c.x - p[q], dz = c.z - p[q + 1], dy = c.y - p[q + 2];
        if (p[q + 6] < 1 || dx * dx + dz * dz > 25) {            // first seen, or moved on to another street (a reused record): settle
            p[q] = c.x; p[q + 1] = c.z; p[q + 2] = c.y; p[q + 3] = c.h; p[q + 4] = 0; p[q + 5] = 0; p[q + 6] = 1;
            for (let k = 0; k < N; k++) S[o + k] = 0;
            continue;
        }
        const fx = Math.sin(c.h), fz = Math.cos(c.h);
        const vf = (dx * fx + dz * fz) / dt, vy = dy / dt;        // its speed along itself, its vertical speed
        let dh = c.h - p[q + 3]; if (dh > Math.PI) dh -= 2 * Math.PI; else if (dh < -Math.PI) dh += 2 * Math.PI;
        const first = p[q + 6] < 2;
        const aL = first ? 0 : clamp((vf - p[q + 4]) / dt, AT), aT = clamp(vf * dh / dt, AT), aV = first ? 0 : clamp((vy - p[q + 5]) / dt, 25);
        p[q] = c.x; p[q + 1] = c.z; p[q + 2] = c.y; p[q + 3] = c.h; p[q + 4] = vf; p[q + 5] = vy; p[q + 6] = 2;
        // (turning left = the heading growing here; the body leans out to the right: roll < 0 about forward)
        modes(S, o, -KP_T * aL, -KR_T * aT, -KH_T * aV, dt);
    }
}
// the car at index i of a list, drawn -> OUT: its rotation (yaw x the modes) and heave
export function susTraffic(T, i, c) {
    const sy = Math.sin(c.h * 0.5), cy = Math.cos(c.h * 0.5);
    if (!SUS.on || i >= SLOTS || T.p[i * P + 6] < 1) { OUT[0] = 0; OUT[1] = sy; OUT[2] = 0; OUT[3] = cy; OUT[4] = 0; return; }
    const o = i * N; compose(0, sy, 0, cy, T.s[o], T.s[o + 2]); OUT[4] = T.s[o + 4];
}
// his car, each fixed step: the physics' velocities (world) along its own axes
export function susStepDriven(v, dt) {
    if (!SUS.on || dt <= 0) return;
    if (DP[6] < 1) { DP[0] = v.vx; DP[1] = v.vy; DP[2] = v.vz; DP[6] = 1; for (let k = 0; k < N; k++) DRV[k] = 0; return; }
    const R = v.R, ax = (v.vx - DP[0]) / dt, ay = (v.vy - DP[1]) / dt, az = (v.vz - DP[2]) / dt;
    DP[0] = v.vx; DP[1] = v.vy; DP[2] = v.vz;
    const aL = clamp(ax * R[6] + ay * R[7] + az * R[8], AMAX);             // along its forward (column z)
    const aT = clamp(ax * R[0] + ay * R[1] + az * R[2], AMAX);             // along its left (column x)
    const aV = clamp(ax * R[3] + ay * R[4] + az * R[5], 25);               // along its up: the bumps the wheel springs passed on
    const air = v.grounded === 0;
    modes(DRV, 0, air ? 0 : -KP_D * aL, air ? 0 : KR_D * aT, air ? 0 : -KH_D * aV, dt);
}
// his car drawn -> OUT: the physics' rotation x the modes, and the heave along its up
export function susDriven(v) {
    if (!SUS.on || DP[6] < 1) { OUT[0] = v.qx; OUT[1] = v.qy; OUT[2] = v.qz; OUT[3] = v.qw; OUT[4] = 0; return; }
    compose(v.qx, v.qy, v.qz, v.qw, DRV[0], DRV[2]); OUT[4] = DRV[4];
}
export function susOff() { DP[6] = 0; }
export function susReset() { DP[6] = 0; for (let i = 0; i < SLOTS; i++) { susMoving.p[i * P + 6] = 0; susPolice.p[i * P + 6] = 0; } }
// (dev / checks) his car's modes now: pitch, roll (rad), heave (m)
export function susNow() { return [DRV[0], DRV[2], DRV[4]]; }
