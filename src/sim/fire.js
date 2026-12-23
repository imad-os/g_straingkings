// Fire (Phase 3, 0.5.0): petrol bombs and what they set alight. A bottle leaves his hand at the top of the throw
// (src/sim/combat.js release), flies in an arc (gravity, a tumble) and bursts where it strikes: the ground, a wall, a person.
// The burst: breaking glass, a flash, a pool of fire ~2.8 m across that burns 9-12 s (tongues of flame rising and shrinking,
// embers, dark smoke, an orange glow on the ground that lights the street at night, a scorch mark left behind). Whoever stands
// in it catches fire: a burning civilian runs blind, a fighter fights on, both burn for a few seconds after leaving it (20 a
// second) and may die of it (no blood). He burns too if he walks into it on foot (a car keeps him out of it). Everyone near
// runs; a bomb thrown is a crime as a shot is. Fixed pools, no allocation per step.
import { crowd, alarm } from '../world/people.js';
import { insideBuilding, heightAt, onStreet } from '../world/world.js';
import { player } from './player.js';
import { spawnFx, fx } from '../world/fx.js';
import { hooks, hurt, crime } from './combat.js';
import { hurtPlayer } from './agents.js';
import { playSfx, blastSound } from '../audio/sound.js';
import { shakeAt } from './shake.js';

const G = 9.81, NB = 4, NF = 6, NBURN = 16;
export const fire = { bottles: [], fires: [], burnN: 0, burnP: [], tip: new Float32Array(3), tipOn: false, playerBurn: 0, lit: 0, fires0: 0 };
let tickT = 0, flameAcc = 0;
export function initFire() {
    for (let i = 0; i < NB; i++) fire.bottles.push({ on: false, x: 0.5, y: 0.5, z: 0.5, vx: 0.5, vy: 0.5, vz: 0.5, t: 0.5, spin: 0.5 });
    for (let i = 0; i < NF; i++) fire.fires.push({ on: false, x: 0.5, y: 0.5, z: 0.5, t: 0.5, life: 0.5, r: 0.5, acc: 0.5, sm: 0.5 });
    for (let i = 0; i < NBURN; i++) fire.burnP.push(null);
    hooks.throwAt = launch;
}
export function clearFire() {
    for (const B of fire.bottles) B.on = false;
    for (const F of fire.fires) F.on = false;
    for (let i = 0; i < fire.burnN; i++) { fire.burnP[i].burn = 0; fire.burnP[i] = null; }
    fire.burnN = 0; fire.playerBurn = 0; fx.glowN = 0;
}
// a bottle thrown from (x, y, z) toward (tx, ty, tz): the flight time grows with the distance, the arc reaches the point
function launch(x, y, z, tx, ty, tz) {
    let B = null; for (let i = 0; i < NB; i++) if (!fire.bottles[i].on) { B = fire.bottles[i]; break; }
    if (!B) B = fire.bottles[0];
    const dx = tx - x, dz = tz - z, D = Math.sqrt(dx * dx + dz * dz), T = Math.max(0.45, Math.min(1.5, D / 15));
    B.on = true; B.x = x; B.y = y; B.z = z; B.vx = dx / T; B.vz = dz / T; B.vy = (ty - y + 0.5 * G * T * T) / T; B.t = 0;
    B.spin = 0;                                                    // it tumbles end over end about its side axis
    fire.lit++;
}
// where a bottle is and how it is turned (for the renderer): position and quaternion into out[0..6]; false when not flying
export function bottlePose(i, out) {
    const B = fire.bottles[i]; if (!B.on) return false;
    const s = Math.sin(B.spin * 0.5), c = Math.cos(B.spin * 0.5), h = Math.atan2(B.vx, B.vz), sh = Math.sin(h * 0.5), ch = Math.cos(h * 0.5);
    out[0] = B.x; out[1] = B.y; out[2] = B.z;
    // q = yaw(h) * pitch(spin): the bottle along its flight, turning over
    out[3] = ch * s; out[4] = sh * c; out[5] = -sh * s; out[6] = ch * c;
    return true;
}
function groundY(x, z) { return heightAt(x, z) + (onStreet(x, z, 0) ? 0 : 0.15); }
// the bottle breaks at (x, z): glass, a flash, a fire
function burst(x, y, z) {
    playSfx('impactGlass_heavy_000', 0.85, 0.95 + Math.random() * 0.15); blastSound(0.6, 1.12 + Math.random() * 0.1);   // (the petrol catching: the owner's recording, smaller)
    shakeAt(x, y, z, 0.55, 40);
    const gy = groundY(x, z);
    spawnFx(0, x, gy + 0.6, z, 0, 0, 0, 0.18, 1.2, 2.6, 2.6, 1.3, 0.35, 0);               // the whoosh of the petrol catching
    for (let k = 0; k < 10; k++) spawnFx(0, x, y, z, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.35, 0.05, 0.02, 1.8, 1.6, 1.2, 9);   // glass
    let F = null, old = 0;
    for (let i = 0; i < NF; i++) { const f = fire.fires[i]; if (!f.on) { F = f; break; } if (f.t / f.life > old) { old = f.t / f.life; F = f; } }
    F.on = true; F.x = x; F.y = gy; F.z = z; F.t = 0; F.life = 9 + Math.random() * 3; F.r = 2.8; F.acc = 0; F.sm = 0;
    spawnFx(2, x, gy, z, 0, 0, 0, 50, 2.3, 2.5, 0.42, 0.38, 0.34, 0);                     // the scorch mark it leaves
    alarm(x, z, 35); crime(x, z, 2);
}
// a fire of radius r for life seconds at (x, y, z) (a car burning out: src/sim/wreck.js)
export function blaze(x, y, z, r, life) {
    let F = null, old = 0;
    for (let i = 0; i < NF; i++) { const f = fire.fires[i]; if (!f.on) { F = f; break; } if (f.t / f.life > old) { old = f.t / f.life; F = f; } }
    F.on = true; F.x = x; F.y = y; F.z = z; F.t = 0; F.life = life; F.r = r; F.acc = 0; F.sm = 0;
}
// a person catches fire (or burns on): on the list, a fright the first time
function ignite(P, fx0, fz0) {
    if (P.burn > 0) { P.burn = Math.max(P.burn, 3.2); return; }
    if (fire.burnN >= NBURN || P.down > 0) return;
    P.burn = 3.2; fire.burnP[fire.burnN++] = P;
    hurt(P, 6, fx0, fz0, false, 0, true);                       // runs (a civilian), turns on him (a fighter)
}
const R2 = 0.55 * 0.55;
export function fireStep(dt) {
    // ---- bottles in flight
    for (let i = 0; i < NB; i++) {
        const B = fire.bottles[i]; if (!B.on) continue;
        const px = B.x, py = B.y, pz = B.z;
        B.vy -= G * dt; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; B.t += dt; B.spin += dt * 11;
        if (B.t > 0.12 && insideBuilding(B.x, B.y, B.z)) {                               // a wall: it breaks at its foot, just in front (0.82.0: a step of 25 cm was too short for sightBlocked: it flew through)
            const v = Math.sqrt(B.vx * B.vx + B.vz * B.vz) || 1; B.on = false; burst(px - B.vx / v * 0.4, py, pz - B.vz / v * 0.4); continue;
        }
        let hitP = null;                                                                  // a person in its way
        for (let k = -crowd.extra.length; k < crowd.active && B.t > 0.15; k++) {
            const P = k < 0 ? crowd.extra[k + crowd.extra.length] : crowd.list[k];
            if (!P.on || P === player.P || P.down > 0) continue;
            const dx = B.x - P.rx, dz = B.z - P.rz; if (dx * dx + dz * dz < R2 && B.y > P.y && B.y < P.y + 1.9) { hitP = P; break; }
        }
        if (hitP) { B.on = false; burst(hitP.rx, B.y, hitP.rz); ignite(hitP, B.x - B.vx, B.z - B.vz); continue; }
        const gy = groundY(B.x, B.z);
        if (B.y <= gy + 0.05 || B.t > 4) { B.on = false; burst(B.x, Math.max(B.y, gy + 0.1), B.z); }
    }
    // ---- the lit rag of the bottle in his hand (src/main.js writes where it is)
    if (fire.tipOn) {
        flameAcc += dt * 30;
        while (flameAcc >= 1) { flameAcc -= 1; const T = fire.tip; spawnFx(0, T[0] + (Math.random() - 0.5) * 0.03, T[1], T[2] + (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.2, 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * 0.2, 0.22, 0.075, 0.02, 2.2, 1.0, 0.28, 0); }
    }
    // ---- fires: tongues of flame, embers, smoke, the glow; who stands in them burns
    fx.glowN = 0; fire.fires0 = 0;
    const tick = (tickT -= dt) <= 0; if (tick) tickT += 0.25;
    for (let i = 0; i < NF; i++) {
        const F = fire.fires[i]; if (!F.on) continue;
        F.t += dt; if (F.t >= F.life) { F.on = false; continue; }
        fire.fires0++;
        const k = Math.min(1, F.t / 0.25) * Math.min(1, (F.life - F.t) / 2.5), r = F.r * (0.55 + 0.45 * Math.min(1, F.t / 0.6));
        F.acc += dt * 30 * k;
        while (F.acc >= 1) {
            F.acc -= 1;
            const a = Math.random() * 6.2832, d = Math.sqrt(Math.random()) * r * 0.8, x = F.x + Math.sin(a) * d, z = F.z + Math.cos(a) * d, edge = 1 - d / r;
            const s = (0.32 + Math.random() * 0.3) * (0.6 + edge * 0.6);
            spawnFx(0, x, F.y + 0.12, z, (Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 1.2 * (0.5 + edge), (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.4, s, s * 0.25, 2.1, 0.82 + Math.random() * 0.25, 0.22, -0.6);
            if (Math.random() < 0.08) spawnFx(0, x, F.y + 0.5, z, (Math.random() - 0.5) * 1.2, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.2, 1 + Math.random(), 0.035, 0.015, 2.4, 1.2, 0.3, 0.8);   // an ember
        }
        F.sm += dt * 5 * k;
        while (F.sm >= 1) { F.sm -= 1; spawnFx(1, F.x + (Math.random() - 0.5) * r, F.y + 1.3 + Math.random() * 0.5, F.z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.5, 2.6 + Math.random(), 0.6, 2.3, 0.52, 0.5, 0.5, -0.1); }
        if (fx.glowN < 8) {                                                               // the glow on the ground, flickering
            const o = fx.glowN * 8, fl = 0.8 + 0.2 * Math.sin(F.t * 23 + i) * Math.sin(F.t * 7.3), g = k * fl * (0.3 + 0.9 * fx.night);
            fx.glow[o] = F.x; fx.glow[o + 1] = F.y; fx.glow[o + 2] = F.z; fx.glow[o + 3] = r * 2.2; fx.glow[o + 4] = 1.5 * g; fx.glow[o + 5] = 0.62 * g; fx.glow[o + 6] = 0.16 * g; fx.glowN++;
        }
        if (k < 0.3) continue;
        const rr = r * r * 0.8;
        for (let j = -crowd.extra.length; j < crowd.active; j++) {                        // people standing in it
            const P = j < 0 ? crowd.extra[j + crowd.extra.length] : crowd.list[j];
            if (!P.on || P === player.P || P.down > 0) continue;
            const dx = P.rx - F.x, dz = P.rz - F.z; if (dx * dx + dz * dz < rr && Math.abs(P.y - F.y) < 1.5) ignite(P, F.x, F.z);
        }
        if (player.on && !player.dead) { const dx = player.x - F.x, dz = player.z - F.z; if (dx * dx + dz * dz < rr && Math.abs(player.y - F.y) < 1.5) fire.playerBurn = Math.max(fire.playerBurn, 2.2); }
    }
    // ---- people on fire: flames on them, the burn; a civilian runs blind until it goes out
    for (let i = 0; i < fire.burnN; i++) {
        const P = fire.burnP[i];
        if (!P.on || P.burn <= 0 || P.hp <= 0) { P.burn = 0; fire.burnP[i] = fire.burnP[--fire.burnN]; fire.burnP[fire.burnN] = null; i--; continue; }
        P.burn -= dt;
        if (Math.random() < dt * 22) spawnFx(0, P.rx + (Math.random() - 0.5) * 0.4, P.y + 0.3 + Math.random() * 1.4, P.rz + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 1.3 + Math.random(), (Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.25, 0.28, 0.06, 2.1, 0.8, 0.2, -0.5);
        if (!P.onHurt && P.free > 0) { if (P.free < 1.5) P.free = 1.5; P.h += (Math.random() - 0.5) * dt * 4; P.rh = P.h; }
        if (tick) { if (P.hp <= 5) hurt(P, 5, P.rx - Math.sin(P.h), P.rz - Math.cos(P.h), false, 0, true); else P.hp -= 5; }
    }
    // ---- him on fire (on foot)
    if (fire.playerBurn > 0) {
        if (!player.on || player.dead) fire.playerBurn = 0;
        else {
            fire.playerBurn -= dt;
            if (Math.random() < dt * 22) spawnFx(0, player.x + (Math.random() - 0.5) * 0.4, player.y + 0.3 + Math.random() * 1.4, player.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 1.3 + Math.random(), (Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.25, 0.28, 0.06, 2.1, 0.8, 0.2, -0.5);
            if (tick) hurtPlayer(4, player.x, player.z, true);
        }
    }
}
// is there a fire near (x, z) within r? (people avoid it, the HUD's test)
export function fireNear(x, z, r) {
    for (let i = 0; i < NF; i++) { const F = fire.fires[i]; if (F.on && (F.x - x) * (F.x - x) + (F.z - z) * (F.z - z) < r * r) return true; }
    return false;
}
