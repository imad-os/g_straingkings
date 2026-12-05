// (0.22.0, owner 2026-12-04: "Salma never spawns from nowhere and never disappears, she must come and go like normal people,
// walking") how she gets about: she appears only where nobody is looking (behind a building, or behind the camera), walks the
// streets, lanes and steps to where she is going, and leaves on foot, taken away only once out of sight.
import { walkAgent, freeAgent, spawnAgent } from './agents.js';
import { walkRoute } from './route.js';
import { sightBlocked, nearestRoad, heightAt } from '../world/world.js';

let E = null;                                                  // env: eye() / look() the camera's place and the point it looks at
export function walkInit(env) { E = env; }
// could the player see someone standing at (x, z) now?
export function seen(x, z) {
    const e = E.eye(), l = E.look(), dx = x - e[0], dz = z - e[2], d = Math.hypot(dx, dz);
    if (d > 130) return false;
    const fx = l[0] - e[0], fz = l[2] - e[2], f = Math.hypot(fx, fz) || 1;
    if (d > 6 && (dx * fx + dz * fz) / (d * f) < 0.35) return false;          // (beside or behind the camera)
    const y = heightAt(x, z);
    return !sightBlocked(e[0], e[1], e[2], x, y + 1.5, z) || !sightBlocked(e[0], e[1], e[2], x, y + 0.9, z);
}
const R4 = new Float32Array(4), WAY = new Float32Array(512), SPOT = new Float32Array(2);
// a street spot about (x, z) that is out of sight and has a way there: into SPOT; false when none was found this time
export function hiddenSpot(x, z, near, far) {
    const a0 = Math.random() * 6.283;
    for (let i = 0; i < 28; i++) {
        const a = a0 + i * 2.4, r = near + (far - near) * ((i % 7) / 6);
        if (!nearestRoad(x + Math.sin(a) * r, z + Math.cos(a) * r, R4)) continue;
        const px = R4[0], pz = R4[2], d = Math.hypot(px - x, pz - z);
        if (d < near * 0.8 || d > far * 1.3 || seen(px, pz)) continue;
        const n = walkRoute(px, pz, x, z, WAY, 256, false); if (n < 2) continue;
        let len = 0; for (let k = 1; k < n; k++) len += Math.hypot(WAY[k * 2] - WAY[k * 2 - 2], WAY[k * 2 + 1] - WAY[k * 2 - 1]);
        if (len > far * 2.2) continue;                         // (a long way round: another spot)
        SPOT[0] = px; SPOT[1] = pz; return true;
    }
    return false;
}
export function spot() { return SPOT; }
// her way: kept per agent, along the streets; call each step, true once there
function wayOf(A) { return A.way || (A.way = { p: new Float32Array(256), n: 0, k: 0, x: 1e9, z: 1e9, t: 0, lx: 0, lz: 0 }); }
export function goTo(A, x, z, speed, dt) {
    const d = Math.hypot(A.x - x, A.z - z); if (d < 1) { A.mode = 4; return true; }
    const W = wayOf(A);
    // straight there when close and nothing between
    if (d < (W.n ? 5 : 12) && !sightBlocked(A.x, A.y + 1, A.z, x, heightAt(x, z) + 1, z)) { W.n = 0; W.x = 1e9; walkAgent(A, x, z, speed); return false; }
    W.t += dt;
    if (!W.n || Math.hypot(W.x - x, W.z - z) > 8 || W.t > 6) {
        const stuck = W.t > 6 && Math.hypot(A.x - W.lx, A.z - W.lz) < 1.5;
        if (!W.n || Math.hypot(W.x - x, W.z - z) > 8 || stuck) { W.n = walkRoute(A.x, A.z, x, z, W.p, 128, false); W.k = 0; W.x = x; W.z = z; }
        if (stuck && !seen(A.x, A.z) && W.n > 1) { const k = Math.min(1, W.n - 1); if (!seen(W.p[k * 2], W.p[k * 2 + 1])) { A.x = A.px = W.p[k * 2]; A.z = A.pz = W.p[k * 2 + 1]; W.k = k; } }
        W.t = 0; W.lx = A.x; W.lz = A.z;
    }
    while (W.k < W.n && Math.hypot(A.x - W.p[W.k * 2], A.z - W.p[W.k * 2 + 1]) < 1.4) W.k++;
    if (W.k < W.n) walkAgent(A, W.p[W.k * 2], W.p[W.k * 2 + 1], speed); else walkAgent(A, x, z, speed);
    return false;
}
export function newWay(A) { if (A.way) { A.way.n = 0; A.way.x = 1e9; A.way.t = 0; } }
// ---------------------------------------------------------------- going: she walks off and is taken only when out of sight
const GONE = [];
export function walkOff(A, fromX, fromZ) {
    if (!A || !A.on) return;
    A.ally = false; A.friend = true; A.tag = 'gfGo'; A.w = 0; A.talking = false; A.tgt = null; newWay(A);
    GONE.push({ A, x: 0, z: 0, t: 0, fx: fromX, fz: fromZ, set: false });
}
function aim(G) {                                             // somewhere along the streets, away from him
    const A = G.A, a = Math.atan2(A.x - G.fx, A.z - G.fz);
    for (let i = 0; i < 8; i++) {
        const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.6;
        if (nearestRoad(A.x + Math.sin(b) * 70, A.z + Math.cos(b) * 70, R4) && Math.hypot(R4[0] - G.fx, R4[2] - G.fz) > 35) { G.x = R4[0]; G.z = R4[2]; G.set = true; newWay(A); return; }
    }
    G.x = A.x + Math.sin(a) * 60; G.z = A.z + Math.cos(a) * 60; G.set = true;
}
export function goneStep(dt, px, pz) {
    for (let i = GONE.length - 1; i >= 0; i--) {
        const G = GONE[i], A = G.A;
        if (!A.on || A.tag !== 'gfGo') { GONE.splice(i, 1); continue; }
        G.t += dt;
        const d = Math.hypot(A.x - px, A.z - pz);
        if (d > 140 || (G.t > 3 && d > 14 && !seen(A.x, A.z))) { freeAgent(A); GONE.splice(i, 1); continue; }
        if (!G.set) aim(G);
        if (goTo(A, G.x, G.z, 1.45, dt)) { G.fx = px; G.fz = pz; G.set = false; }
    }
}
export function goneCount() { return GONE.length; }
export function goneClear() { for (const G of GONE) if (G.A.on && G.A.tag === 'gfGo') freeAgent(G.A); GONE.length = 0; }
