// (0.53.0, owner: "when arresting criminals it should show the handcuffs and the arresting animation") The arrest, played: the
// suspect is made to turn his back (lifted off the ground first when he lies there), the officer steps up behind him, takes one
// wrist and then the other behind his back, the cuffs close on each (real meshes: src/world/weapons.js buildAcc 12-15), a hand
// on his shoulder, done. The suspect keeps the cuffs on and his arms behind him, standing and walking. Booked, he does not vanish:
// a police car comes for him along the streets, he is walked to its back door, and it drives off with him. The poses are built on
// the CPU into live rows (src/sim/fight/pose.js buildCuffed / buildReach), as the fists and the guns are. No allocation per step
// (a prisoner's car: once per arrest).
import { player, camRoom } from './player.js';
import { agents, walkAgent, freeAgent, spawnAgent } from './agents.js';
import { buildCuffed, buildReach, writeRow, WRISTS } from './fight/pose.js';
import { npcMake, npcDrive, npcFree } from './missions.js';
import { carRoute } from './route.js';
import { clipOf } from '../world/people.js';
import { playSfx } from '../audio/sound.js';
import { world } from '../world/world.js';

export const AR = { on: false, kind: '', A: null, t: 0, ph: 0, h: 0, sx: 0, sz: 0, rise: 0, f0: 0, side: 1, pitch: 0.16, kl: 0, kr: 0, kh: 0, done: null, me: 0, n: 0 };   // ph: 0 lifting him / stepping up, 1 the hands; kl / kr: the officer's hands on the left / right wrist; me: his own arms behind him (arrested himself)
const CAMS = [1.2, 0.8, 1.7, 0.5, 2.1];                       // where the camera may stand (rad from the line the two stand on)
const GAP = 0.66;                                              // the officer's place behind him (m)
const T_R = 0.15, T_L = 1.05, T_IN = 0.55, T_END = 2.35;       // the right wrist, the left wrist: when each starts, how long; the end
function ss(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
function ang(a) { return a - Math.round(a / 6.283185) * 6.283185; }
export function arrestBusy() { return AR.on; }
// kind 'cuff' or 'search'; done(ok) at the end (ok false: broken off)
export function arrestStart(A, kind, done) {
    if (AR.on || !player.on || !A || !A.on) return false;
    const dx = A.x - player.x, dz = A.z - player.z;
    AR.on = true; AR.kind = kind; AR.A = A; AR.t = 0; AR.ph = 0; AR.done = done; AR.kl = AR.kr = AR.kh = 0; AR.n++;
    AR.h = Math.hypot(dx, dz) > 0.2 ? Math.atan2(dx, dz) : player.h;
    AR.rise = A.pose === 'getUp' || A.faint >= 0 ? 1 : 0; AR.f0 = A.faint >= 0 ? A.fbase : 0;   // lying, or out cold (0.53.0): up first, from where he lies
    if (A.faint >= 0) { A.faint = -0.5; A.fup = 0; }
    // the camera comes round to the side, the clearest one (a wall, a car in the way), the nearer first
    const near = Math.sin(player.camYaw - AR.h) >= 0 ? 1 : -1, cx = A.x - Math.sin(AR.h) * 0.4, cz = A.z - Math.cos(AR.h) * 0.4; let best = -1; AR.side = near * 1.2; AR.pitch = 0.16;
    for (let k = 0; k < CAMS.length; k++) for (let s = 0; s < 2; s++) for (let q = 0; q < 2; q++) {
        const a = CAMS[k] * (s ? -near : near), pt = q ? 0.5 : 0.16, r = camRoom(cx, cz, AR.h + a, pt, 3.4) - k * 0.35 - s * 0.2 - q * 0.6; if (r > best) { best = r; AR.side = a; AR.pitch = pt; }
    }
    A.mode = 6; A.speed = 0; A.fh = AR.rise ? A.h : AR.h; A.act = 0; A.hitT = 0; if (!AR.rise) { A.pose = 'idle'; A.poseF = -1; }
    return true;
}
export function arrestStop(ok) {
    if (!AR.on) return; const A = AR.A, f = AR.done; AR.on = false; AR.A = null; AR.done = null; AR.kl = AR.kr = AR.kh = 0;
    if (!ok && AR.kind === 'cuff' && A && A.on) { A.cuff = 0; A.cl = A.cr = 0; }
    if (f) f(ok);
}
// in place of his own steps while it plays (src/main.js update); true = it has him
export function arrestPlayer(dt) {
    player.arrK = Math.max(0, Math.min(1, (player.arrK || 0) + (AR.on ? dt : -dt) * 1.8));   // (the camera nearer)
    if (!AR.on) return false;
    const A = AR.A, p = player;
    if (!A.on || A.P.hp <= 0 || A.P.down > 0 || A.P.knock > 0 || A.P.rag >= 0 || p.dead || p.hurtT > 0.4 || p.knockT > 0) { arrestStop(false); return false; }
    AR.t += dt;
    // the camera round to the side, so the cuffs show between the two
    p.camYaw += ang(AR.h + AR.side - p.camYaw) * Math.min(1, dt * 2.6); p.camPitch += (AR.pitch - p.camPitch) * Math.min(1, dt * 3); p.lookT = 0;
    // he steps up behind him
    const gx = A.x - Math.sin(AR.h) * GAP - p.x, gz = A.z - Math.cos(AR.h) * GAP - p.z, gd = Math.sqrt(gx * gx + gz * gz);
    let sp = gd > 0.04 ? Math.min(1.7, gd * 5) : 0;
    if (sp > 0) { const m = Math.min(gd, sp * dt) / gd; p.x += gx * m; p.z += gz * m; }
    p.speed += (sp - p.speed) * Math.min(1, dt * 10); if (sp === 0 && p.speed < 0.15) p.speed = 0;
    p.h += ang((gd > 0.7 ? Math.atan2(gx, gz) : AR.h) - p.h) * Math.min(1, dt * 9); p.aimPose = false;
    if (AR.ph === 0) {
        if (AR.rise) {                                         // lifted to his feet, turned away
            const c = clipOf('getUp'); A.pose = 'getUp'; A.poseF = AR.f0 + Math.min(1, AR.t / 1.25) * (c.n - 1 - AR.f0); AR.kh = ss(AR.t / 0.5);
            if (AR.t >= 1.25) { AR.rise = 0; A.pose = 'idle'; A.poseF = -1; A.fh = AR.h; AR.t = 0.0; }
        } else { A.fh = AR.h; AR.kh = Math.max(0, AR.kh - dt * 3); if ((gd < 0.1 && Math.abs(ang(A.h - AR.h)) < 0.12 && AR.t > 0.45) || AR.t > 2.2) { AR.ph = 1; AR.t = 0; } }
        return true;
    }
    const t = AR.t;
    if (AR.kind === 'search') {                                // both hands down his sides, pockets, back up
        AR.kh = ss(t / 0.35) * (1 - ss((t - 1.75) / 0.35));
        if (t > 2.1) arrestStop(true);
        return true;
    }
    A.cr = ss((t - T_R) / T_IN); A.cl = ss((t - T_L) / T_IN);
    AR.kr = ss(t / T_R) * (1 - ss((t - 1.75) / 0.3)); AR.kl = ss((t - 0.75) / 0.3) * (1 - ss((t - 1.85) / 0.35));
    AR.kh = ss((t - 1.85) / 0.35);
    if (A.cuff < 1 && t >= T_R + T_IN + 0.06) { A.cuff = 1; click(); }
    if (A.cuff < 2 && t >= T_L + T_IN + 0.06) { A.cuff = 2; click(); }
    if (t >= T_END) arrestStop(true);
    return true;
}
function click() { playSfx('impactMetal_light_000', 0.4, 1.75 + Math.random() * 0.15); }   // (a recording of light metal, short and high: the ratchet closing)

// ---------------------------------------------------------------- the poses, each drawn frame (src/main.js livePoses)
const RT = new Float32Array(6);
export function arrestPoses(slot, max, list, eyeX, eyeZ) {
    let n = 0; const P = player.P, L = agents.list;
    if (AR.me > 0.001 && P && P.on && player.on && P.live < 0 && n < max) { buildCuffed(P, AR.me, AR.me); writeRow(P, slot + n); list.push(P); n++; }   // (he is the one arrested)
    for (let i = 0; i < L.length && n < max; i++) {
        const A = L[i], Q = A.P; if (!A.on || A.inCar || !Q.on || Q.live >= 0 || Q.rag >= 0 || Q.down > 0 || (A.cl < 0.001 && A.cr < 0.001)) continue;
        const dx = Q.rx - eyeX, dz = Q.rz - eyeZ; if (dx * dx + dz * dz > 3600) continue;
        buildCuffed(Q, A.cl, A.cr); writeRow(Q, slot + n); list.push(Q); n++;
        if (AR.on && A === AR.A) for (let k = 0; k < 6; k++) RT[k] = WRISTS[k];
    }
    if (!AR.on || !P || !P.on || P.live >= 0 || n >= max) return n;
    const A = AR.A, s = Math.sin(A.h), c = Math.cos(A.h); let kl = AR.kl, kr = AR.kr;
    if (AR.kind === 'search') {
        const u = Math.sin(Math.min(1, Math.max(0, (AR.t - 0.3) / 1.4)) * 3.14159), y = A.y + 1.36 - u * 0.5, w = 0.2;   // (from under his arms to the pockets and back)
        kl = kr = AR.kh; side(A, s, c, w, y, 0); side(A, s, c, -w, y, 3);
    } else if (AR.rise) { kl = kr = AR.kh * 0.9; side(A, s, c, 0.18, A.y + 0.75, 0); side(A, s, c, -0.18, A.y + 0.75, 3); }
    else {
        if (A.cr < 0.001 && A.cl < 0.001) return n;
        if (AR.kh > 0) { const y = A.y + 1.42; kl = Math.max(kl, AR.kh); const x = A.x + c * 0.17 - s * 0.08, z = A.z - s * 0.17 - c * 0.08, k = AR.kh; RT[0] += (x - RT[0]) * k; RT[1] += (y - RT[1]) * k; RT[2] += (z - RT[2]) * k; }   // (the left hand up on his shoulder)
    }
    buildReach(P, kl, kr, RT); writeRow(P, slot + n); list.push(P); n++;
    return n;
}
function side(A, s, c, w, y, o) { RT[o] = A.x + c * w - s * 0.05; RT[o + 1] = y; RT[o + 2] = A.z - s * w - c * 0.05; }

// ---------------------------------------------------------------- the prisoner's car: from out of sight along the streets, he is
// walked to its back door, it drives away with him
export const CUST = [];
export function custody(A, roadAt, fast) {   // (0.57.0: fast, sent to the station: nearer, quicker, an officer walks him in)
    A.sus = null; A.tag = 'custody'; A.mode = 6; A.fh = A.h; A.pose = ''; A.poseF = -1; A.hostile = false; A.P.threat = false;
    if (CUST.length >= 3) { letGone(0); }
    const C = { A, N: null, st: 0, t: 0, wait: 0, dx: 0, dz: 0, off: 0, held: 0, tries: 0, lx: 0, lz: 0, fast: !!fast, O: null, esc: false }; CUST.push(C);
    for (const B of CUST) if (B !== C && B.N && B.st < 2 && B.A && Math.hypot(B.A.x - A.x, B.A.z - A.z) < 15) { C.N = B.N; C.share = true; return; }   // (two taken at one place: one car)
    const b = AR.h + Math.PI; let best = null, bn = 1e9;
    const far = fast ? 70 : 120, near = fast ? 40 : 75;
    for (let k = 0; k < 10; k++) {                             // the start with the shortest real way, at least 80 m away (sent: 40 m)
        const a = b + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.6, p = roadAt(A.x + Math.sin(a) * far, A.z + Math.cos(a) * far); if (!p || Math.hypot(p[0] - A.x, p[1] - A.z) < near) continue;
        const n = carRoute(p[0], p[1], A.x, A.z, WAY, 512); let d = 0; for (let i = 1; i < n; i++) d += Math.hypot(WAY[i * 2] - WAY[i * 2 - 2], WAY[i * 2 + 1] - WAY[i * 2 - 1]);
        if (n > 1 && d < bn) { bn = d; best = [p[0], p[1]]; }
    }
    if (!best) return;
    const N = C.N = npcMake('police', best[0], best[1], [0.9, 0.9, 0.9]); N.c.lights = 6; N.c.mission = 'custody'; N.c.hp = 100; N.c.dk = 0; N.c.mdl = 1; N.stuck = 0;
    N.n = carRoute(N.c.x, N.c.z, A.x, A.z, N.R, 512); N.i = 0; N.s = 0;
    if (N.n < 2) { N.R[0] = N.c.x; N.R[1] = N.c.z; N.R[2] = A.x; N.R[3] = A.z; N.n = 2; }
    if (fast) N.v = 12;                                         // (already at speed, its lights on: on its way at once)
}
// (0.57.0) the officer who walks him in: out of the way
function offO(C) { if (C.O && C.O.on && C.O.tag === 'escort') freeAgent(C.O); C.O = null; }
const WAY = new Float32Array(1024);
function letGone(i) {
    const C = CUST[i]; CUST.splice(i, 1);
    if (C.A && C.A.on && C.A.tag === 'custody') freeAgent(C.A);
    offO(C);
    if (C.N && !CUST.some(B => B.N === C.N)) npcFree(C.N);
}
// at a station: he walks in at its door (x, z), and is gone inside
export function intoStation(A, x, z) {
    A.sus = null; A.tag = 'custody'; A.pose = ''; A.poseF = -1; A.hostile = false; A.P.threat = false; walkAgent(A, x, z, 1.5);
    if (CUST.length >= 4) letGone(0);
    CUST.push({ A, N: null, st: 3, t: 0, wait: 0, dx: x, dz: z, off: 0, held: 0, tries: 0, lx: A.x, lz: A.z });
}
export function custodyStep(dt) {
    for (let i = CUST.length - 1; i >= 0; i--) {
        const C = CUST[i], A = C.A, N = C.N; C.t += dt;
        if (C.st === 3) {
            if (!A.on || A.tag !== 'custody') { CUST.splice(i, 1); continue; }
            if (A.mode !== 5) walkAgent(A, C.dx, C.dz, 1.5);
            if ((C.held += dt) > 1) { if (Math.hypot(A.x - C.lx, A.z - C.lz) < 0.5) A.thru = true; C.lx = A.x; C.lz = A.z; C.held = 0; }
            if (Math.hypot(A.x - C.dx, A.z - C.dz) < 1 || C.t > 45) letGone(i);
            continue;
        }
        const far = A ? Math.hypot(A.x - ME[0], A.z - ME[1]) : 0;
        if (A && (!A.on || A.tag !== 'custody' || A.P.hp <= 0)) { C.A = null; }
        if (C.A && (far > 110 || C.t > 100)) { letGone(i); continue; }
        if (!N) { if (!C.A || far > 45) letGone(i); continue; }
        if (!C.A && C.st < 2) { C.st = 2; C.t = 0; offO(C); away(N); }
        const lead = !CUST.some((B, j) => j < i && B.N === N);  // (a shared car: driven once)
        if (C.st === 0) {
            const there = lead ? npcDrive(N, dt, C.fast ? 19 : 12.5) : N.v < 0.3 && N.i >= N.n - 1, d = Math.hypot(N.c.x - A.x, N.c.z - A.z);
            if (lead) { if (N.v < 0.4 && !there) { if ((N.stuck += dt) > (C.fast ? 1.5 : 3)) { N.ghost = 4; N.stuck = 0; } } else N.stuck = 0; if (d < 13 && N.n > N.i + 2) N.n = N.i + 2; }
            if (there || (d < 9 && N.v < 0.5)) { C.st = 1; C.wait = 0; }
        } else if (C.st === 1) {                               // to the back door on his side
            if (lead) N.v = Math.max(0, N.v - dt * 7);
            const s = Math.sin(N.c.h), c = Math.cos(N.c.h), sd = (A.x - N.c.x) * c - (A.z - N.c.z) * s >= 0 ? 1 : -1;
            C.dx = N.c.x + c * sd * 1.35 - s * 0.55; C.dz = N.c.z - s * sd * 1.35 - c * 0.55;
            if (C.fast && !C.share && escort(C, A, N, s, c, sd, dt)) continue;   // (0.57.0: an officer gets out and comes for him first)
            // along his own side of the street first, level with the door, then across; held up by a parked car: round it
            const la = A.thru ? 0 : (A.x - N.c.x) * c - (A.z - N.c.z) * s, al = (A.x - N.c.x) * s + (A.z - N.c.z) * c, lev = Math.abs(la) > 3.2 && Math.abs(al + 0.55 - C.off) > 0.8;
            const gx = lev ? N.c.x + c * la + s * (C.off - 0.55) : C.dx, gz = lev ? N.c.z - s * la + c * (C.off - 0.55) : C.dz;
            if (A.mode !== 5 && Math.hypot(gx - A.x, gz - A.z) > 0.6) walkAgent(A, gx, gz, 1.6); else if (A.mode === 5) { A.gx = gx; A.gz = gz; }
            C.wait += dt; C.held += dt;
            if (C.O && A.mode === 5) { A.walkV = 2; const vx = A.gx - A.x, vz = A.gz - A.z, v = Math.hypot(vx, vz) || 1, ox = A.x - vx / v * 0.7 + vz / v * 0.4, oz = A.z - vz / v * 0.7 - vx / v * 0.4; if (C.O.mode !== 5) walkAgent(C.O, ox, oz, 2.2); else { C.O.gx = ox; C.O.gz = oz; } }   // (his hand on him, a step behind)
            if (C.held > 1) { if (Math.hypot(A.x - C.lx, A.z - C.lz) < 0.5) { C.off = C.off > 0 ? -C.off : 3.2 - C.off; if (++C.tries > 2) { A.thru = true; C.off = 0; } }   // (wedged for good: past it, rather than standing there)
                C.lx = A.x; C.lz = A.z; C.held = 0; }
            if (Math.hypot(C.dx - A.x, C.dz - A.z) < 0.8 || C.wait > 40) {
                freeAgent(A); C.A = null; playSfx('impactMetal_heavy_001', 0.25, 0.8);   // (in, the door shut)
                if (!C.O && CUST.some(B => B !== C && B.N === N && B.A)) { CUST.splice(i, 1); continue; }
                if (C.O && C.O.on) { C.st = 4; C.t = 0; continue; }   // (0.57.0: the officer back in at the front)
                C.st = 2; C.t = -0.8; away(N);
            }
        } else if (C.st === 4) {                               // (0.57.0) the officer back to his door, in, and off they go
            if (lead) N.v = Math.max(0, N.v - dt * 7);
            const O = C.O && C.O.on && C.O.tag === 'escort' ? C.O : null, s = Math.sin(N.c.h), c = Math.cos(N.c.h);
            if (O) { const sd = (O.x - N.c.x) * c - (O.z - N.c.z) * s >= 0 ? 1 : -1, fx = N.c.x + c * sd * 1.3 + s * 0.45, fz = N.c.z - s * sd * 1.3 + c * 0.45; if (O.mode !== 5) walkAgent(O, fx, fz, 2.4); else { O.gx = fx; O.gz = fz; } if (Math.hypot(O.x - fx, O.z - fz) > 0.7 && C.t < 6) continue; }
            offO(C); playSfx('impactMetal_heavy_001', 0.25, 0.9);
            if (CUST.some(B => B !== C && B.N === N && B.A)) { CUST.splice(i, 1); continue; }   // (another of them still to come: the car waits)
            C.st = 2; C.t = -0.5; away(N);
        } else {
            if (C.t > 0 && lead) { if (npcDrive(N, dt, 13)) away(N); if (N.v < 0.4) { if ((N.stuck += dt) > 3) { N.ghost = 4; N.stuck = 0; } } else N.stuck = 0; }
            if (Math.hypot(N.c.x - ME[0], N.c.z - ME[1]) > 130 || C.t > 60) letGone(i);
        }
    }
}
// (0.57.0) sent to the station: the officer out of the front door on his side, over to him (he waits, turned to him), then they walk
// to the back door together (src/sim/cop.js 'send'); true while it is still the officer's walk
function escort(C, A, N, s, c, sd, dt) {
    if (!C.O && !C.esc) {
        const fx = N.c.x + c * sd * 1.3 + s * 0.45, fz = N.c.z - s * sd * 1.3 + c * 0.45;
        agents.uni = 0; const O = spawnAgent(0, 0, fx, fz, N.c.h + sd * 1.5708); agents.uni = -1;
        C.esc = !O; if (O) { O.tag = 'escort'; O.friend = true; C.O = O; walkAgent(O, A.x, A.z, 2.6); playSfx('impactMetal_heavy_001', 0.2, 1.1); }
        C.wait = 0;
    }
    if (C.esc) return false;
    const O = C.O; if (!O || !O.on || O.tag !== 'escort') { C.O = null; C.esc = true; return false; }
    if (A.mode !== 5) { A.mode = 6; A.fh = Math.atan2(O.x - A.x, O.z - A.z); }
    const d = Math.hypot(O.x - A.x, O.z - A.z); C.wait += dt;
    if (d > 1.1 && C.wait < 8) { if (O.mode !== 5) walkAgent(O, A.x, A.z, 2.6); else { O.gx = A.x; O.gz = A.z; } return true; }
    C.esc = true; C.wait = 0; C.held = 0; C.lx = A.x; C.lz = A.z; return false;
}
function away(N) { const a = N.c.h, p = [N.c.x + Math.sin(a) * 400, N.c.z + Math.cos(a) * 400]; N.n = carRoute(N.c.x, N.c.z, p[0], p[1], N.R, 512); N.i = 0; N.s = 0; N.stuck = 0; if (N.n < 2) { N.R[0] = N.c.x; N.R[1] = N.c.z; N.R[2] = p[0]; N.R[3] = p[1]; N.n = 2; } }
export const ME = [0, 0];                                      // where the player is (src/sim/cop.js each step)
export function arrestReset() { arrestStop(false); for (let i = CUST.length - 1; i >= 0; i--) letGone(i); AR.me = 0; }
