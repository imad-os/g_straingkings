// The player on foot (Phase 2, DESIGN.md 6): Rayan, in the third person. Controller: the left stick walks relative to the
// camera (pushed fully: a jog; B held: a sprint), the right stick turns the camera, which comes round behind him by itself
// after a moment. TV remote (Easy controls): ▲ walks ahead (held: breaks into a jog), ◀ ▶ turn him, ▼ turns him round; the
// camera follows behind. He walks on the surface the city draws (the street's height, kerbs, steps), stops at building walls
// and parked cars, and is drawn by the crowd's renderer with two clips blended: idle / walk / jog / sprint by his speed,
// in step with his feet. Nothing is allocated per step.
import { crowd, newPerson, dress, clipOf } from '../world/people.js';
import { world, heightAt, onStreet, BOX_W, HALF_L } from '../world/world.js';
import { rng } from '../engine/math.js';

const WALK = 1.35, JOG = 3.6, SPRINT = 6.6, R0 = 0.3;          // (0.6.5: a little quicker, nearer the clips' own strides)
// the clips' natural speed (m/s) and loop length (s): playing a clip at another speed makes the feet slide less than
// changing its rate would make them look hurried, so the blend follows the speed and the phase is shared
const LOCO = [['idle', 0], ['walk', WALK], ['jog', JOG], ['run', SPRINT]];

export const player = { on: false, P: null, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, speed: 0, want: 0, wantH: 0, phase: 0, idleT: 0,
    aimPose: false, hp: 100, armour: 0, calmT: 0, dead: false, hurtT: 0, camYaw: 0, camPitch: 0.18, camDist: 3.6, lookT: 9, eye: new Float32Array(3), look: new Float32Array(3), camInit: false, upT: 0, turnT: 0, act: null, actT: 0,
    knockT: 0, knockDur: 3.5 };   // knocked down (thrown off a bike): he falls, lies there, gets up (s left)

export function makePlayer() {
    const P = newPerson(), R = rng(1977);
    dress(P, R);
    // Rayan: a man in his thirties back from prison: dark jacket, dark jeans, white trainers, short dark hair, a beard
    const c = P.col; P.body = 0; P.scale = 1.0;
    const set = (k, r, g, b, a) => { c[k * 4] = r; c[k * 4 + 1] = g; c[k * 4 + 2] = b; c[k * 4 + 3] = a; };
    set(0, 196, 150, 118, Math.round((1.0 - 0.9) / 0.2 * 255));             // skin, scale 1.0
    set(1, 30, 30, 34, 1 | 8);                                              // a dark jacket, long sleeves, beard
    set(2, 36, 46, 70, 1);                                                  // dark jeans; hair style 1
    set(3, 232, 232, 228, 0);                                               // white trainers
    set(4, 20, 16, 14, 0);                                                  // dark hair
    set(5, 40, 40, 44, 0);
    P.on = false; P.stand = true; P.clip = clipOf('idle'); P.frame = 0; P.rate = 1;
    player.P = P;
    crowd.extra.push(P);
}

// put him at (x, z) facing heading h (on the nearest surface); the camera behind him
export function placePlayer(x, z, h) {
    player.x = x; player.z = z; player.h = player.wantH = h; player.y = surfY(x, z);
    player.vx = player.vz = player.speed = 0; player.camYaw = h; player.camPitch = 0.18; player.camInit = false;
    player.on = true; player.P.on = true; player.P.lean = 0; syncPerson(0);
}
export function hidePlayer() { player.on = false; if (player.P) player.P.on = false; }

// thrown to the ground (off a bike): the fall clip, a moment lying there, the clip backwards to get up; true while it plays
export function knockDown(sec) { player.knockT = player.knockDur = sec; player.speed = 0; }
export function stepKnock(dt) {
    if (player.knockT <= 0) return false;
    player.knockT -= dt;
    const T = player.knockDur - player.knockT, P = player.P, c = clipOf('die'), up = 1.2, fall = 1.1;
    player.act = 'down'; player.speed = 0; P.clip = c; P.w2 = 0;
    P.frame = T < fall ? Math.min(c.n - 1.01, T / fall * (c.n - 1)) : T < player.knockDur - up ? c.n - 1.01 : Math.max(0, (player.knockT / up) * (c.n - 1.01));
    syncPlayer(dt);
    if (player.knockT <= 0) player.act = null;
    return true;
}
// on a two-wheeler: drawn on its seat (the seated clip), turned and leaned with it; o: the bike's ground origin, R its axes
const RIDE = { scooter: [0.31, -0.2], moto: [0.33, -0.28] };              // his origin (the feet) above the ground, and back
export function rideSync(style, o, R, yaw, lean) {
    const P = player.P, s = RIDE[style], y = s[0], z = s[1], c = clipOf('drive');
    P.on = true; P.clip = c; P.frame = Math.min(12, c.n - 1); P.w2 = 0; P.lean = lean;
    P.x = P.rx = o[0] + R[3] * y + R[6] * z; P.y = o[1] + R[4] * y + R[7] * z; P.z = P.rz = o[2] + R[5] * y + R[8] * z; P.h = P.rh = yaw;
}

function surfY(x, z) { return room.on ? room.y : heightAt(x, z) + (onStreet(x, z, 0) ? 0 : 0.15); }
// inside a building (0.8.1, src/world/interior.js): its floor, its walls, its camera instead of the city's
export const room = { on: false, y: 0, collide: null, camera: null };

// one fixed step. Controller: (mx, mz) the left stick (x right, z up = ahead of the camera), sprint (B held), (cx, cy) the
// right stick. Remote: fwd (▲ held), turn (◀ ▶: +1 left), pad = a controller is in use
export function stepPlayer(dt, mx, mz, sprint, cx, cy, fwd, turn, pad) {
    if (!player.on) return;
    const p = player;
    // the camera: the right stick turns it; after a moment without it (always on the remote) it comes round behind him
    if (Math.abs(cx) > 0.01 || Math.abs(cy) > 0.01) { p.camYaw -= cx * dt * 2.6; p.camPitch = Math.max(-0.35, Math.min(0.75, p.camPitch + cy * dt * 1.6)); p.lookT = 0; }
    else p.lookT += dt;
    let ws = 0, wx = 0, wz = 0;
    if (pad && (mx * mx + mz * mz) > 0.0004) {                     // the stick (dead zone already applied): a direction from the camera, a speed from how far
        const m = Math.min(1, Math.sqrt(mx * mx + mz * mz)), cy2 = Math.cos(p.camYaw), sy2 = Math.sin(p.camYaw);
        wx = (sy2 * mz - cy2 * mx) / m; wz = (cy2 * mz + sy2 * mx) / m;
        // a gentle push walks (slower the gentler), past half way he jogs, all the way he jogs; the sprint button runs
        ws = sprint ? SPRINT : m < 0.55 ? WALK * Math.max(0.4, m / 0.55) : WALK + (JOG - WALK) * Math.min(1, (m - 0.55) / 0.35);
        p.wantH = Math.atan2(wx, wz);
    } else if (!pad) {                                              // the remote: turn on the spot or while walking, ▲ walks ahead
        if (turn) p.wantH += turn * dt * 2.4;
        if (fwd) { p.upT += dt; ws = p.upT > 1.2 ? JOG : WALK; } else p.upT = 0;
        wx = Math.sin(p.wantH); wz = Math.cos(p.wantH);
    }
    // turn toward where he goes (quicker when slow), then speed up / slow down
    let dh = p.wantH - p.h; dh -= Math.round(dh / 6.283185) * 6.283185;
    const tr = (p.speed < 2 ? 12 : p.speed > 5 ? 6.5 : 8.5) * dt; p.h += Math.max(-tr, Math.min(tr, dh));
    p.h -= Math.round(p.h / 6.283185) * 6.283185; p.wantH -= Math.round((p.wantH - p.h) / 6.283185) * 6.283185;
    const acc = ws > p.speed ? (p.speed < WALK ? 6 : 4.5) : 9;
    p.speed += Math.max(-acc * dt, Math.min(acc * dt, ws - p.speed));
    // he moves the way he faces (the turn above is quick), so the feet and the body agree
    const hx = Math.sin(p.h), hz = Math.cos(p.h);
    p.vx = hx * p.speed; p.vz = hz * p.speed;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (room.on) room.collide(p, R0); else collideBody(p, R0);
    const ty = surfY(p.x, p.z);
    p.y += (ty - p.y) * Math.min(1, dt * (ty > p.y ? 18 : 10));    // up a kerb quickly, down a little softer
    if (!pad && !fwd && p.lookT > 0) p.lookT = 9;                   // the remote: the camera always follows
    if (!pad) {
        let dy = p.h - p.camYaw; dy -= Math.round(dy / 6.283185) * 6.283185;
        p.camYaw += dy * Math.min(1, 3 * dt * Math.min(1, 0.25 + p.speed / 2));
        p.camPitch += (0.18 - p.camPitch) * Math.min(1, dt * 0.8);
    } else if (p.lookT > 1.5 && p.speed > 0.6) {
        // a controller: the camera drifts in behind him only while he walks away from it (as in most third-person games), never
        // while he walks across or toward it, so a sideways push walks a straight line instead of a circle; standing still it stays
        let dy = p.h - p.camYaw; dy -= Math.round(dy / 6.283185) * 6.283185;
        const ahead = Math.cos(dy);
        if (ahead > 0.4) { p.camYaw += dy * Math.min(1, dt * 0.9 * (ahead - 0.4) / 0.6 * Math.min(1, p.speed / 3)); p.camPitch += (0.18 - p.camPitch) * Math.min(1, dt * 0.5); }
    }
    syncPerson(dt);
}

// walls and parked cars: a circle of radius rad pushed out of every building near o (o.x, o.z: him, an officer, a gang member)
export function collideBody(p, rad) {
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c], ddx = ch.cx - p.x, ddz = ch.cz - p.z;
        if (ddx * ddx + ddz * ddz > 60 * 60) continue;
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const q = lots[l].p, n = q.length;
            let inside = false, best = 1e9, nx = 0, nz = 0;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                const ax = q[j], az = q[j + 1], ex = q[i] - ax, ez = q[i + 1] - az, l2 = ex * ex + ez * ez || 1e-9;
                if ((q[i + 1] > p.z) !== (az > p.z) && p.x < (ax - q[i]) * (p.z - q[i + 1]) / (az - q[i + 1]) + q[i]) inside = !inside;
                const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / l2)), qx = ax + ex * t - p.x, qz = az + ez * t - p.z, d = Math.sqrt(qx * qx + qz * qz);
                if (d < best) { best = d; nx = qx / (d || 1); nz = qz / (d || 1); }
            }
            if (inside) { p.x += nx * (best + rad); p.z += nz * (best + rad); }
            else if (best < rad) { p.x -= nx * (rad - best); p.z -= nz * (rad - best); }
        }
    }
    const W = world.cars; if (!W) return;
    boxes(p, W.parked, rad); boxes(p, W.left, rad); boxes(p, W.police, rad);
}
// cars standing still (parked, left, police): each a box 1.84 x 4.2; o pushed out of it
function boxes(p, P, rad) {
    for (let i = 0; i < P.length; i++) {
        const o = P[i], dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > 49) continue;   // (7 m: a bus's end)
        // the car as a box 1.84 x 4.2 in its own frame (across = (oz, -ox), along = (ox, oz)): him pushed out of it
        const ox = Math.sin(o.h), oz = Math.cos(o.h), rx = -dx, rz = -dz;
        const lx = rx * oz - rz * ox, lz = rx * ox + rz * oz, HX = BOX_W[o.si], HZ = HALF_L[o.si] + 0.05;   // (its size: a bike, a car, a bus)
        let mx = 0, mz = 0;
        if (Math.abs(lx) < HX && Math.abs(lz) < HZ) {                         // inside: out through the nearest side
            const px = HX - Math.abs(lx), pz = HZ - Math.abs(lz);
            if (px < pz) mx = Math.sign(lx || 1) * (px + rad); else mz = Math.sign(lz || 1) * (pz + rad);
        } else {
            const cx = Math.max(-HX, Math.min(HX, lx)), cz = Math.max(-HZ, Math.min(HZ, lz)), ex = lx - cx, ez = lz - cz, d = Math.sqrt(ex * ex + ez * ez);
            if (d >= rad) continue;
            mx = ex / d * (rad - d); mz = ez / d * (rad - d);
        }
        p.x += oz * mx + ox * mz; p.z += -ox * mx + oz * mz;
    }
}

function clipSpeed(c) { const s = c.speed; return s && s.length ? s[0] : 0; }
// the animation: two locomotion clips blended by his speed, sharing one phase (the feet stay in step); idle on its own
export function syncPlayer(dt) { const p = player; p.y += (surfY(p.x, p.z) - p.y) * Math.min(1, dt * 12); syncPerson(dt); }
function syncPerson(dt) {
    const p = player, P = p.P, v = p.speed;
    P.x = P.rx = p.x; P.y = p.y; P.z = P.rz = p.z; P.h = P.rh = p.h;
    if (p.act) return;                                              // an action clip (an attack, getting in) plays itself
    if (p.aimPose && v < 0.4) { const c = clipOf('aim'); P.clip = c; P.frame = Math.min(c.n - 1, 8); P.w2 = 0; return; }   // the gun up
    let a = 0; while (a < LOCO.length - 2 && v > LOCO[a + 1][1]) a++;
    const A = LOCO[a], B = LOCO[a + 1], w = Math.max(0, Math.min(1, (v - A[1]) / (B[1] - A[1])));
    const ca = clipOf(A[0]), cb = clipOf(B[0]);
    const durA = ca.dur, durB = cb.dur, dur = a === 0 ? durB : durA + (durB - durA) * w;
    // 0.6.5 (owner: "fix the running animation"): each clip played at its own rate whatever his speed, so at a jog (3.3 m/s) the
    // jog clip, made for a much faster stride, pumped his legs like a sprint and his feet slid. The rate now follows his speed
    // against the clip's own stride speed (people.json `speed`, measured from the planted foot), half way in proportion (the
    // clips' strides are long: fully in proportion they would look like slow motion), between 0.85 and 1.25
    const sa = a === 0 ? 0 : clipSpeed(ca), sb = clipSpeed(cb), ref = a === 0 ? sb : sa + (sb - sa) * w;
    const rate = ref > 0 && v > 0.05 ? Math.max(0.85, Math.min(1.25, Math.sqrt(v / ref))) : 1;
    p.phase = (p.phase + dt * rate / dur) % 1;
    p.idleT = (p.idleT + dt * 30) % clipOf('idle').n;
    P.clip = ca; P.frame = a === 0 ? p.idleT : p.phase * ca.n; P.clip2 = cb; P.frame2 = p.phase * cb.n; P.w2 = w;
    if (p.aimPose) { P.clip = w > 0.5 ? cb : ca; P.frame = p.phase * P.clip.n; P.clip2 = clipOf('aim'); P.frame2 = 8; P.w2 = 0.6; }   // walking with the gun up
}

// the third-person camera: over his right shoulder, never inside a building (pulled in front of the wall)
export function playerCamera(dt, eye, look) {
    const p = player, cp = Math.cos(p.camPitch), sp = Math.sin(p.camPitch), fx = Math.sin(p.camYaw), fz = Math.cos(p.camYaw);
    const tx = p.x - fz * 0.38, ty = p.y + 1.55, tz = p.z + fx * 0.38;          // the target: over the right shoulder
    let dist = p.camDist + Math.min(1.2, p.speed * 0.12);
    // pull in when a building stands between him and the camera
    for (let s = 0.5; s < dist && !room.on; s += 0.25) {
        const x = tx - fx * cp * s, y = ty + sp * s, z = tz - fz * cp * s;
        if (insideBuilding(x, y, z)) { dist = Math.max(0.6, s - 0.35); break; }
    }
    const ex = tx - fx * cp * dist, ey = ty + sp * dist, ez = tz - fz * cp * dist, E = p.eye;
    if (!p.camInit) { E[0] = ex; E[1] = ey; E[2] = ez; p.camInit = true; }
    else { const k = Math.min(1, dt * 14); E[0] += (ex - E[0]) * k; E[1] += (ey - E[1]) * k; E[2] += (ez - E[2]) * k; }
    if (room.on) room.camera(E, tx, tz);
    else { const g = heightAt(E[0], E[2]) + 0.4; if (E[1] < g) E[1] = g; }
    eye[0] = E[0]; eye[1] = E[1]; eye[2] = E[2];
    look[0] = tx + fx * cp * 6; look[1] = ty - sp * 1.5 + 0.1; look[2] = tz + fz * cp * 6;
}
function insideBuilding(x, y, z) {
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c], dx = ch.cx - x, dz = ch.cz - z;
        if (dx * dx + dz * dz > 50 * 50) continue;
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const L = lots[l], q = L.p, n = q.length;
            if (y > L.y + 5.3 + (L.n - 1) * 3.1) continue;                    // above its roof
            let inside = false;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) inside = !inside;
            if (inside) return true;
        }
    }
    return false;
}
