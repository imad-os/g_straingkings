// People hit by vehicles (0.9.2, owner 2026-11-30: "vehicle-pedestrian collisions like GTA 6 / BeamNG: physical, not one
// canned animation"). A hybrid of animation and physics:
//  - ordinary walking stays the baked clips (src/world/people.js);
//  - a vehicle reaching someone starts a RAGDOLL from his pose as drawn at that instant (no snap): 17 points (pelvis, chest,
//    head, shoulders, elbows, hands, hips, knees, ankles, toes) joined by fixed lengths (bones and a braced torso), knees and
//    elbows that only bend one way, a neck that does not fold; Verlet integration at 120 Hz (two steps per game step), gravity,
//    the ground (the street surface: friction, a little bounce, so a body slides, rolls and stops), the walls (it stops
//    against them), and every VEHICLE near it as its real profile (bumper, bonnet, windscreen, roof, rear deck, from
//    src/world/car.js STYLES): the bumper takes the legs, the body folds onto the bonnet, the head finds the windscreen, a fast
//    car throws it over the roof or ahead, a reversing car pushes with its rear, a sliding car with its side. The person's mass
//    pushes back on his car (it loses a little speed, turns a little). Nothing is scripted: the speed, the angle, the point of
//    contact, the person's own motion and turn decide what happens;
//  - the 22 bones of the skeleton follow the points (each bone turned by the rotation of its segment since the start, so the
//    mesh never stretches), written into a live row of the animation texture (src/world/people.js uploadLive), as the guns are;
//  - a body that comes to rest SLEEPS (no physics) until something touches it again; a vehicle touching it wakes it (a second
//    hit continues from where it is, nothing resets);
//  - then: dead (lies there; a hard hit), or GETS UP: the bones turned smoothly (quaternions) from the body as it lies into the
//    first pose of the way up that fits (on his back: the fall clip played backwards; face down: a crouch, pushing up), then
//    away, LIMPING after a harder hit (a slower, uneven walk, the body dipping on each step);
//  - a very low-speed touch is no ragdoll: a stumble, a step back, pushed aside;
//  - a body flying into someone standing knocks him down too (a second ragdoll, sharing the momentum).
// Budget (Samsung TV, src/main.js): at most RAG_MAX ragdolls (the farthest / oldest at rest give their place; a new hit far
// from the camera uses the old clip reaction), physics only near the camera (two steps a game step within 60 m, one beyond,
// none once asleep), every array made once, no allocation per frame.
import { crowd, clipOf, alarm, flee } from '../world/people.js';
import { world, footAt, insideBuilding } from '../world/world.js';
import { boneMatrix, boneNow } from '../world/weapons.js';
import { STYLES } from '../world/car.js';
import { sphereVisible } from '../engine/math.js';
// the camera's view planes this frame (main.js setRagView): a body out of sight can give its place
export const VIEW = { planes: null };

export const RAG_MAX = 8;
const NPT = 17, NB = 22;
// the points: the bone whose joint it is (or, for the head, a point up from the neck's joint), its radius (m) and mass (kg)
const PT_BONE = [0, 3, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 18, 19, 20, 17, 21];
const PT_R = [0.13, 0.13, 0.11, 0.06, 0.05, 0.05, 0.06, 0.05, 0.05, 0.08, 0.06, 0.06, 0.08, 0.06, 0.06, 0.04, 0.04];
const PT_M = [14, 16, 5, 2.4, 1.7, 0.6, 2.4, 1.7, 0.6, 5, 3.5, 1.2, 5, 3.5, 1.2, 0.3, 0.3];
const PT_W = new Float32Array(NPT); for (let i = 0; i < NPT; i++) PT_W[i] = 1 / PT_M[i];
// lengths kept (a, b, stiffness): the limbs, the torso braced (a box: hips, shoulders, chest, pelvis), the head on the shoulders
const LINKS = [
    [0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 6, 1], [3, 6, 1], [3, 4, 1], [4, 5, 1], [6, 7, 1], [7, 8, 1],
    [0, 9, 1], [0, 12, 1], [9, 12, 1], [9, 10, 1], [10, 11, 1], [12, 13, 1], [13, 14, 1], [11, 15, 1], [14, 16, 1],
    [3, 0, 1], [6, 0, 1], [9, 1, 1], [12, 1, 1], [3, 9, 0.6], [6, 12, 0.6], [2, 3, 0.5], [2, 6, 0.5], [10, 15, 0.8], [13, 16, 0.8]
];
const NL = LINKS.length;
// each bone: [anchor point, direction from, direction to, side from, side to (0: the twist from the reference below)]
// reference for the limbs' twist: 1 the torso's up, 2 the pelvis' forward, 3 the upper limb's direction
const BF = [
    [0, 0, 1, 9, 12, 0], [0, 0, 1, 9, 12, 0], [1, 0, 1, 3, 6, 0], [1, 0, 1, 3, 6, 0], [1, 1, 2, 3, 6, 0], [1, 1, 2, 3, 6, 0],
    [1, 0, 1, 3, 6, 0], [3, 3, 4, -1, -1, 1], [4, 4, 5, -1, -1, 3], [4, 4, 5, -1, -1, 3],
    [1, 0, 1, 3, 6, 0], [6, 6, 7, -1, -1, 1], [7, 7, 8, -1, -1, 3], [7, 7, 8, -1, -1, 3],
    [9, 9, 10, -1, -1, 2], [10, 10, 11, -1, -1, 2], [11, 11, 15, -1, -1, 2], [11, 11, 15, -1, -1, 2],
    [12, 12, 13, -1, -1, 2], [13, 13, 14, -1, -1, 2], [14, 14, 16, -1, -1, 2], [14, 14, 16, -1, -1, 2]
];
const BF_UP = [-1, -1, -1, -1, -1, -1, -1, 3, 3, 3, -1, 6, 6, 6, 9, 9, 10, 10, 12, 12, 13, 13];   // (3: the upper limb's anchor)

// ---------------------------------------------------------------- the pool (every array made once)
const S = [];
for (let i = 0; i < RAG_MAX; i++) S.push({
    i, on: false, P: null, st: 0, t: 0, still: 0, sev: 0, dead: false, far: false, wake: 0, src: 0,
    x: new Float32Array(NPT * 3), p: new Float32Array(NPT * 3), g: new Float32Array(NPT), L: new Float32Array(NL),
    F0: new Float32Array(NB * 9), W0: new Float32Array(NB * 12), A0: new Float32Array(NB * 3),
    M: new Float32Array(NB * 12), Q0: new Float32Array(NB * 4), J0: new Float32Array(NB * 3), S0: new Float32Array(NB),
    rh: 0, sc: 1, gx: 0, gz: 0, maxH: 0, stretch: 0, jump: 0, top: 0, sx: 0, sz: 0, dist: 0, lx: 0, lz: 0, up: 0, upDur: 0, upClip: null, upFrom: 0, upTo: 0, upRh: 0, hasM: false, ax: 0, ay: 0, az: 0
});
// st: 1 flying (physics), 2 at rest (asleep), 3 getting up (bones turned from the rest pose into the clip), 0 free
export const rag = { list: S, n: 0, ms: 0, wakes: 0, hits: 0, steps: 0, pts: 0, last: '', staggers: 0, secondary: 0 };
const ST_FLY = 1, ST_REST = 2, ST_UP = 3;

// scratch (no allocation in the steps)
const MB = new Float32Array(12), T9 = new Float32Array(9), U9 = new Float32Array(9), V3 = new Float32Array(12), Q4 = new Float32Array(8);
let DIE = null, COWER = null, HIT = null, WALK = null, IDLE = null, DIE_UP = 1, DIE_HEAD = 0, DIE_PX = 0, DIE_PZ = 0, ready = false;

function setup() {
    if (!crowd.J || !crowd.J.rest || !crowd.animI) return false;
    DIE = clipOf('die'); COWER = clipOf('cower'); HIT = clipOf('hit'); WALK = clipOf('walk'); IDLE = clipOf('idle');
    if (!DIE || !COWER || !HIT) return false;
    // the fall clip's last frame: on his back or face down? (the chest's forward against the world's up)
    boneMatrix(DIE, DIE.n - 1, 0, 3, MB, 0);
    DIE_UP = MB[6] > 0 ? 1 : -1;                                     // (the chest bone's z column: up = on his back)
    // where its head lies from its pelvis (model space), and the pelvis itself: the getting up starts from there
    const r0 = crowd.J.rest[0][0], r5 = crowd.J.rest[0][5];
    boneMatrix(DIE, DIE.n - 1, 0, 0, MB, 0); const px = MB[0] * r0[0] + MB[1] * r0[1] + MB[2] * r0[2] + MB[3], pz = MB[8] * r0[0] + MB[9] * r0[1] + MB[10] * r0[2] + MB[11];
    boneMatrix(DIE, DIE.n - 1, 0, 5, V3, 0); const hx = V3[0] * r5[0] + V3[1] * r5[1] + V3[2] * r5[2] + V3[3], hz = V3[8] * r5[0] + V3[9] * r5[1] + V3[10] * r5[2] + V3[11];
    DIE_HEAD = Math.atan2(hx - px, hz - pz); DIE_PX = px; DIE_PZ = pz;
    return true;
}

// ---------------------------------------------------------------- the vehicles a body can meet
// one record per vehicle considered this step: position of its footprint's centre on the ground, its frame (forward, right),
// velocity, turn rate, profile, the Vehicle itself (the player's: pushed back) or null
const CARS = []; for (let i = 0; i < 6; i++) CARS.push({ x: 0, y: 0, z: 0, fx: 0, fz: 1, vx: 0, vz: 0, wy: 0, hl: 2, hw: 0.9, prof: null, veh: null, cg: 0.5, R: null, py: 0 });
let nCars = 0;
const PROF = {};                                                     // per style: [half length, half width, then the profile]
export function profileOf(style) {
    let p = PROF[style]; if (p) return p;
    const s = STYLES[style === 'taxi' || style === 'c3' ? 'hatch' : style];
    if (!s) p = { hl: style === 'pmoto' ? 1.12 : style === 'moto' ? 1.02 : 0.92, hw: 0.36, nose: 0.75, hood: 0.85, zh: 0.3, zf: 0, zr: -0.2, zt: -0.6, H: 1.05, deck: 0.8, bike: true };
    else p = { hl: s.L / 2, hw: s.W / 2, nose: s.hood * (s.bus || s.flat ? 1 : 0.82), hood: s.hood, zh: s.zh, zf: s.zf, zr: s.zr, zt: s.zt, H: s.H, deck: s.deck, bike: false };
    PROF[style] = p; return p;
}
// the body's height above the ground at z along it (m), and its slope (dh / dz)
function bodyH(p, z, out) {
    let h, sl = 0;
    const nz = p.hl - 0.4;
    if (z > nz) { const t = (z - nz) / 0.4; h = p.hood + (p.nose - p.hood) * t; sl = (p.nose - p.hood) / 0.4; }
    else if (z > p.zh) h = p.hood;
    else if (z > p.zf) { const t = (p.zh - z) / Math.max(0.1, p.zh - p.zf); h = p.hood + (p.H - p.hood) * t; sl = -(p.H - p.hood) / Math.max(0.1, p.zh - p.zf); }
    else if (z > p.zr) h = p.H;
    else if (z > p.zt) { const t = (p.zr - z) / Math.max(0.1, p.zr - p.zt); h = p.H + (p.deck - p.H) * t; sl = (p.H - p.deck) / Math.max(0.1, p.zr - p.zt); }
    else h = p.deck;
    out[0] = h; out[1] = sl;
}
const BH = new Float32Array(2);
// the vehicles within reach of (x, z): his own (drive), then the nearest of the traffic, the police and the parked cars
export function gatherCars(x, z, pcar) {
    nCars = 0;
    if (pcar && pcar.veh) {
        const v = pcar.veh, c = CARS[nCars++], R = v.R, p = profileOf(pcar.style);
        c.prof = p; c.veh = v; c.R = R; c.cg = pcar.cg;
        c.fx = R[6]; c.fz = R[8]; const l = Math.sqrt(c.fx * c.fx + c.fz * c.fz) || 1; c.fx /= l; c.fz /= l;
        c.x = v.px; c.z = v.pz; c.y = v.py - pcar.cg; c.vx = v.vx; c.vz = v.vz; c.wy = v.wy || 0; c.hl = p.hl; c.hw = p.hw;
    }
    const C = world.cars; if (!C) return;
    for (let L = 0; L < 3; L++) {
        const A = L === 0 ? C.moving : L === 1 ? C.police : C.parked; if (!A) continue;
        for (let i = 0; i < A.length && nCars < CARS.length; i++) {
            const m = A[i]; if (L === 1 && !m.on) continue;
            const dx = m.x - x, dz = m.z - z; if (dx * dx + dz * dz > 49) continue;
            const c = CARS[nCars++], p = profileOf(m.style), s = L === 2 ? 0 : m.v || 0;
            c.prof = p; c.veh = null; c.R = null; c.fx = Math.sin(m.h); c.fz = Math.cos(m.h);
            c.x = m.x; c.z = m.z; c.y = m.y; c.vx = c.fx * s; c.vz = c.fz * s; c.wy = 0; c.hl = p.hl; c.hw = p.hw;
        }
    }
}

// ---------------------------------------------------------------- starting
// P: the person (crowd or a fighter's), its model pose now: its live pose (if it has one this frame) or its clip(s).
// vx, vy, vz: the velocity the body starts with (its own walking); sev: the impact's speed (m/s)
function startOn(P, slotPref) {
    if (!ready) { ready = setup(); if (!ready) return null; }
    let s = null;
    if (P.rag >= 0) s = S[P.rag];
    if (!s) for (let i = 0; i < RAG_MAX; i++) if (!S[i].on) { s = S[i]; break; }
    if (!s) {                                                     // all in use: a body at rest gives its place: one out of sight first,
        let best = null, bd = -1;                                 // else the farthest beyond 15 m (it goes: the people are a pool)
        for (let i = 0; i < RAG_MAX; i++) {
            const q = S[i]; if (q.st !== ST_REST) continue;
            const d = (q.P.rx - EYE[0]) ** 2 + (q.P.rz - EYE[2]) ** 2 + (VIEW.planes && !sphereVisible(VIEW.planes, q.P.rx, q.P.y + 0.3, q.P.rz, 1.2) ? 1e8 : 0);
            if (d > bd) { bd = d; best = q; }
        }
        if (!best || bd < 15 * 15) return null;
        release(best, true);
        s = best;
    }
    if (s.on && s.P === P && s.st === ST_FLY) return s;           // (already flying: the collisions carry on)
    const fromLive = s.on && s.P === P && s.hasM;                  // a second hit on someone lying / getting up: from his pose as drawn
    if (fromLive) rag.wakes++;
    const wasOn = s.on;                                           // (0.47.0: a slot already in use is not counted again)
    s.on = true; s.P = P; P.rag = s.i; s.st = ST_FLY; s.t = 0; s.still = 0; s.wake = 0;
    if (!fromLive) { s.rh = P.rh; s.sc = 0.9 + P.col[3] / 255 * 0.2; }
    s.ax = P.rx; s.ay = P.y; s.az = P.rz;                          // (the live pose was written against this anchor and heading)
    const c = Math.cos(s.rh), sn = Math.sin(s.rh), sc = s.sc;
    // the bones' matrices now (model space): the live row written last frame, or the clips
    for (let b = 0; b < NB; b++) {
        const o = b * 12;
        if (fromLive) { for (let k = 0; k < 12; k++) MB[k] = s.M[o + k]; }
        else boneNow(P, b, MB, 0);
        // into the world: W0 = T(anchor) Ry(rh) S(sc) M
        for (let k = 0; k < 4; k++) {
            const mx = MB[k] * sc, my = MB[4 + k] * sc, mz = MB[8 + k] * sc;
            s.W0[o + k] = c * mx + sn * mz + (k === 3 ? s.ax : 0); s.W0[o + 4 + k] = my + (k === 3 ? s.ay : 0); s.W0[o + 8 + k] = -sn * mx + c * mz + (k === 3 ? s.az : 0);
        }
    }
    // the points: the joints of their bones (the head: 14 cm up the head bone from the neck)
    const rest = crowd.J.rest[P.body];
    for (let i = 0; i < NPT; i++) {
        const b = PT_BONE[i], r = rest[b], o = b * 12, up = i === 2 ? 0.14 : 0;
        const rx = r[0], ry = r[1] + up, rz = r[2], W = s.W0;
        s.x[i * 3] = W[o] * rx + W[o + 1] * ry + W[o + 2] * rz + W[o + 3];
        s.x[i * 3 + 1] = W[o + 4] * rx + W[o + 5] * ry + W[o + 6] * rz + W[o + 7];
        s.x[i * 3 + 2] = W[o + 8] * rx + W[o + 9] * ry + W[o + 10] * rz + W[o + 11];
    }
    for (let l = 0; l < NL; l++) { const a = LINKS[l][0] * 3, b = LINKS[l][1] * 3, X = s.x; s.L[l] = Math.sqrt((X[a] - X[b]) ** 2 + (X[a + 1] - X[b + 1]) ** 2 + (X[a + 2] - X[b + 2]) ** 2); }
    // each bone's frame at the start (F0) and its anchor point (A0)
    for (let b = 0; b < NB; b++) { frameOf(s, b, T9); for (let k = 0; k < 9; k++) s.F0[b * 9 + k] = T9[k]; const a = BF[b][0] * 3; s.A0[b * 3] = s.x[a]; s.A0[b * 3 + 1] = s.x[a + 1]; s.A0[b * 3 + 2] = s.x[a + 2]; }
    // the previous positions: the person's own motion (walking: his speed along his heading; a second hit: as it moved)
    const wx = fromLive ? 0 : Math.sin(P.rh) * (P.stand ? 0 : P.speed), wz = fromLive ? 0 : Math.cos(P.rh) * (P.stand ? 0 : P.speed);
    for (let i = 0; i < NPT; i++) { s.p[i * 3] = s.x[i * 3] - wx * DT; s.p[i * 3 + 1] = s.x[i * 3 + 1]; s.p[i * 3 + 2] = s.x[i * 3 + 2] - wz * DT; }
    for (let i = 0; i < NPT; i++) s.g[i] = groundAt(s.x[i * 3], s.x[i * 3 + 2]);
    if (!fromLive) { s.maxH = 0; s.stretch = 0; s.jump = 0; s.top = 0; s.sx = s.x[0]; s.sz = s.x[2]; s.dist = 0; }
    s.lx = s.x[0]; s.lz = s.x[2];
    P.clip = DIE; P.frame = DIE.n - 1.01; P.clip2 = null; P.w2 = 0;   // (drawn so, lying, where no live row is left)
    P.down = Math.max(P.down, 1); P.free = 0; P.fear = 0; P.watch = 0; P.speed = 0; P.limp = 0; P.lean = 0; P.ox = P.oz = 0;
    if (!wasOn) rag.n++;                                          // (0.47.0: a restarted slot counted twice: rag.n never went back to 0)
    return s;
}
const DT = 1 / 120;
function groundAt(x, z) { return footAt(x, z); }   // (0.84.0: the ground as drawn: a body on the beach lay in the air at the road's height)

// a vehicle reached P (crowd or fighter). (cvx, cvz): its velocity, (cx, cz): its centre, fx/fz its forward. Returns what
// happened: 0 nothing (too slow), 1 a stumble, 2 a ragdoll, 3 the old clip reaction (no place for a ragdoll / far away)
export function vehicleHits(P, cx, cz, fx, fz, cvx, cvz, hl, eyeX, eyeZ) {
    if (!ready) { ready = setup(); if (!ready) return 3; }
    EYE[0] = eyeX; EYE[2] = eyeZ;
    const vpx = P.stand ? 0 : Math.sin(P.rh) * P.speed, vpz = P.stand ? 0 : Math.cos(P.rh) * P.speed;
    const dx = P.rx - cx, dz = P.rz - cz, d = Math.sqrt(dx * dx + dz * dz) || 1;
    const rvx = cvx - vpx, rvz = cvz - vpz, closing = (rvx * dx + rvz * dz) / d;           // how fast the car comes at him
    const rv = Math.sqrt(rvx * rvx + rvz * rvz);
    if (closing < 0.3 && rv < 1.2) return 0;
    if (rv < 2.4) { stagger(P, rvx, rvz); rag.last = 'stumble ' + rv.toFixed(1); return 1; }               // a nudge: he stumbles back, aside
    const far = (P.rx - eyeX) ** 2 + (P.rz - eyeZ) ** 2 > 60 * 60;
    if (far || !startOn(P, 1)) { rag.last = far ? 'far: clip' : 'no ragdoll free: clip'; return 3; }
    const s = S[P.rag];
    s.sev = Math.max(s.sev * 0.5, rv); s.src = 0; rag.hits++;
    rag.last = 'hit ' + rv.toFixed(1) + ' m/s';
    return 2;
}
const EYE = new Float32Array(3);

// ---------------------------------------------------------------- a stumble (no ragdoll): pushed along, a step back, the hit clip
const STG = []; for (let i = 0; i < 10; i++) STG.push({ P: null, t: 0, vx: 0, vz: 0, next: 0 });
// (0.9.4) a passer-by struck or shot and still standing: the same recoil, then `next`: 1 runs off, 2 covers up (crouched) and runs
export function hitStagger(P, vx, vz, next) {
    if (!ready) { ready = setup(); if (!ready) return; }
    if (P.rag >= 0) return;
    stagger(P, vx, vz); for (let k = 0; k < STG.length; k++) if (STG[k].P === P) { STG[k].next = next; P.stag = 0.55; }
}
function stagger(P, vx, vz) {
    let g = null; for (let k = 0; k < STG.length; k++) if (STG[k].P === P) { g = STG[k]; break; }
    if (!g) for (let k = 0; k < STG.length; k++) if (!STG[k].P) { g = STG[k]; break; }
    if (!g) return;
    g.P = P; g.t = 0; g.vx = vx * 0.9; g.vz = vz * 0.9; g.next = 0;
    P.stag = 0.7; P.clip = P.hitHead ? clipOf('hitHead') : HIT || clipOf('hit'); P.hitHead = false; P.frame = 0; P.rate = 1; P.w2 = 0; P.stand = true;   // (COMBAT.md: Hit_Head for a blow to the head)
    P.h = Math.atan2(-vx, -vz) + (Math.random() - 0.5) * 0.8;         // (turned to what pushed him, roughly: 0.74.0 in stepStaggers, quickly, not at once)
    rag.staggers++;
}
function stepStaggers(dt) {
    for (let q = 0; q < STG.length; q++) {
        const g = STG[q];
        const P = g.P; if (!P) continue;
        if (!P.on || P.rag >= 0 || P.knock > 0) { g.P = null; continue; }   // (knocked down by a blow: src/sim/fight/fight.js)
        g.t += dt; const k = Math.exp(-dt * 5); g.vx *= k; g.vz *= k;
        const nx = P.rx + g.vx * dt, nz = P.rz + g.vz * dt;
        if (!insideBuilding(nx, P.y + 0.8, nz)) { P.rx = P.x = nx; P.rz = P.z = nz; P.y = groundAt(nx, nz); }
        P.frame = Math.min(P.clip.n - 1.01, g.t * 30);
        { let dh = P.h - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185; const m = 15 * dt; P.rh += dh > m ? m : dh < -m ? -m : dh; }
        if ((P.stag -= dt) <= 0) {                                  // back on his feet: off, away from the car (or from the man who hit him)
            g.P = null; P.stag = 0; const away = Math.atan2(g.vx, g.vz) || P.rh;
            if (g.next === 1) flee(P, away + (Math.random() - 0.5) * 0.6, 2);
            else if (g.next === 2) { P.fear = 1.2 + Math.random() * 1.2; P.free = 0; P.stand = true; P.speed = 0; P.clip = COWER; P.frame = 0; P.h = away + Math.PI; P.base = null; }
            else { P.free = 4; P.speed = 1.6; P.sp = 0.3; P.lw = 0; P.clip = WALK; P.frame = 0; P.stand = false; P.h = away; }
        }
    }
}

// ---------------------------------------------------------------- the physics step
// called once per game step (1/60 s); eye: the camera (physics detail by distance); pcar: his vehicle or null
export function ragdollStep(dt, eyeX, eyeZ, pcar) {
    EYE[0] = eyeX; EYE[2] = eyeZ;
    stepStaggers(dt);
    if (!rag.n) return;
    const T0 = performance.now();
    rag.steps = 0; rag.pts = 0;
    for (let i = 0; i < RAG_MAX; i++) {
        const s = S[i]; if (!s.on) continue;
        const P = s.P;
        if (!P.on) { release(s, false); continue; }
        s.t += dt;
        const ex = P.rx - eyeX, ez = P.rz - eyeZ, d2 = ex * ex + ez * ez;
        s.far = d2 > 120 * 120;
        if (s.st === ST_REST) {
            // asleep: a vehicle touching it wakes it (a second hit); otherwise the time on the ground runs
            if ((s.wake -= dt) <= 0) { s.wake = 0.1; gatherCars(s.x[0], s.x[2], pcar); if (touched(s)) { s.st = ST_FLY; s.still = 0; rag.wakes++; continue; } }
            if (!s.dead && s.t > s.up) beginGetUp(s);
            if (s.dead) P.down = Math.max(P.down, 0.5);
            continue;
        }
        if (s.st === ST_UP) {
            // getting up: a vehicle touching him again throws him again, from the pose he is in (nothing reset)
            if ((s.wake -= dt) <= 0) { s.wake = 0.1; gatherCars(P.rx, P.rz, pcar); if (touchedPerson(P)) { const sp = CARS[TOUCH].vx * CARS[TOUCH].vx + CARS[TOUCH].vz * CARS[TOUCH].vz; startOn(P, 1); s.sev = Math.max(s.sev * 0.5, Math.sqrt(sp)); continue; } }
            stepGetUp(s, dt); continue;
        }
        // flying: two steps within 60 m of the camera, one beyond (and the body asleep once still)
        gatherCars(s.x[0], s.x[2], pcar);
        const n = d2 < 60 * 60 ? 2 : 1, h = dt / n;
        for (let k = 0; k < n; k++) integrate(s, h);
        rag.steps += n; rag.pts += NPT * n;
        for (let p = 0; p < NPT; p++) s.g[p] = groundAt(s.x[p * 3], s.x[p * 3 + 2]);
        walls(s);
        secondary(s, h);                                             // (0.47.0: the step it was integrated with: 1/60 beyond 60 m)
        // the anchor follows the pelvis (culling, the crowd's distance tests); the heading is kept (the bones carry the turn)
        P.rx = s.x[0]; P.rz = s.x[2]; P.y = s.g[0]; P.x = P.rx; P.z = P.rz;
        measure(s);
        // at rest? (every point slow for 0.6 s, the pelvis low)
        let vmax = 0; for (let p = 0; p < NPT; p++) { const a = p * 3, vx = s.x[a] - s.p[a], vy = s.x[a + 1] - s.p[a + 1], vz = s.x[a + 2] - s.p[a + 2]; const v = (vx * vx + vy * vy + vz * vz) / (h * h); if (v > vmax) vmax = v; }
        if (vmax < 0.35 * 0.35 && s.x[1] - s.g[0] < 0.45) s.still += dt; else s.still = 0;
        if (s.still > 0.6 || s.t > 9) restNow(s);
    }
    rag.ms = performance.now() - T0;                                 // (the checks read the time it took)
}
// what the checks read (tests/ragdoll.mjs): the pelvis' highest point over the ground, the worst stretch of a kept length, the
// longest move of the pelvis in one step, contacts with a vehicle's top, how far it went
function measure(s) {
    const X = s.x, h = X[1] - s.g[0]; if (h > s.maxH) s.maxH = h;
    for (let l = 0; l < NL; l++) { if (LINKS[l][2] < 1) continue; const a = LINKS[l][0] * 3, b = LINKS[l][1] * 3, d = Math.sqrt((X[a] - X[b]) ** 2 + (X[a + 1] - X[b + 1]) ** 2 + (X[a + 2] - X[b + 2]) ** 2), e = Math.abs(d / s.L[l] - 1); if (e > s.stretch) s.stretch = e; }
    const j = Math.sqrt((X[0] - s.lx) ** 2 + (X[2] - s.lz) ** 2); if (j > s.jump) s.jump = j; s.lx = X[0]; s.lz = X[2];
    s.dist = Math.sqrt((X[0] - s.sx) ** 2 + (X[2] - s.sz) ** 2);
}
function restNow(s) {
    s.st = ST_REST; s.still = 0;
    const P = s.P, v = s.sev;
    // dead: a hard hit (over ~45 km/h), a fighter already dead (combat's hurt); else on the ground a while, longer when hurt more
    if (P.agent ? P.hp <= 0 : v > 12.5) { s.dead = true; P.down = Math.max(P.down, 7); if (P.agent) P.down = Math.max(P.down, 6); }
    else { s.dead = false; s.up = s.t + (v < 5 ? 0.9 + Math.random() * 1.2 : v < 9 ? 2.5 + Math.random() * 2.5 : 4.5 + Math.random() * 3); }
}
// is any vehicle overlapping its pelvis / chest (a sleeping body touched again)?
function touched(s) {
    for (let c = 0; c < nCars; c++) {
        const C = CARS[c], sp = C.vx * C.vx + C.vz * C.vz; if (sp < 0.5) continue;
        for (let p = 0; p < 2; p++) { localOf(C, s.x[p * 3], s.x[p * 3 + 1], s.x[p * 3 + 2]); if (Math.abs(LO[0]) < C.hw + 0.25 && Math.abs(LO[2]) < C.hl + 0.25 && LO[1] < C.prof.H + 0.2) return true; }
    }
    return false;
}
let TOUCH = 0;
function touchedPerson(P) {                                        // a moving vehicle's body within reach of him standing / rising
    for (let c = 0; c < nCars; c++) {
        const C = CARS[c]; if (C.vx * C.vx + C.vz * C.vz < 0.5) continue;
        localOf(C, P.rx, P.y + 0.8, P.rz); if (Math.abs(LO[0]) < C.hw + 0.35 && Math.abs(LO[2]) < C.hl + 0.35) { TOUCH = c; return true; }
    }
    return false;
}
const LO = new Float32Array(3);
let TOPV = 1e9;
function localOf(C, x, y, z) {                                     // (right, up from the ground under it, forward)
    const dx = x - C.x, dz = z - C.z;
    LO[0] = dx * C.fz - dz * C.fx; LO[2] = dx * C.fx + dz * C.fz; LO[1] = y - C.y;
}

const XO = new Float32Array(NPT * 3);
let CL = false;
function integrate(s, h) {
    const X = s.x, Pp = s.p, h2 = h * h, damp = 0.998;
    XO.set(X);
    let vm = 12; for (let c = 0; c < nCars; c++) { const v = Math.sqrt(CARS[c].vx * CARS[c].vx + CARS[c].vz * CARS[c].vz) * 1.3 + 4; if (v > vm) vm = v; }
    for (let i = 0; i < NPT; i++) {
        const a = i * 3;
        const vx = (X[a] - Pp[a]) * damp, vy = (X[a + 1] - Pp[a + 1]) * damp, vz = (X[a + 2] - Pp[a + 2]) * damp;
        Pp[a] = X[a]; Pp[a + 1] = X[a + 1]; Pp[a + 2] = X[a + 2];
        X[a] += vx; X[a + 1] += vy - 9.81 * h2; X[a + 2] += vz;
    }
    TOPV = 1e9;
    for (let it = 0; it < 10; it++) {
        lengths(s, 0);
        joints(s);
        contacts(s, h, it === 9);
    }
    lengths(s, 1); lengths(s, 1);                                    // (last passes: nothing left stretched by the contacts)
    // on the bonnet / windscreen this step: the whole body's rise is limited as each point's is (its spin does not lift it more)
    if (TOPV < 1e9) for (let i = 0; i < NPT; i++) { const a = i * 3 + 1, vy = (X[a] - Pp[a]) / h; if (vy > TOPV) Pp[a] = X[a] - TOPV * h; }
    // no point faster than the fastest vehicle near it allows (a late, deep contact pushes it out over a few steps: no pop)
    const dm = vm * h;
    for (let i = 0; i < NPT; i++) {
        const a = i * 3, dx = X[a] - XO[a], dy = X[a + 1] - XO[a + 1], dz = X[a + 2] - XO[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > dm) { const k = dm / d; X[a] = XO[a] + dx * k; X[a + 1] = XO[a + 1] + dy * k; X[a + 2] = XO[a + 2] + dz * k; Pp[a] = XO[a]; Pp[a + 1] = XO[a + 1]; Pp[a + 2] = XO[a + 2]; CL = true; }
    }
    if (CL) { CL = false; lengths(s, 1); lengths(s, 1); }
}
function lengths(s, onlyFull) {
    const X = s.x;
    for (let l = 0; l < NL; l++) {
        const L = LINKS[l]; if (onlyFull && L[2] < 1) continue;
        const a = L[0] * 3, b = L[1] * 3, wa = PT_W[L[0]], wb = PT_W[L[1]];
        const dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const k = (d - s.L[l]) / d / (wa + wb) * L[2];
        X[a] += dx * k * wa; X[a + 1] += dy * k * wa; X[a + 2] += dz * k * wa;
        X[b] -= dx * k * wb; X[b + 1] -= dy * k * wb; X[b + 2] -= dz * k * wb;
    }
}
// knees bend forward only, elbows backward only (no joint reversed), and the head stays off the chest
function joints(s) {
    const X = s.x;
    // the pelvis' forward: (up the spine) x (his right: the right hip from the left)
    const sx = X[36] - X[27], sy = X[37] - X[28], sz = X[38] - X[29], ux = X[3] - X[0], uy = X[4] - X[1], uz = X[5] - X[2];
    let fx = uy * sz - uz * sy, fy = uz * sx - ux * sz, fz = ux * sy - uy * sx; const fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= fl; fy /= fl; fz /= fl;   // (up x his right = forward)
    hinge(X, 9, 10, 11, fx, fy, fz, 1); hinge(X, 12, 13, 14, fx, fy, fz, 1);
    hinge(X, 3, 4, 5, fx, fy, fz, -1); hinge(X, 6, 7, 8, fx, fy, fz, -1);
    // the neck: the head at least 85 % of its rest distance from the pelvis
    const hx = X[6] - X[0], hy = X[7] - X[1], hz = X[8] - X[2], hd = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1, mn = (s.L[0] + s.L[1]) * 0.85;
    if (hd < mn) { const k = (mn - hd) / hd; X[6] += hx * k * 0.8; X[7] += hy * k * 0.8; X[8] += hz * k * 0.8; }
}
// the middle point m of a - m - b must lie on the (sign) side of the line a-b along f: a knee forward, an elbow back
function hinge(X, a, m, b, fx, fy, fz, sign) {
    a *= 3; m *= 3; b *= 3;
    const cx = (X[a] + X[b]) / 2, cy = (X[a + 1] + X[b + 1]) / 2, cz = (X[a + 2] + X[b + 2]) / 2;
    const side = ((X[m] - cx) * fx + (X[m + 1] - cy) * fy + (X[m + 2] - cz) * fz) * sign;
    if (side < 0.01) { const k = (0.01 - side) * sign; X[m] += fx * k; X[m + 1] += fy * k; X[m + 2] += fz * k; }
}
// the ground and the vehicles (the last pass also hands the impulse to his own car)
function contacts(s, h, last) {
    const X = s.x, Pp = s.p;
    for (let i = 0; i < NPT; i++) {
        const a = i * 3, r = PT_R[i];
        // the ground: out of it, friction along it (asphalt), a small bounce
        const gy = s.g[i] + r;
        if (X[a + 1] < gy) {
            const vy = X[a + 1] - Pp[a + 1];
            X[a + 1] = gy; Pp[a + 1] = gy + (vy < -0.02 ? vy * 0.18 : 0);
            const f = 0.5; Pp[a] = X[a] - (X[a] - Pp[a]) * f; Pp[a + 2] = X[a + 2] - (X[a + 2] - Pp[a + 2]) * f;
        }
        // every vehicle as its profile: bumper / sides / rear as walls, bonnet, windscreen, roof as the top
        for (let c = 0; c < nCars; c++) {
            const C = CARS[c], p = C.prof;
            const dx = X[a] - C.x, dz = X[a + 2] - C.z;
            const lx = dx * C.fz - dz * C.fx, lz = dx * C.fx + dz * C.fz;
            const hw = C.hw + r, hl = C.hl + r;
            if (lx > hw || lx < -hw || lz > hl || lz < -hl) continue;
            bodyH(p, lz < -p.hl ? -p.hl : lz > p.hl ? p.hl : lz, BH);
            const top = C.y + BH[0] + r, ly = X[a + 1];
            if (ly > top || ly < C.y - 0.3) continue;
            // the way out: through the face it came in by (its last position relative to the car), else the shortest
            const pdx = Pp[a] - C.x + C.vx * h, pdz = Pp[a + 2] - C.z + C.vz * h;
            const plx = pdx * C.fz - pdz * C.fx, plz = pdx * C.fx + pdz * C.fz, ply = Pp[a + 1];
            const dTop = top - ly, dF = hl - lz, dB = lz + hl, dR = hw - lx, dL = lx + hw;
            let nx = 0, ny = 0, nz = 0, pen;
            if (ply >= top - 0.02 || (dTop < dF && dTop < dB && dTop < dR && dTop < dL)) {
                // the top: normal from the profile's slope (the windscreen leans back)
                const sl = BH[1], nl = Math.sqrt(1 + sl * sl); ny = 1 / nl; const nf = -sl / nl; nx = C.fx * nf; nz = C.fz * nf; pen = dTop * ny;
                if (i < 3) s.top++;
            } else if (plz >= hl - 0.02 || (dF <= dB && dF <= dR && dF <= dL)) { nx = C.fx; nz = C.fz; pen = dF; }
            else if (plz <= -hl + 0.02 || (dB <= dR && dB <= dL)) { nx = -C.fx; nz = -C.fz; pen = dB; }
            else if (dR <= dL) { nx = C.fz; nz = -C.fx; pen = dR; }
            else { nx = -C.fz; nz = C.fx; pen = dL; }
            if (pen > 0.07) pen = 0.07;                              // (deep in it, a late hit: out over a few steps, carried meanwhile: no pop)
            X[a] += nx * pen; X[a + 1] += ny * pen; X[a + 2] += nz * pen;
            // velocities: the point's against the car's surface there (its speed plus its turn); out along the normal with a
            // little bounce, friction along it (paint: slippery; the body slides up the bonnet)
            const cvx = C.vx + C.wy * (X[a + 2] - C.z), cvz = C.vz - C.wy * (X[a] - C.x);
            let vx = (X[a] - Pp[a]) / h - cvx, vy = (X[a + 1] - Pp[a + 1]) / h, vz = (X[a + 2] - Pp[a + 2]) / h - cvz;
            const vn = vx * nx + vy * ny + vz * nz;
            if (vn < 0) {
                const e = 0.15, j = -(1 + e) * vn;
                vx += nx * j; vy += ny * j; vz += nz * j;
                const tvx = vx - nx * (vn + j), tvy = vy - ny * (vn + j), tvz = vz - nz * (vn + j), mu = ny > 0.5 ? 0.25 : 0.45;
                vx -= tvx * mu; vy -= tvy * mu; vz -= tvz * mu;
                // the bonnet and the windscreen give (metal, glass and the body itself crumple): the launch upward is limited by
                // the closing speed (pedestrian crash data: the body's centre ~1.5-2.5 m up at 70 km/h, not thrown like a ball)
                if (ny > 0.3) { const cap = 1 + 0.22 * Math.sqrt(C.vx * C.vx + C.vz * C.vz); if (vy > cap) vy = cap; if (cap < TOPV) TOPV = cap; }
                if (last && C.veh) {                             // his car feels the person's mass (a little speed lost, a turn)
                    const m = PT_M[i], v = C.veh, rx = X[a] - v.px, ry = X[a + 1] - v.py, rz = X[a + 2] - v.pz;
                    v.impulse(-nx * j * m * 0.5, -ny * j * m * 0.2, -nz * j * m * 0.5, rx, ry, rz);
                }
            }
            Pp[a] = X[a] - (vx + cvx) * h; Pp[a + 1] = X[a + 1] - vy * h; Pp[a + 2] = X[a + 2] - (vz + cvz) * h;
        }
    }
}
// the walls: a point that would go into a building goes back (and stops across it)
function walls(s) {
    const X = s.x, Pp = s.p;
    for (let i = 0; i < 3; i++) {                                   // (the pelvis, chest, head: enough to stop the body)
        const a = i * 3;
        if (insideBuilding(X[a], X[a + 1], X[a + 2])) {
            for (let q = 0; q < NPT; q++) { const b = q * 3; const vx = X[b] - Pp[b], vz = X[b + 2] - Pp[b + 2]; X[b] = Pp[b] - vx * 0.2; X[b + 2] = Pp[b + 2] - vz * 0.2; Pp[b] = X[b]; Pp[b + 2] = X[b + 2]; }
            return;
        }
    }
}
// a body flying into someone standing: he goes down too, with half of its momentum (and the body loses it)
function secondary(s, h) {
    const X = s.x, Pp = s.p;                                       // (0.47.0: h the body's own step, was always 1/120)
    const vx = (X[3] - Pp[3]) / h, vz = (X[5] - Pp[5]) / h, v2 = vx * vx + vz * vz;
    if (v2 < 9) return;
    for (let i = 0; i < crowd.active; i++) {
        const Q = crowd.list[i]; if (!Q.on || Q === s.P || Q.rag >= 0 || Q.seatArr || Q.down > 0) continue;
        let hit = false;
        const qx = Q.rx - X[0], qz = Q.rz - X[2]; if (qx * qx + qz * qz > 3 * 3) continue;           // (near the body at all)
        for (let p = 0; p < NPT && !hit; p++) { const a = p * 3, dx = Q.rx - X[a], dz = Q.rz - X[a + 2]; hit = dx * dx + dz * dz < 0.5 * 0.5 && X[a + 1] < Q.y + 1.8 && X[a + 1] > Q.y; }   // (any part of the body into his)
        if (!hit) continue;
        const t = startOn(Q, 1);
        if (!t) { stagger(Q, vx * 0.5, vz * 0.5); continue; }
        t.sev = Math.sqrt(v2) * 0.5; t.src = 1; rag.secondary++;
        for (let p = 0; p < NPT; p++) { const b = p * 3; t.p[b] = t.x[b] - vx * 0.5 * h * (p < 3 ? 1 : 0.5); t.p[b + 2] = t.x[b + 2] - vz * 0.5 * h * (p < 3 ? 1 : 0.5); }
        for (let p = 0; p < NPT; p++) { const b = p * 3; Pp[b] = X[b] - (X[b] - Pp[b]) * 0.55; Pp[b + 2] = X[b + 2] - (X[b + 2] - Pp[b + 2]) * 0.55; }
        alarm(Q.rx, Q.rz, 20);
        return;
    }
}
export function release(s, removePerson) {
    const P = s.P;
    if (P) { P.rag = -1; P.live = -1; if (removePerson && !P.agent) P.on = false; }
    s.on = false; s.P = null; s.st = 0; s.hasM = false; s.dead = false; s.sev = 0;
    rag.n = Math.max(0, rag.n - 1);
}

// ---------------------------------------------------------------- the bones from the points
// bone b's frame from the points: columns d (along it), s (its side), d x s, into out[0..8]
function frameOf(s, b, out) {
    const X = s.x, F = BF[b], a = F[1] * 3, c = F[2] * 3;
    let dx = X[c] - X[a], dy = X[c + 1] - X[a + 1], dz = X[c + 2] - X[a + 2]; let l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    let sx, sy, sz;
    if (F[3] >= 0) { const p = F[3] * 3, q = F[4] * 3; sx = X[q] - X[p]; sy = X[q + 1] - X[p + 1]; sz = X[q + 2] - X[p + 2]; }
    else if (F[5] === 1) { sx = X[3] - X[0]; sy = X[4] - X[1]; sz = X[5] - X[2]; }                       // the torso's up
    else if (F[5] === 2) {                                                                                // the pelvis' forward
        const hx = X[36] - X[27], hy = X[37] - X[28], hz = X[38] - X[29], ux = X[3] - X[0], uy = X[4] - X[1], uz = X[5] - X[2];
        sx = uy * hz - uz * hy; sy = uz * hx - ux * hz; sz = ux * hy - uy * hx;
    } else {                                                                                              // the upper limb (its bend)
        const u = BF_UP[b] * 3, m = F[1] * 3; const ax = X[m] - X[u], ay = X[m + 1] - X[u + 1], az = X[m + 2] - X[u + 2];
        sx = ay * dz - az * dy; sy = az * dx - ax * dz; sz = ax * dy - ay * dx;                            // the bend's axis
        const sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
        if (sl < 0.02) { sx = X[3] - X[0]; sy = X[4] - X[1]; sz = X[5] - X[2]; }                            // straight: the torso's up
    }
    const e = sx * dx + sy * dy + sz * dz; sx -= dx * e; sy -= dy * e; sz -= dz * e;
    l = Math.sqrt(sx * sx + sy * sy + sz * sz);
    if (l < 1e-4) { sx = 0; sy = 1; sz = 0; const e2 = dy; sx -= dx * e2; sy -= dy * e2; sz -= dz * e2; l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1; }
    sx /= l; sy /= l; sz /= l;
    out[0] = dx; out[1] = dy; out[2] = dz; out[3] = sx; out[4] = sy; out[5] = sz;
    out[6] = dy * sz - dz * sy; out[7] = dz * sx - dx * sz; out[8] = dx * sy - dy * sx;
}
// the model-space matrices of the bones now (into s.M): W = T(a) R T(-a0) W0, R = F F0^T; then M = S(1/sc) Ry(-rh) (W - anchor)
function bonesNow(s) {
    const c = Math.cos(s.rh), sn = Math.sin(s.rh), isc = 1 / s.sc, P = s.P;
    for (let b = 0; b < NB; b++) {
        frameOf(s, b, T9);
        const F0 = s.F0, f = b * 9;
        // R = F F0^T (both as [d s n] columns): R_ij = sum_k F[k]_i F0[k]_j
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) U9[i * 3 + j] = T9[i] * F0[f + j] + T9[3 + i] * F0[f + 3 + j] + T9[6 + i] * F0[f + 6 + j];
        const o = b * 12, W = s.W0, an = BF[b][0] * 3, ax = s.x[an], ay = s.x[an + 1], az = s.x[an + 2], a0 = b * 3;
        for (let r = 0; r < 3; r++) {
            const R0 = U9[r * 3], R1 = U9[r * 3 + 1], R2 = U9[r * 3 + 2];
            for (let k = 0; k < 3; k++) V3[r * 4 + k] = R0 * W[o + k] + R1 * W[o + 4 + k] + R2 * W[o + 8 + k];
            const tx = W[o + 3] - s.A0[a0], ty = W[o + 7] - s.A0[a0 + 1], tz = W[o + 11] - s.A0[a0 + 2];
            V3[r * 4 + 3] = R0 * tx + R1 * ty + R2 * tz + (r === 0 ? ax : r === 1 ? ay : az);
        }
        // to the model: subtract the anchor, turn back by the heading, unscale
        for (let k = 0; k < 4; k++) {
            const wx = V3[k] - (k === 3 ? P.rx : 0), wy = V3[4 + k] - (k === 3 ? P.y : 0), wz = V3[8 + k] - (k === 3 ? P.rz : 0);
            s.M[o + k] = (c * wx - sn * wz) * isc; s.M[o + 4 + k] = wy * isc; s.M[o + 8 + k] = (sn * wx + c * wz) * isc;
        }
    }
    s.hasM = true;
}

// ---------------------------------------------------------------- getting up
// the pose of the way up that fits how he lies: on his back the fall clip from its last frame backwards, face down a crouch;
// the heading turned so the clip's body lies along his; the bones turned (quaternions) from where they are into it over 0.7 s
function beginGetUp(s) {
    const X = s.x, P = s.P;
    // lying on his back? his chest's forward ((up the spine) x (his right)) against the world's up
    const sx = X[18] - X[9], sy = X[19] - X[10], sz = X[20] - X[11], ux = X[3] - X[0], uy = X[4] - X[1], uz = X[5] - X[2];
    const onBack = uz * sx - ux * sz > 0;
    const useDie = onBack === (DIE_UP > 0);
    s.upClip = useDie ? DIE : COWER; s.upFrom = useDie ? DIE.n - 1.01 : 20; s.upTo = useDie ? 0 : 20;
    // the bones where they are this instant (rotation, scale, joint: model space of the old heading)
    bonesNow(s);
    for (let b = 0; b < NB; b++) decompose(s.M, b * 12, s.Q0, b * 4, s.J0, b * 3, s.S0, b, P.body, b);
    // the new heading: the clip's body along his (the fall clip: its head where his head is; the crouch: facing where his head
    // points), the anchor so that the clip's pelvis is where his pelvis is (no slide while the bones turn)
    const hd = Math.atan2(ux, uz), rh = useDie ? hd - DIE_HEAD : hd;
    let ox = 0, oz = 0;
    if (useDie) { const c = Math.cos(rh), sn = Math.sin(rh); ox = (c * DIE_PX + sn * DIE_PZ) * s.sc; oz = (-sn * DIE_PX + c * DIE_PZ) * s.sc; }
    reanchor(s, rh, X[0] - ox, X[2] - oz);
    s.st = ST_UP; s.t = 0; s.upDur = useDie ? 2.1 : 1.6;
    P.stand = true;
}
// re-express the bones' joints and rotations (s.J0 / s.Q0, model space of the old heading and anchor) for a new heading and
// anchor (the world stays where it is)
function reanchor(s, rh, ax, az) {
    const P = s.P, c0 = Math.cos(s.rh), s0 = Math.sin(s.rh), c1 = Math.cos(rh), s1 = Math.sin(rh), sc = s.sc, ay = groundAt(ax, az);
    const d = rh - s.rh, hy = Math.sin(-d / 2), hw = Math.cos(-d / 2);
    for (let b = 0; b < NB; b++) {
        const o = b * 3, mx = s.J0[o] * sc, my = s.J0[o + 1] * sc, mz = s.J0[o + 2] * sc;
        const wx = c0 * mx + s0 * mz + P.rx - ax, wy = my + P.y - ay, wz = -s0 * mx + c0 * mz + P.rz - az;
        s.J0[o] = (c1 * wx - s1 * wz) / sc; s.J0[o + 1] = wy / sc; s.J0[o + 2] = (s1 * wx + c1 * wz) / sc;
        const q = b * 4, qx = s.Q0[q], qy = s.Q0[q + 1], qz = s.Q0[q + 2], qw = s.Q0[q + 3];   // q' = qy(-d) q
        s.Q0[q] = hw * qx + hy * qz; s.Q0[q + 1] = hw * qy + hy * qw; s.Q0[q + 2] = hw * qz - hy * qx; s.Q0[q + 3] = hw * qw - hy * qy;
    }
    s.rh = rh; P.rh = P.h = rh; P.rx = P.x = ax; P.rz = P.z = az; P.y = ay;
}
const REST3 = new Float32Array(3);
// a bone matrix (rotation x scale | t) -> its rotation (quaternion), scale, joint position (model space)
function decompose(M, o, Q, qo, J, jo, Sc, so, body, b) {
    const sc = Math.sqrt(M[o] * M[o] + M[o + 4] * M[o + 4] + M[o + 8] * M[o + 8]) || 1;
    const m00 = M[o] / sc, m01 = M[o + 1] / sc, m02 = M[o + 2] / sc, m10 = M[o + 4] / sc, m11 = M[o + 5] / sc, m12 = M[o + 6] / sc, m20 = M[o + 8] / sc, m21 = M[o + 9] / sc, m22 = M[o + 10] / sc;
    const tr = m00 + m11 + m22; let x, y, z, w;
    if (tr > 0) { const t = Math.sqrt(tr + 1) * 2; w = 0.25 * t; x = (m21 - m12) / t; y = (m02 - m20) / t; z = (m10 - m01) / t; }
    else if (m00 > m11 && m00 > m22) { const t = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / t; x = 0.25 * t; y = (m01 + m10) / t; z = (m02 + m20) / t; }
    else if (m11 > m22) { const t = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / t; x = (m01 + m10) / t; y = 0.25 * t; z = (m12 + m21) / t; }
    else { const t = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / t; x = (m02 + m20) / t; y = (m12 + m21) / t; z = 0.25 * t; }
    const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    Q[qo] = x / l; Q[qo + 1] = y / l; Q[qo + 2] = z / l; Q[qo + 3] = w / l; Sc[so] = sc;
    const r = crowd.J.rest[body][b];
    J[jo] = M[o] * r[0] + M[o + 1] * r[1] + M[o + 2] * r[2] + M[o + 3];
    J[jo + 1] = M[o + 4] * r[0] + M[o + 5] * r[1] + M[o + 6] * r[2] + M[o + 7];
    J[jo + 2] = M[o + 8] * r[0] + M[o + 9] * r[1] + M[o + 10] * r[2] + M[o + 11];
}
const QA = new Float32Array(4), JA = new Float32Array(3), SA = new Float32Array(1);
function stepGetUp(s, dt) {
    const P = s.P, BL = 0.7;
    s.t += dt;
    const u = Math.min(1, s.t / s.upDur);
    // the clip's frame: from upFrom to upTo, slow at first (pushing up), then standing
    const e = u * u * (3 - 2 * u), fr = s.upFrom + (s.upTo - s.upFrom) * e;
    const w = Math.min(1, s.t / BL), wk = w * w * (3 - 2 * w);       // the blend from the body as it lay into the clip
    const rest = crowd.J.rest[P.body];
    for (let b = 0; b < NB; b++) {
        boneMatrix(s.upClip, s.upClip === COWER ? (u < 0.6 ? 20 : 20) : fr, P.body, b, MB, 0);
        if (s.upClip === COWER && u > 0.55) {                       // face down: from the crouch up to standing (the idle)
            boneMatrix(IDLE, 0, P.body, b, V3, 0); const t = (u - 0.55) / 0.45, k = t * t * (3 - 2 * t);
            for (let q = 0; q < 12; q++) MB[q] += (V3[q] - MB[q]) * k;
        }
        const o = b * 12;
        if (wk >= 1) { for (let q = 0; q < 12; q++) s.M[o + q] = MB[q]; continue; }
        decompose(MB, 0, QA, 0, JA, 0, SA, 0, P.body, b);
        // slerp the rotation, lerp the scale and the joint, then the matrix that puts the joint there
        slerp(s.Q0, b * 4, QA, 0, wk, Q4);
        const sc = s.S0[b] + (SA[0] - s.S0[b]) * wk;
        const jx = s.J0[b * 3] + (JA[0] - s.J0[b * 3]) * wk, jy = s.J0[b * 3 + 1] + (JA[1] - s.J0[b * 3 + 1]) * wk, jz = s.J0[b * 3 + 2] + (JA[2] - s.J0[b * 3 + 2]) * wk;
        const x = Q4[0], y = Q4[1], z = Q4[2], q = Q4[3];
        const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - z * q), r02 = 2 * (x * z + y * q);
        const r10 = 2 * (x * y + z * q), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - x * q);
        const r20 = 2 * (x * z - y * q), r21 = 2 * (y * z + x * q), r22 = 1 - 2 * (x * x + y * y);
        const M = s.M, r = rest[b];
        M[o] = r00 * sc; M[o + 1] = r01 * sc; M[o + 2] = r02 * sc; M[o + 4] = r10 * sc; M[o + 5] = r11 * sc; M[o + 6] = r12 * sc; M[o + 8] = r20 * sc; M[o + 9] = r21 * sc; M[o + 10] = r22 * sc;
        M[o + 3] = jx - (M[o] * r[0] + M[o + 1] * r[1] + M[o + 2] * r[2]); M[o + 7] = jy - (M[o + 4] * r[0] + M[o + 5] * r[1] + M[o + 6] * r[2]); M[o + 11] = jz - (M[o + 8] * r[0] + M[o + 9] * r[1] + M[o + 10] * r[2]);
    }
    s.hasM = true;
    if (u >= 1) {                                                   // standing: walking away (limping after a harder hit)
        const sev = s.sev, agent = !!P.agent;
        release(s, false);
        P.down = 0; P.stand = false; P.clip = WALK; P.frame = 0; P.rate = 1; P.w2 = 0;
        if (!agent) { P.free = sev > 4.5 ? 12 + Math.random() * 8 : 5; P.speed = sev > 4.5 ? 0.9 : 1.5; P.sp = 0; P.lw = 0; P.limp = sev > 4.5 ? P.free : 0; P.x = P.rx; P.z = P.rz; }
        else P.agentUp = true;
    }
}
function slerp(A, ao, B, bo, t, out) {
    let ax = A[ao], ay = A[ao + 1], az = A[ao + 2], aw = A[ao + 3], bx = B[bo], by = B[bo + 1], bz = B[bo + 2], bw = B[bo + 3];
    let d = ax * bx + ay * by + az * bz + aw * bw;
    if (d < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; d = -d; }
    let k0, k1;
    if (d > 0.9995) { k0 = 1 - t; k1 = t; } else { const th = Math.acos(d), sn = Math.sin(th); k0 = Math.sin((1 - t) * th) / sn; k1 = Math.sin(t * th) / sn; }
    out[0] = ax * k0 + bx * k1; out[1] = ay * k0 + by * k1; out[2] = az * k0 + bz * k1; out[3] = aw * k0 + bw * k1;
    const l = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2] + out[3] * out[3]) || 1;
    out[0] /= l; out[1] /= l; out[2] /= l; out[3] /= l;
}

// ---------------------------------------------------------------- drawing: the live rows
// the ragdolls near the camera write their poses into live rows from `slot` on (at most `max`); returns how many it used
export function ragdollPoses(slot, max, eyeX, eyeZ) {
    let n = 0;
    for (let i = 0; i < RAG_MAX; i++) {
        const s = S[i]; if (!s.on) continue;
        const P = s.P, dx = P.rx - eyeX, dz = P.rz - eyeZ;
        if (n >= max || dx * dx + dz * dz > 140 * 140) { P.live = -1; continue; }
        if (s.st === ST_FLY || (s.st === ST_REST && !s.hasM)) bonesNow(s);
        const A = crowd.J.anim, D = crowd.live, W = A.width, M = s.M, row = slot + n;
        for (let b = 0; b < NB; b++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
            const v = M[b * 12 + r * 4 + c] * (c === 3 ? 32767 / 4 : 32767);
            D[(row * W + b * 3 + r) * 4 + c] = v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v);
        }
        P.live = row; n++;
    }
    return n;
}
// a limping walk (after a harder hit): slower, uneven, the body dipping toward the hurt leg on each step (the walk clip, its
// rate and the whole body's lean: no extra pose). Called by the crowd for those walking away (P.limp seconds left)
export function limpStep(P, dt) {
    P.limp -= dt;
    const c = P.clip, ph = P.frame / c.n * 6.2832 * 2;            // two steps a cycle
    const hitch = 0.5 + 0.5 * Math.cos(ph);
    P.speed = 0.55 + 0.45 * (1 - hitch);
    P.rate = 0.55 + 0.25 * (1 - hitch);
    P.lean = 0.07 * Math.sin(ph * 0.5) * hitch;
    if (P.limp <= 0) { P.lean = 0; P.rate = 1; P.speed = 1.2; }
}

// a ragdoll lying dead (the crowd counts its time before the body goes)
// a person taken for something else (reused by the crowd, a story's ejection, the checks): his ragdoll ends
export function ragFree(P) { if (P.rag >= 0 && S[P.rag] && S[P.rag].P === P) release(S[P.rag], false); P.rag = -1; P.live = -1; P.stag = 0; P.limp = 0; P.lean = 0; for (let k = 0; k < STG.length; k++) if (STG[k].P === P) STG[k].P = null; }
// (dev, the checks: P thrown with this velocity, no vehicle involved)
export function devThrow(P, vx, vy, vz) {
    if (!ready) { ready = setup(); if (!ready) return false; }
    const s = startOn(P, 1); if (!s) return false;
    for (let i = 0; i < NPT; i++) { const a = i * 3, k = i < 3 ? 1 : 0.85; s.p[a] = s.x[a] - vx * k * DT; s.p[a + 1] = s.x[a + 1] - vy * k * DT; s.p[a + 2] = s.x[a + 2] - vz * k * DT; }
    s.sev = Math.sqrt(vx * vx + vy * vy + vz * vz); return true;
}
// (dev, the checks: every ragdoll ended and its person gone)
export function ragClear() { for (const s of S) if (s.on) release(s, true); rag.n = 0; for (const g of STG) if (g.P) { g.P.stag = 0; g.P = null; } }
export function ragDead(P) { const s = S[P.rag]; return !!s && s.dead && s.st === ST_REST; }
