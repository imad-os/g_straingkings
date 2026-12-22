// (0.74.0, docs/XBOX_TV_PLAN.md step 3) every change of pose faded. The people of the street, the officers, the hero: whoever plays
// a clip that does not follow from the one before (walking -> talking, standing -> the gun up, up from the ground -> walking) no
// longer jumps from one to the other in a single frame. One place for everyone, once per drawn frame, after the steps: nobody
// who sets P.clip has to think of it. No allocation.
//   the street (cheap, on the chip): the clip left is blended in as the instance's second clip while it fades (P.ec, P.ef, P.e)
//   the hero and mission people near him: the pose itself is kept (a snapshot, SN of them) and mixed with whatever is played now,
//   which may itself be a mix of two clips (walk + run) or have an arm layer on top (a gun, his phone); drawn as a live pose
import { crowd, footFrame, phaseOf } from './people.js';
import { boneMatrix, SNAPS, gunUp, shooting } from './weapons.js';

const NB = 22, SN = SNAPS.length, OWNER = new Array(SN).fill(null), T = new Float32Array(12);
export const EASE = { on: true, n: 0, snaps: 0, t: 0, tap: null };    // (dev / checks: off = as before; how many fades were started; the time it covered; tap(): everyone as this frame draws them, called by src/main.js livePoses: tests/moves.mjs)
// how long a fade into a clip takes (s): a blow, a shot, a jump start at once; the rest 0.2
const QUICK = { hit: 0.07, hitHead: 0.07, die: 0.09, knockback: 0.12, jab: 0.08, cross: 0.08, power: 0.08, kick: 0.08, round: 0.08, mma: 0.08, snap: 0.08, swing: 0.1, lunge: 0.1, shoot: 0.06, roll: 0.08, jumpStart: 0.12, jumpLoop: 0.15, jumpLand: 0.13, aim: 0.13 };
let ready = false, IDLE = null;
function setup() {
    if (!crowd.J || !crowd.J.clips) return false;
    const C = crowd.J.clips; for (const k in C) C[k].ez = QUICK[k] || 0.2;
    IDLE = C.idle; return true;
}
export function easeFree(P) { if (P.es >= 0) { if (OWNER[P.es] === P) OWNER[P.es] = null; P.es = -1; } P.e = 0; P.ec = null; }
// the pose of the frame before, as it was drawn, into its snapshot
function snapshot(P, k, had) {
    const S = SNAPS[k], h = P.e * P.e * (3 - 2 * P.e);
    for (let b = 0; b < NB; b++) {
        const o = b * 12;
        if (had) for (let i = 0; i < 12; i++) T[i] = S[o + i];
        boneMatrix(P.pc, P.pf, P.body, b, S, o);
        if (P.pc2 && P.pw > 0.001) { boneMatrix(P.pc2, P.pf2, P.body, b, TB, 0); for (let i = 0; i < 12; i++) S[o + i] += (TB[i] - S[o + i]) * P.pw; }
        if (had) for (let i = 0; i < 12; i++) S[o + i] += (T[i] - S[o + i]) * h;
    }
}
const TB = new Float32Array(12), ST = new Float32Array(1);           // (ST: this frame's time: a number argument per person would be boxed)
function slotFor(P) { if (P.es >= 0) return P.es; for (let k = 0; k < SN; k++) if (!OWNER[k]) { OWNER[k] = P; P.es = k; return k; } return -1; }
function one(P, near, pool) {
    if (!P.on || !P.clip) { if (P.e > 0 || P.es >= 0) easeFree(P); P.pc = null; return; }
    if (P.rag >= 0) { if (P.e > 0 || P.es >= 0) easeFree(P); P.pc = IDLE; P.pf = 0; P.pc2 = null; P.pw = 0; P.px = P.rx; P.pz = P.rz; return; }   // (a ragdoll gets up into the standing pose: faded from there)
    const dt = ST[0], c = P.clip, c2 = P.w2 > 0.001 ? P.clip2 : null;
    if (P.e > 0) {
        P.e -= dt / P.ed;
        if (P.e <= 0) easeFree(P);
        else if (P.ec) { if (P.ec.loop) { P.ef += dt * 30; while (P.ef >= P.ec.n) P.ef -= P.ec.n; } else if ((P.ef += dt * 30) > P.ec.n - 1.01) P.ef = P.ec.n - 1.01; }
    }
    if (P.pc && EASE.on) {
        const two = P.pc2 && P.pw > 0.5, D = two ? P.pc2 : P.pc, dw = P.pc2 ? (two ? P.pw : 1 - P.pw) : 1;   // the clip that showed most, and how much of it shows now
        const nw = (c === D ? (c2 ? 1 - P.w2 : 1) : 0) + (c2 === D ? P.w2 : 0);
        const cut = nw < dw - 0.3 || (D === c && !c.loop && P.frame < P.pf - 4);
        if (cut) {
            const dx = P.rx - P.px, dz = P.rz - P.pz, far = Math.max(1.5, 40 * dt);
            if (dx * dx + dz * dz < far * far) {                     // (moved to another place: nothing to fade from)
                EASE.n++;
                if (pool && c.foot && D.foot && !c2) P.frame = footFrame(c, P.body, phaseOf(D, P.body, two ? P.pf2 : P.pf));   // (one walk to another: the same foot forward)
                const was = P.es, k = near ? slotFor(P) : -1;
                if (k >= 0) { snapshot(P, k, was >= 0 && P.e > 0); P.ec = null; P.e = 1; P.ed = c.ez; EASE.snaps++; }
                else if (P.ec && P.e > 0.5) { }                       // (changed again at once: still mostly the first pose)
                else { P.ec = D; P.ef = two ? P.pf2 : P.pf; P.e = 1; P.ed = c.ez; }
            } else easeFree(P);
        }
    }
    P.pc = c; P.pf = P.frame; P.pc2 = c2; P.pf2 = P.frame2; P.pw = c2 ? P.w2 : 0; P.px = P.rx; P.pz = P.rz;
}
// a gun raised or lowered (src/world/weapons.js holdPose): up in 0.15 s, at once when he fires, down in 0.2 s
function gun(P) {
    const dt = ST[0], up = gunUp(P);
    P.aimK = !EASE.on ? (up ? 1 : 0) : up ? Math.min(1, P.aimK + dt / (shooting(P) ? 0.05 : 0.15)) : Math.max(0, P.aimK - dt / 0.2);
    if (P.held >= 0) P.holdK = EASE.on ? Math.min(1, P.holdK + dt / 0.18) : 1;
}
// a fade from a whole pose given (src/main.js: the gun he held, put away), over `sec` s
export function easeFrom(P, M, sec) {
    if (!EASE.on) return; const k = slotFor(P); if (k < 0) return;
    const S = SNAPS[k]; for (let i = 0; i < NB * 12; i++) S[i] = M[i];
    P.ec = null; P.e = 1; P.ed = sec;
}
// once per drawn frame, with the time its steps covered (0: nothing moved)
export function easeStep(dt, eyeX, eyeZ) {
    if (dt <= 0 || !crowd.ready) return;
    if (!ready) { ready = setup(); if (!ready) return; }
    ST[0] = dt; EASE.t += dt;
    const X = crowd.extra;
    for (let i = 0; i < X.length; i++) { const P = X[i], dx = P.rx - eyeX, dz = P.rz - eyeZ; one(P, P.hero || dx * dx + dz * dz < 900, false); if (P.on && P.clip) gun(P); }
    for (let i = 0; i < crowd.active; i++) one(crowd.list[i], false, true);
}
// those fading from a snapshot and without a live pose of their own: drawn as one (src/main.js livePoses)
export function easeOwner(k) { const P = OWNER[k]; return P && P.on && P.e > 0 && P.live < 0 && P.rag < 0 ? P : null; }
