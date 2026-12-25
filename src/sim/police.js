// The police and the wanted level (Phase 2, reworked 0.8.4 with the owner's table, DESIGN.md 5). Stars 1-5:
//  ★ minor crimes: one patrol car, two officers who try to arrest him (pistols)
//  ★★ more patrol cars, a persistent chase; they shoot
//  ★★★ a serious chase: three cars working together (one follows, one cuts him off ahead, one comes from the side),
//      roadblocks on the streets ahead, shotguns / SMGs / rifles
//  ★★★★ heavy: the intervention unit (a dark van of three with rifles), more cars, roadblocks of three, the helicopter
//  ★★★★★ the army: olive SUVs and pickups of soldiers (rifles, armour, accurate, deadly), army roadblocks, the helicopter
//      with a marksman. Hard to survive, harder to lose.
// 0.33.0 (owner: "adjust the police level, now they are easy, 5 star escape is not that hard"): longer searches, the count
// running slowly inside the search circle, units and helicopter searching the way he went, longer sight, more and faster
// cars, roadblocks more often.
// A crime counts only when someone sees (or hears) it: an officer or a police unit near and in sight at once; a passer-by near
// it calls (the stars come a few seconds later). Each crime is worth points and a floor of stars (CRIMES: the owner's table,
// 2026-11-30); the points add up while he is wanted (STAR_AT). Losing them: out of sight of every unit (and of the
// helicopter's light) for the search time (30 / 45 / 60 / 75 / 90 s); the units search round where he was last seen.
// Cars drive like police: the shortest way on the street graph to where he is (A*, src/sim/route.js nextRoad), the one-way
// streets both ways, slowing for the corners, overtaking traffic, siren on; up close they leave the lanes to ram his car (from
// behind its rear wheel: the PIT), cut in ahead, box him in; on foot they stop and the crew gets out, takes cover behind the
// car and spreads round him (src/sim/agents.js). No allocation per step.
import { copLog, scan } from './scanner.js';
import { clock } from './clock.js';
import { world, driveRoadAt, poseAt, poseIn, PIN, POSE, footAt, GQ, groundV, openSea, sightBlocked, insideLot, roadsNear } from '../world/world.js';
import { agents, spawnAgent, freeAgent, setHostile, unitAgent } from './agents.js';
import { arms, aimRay, WEAPONS } from './combat.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { crowd, witStart, witEnd, flee } from '../world/people.js';
import { POLICE } from '../world/car.js';
const POLICE_SUV = [0.025, 0.025, 0.03];
import { fx } from '../world/fx.js';
import { rng, sphereVisible } from '../engine/math.js';
import { nextRoad, NEXT, walkRoute } from './route.js';
import { heli, heliStep, heliOff } from './heli.js';
import { isPolice, career } from './career.js';
import { radioLine } from '../audio/voice.js';

const R = rng(9119), MAXC = 11;
export const SEARCH = [0, 30, 45, 75, 115, 170];             // s out of sight to lose them, by stars (0.33.0)
const ZONE = [0, 80, 110, 180, 250, 320];                     // the search circle (m, on the maps) round where he was last seen
const IN_ZONE = [1, 1, 1, 0.7, 0.5, 0.4];                     // how fast the count runs while he is still inside it
const SIGHT = [90, 90, 90, 105, 120, 140];                    // how far a car's crew knows him (m)
const STAR_AT = [0, 1, 4, 9, 18, 32];                         // points for each star
const CARS_AT = [0, 1, 2, 3, 5, 7];                           // cars chasing at once
// each crime (src/sim/combat.js crime types): [points, the stars it brings at least, how near a passer-by must be to report it]
const CRIMES = [null,
    [1, 1, 30],      // 1 a punch / a swing at someone
    [1, 1, 70],      // 2 a gunshot heard (an officer hears it: 2 stars)
    [2.5, 2, 40],    // 3 someone killed
    [3, 2, 40],      // 4 an attack on an officer (a punch, a shot, rammed): 2 stars
    [7, 3, 50],      // 5 an officer killed: 3 stars or more
    [1, 1, 30],      // 6 a car taken from its driver
    [1, 1, 30],      // 7 someone knocked down by his car
    [0.8, 1, 30],    // 8 cars rammed on purpose (the first knock is an accident: src/sim/drive.js)
    [2, 1, 45],      // 9 a police car taken (seen by an officer: 2 stars)
    [1.5, 1, 45],    // 10 someone shot (wounded)
    [2.5, 1, 40],    // 11 someone killed by his car
    [1, 1, 10]       // 12 a parked car stolen (only seen from close by)
];
const PAINT_ARMY = [0.36, 0.4, 0.26], PAINT_SWAT = [0.09, 0.1, 0.13];
// (0.16.11) witnesses: a passer-by who saw it takes out a phone and calls (5-9 s); the call can be stopped (scared off by a gun
// pointed at them, hurt, silenced or paid in a talk: src/sim/talk.js); what gets through sends the police to where the witness
// saw him, with a description (on foot / the vehicle) that is wrong once he has changed it
export const WIT = [];
for (let i = 0; i < 4; i++) WIT.push({ P: null, t: 0, pts: 0, lvl: 0, k: 0, x: 0, z: 0 });
// level: 0..5; pts: the crimes' points; unseen: s out of sight; (cx, cz) where he was last seen, r the search circle;
// pend*: a passer-by's call on its way; kills: officers killed while wanted
export const heat = { hush: false, grace: 0, level: 0, pts: 0, unseen: 0, cx: 0, cz: 0, r: 0, seen: false, pendL: 0, pendP: 0, pendT: 0, pendK: 0, pendX: 0, pendZ: 0, dispT: 0, blockT: 0,
    siren: 1e9, flash: 0, event: '', calls: 0, kills: 0, left: 0, unit: '',
    wev: '', silenced: 0, dsc: 0, dSi: 0, dPaint: null,
    vx: 0.5, vz: 0.5, told: false, trk: false };   // (0.39.0 trk: he drives a tracked Tesla: they always know where he is)   // (0.33.0: the way he was going when last seen; told: the circle explained this chase)   // (0.16.11 witnesses: an event for the HUD, calls stopped; the description: 1 on foot, 2 a vehicle (style, paint))
const CARS = [];
const TMP = new Float32Array(2), T = new Float32Array(4), V = new Float32Array(2);
let routeBudget = 0;
// the street pose of a police car / a probe (one shape each: no boxed numbers)
function poseC(c, lane) { PIN[0] = c.s; PIN[1] = lane; poseIn(c.road, c.dir); c.tx = POSE[0]; c.ty = POSE[1]; c.tz = POSE[2]; c.th = POSE[3]; }
function poseP(q, lane) { poseAt(q.road, q.s, q.dir, lane); q.tx = POSE[0]; q.ty = POSE[1]; q.tz = POSE[2]; q.th = POSE[3]; }
function car() {
    return { style: 'police', si: 3, kvx: 0, kvz: 0, kw: 0, c: POLICE, lights: 2, hp: 100, dk: 0, x: 1e9, y: 0.5, z: 1e9, h: 0.5, v: 0.5, on: false, mode: 0, road: null, s: 0.5, dir: 1, tx: 0.5, ty: 0.5, tz: 0.5, th: 0.5,
        crew: [null, null, null], crewN: 0, boarding: false, told: false, end: false, es: 0.5, gd: 0.5, askT: 0, way: new Float32Array(192), wn: 0, boardT: 0, banT: 0, slowT: 0, seeT: 0, sees: false, lostT: 0, farT: 0, near: 1e9, stuckT: 0, hitT: 0, lane: 0, kin: true, blockSide: 0,
        unit: 0, mdl: 0, role: 0, nr: null, nd: 1, gx: 0.5, gz: 0.5, goalT: 0, side: 1, turnV: 20, pv: 0.5, bk: 0.5 };
}
export function initPolice() { for (let i = 0; i < MAXC; i++) { const c = car(); CARS.push(c); world.cars.police.push(c); } }
// the modes: 0 off, 1 chase on the streets, 2 chase straight at his car, 3 stopped (the crew out), 4 leaving, 5 a roadblock,
// 6 an empty car left behind. Roles while chasing: 0 follows him, 1 cuts him off ahead, 2 comes from the side

// ---------------------------------------------------------------- crimes and witnesses
function starsOf(p) { let l = 0; while (l < 5 && p >= STAR_AT[l + 1]) l++; return l; }
function setLevel(l, x, z) {
    if (l > 0 && isPolice() && !career.rogue) return;              // (0.40.0) an officer is never hunted (0.41.0: unless gone rogue)
    const old = heat.level; l = Math.min(5, l);
    if (l <= old) return;
    log('level', x, z, l, old);                                   // (0.10.1 the Cop Scanner)
    heat.level = l; heat.cx = x; heat.cz = z; heat.unseen = 0; heat.dispT = Math.min(heat.dispT, 1.5);
    heat.event = old ? 'up' : 'wanted'; if (l === 4) heat.unit = 'swat'; else if (l === 5) heat.unit = 'army';
    if (heat.pts < STAR_AT[l]) heat.pts = STAR_AT[l];
    arrestRule();
}
function add(type, x, z, cop) {
    const C = CRIMES[type]; if (!C) return;
    let floor = C[1];
    if (cop && (type === 2 || type === 9)) floor = 2;                 // a shot or a police car taken in front of an officer
    heat.pts += C[0];
    setLevel(Math.max(floor, starsOf(heat.pts)), x, z);
    heat.cx = x; heat.cz = z; heat.unseen = 0;
}
function arrestRule() {                                  // only on one star, and only while he has not shot near them
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0) A.arrest = heat.level === 1 && !agents.armedSeen; }
}
// is there an officer / a unit near (x, z) who sees or hears it?
function copWitness(type, x, z) {
    if (type === 4 || type === 5 || type === 9) return true;                          // (done to them)
    const far = type === 2 ? 90 : 60;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && !A.inCar && A.role === 0 && A.P.hp > 0) { const d = Math.hypot(A.x - x, A.z - z); if (d < far && (A.sees || d < 25 || type === 2)) return true; } }
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (c.mode && c.mode !== 4 && c.mode !== 6 && Math.hypot(c.x - x, c.z - z) < (type === 2 ? 90 : 55)) return true; }
    if (heli.on && !heli.leaving && Math.hypot(heli.lx - x, heli.lz - z) < 30) return true;
    return false;
}
function report(type, x, z) {
    const C = CRIMES[type]; if (!C) return;
    const cop = copWitness(type, x, z);
    if (type === 2 || type === 3 || type === 5) agents.armedSeen = agents.armedSeen || cop;
    if (cop) { log('crime', x, z, type, 1); add(type, x, z, true); if (type === 2 && heat.level === 1) setLevel(2, x, z); return; }
    // a passer-by who saw it (near, nothing in between) calls the police: the nearest such, or one already on the phone
    let W = null, bd = C[2] * C[2];
    const y = footAt(x, z) + 1.4;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i]; if (!P.on || P.down > 0 || P.hp <= 0 || P.rag >= 0 || P.agent || P.wit < 0 || (P.wit === 0 && P.hurtT > 0)) continue;   // (not the one it was done to)
        const d2 = (P.rx - x) ** 2 + (P.rz - z) ** 2; if (d2 >= bd) continue;
        if (P.wit === 0 && d2 > 36 && sightBlocked(P.rx, P.y + 1.5, P.rz, x, y, z)) continue;
        bd = d2; W = P;
    }
    if (!W) return;
    if (heat.level > 0) { log('crime', x, z, type, 0); add(type, x, z, false); return; }         // already wanted: they hear at once
    let S = null;
    for (let i = 0; i < WIT.length; i++) if (WIT[i].P === W) S = WIT[i];
    if (!S) { for (let i = 0; i < WIT.length && !S; i++) if (!WIT[i].P) S = WIT[i]; if (!S) S = WIT[0]; if (S.P && S.P !== W) witEnd(S.P);
        S.P = W; S.t = 5 + R() * 4; S.pts = 0; S.lvl = 0; S.k = 0; witStart(W, x, z); heat.wev = 'call'; }
    S.pts += C[0]; S.lvl = Math.max(S.lvl, C[1]); S.x = x; S.z = z; if (!S.k || CRIMES[type][0] > CRIMES[S.k][0]) S.k = type;
}
// a witness's call: on its way, stopped, or through
function witStep(dt) {
    const w = WEAPONS[arms.cur], gun = (aimRay.on || arms.aim) && player.on && arms.cur > 0 && w && !w.melee;   // (free aim, or the remote's: the way he faces)
    const ax = aimRay.on ? aimRay.dx : Math.sin(player.h), az = aimRay.on ? aimRay.dz : Math.cos(player.h), al = Math.sqrt(ax * ax + az * az) || 1;
    for (let i = 0; i < WIT.length; i++) {
        const S = WIT[i], P = S.P; if (!P) continue;
        let stop = !P.on || P.hp <= 0 || P.down > 0 || P.rag >= 0 || P.wit <= 0 || P.hurtT > 0;   // (gone, down, hurt, or silenced in a talk)
        if (!stop && gun) {                                                // a gun pointed at them: they run (the bravest go on calling)
            const rx = P.rx - player.x, rz = P.rz - player.z, d = Math.sqrt(rx * rx + rz * rz);
            if (d < 40 && (arms.target === P || (rx * ax + rz * az) / (d * al + 1e-6) > (aimRay.on ? 0.97 : 0.93))) {   // (the remote's aim locks on someone: arms.target)
                flee(P, Math.atan2(rx, rz), 2); if (P.brave < 0.85) { stop = true; P.wit = 0; }
            }
        }
        if (stop) { witEnd(P); S.P = null; heat.silenced++; heat.wev = 'stop'; continue; }
        if ((S.t -= dt) > 0) continue;
        witEnd(P); S.P = null;                                            // the call gets through
        heat.calls++; log('crime', S.x, S.z, S.k || 1, 0); heat.pts += S.pts; setLevel(Math.max(S.lvl, starsOf(heat.pts)), S.x, S.z);
        heat.cx = S.x; heat.cz = S.z;
        heat.dsc = drive.on ? 2 : 1; heat.dSi = drive.si; heat.dPaint = drive.paint;
        heat.event = heat.event || 'called'; if (heat.event === 'wanted') heat.event = 'called';
    }
}
function dropWitnesses() { for (let i = 0; i < WIT.length; i++) { const S = WIT[i]; if (S.P) { witEnd(S.P); S.P = null; } } }
export function silenceWitness(P) { if (P.wit > 0) { P.wit = -1; } }

// ---------------------------------------------------------------- one step
export function policeStep(dt, planes) {
    // (todo 1, owner: "arrested, after jail the cops still follow me") after the bail or the hospital a clean slate for a while:
    // what happened before (people his car knocked down dying later, cars rammed counted late, crimes queued on the fate card)
    // starts no new chase; a new crime after the grace counts as usual
    if (heat.grace > 0) { heat.grace -= dt; arms.cn = 0; heat.pendT = 0; heat.pendP = 0; heat.pendL = 0; heat.pendK = 0; dropWitnesses(); return; }
    if (heat.hush) { arms.cn = 0; heat.pendT = 0; heat.pendP = 0; heat.pendL = 0; heat.pendK = 0; dropWitnesses(); }   // (0.86.0: a night the police were told to stay away: a mission's step)
    for (let i = 0; i < arms.cn; i++) report(arms.cq[i * 3] | 0, arms.cq[i * 3 + 1], arms.cq[i * 3 + 2]);
    arms.cn = 0;
    witStep(dt);
    if (heat.pendT > 0 && (heat.pendT -= dt) <= 0) {               // the call gets through
        heat.calls++; log('crime', heat.pendX, heat.pendZ, heat.pendK || 1, 0); heat.pendK = 0; heat.pts += heat.pendP; setLevel(Math.max(heat.pendL, starsOf(heat.pts)), heat.pendX, heat.pendZ);
        heat.event = heat.event || 'called'; if (heat.event === 'wanted') heat.event = 'called'; heat.pendL = 0; heat.pendP = 0;
    }
    routeBudget = 2;                                                // (at most two street searches a step, all cars together)
    const on = player.on || drive.on;
    if (player.on) { T[0] = player.x; T[1] = player.y; T[2] = player.z; T[3] = player.speed; V[0] = player.vx || 0; V[1] = player.vz || 0; }
    else if (drive.on) { const v = drive.veh; T[0] = v.px; T[1] = v.py; T[2] = v.pz; T[3] = v.speed; V[0] = v.vx; V[1] = v.vz; }
    // seen by an officer, a car in sight, the helicopter's light?
    let seen = agents.seen;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if ((c.mode === 1 || c.mode === 2 || c.mode === 5) && c.sees && c.near < SIGHT[heat.level]) seen = true; }
    if (heli.on && heli.sees) seen = true;
    if (heat.trk && drive.on && !isPolice()) seen = true;                          // (0.39.0: the Tesla's tracker gives him away)
    heat.seen = seen && heat.level > 0; agents.level = heat.level;
    // (the radio: 'searching' once he has been out of sight 4 s, 'spotted' when a unit sees him again after that: no chatter)
    if (heat.level > 0) {
        if (heat.seen) { if (scan.searching) { scan.searching = false; log('spotted', T[0], T[2], heat.level, 0); } }
        else if (!scan.searching && heat.unseen > 4) { scan.searching = true; log('search', heat.cx, heat.cz, heat.level, 0); if (heat.level >= 3 && !heat.told) { heat.told = true; heat.event = heat.event || 'zone'; } }
    }
    if (heli.on !== scan.heli) { scan.heli = heli.on; if (heli.on && heat.level > 0) log('heli', heat.cx, heat.cz, heli.army ? 1 : 0, 0); }
    if (heat.level > 0) {
        heat.r = ZONE[heat.level];
        if (heat.seen) { heat.cx = T[0]; heat.cz = T[2]; heat.vx = V[0]; heat.vz = V[1]; if (player.on) heat.vx = heat.vz = 0; heat.unseen = 0; heat.dsc = 0; }
        else heat.unseen += dt * ((T[0] - heat.cx) * (T[0] - heat.cx) + (T[2] - heat.cz) * (T[2] - heat.cz) < heat.r * heat.r ? IN_ZONE[heat.level] : 1);
        // (0.16.11) still only the witness's word to go on, and he no longer looks like it (out of the car, another one, a new
        // paint): the search ends sooner
        if (!heat.seen && heat.dsc && (heat.dsc === 1 ? drive.on : !drive.on || drive.si !== heat.dSi || drive.paint !== heat.dPaint)) heat.unseen += dt * 0.8;
        heat.left = Math.max(0, SEARCH[heat.level] - heat.unseen);
        if (heat.unseen >= SEARCH[heat.level]) loseHeat();
    }
    // cars: as many chasing as the stars ask, a new one every few seconds (sooner the more stars); roadblocks from 3 stars
    if (heat.level > 0 && on) {
        let active = 0; for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (c.mode >= 1 && c.mode <= 3) active++; }
        if (active < CARS_AT[heat.level] && (heat.dispT -= dt) <= 0) { heat.dispT = (7 - heat.level) * (0.7 + R() * 0.5); dispatch(planes, active); }
        if (heat.level >= 3 && drive.on && T[3] > 8 && (heat.blockT -= dt) <= 0) { heat.blockT = heat.level >= 5 ? 13 : heat.level >= 4 ? 18 : 28; roadblock(); }
    }
    const ahead = Math.min(heat.unseen, 8);                        // (the helicopter looks down the way he went)
    heliStep(dt, T, on && heat.level > 0, seen && !heli.sees, heat.cx + heat.vx * ahead, heat.cz + heat.vz * ahead, heat.level, fx.night);
    heat.flash = (heat.flash + dt * 2.1) % 1;
    heat.siren = 1e9;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (c.mode) stepCar(c, dt, planes, on); }
    beacons();
}
// (0.68.0 Play together) the friend's stars on my device too: one wanted level for the team (raised only; src/main.js coopStars)
export function teamLevel(l, x, z) { if (l > heat.level) setLevel(l, x, z); }
export function loseHeat() {
    if (heat.level > 0) log('lost', heat.cx, heat.cz, heat.level, 0); scan.searching = false;
    dropWitnesses(); heat.dsc = 0;
    heat.level = 0; heat.pts = 0; heat.unseen = 0; heat.pendL = 0; heat.pendP = 0; heat.pendT = 0; heat.event = 'lost'; heat.kills = 0; heat.left = 0; heat.told = false; heat.vx = heat.vz = 0; agents.armedSeen = false;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (!c.mode) continue; if (c.mode === 3 || c.mode === 5) board(c); else if (c.mode !== 6) c.mode = 4; }
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0 && !A.car && !A.inCar) { A.hostile = false; A.P.threat = false; A.mode = 3; } }
}
// clear everything (a new life, a mission's start)
export function resetPolice() {
    heat.level = 0; heat.pts = 0; heat.unseen = 0; heat.pendL = 0; heat.pendP = 0; heat.pendT = 0; heat.dispT = 0; heat.blockT = 0; heat.event = ''; heat.kills = 0; heat.left = 0; heat.told = false; heat.vx = heat.vz = 0; agents.armedSeen = false;
    arms.cn = 0;
    for (let i = 0; i < CARS.length; i++) offCar(CARS[i]);
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0) freeAgent(A); }
    heliOff();
}
function offCar(c) { c.mode = 0; c.on = false; c.x = c.z = 1e9; c.v = 0; c.road = null; c.nr = null; for (let k = 0; k < 3; k++) { if (c.crew[k]) { if (c.crew[k].car === c) freeAgent(c.crew[k]); c.crew[k] = null; } } c.crewN = 0; }
// what a car is: 0 a police saloon (two officers), 1 the intervention unit's van (three, rifles), 2 the army (an SUV or a pickup,
// three soldiers)
function dress(c, unit) {
    c.unit = unit;
    if (unit === 0) { const r = R(); c.style = 'police'; c.si = 3; c.mdl = r < 0.5 ? 1 : r < 0.75 ? 2 : r < 0.88 ? 3 : 4; c.c = c.mdl === 2 ? POLICE_SUV : POLICE; }   // (0.44.0: the owner's four models; the SUV black)
    else if (unit === 1) { c.style = 'van'; c.si = 2; c.c = PAINT_SWAT; c.mdl = 0; }
    else { const pk = R() < 0.4; c.style = pk ? 'pickup' : 'suv'; c.si = pk ? 6 : 7; c.c = PAINT_ARMY; c.mdl = 0; }
}
function unitFor(level, active) { return level >= 5 ? (R() < 0.75 ? 2 : 1) : level >= 4 ? (active % 2 ? 1 : 0) : 0; }
// a car on a street 120-260 m from him (nearer the more stars), out of view, heading his way; its role in the chase
const NR = [];
function dispatch(planes, active) {
    let c = null; for (let i = 0; i < CARS.length; i++) if (!CARS[i].mode) { c = CARS[i]; break; }
    if (!c) return;
    const near = roadsNear(T[0], T[2], NR), d0 = heat.level >= 4 ? 100 : 130;
    for (let tries = 0; tries < 30; tries++) {
        const r = near[Math.floor(R() * near.length)]; if (!r || !r.conn || !r.len || r.cls > 3) continue;
        const s = R() * r.len; c.road = r; c.s = s; c.dir = 1; poseC(c, 0);
        const d = Math.hypot(c.tx - T[0], c.tz - T[2]); if (d < d0 || d > 260) continue;
        if (tries < 24 && sphereVisible(planes, c.tx, c.ty + 1, c.tz, 3)) continue;
        const e = Math.min(r.len, s + 10); c.s = e; poseC(c, 0); const d2 = Math.hypot(c.tx - T[0], c.tz - T[2]); c.s = s;
        c.dir = d2 < d ? 1 : -1; poseC(c, r.hw * 0.4);
        dress(c, unitFor(heat.level, active));
        c.x = c.tx; c.y = c.ty; c.z = c.tz; c.h = c.th; c.v = 10; c.mode = 1; c.on = true; c.hp = 100; c.dk = 0; c.crewN = c.unit ? 3 : 2; c.crew[0] = c.crew[1] = c.crew[2] = null;
        c.role = heat.level >= 3 ? active % 3 : 0; c.side = R() < 0.5 ? 1 : -1; c.nr = null;
        c.lostT = 0; c.farT = 0; c.stuckT = 0; c.seeT = 0; c.sees = false; c.goalT = 0; c.told = c.role === 0; c.end = false; c.askT = 0; c.gd = 1e9; c.wn = 0;
        log('unit', c.x, c.z, c.unit, CARS.indexOf(c));
        return;
    }
}
// cars across the street ahead of his car (110-170 m along the way he drives), an officer behind each; three from 4 stars
function roadblock() {
    const v = drive.veh, r0 = driveRoadAt(v.px, v.pz, TMP); if (!r0) return;
    const hx = v.vx / (v.speed || 1), hz = v.vz / (v.speed || 1);
    let r = r0, s = TMP[0], dir = 1;
    const probe = { road: r, s: Math.min(r.len, s + 5), dir: 1, tx: 0, ty: 0, tz: 0, th: 0 }; poseP(probe, 0);
    if (Math.sin(probe.th) * hx + Math.cos(probe.th) * hz < 0) dir = -1;
    let left = 120 + v.speed * 2;                                  // walk the streets ahead: the one that goes on straightest
    while (left > 0) {
        const rest = dir > 0 ? r.len - s : s;
        if (rest > left) { s += left * dir; left = 0; break; }
        left -= rest;
        const c = r.conn[dir > 0 ? 1 : 0]; let best = -1, bd = -2;
        probe.road = r; probe.s = dir > 0 ? r.len : 0; probe.dir = dir; poseP(probe, 0); const ax = Math.sin(probe.th), az = Math.cos(probe.th);
        for (let i = 0; i < c.length; i += 2) {
            const q = c[i], f = c[i + 1]; probe.road = q; probe.dir = f === 0 ? 1 : -1; probe.s = f === 0 ? Math.min(q.len, 8) : Math.max(0, q.len - 8); poseP(probe, 0);
            const dd = Math.sin(probe.th) * ax + Math.cos(probe.th) * az; if (dd > bd) { bd = dd; best = i; }
        }
        if (best < 0 || bd < 0.3) return;                 // no straight way on: no roadblock
        r = c[best]; dir = c[best + 1] === 0 ? 1 : -1; s = dir > 0 ? 0 : r.len;
    }
    const want = heat.level >= 4 ? 3 : 2, lanes = want === 3 ? [1, -1, 0] : [1, -1];
    let made = 0;
    for (let i = 0; i < CARS.length && made < want; i++) {
        const c = CARS[i]; if (c.mode) continue;
        dress(c, heat.level >= 5 ? 2 : heat.level >= 4 && made === 2 ? 1 : 0);
        c.road = r; c.s = s + made * 2.6 * dir; c.dir = dir; poseC(c, lanes[made] * r.hw * 0.45);
        c.x = c.tx; c.y = c.ty; c.z = c.tz; c.h = c.th + (made % 2 ? -1.25 : 1.25); c.v = 0; c.mode = 5; c.on = true; c.hp = 100; c.dk = 0; c.crewN = 0; c.crew[0] = c.crew[1] = c.crew[2] = null;
        const A = spawnAgent(0, weaponFor(c.unit, heat.level, made), c.x - Math.sin(c.th) * 3, c.z - Math.cos(c.th) * 3, c.th + Math.PI);
        if (A) { unitAgent(A, c.unit); A.car = c; c.crew[0] = A; setHostile(A, true); A.arrest = false; }
        made++;
    }
    if (made) log('block', r.p[0], r.p[2], made, 0, r);
}
// the weapon of an officer: pistols at 1 star; a shotgun now and then at 2; SMGs, shotguns, rifles at 3; the unit and the
// army: rifles (an SMG or a shotgun among them)
function weaponFor(unit, level, k) {
    const q = R();
    if (unit === 2) return q < 0.8 ? 6 : 3;
    if (unit === 1) return q < 0.6 ? 6 : q < 0.85 ? 3 : 5;
    if (level >= 3) return k === 0 ? 2 : q < 0.4 ? 3 : q < 0.7 ? 5 : 6;
    if (level === 2) return k === 1 && q < 0.4 ? 5 : 2;
    return 2;
}
// the crew out of a stopped car: round it, hostile (arrest on one star)
function deploy(c) {
    c.mode = 3; c.v = 0;
    const rx = Math.cos(c.h), rz = -Math.sin(c.h), far = !c.sees && Math.hypot(heat.cx - c.x, heat.cz - c.z) > 40;
    c.wn = far ? walkRoute(c.x, c.z, heat.cx, heat.cz, c.way, 96, false) : 0;      // (0.85.0) out of sight of him: along the streets to the place that was reported (they ran straight at it, into the houses)
    for (let k = 0; k < 3; k++) {
        if (k >= c.crewN) { c.crew[k] = null; continue; }
        const sg = k === 1 ? -1 : 1, back = k === 2 ? -2.2 : 0;
        const A = spawnAgent(0, weaponFor(c.unit, heat.level, k), c.x + rx * 1.4 * sg + Math.sin(c.h) * back, c.z + rz * 1.4 * sg + Math.cos(c.h) * back, c.h + 1.57 * sg);
        c.crew[k] = A; if (!A) continue;
        unitAgent(A, c.unit); A.car = c; A.slot = k + (c === CARS[0] ? 0 : 3 * CARS.indexOf(c)); setHostile(A, true); A.arrest = heat.level === 1 && !agents.armedSeen;
        if (far) { A.lx = heat.cx; A.lz = heat.cz; A.wi = 1; }
    }
}
function board(c) {                                     // the crew back in (alive ones); then it drives on
    let any = false;
    for (let k = 0; k < 3; k++) { const A = c.crew[k]; if (A && A.on && A.car === c && !A.inCar && A.P.hp > 0) { if (Math.hypot(A.x - c.x, A.z - c.z) > 45) { A.car = null; c.crew[k] = null; if (heat.level === 0) { A.hostile = false; A.P.threat = false; A.mode = 3; } continue; }   // (0.85.0: too far to run back: he goes on on foot, or walks off; he vanished after 7 s)
        A.mode = 2; A.hostile = false; A.P.threat = false; any = true; } }
    c.boardT = any ? 7 : 0; c.mode = 3; c.boarding = true;
}

// ---------------------------------------------------------------- driving
// where a chasing car heads: him (seen), a point ahead of him (the one cutting him off), beside him (the flanker); a point
// of the search circle while he is out of sight. (0.85.0) The follower drives to the place that was reported (or where he was last seen) before it searches round it: it
// went to a point of the circle by chance, and he could stand where the call had come from for 40 s without a car passing
function goal(c, dt, d) {
    if (heat.seen || d < 40) {
        c.told = c.role === 0;
        if (c.role === 1 && drive.on && T[3] > 4) { const k = Math.min(7, Math.max(2, d / 20)); c.gx = T[0] + V[0] * k; c.gz = T[2] + V[1] * k; }
        else if (c.role === 2 && d > 35) { const sp = T[3] || 1, fx = V[0] / sp, fz = V[1] / sp; c.gx = T[0] + fz * 30 * c.side + V[0] * 1.5; c.gz = T[2] - fx * 30 * c.side + V[1] * 1.5; }
        else { c.gx = T[0]; c.gz = T[2]; }
        c.goalT = 0;
    } else if (c.told) {
        c.gx = heat.cx; c.gz = heat.cz; c.goalT = 0; const x = c.gx - c.x, z = c.gz - c.z; if (x * x + z * z < 625 || c.lostT > 6) c.told = false;
    } else if ((c.goalT -= dt) <= 0 || Math.hypot(c.gx - c.x, c.gz - c.z) < 20) {
        const a = R() * 6.2832, rr = Math.sqrt(R()) * heat.r * 0.7, k = c.role ? 6 + R() * 6 : 0;   // (the others than the followers: ahead, the way he went)
        c.gx = heat.cx + heat.vx * k + Math.sin(a) * rr; c.gz = heat.cz + heat.vz * k + Math.cos(a) * rr; c.goalT = 9 + R() * 6;
    }
}
function stepCar(c, dt, planes, on) {
    const dx = T[0] - c.x, dz = T[2] - c.z, d = Math.hypot(dx, dz); c.near = d;
    if (on && (c.seeT -= dt) <= 0) { c.seeT = 0.25; c.sees = d < SIGHT[heat.level] + 10 && !sightBlocked(c.x, c.y + 1.4, c.z, T[0], T[1] + 1.2, T[2]); }
    if (c.hitT > 0) c.hitT -= dt;
    const vis = sphereVisible(planes, c.x, c.y + 1, c.z, 3);
    if (c.mode >= 3) {
        if (d > 320 && !vis) { offCar(c); return; }               // far behind and out of view: gone
    }
    if (c.mode === 1 || c.mode === 2) {
        if (d < 110) heat.siren = Math.min(heat.siren, d);
        if (d > 220) c.farT += dt; else c.farT = 0;
        if (c.farT > (heat.level >= 4 ? 10 : 30) && !vis) { offCar(c); return; }           // lost on the way: another comes
    }
    if (c.mode === 4 && d > 260 && !vis) { offCar(c); return; }
    if (c.mode === 3) {                                            // stopped, the crew out: back in when he drives away
        if (c.boarding) {
            let out = 0; for (let k = 0; k < 3; k++) { const A = c.crew[k]; if (A && A.on && !A.inCar && A.car === c && A.P.hp > 0) out++; }
            c.boardT -= dt;
            if (!out || c.boardT <= 0) {
                let n = 0; for (let k = 0; k < 3; k++) { const A = c.crew[k]; if (A && A.on && A.car === c && A.P.hp > 0) { if (A.inCar) n++; freeAgent(A); } c.crew[k] = null; }
                c.boarding = false; c.crewN = n;
                if (!n) { c.mode = 6; return; }                    // nobody left: an empty car (he can take it)
                const r = driveRoadAt(c.x, c.z, TMP); if (!r) { offCar(c); return; }
                c.road = r; c.s = TMP[0]; c.dir = 1; poseC(c, 0); if (Math.sin(c.th) * Math.sin(c.h) + Math.cos(c.th) * Math.cos(c.h) < 0) c.dir = -1;
                c.mode = heat.level > 0 ? 1 : 4; c.v = 2; c.nr = null;
            }
        } else if (heat.level > 0 && drive.on && d > 40) board(c);
        return;
    }
    if (c.mode === 5 || c.mode === 6) return;                      // a roadblock / an empty car stays
    if (c.banT > 0) c.banT -= dt;
    // up close and in sight of his car: off the lanes, at it (they ram)
    if (c.mode === 1 && drive.on && heat.level >= 3 && d < 45 && c.sees && c.banT <= 0) { c.mode = 2; c.slowT = 0; c.stuckT = 0; }   // (0.9.7, owner: 1-2 stars overpowered: they follow, siren on, and never ram) (0.47.0: the body was inside the comment, so they never rammed)
    if (c.mode === 2) { direct(c, dt, d); return; }
    const chase = c.mode === 1 && heat.level > 0 && on;
    if (chase) goal(c, dt, d);
    const r = c.road;
    // the speed: fast on the big streets when they know where he is, a patrol's pace while searching; slower into a corner
    let want = chase ? (heat.seen ? (r.cls >= 4 ? 13 : r.cls >= 3 ? 18 : 23) : (r.cls >= 4 ? 9 : 12)) : 10;
    if (heat.level >= 4 && chase && heat.seen) want *= heat.level >= 5 ? 1.28 : 1.16;
    if (c.hp < 30) want *= 0.6;                                     // (0.14.0: a badly damaged car limps on)
    const rest = c.dir > 0 ? r.len - c.s : c.s;
    if (!c.nr && rest < 45) plan(c, chase);                         // the next street, early enough to brake for it
    if (rest < 30 && c.nr) want = Math.min(want, c.turnV + rest * 0.45);
    if (chase && player.on) {                                      // he is on foot: stop near him, the crew gets out
        if (d < 30 && c.sees || d < 14) want = 0;
        if (d < 75) c.lostT += dt; else c.lostT = 0;
        // (0.85.0) the place that was reported lies 45 to 150 m from the nearest street they drive on (half of the city's streets lie over 75 m from one: nobody ever came there): they
        // stop where they pass nearest to it (either side of a divided avenue), and the crew goes on on foot
        if (c.told && !heat.seen) {
            if ((c.askT -= dt) <= 0) { c.askT = 1; const q = driveRoadAt(heat.cx, heat.cz, TMP); c.end = !!q && TMP[1] > 45 && TMP[1] < 150; c.es = TMP[1]; }
            const ex = heat.cx - c.x, ez = heat.cz - c.z, gd = Math.sqrt(ex * ex + ez * ez);
            if (c.end && gd < c.es + 30 && gd > c.gd - 0.01) want = 0;      // (no nearer any more)
            c.gd = gd;
        }
        if (want === 0 && c.v < 1) { deploy(c); return; }
        if (c.lostT > 7 && c.v < 3) { deploy(c); return; }      // as near as the streets go (the medina's lanes): on foot
        if (c.lostT > 7) want = 0;
    }
    // traffic ahead in its lane and none to overtake into: slow behind it
    let lane = c.road.hw * 0.42, blocked = 0;
    const M = world.cars.moving;
    for (let i = 0; i < M.length; i++) {
        const m = M[i]; if (m.road !== c.road) continue;
        const ahead = (m.s - c.s) * c.dir; if (ahead <= 0 || ahead > 20) continue;
        if (m.dir === c.dir) { lane = -lane; if (r.hw < 3.2) blocked = Math.max(blocked, 20 - ahead); }
    }
    if (blocked > 0) want = Math.min(want, Math.max(4, want - blocked));
    c.v += Math.max(-10 * dt, Math.min(5.5 * dt, want - c.v));
    c.s += c.v * dt * c.dir;
    if ((c.dir > 0 && c.s > r.len) || (c.dir < 0 && c.s < 0)) {
        const over = c.dir > 0 ? c.s - r.len : -c.s;
        if (!c.nr) plan(c, chase);
        c.road = c.nr; c.dir = c.nd; c.s = c.dir > 0 ? 0 : c.road.len; c.nr = null;
        c.s += over * c.dir;
    }
    c.lane += (lane - c.lane) * Math.min(1, dt * 2);
    poseC(c, c.lane);
    const k = 1 - Math.exp(-dt * 6);
    c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.y = c.ty;
    let dh = c.th - c.h; dh -= Math.round(dh / 6.283185) * 6.283185; c.h += dh * k;
}
// the next street at the end it drives to: the shortest way to its goal (A*, a few searches a step for all the cars; else the
// street whose far end is nearest), and how fast it can take that corner (the turn's angle)
function plan(c, chase) {
    const r = c.road, e = c.dir > 0 ? 1 : 0;
    let ok = false;
    if (chase && routeBudget > 0) { routeBudget--; ok = nextRoad(r, e, c.gx, c.gz, 15000); if (ok) { c.nr = NEXT.road; c.nd = NEXT.dir; } }
    if (!ok) {
        const cn = r.conn[e];
        let best = -1, bd = 1e18;
        for (let i = 0; i < cn.length; i += 2) {
            const q = cn[i], f = cn[i + 1], p = q.p, k = f === 0 ? p.length - 3 : 0;
            let dd = chase ? Math.hypot(p[k] - c.gx, p[k + 2] - c.gz) : R() * 100;
            if (f === 1 && q.one && !chase) dd += 1e6;
            if (q.cls >= 4) dd += 30;
            if (dd < bd) { bd = dd; best = i; }
        }
        if (best < 0) { c.nr = r; c.nd = -c.dir; c.turnV = 4; return; }   // a dead end: turn round
        c.nr = cn[best]; c.nd = cn[best + 1] === 0 ? 1 : -1;
    }
    // the corner: the angle between this street's last stretch and the next one's first
    const p = r.p, n = p.length / 3, i1 = e ? n - 1 : 0, i0 = e ? n - 2 : 1;
    const ax = p[i1 * 3] - p[i0 * 3], az = p[i1 * 3 + 2] - p[i0 * 3 + 2];
    const q = c.nr.p, m = q.length / 3, j0 = c.nd > 0 ? 0 : m - 1, j1 = c.nd > 0 ? 1 : m - 2;
    const bx = q[j1 * 3] - q[j0 * 3], bz = q[j1 * 3 + 2] - q[j0 * 3 + 2];
    const cs = (ax * bx + az * bz) / ((Math.sqrt(ax * ax + az * az) * Math.sqrt(bx * bx + bz * bz)) || 1);
    c.turnV = c.nr === r ? 4 : 6 + 17 * Math.max(0, cs) * Math.max(0, cs);
}
// off the lanes, at his car: from behind its rear wheel (the PIT: a nudge that spins it), the one cutting him off ahead of it,
// faster than him; a building ahead or no sight for long: back to the streets
function direct(c, dt, d) {
    const v = drive.veh, sp = v.speed || 1, fx = v.vx / sp, fz = v.vz / sp;
    let ax, az;
    if (c.role === 1 && sp > 5 && d > 10) { ax = v.px + v.vx * 1.2 + fx * 9 - c.x; az = v.pz + v.vz * 1.2 + fz * 9 - c.z; }   // in front of him
    else {
        const sx = fz * c.side, sz = -fx * c.side;                                            // his rear quarter, on its side
        ax = v.px - fx * 1.6 + sx * 1.0 + v.vx * 0.35 - c.x; az = v.pz - fz * 1.6 + sz * 1.0 + v.vz * 0.35 - c.z;
    }
    const want = d > 12 ? Math.min(heat.level >= 5 ? 34 : heat.level >= 4 ? 31 : 26, v.speed + 7) : v.speed + 2.5;
    c.h += Math.max(-dt * 1.7, Math.min(dt * 1.7, angle(Math.atan2(ax, az) - c.h)));
    c.v += Math.max(-9 * dt, Math.min(4.8 * dt, want - c.v));
    // a wall ahead: swing to the freer side and slide along it; walled in: stuck
    const la = 2.4 + c.v * 0.25;
    if (insideLot(c.x + Math.sin(c.h) * la, c.z + Math.cos(c.h) * la)) {
        const l = !insideLot(c.x + Math.sin(c.h + 0.7) * la, c.z + Math.cos(c.h + 0.7) * la), r = !insideLot(c.x + Math.sin(c.h - 0.7) * la, c.z + Math.cos(c.h - 0.7) * la);
        if (l || r) { c.h += (l ? 1 : -1) * dt * 3; c.v *= 1 - dt * 2; } else { c.v *= 0.5; c.stuckT += dt; }
    } else c.stuckT = Math.max(0, c.stuckT - dt);
    if (c.v > 0.05 && openSea(c.x + Math.sin(c.h) * 3, c.z + Math.cos(c.h) * 3)) c.v = 0;      // (0.84.0: never into the sea)
    if (c.v > 0.05 && !insideLot(c.x + Math.sin(c.h) * 2.2, c.z + Math.cos(c.h) * 2.2)) { c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; }
    // his car stopped close by: they get out round it (and back in when he drives off)
    if (v.speed < 2 && d < (heat.level >= 3 ? 22 : 14)) { if ((c.slowT += dt) > 1.2) { c.v = 0; deploy(c); return; } } else c.slowT = 0;
    GQ[0] = c.x; GQ[1] = c.z; groundV(); c.y += (GQ[2] - c.y) * Math.min(1, dt * 10);   // (0.84.0: the ground as drawn)
    if (d < 110) heat.siren = Math.min(heat.siren, d);
    if (c.sees) c.lostT = 0; else c.lostT += dt;
    if (d > 70 || c.lostT > 3 || c.stuckT > 1.2 || !drive.on || heat.level === 0) {
        const r = driveRoadAt(c.x, c.z, TMP); if (!r) { offCar(c); return; }
        c.road = r; c.s = TMP[0]; c.dir = 1; poseC(c, 0);
        if (Math.sin(c.th) * Math.sin(c.h) + Math.cos(c.th) * Math.cos(c.h) < 0) c.dir = -1;
        c.mode = heat.level > 0 ? 1 : 4; c.lane = 0; c.stuckT = 0; c.banT = 4; c.nr = null;
    }
}
function angle(a) { return a - Math.round(a / 6.283185) * 6.283185; }

// the light bars: flag + 4 while flashing, and a halo over each lens (fx.bn: drawn added by src/world/fx.js); the army's
// vehicles have none (headlights only), the unit's van a bar on its roof
function beacons() {
    let n = 0; const B = fx.bd;
    for (let i = 0; i < CARS.length; i++) {
        const c = CARS[i];
        const on = c.mode && c.mode !== 4 && c.mode !== 6;
        if (c.unit === 2) { c.lights = fx.night > 0.3 && c.mode ? 1 : 0; continue; }
        c.lights = (c.unit === 0 ? 2 : 0) + (on ? 4 : 0) + (fx.night > 0.3 && c.mode ? 1 : 0);
        if (!on || n > 14) continue;
        const rx = Math.cos(c.h), rz = -Math.sin(c.h), y = c.y + (c.unit === 1 ? 1.92 : 1.56), fz = c.unit === 1 ? 1.2 : 0.1;
        for (let k = 0; k < 2; k++) {
            const sg = k ? -1 : 1, lit = ((heat.flash + (k ? 0.5 : 0)) % 1) >= 0.5, o = n * 8;
            B[o] = c.x + rx * 0.29 * sg + Math.sin(c.h) * fz; B[o + 1] = y; B[o + 2] = c.z + rz * 0.29 * sg + Math.cos(c.h) * fz; B[o + 3] = lit ? 1 : 0;
            B[o + 4] = k ? 0.08 : 1.0; B[o + 5] = k ? 0.25 : 0.06; B[o + 6] = k ? 1.0 : 0.04; B[o + 7] = 0; n++;
        }
    }
    fx.bn = n;
}
// he takes a police car (src/sim/enter.js): its record goes back to the pool; the officers still around are angry
export function takePoliceCar(c) {
    for (let k = 0; k < 3; k++) { const A = c.crew[k]; if (A && A.car === c) { A.car = null; if (A.on && A.P.hp > 0) { if (A.inCar) freeAgent(A); else { setHostile(A, true); A.mode = 1; } } } c.crew[k] = null; }
    c.mode = 0; c.on = false; c.x = c.z = 1e9; c.v = 0; c.crewN = 0; c.boarding = false;
}
// (0.14.0) one of their cars on fire (src/sim/wreck.js: its burning shell is already in the street): the crew still in it
// bail out round it, hostile; its chase is over (its record back to the pool: another may be sent)
export function policeCarDown(c) {
    log('down', c.x, c.z, 0, 0, null);
    if (c.crewN && (c.mode === 1 || c.mode === 2 || c.mode === 4)) deploy(c);
    for (let k = 0; k < 3; k++) { const A = c.crew[k]; if (A && A.car === c) { A.car = null; if (A.on && A.P.hp > 0) { if (A.inCar) freeAgent(A); else { setHostile(A, true); A.mode = 1; } } } c.crew[k] = null; }
    c.mode = 0; c.on = false; c.x = c.z = 1e9; c.v = 0; c.crewN = 0; c.boarding = false; c.road = null; c.nr = null;
}
// for the HUD and the minimap
export function policeCars() { return CARS; }
export function policeFlash() { return heat.flash; }
// dev (the browser checks): wanted at once at level l where he is (0: clear)
export function setWanted(l, x, z) { if (!l) { resetPolice(); return; } if (isPolice() && !career.rogue) return;   /* (0.40.0: never wanted as an officer; 0.41.0 unless gone rogue) */ l = Math.max(l, heat.level); heat.pts = Math.max(heat.pts, STAR_AT[l]); setLevel(l, x, z); heat.level = l; heat.cx = x; heat.cz = z; }   // (0.47.0: never lowers the stars: a mission alarm at 3 stars no longer drops him to 1)

// the Cop Scanner's log (0.10.1, src/sim/scanner.js): what happened, where, and how he was seen then
function log(kind, x, z, a, b, road) {
    const e = copLog(kind, x, z, a, b, drive.on ? drive.style : '', drive.on ? drive.paint : null, clock.min);
    if (road) scan.log[0].road = road;
    radioLine(RADIO_OF(kind, a, b), performance.now() / 1000);   // (0.16.36: the dispatch heard on the radio)
}
// what was logged -> the radio line spoken (tools/voices.py RADIO)
function RADIO_OF(kind, a, b) {
    if (kind === 'level') return a > b ? (a >= 5 ? 'army' : b === 0 ? (drive.on ? 'pursuit' : 'spotted') : 'backup') : a === 0 ? 'calloff' : '';
    if (kind === 'crime') return a === 2 ? 'shots' : a === 6 ? 'stolen' : b ? '' : 'witness';
    return kind === 'spotted' ? (drive.on ? 'pursuit' : 'onfoot') : kind === 'search' ? (Math.random() < 0.5 ? 'lost' : 'search') : kind === 'heli' ? 'heli' : kind === 'lost' ? 'calloff'
        : kind === 'block' ? 'roadblock' : kind === 'down' ? 'down' : kind === 'unit' ? 'backup' : '';
}
