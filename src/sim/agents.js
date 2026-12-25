// People who fight (Phase 2, DESIGN.md 5 and 16b): police officers and gang members, from one fixed pool of 14 drawn by the
// crowd's renderer (crowd.extra). They see him (a line of sight 4 times a second), run to where they last saw him, keep a
// distance that suits their weapon, step aside now and then, fire in bursts (less often on target when he runs, drives or is
// far), strike when close, flinch when hit, fall when killed (the body stays). An officer on a first offence (heat 1) tries to
// arrest him instead: close in, hold him for a moment (he can run). Officers also get back into their car (src/sim/police.js).
// No allocation per step.
import { vehicleHits } from './ragdoll.js';
import { crowd, newPerson, clipOf, alarm, footFrame, gaitOf, GAIT } from '../world/people.js';
import { world, sightBlocked, heightAt, onStreet, insideLot, footAt, pushPosts, openSea, GQ, groundV } from '../world/world.js';
import { player, collideBody, collideTraffic, room } from './player.js';
import { drive, damageCar } from './drive.js';
import { spawnFx } from '../world/fx.js';
import { gunshot, impact, punch } from '../audio/sound.js';
import { rng } from '../engine/math.js';
import { arms, hurt, crime, mark, WEAPONS } from './combat.js';
import { game, fate } from './state.js';
import { weather, season } from '../world/rain.js';
import { dressUniform, hatColOf, unitFor } from './uniforms.js';   // (0.42.0 the units' uniforms)
import { encHostile, encDeath, encGone, encPlayerHurt } from './focus.js';
import { MOVES, TUNE as FTUNE } from './fight/moves.js';
import { knockDown as knockPerson, staggers } from './fight/fight.js';
import { knockDown as knockPlayer } from './player.js';

const LEASH = 11, ROAM = 9;                         // (0.22.0) his partner: how far from him an enemy may be, how far she goes
const MAXA = 20, R = rng(5150);                     // (0.8.4: 20, the higher wanted levels' crews)
// their weapons (the same index as WEAPONS): 0 fists, 1 bat, 2 pistol, 3 SMG, 4 knife, 5 shotgun (deadly close, weak far:
// fall), 6 assault rifle (bursts, then a pause; accuracy before distance, his speed, his car); 7 a bottle (not thrown by them
// yet: they fight with their fists)
const AWP = [
    { melee: true, reach: 1.35, dmg: 7, rate: 0.95, clip: 'jab', hitAt: 0.4, range: 1.4, burst: 1, pause: 0, acc: 1, size: 0 },
    { melee: true, reach: 1.9, dmg: 15, rate: 1.35, clip: 'swing', hitAt: 0.45, range: 2, burst: 1, pause: 0, acc: 1, size: 0 },
    { melee: false, reach: 0, dmg: 8, rate: 0.5, clip: '', hitAt: 0, range: 34, burst: 3, pause: 1.5, acc: 0.5, size: 0.85 },
    { melee: false, reach: 0, dmg: 5, rate: 0.11, clip: '', hitAt: 0, range: 28, burst: 7, pause: 1.9, acc: 0.3, size: 0.62 },
    { melee: true, reach: 1.45, dmg: 14, rate: 0.75, clip: 'cross', hitAt: 0.38, range: 1.5, burst: 1, pause: 0, acc: 1, size: 0 },
    { melee: false, reach: 0, dmg: 24, rate: 1.1, clip: '', hitAt: 0, range: 20, burst: 1, pause: 1.5, acc: 0.8, size: 1.3, fall: true },
    { melee: false, reach: 0, dmg: 9, rate: 0.12, clip: '', hitAt: 0, range: 50, burst: 5, pause: 1.4, acc: 0.42, size: 1.1 },
    { melee: true, reach: 1.35, dmg: 7, rate: 0.95, clip: 'jab', hitAt: 0.4, range: 1.4, burst: 1, pause: 0, acc: 1, size: 0 }
];
for (const W of AWP) W.fists = W.melee && (W.clip === 'jab' || W.clip === 'cross');   // (Stage 2: fists fight with his moves)
// (0.68.0 Play together, docs/MULTIPLAYER_PLAN.md phase 4) the friend on foot in my town (src/main.js sets it each step): my enemies
// nearer him than me go for him; what they do to him adds up in dmg (from fx, fz), sent to his device, which hurts him
export const mateT = { on: false, x: 0, y: 0, z: 0, dmg: 0, fx: 0, fz: 0 };
function mateHurt(d, x, z) { mateT.dmg = Math.min(500, mateT.dmg + d); mateT.fx = x; mateT.fz = z; }
export const agents = { list: [], seen: false, armedSeen: false, level: 0, ally: null, uni: -1 };   // uni (0.42.0): the unit of the next officer spawned (-1: by the stars)   // ally (0.16.0): the partner at his side (src/sim/romance.js)   // level: the stars (src/sim/police.js sets it)
// the law's units (0.8.4): police, the intervention unit, the army: their aim, their weapons' harm, how much they take
const ACC_U = [1, 1.2, 1.4], DMG_U = [1, 1.25, 1.6], HP_U = [100, 150, 175];
// (0.9.7, owner: "1 and 2 stars are overpowered") the law by stars: how well they aim, how hard it hits, how long they pause
// between bursts; and at 1-2 stars a warning first: they hold their fire a moment after they see him
const ACC_S = [1, 0.35, 0.55, 0.8, 1, 1], DMG_S = [1, 0.55, 0.75, 0.9, 1, 1], PAUSE_S = [1, 2.2, 1.6, 1.15, 1, 1], WARN_S = [0, 3.5, 2, 0, 0, 0];

function agent() {
    return { on: false, P: null, role: 0, w: 2, hostile: false, mode: 0, arrest: false, t: 0, cool: 0, burst: 0, seeT: 0, sees: false, seenT: 0, wi: 999, wh: 0.5,
        lx: 0, lz: 0, x: 0, y: 0, z: 0, h: 0, speed: 0, phase: 0, idleT: 0, act: 0, actT: 0, actHit: false, hitT: 0, strafeT: 0, side: 1,
        mv: null, mvSt: 0, mvDone: 0, chainN: 0, lr: -1,   // (lr: the lunge decided for this approach: -1 not yet, 0 no, 1 yes)       // (COMBAT.md Stage 2) the fist move playing (moves.js), its step in, blows in this chain
        arrestT: 0, warnT: 0, dist: 1e9, stuckT: 0, px: 0, pz: 0, car: null, inCar: false, wanderT: 0, gx: 0, gz: 0, aggro: 0, tag: '', onDeath: null,
        dmgK: 1.5, rateK: 1.5, ring: false, cheer: 0,     // the fight club (src/sim/jobs.js): damage and pace, a fighter in the ring, a spectator's way of watching
        friend: false, talk: 0, walkV: 1.4,             // the story's people (src/sim/missions.js): on his side; talking (seconds left)
        unit: 0, slot: 0, posT: 0,                      // (0.8.4) the law's unit (ACC_U), the place in the team (spread round him), a new spot in posT s
        resist: false, lostT: 0, accK: 1,
        ally: false, tgt: null, tgtT: 0, onAlly: false, onMate: false, fired: false, bro: false, meek: false, wet: 0.5, hp0: 0.5, foe: null, at: null, downT: 0.5, fell: false, adv: 0.5, beat: null, deck: null, dx: 0.5, dy: 0.5, dz: 0.5, dh: 0.5, aimAt: false, helm: false,   // (0.88.0 deck..helm: on board a boat: deckAgent)   // (0.86.0 adv: a crew come for a place presses on to within adv m of it (pcx, pcz) between its shots; bro: one of the story's people who fights at his side with his own weapon (makeBro); foe: the one of them an enemy goes for; at: whom his shots and blows are for; downT, fell: wounded, up again after a while)
          // (0.16.0) the partner: at his side, takes on his enemies (tgt); an enemy's shots at her (onAlly)                // accK: aim (0.13.1: a story crew's, by the mission: src/sim/missions.js)                      // (0.10.8) a robbed driver who only tries to stop him (shoves); seconds he has lost him
        ctag: '', booked: false, escaped: false, civ: false, pose: '', poseF: -1, sus: null, hold: false, talking: false, gone: false, letgo: false, dest: null, destT: 0.5, best: 0.5, way: null, hat: -1, uniK: 0, hatC: null, bt: 0.5, post: 0, leg: 0, patT: 0.5, pat: 0, pcx: 0.5, pcz: 0.5, pr: 0.5, goT: 0.5, inT: 0.5, fh: 0.5, duel: null, cuff: 0, cl: 0.5, cr: 0.5, thru: false, faint: -0.5, fup: 0, fbase: 0.5, fseed: 0.5, fdx: 0.5, fdz: 0.5 };   // (0.52.0 faint..fdz: a suspect subdued by the police, src/sim/cop.js faint(); 0.53.0 fh..thru: src/sim/arrest.js, crimes.js)   // (0.47.0: every field set later (cop.js, romance.js, salmawalk.js, spy.js, military.js, missions.js, vice.js, gigs.js, the looks) declared here: one shape for all; timers as doubles)
}
export function initAgents() {
    for (let i = 0; i < MAXA; i++) {
        const A = agent(); A.P = newPerson(); A.P.on = false; A.P.agent = A;
        crowd.extra.push(A.P); agents.list.push(A);
    }
}

// ---------------------------------------------------------------- looks: officers in navy, the crews in street clothes
function col(c, k, r, g, b, a) { c[k * 4] = r; c[k * 4 + 1] = g; c[k * 4 + 2] = b; c[k * 4 + 3] = a; }
const GTOP = [[22, 22, 24], [118, 24, 26], [96, 96, 102], [68, 76, 50], [230, 230, 226], [30, 44, 80]], GBOT = [[24, 24, 28], [42, 56, 92], [70, 70, 74], [30, 30, 34]];
function outfit(A, role) {
    const P = A.P, c = P.col, female = role === 0 && R() < 0.15;
    P.body = female ? 1 : 0; P.scale = 0.97 + R() * 0.07;
    const t = Math.pow(R(), 1.3);
    col(c, 0, Math.round(255 - 97 * t), Math.round(230 - 113 * t), Math.round(209 - 117 * t), Math.round((P.scale - 0.9) / 0.2 * 255));
    A.hat = -1;
    if (role === 0) {                                   // (0.42.0) a police officer in his unit's uniform (src/sim/uniforms.js), its cap / helmet
        const u = agents.uni >= 0 ? agents.uni : unitFor(agents.level, '', season.v === 1);
        col(c, 4, 20, 16, 14, 0); A.uniK = u; A.hat = dressUniform(c, u, !female && R() < 0.3 ? 8 : 0, 100 + Math.floor(R() * 90)); A.hatC = hatColOf(u);
    } else {                                            // a crew member: a dark jacket, a red or grey tracksuit, trainers
        const tp = GTOP[Math.floor(R() * GTOP.length)], bt = GBOT[Math.floor(R() * GBOT.length)];
        col(c, 1, tp[0], tp[1], tp[2], (R() < 0.6 ? 1 : 0) | (R() < 0.55 ? 8 : 0)); col(c, 2, bt[0], bt[1], bt[2], R() < 0.5 ? 1 : 2);
        const wt = R() < 0.6; col(c, 3, wt ? 232 : 30, wt ? 232 : 30, wt ? 228 : 32, 80 + Math.floor(R() * 170));   // white or black trainers (one pick, not per channel)
        col(c, 4, 18, 14, 12, 0); col(c, 5, 40, 40, 44, 0);
    }
}

// (0.68.0) one of the friend's enemies drawn here (src/net/foes.js): dressed as one of mine of that kind (an officer of unit u)
const GA = { P: null, hat: -1, uniK: 0, hatC: null };
export function ghostOutfit(P, role, u, body) {
    const u0 = agents.uni; GA.P = P; GA.hat = -1; GA.hatC = null; agents.uni = u; outfit(GA, role); agents.uni = u0; GA.P = null;
    if (role === 0) P.body = body; return GA;
}
// the story's people dress as themselves: top, trousers, shoes (r, g, b each), long sleeves / a collar, a woman
export function dressAgent(A, L) {
    const c = A.P.col; A.P.body = L[9] ? 1 : 0;
    col(c, 1, L[0], L[1], L[2], (L[10] & 1 ? 1 : 0) | (L[10] & 2 ? 8 : 0)); col(c, 2, L[3], L[4], L[5], 1); col(c, 3, L[6], L[7], L[8], 0);
}
// (0.86.0) an officer who came without his uniform (Brigade Nine at night): his cap and his unit's patch go, his own clothes stay
export function plainAgent(A) { const c = A.P.col; if (c[23]) { col(c, 5, 40, 40, 44, 0); if (c[11] > 1) c[11] = 1; } A.hat = -1; }
// walk (or run) to (x, z), then stand there turned to him (mode 5 -> 4)
export function walkAgent(A, x, z, speed) { A.mode = 5; A.gx = x; A.gz = z; A.walkV = speed || 1.4; }

// ---------------------------------------------------------------- the pool
// the intervention unit (black, a dark grey vest) or the army (olive, khaki), tougher than the police
const ARMY_HAT = [0.28, 0.3, 0.19];
export function unitAgent(A, unit) {
    A.unit = unit; if (!unit) return;
    const c = A.P.col; A.P.body = 0; A.P.hp = HP_U[unit];
    if (unit === 1) { A.uniK = 7; A.hat = dressUniform(c, 7, 0, c[15]); A.hatC = hatColOf(7); }   // (0.42.0 the intervention group's black)
    else { col(c, 1, 78, 84, 54, 1); col(c, 2, 92, 90, 62, 0); col(c, 3, 46, 38, 28, 0); col(c, 5, 70, 74, 48, 0); A.hat = 10; A.hatC = ARMY_HAT; }
}
// a fighter: role 0 police, 1 gang; weapon index (AWP); at (x, z) facing h. Null when the pool is full of people in view.
export function spawnAgent(role, w, x, z, h) {
    let A = null, far = -1;
    for (let i = 0; i < agents.list.length; i++) { const a = agents.list[i]; if (!a.on) { A = a; break; } }
    if (!A) for (let i = 0; i < agents.list.length; i++) {             // the oldest body, else the farthest calm one
        const a = agents.list[i], d = a.dist + (a.P.hp <= 0 ? 1e6 : a.hostile ? -1e6 : 0);
        if (d > far && !a.tag) { far = d; A = a; }
    }
    if (!A || (A.hostile && A.P.hp > 0)) return null;
    const P = A.P;
    outfit(A, role);
    A.on = true; A.role = role; A.w = w; A.hostile = false; A.mode = 0; A.arrest = false; A.t = 0; A.cool = 0.6 + R(); A.burst = 0; A.seeT = R() * 0.2;
    A.sees = false; A.seenT = 0; A.x = A.px = A.lx = A.gx = x; A.z = A.pz = A.lz = A.gz = z; A.h = h; P.inRoom = room.on; A.y = surfY(x, z, A); A.speed = 0; A.act = 0; A.hitT = 0;
    A.strafeT = 0; A.arrestT = 0; A.warnT = 0; A.stuckT = 0; A.car = null; A.inCar = false; A.wanderT = 0; A.aggro = 0; A.tag = ''; A.ctag = ''; A.booked = false; A.escaped = false; A.onDeath = null; A.dist = 1e9;
    A.unit = 0; A.slot = 0; A.posT = 0; A.wi = 999;
    A.resist = false; A.lostT = 0; A.civ = false; A.dmgK = 1; A.accK = 1; A.rateK = 1; A.ring = false; A.cheer = 0; A.friend = false; A.talk = 0; A.walkV = 1.4; P.block = -0.5; P.burn = 0;
    A.ally = false; A.tgt = null; A.tgtT = 0; A.onAlly = false; A.onMate = false; A.bro = false; A.meek = false; A.wet = 0; A.foe = null; A.at = null; A.fell = false; A.adv = 0; A.beat = null; A.deck = null; A.aimAt = false; A.helm = false; A.pose = ''; A.poseF = -1; A.sus = null; P.noDie = false; A.hold = false; A.talking = false; A.gone = false; A.letgo = false; A.dest = null;
    A.fh = h; A.duel = null; A.cuff = 0; A.cl = 0; A.cr = 0; A.thru = false;           // (0.52.0: mode 6 turned to fh, mode 8 fighting duel; the handcuffs: src/sim/arrest.js)
    A.pat = 0;                                                      // (0.47.0: a body used again no longer walks the last story foe's patrol)
    A.faint = -0.5; A.fup = 0;                                      // (0.52.0: a body used again is not lying out cold)
    P.on = true; P.hp = role === 0 ? 100 : 85; P.down = 0; P.knock = 0; P.bal = 0; P.threat = false; P.extraLife = 30; P.onHurt = onHurtA; P.onDeath = onDeathA;
    P.x = P.rx = x; P.z = P.rz = z; P.y = A.y; P.h = P.rh = h; P.clip = clipOf('idle'); P.frame = R() * P.clip.n; P.w2 = 0; P.rate = 1; P.stand = true;
    return A;
}
export function freeAgent(A) { if (A.on) encGone(A); A.on = false; A.deck = null; A.P.on = false; A.car = null; A.inCar = false; A.tag = ''; A.onDeath = null; A.hostile = false; A.P.threat = false; }
export function clearAgents() { for (let i = 0; i < agents.list.length; i++) freeAgent(agents.list[i]); }
export function setHostile(A, on) { A.hostile = on; A.P.threat = on; if (on) { encHostile(A); A.mode = 1; A.lx = TGT[0]; A.lz = TGT[2]; } }
function surfY(x, z, A) { return A && A.P.inRoom && room.on ? room.y : footAt(x, z); }   // (0.16.24: the ground as drawn; 0.12.1: someone in a room: its floor)

function onHurtA(P, fx, fz) {                     // shot or struck (and still standing): flinch, and fight back
    const A = P.agent; A.hitT = 0.34; A.act = 0; A.mv = null; A.strafeT = 0;
    if (!A.hostile && !A.friend && !A.cuff && A.tag !== 'custody') setHostile(A, true);     // (one of his people hit by mistake: no fight with him)
    A.arrest = false;
    if (A.role === 0) crime(P.rx, P.rz, 4);         // an attack on an officer
    const dx = P.rx - fx, dz = P.rz - fz, d = Math.hypot(dx, dz) || 1; A.x += dx / d * 0.25; A.z += dz / d * 0.25;
}
function onDeathA(P) {
    const A = P.agent; A.hostile = false; P.threat = false; A.act = 0;
    if (!A.ring && !A.friend) game.kills++;                       // (a knockout in the ring is not a kill)
    encDeath(A);                                     // (0.8.7 Focus: an encounter's kill)
    if (A.role === 0) crime(P.rx, P.rz, 5);
    if (A.onDeath) A.onDeath(A);
}

// ---------------------------------------------------------------- (0.86.0) the story's people who fight at his side (Act 3)
// A: one of them already out (src/sim/missions.js 'ally'); w his own weapon, hp what he takes; at: null he keeps by him, else [x, z] the
// place he holds; vital: he can be killed (the mission fails), else a hit too many puts him on the ground for DOWN_T seconds
const DOWN_T = 22, BRO_ROAM = 13;
export function makeBro(A, w, hp, at, vital) {
    A.friend = A.ally = A.bro = true; A.meek = w < 0; w = Math.max(0, w); A.hostile = false; A.P.threat = false; A.mode = 0; A.w = w; A.aggro = 0; A.pat = 0; A.pose = ''; A.poseF = -1;   // (0.87.0: w -1: he does not fight, he only keeps by him)
    A.P.hp = A.hp0 = hp; A.P.noDie = !vital; A.fell = false; A.tgt = null; A.tgtT = R() * 0.4; A.burst = 0; A.cool = 0.4 + R() * 0.6;
    A.hold = !!at; A.pcx = at ? at[0] : A.x; A.pcz = at ? at[1] : A.z;
    let n = 0; for (let i = 0; i < agents.list.length; i++) { const B = agents.list[i]; if (B !== A && B.on && B.bro) n++; } A.slot = n;
}
// what he does this step: BR = the speed he wants, the way he goes, the way he faces (-99: the way he goes)
const BR = new Float32Array(3);
// (0.87.0) those who keep by him ride along: he stops his car near them, they walk to its doors and get in (seats: main.js sets how many are free); he gets out, they get out;
// left far behind on foot they come up again out of his sight
export const broRide = { seats: 0, n: 0 };
const LAG = 55;
function broOut(A, k) {                                             // out of the car, beside him on foot
    const h = player.h, sd = k % 2 ? -1 : 1, bk = 0.6 + (k >> 1) * 1.2; let x = player.x + Math.cos(h) * 1.5 * sd - Math.sin(h) * bk, z = player.z - Math.sin(h) * 1.5 * sd - Math.cos(h) * bk;
    if (insideLot(x, z)) { x = player.x - Math.cos(h) * 1.5 * sd; z = player.z + Math.sin(h) * 1.5 * sd; if (insideLot(x, z)) { x = player.x; z = player.z; } }
    broAt(A, x, z, h); A.inCar = false; A.P.on = true;
}
function broAt(A, x, z, h) { const P = A.P; A.x = A.px = x; A.z = A.pz = z; A.h = P.rh = h; A.speed = 0; A.stuckT = 0; A.mode = 0; A.tgt = null; P.x = P.rx = x; P.z = P.rz = z; GQ[0] = x; GQ[1] = z; groundV(); A.y = P.y = GQ[2]; }
// up again behind the camera (s, c = the way it looks), 14 to 6 m from him
function broBehind(A, s, c) {
    const l = Math.sqrt(s * s + c * c) || 1; s /= l; c /= l;
    for (let r = 14; r > 5; r -= 4) { const x = TGT[0] - s * r, z = TGT[2] - c * r; if (!insideLot(x, z) && !openSea(x, z)) { broAt(A, x, z, Math.atan2(s, c)); return; } }
}
function broCar(A) {                                                // drive.on: to a door of it, in; true while he is busy with that
    const v = drive.veh; if (drive.veh.bike || broRide.n >= broRide.seats) return false;
    const yw = v.yaw(), sd = A.slot % 2 ? 1 : -1, bk = A.slot >> 1 ? -0.9 : -0.2, x = v.px + Math.cos(yw) * 1.5 * sd + Math.sin(yw) * bk, z = v.pz - Math.sin(yw) * 1.5 * sd + Math.cos(yw) * bk, ex = x - A.x, ez = z - A.z, e = Math.sqrt(ex * ex + ez * ez);
    if (e > 30 || v.speed > 6) return false;
    if (v.speed < 1.5 && (e < 0.9 || (A.wet > 7 && e < 9))) { A.inCar = true; A.P.on = false; A.wet = 0; A.tgt = null; broRide.n++; return true; }   // (round the car's corner for too long: in)
    BR[0] = e > 5 ? 4.6 : e > 1.5 ? 2.6 : 1.3; BR[1] = Math.atan2(ex, ez); BR[2] = -99; return true;
}
function broStep(A, dt, d, dx, dz) {
    const W = AWP[A.w], cx = A.hold ? A.pcx : TGT[0], cz = A.hold ? A.pcz : TGT[2], hx = cx - A.x, hz = cz - A.z, hd = Math.sqrt(hx * hx + hz * hz);
    let want = 0, mh = A.h, face = -99;
    if (A.meek) A.tgt = null; else if ((A.tgtT -= dt) <= 0) { A.tgtT = 0.4 + R() * 0.2; A.tgt = broTarget(A, cx, cz); }
    if (!A.hold && drive.on && !player.on) { A.wet += drive.veh.speed < 1.5 ? dt : -A.wet; if (broCar(A)) return; if (A.wet > (d > LAG ? 4 : 14) && d > 12 && broRide.n < broRide.seats && !drive.veh.bike) { A.wet = 0; broBehind(A, drive.dir[0], drive.dir[1]); } } else A.wet = 0;   // (0.87.0: his car: in; it waits and he can not reach it, houses in between: he comes round the corner)
    if (!A.hold && player.on && d > LAG && !player.swim) broBehind(A, Math.sin(player.camYaw), Math.cos(player.camYaw));
    const T = A.tgt;
    if (T && T.on && T.hostile && T.P.hp > 0 && T.P.down <= 0 && !T.inCar) {
        const ex = T.x - A.x, ez = T.z - A.z, ed = Math.sqrt(ex * ex + ez * ez), to = Math.atan2(ex, ez); face = to;
        if (W.melee) {
            if (A.act) { /* the strike plays */ }
            else if (ed > W.reach * 0.85) { want = ed > 6 ? 4.6 : 3.2; mh = to; face = -99; }
            else if (A.cool <= 0) { if (W.fists && FTUNE.clips) fistChain(A, W, ed, 1.2); else { A.act = 1; A.actT = 0; A.actHit = false; A.cool = W.rate * 1.2 * (0.8 + R() * 0.5); } }
        } else if (ed > W.range * 0.7) { want = 4.2; mh = to; face = -99; }
        else if (ed < 3.5) { want = 2.2; mh = to + Math.PI; face = -99; }
        else if (A.strafeT > 0) { A.strafeT -= dt; want = 2.4; mh = to + 1.57 * A.side; face = -99; }
        else {
            if (R() < dt * 0.2) { A.strafeT = 0.6 + R() * 0.6; A.side = R() < 0.5 ? -1 : 1; }
            if (A.cool <= 0 && Math.abs(angle(to - A.h)) < 0.35) {
                fireAt(A, W, ed, T);
                if (++A.burst >= W.burst) { A.burst = 0; A.cool = W.pause * (0.8 + R() * 0.6); } else A.cool = W.rate * 1.1;
            }
        }
        if (hd > BRO_ROAM && want > 0 && Math.sin(mh) * hx + Math.cos(mh) * hz < 0) { want = 0; face = to; }   // (never far from his place: he shoots from there)
    } else if (A.hold) {                                            // at his place, looking about: the way his enemies came last
        if (hd > 1.2) { want = hd > 5 ? 4.2 : 1.6; mh = Math.atan2(hx, hz); } else face = A.fh;
    } else {                                                        // by him: each at a step's distance of his own, behind and to the side
        const hh = player.on ? (TGT[3] > 0.5 ? player.h : player.camYaw) : drive.on ? drive.veh.yaw() : A.h, sd = A.slot % 2 ? -1 : 1, bk = 1.5 + (A.slot >> 1) * 1.3;
        const gx = TGT[0] - Math.sin(hh) * bk + Math.cos(hh) * 1.4 * sd - A.x, gz = TGT[2] - Math.cos(hh) * bk - Math.sin(hh) * 1.4 * sd - A.z, gd = Math.sqrt(gx * gx + gz * gz);
        if (d > 2.4 && gd > 0.9) { want = d > 14 ? 5.4 : d > 6 ? 4 : Math.max(1.2, Math.min(TGT[3] + 0.4, 3.6)); mh = Math.atan2(gx, gz); }
        else {
            face = TGT[3] > 0.5 ? hh : Math.atan2(dx, dz);
            if (player.on) { const s = Math.sin(player.camYaw), c = Math.cos(player.camYaw), bh = dx * s + dz * c, la = dz * s - dx * c; if (bh > 0.2 && bh < 5 && la > -0.85 && la < 0.85) { const g = la < 0 ? -1 : 1; want = 1.8; mh = Math.atan2(g * c, -g * s); face = -99; } }   // (0.87.0: out of the camera's line)
        }
    }
    BR[0] = want; BR[1] = mh; BR[2] = face;
}
// whom he takes on: the nearest enemy (the police too) he can see within his weapon's reach of the place he keeps to
function broTarget(A, cx, cz) {
    const W = AWP[A.w], far = W.melee ? 14 : Math.min(40, W.range); let best = null, bd = 1e9;
    for (let i = 0; i < agents.list.length; i++) {
        const B = agents.list[i]; if (B === A || !B.on || !B.hostile || B.inCar || B.P.hp <= 0 || B.P.down > 0 || B.ring) continue;
        const px = B.x - cx, pz = B.z - cz; if (px * px + pz * pz > (far + BRO_ROAM) * (far + BRO_ROAM)) continue;
        const ex = B.x - A.x, ez = B.z - A.z; let e2 = ex * ex + ez * ez; if (e2 > far * far * 1.6) continue; if (B === A.tgt) e2 *= 0.45; if (e2 >= bd) continue;   // (0.87.0: he stays on the one he has begun with: the nearest changed all the time and nobody fell)
        if (e2 > 4 && sightBlocked(A.x, A.y + 1.5, A.z, B.x, B.y + 1.3, B.z)) continue;
        bd = e2; best = B;
    }
    if (best) A.fh = Math.atan2(best.x - A.x, best.z - A.z);
    return best;
}
// an enemy's look at them (4 times a second, with his look at the player): the nearest standing one he sees, nearer than the player or the only one in sight
function broNear(A, d) {
    let best = null, bd = A.sees ? Math.min(34, d * 0.9) : 34; bd *= bd;
    for (let i = 0; i < agents.list.length; i++) {
        const B = agents.list[i]; if (!B.on || !B.bro || (B.meek && B.hold) || B.inCar || B.P.hp <= 1 || B.faint >= 0 || B.P.down > 0) continue;
        const ex = B.x - A.x, ez = B.z - A.z, e2 = ex * ex + ez * ez; if (e2 >= bd) continue;
        if (e2 > 4 && sightBlocked(A.x, A.y + 1.6, A.z, B.x, B.y + 1.3, B.z)) continue;
        bd = e2; best = B;
    }
    return best;
}

// ---------------------------------------------------------------- the player takes damage
export function hurtPlayer(dmg, fx, fz, burn) {          // (burn: fire, src/sim/fire.js: the vest does not help, no blood)
    const p = player; if (p.dead || game.over || game.scene) return;   // (0.87.0 scene: a car burning beside him killed him in the middle of a cut scene)
    if (drive.on && !burn) damageCar(dmg * 0.9 * game.dmgK);     // the bullets that hit him in a car hit the car too (src/sim/drive.js)
    dmg *= (drive.on ? 0.55 : 1) * game.dmgK;
    if (p.armour > 0 && !burn) { const a = Math.min(p.armour, dmg * 0.7); p.armour -= a; dmg -= a; }   // the vest takes most of it
    p.hp -= dmg; p.hurtT = 0.45; p.calmT = 0; if (dmg > 0) encPlayerHurt();
    if (p.on && arms.blood && !burn) {
        const dx = p.x - fx, dz = p.z - fz, d = Math.hypot(dx, dz) || 1;
        for (let k = 0; k < 4; k++) spawnFx(1, p.x, p.y + 1.25 + R() * 0.25, p.z, dx / d * 1.4 + (R() - 0.5) * 2, R() * 1.4, dz / d * 1.4 + (R() - 0.5) * 2, 0.5, 0.07, 0.15, 0.45, 0.05, 0.04, 8);
    }
    if (p.hp <= 0) { if (game.spar) { p.hp = 1; game.ko = true; } else { p.hp = 0; fate('dead'); } }   // (the ring: knocked out, src/sim/jobs.js)
}

// ---------------------------------------------------------------- one step for every fighter
// the target: him on foot, or his car (written each step into TGT: x, y, z, speed)
const TGT = new Float32Array(4);
// (0.44.3) the walls / posts / cars' collision loops see one shape of object (AQ), never the agents themselves: agents of
// several hidden classes made them polymorphic, deoptimised, boxing every number: ~8 MB/s of garbage in a chase (tests/perfchase.mjs)
const AQ = { x: 0, z: 0 };
export function updateAgents(dt) {
    const L = agents.list;
    const on = player.on || drive.on;
    if (player.on) { TGT[0] = player.x; TGT[1] = player.y; TGT[2] = player.z; TGT[3] = player.speed; }
    else if (drive.on) { const v = drive.veh; TGT[0] = v.px; TGT[1] = v.py - 0.5; TGT[2] = v.pz; TGT[3] = v.speed; }
    agents.seen = false;
    let bros = 0, outs = 0; world.menN = 0; broRide.n = 0;                                // (0.86.0)
    for (let i = 0; i < L.length; i++) {
        const B = L[i]; if (!B.on) continue; if (B.bro) { bros++; if (B.inCar) broRide.n++; }
        if ((B.hostile || B.bro) && !B.inCar && !B.P.inRoom && world.menN < 24) { world.men[world.menN * 2] = B.x; world.men[world.menN * 2 + 1] = B.z; world.menN++; }   // (the drivers stop for them: a car used to push an officer or a crew along the street in front of it)
    }
    for (let i = 0; i < L.length; i++) {
        const A = L[i]; if (!A.on) continue;
        if (A.deck) { deckStep(A, dt); continue; }                   // (0.88.0: on board a boat)
        if (A.inCar) { if (A.bro) { if (drive.on) { A.x = TGT[0]; A.z = TGT[2]; } else if (player.on && !player.dead) broOut(A, outs++); } continue; }   // (0.87.0: riding along)
        const P = A.P;
        if (P.rag >= 0) {                                           // thrown by a car (src/sim/ragdoll.js): the body moves him; dead, it lies
            A.x = P.rx; A.z = P.rz; A.y = P.y;
            if (P.hp <= 0 && (P.down -= dt) <= 0) freeAgent(A);
            continue;
        }
        if (P.knock > 0) { A.x = P.rx; A.z = P.rz; A.y = P.y; A.act = 0; continue; }   // knocked down by a blow (src/sim/fight/fight.js)
        if (P.agentUp) { P.agentUp = false; A.x = P.rx; A.z = P.rz; A.h = P.rh; A.hitT = 0.6; }   // back on his feet
        if (P.down > 0) {                                           // dead: the fall plays out, the body lies there a while
            P.frame = Math.min(P.clip.n - 1.01, P.frame + dt * 30 * 1.2);
            const k = Math.exp(-dt * 3); P.vx *= k; P.vz *= k; A.x += P.vx * dt; A.z += P.vz * dt; P.rx = A.x; P.rz = A.z;
            P.down -= dt; if (P.down <= 0) freeAgent(A);
            continue;
        }
        let dx = TGT[0] - A.x, dz = TGT[2] - A.z, d = Math.hypot(dx, dz); A.dist = d;
        if (d > 2.6) A.lr = -1;                                     // (Stage 2: the lunge decided again on the next approach)
        if (on && (A.seeT -= dt) <= 0) {                             // a look at him, 4 times a second
            A.seeT = 0.22 + R() * 0.08;
            A.sees = d < 80 - 45 * weather.fog - 12 * weather.rain && (d < 2 || P.inRoom || !sightBlocked(A.x, A.y + 1.6, A.z, TGT[0], TGT[1] + 1.3, TGT[2]));   // (less far in the sea fog, the rain)
            if (A.sees) { A.lx = TGT[0]; A.lz = TGT[2]; A.seenT = 0; }
            A.foe = bros > 0 && A.hostile && !A.arrest ? broNear(A, d) : null;
        }
        if (!on) A.sees = false;
        A.onAlly = false;                                           // (0.16.0) an enemy nearer his partner than him: at her
        const AL = agents.ally;
        if (A.hostile && AL && AL !== A && AL.on && !AL.inCar && AL.P.hp > 0 && !A.ring && !A.arrest) {
            const ax = AL.x - A.x, az = AL.z - A.z, ad = Math.sqrt(ax * ax + az * az);
            if (ad < 22 && ad < d * 0.7) { dx = ax; dz = az; d = ad; A.onAlly = true; A.at = AL; A.sees = true; A.lx = AL.x; A.lz = AL.z; }
        }
        if (A.foe && !A.onAlly && A.hostile) {                       // (0.86.0) one of the story's people nearer him
            const B = A.foe;
            if (B.on && B.P.hp > 1 && B.faint < 0 && B.P.down <= 0) { dx = B.x - A.x; dz = B.z - A.z; d = Math.sqrt(dx * dx + dz * dz); A.onAlly = true; A.at = B; A.sees = true; A.lx = B.x; A.lz = B.z; }
            else A.foe = null;
        }
        A.onMate = false;                                           // (0.68.0) an enemy nearer the friend than me: at him
        if (A.hostile && mateT.on && !A.onAlly && !A.ring && !A.arrest && !A.civ) {
            const mx = mateT.x - A.x, mz = mateT.z - A.z, md = Math.sqrt(mx * mx + mz * mz);
            if (md < 30 && md < d * 0.8) { dx = mx; dz = mz; d = md; A.onMate = true; A.sees = true; A.lx = mateT.x; A.lz = mateT.z; }
        }
        A.seenT += dt;
        if (A.hostile && A.sees && A.role === 0) agents.seen = true;
        if (!A.hostile && A.aggro > 0 && A.sees && d < A.aggro) setHostile(A, true);   // a crew on guard: too close
        runOver(A, P);
        if (P.down > 0) continue;
        if (A.bro && A.P.hp <= 1 && A.faint < 0 && A.P.noDie) { faintStart(A, A.x + Math.sin(A.h), A.z + Math.cos(A.h)); A.downT = DOWN_T; A.fell = true; }   // (0.86.0: wounded: down for a while)
        if (A.faint >= 0) {                                         // (0.52.0) out cold (src/sim/cop.js): lying there, nothing else
            if (A.bro && (A.downT -= dt) <= 0) faintUp(A);
            A.speed = 0; let fy; if (P.inRoom && room.on) fy = room.y; else { GQ[0] = A.x; GQ[1] = A.z; groundV(); fy = GQ[2]; }
            A.y += (fy - A.y) * Math.min(1, dt * 14); A.px = A.x; A.pz = A.z; animate(A, P, dt); continue;
        }
        A.t += dt; A.cool -= dt;
        let want = 0, mh = A.h, face = -99;
        if (A.hitT > 0) A.hitT -= dt;
        else if (A.mode === 2 && A.car) {                           // back to the car (src/sim/police.js counts them in)
            const cx = A.car.x - A.x, cz = A.car.z - A.z, cd = Math.hypot(cx, cz);
            want = 4.4; mh = Math.atan2(cx, cz); if (cd < 1.8) { A.inCar = true; P.on = false; A.mode = 0; }
        } else if (A.mode === 4) {                                  // watching (the fight club's crowd): turned to him
            face = Math.atan2(dx, dz);
        } else if (A.mode === 6) {                                  // (0.52.0) held, or at something of his own: turned to fh (src/sim/arrest.js, crimes.js)
            face = A.fh;
        } else if (A.mode === 8) {                                  // (0.52.0) two people fighting each other (a street fight: src/sim/crimes.js)
            const B = A.duel;
            if (!B || !B.on || B.duel !== A || B.P.hp <= 0) { A.duel = null; A.mode = 4; }
            else {
                const ex = B.x - A.x, ez = B.z - A.z, ed = Math.sqrt(ex * ex + ez * ez); face = Math.atan2(ex, ez);
                if (A.act) { /* the blow plays */ }
                else if (ed > 1.15) { want = ed > 3 ? 3.2 : 1.6; mh = face; }
                else if (A.cool <= 0 && FTUNE.clips) { fistChain(A, AWP[0], ed, 1); A.cool *= 0.7 + R() * 0.8; }
                else { if (R() < dt * 0.8) A.side = -A.side; want = 0.9; mh = face + (ed < 0.8 ? 2.4 : 1.57) * A.side; }
            }
        } else if (A.mode === 5) {                                  // walking somewhere (the story's people)
            const gx = A.gx - A.x, gz = A.gz - A.z, gd = Math.hypot(gx, gz);
            if (gd < 0.5) A.mode = 4; else { want = gd < 1.5 ? Math.min(A.walkV, 0.9) : A.walkV; mh = Math.atan2(gx, gz); }
        } else if (A.bro) {                                        // (0.86.0) the story's people at his side
            broStep(A, dt, d, dx, dz); want = BR[0]; mh = BR[1]; face = BR[2];
        } else if (A.ally) {                                       // (0.16.0) the partner: an enemy near, she takes it on; else at his side
            if ((A.tgtT -= dt) <= 0) { A.tgtT = 0.4 + R() * 0.2; A.tgt = allyTarget(A); }
            // (0.17.16) whoever he is attacking, she attacks, with what he fights with: fists and blades -> her fists, a gun -> hers
            let T = A.tgt;
            const Q = mark.t > 0 ? mark.P : null;
            if (Q && Q.on && Q.hp > 0 && Q.down <= 0 && Q !== A.P) {
                if (Q.agent) T = Q.agent; else { PX.P = Q; PX.x = Q.rx; PX.z = Q.rz; PX.y = Q.y; T = PX; }
                A.tgt = T;
            } else if (T === PX) T = A.tgt = null;
            // (her pistol too against a man with a gun, whatever he holds)
            { const hw = WEAPONS[arms.cur], his = arms.cur > 0 && !(hw && hw.melee), theirs = !!(T && T !== PX && AWP[T.w] && !AWP[T.w].melee); A.w = his || theirs ? 2 : 0; }
            // (0.22.0, owner: "when I attack someone and he runs away she follows him forever; she can't go far away from me")
            // an enemy further than LEASH from him is let go (a gun reaches further), and she never goes more than ROAM from him
            const W0 = AWP[A.w];
            if (T && T.on && Math.hypot(T.x - TGT[0], T.z - TGT[2]) > (W0.melee ? LEASH : LEASH * 2)) { if (A.act === 0 && T.P.hp > 0 && !A.gone) { A.gone = true; A.letgo = true; } T = A.tgt = null; } else if (T) A.gone = false;
            if (T && T.on && (T.hostile || T.P === Q) && T.P.hp > 0 && T.P.down <= 0) {
                const W = AWP[A.w], ex = T.x - A.x, ez = T.z - A.z, ed = Math.sqrt(ex * ex + ez * ez);
                face = Math.atan2(ex, ez);
                if (W.melee) {
                    if (A.act) { /* the strike plays */ }
                    else if (W.fists && FTUNE.clips && A.cool <= 0 && (RM = reachMove(A, ed))) { fistMove(A, RM, ed); A.cool = W.rate * 1.3 * (1 + R() * 0.5); }
                    else if (ed > W.reach * 0.85) { want = ed > 6 ? 4.6 : 3.2; mh = face; face = -99; }
                    else if (A.cool <= 0) { if (W.fists && FTUNE.clips) fistChain(A, W, ed, 1.3); else { A.act = 1; A.actT = 0; A.actHit = false; A.cool = W.rate * 1.3 * (0.8 + R() * 0.5); } }
                } else if (ed > W.range * 0.6) { want = 4.2; mh = face; face = -99; }
                else if (ed < 4) { want = 2.2; mh = face + Math.PI; face = -99; }
                else if (A.strafeT > 0) { A.strafeT -= dt; want = 2.4; mh = face + 1.57 * A.side; face = -99; }
                else {
                    if (R() < dt * 0.2) { A.strafeT = 0.6 + R() * 0.6; A.side = R() < 0.5 ? -1 : 1; }
                    if (A.cool <= 0 && Math.abs(angle(face - A.h)) < 0.35) {
                        fireAt(A, W, ed, T);
                        if (++A.burst >= W.burst) { A.burst = 0; A.cool = W.pause * (0.9 + R() * 0.7); } else A.cool = W.rate * 1.2;
                    }
                }
                if (d > ROAM && want > 0 && (Math.sin(mh) * dx + Math.cos(mh) * dz) < 0) { want = 0; face = Math.atan2(ex, ez); }
                if (A.hold) { want = 0; face = Math.atan2(ex, ez); }   // (0.24.0 told to wait: she defends herself where she stands)
            } else if (on && !A.hold) {                             // at his side: a step behind and to his right, walking his pace
                const hh = player.on ? player.h : drive.on ? drive.veh.yaw() : A.h;
                const gx = TGT[0] - Math.sin(hh) * 1.6 + Math.cos(hh) * 1.3 - A.x, gz = TGT[2] - Math.cos(hh) * 1.6 - Math.sin(hh) * 1.3 - A.z, gd = Math.sqrt(gx * gx + gz * gz);
                if (d > 2.2 && gd > 0.8) { want = d > 14 ? 5.2 : d > 6 ? 3.6 : Math.max(1.2, Math.min(TGT[3] + 0.4, 3.4)); mh = Math.atan2(gx, gz); }
                else face = TGT[3] > 0.5 ? hh : Math.atan2(dx, dz);
            }
        } else if (A.mode === 3) {                                  // leaving: walk away from him
            want = 1.4; mh = Math.atan2(-dx, -dz) + Math.sin(A.t * 0.3) * 0.6;
            if (d > (A.civ ? 120 : 170) && (A.civ || (A.role === 0 && !A.tag))) { freeAgent(A); continue; }         // (a passer-by who fought him: gone once far off)
        } else if (A.hostile && on) {
            const W = AWP[A.w];
            if (A.civ && !A.ring) {                                   // (0.10.8) a passer-by after him: gives up once he has lost him for 4 s
                if (d > 38 || !A.sees) A.lostT += dt; else A.lostT = 0;
                if (A.lostT > 4) { setHostile(A, false); A.mode = 3; A.P.threat = false; A.talk = 2; continue; }
            }
            if (onWay(A)) { want = 4.6; mh = A.wh; }
            else if (A.arrest && player.on) {                       // first offence: arrest him
                want = d > 1.3 ? (d > 4 ? 4.6 : 2.2) : 0; mh = Math.atan2(dx, dz);
                if (d < 1.6 && player.speed < 2.4 && !seqBusy()) { A.arrestT += dt; face = mh; if (A.arrestT > 1.4) { fate('busted'); A.arrestT = 0; } }
                else A.arrestT = Math.max(0, A.arrestT - dt);
            } else if (W.melee) {                                   // close in and strike
                if (A.act) { face = Math.atan2(dx, dz); }
                // (Stage 2) fists: from 1.3-2.3 m now and then the lunge (it reaches him there), close in jab / cross chains of up to 3
                else if (W.fists && FTUNE.clips && A.cool <= 0 && player.on && (RM = reachMove(A, d))) { fistMove(A, RM, d); A.cool = W.rate * A.rateK * (1 + R() * 0.5); face = Math.atan2(dx, dz); }
                else if (d > W.reach * 0.85) { want = d > 6 ? 4.6 : 3.2; mh = A.sees ? Math.atan2(dx, dz) : Math.atan2(A.lx - A.x, A.lz - A.z); }
                else if (A.cool <= 0 && player.on) { if (W.fists && FTUNE.clips) fistChain(A, W, d, A.rateK); else { A.act = 1; A.actT = 0; A.actHit = false; A.cool = W.rate * A.rateK * (0.8 + R() * 0.5); } face = Math.atan2(dx, dz); }
                else if (A.ring) {                                  // a boxer between punches: circles him, now and then the other way
                    face = Math.atan2(dx, dz); if (R() < dt * 0.6) A.side = -A.side;
                    want = 1.5; mh = face + (d < W.reach * 0.6 ? Math.PI * 0.75 : 1.57) * A.side;
                }
                else face = Math.atan2(dx, dz);
            } else if (A.sees && d < W.range && A.role === 0 && agents.level >= 2 && !A.friend) {   // (0.8.4) the law as a team:
                // behind their car (it stands between) or spread round him at a distance that suits the weapon; they move
                // between spots (running, then aiming), and fire from a spot
                face = Math.atan2(dx, dz);
                if ((A.posT -= dt) <= 0) { spot(A, dx, dz, d, W); A.posT = 3.5 + R() * 3; }
                const gx = A.gx - A.x, gz = A.gz - A.z, gd = Math.hypot(gx, gz);
                if (gd > 1.3) { want = gd > 5 ? 4.6 : 2.6; mh = Math.atan2(gx, gz); if (gd > 5) face = -99; }
                else if (d < 4.5) { want = 2.4; mh = face + Math.PI; face = -99; }
                else if (A.cool <= 0 && Math.abs(angle(face - A.h)) < 0.35 && lawMay(A, dt)) {
                    fire(A, W, d);
                    if (++A.burst >= W.burst) { A.burst = 0; A.cool = W.pause * (0.7 + R() * 0.6) * lawPause(A); } else A.cool = W.rate;
                }
            } else if (A.sees && d < W.range) {                     // in sight: keep a distance, step aside now and then, fire
                face = Math.atan2(dx, dz);
                if (A.strafeT > 0) { A.strafeT -= dt; want = 2.6; mh = face + 1.57 * A.side; face = -99; }
                else if (d < 5) { want = 2.4; mh = face + Math.PI; face = -99; }
                else if (A.adv > 0 && A.burst === 0 && A.cool > 0.2 && (A.pcx - A.x) * (A.pcx - A.x) + (A.pcz - A.z) * (A.pcz - A.z) > A.adv * A.adv) { want = 4; mh = Math.atan2(A.pcx - A.x, A.pcz - A.z); face = -99; }   // (0.86.0: on to the door while the others shoot)
                else {
                    if (R() < dt * 0.22) { A.strafeT = 0.7 + R() * 0.8; A.side = R() < 0.5 ? -1 : 1; }
                    if (A.cool <= 0 && Math.abs(angle(face - A.h)) < 0.35 && lawMay(A, dt)) {
                        fire(A, W, d);
                        if (++A.burst >= W.burst) { A.burst = 0; A.cool = W.pause * (0.7 + R() * 0.6) * lawPause(A); } else A.cool = W.rate;
                    }
                }
            } else {                                                // out of sight: to where he was last seen, then look around
                const lx = A.lx - A.x, lz = A.lz - A.z, ld = Math.hypot(lx, lz);
                if (ld > 2.5 && A.seenT < 25) { want = 4.6; mh = Math.atan2(lx, lz); }
                else { if ((A.wanderT -= dt) <= 0) { A.wanderT = 2 + R() * 2; A.gx = A.lx + (R() - 0.5) * 24; A.gz = A.lz + (R() - 0.5) * 24; } const gx = A.gx - A.x, gz = A.gz - A.z; if (Math.hypot(gx, gz) > 1) { want = 2.2; mh = Math.atan2(gx, gz); } }
            }
        }
        // turn, move, walls; the others' elbows
        const th = face > -98 ? face : mh;
        A.h += clamp(angle(th - A.h), -dt * 7, dt * 7);
        A.speed += clamp(want - A.speed, -dt * 10, dt * 6);
        if (A.speed > 0.05) { const mv = face > -98 && want > 0 ? mh : A.h; A.x += Math.sin(mv) * A.speed * dt; A.z += Math.cos(mv) * A.speed * dt; }
        for (let j = 0; j < L.length; j++) {
            const B = L[j]; if (B === A || !B.on || B.inCar || B.P.down > 0) continue;
            const ex = A.x - B.x, ez = A.z - B.z, e2 = ex * ex + ez * ez; if (e2 > 0.49 || e2 < 1e-6) continue;
            const e = Math.sqrt(e2), k = (0.7 - e) * 0.5 / e; A.x += ex * k; A.z += ez * k;
        }
        if (on && player.on && d < 0.7 && d > 1e-3) { A.x -= dx / d * (0.7 - d); A.z -= dz / d * (0.7 - d); }
        if (A.speed > 0.05 && !P.inRoom && d < 150 && openSea(A.x, A.z) && !openSea(A.px, A.pz)) { A.x = A.px; A.z = A.pz; A.speed = 0; }   // (0.25.0: nobody walks into the sea after him)
        if (P.inRoom) { if (room.on) room.collide(A, 0.3); } else if (d < 150 && !A.thru) { AQ.x = A.x; AQ.z = A.z; collideBody(AQ, 0.3); collideTraffic(AQ, 0.3); pushPosts(AQ, 0.25); A.x = AQ.x; A.z = AQ.z; }   // (0.12.1: the fight halls: the room's walls; 0.24.0 moving cars too)
        // stuck against something while running: a side step
        const moved = Math.hypot(A.x - A.px, A.z - A.pz); A.px = A.x; A.pz = A.z;
        if (want > 2 && moved < want * dt * 0.3) { if ((A.stuckT += dt) > 0.8) { A.strafeT = 0.9; A.side = -A.side; A.stuckT = 0; } } else A.stuckT = 0;
        let ty; if (P.inRoom && room.on) ty = room.y; else { GQ[0] = A.x; GQ[1] = A.z; groundV(); ty = GQ[2]; }   // (surfY, no number boxed: 0.44.3)
        A.y += (ty - A.y) * Math.min(1, dt * 14);
        if (A.act) melee(A, AWP[A.w], dt, d);
        animate(A, P, dt);
    }
}
function seqBusy() { return !player.on; }
// (0.85.0) an officer who got out far from him, on the way along the streets to the place that was reported (car.way: police.js deploy), until he sees him
function onWay(A) {
    const c = A.car; if (!c || !(c.wn > A.wi)) return false;
    if (A.sees) { A.wi = 999; return false; }
    if (A.stuckT > 0.7) { A.wi++; A.stuckT = 0; }
    for (; A.wi < c.wn; A.wi++) { const x = c.way[A.wi * 2] - A.x, z = c.way[A.wi * 2 + 1] - A.z; if (x * x + z * z > 4) { A.wh = Math.atan2(x, z); A.seenT = 0; return true; } }
    return false;
}
// where an officer stands next: behind his car (its far side from him, a step to the side) when it is near, else on a ring
// round him at the weapon's distance, each officer at his own angle (slot), never inside a building
function spot(A, dx, dz, d, W) {
    const c = A.car;
    if (c && c.x < 1e8) {
        const cx = c.x - TGT[0], cz = c.z - TGT[2], cd = Math.hypot(cx, cz) || 1, ad = Math.hypot(c.x - A.x, c.z - A.z);
        if (ad < 18 && cd < W.range * 0.9 && cd > 5) {
            const sg = A.slot % 2 ? 1 : -1;
            A.gx = c.x + cx / cd * 1.8 - cz / cd * 1.1 * sg; A.gz = c.z + cz / cd * 1.8 + cx / cd * 1.1 * sg; return;
        }
    }
    const base = Math.atan2(-dx, -dz) + ((A.slot % 5) - 2) * 0.5, r = Math.max(7, Math.min(22, W.range * 0.55));
    for (let k = 0; k < 4; k++) {
        const rr = r * (1 - k * 0.22), x = TGT[0] + Math.sin(base) * rr, z = TGT[2] + Math.cos(base) * rr;
        if (!world.chunks || !insideLot(x, z)) { A.gx = x; A.gz = z; return; }
    }
    A.gx = A.x; A.gz = A.z;
}
function angle(a) { return a - Math.round(a / 6.283185) * 6.283185; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// hit by his car: thrown, hurt by the speed (killed above ~8 m/s)
function runOver(A, P) {
    const C = world.pcar; if (!C.on || C.speed < 4) return;
    const dx = A.x - C.x, dz = A.z - C.z; if (dx * dx + dz * dz > 9) return;
    const fx = C.vx / C.speed, fz = C.vz / C.speed, ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
    if (Math.abs(side) > 1.25 || ahead < -2.2 || ahead > 2.5) return;
    hurt(P, C.speed * 7.5, C.x - fx * 3, C.z - fz * 3, false);
    impact(Math.min(1, C.speed / 14)); crime(A.x, A.z, A.role === 0 ? 4 : 1); alarm(A.x, A.z, 25);
    // 0.9.2: thrown as a ragdoll (src/sim/ragdoll.js); without one, the old reaction
    P.rx = A.x; P.rz = A.z;
    const r = vehicleHits(P, C.x, C.z, C.fx || fx, C.fz || fz, C.vx, C.vz, C.hl || 2, TGT[0], TGT[2]);
    if (r === 2) return;
    if (P.down > 0) { P.vx = C.vx * 0.8; P.vz = C.vz * 0.8; }
    else { const s = side >= 0 ? 1 : -1; A.x += fz * s * 1.6; A.z -= fx * s * 1.6; A.hitT = 0.8; }
}
// (0.9.7) the law at 1-2 stars: a warning first (in sight for WARN_S seconds before the first shot), longer pauses
function lawMay(A, dt) { if (A.role !== 0) return true; const w = WARN_S[Math.min(5, agents.level)]; if (A.warnT < w) { A.warnT += dt; return false; } return true; }
function lawPause(A) { return A.role === 0 ? PAUSE_S[Math.min(5, agents.level)] : 1; }
// a shot at him: the muzzle flash, the sound (quieter far away), everyone near runs; a hit, or a spark near him
function fire(A, W, d) {
    const hx = Math.sin(A.h), hz = Math.cos(A.h), gx = A.x + hx * 0.55 - hz * 0.18, gy = A.y + 1.38, gz = A.z + hz * 0.55 + hx * 0.18;
    spawnFx(0, gx + hx * 0.12, gy, gz + hz * 0.12, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0);
    const att = 1 - Math.min(1, d / 110); if (att > 0.05) gunshot(W.size * att, A.w === 3, 1, A.w === 5 ? 'shotgun' : A.w === 6 ? 'rifle' : '');
    alarm(A.x, A.z, 40);
    A.act = 2; A.actT = 0; A.fired = true;                          // (0.68.0 fired: for the friend's device)
    const moving = player.on ? Math.min(1, player.speed / 6) : 0;
    const lv = A.role === 0 ? Math.min(5, agents.level) : 0;
    const p = W.acc * A.accK * (A.role === 1 ? 0.75 : ACC_U[A.unit] * ACC_S[lv]) * Math.max(0.15, 1 - d / W.range * 0.75) * (1 - moving * 0.5) * (drive.on ? 0.6 : 1);   // crews aim worse than officers; the unit and the army better
    const k = (A.role === 0 ? DMG_U[A.unit] * DMG_S[lv] : 1) * A.dmgK;
    if (A.onMate) { if (R() < p) mateHurt((W.fall ? W.dmg * Math.max(0.3, 1.3 - d / W.range) : W.dmg) * k, A.x, A.z); return; }   // (0.68.0: at the friend)
    if (A.onAlly) { const AL = A.at; if (R() < p * 0.8) hurt(AL.P, (W.fall ? W.dmg * Math.max(0.3, 1.3 - d / W.range) : W.dmg) * k * 0.8, A.x, A.z, true); return; }   // (0.16.0: at his partner)
    if (R() < p) hurtPlayer((W.fall ? W.dmg * Math.max(0.3, 1.3 - d / W.range) : W.dmg) * k, A.x, A.z);
    else spawnFx(0, TGT[0] + (R() - 0.5) * 2, TGT[1] + 0.1 + R() * 1.4, TGT[2] + (R() - 0.5) * 2, (R() - 0.5) * 3, R() * 2.5, (R() - 0.5) * 3, 0.2, 0.04, 0.02, 1.8, 1.4, 0.8, 9);
}
// (0.16.0) the partner's choice of enemy: the nearest one at him or at her within 28 m that she can see (twice a second)
const PX = { on: true, hostile: false, speed: 0, x: 0, y: 0, z: 0, P: null };   // (a passer-by he attacks: stood in for a fighter)
function allyTarget(A) {
    let best = null, bd = 28 * 28;
    for (let i = 0; i < agents.list.length; i++) {
        const B = agents.list[i]; if (B === A || !B.on || !B.hostile || B.inCar || B.P.hp <= 0 || B.P.down > 0 || B.ring || B.role === 0 || Math.hypot(B.x - TGT[0], B.z - TGT[2]) > LEASH * 2) continue;   // (never the police; near him)
        const ex = B.x - A.x, ez = B.z - A.z, e2 = ex * ex + ez * ez; if (e2 >= bd) continue;
        if (e2 > 4 && !B.P.inRoom && sightBlocked(A.x, A.y + 1.5, A.z, B.x, B.y + 1.3, B.z)) continue;
        bd = e2; best = B;
    }
    return best;
}
// her shot: as a crew member aims (not better than his enemies), the flash and the sound; a hit hurts the enemy
function fireAt(A, W, d, T) {
    const hx = Math.sin(A.h), hz = Math.cos(A.h), gx = A.x + hx * 0.55 - hz * 0.18, gy = A.y + 1.38, gz = A.z + hz * 0.55 + hx * 0.18;
    spawnFx(0, gx + hx * 0.12, gy, gz + hz * 0.12, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0);
    const att = 1 - Math.min(1, Math.hypot(A.x - TGT[0], A.z - TGT[2]) / 110); if (att > 0.05) gunshot(W.size * att, A.w === 3, 1, A.w === 5 ? 'shotgun' : A.w === 6 ? 'rifle' : '');
    alarm(A.x, A.z, 40); A.act = 2; A.actT = 0;
    const p = W.acc * (A.bro ? 1.1 : 0.7) * Math.max(0.15, 1 - d / W.range * 0.75) * (T.speed > 3 ? 0.6 : 1);   // (0.86.0: the story's people hit more than Salma)
    if (R() < p) hurt(T.P, (W.fall ? W.dmg * Math.max(0.3, 1.3 - d / W.range) : W.dmg) * (A.bro ? 1.5 : 0.85), A.x, A.z, true);
    else spawnFx(0, T.x + (R() - 0.5) * 2, T.y + 0.1 + R() * 1.4, T.z + (R() - 0.5) * 2, (R() - 0.5) * 3, R() * 2.5, (R() - 0.5) * 3, 0.2, 0.04, 0.02, 1.8, 1.4, 0.8, 9);
}
// a punch or a swing at its moment: still within reach, he is hit
// (Stage 2) a fist move (moves.js, the library's clips): its step in (the lunge), the hit at its contact frame, a heavy one knocks down
function fistMove(A, M, d) {
    A.act = 1; A.actT = 0; A.actHit = false; A.mv = M; A.mvDone = 0;
    A.mvSt = M.anim.fist ? Math.max(0, Math.min(M.step, d - 0.17 - M.anim.fist[1] * (A.P.scale || 1))) : 0;
}
// coming in to 1.3-2.3 m: decided once per approach whether he lunges (about one time in two); out past 2.6 m: again
// (Stage 2, 0.17.15) decided once per approach: the lunge from 1.3-2.3 m, the long roundhouse from 1.5-2.15 m, a short kick from
// 1.0-1.6 m (about 1 in 4 each), or neither
let RM = null;
function reachMove(A, d) {
    if (A.lr < 0) A.lr = R() < 0.75 ? 1 + (R() * 3 | 0) : 0;
    if (A.lr === 1 && d > 1.3 && d < 2.3) { A.lr = 0; return MOVES.lunge; }
    if (A.lr === 2 && d > 1.0 && d < 1.6) { A.lr = 0; return R() < 0.5 ? MOVES.kick : MOVES.snap; }
    if (A.lr === 3 && d > 1.5 && d < 2.15) { A.lr = 0; return MOVES.round; }
    return null;
}
function fistChain(A, W, d, k) {
    // jab, cross (now and then a quick kick), then the power hand, the high round kick or a jab
    const r = R(), M = A.chainN === 2 ? (r < 0.4 ? MOVES.power : r < 0.7 ? MOVES.mma : MOVES.jab) : A.chainN & 1 ? (r < 0.25 ? MOVES.snap : MOVES.cross) : MOVES.jab;
    fistMove(A, M, d); A.chainN++;
    // (the chain: the next after a breath; after it, a longer pause than one old punch: about the old damage per second)
    if (A.chainN >= 3 || R() < 0.3) { A.chainN = 0; A.cool = W.rate * k * (1.6 + R() * 0.8); } else A.cool = 0.3;
}
function fprog(t, a, b) { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }
function fistStep(A, W, dt, d) {
    const M = A.mv, a = M.anim, f = 1 / 30 / a.rate, sc = A.P.scale || 1;
    if (A.mvSt > 0 || a.back) {
        const s1 = fprog(A.actT, 0.04, a.hit * f) * A.mvSt + (a.back ? fprog(A.actT, a.backF[0] * f, a.backF[1] * f) * a.back * sc : 0), ds = s1 - A.mvDone;
        A.x += Math.sin(A.h) * ds; A.z += Math.cos(A.h) * ds; A.mvDone = s1;
    }
    if (!A.actHit && A.actT >= a.hit * f) {
        A.actHit = true;
        const reach = (a.fist ? a.fist[1] + 0.45 : W.reach + 0.45), dmg = W.dmg * M.dmg / MOVES.jab.dmg * 0.5;   // (the jab: half the old punch, the cross 1.75x, the lunge 2x a jab)
        if (A.duel) { const B = A.duel, dx = B.x - A.x, dz = B.z - A.z, q = Math.sqrt(dx * dx + dz * dz) || 1; if (q < reach) { B.hitT = 0.34; B.act = 0; B.mv = null; B.P.hitHead = R() < 0.5; B.x += dx / q * 0.12; B.z += dz / q * 0.12; B.P.hp = Math.max(62, B.P.hp - 1.5); if (A.dist < 45) punch(M.heavy, 1 - A.dist / 45); } }   // (0.52.0: each other)
        else if (A.ally) { const T = A.tgt; if (T && T.on && Math.hypot(T.x - A.x, T.z - A.z) < reach) { hurt(T.P, dmg * 0.8, A.x, A.z, false); punch(M.heavy); if (staggers(T.P, dmg * 0.8, M.knock) && T.P.hp > 0) knockPerson(T.P, A.x, A.z, M.hitstop); } }
        else if (A.onAlly) { if (d < reach) { hurt(A.at.P, dmg * A.dmgK, A.x, A.z, false); punch(M.heavy); } }
        else if (A.onMate) { if (d < reach) { mateHurt(dmg * A.dmgK, A.x, A.z); punch(M.heavy); } }   // (0.68.0)
        else if (player.on && d < reach) { hurtPlayer(dmg * A.dmgK, A.x, A.z); punch(M.heavy); if (staggers(player, dmg * A.dmgK, M.knock) && player.hp > 0 && player.knockT <= 0) knockPlayer(2.6); }
    }
    if (A.actT >= a.end * f) { A.act = 0; A.mv = null; }
}
function melee(A, W, dt, d) {
    A.actT += dt;
    if (A.act === 1 && A.mv) { fistStep(A, W, dt, d); return; }
    if (A.act === 1) {
        const c = clipOf(W.clip), dur = c ? c.n / 30 * 0.8 : 0.6;
        if (!A.actHit && A.actT >= dur * W.hitAt) {
            A.actHit = true;
            if (A.ally) { const T = A.tgt; if (T && T.on && Math.hypot(T.x - A.x, T.z - A.z) < W.reach + 0.45) { hurt(T.P, W.dmg * 0.8, A.x, A.z, false); punch(A.w === 1); } }
            else if (A.onAlly) { if (d < W.reach + 0.45) { hurt(A.at.P, W.dmg * A.dmgK, A.x, A.z, false); punch(A.w === 1); } }
            else if (A.onMate) { if (d < W.reach + 0.45) { mateHurt(W.dmg * A.dmgK, A.x, A.z); punch(A.w === 1); } }   // (0.68.0)
            else if (player.on && d < W.reach + 0.45) { hurtPlayer(W.dmg * A.dmgK, A.x, A.z); punch(A.w === 1); }   // (a knife: a stab, the same sound)
        }
        if (A.actT >= dur) A.act = 0;
    } else if (A.actT > 0.12) A.act = 0;                        // a shot's recoil pose
}
// (0.52.0, owner: "the police can spare the criminal's life ... like fainting ... they must stay alive and moving legs or arms when
// lying down") a suspect subdued (src/sim/cop.js faint()): the library's knockback falls him away from the blow, then he lies there
// stirring: the first part of getUp (on his back, an arm and a knee coming up) played back and forth, slow and uneven, with rests.
// A.fup > 0: coming round, getUp played on to its end, then A.faint < 0 hands him back (src/sim/cop.js). No allocation.
let FKB = null, FGU = null;
export function faintStart(A, fx, fz) {
    const P = A.P; let dx = A.x - fx, dz = A.z - fz; const d = Math.sqrt(dx * dx + dz * dz) || 1; dx /= d; dz /= d;
    A.faint = 0.001; A.fup = 0; A.fbase = 0.5; A.fseed = R() * 6.2832; A.fdx = dx; A.fdz = dz;
    A.mode = 4; A.speed = 0; A.gx = A.x; A.gz = A.z; A.hitT = 0; A.act = 0; A.mv = null; A.pose = ''; A.poseF = -1;
    A.h = Math.atan2(-dx, -dz); P.knock = 0; P.w2 = 0; P.stag = 0;   // (facing the blow: the knockback falls him away from it; a fist knockdown under way is let go)
}
export function faintUp(A) { if (A.faint >= 0 && A.fup <= 0) A.fup = 0.001; }
function faintPose(A, P, dt) {
    if (!FKB) { FKB = clipOf('knockback'); FGU = clipOf('getUp'); }
    if (A.fup > 0) {                                            // coming round: up from where the stirring left him
        A.fup += dt; const up = FGU.n / 30 * 1.15, u = Math.min(1, A.fup / up);
        P.clip = FGU; P.frame = Math.min(FGU.n - 1, A.fbase + u * (FGU.n - 1 - A.fbase));
        if (u >= 1) { A.faint = -0.5; A.fup = 0; P.clip = clipOf('idle'); P.frame = 0; if (A.bro) { A.mode = 0; P.hp = A.hp0 * 0.6; A.hitT = 0; } }   // (0.86.0: back in the fight)
        return;
    }
    A.faint += dt; const t = A.faint, fall = FKB.n / 30;
    if (t < fall) {                                             // the fall, sliding back a little (~0.9 m, slowing), never into a wall
        const u = t / fall, u0 = Math.max(0, u - dt / fall), db = ((1 - u0) ** 3 - (1 - u) ** 3) * 0.9;
        const nx = A.x + A.fdx * db, nz = A.z + A.fdz * db;
        if (!sightBlocked(A.x, A.y + 0.5, A.z, nx, A.y + 0.5, nz)) { A.x = P.x = P.rx = nx; A.z = P.z = P.rz = nz; }
        P.clip = FKB; P.frame = Math.min(FKB.n - 1, t * 30); return;
    }
    const s = Math.min(t - fall, 1.5) * 0.667, w = 0.5 + 0.5 * Math.sin((t - fall) * 1.6 + A.fseed), g = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((t - fall) * 0.37 + A.fseed * 1.7));   // (a slow stir, now stronger, now weaker; eased in from the fall's last pose)
    P.clip = FGU; P.frame = A.fbase = FGU.n * (0.015 + 0.14 * w * g * s);
}
// the clips: walk / jog / run blended by speed (one phase, as his), the gun up, a strike, a flinch, holding him
// (0.88.0, Act 3) somebody on board boat b, x m to port and z m to the bow of its middle: he goes where it goes, up and down with it. dh: where he looks (-99: ahead);
// aimAt: his gun up; helm: at the wheel
export const HELM = -0.42, SOLE = 0.38;                          // (where one sits at the wheel, along the boat: his feet; the deck over its middle)
export function deckAgent(A, b, x, z) { A.deck = b; A.dx = x; A.dy = 0; A.dz = z; A.dh = -99; A.aimAt = false; A.helm = false; A.mode = 4; A.speed = 0; A.pat = 0; A.h = b.h; deckAt(A); A.P.x = A.P.rx = A.x; A.P.z = A.P.rz = A.z; A.P.y = A.y; }
function deckAt(A) {
    const b = A.deck, fx = Math.sin(b.h), fz = Math.cos(b.h);
    A.x = A.px = b.x + fz * A.dx + fx * A.dz; A.z = A.pz = b.z - fx * A.dx + fz * A.dz; A.y = b.y - b.sunk + SOLE + A.dy + Math.sin(b.pitch) * A.dz + Math.sin(b.roll) * A.dx;
}
function deckStep(A, dt) {
    const b = A.deck, P = A.P; deckAt(A); A.dist = Math.hypot(TGT[0] - A.x, TGT[2] - A.z);
    const to = game.scene ? Math.atan2(player.x - A.x, player.z - A.z) : A.dh > -90 ? A.dh : b.h; A.h += angle(to - A.h) * Math.min(1, dt * (A.dh > -90 ? 9 : 4));
    if (A.act === 2 && (A.actT += dt) > 0.12) A.act = 0;
    if (!A.aimAt && !A.helm) { animate(A, P, dt); return; }
    P.x = P.rx = A.x; P.z = P.rz = A.z; P.y = A.y; P.h = P.rh = A.h; P.w2 = 0;
    const c = clipOf(A.helm ? 'drive' : 'aim'); P.clip = c; P.frame = A.helm ? 12 : A.act === 2 ? 9 : 8;
}
function animate(A, P, dt) {
    P.x = P.rx = A.x; P.z = P.rz = A.z; P.y = A.y; P.h = P.rh = A.h; P.w2 = 0;
    if (A.hitT > 0) { const c = clipOf(P.hitHead ? 'hitHead' : 'hit'); P.clip = c; P.frame = Math.min(c.n - 1, (0.34 - A.hitT) * 30); return; }
    if (A.act === 1 && A.mv) { const a = A.mv.anim, c = clipOf(a.clip); P.clip = c; P.frame = Math.min(c.n - 1, A.actT * 30 * a.rate); return; }   // (Stage 2)
    if (A.act === 1) { const c = clipOf(AWP[A.w].clip); P.clip = c; P.frame = Math.min(c.n - 1, A.actT * 30 / 0.8); return; }
    if (A.arrestT > 0.05) { const c = clipOf('interact'); P.clip = c; P.frame = Math.min(c.n - 1, A.arrestT * 30); return; }
    if (A.talk > 0) A.talk -= dt;
    if (A.faint >= 0) { faintPose(A, P, dt); return; }          // (0.52.0 a suspect out cold: src/sim/cop.js)
    if (A.pose && (A.mode === 4 || A.mode === 6) && A.speed < 0.3) { const c = clipOf(A.pose); P.clip = c; P.frame = A.poseF >= 0 ? Math.min(c.n - 1, A.poseF) : (A.idleT = (A.idleT + dt * 30) % c.n); return; }   // (0.40.0 a suspect: hands up / lying down, src/sim/cop.js)
    if ((A.mode === 4 || A.mode === 6) && A.speed < 0.3) { const tk = A.cheer || A.talk > 0, c = clipOf(tk ? 'talk' : 'idle'); A.idleT = (A.idleT + dt * 30 * (A.cheer ? 1.25 : 1)) % c.n; P.clip = c; P.frame = A.idleT; P.w2 = 0; return; }   // watching: gesturing or standing
    const v = A.speed, gun = !AWP[A.w].melee && ((A.hostile && A.sees && !A.arrest) || (A.ally && !!A.tgt && A.tgt.on && A.tgt.P.hp > 0));   // (0.16.0: the partner aims at her target)
    if (gun && v < 0.5) { const c = clipOf('aim'); P.clip = c; P.frame = Math.min(c.n - 1, A.act === 2 ? 9 : 8); return; }
    gaitOf(v, P.body, P.scale);                                       // (0.74.0: his stride matched to his speed, as the hero's: src/world/people.js)
    const g = GAIT[0], slow = g < 0, ca = clipOf(slow ? 'idle' : 'walk'), cb = clipOf(slow ? 'walk' : 'run'), w = slow ? 1 + g : g;
    A.phase = (A.phase + dt * GAIT[1]) % 1; A.idleT = (A.idleT + dt * 30) % clipOf('idle').n;
    P.clip = ca; P.frame = slow ? A.idleT : footFrame(ca, P.body, A.phase); P.clip2 = cb; P.frame2 = footFrame(cb, P.body, A.phase); P.w2 = w;   // (0.16.2: the clips in step on the left foot)
    if (gun) { P.clip = w > 0.5 ? cb : ca; P.frame = footFrame(P.clip, P.body, A.phase); P.clip2 = clipOf('aim'); P.frame2 = 8; P.w2 = 0.6; }
}
