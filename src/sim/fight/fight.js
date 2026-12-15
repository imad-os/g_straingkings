// Street fighting (COMBAT.md, Stage 1): his fists through one button with combo memory (jab, cross, lead hook), chosen by distance
// and the move before; each move planted on the ground, a step in when the target is just out of reach; hit at the contact moment
// against the target's head or chest; hitstop; the one hit reacts (head / body, from where the blow came, by its strength).
// The update (60 Hz) runs the state; the pose is built each drawn frame (pose.js) into a live row. No allocation per step.
import { MOVES, MOVE_LIST, OPEN, TUNE, NP, STANCE, REACT } from './moves.js';
import { buildFighter, buildReact, writeRow, personScale } from './pose.js';
import { player, collideBody } from '../player.js';
import { arms, hurt, crime, pickTarget, struck, hers } from '../combat.js';
import { crowd, alarm, clipOf } from '../../world/people.js';
import { punch } from '../../audio/sound.js';
import { stats } from '../focus.js';
import { insideBuilding, footAt } from '../../world/world.js';

// his fighting state (one fighter in Stage 1: him)
export const fighter = {
    on: true,                           // dev switch: false = the old fists (the baked jab / cross)
    w: 0, legW: 0, guardT: 0,           // the layer's weight, the legs' (planted), the guard's time left (s)
    m: null, t: 0, stop: 0, miss: 0,    // the move, its time (ms), hitstop left (ms), extra recovery after a miss (ms)
    chain: 0, endT: 9, buf: 0,          // hits in this chain, time since the last move ended (s), a buffered press (s)
    prevM: null, prev2: null,
    side: -1, lowW: 0, low: 0, fitW: 0, // the striking hand (0 left, 1 right), the body aim (0 / 1) and its weight now, the IK pull
    V: null, aimOn: false, aim: new Float32Array(3),   // the one aimed at, the point aimed at (world)
    hitDone: false, hit: false, backDone: 0,
    ball: new Float32Array(4), ball0: new Float32Array(4), lockH: 0, stepX: 0, stepZ: 0, rootDone: 0,
    idleT: 0, fist: new Float32Array(6),
    c0: 0, c1: 0, total: 0, chainAt: 0,  // this move's contact window, its end and its chain window's start (ms)
    clip: null, fade: 0, fc: null, ff: 0, // (TUNE.clips) the punch clip, the crossfade left (ms) from clip fc at frame ff
    kick: false, slid: 0, age: 0,        // (0.47.0: declared here, one hidden class) a kick pressed, the slide in this blow (m), the move's real time (ms, the watchdog)
    last: { id: '', zone: -1, dmg: 0, t: 0, x: 0, y: 0, z: 0, hits: 0, misses: 0 }
};
const F = fighter;
let IDLE = null, COWER = null;
const RANDS = new Float32Array(64); let rIdx = 0;
for (let i = 0; i < 64; i++) RANDS[i] = Math.random();
function rnd() { rIdx = (rIdx + 1) & 63; return RANDS[rIdx]; }

// ---------------------------------------------------------------- reactions (the one hit)
const RX = []; for (let i = 0; i < 8; i++) RX.push({ P: null, def: null, t: 0, stop: 0, k: 1, lx: 0, lz: 0, env: 0, total: 0 });
function startReact(P, id, k, wx, wz, stop) {
    let X = null;
    for (let i = 0; i < RX.length; i++) if (RX[i].P === P) { X = RX[i]; break; }
    if (!X) for (let i = 0; i < RX.length; i++) if (!RX[i].P) { X = RX[i]; break; }
    if (!X) { X = RX[0]; for (let i = 1; i < RX.length; i++) if (RX[i].t > X.t) X = RX[i]; }
    const D = REACT[id];
    const c = Math.cos(P.rh), s = Math.sin(P.rh), l = Math.sqrt(wx * wx + wz * wz) || 1;
    X.P = P; X.def = D; X.t = 0; X.stop = stop; X.k = k; X.lx = (c * wx - s * wz) / l; X.lz = (s * wx + c * wz) / l;   // the push in his own frame
    X.total = D.inMs + D.hold + D.out; X.env = 0;
}
function stepReacts(ms) {
    for (let i = 0; i < RX.length; i++) {
        const X = RX[i], P = X.P; if (!P) continue;
        if (!P.on || P.rag >= 0 || P.down > 0 || P.hp <= 0) { X.P = null; continue; }
        if (X.stop > 0) X.stop -= ms; else X.t += ms;
        const D = X.def, t = X.t;
        if (t >= X.total) { X.P = null; X.env = 0; continue; }
        if (t < D.inMs) { const u = t / D.inMs; X.env = 1 - (1 - u) * (1 - u); }
        else if (t < D.inMs + D.hold) X.env = 1;
        else { const u = (t - D.inMs - D.hold) / D.out; X.env = 1 - u * u * (3 - 2 * u); }
    }
}
// ---------------------------------------------------------------- (Stage 2) knocked down: the library's Hit_Knockback (sliding
// back), a moment on the ground, LayToIdle; then handed back (agents.js: agentUp; the crowd: as he was, afraid). P.knock > 0 while
// this runs: people.js / agents.js / ragdoll.js leave him to it. Anyone (him excepted), by him or by a fighter.
const KN = []; for (let i = 0; i < 8; i++) KN.push({ P: null, t: 0, stop: 0, dx: 0, dz: 0, done: 0, ph: 0 });
let KB = null, GU = null;
export function knockDown(P, fx, fz, stop) {
    if (!P || !P.on || P.hero || P.rag >= 0 || P.down > 0 || P.seatArr || P.rider || P.ghost || P.knock > 0 || (P.agent && P.agent.faint >= 0)) return false;   // (0.52.0: a suspect out cold stays down: src/sim/cop.js)
    if (!KB) { KB = clipOf('knockback'); GU = clipOf('getUp'); } if (!KB || !GU) return false;
    let X = null, xi = 0; for (let i = 0; i < KN.length; i++) if (!KN[i].P) { X = KN[i]; xi = i; break; }
    if (!X) return false;
    let dx = P.rx - fx, dz = P.rz - fz; const d = Math.sqrt(dx * dx + dz * dz) || 1; dx /= d; dz /= d;
    X.P = P; X.t = 0; X.stop = stop || 0; X.dx = dx; X.dz = dz; X.done = 0; X.ph = 0;
    P.knock = xi + 1; P.stag = 0; P.w2 = 0; P.speed = 0; P.h = P.rh = Math.atan2(-dx, -dz);   // (its slot + 1: a person reused by the crowd meanwhile has 0 and is let go) (facing the blow: he falls away from it) (0.47.0: this was inside the comment: he fell the wrong way and slid)
    P.clip = KB; P.frame = 0;
    return true;
}
// (0.17.11) his balance: the damage he has taken lately (draining balDecay a second); a heavy blow knocks him down only past knockBal.
// O: a person or the player (fields bal, balT). true: down he goes (his balance back to 0)
let clock = 0;
export function staggers(O, dmg, heavy) {
    const b = Math.max(0, (O.bal || 0) - (clock - (O.balT || 0)) * TUNE.balDecay) + dmg;
    O.balT = clock; O.bal = b;
    if (!heavy || b < TUNE.knockBal) return false;
    O.bal = 0; return true;
}
export function knockOf(P) { for (let i = 0; i < KN.length; i++) if (KN[i].P === P) return KN[i]; return null; }
function stepKnocks(dt) {
    for (let i = 0; i < KN.length; i++) {
        const X = KN[i], P = X.P; if (!P) continue;
        if (P.knock !== i + 1) { X.P = null; continue; }                                  // (reused meanwhile)
        if (!P.on || P.rag >= 0 || P.hp <= 0) { X.P = null; P.knock = 0; continue; }   // (thrown by a car, dead: their own code)
        if (X.stop > 0) { X.stop -= dt * 1000; continue; }
        X.t += dt;
        const fall = KB.n / 30, lie = TUNE.knockLie, up = GU.n / 30 * 0.9;
        if (X.t < fall) {
            // slides back, fast then slowing (the clip's own travel, ~3 m, taken down to knockBack), not into a wall
            const u = X.t / fall, b = (1 - (1 - u) * (1 - u) * (1 - u)) * TUNE.knockBack * personScale(P), db = b - X.done;
            const nx = P.rx + X.dx * db, nz = P.rz + X.dz * db;
            if (!insideBuilding(nx, P.y + 0.6, nz)) { P.rx = P.x = nx; P.rz = P.z = nz; P.y = footAt(nx, nz); }
            X.done = b; P.clip = KB; P.frame = Math.min(KB.n - 1, X.t * 30);
        } else if (X.t < fall + lie) { P.clip = KB; P.frame = KB.n - 1; }
        else if (X.t < fall + lie + up) { P.clip = GU; P.frame = Math.min(GU.n - 1, (X.t - fall - lie) / up * (GU.n - 1)); }
        else {                                                        // up again: handed back
            X.P = null; P.knock = 0; P.w2 = 0;
            if (P.agent) P.agentUp = true; else { P.stand = true; P.clip = clipOf('idle'); P.frame = 0; P.rate = 1; }
        }
        if (P.knock) P.w2 = 0;
    }
}
export function reactLevel(P) { const X = reactOf(P); return X ? X.env : 0; }   // (checks: how far into its reaction one hit is)
function reactOf(P) { for (let i = 0; i < RX.length; i++) if (RX[i].P === P) return RX[i]; return null; }

// ---------------------------------------------------------------- the pose vector at this moment (for pose.js)
function ease(k, u) { return k === 1 ? u * u : k === 2 ? 1 - (1 - u) * (1 - u) * (1 - u) : k === 3 ? 1 : k === 4 ? u * u * (3 - 2 * u) : u; }
// pose of move M at time t (ms) for the parts [i0, i1) into out
function evalPart(M, t, out, i0, i1) {
    const G = MOVES.jab.pv[3];                 // the guard (every move starts from it and ends in it)
    if (!M || t <= 0) { for (let i = i0; i < i1; i++) out[i] = G[i]; return; }
    let p = 0; while (p < M.ends.length - 1 && t > M.ends[p]) p++;
    const t0 = p ? M.ends[p - 1] : 0, u = Math.min(1, Math.max(0, (t - t0) / (M.ends[p] - t0))), e = ease(M.ease[p], u);
    const A = p ? M.pv[p - 1] : G, Bv = M.pv[p];
    for (let i = i0; i < i1; i++) out[i] = A[i] + (Bv[i] - A[i]) * e;
}
// parts: hips + feet (lag 0), chest + head (lag 1), arms (lag 2): the kinetic chain
export function evalPose(Fz, out) {
    const M = Fz.m, t = Fz.t, L = M ? M.lag : null;
    evalPart(M, t, out, 0, 6); evalPart(M, t, out, 34, 38);
    evalPart(M, M ? t - L[1] : 0, out, 6, 12);
    evalPart(M, M ? t - L[2] : 0, out, 12, 34);
}
// the strike's weight now (0 guard .. 1 strike / contact): the IK pull and the body aim follow it
function strikeW(M, t) {
    if (!M) return 0;
    let p = 0; while (p < M.ends.length - 1 && t > M.ends[p]) p++;
    const t0 = p ? M.ends[p - 1] : 0, u = Math.min(1, Math.max(0, (t - t0) / (M.ends[p] - t0))), a = p ? M.wts[p - 1] : 0, b = M.wts[p];
    return a + (b - a) * (u * u * (3 - 2 * u));
}

// ---------------------------------------------------------------- the stance: his feet's spots on the ground (world)
function stance(x, z, h, body) {
    if (!crowd.J) return;
    const c = Math.cos(h), s = Math.sin(h), r = crowd.J.rest[body], sc = personScale(player.P);
    for (let k = 0; k < 2; k++) {
        const ax = STANCE[k * 2], az = STANCE[k * 2 + 1], th = k ? 18 : 14, ra = r[th + 2], rb = r[th + 3];
        const yaw = MOVES.jab.pv[3][34 + k * 2], cy = Math.cos(yaw), sy = Math.sin(yaw);
        const ox = rb[0] - ra[0], oz = rb[2] - ra[2];
        const bx = ax + cy * ox + sy * oz, bz = az - sy * ox + cy * oz;         // the ball (model): the ankle + the turned foot
        F.ball[k * 2] = x + (c * bx + s * bz) * sc; F.ball[k * 2 + 1] = z + (-s * bx + c * bz) * sc;
    }
    F.lockH = h;
}

// ---------------------------------------------------------------- input (src/sim/combat.js, fists): a press, his locked target
let wantT = null;
export const fightDev = { force: '' };   // (dev / checks: every press this move, e.g. 'cross')
export function fistInput(press, T) { if (press) { F.buf = TUNE.buffer / 1000; wantT = T; F.kick = false; } }
// (Stage 2) the kick: X with the fists when someone is within its reach in front (true: taken; else X jumps, src/main.js)
export function kickTry() {
    const p = player;
    if (!F.on || arms.cur !== 0 || !p.on || p.dead || p.air || p.knockT > 0 || !MOVES.kick.anim) return false;
    const T = pickTarget(meetAt(MOVES.round) + MOVES.round.step + 0.15, 0.95); if (!T || T.knock > 0) return false;
    F.buf = TUNE.buffer / 1000; wantT = T; F.kick = true; return true;
}
export function fightBusy() { return F.on && !!F.m; }
export function fightGuard() { return F.on && F.w > 0.01; }

function targetNow() {
    let T = wantT && wantT.on && wantT.hp > 0 && wantT.down <= 0 && !(wantT.knock > 0) ? wantT : null;
    if (!T) T = pickTarget(meetAt(MOVES.lunge) + MOVES.lunge.step + TUNE.hitSlack, 0.95);   // (anyone within a blow's reach first)
    if (!T) T = pickTarget(TUNE.faceRange, 0.95);   // (0.17.12: farther than any blow: faced, no blow into the air)
    if (T && T.knock > 0) T = null;                                   // (on the ground: no blow at him)
    return T;
}
function distTo(T) { if (!T) return 99; const dx = T.rx - player.x, dz = T.rz - player.z; return Math.sqrt(dx * dx + dz * dz); }
// the next move: an opener by distance, else the best of the routes from the last one (route weight, distance, a little chance)
// (0.17.12, owner: "it punches normal punches even when the enemy is not in my reach") the short blows reach this far (with
// their step in); past it, the lunge, in a chain too
function shortMax() { let m = 0; for (let i = 0; i < MOVE_LIST.length; i++) { const M = MOVE_LIST[i]; if (M.knock || M.kicked || (TUNE.clips && !M.anim)) continue; m = Math.max(m, M.reach[1] + M.step); } return m; }
function choose(prev, d) {
    if (TUNE.clips && MOVES.lunge.anim && d < 50 && d > shortMax() + 0.05 && !(prev === MOVES.lunge && F.prev2 === MOVES.lunge)) return MOVES.lunge;
    if (!prev) { for (let i = 0; i < OPEN.length; i++) if (d < OPEN[i][0] && (!TUNE.clips || MOVES[OPEN[i][1]].anim)) return MOVES[OPEN[i][1]]; return MOVES.jab; }
    let best = null, bs = -1e9;
    for (let i = 0; i < prev.nextM.length; i++) {
        const M = prev.nextM[i]; if (M === prev && F.prev2 === prev) continue;   // never the same three times
        if (TUNE.clips && !M.anim) continue;                                      // (no clip for it: the hook in the library)
        let fit = 0;
        if (d < 50) fit = d < M.reach[0] ? -(M.reach[0] - d) * 6 : d > M.reach[1] + M.step ? -(d - M.reach[1] - M.step) * 4 : d > M.reach[1] ? -0.3 : 0.5;
        const s = prev.nextW[i] + fit * 2 + rnd() * 0.6;
        if (s > bs) { bs = s; best = M; }
    }
    return best || MOVES.jab;
}
// (0.17.15) the kick button's combo: from far, the long roundhouse (it closes the gap); in reach, by the blow's place in the chain:
// the quick body kick, then the front kick, then the high round kick as the finisher (punches then kicks ends on the finisher too)
function kickMove(d, n) {
    if (d > meetAt(MOVES.kick) + 0.15 && !(n && F.prevM === MOVES.round)) return MOVES.round;
    return n === 0 ? MOVES.snap : n === 1 ? MOVES.kick : MOVES.mma;
}
function meetAt(M) { const K = TUNE.clips && M.anim && M.anim.fist; return K ? TUNE.chestR + K[1] * personScale(player.P) : M.reach[1] - 0.1; }
function startMove(M, T) {
    const p = player, d = distTo(T);
    // the crossfade from what he showed (walking, the guard, the punch before)
    const P = p.P; F.fc = P.clip; F.ff = P.frame; F.fade = TUNE.clips && P.clip ? TUNE.fade : 0;
    const K = TUNE.clips && M.anim ? M.ct : null;
    F.c0 = K ? K.c0 : M.c0; F.c1 = K ? K.c1 : M.c1; F.total = K ? K.total : M.total;
    F.chainAt = K ? K.rec0 : M.rec0 + (M.total - M.rec0) * M.cancelAt;
    F.clip = K ? clipOf(M.anim.clip) : null;
    F.m = M; F.t = 0; F.stop = 0; F.miss = 0; F.hitDone = false; F.hit = false; F.chain++; F.endT = 0;
    F.prev2 = F.prevM; F.prevM = M; F.side = M.side; F.V = T; F.aimOn = false;
    F.low = T && (TUNE.clips || rnd() < M.bodyChance || T.clip === COWER) ? 1 : 0;   // (the library's punches land at chest height)
    if (T) { p.wantH = p.h = Math.atan2(T.rx - p.x, T.rz - p.z); }
    // a step in when he is just out of reach (never past the move's reach)
    let st = 0; if (T && d > M.reach[1] - 0.05) st = Math.max(0, Math.min(M.step, d - (M.reach[1] - 0.1)));
    const KF = TUNE.clips && M.anim && M.anim.fist;                  // (the lunge: the fist onto his body's front)
    if (KF && T) st = Math.max(0, Math.min(M.step, d - TUNE.chestR - KF[1] * personScale(p.P)));
    F.stepX = Math.sin(p.h) * st; F.stepZ = Math.cos(p.h) * st; F.rootDone = 0; F.backDone = 0; F.slid = 0; F.age = 0;   // (0.47.0: the watchdog's clock)
    stance(p.x, p.z, p.h, p.P.body); F.ball0.set(F.ball);
    p.act = 'fight'; p.strike = true; p.strikeV = 0; p.speed = 0;
    F.last.id = M.id;
}
function endMove(cancel) {
    F.m = null; F.endT = 0; F.guardT = cancel ? 0 : TUNE.guardHold; F.stop = 0;
    if (player.act === 'fight') player.act = null;
    player.strike = false;
}
// can a press start a move now? (none running, or the running one is far enough into its recovery: a chain)
function tryStart() {
    const M = F.m;
    if (M) {
        if (F.stop > 0 || F.chain >= TUNE.maxChain) return false;
        if (F.t < F.chainAt) return false;
    } else if (F.endT * 1000 > TUNE.chainGrace || F.chain >= TUNE.maxChain) { F.chain = 0; F.prevM = null; F.prev2 = null; }
    const T = targetNow();
    if (F.kick) { F.kick = false; if (T) startMove(kickMove(distTo(T), F.chain), T); return true; }   // (him down meanwhile: the press dropped, no blow into the air)
    if (T && !fightDev.force && distTo(T) > meetAt(MOVES.lunge) + MOVES.lunge.step + TUNE.hitSlack) {   // (too far for any blow: he turns to him)
        player.wantH = player.h = Math.atan2(T.rx - player.x, T.rz - player.z); if (!F.m) F.chain = 0; return true;
    }
    startMove(fightDev.force && MOVES[fightDev.force] || (!T && TUNE.clips ? MOVES.jab : choose(F.chain ? F.prevM : null, distTo(T))), T);   // (no one: a jab in the air)
    return true;
}
// smoothstep between t0 and t1 (ms)
// (clips) his body on clip c at frame f, crossfaded from what he showed before (F.fc at F.ff) over TUNE.fade
function showClip(P, c, f, ms) {
    P.clip = c; P.frame = Math.min(c.n - 1, Math.max(0, f));
    if (F.fade > 0 && F.fc) { F.fade -= ms; P.clip2 = F.fc; P.frame2 = F.ff; P.w2 = Math.max(0, F.fade / TUNE.fade); } else P.w2 = 0;
}
function prog(t, a, b) { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }

// ---------------------------------------------------------------- the hit (at the contact moment)
function zoneY(Q, z) { const r = crowd.J.rest[Q.body], sc = personScale(Q); return Q.y + (z ? r[3][1] + 0.06 : r[5][1] + 0.08) * sc; }
// the contact point of move M's strike (world) into F.aim: the strike pose's fist, in his frame
function contactPoint(M) {
    const p = player, v = M.pv[1], o = M.side ? 23 : 12, sc = personScale(p.P), K = TUNE.clips && M.anim && M.anim.fist;
    const a = v[o], r = v[o + 1], h = K ? K[2] : v[o + 2] + F.low * (-0.32);
    const mx = K ? K[0] : r * Math.sin(a), mz = K ? K[1] : r * Math.cos(a), c = Math.cos(p.h), s = Math.sin(p.h);
    F.aim[0] = p.x + (c * mx + s * mz) * sc; F.aim[1] = p.y + h * sc; F.aim[2] = p.z + (-s * mx + c * mz) * sc;
}
// the target's zone point as seen from him (the surface toward him) into F.aim, if the strike can reach it (within fitMax)
function aimAt(Q) {
    contactPoint(F.m);
    let zy = zoneY(Q, F.low);
    if (TUNE.clips && F.m.anim && F.m.anim.fist) { const lo = Q.y + 0.85 * personScale(Q); zy = Math.max(lo, Math.min(zy, F.aim[1])); }   // (the lunge: low on his body)
    const zx = Q.rx, zz = Q.rz, rr = F.low ? TUNE.chestR : TUNE.headR;
    let dx = player.x - zx, dz = player.z - zz; const dl = Math.sqrt(dx * dx + dz * dz) || 1; dx /= dl; dz /= dl;
    const sx = zx + dx * rr, sz = zz + dz * rr, ex = sx - F.aim[0], ey = zy - F.aim[1], ez = sz - F.aim[2];
    const e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (e > TUNE.fitMax + TUNE.fistR + 0.04) return e;
    F.aim[0] = sx; F.aim[1] = zy; F.aim[2] = sz; return e;
}
function tryHit() {
    const p = player, M = F.m;
    // the aimed one first, then anyone else whose head / chest the fist reaches
    let best = null, be = 1e9, bz = F.low;
    const NE = crowd.extra.length;
    for (let k = -NE; k < crowd.active; k++) {
        const Q = k < 0 ? crowd.extra[k + NE] : crowd.list[k];
        if (!Q.on || Q === p.P || Q.rider || Q.hp <= 0 || Q.down > 0 || Q.rag >= 0 || Q.knock > 0 || hers(Q)) continue;
        const dx = Q.rx - p.x, dz = Q.rz - p.z; if (dx * dx + dz * dz > TUNE.hitPick * TUNE.hitPick) continue;
        let e = aimAt(Q) - (Q === F.V ? 0.02 : 0);
        // (0.17.12) in front of him and within the blow's reach: it lands (no need to aim exactly)
        if (e > TUNE.fitMax + TUNE.fistR + 0.04) { const d = Math.sqrt(dx * dx + dz * dz) || 1, c = (dx * Math.sin(p.h) + dz * Math.cos(p.h)) / d; if (c >= TUNE.hitCone && d <= meetAt(M) + TUNE.hitSlack) e = TUNE.fitMax + d * 0.01 - (Q === F.V ? 0.02 : 0); }
        if (e < be) { be = e; best = Q; }
    }
    if (!best || be > TUNE.fitMax + TUNE.fistR + 0.04) return false;
    if (aimAt(best) > TUNE.fitMax + TUNE.fistR + 0.04) {               // (the lenient one: the blow put on his surface)
        let dx = p.x - best.rx, dz = p.z - best.rz; const dl = Math.sqrt(dx * dx + dz * dz) || 1, rr = F.low ? TUNE.chestR : TUNE.headR;
        F.aim[0] = best.rx + dx / dl * rr; F.aim[1] = zoneY(best, F.low); F.aim[2] = best.rz + dz / dl * rr;
    }
    F.V = best; F.aimOn = true;
    const Q = best, dmg = M.dmg * stats.melee * (bz ? 0.9 : 1), hp0 = Q.hp === undefined ? 100 : Q.hp;
    const dummy = !!(Q.agent && Q.agent.tag === 'dummy');
    Q.hitHead = !bz;                                             // (agents.js / ragdoll.js: the library's Hit_Head or Hit_Chest)
    struck(Q); hurt(Q, dmg, p.x, p.z, false);
    const real = hp0 - (Q.hp === undefined ? 100 : Q.hp);
    punch(M.heavy);
    if (!arms.ring && !dummy) { alarm(p.x, p.z, 25); crime(p.x, p.z, 1, Q); }   // (0.47.0: Q, the victim: src/sim/cop.js excuses an officer's blow only on a suspect)
    F.hit = true; F.stop = M.hitstop;
    // the reaction: head / body, the push from the move's direction (his frame -> world), by the strength
    if (Q.hp > 0 && Q.rag < 0 && Q.down <= 0) {
        const pv = M.push, c = Math.cos(p.h), s = Math.sin(p.h), wx = c * pv[0] + s * pv[2], wz = -s * pv[0] + c * pv[2];
        // (Stage 2, clips) a heavy blow (the lunge, the third of a chain) knocks him down once his balance is gone (staggers)
        if (TUNE.clips && staggers(Q, dummy ? dmg : real, M.knock || (TUNE.chain3Knock && F.chain >= 3))) knockDown(Q, p.x, p.z, M.hitstop);
        let k = Math.max(TUNE.reactMin, Math.min(TUNE.reactMax, dmg / TUNE.refDmg)); if (real < dmg * 0.5 && !dummy) k *= 0.45;   // (blocked: a boxer's guard)
        startReact(Q, bz ? (M.heavy ? 'bodyHeavy' : 'bodyLight') : M.react, k, wx, wz, M.hitstop);
    }
    const L = F.last; L.zone = bz; L.dmg = Math.round(dmg); L.t = 0; L.x = F.aim[0]; L.y = F.aim[1]; L.z = F.aim[2]; L.hits++;
    return true;
}

// ---------------------------------------------------------------- one step (60 Hz). ok: on foot and free to fight (src/main.js)
export function fightTick(dt, ok) {
    const p = player, P = p.P, ms = dt * 1000;
    clock += dt;
    stepReacts(ms);
    if (KB) stepKnocks(dt);
    F.last.t += dt;
    if (!P || !F.on) { F.w = 0; return; }
    if (!IDLE) { IDLE = clipOf('idle'); COWER = clipOf('cower'); }
    const can = ok && p.on && !p.dead && p.knockT <= 0 && !p.air && arms.cur === 0 && (p.act === null || p.act === 'fight');
    if (!can) { if (F.m) endMove(true); F.buf = 0; F.guardT = 0; }
    if (can && F.buf > 0) { if (tryStart()) F.buf = 0; else if (!F.m || F.chain >= TUNE.maxChain) F.buf -= dt; }   // (a press during a move waits for its chain window: mashing chains)
    const M = F.m;
    if (M) {
        // base under the fight layer: standing (his breathing idle)
        F.idleT = (F.idleT + dt * 30) % IDLE.n; P.clip = IDLE; P.frame = F.idleT; P.w2 = 0;
        p.act = 'fight'; p.strike = true; p.strikeV = 0;
        if (F.stop > 0) F.stop -= ms;
        else {
            F.t += ms;
            // the step in: the lead foot, then the rear dragged after it; the body half way between
            const a = prog(F.t, M.stepT[0], M.stepT[1]), b = prog(F.t, M.dragT[0], M.dragT[1]), r = (a + b) * 0.5;
            F.ball[0] = F.ball0[0] + F.stepX * a; F.ball[1] = F.ball0[1] + F.stepZ * a;
            F.ball[2] = F.ball0[2] + F.stepX * b; F.ball[3] = F.ball0[3] + F.stepZ * b;
            const dr = r - F.rootDone; if (dr !== 0) { p.x += F.stepX * dr; p.z += F.stepZ * dr; F.rootDone = r; collideBody(p, 0.3); }
            // (clips) a clip whose recovery takes its own pelvis travel back (the lunge): he moves on as it does, so he stays forward
            if (F.clip && M.anim.back) {
                const K = M.ct, b = prog(F.t, K.b0, K.b1) * M.anim.back * personScale(P), db = b - F.backDone;
                if (db !== 0) { p.x += Math.sin(p.h) * db; p.z += Math.cos(p.h) * db; F.backDone = b; collideBody(p, 0.3); }
            }
            // (0.17.12, owner: "it needs to auto aim as long as the npc is in front of me") until the contact: turned onto him, and slid in
            // when he stepped back (at most TUNE.slide m a blow)
            const V = F.V;
            if (V && !F.hitDone && V.on && V.hp > 0 && !(V.knock > 0) && V.rag < 0) {
                const dx = V.rx - p.x, dz = V.rz - p.z, dv = Math.sqrt(dx * dx + dz * dz) || 1;
                let da = Math.atan2(dx, dz) - p.h; da -= Math.round(da / 6.2832) * 6.2832;
                const tr = TUNE.turnRate * dt; p.h += Math.max(-tr, Math.min(tr, da)); p.wantH = p.h;
                const want = dv - meetAt(M) - (1 - F.rootDone) * Math.hypot(F.stepX, F.stepZ);
                if (want > 0.02 && F.slid < TUNE.slide) { const sv = Math.min(want, TUNE.slideV * dt, TUNE.slide - F.slid); p.x += dx / dv * sv; p.z += dz / dv * sv; F.slid += sv; collideBody(p, 0.3); }
            }
            // aimed while striking (the IK pull toward him), checked during contact
            if (F.V && !F.hitDone && F.t > M.ends[0] * 0.5) { const e = aimAt(F.V); F.aimOn = e <= TUNE.fitMax + TUNE.fistR + 0.04; }
            if (!F.hitDone && F.t >= F.c0) { if (tryHit()) F.hitDone = true; else if (F.t >= F.c1) { F.hitDone = true; F.miss = TUNE.missRecovery; F.last.misses++; F.aimOn = false; F.chain = TUNE.maxChain; } }   // (0.47.0, COMBAT.md 4.2: a miss ends the chain; the next press opens a new one)
            if (F.t >= F.total + F.miss) endMove(false);
        }
        if (F.m && !((F.age += ms) <= F.total + F.miss + 1500)) endMove(true);   // (the watchdog: never stuck) (0.47.0: real time, hitstops too, and a NaN length: it could never fire before)
        if (F.m && F.clip) showClip(P, F.clip, Math.min(F.t, F.total) / (1000 / 30 / M.anim.rate), ms);
        F.fitW = F.aimOn ? strikeW(M, F.t - M.lag[2]) : 0;
        F.lowW = F.low * strikeW(M, F.t - M.lag[1]);
    } else {
        F.endT += dt; if (F.guardT > 0) F.guardT -= dt; F.fitW = 0; F.lowW = 0; if (can) stance(p.x, p.z, p.h, P.body);
        // (clips) after a punch, standing: the guard held (the clip's last frame, his fists up); moving or the guard over: his own clips
        if (TUNE.clips && F.clip) {
            if (can && F.guardT > 0 && p.speed < 0.3) { p.act = 'fight'; showClip(P, F.clip, F.clip.n - 1, ms); }
            else { if (p.act === 'fight' && !F.m) p.act = null; F.fc = F.clip; F.ff = F.clip.n - 1; F.fade = TUNE.fade; F.clip = null; F.guardT = 0; }
        } else if (F.fade > 0 && F.fc && !(P.w2 > 0.001)) { F.fade -= ms; P.clip2 = F.fc; P.frame2 = F.ff; P.w2 = Math.max(0, F.fade / TUNE.fade); }
    }
    // the layer: in while fighting / guarding (ZL held with the fists too), out when running or not free
    const want = !TUNE.clips && can && (F.m || F.guardT > 0 || arms.aim) && (F.m || p.speed < TUNE.guardRun) ? 1 : 0;   // (clips: no built pose)
    F.w = want ? Math.min(1, F.w + ms / TUNE.blendIn) : Math.max(0, F.w - ms / TUNE.blendOut);
    const legs = F.m || p.speed < 0.3 ? 1 : 0;
    F.legW = legs ? Math.min(1, F.legW + ms / TUNE.legBlend) : Math.max(0, F.legW - ms / TUNE.legBlend);
}
// every press reset (a weapon change, a car, death, the ring left): nothing carried over
export function fightReset() {
    if (F.m) endMove(true); F.buf = 0; F.guardT = 0; F.w = 0; F.chain = 0; for (let i = 0; i < RX.length; i++) RX[i].P = null;
    for (let i = 0; i < KN.length; i++) if (KN[i].P) { const P = KN[i].P; KN[i].P = null; P.knock = 0; if (P.agent) P.agentUp = true; }
}

// ---------------------------------------------------------------- the poses, each drawn frame (src/main.js livePoses)
// him first, then those reacting near the camera; rows from `slot`, at most `max`; each one drawn is pushed into `list`
export function fightPoses(slot, max, list, eyeX, eyeZ) {
    let n = 0;
    const P = player.P;
    if (F.on && P && P.on && player.on && F.w > 0.001 && P.rag < 0 && n < max) {
        buildFighter(P, F, evalPose, reactOf(P)); writeRow(P, slot + n); list.push(P); n++;
    }
    for (let i = 0; i < RX.length && n < max; i++) {
        const X = RX[i], Q = X.P; if (!Q || Q === P || Q.live >= 0 || Q.rag >= 0 || !Q.on || X.env < 0.001) continue;
        const dx = Q.rx - eyeX, dz = Q.rz - eyeZ; if (dx * dx + dz * dz > 40 * 40) continue;
        if (TUNE.clips) continue;                                   // (clips: the hit one plays the library's hit clip instead)
        buildReact(Q, X); writeRow(Q, slot + n); list.push(Q); n++;
    }
    return n;
}
export { MOVE_LIST, RX as reacts };
