// Act 3, part three (0.88.0, docs/ACT3_OUTLINE.md): the steps only missions 42 to 47 use. missions.js hands over what it has (steps3Setup) and asks step3() for
// every step it does not know itself. Steps:
//  - trail [0|1]: his way in the car is remembered from now on; hunt [n, style, r, weapon, paint]: n cars come up behind him along it, shoot and ram, until
//    each is wrecked or more than r m behind for a while
//  - eyes [[tag | [x, y, z], ...], r, near]: each of them held in the middle of the drone's picture for a moment, from within r m; nearer than `near` they hear it
//    (4th its objective, 5th: whose rounds go on); landed: the drone put away
//  - boatat [tag, x, z, h, paint, power]: the mission's boat there (moved, or a new one); seafight [ally, [[boats, weapon], ...], hp, look]: their boats after his, wave
//    after wave: the ally shoots from his boat, he steers (and rams)
//  - aboard: up the ship's ladder; overboard: off her, in the water; pick [x, z, tier, pins, tag, stars]: a lock to pick
//  - place [x, z, h, tod]: put down there behind the loading screen; choice [title, [[id, line, sub], [id, line, sub]]]: he decides; the mission goes on with its
//    `alt[id]` steps; ending [id]: kept with the save
//  - deck [tag, boat, x, z, weapon]: one of the story's people on board a mission's boat (x to port, z to the bow); look [eye, at, eye2, at2, s, speed]: a shot of a place (his boat sails on at that speed)
//  - set [name, 0|1]: 'yard' (its door: 'ydoor' shut, 'yopen' open), 'north' (the far coast's lights): places built for the mission (world/sets.js); sky [kind, now]: the weather held for the mission
import { world, sightBlocked, insideLot, heightAt } from '../world/world.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { agents, spawnAgent, freeAgent, hurtPlayer, deckAgent, HELM } from './agents.js';
import { spawnFx } from '../world/fx.js';
import { gunshot, impact, playSfx } from '../audio/sound.js';
import { boats, makeBoat, chaseBoat, stepBoat, water, openWay } from './boat.js';
import { rc } from './rc.js';
import { ship, shipAt, toWorld, SPOT } from '../world/ship.js';

let T = null;                                                         // from missions.js: story, mission, goal, next, fail, tx, actor, npcCar, ram, alarm, storyFoe, dress, hooks
export function steps3Setup(o) { T = o; }
const R = Math.random, XZ = new Float32Array(2), VW = new Float32Array(6);
const ang = (a) => a - Math.round(a / 6.283185) * 6.283185;

// ---------------------------------------------------------------- his way in the car: a point every 4 m, the last 640 m
const TRN = 160, TR = new Float32Array(TRN * 2); let trN = 0, trOn = false;
export function trailTick() {
    if (!trOn || !drive.on) return;
    const v = drive.veh, k = ((trN + TRN - 1) % TRN) * 2, dx = v.px - TR[k], dz = v.pz - TR[k + 1], d2 = dx * dx + dz * dz;
    if (trN && d2 < 16) return;
    if (trN && d2 > 3600) trN = 0;                                     // (put somewhere else: a new way)
    const j = (trN % TRN) * 2; TR[j] = v.px; TR[j + 1] = v.pz; trN++;
}
const HU = [];                                                        // the cars after him: { id, N, i (the point it drives to), side, t, n, far, gone }
function hunt(S, dt, first, h) {
    const st = T.story, m = T.mission;
    if (first) { HU.length = 0; st.hn = 0; st.hobj = m.obj; }
    if (st.hn < S[1]) {                                               // they come up behind him, out of his sight
        T.goal(false);
        if (trN < 26 + st.hn * 5) return;
        const id = '_h' + st.hn, i = trN - 24 - st.hn * 5, k = (i % TRN) * 2; T.npcCar(id, S[2], TR[k], TR[k + 1], S[5] || [0.03, 0.03, 0.035]);
        const N = st.npc[id], c = N.c, j = ((i + 1) % TRN) * 2; c.x = TR[k]; c.z = TR[k + 1]; c.y = heightAt(c.x, c.z); c.h = Math.atan2(TR[j] - TR[k], TR[j + 1] - TR[k + 1]); N.v = Math.max(8, drive.on ? drive.veh.speed : 0); N.hp = 70;
        HU.push({ id, N, i: i + 1, side: st.hn % 2 ? -1 : 1, t: 2.5 + R(), n: 0, far: 0, gone: false, out: 0 }); st.hn++; return;
    }
    let left = 0, near = null, nd = 1e9;
    for (const H of HU) {
        if (H.gone) continue;
        const c = H.N.c, d = Math.hypot(h.x - c.x, h.z - c.z);
        if (H.N.hp <= 0) {                                             // wrecked: it rolls out, smoking
            H.N.v = Math.max(0, H.N.v - dt * 8); c.v = H.N.v; c.x += Math.sin(c.h) * H.N.v * dt; c.z += Math.cos(c.h) * H.N.v * dt;
            if (R() < dt * 9) spawnFx(1, c.x, c.y + 1.3, c.z, (R() - 0.5) * 0.6, 1.2, (R() - 0.5) * 0.6, 2.2, 0.5, 1.8, 0.4, 0.39, 0.39, -0.1);
            if (H.N.v < 0.3) H.gone = true; continue;
        }
        H.far = d > S[3] ? H.far + dt : 0;
        if (H.far > 3) { H.gone = true; const L = world.cars.left, k = L.indexOf(c); if (k >= 0) L.splice(k, 1); continue; }
        left++; huntDrive(H, dt, h, d); huntShoot(H, dt, h, d, S[4]);
        if (d < nd) { nd = d; near = H; }
    }
    T.ramAll(HU);
    if (left !== st.hleft || first) { st.hleft = left; m.obj = st.hobj + '  (' + left + ')'; }
    m.foe = near ? Math.max(0, near.N.hp / 70) : -1; m.foeName = T.tx('gen.cars');
    T.goal(false);
    if (!left) { m.foe = -1; trOn = false; T.next(); }
}
function huntDrive(H, dt, h, d) {
    const N = H.N, c = N.c, vh = drive.on ? drive.veh.speed : 0;
    if (H.i < trN - TRN + 2) H.i = trN - TRN + 2;
    while (H.i < trN - 1) { const k = (H.i % TRN) * 2; if (Math.hypot(TR[k] - c.x, TR[k + 1] - c.z) > 7) break; H.i++; }
    const fx = Math.sin(c.h), fz = Math.cos(c.h); let k = (H.i % TRN) * 2, tx = TR[k], tz = TR[k + 1], want;
    if (drive.on && d < 17) { const v = drive.veh, yw = v.yaw(); tx = v.px + v.vx * 0.4 + Math.cos(yw) * 1.9 * H.side; tz = v.pz + v.vz * 0.4 - Math.sin(yw) * 1.9 * H.side; }
    let off = H.side * 0.9; const M = world.cars.moving;               // round what stands or drives in its way
    for (let i = 0; i < M.length; i++) { const dx = M[i].x - c.x, dz = M[i].z - c.z, ah = dx * fx + dz * fz; if (ah > 0 && ah < 18 && Math.abs(dx * fz - dz * fx) < 2.1) { off = 3; break; } }
    tx += fz * off; tz -= fx * off;
    const da = ang(Math.atan2(tx - c.x, tz - c.z) - c.h);
    want = !drive.on ? (d > 14 ? 9 : 0) : d > 60 ? vh + 9 : d > 18 ? vh + 4.5 : d > 9 ? vh + 1.6 : vh - 0.4;
    want = Math.min(28, Math.max(0, want)) * (1 - 0.55 * Math.min(1, Math.abs(da) / 0.9));
    N.v += Math.max(-dt * 9, Math.min(dt * 5.5, want - N.v)); c.v = N.v;
    c.h += Math.max(-dt * 2.4, Math.min(dt * 2.4, da * 3 * dt * 4)) * Math.min(1, N.v / 4);
    const nx = c.x + Math.sin(c.h) * N.v * dt, nz = c.z + Math.cos(c.h) * N.v * dt;
    if (insideLot(nx + fx * 1.6, nz + fz * 1.6)) { N.v *= 0.4; c.x += (TR[k] - c.x) * Math.min(1, dt * 2.5); c.z += (TR[k + 1] - c.z) * Math.min(1, dt * 2.5); } else { c.x = nx; c.z = nz; }
    c.y = heightAt(c.x, c.z);
}
function huntShoot(H, dt, h, d, w) {
    if ((H.t -= dt) > 0) return;
    const c = H.N.c;
    if (d > 38 || sightBlocked(c.x, c.y + 1.3, c.z, h.x, (h.y || c.y) + 1.1, h.z)) { H.t = 0.5; return; }
    if (H.n <= 0) H.n = w === 3 ? 5 : 2;
    const g = Math.cos(c.h) * 0.9 * H.side, gz = -Math.sin(c.h) * 0.9 * H.side;
    shotAt(c.x + g, c.y + 1.15, c.z + gz, h.x, (h.y || c.y) + 0.9, h.z, d, w);
    if (R() < 0.34 * (1 - d / 52)) hurtPlayer(w === 3 ? 5 : 8, c.x, c.z); else sparks(h.x, (h.y || c.y) + 0.6, h.z);
    H.t = --H.n > 0 ? (w === 3 ? 0.13 : 0.4) : 1.7 + R() * 1.3;
}
function shotAt(x, y, z, tx, ty, tz, d, w) {
    spawnFx(0, x, y, z, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0);
    const q = 1 / Math.max(1, d) * 60; spawnFx(0, x, y, z, (tx - x) * q / 1, (ty - y) * q / 1, (tz - z) * q / 1, Math.min(0.12, d / 60), 0.05, 0.02, 2.2, 1.7, 0.9, 0);
    const att = 1 - Math.min(1, d / 110); if (att > 0.05) gunshot((w === 3 ? 0.6 : 0.8) * att, w === 3, 1, w === 6 ? 'rifle' : '');
}
function sparks(x, y, z) { spawnFx(0, x + (R() - 0.5) * 2, y + R(), z + (R() - 0.5) * 2, (R() - 0.5) * 3, R() * 2.5, (R() - 0.5) * 3, 0.2, 0.04, 0.02, 1.8, 1.4, 0.8, 9); }

// ---------------------------------------------------------------- the ship from the drone
export const EY = { k: 0, t: 0, near: 0, done: [], n: 0 };
function eyes(S, dt, first, h) {
    const st = T.story, m = T.mission;
    if (first) {
        EY.t = EY.near = 0; EY.done.length = 0; EY.list = []; EY.n = -1; if (S[4]) m.obj = T.tx(S[4]); st.eobj = m.obj; st.warn = -1;
        for (const q of S[1]) { if (typeof q === 'string') { for (const A of agents.list) if (A.on && A.tag === q && A.P.hp > 0) EY.list.push(A); } else EY.list.push({ x: q[0], y: q[1], z: q[2], pt: true }); }
        EY.done = EY.list.map(() => false);
    }
    T.rounds(S[5] || S[1][0], dt);                                     // (they go on walking their rounds)
    const up = rc.on && rc.kind === 0, o = rc.o, L = EY.list; let w = 0, best = -1, bd = 1e9, close = false, left = 0, gi = -1, gd = 1e9;
    if (up) T.hooks.view(VW);
    for (let i = 0; i < L.length; i++) {
        const q = L[i], qy = q.pt ? q.y : q.y + 1.2;
        if (up && !q.pt && q.on) { const e = Math.hypot(o.x - q.x, o.y - qy, o.z - q.z); if (e < S[3]) close = true; }
        if (EY.done[i]) continue; left++;
        const bx = up ? o.x : h.x, bz = up ? o.z : h.z, g = Math.hypot(q.x - bx, q.z - bz); if (g < gd) { gd = g; gi = i; }
        if (!up) continue;
        const dx = q.x - VW[0], dy = qy - VW[1], dz = q.z - VW[2], d = Math.hypot(dx, dy, dz); if (d > S[2] || d < 1) continue;
        const dot = (dx * VW[3] + dy * VW[4] + dz * VW[5]) / d; if (dot < 0.978) continue;                              // (12 degrees round the middle)
        if (sightBlocked(VW[0], VW[1], VW[2], q.x, qy, q.z)) continue;
        const e = 1 - dot; if (e < bd) { bd = e; best = i; }
    }
    if (best >= 0 && best === EY.k) EY.t += dt; else { EY.t = Math.max(0, best >= 0 ? 0 : EY.t - dt * 2); EY.k = best; }
    if (EY.t > 1) { EY.done[best] = true; EY.t = 0; left--; playSfx('select_001', 0.9, 1.3, 'ui'); }
    if (left !== EY.n) { EY.n = left; m.obj = L.length > 1 ? st.eobj + '  (' + (L.length - left) + ' / ' + L.length + ')' : st.eobj; }
    m.foe = Math.min(1, EY.t); m.foeName = T.tx('gen.spot');
    if (gi >= 0) T.goal(up, L[gi].x, L[gi].z); else T.goal(false);
    if (!up && T.goalCar) T.goalCar();
    EY.near = close ? EY.near + dt : Math.max(0, EY.near - dt);
    w = !up ? 3 : EY.near > 0.3 ? 1 : 0;
    if (w !== st.warn) { st.warn = w; m.sub = w ? T.tx(w === 1 ? 'gen.close' : 'gen.needDrone') : ''; m.subT = w ? 99 : 0; }
    if (EY.near > 2.6) { m.sub = ''; m.foe = -1; T.fail('heard'); return; }
    if (!left) { m.sub = ''; m.subT = 0; m.foe = -1; st.warn = -1; T.next(); }
}

// ---------------------------------------------------------------- the fight at sea
export const SF = { list: [], w: 0, hp: 100, max: 100, t: 0, at: 0 };
function outAt(b, k, n) {                                             // a place on open water some 150 m off, behind him or to the side
    const a0 = b.h + Math.PI + (k - (n - 1) / 2) * 0.7;
    for (let q = 0; q < 24; q++) { const a = a0 + (q & 1 ? 1 : -1) * ((q + 1) >> 1) * 0.35, r = 150 + (q % 3) * 25, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r; if (water(x, z) && water(x + 20, z) && water(x - 20, z) && openWay(b.x, b.z, a, r)) { XZ[0] = x; XZ[1] = z; return a; } }   // (with open water all the way to him)
    return -99;
}
function seafight(S, dt, first, h) {
    const st = T.story, m = T.mission, b = boats.drive, W = S[2];
    if (first) { for (const q of SF.list) boatOff(q); SF.list.length = 0; SF.w = 0; SF.max = SF.hp = S[3] || 100; SF.t = 1.5; SF.at = 1; st.sobj = m.obj; }
    if (!b) { T.goalBoat(h); return; }
    const A = T.actor(S[1]); if (A && !A.deck) deckAgent(A, b, -0.5, -1.7);
    let alive = 0, best = null, bd = 1e9;
    for (let i = SF.list.length - 1; i >= 0; i--) {
        const q = SF.list[i], c = q.b, dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz) || 1;
        if (q.hp <= 0) {                                               // it burns, stops and goes down
            stepBoat(c, dt, 0, 0, 0.5); q.sink += dt; c.sunk = q.sink > 3 ? (q.sink - 3) * 0.55 : 0;
            if (q.A && q.sink > 0.5) { const A = q.A, g = q.sink - 0.5; if (!q.jx) q.jx = A.dx < 0 ? -1 : 1; A.aimAt = false; A.dh = c.h + 1.57 * q.jx; A.dx += q.jx * 3.4 * dt; A.dy = 2.4 * g - 4.9 * g * g; if (A.dy < -0.7) { for (let k = 0; k < 8; k++) spawnFx(0, A.x, c.y, A.z, (R() - 0.5) * 2.5, 2 + R() * 2, (R() - 0.5) * 2.5, 0.6, 0.08, 0.3, 0.85, 0.9, 0.95, 7); A.deck = null; freeAgent(A); q.A = null; } }   // (he jumps over the side)
            if (R() < dt * 14) spawnFx(1, c.x + (R() - 0.5) * 2, c.y + 1 - c.sunk, c.z + (R() - 0.5) * 2, (R() - 0.5) * 0.6, 1.4, (R() - 0.5) * 0.6, 2.4, 0.6, 2.2, 0.2, 0.2, 0.2, -0.1);
            if (q.D && q.sink > 1.6) { const A = q.D; A.helm = false; A.dh = c.h - 1.57; A.dx -= 3 * dt; A.dy = -Math.max(0, -1.1 - A.dx) * 1.5; if (A.dx < -1.9) { for (let k = 0; k < 8; k++) spawnFx(0, A.x, c.y, A.z, (R() - 0.5) * 2.5, 2 + R() * 2, (R() - 0.5) * 2.5, 0.6, 0.08, 0.3, 0.85, 0.9, 0.95, 7); A.deck = null; freeAgent(A); q.D = null; } }
            if (q.sink > 7.5) { boatOff(q); SF.list.splice(i, 1); }
            continue;
        }
        alive++; const sd = q.side; q.v0 = c.v;
        q.lost = d > 95 ? q.lost + dt : 0; if (q.lost > 12) { q.lost = 0; if (outAt(b, i, 3) > -9) { c.x = XZ[0]; c.z = XZ[1]; c.h = Math.atan2(b.x - c.x, b.z - c.z); c.v = 12; c.w = c.vs = 0; } }   // (left behind an island of rock: it comes from another side)
        chaseBoat(c, dt, b.x + Math.cos(b.h) * 11 * sd - Math.sin(b.h) * 5, b.z - Math.sin(b.h) * 11 * sd - Math.cos(b.h) * 5, Math.sin(b.h) * b.v, Math.cos(b.h) * b.v);
        if (d < 6.2) {                                                 // hull against hull: the faster one gives
            const nx = dx / d, nz = dz / d, cl = (Math.sin(c.h) * c.v - Math.sin(b.h) * b.v) * nx + (Math.cos(c.h) * c.v - Math.cos(b.h) * b.v) * nz, ov = 6.2 - d;
            if (water(b.x + nx * ov * 0.5, b.z + nz * ov * 0.5)) { b.x += nx * ov * 0.5; b.z += nz * ov * 0.5; } if (water(c.x - nx * ov * 0.5, c.z - nz * ov * 0.5)) { c.x -= nx * ov * 0.5; c.z -= nz * ov * 0.5; }
            if (cl > 2 && q.hit <= 0) { const mine = Math.sin(b.h) * -nx + Math.cos(b.h) * -nz; q.hit = 1; q.hp -= cl * (mine > 0.7 ? 7 : 3.5); SF.hp -= cl * (mine > 0.7 ? 1 : 1.8); c.v *= 0.5; b.v *= 0.85; impact(Math.min(1, cl / 9)); }
        }
        q.hit -= dt;
        if ((q.t -= dt) <= 0) {
            if (d > 55 || sightBlocked(c.x, c.y + 1.6, c.z, b.x, b.y + 1.4, b.z)) q.t = 0.6;
            else {
                if (q.n <= 0) q.n = q.w === 3 ? 5 : 2;
                shotAt(c.x, c.y + 1.75, c.z, b.x, b.y + 1, b.z, d, q.w); if (q.A) { q.A.act = 2; q.A.actT = 0; }
                if (R() < 0.36 * (1 - d / 75)) { SF.hp -= q.w === 3 ? 1.4 : 2.4; if (R() < 0.5) hurtPlayer(q.w === 3 ? 4 : 7, c.x, c.z); } else sparks(b.x, b.y + 0.7, b.z);
                q.t = --q.n > 0 ? (q.w === 3 ? 0.13 : 0.45) : 1.6 + R() * 1.4;
            }
        }
        if (q.A) q.A.dh = Math.atan2(dx, dz);
        if (d < bd) { bd = d; best = q; }
    }
    if (A) {                                                          // the one who shoots for him
        if (best) { A.dh = Math.atan2(best.b.x - b.x, best.b.z - b.z); A.aimAt = bd < 62; } else A.aimAt = false;
        if ((SF.at -= dt) <= 0) { SF.at = 0.42; if (best && bd < 58) { shotAt(A.x, A.y + 1.4, A.z, best.b.x, best.b.y + 1, best.b.z, bd, 6); A.act = 2; A.actT = 0; if (R() < 0.62 * (1 - bd / 85)) { best.hp -= 9; sparks(best.b.x, best.b.y + 0.8, best.b.z); } } }
    }
    if (best && best.hp <= 0) impact(0.8);
    if (!alive && SF.w < W.length && (SF.t -= dt) <= 0) {
        const n = W[SF.w][0]; for (let k = 0; k < n; k++) {
            const a = outAt(b, k, n); if (a < -9) continue;
            const c = makeBoat(XZ[0], XZ[1], Math.atan2(b.x - XZ[0], b.z - XZ[1]), [0.1, 0.1, 0.12], 'm:tk'); c.npc = true; c.v = 14; c.pw = 1.12;
            const G = spawnAgent(1, W[SF.w][1], XZ[0], XZ[1], 0); if (G) { G.tag = 'tk'; T.dress(G, S[4]); deckAgent(G, c, 0.62, 0.75); G.aimAt = true; }
            const D = spawnAgent(1, 0, XZ[0], XZ[1], 0); if (D) { D.tag = 'tk'; T.dress(D, S[4]); deckAgent(D, c, 0.1, HELM); D.helm = true; }   // (at their wheel)
            SF.list.push({ b: c, hp: 100, A: G, D, w: W[SF.w][1], side: k % 2 ? -1 : 1, t: 2 + R(), n: 0, hit: 0, sink: 0, jx: 0, lost: 0 });
        }
        if (SF.list.some(q => q.hp > 0)) SF.w++; SF.t = SF.w ? 3.5 : 1;                        // (nowhere for them to come from yet: again in a moment)
    }
    m.foe = Math.max(0, SF.hp / SF.max); m.foeName = T.tx('gen.boatHit'); T.goal(!!best, best ? best.b.x : 0, best ? best.b.z : 0);
    if (SF.hp <= 0) { m.foe = -1; T.fail('boat'); return; }
    if (!alive && SF.w >= W.length && !SF.list.length) { m.foe = -1; T.next(); }
}
function boatOff(q) { for (const A of [q.A, q.D]) if (A) { A.deck = null; freeAgent(A); } q.A = q.D = null; const i = boats.list.indexOf(q.b); if (i >= 0) boats.list.splice(i, 1); }

// guards whose round has brought them within r of (x, z) as he comes up the ladder begin it again at its far end: he climbs without seeing the deck
function roundsBack(x, z, r) {
    for (const A of agents.list) {
        const W = A.on && A.P.hp > 0 && !A.hostile && A.beat; if (!W || Math.hypot(A.x - x, A.z - z) > r) continue;
        let k = 0, best = 0; for (let i = 0; i < W.length; i++) { const d = Math.hypot(W[i][0] - x, W[i][1] - z); if (d > best) { best = d; k = i; } }
        if (best < r * 0.8) continue;
        A.x = W[k][0]; A.z = W[k][1]; A.h = Math.atan2(A.x - x, A.z - z); A.leg = k; A.mode = 4; A.patT = 3;
    }
}
// ---------------------------------------------------------------- the steps; false: not one of these
export function step3(S, dt, first, h) {
    const st = T.story, m = T.mission;
    switch (S[0]) {
        case 'trail': trOn = !!S[1]; trN = 0; T.next(); return true;
        case 'hunt': hunt(S, dt, first, h); return true;
        case 'eyes': eyes(S, dt, first, h); return true;
        case 'seafight': seafight(S, dt, first, h); return true;
        case 'boatat': {
            let b = null; for (const q of boats.list) if (q.tag === 'm:' + S[1]) b = q;
            if (!b) b = makeBoat(S[2], S[3], S[4], S[5], 'm:' + S[1]); else { b.x = S[2]; b.z = S[3]; b.h = S[4]; b.v = b.vs = b.w = 0; b.qx = b.qz = undefined; if (S[5]) b.paint = S[5]; }
            if (S[6]) b.pw = S[6]; T.next(); return true;
        }
        case 'deck': {
            let b = boats.drive; for (const q of boats.list) if (q.tag === 'm:' + S[2]) b = q; if (!b) { T.next(); return true; }
            const A = T.actor(S[1]) || spawnAgent(1, S[5] || 0, b.x, b.z, b.h); if (!A) return true;
            A.tag = S[1]; A.w = S[5] || 0; A.friend = true; A.hostile = false; A.P.threat = false; A.bro = A.ally = false; T.dress(A, S[1]); deckAgent(A, b, S[3], S[4]); T.own(S[1]); T.next(); return true;
        }
        case 'look': T.look(S[1], S[2], S[3], S[4], S[5], S[6]); T.next(); return true;
        case 'power': if (boats.drive) boats.drive.pw = S[1]; for (const q of boats.list) if (q.tag === 'm:' + S[2]) q.pw = S[1]; T.next(); return true;
        case 'aboard':
            toWorld(SPOT.ladder[0], SPOT.ladder[1], XZ); T.goal(true, XZ[0], XZ[1]);
            if (first) st.roundT = 0; if (player.climb > 0 && !st.roundT) { st.roundT = 1; roundsBack(XZ[0], XZ[1], 30); }
            if (player.on && !player.swim && !(player.climb > 0) && shipAt(player.x, player.z) && player.y > ship.sea + 3) T.next();
            return true;
        case 'landed': if (first && T.goalCar) T.goalCar(); if (!rc.on) T.next(); return true;   // (the drone put away, or lost)
        case 'overboard': toWorld(SPOT.port[0], SPOT.port[1], XZ); T.goal(player.on && !player.swim, XZ[0], XZ[1]); if (player.on && player.swim) T.next(); return true;
        case 'pick': {                                                // a lock: its screen (src/ui/lock.js); the alarm when he breaks the last pick
            const d = Math.hypot(h.x - S[1], h.z - S[2]);
            if (first) { st.pkOn = false; st.pkAway = true; }
            if (!st.pkOn) { T.goal(d > 1.8, S[1], S[2]); if (d > 3) st.pkAway = true; if (player.on && d < 1.7 && st.pkAway) { T.hooks.pickOpen(S[3], S[4]); st.pkOn = true; st.pkAway = false; } return true; }
            const q = T.hooks.pickState(); if (!q) return true;
            st.pkOn = false; if (q === 1) T.next(); else if (q === -1) { if (!st.alarm) T.alarm(S[5], S[6] || 2); st.pkAway = true; }
            return true;
        }
        case 'place': if (first) { T.hooks.place(S[1], S[2], S[3] || 0); if (S[4] !== undefined) st.tod = S[4]; } else if (st.t > 0.4 && !T.hooks.loading()) T.next(); return true;
        case 'choice': {
            if (first) T.hooks.choiceOpen(T.tx(S[1]), S[2].map((q) => [T.tx(q[1]), T.tx(q[2])]));
            const k = T.hooks.choiceState(); if (k < 0) return true;
            const M = st.cur, id = S[2][k][0]; if (!M.base) M.base = M.steps; M.steps = M.base.slice(0, st.step + 1).concat(M.alt[id]);   // (from here on the mission is the way he chose; missions.js begin() puts the first steps back)
            T.next(); return true;
        }
        case 'ending': T.hooks.ending(S[1]); m.obj = ''; T.goal(false); T.next(); return true;
        case 'set': T.hooks.set(S[1], !!S[2]); T.next(); return true;
        case 'sky': T.hooks.sky(S[1], !!S[2]); T.next(); return true;
    }
    return false;
}
const SETN = ['ydoor', 'yopen', 'north'];                            // (the yard and the ship stay from mission to mission: main.js shipStep)
export function clear3() { trOn = false; HU.length = 0; for (const q of SF.list) boatOff(q); SF.list.length = 0; T.hooks.choiceClose(); for (const s of SETN) T.hooks.set(s, false); T.hooks.sky(''); for (const A of agents.list) if (A.on && A.deck) A.deck = null; }
