// What a damaged vehicle shows and what happens when it is done for (0.7.1; its condition: src/sim/drive.js damageCar).
// From the bonnet (a bike: its engine under the seat): grey smoke from 60 %, a few wisps growing thicker and larger the worse
// it gets, at 0 % flames and dark smoke, the ground lit orange at night. 9 s after it caught fire the tank goes: a fireball,
// burning debris, a pool of fire round the car for ~14 s (people in it burn: src/sim/fire.js), everyone within ~7 m hurt or
// thrown, him killed if he is still inside; it is a crime as a shot is. What is left is a burnt-out shell (soot black, its
// glass gone dark) that smoulders for a minute and can no longer be driven. He can get out of a burning car: it burns on
// where he left it and goes up all the same. One car burns at a time (his), three shells smoulder at most. Fixed pools,
// nothing is allocated per step.
import { drive, carOrigin } from './drive.js';
import { world } from '../world/world.js';
import { STYLES } from '../world/car.js';
import { BIKES } from '../world/bike.js';
import { spawnFx, fx } from '../world/fx.js';
import { blaze } from './fire.js';
import { crowd, alarm } from '../world/people.js';
import { player, knockDown } from './player.js';
import { hurt, crime } from './combat.js';
import { hurtPlayer } from './agents.js';
import { playSfx, blastSound } from '../audio/sound.js';
import { shakeAt } from './shake.js';

export const BLOW_T = 9;
const NAMES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi'];
// where the engine is, in the body's frame: height, distance ahead of the middle (per style index)
const ENG_Y = new Float32Array(10), ENG_Z = new Float32Array(10);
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
function emit(dt, s, k) {
    const vx = P[3] * 0.35, vz = P[5] * 0.35;
    if (s === 2) {
        wreck.smoke += dt * (2.5 + 7 * k * k);
        const g = 0.84 - 0.2 * k, s0 = 0.12 + 0.14 * k, s1 = 0.45 + 0.9 * k, life = 1.2 + 1.2 * k, up = 0.6 + 0.5 * k, w = 0.2 + 0.08 * k;
        while (wreck.smoke >= 1) {
            wreck.smoke -= 1;
            const x = P[0] + (Math.random() - 0.5) * 0.4, z = P[2] + (Math.random() - 0.5) * 0.4, ex = vx + (Math.random() - 0.5) * 0.35, ez = vz + (Math.random() - 0.5) * 0.35, l = life + Math.random() * 0.5;
            spawnFx(1, x, P[1], z, ex, up + Math.random() * 0.4, ez, l, s0, s1, g, g, g * 1.02, -0.15);
            spawnFx(0, x, P[1], z, ex, up + Math.random() * 0.4, ez, l * 0.8, s0, s1 * 0.9, w, w, w, -0.15);
        }
    } else if (s === 3) {                                                                // on fire: tongues of flame and black smoke
        wreck.flame += dt * 34;
        while (wreck.flame >= 1) {
            wreck.flame -= 1;
            const sz = 0.3 + Math.random() * 0.3;
            spawnFx(0, P[0] + (Math.random() - 0.5) * 0.9, P[1] - 0.05, P[2] + (Math.random() - 0.5) * 0.9, vx + (Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 1.4, vz + (Math.random() - 0.5) * 0.4, 0.45 + Math.random() * 0.35, sz, sz * 0.25, 2.1, 0.8 + Math.random() * 0.25, 0.22, -0.6);
            if (Math.random() < 0.06) spawnFx(0, P[0], P[1] + 0.4, P[2], (Math.random() - 0.5) * 1.4, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.4, 1 + Math.random(), 0.035, 0.015, 2.4, 1.2, 0.3, 0.8);   // an ember
        }
        wreck.smoke += dt * 8;
        while (wreck.smoke >= 1) {
            wreck.smoke -= 1;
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
                emit(dt, 3, 1);
                drive.fireT += dt;
                if (wreck.warned < 2) { wreck.warned = 2; wreck.toast = 'carFire'; }
                if (drive.fireT >= BLOW_T) blowDriven();
            } else { emit(dt, 2, (60 - hp) / 60); if (hp < 30 && wreck.warned < 1) { wreck.warned = 1; wreck.toast = 'carSmoke'; } }
        } else if (wreck.warned) wreck.warned = 0;
    }
    const c = wreck.rec;
    if (c) {                                                       // the car he got out of, burning where he left it
        const L = world.cars.left;
        if (L.indexOf(c) < 0) wreck.rec = null;
        else {
            recSpot(c); emit(dt, 3, 1);
            c.fireT += dt; if (c.fireT >= BLOW_T) { wreck.rec = null; blow(c, P[0], P[1], P[2]); }
        }
    }
    for (let i = 0; i < 3; i++) {                                  // shells: thin dark smoke for a minute
        const S = wreck.shells[i]; if (!S) continue;
        if ((wreck.shellT[i] -= dt) <= 0 || (S !== wreck.driven && world.cars.left.indexOf(S) < 0)) { wreck.shells[i] = null; continue; }
        if (Math.random() < dt * 2.2 * Math.min(1, wreck.shellT[i] / 20)) { recSpot(S); spawnFx(1, P[0] + (Math.random() - 0.5) * 1.2, P[1] + 0.2, P[2] + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.3, 0.8 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3, 3 + Math.random(), 0.35, 1.6, 0.45, 0.44, 0.43, -0.08); }
    }
}
// he got out (src/sim/enter.js): the record left in the street carries the condition; a burning one burns on
export function leftCar(c) {
    c.hp = drive.hp; c.dk = sootOf(drive.hp, drive.hp <= 0); c.wreck = false; c.fireT = 0;
    if (drive.hp <= 0) {
        if (wreck.rec && wreck.rec !== c) blow(wreck.rec, wreck.rec.x, wreck.rec.y + 0.8, wreck.rec.z);   // (only one burns at a time)
        c.fireT = Math.max(0, drive.fireT); wreck.rec = c;
    }
}
// the tank goes with him still inside: he dies; the car stays his (drawn burnt out) until he is back on his feet, then its
// shell is left in the street (dropDriven, src/main.js respawn)
function blowDriven() {
    const v = drive.veh; carOrigin(P);
    const c = { style: NAMES[drive.si], si: drive.si, kvx: 0, kvz: 0, kw: 0, x: P[0], y: P[1], z: P[2], h: v.yaw(), c: drive.paint, lights: 0, lean: drive.veh.bike ? 1.42 : 0, hp: 0, dk: 0.85, wreck: true, fireT: BLOW_T };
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
    if (c.si === 4 || c.si === 5) c.lean = c.lean ? c.lean : 1.42;                       // (a bike ends on its side)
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
}
export function clearWreck() { wreck.rec = null; wreck.driven = null; for (let i = 0; i < 3; i++) wreck.shells[i] = null; wreck.warned = 0; wreck.toast = ''; }
