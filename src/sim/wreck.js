// What a damaged vehicle shows and what happens when it is done for (0.7.1; its condition: src/sim/drive.js damageCar).
// From the bonnet (a bike: its engine under the seat): grey smoke from 60 %, a few wisps growing thicker and larger the worse
// it gets, at 0 % flames and dark smoke, the ground lit orange at night. 9 s after it caught fire the tank goes: a fireball,
// burning debris, a pool of fire round the car for ~14 s (people in it burn: src/sim/fire.js), everyone within ~7 m hurt or
// thrown, him killed if he is still inside; it is a crime as a shot is. What is left is a burnt-out shell (soot black, its
// glass gone dark) that smoulders for a minute and can no longer be driven. He can get out of a burning car: it burns on
// where he left it and goes up all the same. One car burns at a time (his), three shells smoulder at most. Fixed pools,
// nothing is allocated per step.
import { drive, carOrigin } from './drive.js';
import { world, standing, HALF_L, BOX_W } from '../world/world.js';
import { STYLES } from '../world/car.js';
import { BIKES } from '../world/bike.js';
import { spawnFx, fx } from '../world/fx.js';
import { blaze } from './fire.js';
import { crowd, alarm, ejectPerson, flee } from '../world/people.js';
import { fire } from './fire.js';
import { player, knockDown } from './player.js';
import { hurt, crime } from './combat.js';
import { hurtPlayer } from './agents.js';
import { playSfx, blastSound } from '../audio/sound.js';
import { shakeAt } from './shake.js';

export const BLOW_T = 9;
const NAMES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];
// where the engine is, in the body's frame: height, distance ahead of the middle (per style index)
const ENG_Y = new Float32Array(NAMES.length), ENG_Z = new Float32Array(NAMES.length);   // (was 10: the C3's engine nowhere)
for (let i = 0; i < NAMES.length; i++) {
    const B = BIKES[NAMES[i]], S = STYLES[NAMES[i]];
    if (B) { ENG_Y[i] = 0.5; ENG_Z[i] = 0.05; }
    else if (NAMES[i] === 'bus') { ENG_Y[i] = S.H * 0.45; ENG_Z[i] = -S.L / 2 + 0.9; }       // (a city bus: its engine at the back)
    else { ENG_Y[i] = (S.hood || S.H * 0.6) + 0.04; ENG_Z[i] = (S.L / 2 + (S.zh || S.L * 0.25)) / 2; }
}
export const wreck = { rec: null, driven: null, t: 0, shells: [null, null, null], shellT: new Float32Array(3), smoke: 0, flame: 0, warned: 0, blown: 0, toast: '' };
const P = new Float32Array(6);        // the engine's spot (x, y, z) and the vehicle's velocity (x, y, z)
function drivenSpot() {
    const v = drive.veh, R = v.R; carOrigin(P);
    const y = ENG_Y[drive.si], z = ENG_Z[drive.si];
    P[0] += R[3] * y + R[6] * z; P[1] += R[4] * y + R[7] * z; P[2] += R[5] * y + R[8] * z;
    P[3] = v.vx; P[4] = 0; P[5] = v.vz;
}
function recSpot(c) {
    const y = ENG_Y[c.si], z = ENG_Z[c.si];
    P[0] = c.x + Math.sin(c.h) * z; P[1] = c.y + y; P[2] = c.z + Math.cos(c.h) * z; P[3] = P[4] = P[5] = 0;
}
// soot on the paint (0 clean .. 0.85 burnt out): drawn darker (src/main.js fillCars / fillDriven)
export function sootOf(hp, burning) { return burning ? 0.55 : hp < 30 ? 0.08 + (30 - hp) / 30 * 0.22 : hp < 60 ? (60 - hp) / 30 * 0.08 : 0; }

// smoke and flames from the spot in P. s 2: smoke, k 0 (just damaged, at 60 %) .. 1 (nearly gone): it starts as a few thin
// wisps and grows with the damage, thicker, larger and greyer (owner 2026-11-29: "very small, bigger as the health gets lower,
// the biggest ~80 % of the first try, not all black: real car smoke"). Smoke is drawn darkening (src/world/fx.js kind 1), so
// each puff has a faint light twin (kind 0) that gives it its pale grey; s 3: on fire.
function emit(dt, s, k, A) {
    const vx = P[3] * 0.35, vz = P[5] * 0.35;
    if (s === 2) {
        A.smoke += dt * (2.5 + 7 * k * k);
        const g = 0.84 - 0.2 * k, s0 = 0.12 + 0.14 * k, s1 = 0.45 + 0.9 * k, life = 1.2 + 1.2 * k, up = 0.6 + 0.5 * k, w = 0.2 + 0.08 * k;
        while (A.smoke >= 1) {
            A.smoke -= 1;
            const x = P[0] + (Math.random() - 0.5) * 0.4, z = P[2] + (Math.random() - 0.5) * 0.4, ex = vx + (Math.random() - 0.5) * 0.35, ez = vz + (Math.random() - 0.5) * 0.35, l = life + Math.random() * 0.5;
            spawnFx(1, x, P[1], z, ex, up + Math.random() * 0.4, ez, l, s0, s1, g, g, g * 1.02, -0.15);
            spawnFx(0, x, P[1], z, ex, up + Math.random() * 0.4, ez, l * 0.8, s0, s1 * 0.9, w, w, w, -0.15);
        }
    } else if (s === 3) {                                                                // on fire: tongues of flame and black smoke
        A.flame += dt * 34;
        while (A.flame >= 1) {
            A.flame -= 1;
            const sz = 0.3 + Math.random() * 0.3;
            spawnFx(0, P[0] + (Math.random() - 0.5) * 0.9, P[1] - 0.05, P[2] + (Math.random() - 0.5) * 0.9, vx + (Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 1.4, vz + (Math.random() - 0.5) * 0.4, 0.45 + Math.random() * 0.35, sz, sz * 0.25, 2.1, 0.8 + Math.random() * 0.25, 0.22, -0.6);
            if (Math.random() < 0.06) spawnFx(0, P[0], P[1] + 0.4, P[2], (Math.random() - 0.5) * 1.4, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.4, 1 + Math.random(), 0.035, 0.015, 2.4, 1.2, 0.3, 0.8);   // an ember
        }
        A.smoke += dt * 8;
        while (A.smoke >= 1) {
            A.smoke -= 1;
            const x = P[0] + (Math.random() - 0.5) * 0.6, y = P[1] + 0.9 + Math.random() * 0.4, z = P[2] + (Math.random() - 0.5) * 0.6, ex = vx + (Math.random() - 0.5) * 0.5, ey = 1.3 + Math.random() * 0.6, ez = vz + (Math.random() - 0.5) * 0.5, l = 2.6 + Math.random();
            spawnFx(1, x, y, z, ex, ey, ez, l, 0.45, 1.9, 0.48, 0.47, 0.47, -0.1);                 // dark grey (a car burning), with
            spawnFx(0, x, y, z, ex, ey, ez, l * 0.7, 0.45, 1.7, 0.1, 0.1, 0.1, -0.1);              // its faint light twin: not pitch black
        }
        glow(P[0], P[1] - 0.6, P[2], 3.4, 1);
    }
}
function glow(x, y, z, size, g) {                                                       // (after src/sim/fire.js fireStep wrote its own)
    if (fx.glowN >= 8) return;
    const o = fx.glowN * 8, fl = (0.8 + 0.2 * Math.sin(wreck.t * 23) * Math.sin(wreck.t * 7.3)) * g * (0.3 + 0.9 * fx.night);
    fx.glow[o] = x; fx.glow[o + 1] = y; fx.glow[o + 2] = z; fx.glow[o + 3] = size; fx.glow[o + 4] = 1.5 * fl; fx.glow[o + 5] = 0.62 * fl; fx.glow[o + 6] = 0.16 * fl; fx.glowN++;
}

// one step (after fireStep): his vehicle's smoke and fire, the one he left burning, the shells smouldering
export function wreckStep(dt) {
    wreck.t += dt;
    if (drive.on && drive.veh) {
        const hp = drive.hp;
        if (hp < 60) {
            drivenSpot();
            if (hp <= 0 && drive.fireT < 0) { /* blown: the fire pool burns round it (blow) */ }
            else if (hp <= 0) {
                emit(dt, 3, 1, wreck);
                drive.fireT += dt;
                if (wreck.warned < 2) { wreck.warned = 2; wreck.toast = 'carFire'; }
                if (drive.fireT >= BLOW_T) blowDriven();
            } else { emit(dt, 2, (60 - hp) / 60, wreck); if (hp < 30 && wreck.warned < 1) { wreck.warned = 1; wreck.toast = 'carSmoke'; } }
        } else if (wreck.warned) wreck.warned = 0;
    }
    for (let i = 0; i < NBN; i++) {                                // (0.14.0) the cars burning in the street (his, traffic, police, parked)
        const S = BURNS[i], c = S.c; if (!c) continue;
        if (world.cars.left.indexOf(c) < 0) { S.c = null; if (wreck.rec === c) wreck.rec = null; continue; }
        recSpot(c);
        if ((c.x - player.x) * (c.x - player.x) + (c.z - player.z) * (c.z - player.z) < 22500) emit(dt, 3, 1, S);   // (within 150 m)
        c.fireT += dt; if (c.fireT >= BLOW_T) { S.c = null; if (wreck.rec === c) wreck.rec = null; blow(c, P[0], P[1], P[2]); }
    }
    othersStep(dt);
    for (let i = 0; i < 3; i++) {                                  // shells: thin dark smoke for a minute
        const S = wreck.shells[i]; if (!S) continue;
        if ((wreck.shellT[i] -= dt) <= 0 || (S !== wreck.driven && world.cars.left.indexOf(S) < 0)) { wreck.shells[i] = null; continue; }
        if (Math.random() < dt * 2.2 * Math.min(1, wreck.shellT[i] / 20)) { recSpot(S); spawnFx(1, P[0] + (Math.random() - 0.5) * 1.2, P[1] + 0.2, P[2] + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.3, 0.8 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3, 3 + Math.random(), 0.35, 1.6, 0.45, 0.44, 0.43, -0.08); }
    }
}
// he got out (src/sim/enter.js): the record left in the street carries the condition; a burning one burns on
export function leftCar(c) {
    c.hp = drive.hp; c.dk = sootOf(drive.hp, drive.hp <= 0); c.wreck = false; c.fireT = 0; c.fu = drive.fuel;   // (0.58.0: and its tank)
    c.net = drive.net | 0;                                            // (0.67.0 Play together: the shared car's id, so the friend's copy is the same car)
    if (drive.hp <= 0) { c.fireT = Math.max(0, drive.fireT); addBurn(c); }
}
// the tank goes with him still inside: he dies; the car stays his (drawn burnt out) until he is back on his feet, then its
// shell is left in the street (dropDriven, src/main.js respawn)
function blowDriven() {
    const v = drive.veh; carOrigin(P);
    const c = standing({ style: NAMES[drive.si], si: drive.si, kvx: 0, kvz: 0, kw: 0, x: P[0], y: P[1], z: P[2], h: v.yaw(), c: drive.paint, lights: 0, lean: drive.veh.bike ? 1.42 : 0, hp: 0, dk: 0.85, wreck: true, fireT: BLOW_T });
    wreck.driven = c;
    drivenSpot();
    drive.fireT = -100;
    blow(c, P[0], P[1], P[2]);
    hurtPlayer(9999, P[0], P[2], true);
}
export function dropDriven() {
    const c = wreck.driven; if (!c) return; wreck.driven = null;
    if (drive.veh) { const v = drive.veh; carOrigin(P); c.x = P[0]; c.y = P[1]; c.z = P[2]; c.h = v.yaw(); }
    world.cars.left.push(c);
}
// how dark his vehicle is drawn
export function drivenSoot() { return drive.hp > 0 ? sootOf(drive.hp, false) : drive.fireT < 0 ? 0.85 : 0.55; }
// the explosion at the engine's spot (x, y, z) of the record c
function blow(c, x, y, z) {
    c.hp = 0; c.dk = 0.85; c.wreck = true; c.lights = 0; wreck.blown++;
    if (c.si === 4 || c.si === 5 || c.si === 14) c.lean = c.lean ? c.lean : 1.42;                       // (a bike ends on its side)
    // the sound: the recorded heavy metal impacts and glass, played low (until a recording of an explosion is found)
    blastSound(1, 0.86); playSfx('impactMetal_heavy_00' + ((Math.random() * 3) | 0), 0.6, 0.5); playSfx('impactGlass_heavy_000', 0.6, 0.75);   // (0.10.11: the blast recording, deep and loudest; metal and glass under it)
    shakeAt(x, y, z, 1.1, 75);                                                         // (the screen shakes: hard near it, nothing past 75 m)
    const gy = c.y;
    spawnFx(0, x, y + 0.6, z, 0, 0, 0, 0.3, 3.2, 7.5, 2.8, 1.7, 0.6, 0);                   // the flash
    for (let k = 0; k < 26; k++) {                                                       // the fireball, rolling up and out
        const a = Math.random() * 6.2832, s = 2 + Math.random() * 5, up = 2 + Math.random() * 5;
        spawnFx(0, x, y + 0.3, z, Math.sin(a) * s, up, Math.cos(a) * s, 0.5 + Math.random() * 0.6, 0.9 + Math.random() * 0.8, 0.3, 2.4, 1.0 + Math.random() * 0.4, 0.25, -1);
    }
    for (let k = 0; k < 16; k++) {                                                       // burning debris, falling back
        const a = Math.random() * 6.2832, s = 4 + Math.random() * 7;
        spawnFx(0, x, y + 0.5, z, Math.sin(a) * s, 4 + Math.random() * 7, Math.cos(a) * s, 1.2 + Math.random() * 0.8, 0.08, 0.04, 2.4, 1.1, 0.3, 9.8);
    }
    for (let k = 0; k < 14; k++) spawnFx(1, x + (Math.random() - 0.5) * 2, y + 1 + Math.random() * 2, z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 2, 3.5 + Math.random() * 2, 1.2, 4, 0.12, 0.11, 0.11, -0.15);
    spawnFx(2, c.x, gy, c.z, 0, 0, 0, 80, 3.8, 4.2, 0.3, 0.27, 0.25, 0);                  // the scorched street under it
    blaze(c.x, gy, c.z, 3.4, 13 + Math.random() * 3);                                       // the car burning out (people in it catch fire)
    for (let i = 0; i < 3; i++) if (!wreck.shells[i]) { wreck.shells[i] = c; wreck.shellT[i] = 60; break; }
    // who is near: hurt with the distance, thrown off their feet close by
    const R = 7;
    for (let j = -crowd.extra.length; j < crowd.active; j++) {
        const Q = j < 0 ? crowd.extra[j + crowd.extra.length] : crowd.list[j];
        if (!Q.on || Q === player.P || Q.down > 0) continue;
        const dx = Q.rx - c.x, dz = Q.rz - c.z, d = Math.sqrt(dx * dx + dz * dz); if (d > R) continue;
        hurt(Q, 25 + 110 * (1 - d / R), c.x, c.z, false, 0, d < 3.5);
    }
    if (player.on && !player.dead) {
        const dx = player.x - c.x, dz = player.z - c.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < R) { hurtPlayer(12 + 70 * (1 - d / R), c.x, c.z, true); if (d < 4.5 && !player.dead) knockDown(2.2); }
    }
    alarm(c.x, c.z, 60); crime(c.x, c.z, 2);
    // (0.14.0) the cars round it: hurt with the distance; one done for catches fire and goes up in its turn (a chain)
    const W = world.cars, RC = 9;
    for (let q = 0; q < 4; q++) {
        const Lq = q === 0 ? W.moving : q === 1 ? W.police : q === 2 ? W.left : W.parked;
        for (let i = Lq.length - 1; i >= 0; i--) {
            const o = Lq[i]; if (o === c || o.wreck) continue;
            const dx = o.x - c.x, dz = o.z - c.z, d2 = dx * dx + dz * dz; if (d2 > RC * RC) continue;
            const was = o.hp === undefined ? 100 : o.hp;
            carDamage(o, d2 < 30 ? 999 : 150 * (1 - Math.sqrt(d2) / RC));            // (within ~5.5 m: alight)
            if (was > 0 && o.hp <= 0) o.fireT = 3;                                       // (caught from the blast: a shorter fuse)
        }
    }
}
export function clearWreck() { wreck.rec = null; wreck.driven = null; for (let i = 0; i < NBN; i++) BURNS[i].c = null; for (let i = 0; i < NS; i++) SMOKERS[i].c = null; for (let i = 0; i < 3; i++) wreck.shells[i] = null; wreck.warned = 0; wreck.toast = ''; }

// ---------------------------------------------------------------- (0.14.0) everyone else's vehicles (owner, todo Step 3)
// Traffic, police, parked and left cars have the same condition as his (hp 100 .. 0): knocked by his car (src/sim/drive.js
// pushDyn), shot (src/sim/combat.js shoot: the bullets stop in them, they are cover), in a fire pool, near a blast. Below 60 the
// bonnet smokes (the nearest three of up to eight), a car in traffic below 30 limps on slower; at 0 it is on fire: the driver
// gets out and runs, a police car's chase is over (src/sim/police.js policeCarDown: the crew out, hostile), and BLOW_T s later
// its tank goes (blow), hurting the cars round it, which may catch and go up in their turn. Four burn at once at most (one
// more: the oldest goes up now). Dents and broken glass: the car shader, from the condition (src/main.js carFlags).
const NS = 8, NBN = 4;
const SMOKERS = [], BURNS = [];
for (let i = 0; i < NS; i++) SMOKERS.push({ c: null, smoke: 0, flame: 0 });
for (let i = 0; i < NBN; i++) BURNS.push({ c: null, smoke: 0, flame: 0 });
export const wreckHooks = { copDown: null, alarm: null };            // alarm (0.16.4): a parked car hit (src/main.js)                      // src/sim/police.js policeCarDown
export function carDamage(c, d) {
    if (c && c.chase && d > 0) { c.chase.hp -= d * 0.55; c.chase.hitF = 0.3; }               // (0.52.0: a stolen car he chases, shot at: src/sim/crimes.js) (0.55.0 hitF: the takedown bar flashes)
    if (!c || c.wreck || c.npc || !(d > 0)) return;                 // (a car driven by the story, a taxi, a courier: their own rules)
    if (c.hp === undefined) c.hp = 100;
    if (c.hp <= 0) return;
    c.hp = Math.max(0, c.hp - d); c.dk = sootOf(c.hp, false);
    if (c.tile && wreckHooks.alarm) wreckHooks.alarm(c);              // (a parked car: its alarm, if it has one)
    if (c.hp <= 0) ignite(c);
    else if (c.hp < 60) smoker(c);
}
function smoker(c) {
    let S = null;
    for (let i = 0; i < NS; i++) { if (SMOKERS[i].c === c) return; if (!S && !SMOKERS[i].c) S = SMOKERS[i]; }
    if (!S) { let far = -1; for (let i = 0; i < NS; i++) { const q = SMOKERS[i].c, d = (q.x - player.x) * (q.x - player.x) + (q.z - player.z) * (q.z - player.z); if (d > far) { far = d; S = SMOKERS[i]; } } }
    S.c = c; S.smoke = 0;
}
function freeBurn() { for (let i = 0; i < NBN; i++) if (!BURNS[i].c) return BURNS[i]; return null; }
export function addBurn(c) {
    for (let i = 0; i < NBN; i++) if (BURNS[i].c === c) { wreck.rec = c; return; }
    let S = freeBurn();
    if (!S) {                                                       // (a fifth: the one burning longest goes up now)
        let old = -1; for (let i = 0; i < NBN; i++) if (BURNS[i].c.fireT > old) { old = BURNS[i].c.fireT; S = BURNS[i]; }
        const o = S.c; S.c = null; if (wreck.rec === o) wreck.rec = null; recSpot(o); blow(o, P[0], P[1], P[2]);
        S = freeBurn() || S;
    }
    S.c = c; S.smoke = 0; S.flame = 0; wreck.rec = c;
}
// on fire: what it was becomes a record left in the street (traffic and police slots go back to their pools), burning
function ignite(c) {
    const W = world.cars; let r = c;
    if (W.moving.indexOf(c) >= 0) {
        r = shellOf(c, 0);
        const sx = c.x + Math.cos(c.h) * (BOX_W[c.si] + 0.5), sz = c.z - Math.sin(c.h) * (BOX_W[c.si] + 0.5);
        const Q = ejectPerson(sx, c.y, sz, player.x, player.z); if (Q) flee(Q, Math.atan2(sx - c.x, sz - c.z), 2);   // (the driver out, running)
        c.far = true; c.x = 1e9; c.road = null; c.v = 0; c.hp = 100; c.dk = 0;
    } else if (W.police.indexOf(c) >= 0) {
        r = shellOf(c, c.lights & 2);
        if (wreckHooks.copDown) wreckHooks.copDown(c);
        c.hp = 100; c.dk = 0;
    } else {
        const i = W.parked.indexOf(c);
        if (i >= 0) { W.parked.splice(i, 1); if (c.tile) { const k = c.tile.parked.indexOf(c); if (k >= 0) c.tile.parked.splice(k, 1); c.on = false; c.taken = true; } W.left.push(c); }
    }
    r.hp = 0; r.dk = sootOf(0, true); r.wreck = false; if (!(r.fireT > 0)) r.fireT = 0; r.lights = r.lights & 2;
    addBurn(r);
}
function shellOf(c, lights) {
    const r = standing({ style: c.style, si: c.si, kvx: 0, kvz: 0, kw: 0, x: c.x, y: c.y, z: c.z, h: c.h, c: c.c.slice(), lights, lean: 0, hp: 0, dk: 0.55, wreck: false, fireT: 0 });
    world.cars.left.push(r); return r;
}
let poolT = 0;
function othersStep(dt) {
    let n = 0;                                                      // the smoke of the nearest three within 80 m
    for (let i = 0; i < NS; i++) {
        const S = SMOKERS[i], c = S.c; if (!c) continue;
        if (c.hp >= 60 || c.hp <= 0 || c.x > 1e8) { S.c = null; continue; }
        if (n >= 3 || (c.x - player.x) * (c.x - player.x) + (c.z - player.z) * (c.z - player.z) > 6400) continue;
        recSpot(c); const v = c.v || 0; P[3] = Math.sin(c.h) * v; P[5] = Math.cos(c.h) * v;
        emit(dt, 2, (60 - c.hp) / 60, S); n++;
    }
    if ((poolT += dt) < 0.25) return;                               // the fire pools (petrol bombs, a car burning out): the cars in them
    poolT = 0;
    const W = world.cars; if (!W) return;
    for (let f = 0; f < fire.fires.length; f++) {
        const F = fire.fires[f]; if (!F.on) continue;
        for (let q = 0; q < 4; q++) {
            const Lq = q === 0 ? W.moving : q === 1 ? W.police : q === 2 ? W.left : W.parked;
            for (let i = Lq.length - 1; i >= 0; i--) {
                const o = Lq[i]; if (o.wreck) continue;
                const dx = o.x - F.x, dz = o.z - F.z, R = F.r + HALF_L[o.si] * 0.6; if (dx * dx + dz * dz > R * R) continue;
                carDamage(o, 6);                                    // (24 a second: a car parked in a fire catches in ~4 s)
            }
        }
    }
}
// the first vehicle on the line from (gx, gy, gz) along (lx, ly, lz) within t < tmax (0..1 of the line): its record, the
// point's t in LINE[0] (src/sim/combat.js: a bullet stops in it); the box of each style, in its own frame
const HGT = new Float32Array([1.45, 1.45, 2.2, 1.5, 1.15, 1.2, 1.8, 1.75, 3.1, 1.45, 1.47, 3.35, 2.95, 1.44, 1.45]);   // (0.47.0: 13 the Tesla, world.js styles order: it was missing, NaN, bullets went through it)
export const LINE = new Float32Array(1);
export function carOnLine(gx, gy, gz, lx, ly, lz, tmax) {
    const W = world.cars; if (!W) return null;
    let best = null, bt = tmax; const l2 = lx * lx + lz * lz || 1;
    for (let q = 0; q < 4; q++) {
        const Lq = q === 0 ? W.moving : q === 1 ? W.police : q === 2 ? W.left : W.parked;
        for (let i = 0; i < Lq.length; i++) {
            const o = Lq[i]; if (o.x > 1e8) continue;
            const dx = o.x - gx, dz = o.z - gz, t0 = Math.max(0, Math.min(bt, (dx * lx + dz * lz) / l2)), qx = gx + lx * t0 - o.x, qz = gz + lz * t0 - o.z;
            if (qx * qx + qz * qz > 12.25 + HALF_L[o.si] * HALF_L[o.si]) continue;
            const fx = Math.sin(o.h), fz = Math.cos(o.h), rx = fz, rz = -fx, ox = gx - o.x, oz = gz - o.z;
            const sa = ox * rx + oz * rz, aa = ox * fx + oz * fz, ya = gy - o.y, sd = lx * rx + lz * rz, ad = lx * fx + lz * fz;
            let t1 = 0, t2 = bt;
            const hw = BOX_W[o.si], hl = HALF_L[o.si], hh = HGT[o.si];
            if (Math.abs(sd) < 1e-6) { if (Math.abs(sa) > hw) continue; } else { let a = (-hw - sa) / sd, b = (hw - sa) / sd; if (a > b) { const t = a; a = b; b = t; } if (a > t1) t1 = a; if (b < t2) t2 = b; }
            if (Math.abs(ad) < 1e-6) { if (Math.abs(aa) > hl) continue; } else { let a = (-hl - aa) / ad, b = (hl - aa) / ad; if (a > b) { const t = a; a = b; b = t; } if (a > t1) t1 = a; if (b < t2) t2 = b; }
            if (Math.abs(ly) < 1e-6) { if (ya < 0.15 || ya > hh) continue; } else { let a = (0.15 - ya) / ly, b = (hh - ya) / ly; if (a > b) { const t = a; a = b; b = t; } if (a > t1) t1 = a; if (b < t2) t2 = b; }
            if (t1 <= t2 && t1 < bt) { bt = t1; best = o; }
        }
    }
    LINE[0] = bt; return best;
}
// the damage level drawn (0 none, 1 dented, 2 badly dented, 3 + the glass broken): the shader's flags (src/main.js)
export function dentOf(hp, dk) { return dk >= 0.5 || hp <= 15 ? 3 : hp < 45 ? 2 : hp < 75 ? 1 : 0; }
