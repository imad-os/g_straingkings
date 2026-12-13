// (0.53.0, owner: "the criminals are just standing and they do nothing: they need to do some criminal behaviour, like the one who
// stole a car can run away and I chase them, each case needs to be different") What each call's criminals are doing when the
// officer gets there, and how they take his coming (src/sim/cop.js calls in):
//   rob      one holds up a passer-by (hands up before his gun or knife); seen, he runs for it or turns on the officer
//   fight    two of them really fighting: blows, steps, flinches; they break it up, run or turn on him when he is close
//   snatch   a bag pulled from a passer-by's hands: he gets it loose as the officer comes and runs through the streets
//   vandal   a man smashing a parked car with a bat, glass and dents; he runs, or comes on with the bat
//   stolen   (0.54.0) the thief already at the wheel of the car he took, driving it through the streets (the GPS on it); the officer
//            close, a ram, a shot or the siren: he races off; a chase by car: rammed, shot up, boxed in or worn down the car stops,
//            then he runs, gives up or fights
//   sus      someone going round a parked car, trying its doors, looking over his shoulder
//   armed    two armed men shooting in the street; people run; they shoot it out
// Each suspect's state is cop.js's (A.sus.st); while it is 'calm' his script here runs. No allocation per step.
import { agents, spawnAgent, walkAgent, dressAgent, setHostile, freeAgent } from './agents.js';
import { npcDrive } from './missions.js';
import { carRoute } from './route.js';
import { carDamage } from './wreck.js';
import { drive } from './drive.js';
import { player } from './player.js';
import { arms } from './combat.js';
import { spawnFx } from '../world/fx.js';
import { alarm, clipOf } from '../world/people.js';
import { onStreet, insideLot, world } from '../world/world.js';
import { gunshot, impact, playSfx, carAlarm } from '../audio/sound.js';

const R = Math.random;
const VICTIMS = [[196, 62, 70, 40, 46, 70, 230, 230, 226, 1, 1], [236, 232, 222, 52, 60, 88, 30, 30, 32, 0, 3], [86, 128, 168, 60, 54, 48, 40, 34, 30, 0, 1], [58, 110, 92, 30, 32, 40, 220, 216, 206, 1, 1]];
const PV = [0, 0];
// from the middle of the street at (x, z) (heading h) to its pavement on side s: into PV; false: no free pavement
function pave(x, z, h, s) {
    const hx = Math.cos(h) * s, hz = -Math.sin(h) * s; let o = 0; while (o < 14 && onStreet(x + hx * o, z + hz * o, 0)) o += 0.5;
    for (const e of [1.6, 1.0, 0.6]) if (!insideLot(x + hx * (o + e), z + hz * (o + e))) { PV[0] = x + hx * (o + e); PV[1] = z + hz * (o + e); PV[2] = o; return true; }
    return false;
}
const REACT_D = { rob: 24, fight: 8, snatch: 46, vandal: 15, stolen: 40, sus: 12, armed: 48 };
export function reactDist(C) { return C.kind === 'stolen' && player.on ? 24 : C.kind === 'snatch' && player.on ? 24 : REACT_D[C.kind] || 14; }

// ---------------------------------------------------------------- the scene made (the suspects' natures and weapons: cop.js KINDS)
function suspect(C, K, i, x, z, h) {
    const A = spawnAgent(1, K.w[(R() * K.w.length) | 0], x, z, h); if (!A) return null;
    A.sus = { nat: K.nat.length > i ? K.nat[i] : K.nat[(R() * K.nat.length) | 0], st: 'calm', t: 0, hold: 0, found: '', act: C.kind, i, p: 0, q: R() * 2, cool: 1 + R(), path: null, pn: 0, pi: 0, lx: x, lz: z, stuck: 0 };
    A.tag = 'sus'; A.mode = 6; A.fh = h; A.P.noDie = false; C.sus.push(A); return A;
}
function victim(C, x, z, h) {
    const V = spawnAgent(1, 0, x, z, h); if (!V) return null;
    dressAgent(V, VICTIMS[(R() * VICTIMS.length) | 0]); V.friend = true; V.tag = 'victim'; V.mode = 6; V.fh = h; C.vic = V; C.vt = 0; return V;
}
export function makeCrime(C, K, E) {
    const s = R() < 0.5 ? 1 : -1; let ok = pave(C.x, C.z, C.h, s), sd = s; if (!ok) { sd = -s; ok = pave(C.x, C.z, C.h, sd); }
    if (!ok) { PV[0] = C.x + Math.cos(C.h) * 2.2 * s; PV[1] = C.z - Math.sin(C.h) * 2.2 * s; PV[2] = 3; sd = s; }
    const x = PV[0], z = PV[1], o = PV[2], fx = Math.sin(C.h), fz = Math.cos(C.h), rx = Math.cos(C.h) * sd, rz = -Math.sin(C.h) * sd;   // f: along the street, r: from the street to the houses
    const kx = C.x + rx * Math.max(0.5, o - 1.05), kz = C.z + rz * Math.max(0.5, o - 1.05), out = Math.atan2(rx, rz);   // k: at the kerb, for a parked car
    C.px = x; C.pz = z; C.out2 = out; C.phase = '';
    if (C.kind === 'rob' || C.kind === 'snatch') {
        const gap = C.kind === 'rob' ? 1.5 : 0.85, A = suspect(C, K, 0, x - fx * gap / 2, z - fz * gap / 2, C.h); victim(C, x + fx * gap / 2, z + fz * gap / 2, C.h + Math.PI);
        if (A && C.vic) { if (C.kind === 'rob') { A.pose = A.w === 2 ? 'aim' : 'talk'; A.poseF = A.w === 2 ? 5 : -1; C.vic.pose = 'cower'; } else { A.pose = 'push'; C.vic.pose = 'push'; } }
    } else if (C.kind === 'fight') {
        const A = suspect(C, K, 0, x - fx * 0.7, z - fz * 0.7, C.h), B = suspect(C, K, 1, x + fx * 0.7, z + fz * 0.7, C.h + Math.PI);
        if (A && B) { A.duel = B; B.duel = A; A.mode = B.mode = 8; }
    } else if (C.kind === 'armed') {
        for (let i = 0; i < K.n; i++) { const A = suspect(C, K, i, x + fx * (i * 3.2 - 1.6), z + fz * (i * 3.2 - 1.6), C.h + (i ? 0.5 : Math.PI - 0.5)); if (A) { A.w = K.w[i % K.w.length]; A.pose = 'aimUp'; A.poseF = 5; } }
    } else {                                                   // round a parked car: the thief, the vandal, the prowler
        C.car = E.parkCar(kx, kz, C.h); if (C.car) { C.car.npc = true; C.car.fixed = true; C.car.mission = 'call'; }
        const A = suspect(C, K, 0, kx + rx * 1.35 + fx * 0.3, kz + rz * 1.35 + fz * 0.3, out + Math.PI);
        if (A) { A.pose = C.kind === 'vandal' ? 'swingIdle' : 'interact'; A.poseF = C.kind === 'vandal' ? -1 : 0; }
        if (C.kind === 'stolen') { C.N = null; if (A && C.car) takeWheel(C, A, E, false); }   // (0.54.0, owner: "it must be driving it, and I can chase it by car": he drove off with it before the officer got there)
        C.kx = kx; C.kz = kz; C.rx = rx; C.rz = rz; C.fx = fx; C.fz = fz;
    }
    C.all = C.sus.length;
}
// out of his script: his own state takes over (flight, fight, hands up)
export function unscript(A) { A.duel = null; A.pose = ''; A.poseF = -1; if (A.mode === 8 || A.mode === 6) A.mode = 4; }

// ---------------------------------------------------------------- what they do until he is there (every step)
export function crimeStep(C, dt, E, px, pz) {
    for (let i = 0; i < C.sus.length; i++) {
        const A = C.sus[i], S = A.sus; if (!S || !A.on || A.P.hp <= 0) continue;
        if (S.st === 'drive') { driveStep(C, A, S, dt, E, px, pz); continue; }
        if (S.st === 'board') { boardStep(C, A, S, dt, E); continue; }
        if (S.st !== 'calm' || !S.act) continue;
        S.q += dt;
        if (S.act === 'armed') {                               // shots in the air, at the houses, shouting
            if ((S.cool -= dt) <= 0) {
                S.cool = S.p > 0 ? 0.22 + R() * 0.1 : 1.2 + R() * 2.2; S.p = S.p > 0 ? S.p - 1 : (A.w === 6 ? 3 : 1) + ((R() * 2) | 0);
                if (S.p > 0) { airShot(A); if (S.p === 1) A.fh += (R() - 0.5) * 1.6; }
            }
        } else if (S.act === 'vandal') {                       // a swing of the bat into the car, a step along it, again
            const c = clipOf('swing'), D = 1.75;
            if (S.p === 0) { A.pose = 'swing'; A.poseF = 0; S.q = 0; S.p = 1; }
            else {
                A.poseF = Math.min(c.n - 1, S.q / 1.2 * (c.n - 1));
                if (S.p === 1 && S.q > 0.55) {
                    S.p = 2; const V = C.car, x = A.x + Math.sin(A.h) * 1.0, z = A.z + Math.cos(A.h) * 1.0;
                    if (A.dist < 70) { const g = 1 - A.dist / 70; if (R() < 0.5) playSfx('glass', 0.7 * g, 0.95 + R() * 0.1); playSfx('impactMetal_heavy_00' + ((R() * 3) | 0), 0.8 * g, 0.9 + R() * 0.15); }
                    for (let k = 0; k < 6; k++) spawnFx(0, x, A.y + 1.05, z, (R() - 0.5) * 3, R() * 2.4, (R() - 0.5) * 3, 0.35, 0.03, 0.015, 1.3, 1.4, 1.5, 9);
                    if (V && V.hp > 22) { V.hp = Math.max(22, V.hp - 12); if (!V.rang) { V.rang = true; carAlarm(V.x, V.z); } }
                    alarm(x, z, 12);
                }
                if (S.q > D) { S.p = 0; if (R() < 0.35 && C.car) { const u = (R() - 0.5) * 2.6; S.p = 3; S.q = 0; walkAgent(A, C.kx + C.rx * 1.4 + C.fx * u, C.kz + C.rz * 1.4 + C.fz * u, 1.2); } }
                if (S.p === 3 && (A.mode !== 5 || S.q > 3)) { A.mode = 6; A.fh = C.out2 + Math.PI; S.p = 0; }
            }
        } else if (S.act === 'sus' || S.act === 'stolen') {    // at a door: bent to the lock; then (the prowler) a look round and on to the next one
            const c = clipOf('interact');
            if (S.p === 0) { A.pose = 'interact'; A.poseF = 8 + (Math.sin(S.q * 2.4) * 0.5 + 0.5) * Math.min(30, c.n - 10); if (S.act === 'stolen' ? false : S.q > 3.4) { S.p = 1; S.q = 0; A.pose = 'idle'; A.poseF = -1; } }
            else if (S.p === 1) { A.fh = C.out2 + Math.PI + (S.q < 0.9 ? 1.3 : S.q < 1.8 ? -1.5 : 0); if (S.q > 2.4) { S.p = 2; S.q = 0; S.k = ((S.k || 0) + 1) % 4; goDoor(C, A, S.k); } }
            else if (A.mode !== 5 || S.q > 6) { A.mode = 6; A.fh = Math.atan2(C.kx - A.x, C.kz - A.z); if (S.k > 1) A.fh = C.out2; S.p = 0; S.q = 0; }
            if (S.act === 'stolen' && C.car && !C.car.rang && A.dist < 90) { C.car.rang = true; carAlarm(C.car.x, C.car.z); }
        } else if (S.act === 'rob') { if (A.w !== 2) { A.talk = 0.5; } }   // (the knife: he talks with it)
    }
    victimStep(C, dt, E);
}
function goDoor(C, A, k) { const s = k > 1 ? -1.45 : 1.45, u = k === 0 || k === 3 ? 0.4 : -0.8; walkAgent(A, C.kx + C.rx * s + C.fx * u, C.kz + C.rz * s + C.fz * u, 1.2); }
function airShot(A) {
    const w = A.w, hx = Math.sin(A.h), hz = Math.cos(A.h), x = A.x + hx * 0.35, y = A.y + 1.95, z = A.z + hz * 0.35, g = 1 - Math.min(1, A.dist / 130);
    spawnFx(0, x, y, z, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0); if (g > 0.05) gunshot((w === 6 ? 1.1 : 0.85) * g, false, 1, w === 6 ? 'rifle' : '');
    alarm(A.x, A.z, 45);
}
// the one robbed: hands up, then (the robber gone or held) points after him, thanks the officer, walks on
function victimStep(C, dt, E) {
    const V = C.vic; if (!V) return; if (!V.on || V.tag !== 'victim' || V.P.hp <= 0) { C.vic = null; return; }
    const A = C.sus[0], S = A && A.sus;
    if (S && S.st === 'calm') return;
    C.vt += dt;
    if (!C.vs) { C.vs = 1; C.vt = 0; V.pose = ''; V.mode = 6; V.talk = 5; if (A) V.fh = Math.atan2(A.x - V.x, A.z - V.z); E.victim(S && S.st === 'flee' ? 'vic_run' : 'vic_help'); }
    else if (C.vs === 1) { if (A && S && S.st === 'flee') V.fh = Math.atan2(A.x - V.x, A.z - V.z); if (C.vt > 6) { C.vs = 2; releaseVictim(C); } }
}
export function releaseVictim(C) { const V = C.vic; C.vic = null; if (V && V.on && V.tag === 'victim') { V.tag = ''; V.friend = true; V.civ = true; V.pose = ''; V.mode = 3; } }

// ---------------------------------------------------------------- how he takes the officer's coming: what he does next
// 'flee' 'fight' 'stop' 'board'
export function crimeReact(C, A) {
    const r = R(), S = A.sus;
    switch (C.kind) {
        case 'rob': return A.w === 2 ? (r < 0.4 ? 'fight' : 'flee') : r < 0.25 ? 'fight' : 'flee';
        case 'snatch': return 'flee';
        case 'fight': return r < 0.55 ? 'flee' : 'fight';         // (0.54.0, owner: "the criminals must never stay standing still, they either run or drive to escape or fight")
        case 'vandal': return r < 0.4 ? 'fight' : 'flee';
        case 'stolen': return C.car && C.car.hp > 0 ? 'board' : 'flee';
        case 'sus': return r < 0.7 ? 'flee' : 'fight';
        case 'armed': return S.i === 1 && r < 0.2 ? 'flee' : 'fight';
    }
    return '';
}

// ---------------------------------------------------------------- the stolen car
export function boardCar(C, A) { const S = A.sus; S.st = 'board'; S.t = 0; S.q = 0; unscript(A); walkAgent(A, C.car.x - Math.cos(C.car.h) * -1.25 * sideOf(C, A), C.car.z + Math.sin(C.car.h) * -1.25 * sideOf(C, A), 3.4); }
function sideOf(C, A) { return (A.x - C.car.x) * Math.cos(C.car.h) - (A.z - C.car.z) * Math.sin(C.car.h) >= 0 ? 1 : -1; }
function boardStep(C, A, S, dt, E) {
    S.q += dt; if (!C.car) { S.st = 'calm'; return; }
    if (S.q < 1.1) return;                                      // (the door, the seat)
    playSfx('impactMetal_heavy_001', Math.max(0, 0.4 * (1 - A.dist / 60)), 0.85);
    takeWheel(C, A, E, true);
}
// (0.54.0) the thief at the wheel: cruising with the car as if it were his (flee false: he has not seen the officer yet), or racing off
function takeWheel(C, A, E, flee) {
    const c = C.car, S = A.sus; unscript(A); A.inCar = true; A.P.on = false;
    c.lights = 1; const N = C.N = { c, R: new Float32Array(1024), n: 0, i: 0, s: 0, v: 0, hp: 100, hitF: 0, dead: false, wt: 0, mh: 0, spin: 0, go: true, ghost: 2.5, stuck: 0, hitT: 0, cor: 0, far: 0, t: 0, flee: false, ft: 0 }; c.chase = N;
    runTo(N, E); S.st = 'drive'; S.t = 0; E.follow(c.x, c.z, true);
    if (flee) carFlee(C, E);
}
// he has seen the officer (cop.js: close, the siren), or the car was rammed or shot at: away at full speed, the chase is on
export function carFlee(C, E) { const N = C.N; if (!N || N.flee) return; N.flee = true; N.ft = 0; E.radio('pursuit'); E.say('cs_drives', 0); E.follow(N.c.x, N.c.z, true); }
// somewhere 500-800 m off, ahead rather than back
function runTo(N, E) {
    for (let k = 0; k < 6; k++) {
        const a = N.c.h + (R() - 0.5) * (1.6 + k * 0.8), d = 500 + R() * 300, p = E.roadAt(N.c.x + Math.sin(a) * d, N.c.z + Math.cos(a) * d); if (!p) continue;
        // (the GPS's way, not npcRoute: the traffic's network starts at its next junction, up to 300 m off: the car leapt there)
        N.n = carRoute(N.c.x, N.c.z, p[0], p[1], N.R, 512); N.i = 0; N.s = 0;
        if (N.n > 2 && (k > 3 || (N.R[2] - N.c.x) * Math.sin(N.c.h) + (N.R[3] - N.c.z) * Math.cos(N.c.h) > 0)) return;
    }
    if (N.n < 2) { N.R[0] = N.c.x; N.R[1] = N.c.z; N.R[2] = N.c.x + Math.sin(N.c.h) * 60; N.R[3] = N.c.z + Math.cos(N.c.h) * 60; N.n = 2; N.i = 0; N.s = 0; }
}
function driveStep(C, A, S, dt, E, px, pz) {
    const N = C.N, c = N.c; N.t += dt; if (N.hitT > 0) N.hitT -= dt; if (N.hitF > 0) N.hitF -= dt;
    const d = Math.hypot(c.x - px, c.z - pz);
    if (N.hp > 0) {
        c.bk = 0;
        if (npcDrive(N, dt, N.flee ? (d < 60 ? 16.5 : 13.5) * (0.6 + 0.4 * N.hp / 100) : 9.5)) runTo(N, E);   // (0.54.0: unseen, at a town speed)
        if (N.v < 0.6) { if ((N.stuck += dt) > 1.6) { N.ghost = 3; N.stuck = 0; } } else N.stuck = 0;
        ram(N);
        if (!N.flee) { if (N.hp < 100) carFlee(C, E); }         // (0.54.0: rammed or shot at before he saw the officer)
        else {
            N.ft += dt;
            if (d < 8 && N.v < 2.2 && drive.on) N.cor += dt; else N.cor = Math.max(0, N.cor - dt * 0.5);   // (boxed in)
            if (N.cor > 0.6) N.hp -= dt * 45;                   // (0.55.0: pinned, the takedown bar fills in a second or two, not at once)
            if (N.ft > 80 && d < 70) N.hp -= dt * 5;            // (pushed hard that long, the car gives out) (0.54.0: from the chase's start)
        }
    } else { N.wt += dt; N.v = Math.max(0, N.v - dt * 9); c.bk = 1; N.R && npcCoast(N, dt); if (R() < dt * 8) spawnFx(1, c.x + Math.sin(c.h) * 1.7, c.y + 1.0, c.z + Math.cos(c.h) * 1.7, (R() - 0.5) * 0.6, 1.2, (R() - 0.5) * 0.6, 2.2, 0.5, 1.8, 0.45, 0.44, 0.44, -0.1); }
    c.hp = Math.max(26, N.hp); A.x = c.x; A.z = c.z; A.y = c.y; A.dist = d; C.x = c.x; C.z = c.z;
    E.follow(c.x, c.z, false);
    N.far = N.flee && d > 260 ? N.far + dt : 0;                 // (0.54.0: only once the chase is on; a little more room)
    if (N.far > 12) { S.st = 'escaped'; return; }
    if (N.hp <= 0 && !N.dead) wreckCar(N, E);                    // (0.55.0: the bar full, the crash at once, whatever emptied it)
    if (N.dead && N.v < 0.3 && N.wt > 0.8) bail(C, A, S);       // (a moment to see it skid to a stop)
}
function npcCoast(N, dt) { const n = N.n; N.i = Math.min(N.i, n - 2); const c = N.c, h = N.dead ? N.mh : c.h; c.x += Math.sin(h) * N.v * dt; c.z += Math.cos(h) * N.v * dt; if (N.spin) { c.h += N.spin * dt; N.spin *= Math.max(0, 1 - dt * 1.8); } }   // (0.55.0: wrecked, it skids on the way it was going while it spins)
// (0.55.0) the takedown bar full: the car is done for. A crash: sparks and smoke, a knock, it skids round and stops; then he is out
function wreckCar(N, E) {
    const c = N.c; N.dead = true; N.hp = 0; N.mh = c.h; N.spin = (R() < 0.5 ? -1 : 1) * (2.2 + R() * 1.2); impact(0.9, 2);
    for (let k = 0; k < 14; k++) spawnFx(0, c.x + (R() - 0.5) * 2, c.y + 0.5, c.z + (R() - 0.5) * 2, (R() - 0.5) * 6, R() * 3.5, (R() - 0.5) * 6, 0.35, 0.05, 0.02, 1.8, 1.4, 0.8, 9);
    for (let k = 0; k < 5; k++) spawnFx(1, c.x + Math.sin(c.h) * 1.7, c.y + 0.9, c.z + Math.cos(c.h) * 1.7, (R() - 0.5) * 1.2, 1.5 + R(), (R() - 0.5) * 1.2, 2.6, 0.6, 2.4, 0.4, 0.4, 0.4, -0.1);
    E.say('cs_crash', 0);
}
// his car into it: the closing speed hurts it, a breath between two knocks
function ram(N) {
    if (!drive.on || N.hitT > 0) return;
    const v = drive.veh, c = N.c, dx = c.x - v.px, dz = c.z - v.pz, d = Math.hypot(dx, dz); if (d > 6 || d < 0.01) return;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), al = dx * fx + dz * fz, sd = dx * fz - dz * fx; if (Math.abs(al) > 4.9 || Math.abs(sd) > 2.3) return;
    const close = (v.vx - fx * N.v) * dx / d + (v.vz - fz * N.v) * dz / d; if (close < 1.2) return;
    N.hp -= Math.min(34, 10 + close * 3); N.v *= 0.55; N.hitT = 0.6; N.hitF = 0.45;   // (0.55.0: each knock a step of the takedown bar, from a sixth for a nudge to a third for a hard ram; hitF: the bar's flash)
    impact(Math.min(1, close / 10), 2);                       // (0.56.0: was inside the comment above: no knock heard)
    for (let k = 0; k < 6; k++) spawnFx(0, v.px + dx * 0.5, v.py + 0.3, v.pz + dz * 0.5, (R() - 0.5) * 4, R() * 2.5, (R() - 0.5) * 4, 0.3, 0.05, 0.02, 1.8, 1.4, 0.8, 9);
}
// the car done for: out at the driver's door; cop.js goes on with what he does then (S.next)
function bail(C, A, S) {
    const c = C.N.c, hx = Math.cos(c.h), hz = -Math.sin(c.h); let s = 1; if (insideLot(c.x + hx * 1.5, c.z + hz * 1.5)) s = -1;
    A.inCar = false; A.P.on = true; A.x = A.px = c.x + hx * 1.45 * s; A.z = A.pz = c.z + hz * 1.45 * s; A.h = A.P.rh = Math.atan2(hx * s, hz * s); A.speed = 0; A.hitT = 0.4; A.act = 0; A.P.rx = A.x; A.P.rz = A.z; A.P.y = c.y;
    freeCar(C); const r = R(); S.act = ''; S.t = 0; S.next = r < 0.65 ? 'flee' : 'fight'; S.st = 'out';   // (0.54.0: out of the car he runs or fights, never just stands)
}
export function freeCar(C) { const c = C.car; C.N = null; if (!c) return; c.npc = false; c.fixed = false; c.mission = ''; c.chase = null; c.lights = 0; c.bk = 0; C.car = null; }   // (left there as any car; far off and old it goes: garage.js strayStep)
