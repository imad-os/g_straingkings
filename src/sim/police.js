// The police and the heat (Phase 2: levels 1-3, DESIGN.md 5). A crime counts only when someone sees it: an officer or a police
// car in sight (at once), or a passer-by near it (who calls: the heat comes a few seconds later). Heat 1: one car comes, the
// officers try to arrest him; 2: two cars, they shoot; 3: three cars and roadblocks on the streets ahead of his car. Cars drive
// the street graph toward him (the turn that gets closest), siren and light bar on; near his car and in sight they leave the
// lanes and ram it; near him on foot they stop and the two officers get out (and back in when he drives off). Heat is lost
// by staying out of sight and out of the search circle (around where he was last seen) for a while. No allocation per step.
import { world, driveRoadAt, poseAt, poseIn, PIN, POSE, heightAt, sightBlocked, insideLot, onStreet, roadsNear } from '../world/world.js';
import { agents, spawnAgent, freeAgent, setHostile } from './agents.js';
import { arms } from './combat.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { crowd } from '../world/people.js';
import { POLICE } from '../world/car.js';
import { fx } from '../world/fx.js';
import { rng, sphereVisible } from '../engine/math.js';

const R = rng(9119), MAXC = 6;
// level: 0..3; unseen: s out of sight; (cx, cz) where he was last seen, r the search circle; pend*: a passer-by's call
export const heat = { level: 0, unseen: 0, cx: 0, cz: 0, r: 0, seen: false, pendL: 0, pendT: 0, pendX: 0, pendZ: 0, fury: 0, dispT: 0, blockT: 0,
    siren: 1e9, flash: 0, event: '', calls: 0 };
const CARS = [];
const TMP = new Float32Array(2), T = new Float32Array(4);
// the street pose of a police car / a probe (one shape each: no boxed numbers)
function poseC(c, lane) { PIN[0] = c.s; PIN[1] = lane; poseIn(c.road, c.dir); c.tx = POSE[0]; c.ty = POSE[1]; c.tz = POSE[2]; c.th = POSE[3]; }
function poseP(q, lane) { poseAt(q.road, q.s, q.dir, lane); q.tx = POSE[0]; q.ty = POSE[1]; q.tz = POSE[2]; q.th = POSE[3]; }
function car() {
    return { style: 'police', si: 3, kvx: 0, kvz: 0, kw: 0, c: POLICE, lights: 2, x: 1e9, y: 0.5, z: 1e9, h: 0.5, v: 0.5, on: false, mode: 0, road: null, s: 0.5, dir: 1, tx: 0.5, ty: 0.5, tz: 0.5, th: 0.5,
        crew: [null, null], crewN: 0, boarding: false, boardT: 0, banT: 0, slowT: 0, seeT: 0, sees: false, lostT: 0, farT: 0, near: 1e9, stuckT: 0, hitT: 0, lane: 0, kin: true, blockSide: 0 };
}
export function initPolice() { for (let i = 0; i < MAXC; i++) { const c = car(); CARS.push(c); world.cars.police.push(c); } }
// the modes: 0 off, 1 chase on the streets, 2 chase straight at his car, 3 stopped (the crew out), 4 leaving, 5 a roadblock

// ---------------------------------------------------------------- crimes and witnesses
function raise(lvl, x, z, w) {
    const old = heat.level;
    if (old > 0 && lvl <= old) { heat.fury += w >= 3 ? 0.5 : w >= 2 ? 0.25 : 0.15; if (heat.fury >= 1 && old < 3) { heat.level++; heat.fury = 0; } }
    else heat.level = Math.min(3, Math.max(old, lvl));
    heat.cx = x; heat.cz = z; heat.unseen = 0;
    if (heat.level !== old) { heat.event = old ? 'up' : 'wanted'; arrestRule(); }
}
function arrestRule() {                                  // only on heat 1, and only while he has not shot near them
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0) A.arrest = heat.level === 1 && !agents.armedSeen; }
}
function report(w, x, z) {
    let cop = w >= 4;
    for (let i = 0; i < agents.list.length && !cop; i++) { const A = agents.list[i]; if (A.on && !A.inCar && A.role === 0 && A.P.hp > 0 && Math.hypot(A.x - x, A.z - z) < 70 && (A.sees || Math.hypot(A.x - x, A.z - z) < 25)) cop = true; }
    for (let i = 0; i < CARS.length && !cop; i++) { const c = CARS[i]; if (c.mode && c.mode !== 4 && Math.hypot(c.x - x, c.z - z) < 55) cop = true; }
    const lvl = w >= 5 ? 3 : w >= 3 ? 2 : w >= 4 ? 2 : 1;
    if (w >= 2 && cop) { agents.armedSeen = true; if (heat.level === 1) { heat.level = 2; heat.event = 'up'; } }
    if (cop) { raise(w === 4 ? 2 : lvl, x, z, w); return; }
    let n = 0;                                            // a passer-by near it calls the police
    for (let i = 0; i < crowd.active && !n; i++) { const P = crowd.list[i]; if (P.on && P.down <= 0 && (P.rx - x) ** 2 + (P.rz - z) ** 2 < 32 * 32) n++; }
    if (!n) return;
    if (heat.level > 0) { raise(lvl, x, z, w); return; }
    if (lvl > heat.pendL) { heat.pendL = lvl; heat.pendX = x; heat.pendZ = z; if (heat.pendT <= 0) heat.pendT = 2.5 + R() * 2.5; }
}

// ---------------------------------------------------------------- one step
export function policeStep(dt, planes) {
    if (arms.crimeW) { report(arms.crimeW, arms.lastCrimeX, arms.lastCrimeZ); arms.crimeW = 0; }
    if (heat.pendT > 0 && (heat.pendT -= dt) <= 0) { heat.calls++; raise(heat.pendL, heat.pendX, heat.pendZ, 1); heat.event = 'called'; heat.pendL = 0; }
    const on = player.on || drive.on;
    if (player.on) { T[0] = player.x; T[1] = player.y; T[2] = player.z; T[3] = player.speed; }
    else if (drive.on) { const v = drive.veh; T[0] = v.px; T[1] = v.py; T[2] = v.pz; T[3] = v.speed; }
    // seen by an officer or a car in sight?
    let seen = agents.seen;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if ((c.mode === 1 || c.mode === 2 || c.mode === 5) && c.sees && c.near < 70) seen = true; }
    heat.seen = seen && heat.level > 0;
    if (heat.level > 0) {
        heat.r = 60 + 35 * heat.level;
        if (seen) { heat.cx = T[0]; heat.cz = T[2]; heat.unseen = 0; } else heat.unseen += dt;
        if (heat.unseen > 6 + 3 * heat.level && Math.hypot(T[0] - heat.cx, T[2] - heat.cz) > heat.r) loseHeat();
    }
    // cars: as many chasing as the level, a new one every few seconds; a roadblock ahead on heat 3
    if (heat.level > 0 && on) {
        let active = 0; for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (c.mode >= 1 && c.mode <= 3) active++; }
        if (active < heat.level && (heat.dispT -= dt) <= 0) { heat.dispT = 5 + R() * 3; dispatch(planes); }
        if (heat.level >= 3 && drive.on && T[3] > 9 && (heat.blockT -= dt) <= 0) { heat.blockT = 30; roadblock(); }
    }
    heat.flash = (heat.flash + dt * 2.1) % 1;
    heat.siren = 1e9;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (c.mode) stepCar(c, dt, planes, on); }
    beacons();
}
export function loseHeat() {
    heat.level = 0; heat.unseen = 0; heat.fury = 0; heat.pendL = 0; heat.pendT = 0; heat.event = 'lost'; agents.armedSeen = false;
    for (let i = 0; i < CARS.length; i++) { const c = CARS[i]; if (!c.mode) continue; if (c.mode === 3 || c.mode === 5) board(c); else c.mode = 4; }
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0 && !A.car && !A.inCar) { A.hostile = false; A.P.threat = false; A.mode = 3; } }
}
// clear everything (a new life, a mission's start)
export function resetPolice() {
    heat.level = 0; heat.unseen = 0; heat.fury = 0; heat.pendL = 0; heat.pendT = 0; heat.dispT = 0; heat.blockT = 0; heat.event = ''; agents.armedSeen = false;
    for (let i = 0; i < CARS.length; i++) offCar(CARS[i]);
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.role === 0) freeAgent(A); }
}
function offCar(c) { c.mode = 0; c.on = false; c.x = c.z = 1e9; c.v = 0; c.road = null; for (let k = 0; k < 2; k++) { if (c.crew[k]) { if (c.crew[k].car === c) freeAgent(c.crew[k]); c.crew[k] = null; } } c.crewN = 0; }

// a car on a street 140-260 m from him, out of view, heading his way
const NR = [];
function dispatch(planes) {
    let c = null; for (let i = 0; i < CARS.length; i++) if (!CARS[i].mode) { c = CARS[i]; break; }
    if (!c) return;
    const near = roadsNear(T[0], T[2], NR);
    for (let tries = 0; tries < 30; tries++) {
        const r = near[Math.floor(R() * near.length)]; if (!r || !r.conn || !r.len || r.cls > 3) continue;
        const s = R() * r.len; c.road = r; c.s = s; c.dir = 1; poseC(c, 0);
        const d = Math.hypot(c.tx - T[0], c.tz - T[2]); if (d < 140 || d > 260) continue;
        if (tries < 24 && sphereVisible(planes, c.tx, c.ty + 1, c.tz, 3)) continue;
        // the way that heads toward him
        const e = Math.min(r.len, s + 10); c.s = e; poseC(c, 0); const d2 = Math.hypot(c.tx - T[0], c.tz - T[2]); c.s = s;
        c.dir = d2 < d ? 1 : -1; poseC(c, r.hw * 0.4);
        c.x = c.tx; c.y = c.ty; c.z = c.tz; c.h = c.th; c.v = 10; c.mode = 1; c.on = true; c.crewN = 2; c.crew[0] = c.crew[1] = null;
        c.lostT = 0; c.farT = 0; c.stuckT = 0; c.seeT = 0; c.sees = false;
        return;
    }
}
// two cars across the street ahead of his car (110-170 m along the way he drives), an officer behind each
function roadblock() {
    const v = drive.veh, r0 = driveRoadAt(v.px, v.pz, TMP); if (!r0) return;
    const hx = v.vx / (v.speed || 1), hz = v.vz / (v.speed || 1);
    let r = r0, s = TMP[0], dir = 1;
    const probe = { road: r, s: Math.min(r.len, s + 5), dir: 1, tx: 0, ty: 0, tz: 0, th: 0 }; poseP(probe, 0);
    if (Math.sin(probe.th) * hx + Math.cos(probe.th) * hz < 0) dir = -1;
    let left = 140;                                       // walk the streets ahead: the one that goes on straightest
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
    let made = 0;
    for (let i = 0; i < CARS.length && made < 2; i++) {
        const c = CARS[i]; if (c.mode) continue;
        c.road = r; c.s = s + made * 2.5 * dir; c.dir = dir; poseC(c, (made ? -1 : 1) * r.hw * 0.42);
        c.x = c.tx; c.y = c.ty; c.z = c.tz; c.h = c.th + (made ? -1.25 : 1.25); c.v = 0; c.mode = 5; c.on = true; c.crewN = 0; c.crew[0] = c.crew[1] = null;
        const q = R(), A = spawnAgent(0, heat.level >= 3 ? (q < 0.4 ? 6 : q < 0.7 ? 5 : 2) : 2, c.x - Math.sin(c.th) * 3, c.z - Math.cos(c.th) * 3, c.th + Math.PI);
        if (A) { A.car = c; c.crew[0] = A; setHostile(A, true); A.arrest = false; }
        made++;
    }
}
// the crew out of a stopped car: one each side, hostile (arrest on heat 1)
function deploy(c) {
    c.mode = 3; c.v = 0;
    const rx = Math.cos(c.h), rz = -Math.sin(c.h);
    for (let k = 0; k < 2; k++) {
        if (k >= c.crewN) { c.crew[k] = null; continue; }
        const sg = k ? -1 : 1, q = R(), w = k !== 1 ? 2 : heat.level >= 3 ? (q < 0.5 ? 6 : 3) : heat.level === 2 && q < 0.35 ? 5 : 2;   // (the second officer: a shotgun at heat 2, a rifle or an SMG at 3)
        const A = spawnAgent(0, w, c.x + rx * 1.4 * sg, c.z + rz * 1.4 * sg, c.h + 1.57 * sg);
        c.crew[k] = A; if (!A) continue;
        A.car = c; setHostile(A, true); A.arrest = heat.level === 1 && !agents.armedSeen;
    }
}
function board(c) {                                     // the crew back in (alive ones); then it drives on
    let any = false;
    for (let k = 0; k < 2; k++) { const A = c.crew[k]; if (A && A.on && A.car === c && !A.inCar && A.P.hp > 0) { A.mode = 2; A.hostile = false; A.P.threat = false; any = true; } }
    c.boardT = any ? 7 : 0; c.mode = 3; c.boarding = true;
}

// ---------------------------------------------------------------- driving
function stepCar(c, dt, planes, on) {
    const dx = T[0] - c.x, dz = T[2] - c.z, d = Math.hypot(dx, dz); c.near = d;
    if (on && (c.seeT -= dt) <= 0) { c.seeT = 0.25; c.sees = d < 90 && !sightBlocked(c.x, c.y + 1.4, c.z, T[0], T[1] + 1.2, T[2]); }
    if (c.hitT > 0) c.hitT -= dt;
    const vis = sphereVisible(planes, c.x, c.y + 1, c.z, 3);
    if (c.mode >= 3) {
        if (d > 320 && !vis) { offCar(c); return; }               // far behind and out of view: gone
    }
    if (c.mode === 1 || c.mode === 2) {
        if (d < 90) heat.siren = Math.min(heat.siren, d);
        if (d > 180) c.farT += dt; else c.farT = 0;
        if (c.farT > 25 && !vis) { offCar(c); return; }           // lost on the way: another comes
    }
    if (c.mode === 3) {                                            // stopped, the crew out: back in when he drives away
        if (c.boarding) {
            let out = 0; for (let k = 0; k < 2; k++) { const A = c.crew[k]; if (A && A.on && !A.inCar && A.car === c && A.P.hp > 0) out++; }
            c.boardT -= dt;
            if (!out || c.boardT <= 0) {
                let n = 0; for (let k = 0; k < 2; k++) { const A = c.crew[k]; if (A && A.on && A.car === c && A.P.hp > 0) { if (A.inCar) n++; freeAgent(A); } c.crew[k] = null; }
                c.boarding = false; c.crewN = n;
                if (!n) { c.mode = 6; return; }                    // nobody left: an empty police car (he can take it)
                const r = driveRoadAt(c.x, c.z, TMP); if (!r) { offCar(c); return; }
                c.road = r; c.s = TMP[0]; c.dir = 1; poseC(c, 0); if (Math.sin(c.th) * Math.sin(c.h) + Math.cos(c.th) * Math.cos(c.h) < 0) c.dir = -1;
                c.mode = heat.level > 0 ? 1 : 4; c.v = 2;
            }
        } else if (heat.level > 0 && drive.on && d > 45) board(c);
        return;
    }
    if (c.mode === 5 || c.mode === 6) return;                      // a roadblock / an empty car stays
    // chasing his car up close and in sight: straight at it (it rams)
    if (c.banT > 0) c.banT -= dt;
    if (c.mode === 1 && drive.on && heat.level > 0 && d < 38 && c.sees && c.banT <= 0) { c.mode = 2; c.slowT = 0; c.stuckT = 0; }
    if (c.mode === 2) { direct(c, dt, d); return; }
    // on the streets: toward him (or away, leaving)
    const r = c.road, chase = c.mode === 1 && heat.level > 0 && on;
    let want = chase ? (r.cls >= 4 ? 12 : r.cls >= 3 ? 16 : 20) : 10;
    if (chase && player.on) {                                      // he is on foot: stop near him, the crew gets out
        if (d < 28 && c.sees || d < 14) want = 0;
        if (d < 75) c.lostT += dt; else c.lostT = 0;
        if (want === 0 && c.v < 1) { deploy(c); return; }
        if (c.lostT > 7 && c.v < 3) { deploy(c); return; }      // as near as the streets go (the medina's lanes): on foot
        if (c.lostT > 7) want = 0;
    }
    c.v += Math.max(-10 * dt, Math.min(5 * dt, want - c.v));
    c.s += c.v * dt * c.dir;
    if ((c.dir > 0 && c.s > r.len) || (c.dir < 0 && c.s < 0)) {
        const over = c.dir > 0 ? c.s - r.len : -c.s;
        turnToward(c, chase);
        c.s += over * c.dir;
    }
    // the lane: on the right; overtaking a car ahead on the left; matching his line when he is just ahead
    let lane = c.road.hw * 0.42;
    const M = world.cars.moving;
    for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.road === c.road && m.dir === c.dir && (m.s - c.s) * c.dir > 0 && (m.s - c.s) * c.dir < 18) { lane = -lane; break; } }
    c.lane += (lane - c.lane) * Math.min(1, dt * 2);
    poseC(c, c.lane);
    const k = 1 - Math.exp(-dt * 6);
    c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.y = c.ty;
    let dh = c.th - c.h; dh -= Math.round(dh / 6.283185) * 6.283185; c.h += dh * k;
}
// at a street's end: the next street whose far end is nearest him (police may go the wrong way up a one-way street); leaving:
// any but back
function turnToward(c, chase) {
    const r = c.road, e = c.dir > 0 ? 1 : 0, cn = r.conn[e];
    let best = -1, bd = 1e18;
    for (let i = 0; i < cn.length; i += 2) {
        const q = cn[i], f = cn[i + 1], p = q.p, k = f === 0 ? p.length - 3 : 0;
        let d = chase ? Math.hypot(p[k] - T[0], p[k + 2] - T[2]) : R() * 100;
        if (f === 1 && q.one) d += chase ? 60 : 1e6;
        if (q.cls >= 4) d += 30;
        if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) { c.dir = -c.dir; c.s = c.dir > 0 ? 0 : r.len; return; }
    const q = cn[best], f = cn[best + 1];
    c.road = q; c.dir = f === 0 ? 1 : -1; c.s = f === 0 ? 0 : q.len;
}
// off the lanes: steer at where his car will be, faster than him; a building ahead or no sight for long: back to the streets
function direct(c, dt, d) {
    const v = drive.veh;
    const ax = v.px + v.vx * 0.5 - c.x, az = v.pz + v.vz * 0.5 - c.z;
    const want = d > 12 ? Math.min(25, v.speed + 7) : v.speed + 2.5;
    c.h += Math.max(-dt * 1.6, Math.min(dt * 1.6, angle(Math.atan2(ax, az) - c.h)));
    c.v += Math.max(-9 * dt, Math.min(4.5 * dt, want - c.v));
    // a wall ahead: swing to the freer side and slide along it; walled in: stuck
    const la = 2.4 + c.v * 0.25;
    if (insideLot(c.x + Math.sin(c.h) * la, c.z + Math.cos(c.h) * la)) {
        const l = !insideLot(c.x + Math.sin(c.h + 0.7) * la, c.z + Math.cos(c.h + 0.7) * la), r = !insideLot(c.x + Math.sin(c.h - 0.7) * la, c.z + Math.cos(c.h - 0.7) * la);
        if (l || r) { c.h += (l ? 1 : -1) * dt * 3; c.v *= 1 - dt * 2; } else { c.v *= 0.5; c.stuckT += dt; }
    } else c.stuckT = Math.max(0, c.stuckT - dt);
    if (c.v > 0.05 && !insideLot(c.x + Math.sin(c.h) * 2.2, c.z + Math.cos(c.h) * 2.2)) { c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; }
    // his car stopped close by: they get out (and back in when he drives off)
    if (v.speed < 2 && d < 14) { if ((c.slowT += dt) > 1.5) { c.v = 0; deploy(c); return; } } else c.slowT = 0;
    c.y += (heightAt(c.x, c.z) + (onStreet(c.x, c.z, 0) ? 0 : 0.15) - c.y) * Math.min(1, dt * 10);
    if (d < 90) heat.siren = Math.min(heat.siren, d);
    if (c.sees) c.lostT = 0; else c.lostT += dt;
    if (d > 60 || c.lostT > 3 || c.stuckT > 1.2 || !drive.on || heat.level === 0) {
        const r = driveRoadAt(c.x, c.z, TMP); if (!r) { offCar(c); return; }
        c.road = r; c.s = TMP[0]; c.dir = 1; poseC(c, 0);
        if (Math.sin(c.th) * Math.sin(c.h) + Math.cos(c.th) * Math.cos(c.h) < 0) c.dir = -1;
        c.mode = heat.level > 0 ? 1 : 4; c.lane = 0; c.stuckT = 0; c.banT = 4;
    }
}
function angle(a) { return a - Math.round(a / 6.283185) * 6.283185; }

// the light bars: flag + 4 while flashing, and a halo over each lens (fx.bn: drawn added by src/world/fx.js)
function beacons() {
    let n = 0; const B = fx.bd;
    for (let i = 0; i < CARS.length; i++) {
        const c = CARS[i];
        const on = c.mode && c.mode !== 4 && c.mode !== 6;
        c.lights = 2 + (on ? 4 : 0);
        if (!on || n > 14) continue;
        const rx = Math.cos(c.h), rz = -Math.sin(c.h), y = c.y + 1.56, fz = 0.1;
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
    for (let k = 0; k < 2; k++) { const A = c.crew[k]; if (A && A.car === c) { A.car = null; if (A.on && A.P.hp > 0) { if (A.inCar) freeAgent(A); else { setHostile(A, true); A.mode = 1; } } } c.crew[k] = null; }
    c.mode = 0; c.on = false; c.x = c.z = 1e9; c.v = 0; c.crewN = 0; c.boarding = false;
    if (heat.level < 2) { heat.level = 2; heat.event = heat.level ? 'up' : 'wanted'; heat.cx = T[0]; heat.cz = T[2]; heat.unseen = 0; arrestRule(); }
}
// for the HUD and the minimap
export function policeCars() { return CARS; }
export function policeFlash() { return heat.flash; }
