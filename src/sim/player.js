// The player on foot (Phase 2, DESIGN.md 6): Rayan, in the third person. Controller: the left stick walks relative to the
// camera (pushed fully: a jog; B held: a sprint), the right stick turns the camera, which comes round behind him by itself
// after a moment. TV remote (Easy controls): ▲ walks ahead (held: breaks into a jog), ◀ ▶ turn him, ▼ turns him round; the
// camera follows behind. He walks on the surface the city draws (the street's height, kerbs, steps), stops at building walls
// and parked cars, and is drawn by the crowd's renderer with two clips blended: idle / walk / jog / sprint by his speed,
// in step with his feet. Nothing is allocated per step.
import { hullPush, hullTop } from './boat.js';
import { crowd, newPerson, dress, clipOf } from '../world/people.js';
import { applyOutfit } from './clothes.js';
import { world, heightAt, onStreet, BOX_W, HALF_L, IBQ, insideBuildingQ, footAt, pushLots, pushPosts, openSea } from '../world/world.js';
import { rng } from '../engine/math.js';
import { ctl } from '../controls.js';
import { focus } from './focus.js';

const WALK = 1.35, JOG = 3.6, SPRINT = 6.6, AIM_RUN = 2.5, R0 = 0.3;          // (0.6.5: a little quicker, nearer the clips' own strides)
// the clips' natural speed (m/s) and loop length (s): playing a clip at another speed makes the feet slide less than
// changing its rate would make them look hurried, so the blend follows the speed and the phase is shared
const LOCO = [['idle', 0], ['walk', WALK], ['jog', JOG], ['run', SPRINT]];

export const player = { on: false, touch: false, strike: false, strikeV: 0, P: null, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, speed: 0, want: 0, wantH: 0, phase: 0, idleT: 0,
    aimPose: false, aimCam: false, aimK: 0, assist: false, over: false, back: false, air: false, vy: 0, airT: 0, landT: 0, hp: 100, armour: 0, calmT: 0, dead: false, hurtT: 0, camBlend: 0, camYaw: 0, camPitch: 0.18, camDist: 3.6, lookT: 9, eye: new Float32Array(3), look: new Float32Array(3), camInit: false, upT: 0, turnT: 0, act: null, actT: 0,
    swim: false, swimPh: 0, swimK: 0,                                   // (0.25.0) in the water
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
    P.on = false; P.hero = true; P.stand = true; P.clip = clipOf('idle'); P.frame = 0; P.rate = 1;
    player.P = P;
    crowd.extra.push(P);
    applyOutfit(P);                                                         // (0.16.27 what he wears: src/sim/clothes.js)
}

// put him at (x, z) facing heading h (on the nearest surface); the camera behind him
export function placePlayer(x, z, h) {
    player.x = x; player.z = z; player.h = player.wantH = h; player.y = surfY(x, z); player.swim = false;
    if (!room.on && openSea(x, z)) { player.swim = true; player.y = swimY(0); }
    player.vx = player.vz = player.speed = 0; player.camYaw = h; player.camPitch = 0.18; player.camInit = false; player.air = false; player.vy = 0; player.landT = 0;
    player.on = true; player.P.on = true; player.P.lean = 0; syncPerson(0);
}
export function hidePlayer() { player.on = false; if (player.P) player.P.on = false; }

// thrown to the ground (off a bike): the fall clip, a moment lying there, the clip backwards to get up; true while it plays
export function knockDown(sec) { player.knockT = player.knockDur = sec; player.speed = 0; }
export function stepKnock(dt) {
    if (player.knockT <= 0) return false;
    player.knockT -= dt;
    const T = player.knockDur - player.knockT, P = player.P, KB = clipOf('knockback'), GU = clipOf('getUp');
    player.act = 'down'; player.speed = 0; P.w2 = 0;
    if (KB && GU) {                                                 // (Stage 2) the library's knockback, then its getting up
        const fall = KB.n / 30, up = Math.min(GU.n / 30 * 0.9, player.knockDur - fall);
        if (T < fall) { P.clip = KB; P.frame = Math.min(KB.n - 1, T * 30); }
        else if (player.knockT > up) { P.clip = KB; P.frame = KB.n - 1; }
        else { P.clip = GU; P.frame = Math.min(GU.n - 1, (1 - player.knockT / up) * (GU.n - 1)); }
    } else {
        const c = clipOf('die'), up = 1.2, fall = 1.1; P.clip = c;
        P.frame = T < fall ? Math.min(c.n - 1.01, T / fall * (c.n - 1)) : T < player.knockDur - up ? c.n - 1.01 : Math.max(0, (player.knockT / up) * (c.n - 1.01));
    }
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

function surfY(x, z) { return room.on ? room.y : footAt(x, z); }   // (0.16.24: the ground as drawn)
// a jump (0.8.2, owner: "there is no jump"): X by default (Settings > Controls); up about 0.9 m, the speed he had carried on
// (a little steering in the air), the clips: the take-off, in the air, the landing
export function jump() {
    const p = player;
    if (!p.on || p.air || p.swim || p.landT > 0.12 || p.act || p.dead || p.knockT > 0) return false;
    p.air = true; p.vy = 4.3 + Math.min(0.6, p.speed * 0.08); p.airT = 0; return true;
}
// inside a building (0.8.1, src/world/interior.js): its floor, its walls, its camera instead of the city's
export const room = { on: false, y: 0, collide: null, camera: null };

// one fixed step. Controller: (mx, mz) the left stick (x right, z up = ahead of the camera), sprint (B held), (cx, cy) the
// right stick. Remote: fwd (▲ held), turn (◀ ▶: +1 left), pad = a controller is in use
// the right stick turns the camera / the aim; the over-the-shoulder blend
function lookStep(dt, cx, cy, ak) {
    const p = player;
    if (Math.abs(cx) > 0.01 || Math.abs(cy) > 0.01) { p.camYaw -= cx * dt * 2.6 * ak; p.camPitch = Math.max(p.aimCam ? -0.7 : -0.35, Math.min(p.aimCam ? 0.6 : 0.75, p.camPitch + cy * dt * 1.6 * ak)); p.lookT = 0; }
    else p.lookT += dt;
    p.aimK += ((p.aimCam ? 1 : 0) - p.aimK) * Math.min(1, dt * 9);
}
// 0.38.0 a finger dragged on the picture (src/touch.js): the camera turned straight away, in radians (finger right = look right,
// finger up = look up), and it stays where it is put (no drift in behind him while touch is the input)
export function lookBy(dyaw, dpitch) {
    const p = player; if (!p.on) return;
    p.camYaw -= dyaw; p.camPitch = Math.max(p.aimCam ? -0.7 : -0.35, Math.min(p.aimCam ? 0.6 : 0.75, p.camPitch + dpitch)); p.lookT = 0;
}
// (0.9.7, owner: "in Focus the aiming became slow motion too") in Focus the world steps slowly (a third as many game steps),
// so his look and aim move here, once per drawn frame with the real time, and the camera follows each frame (main.js)
export function lookFrame(dt, cx, cy) {
    const p = player; if (!p.on) return;
    lookStep(dt, cx, cy, p.aimCam ? (p.assist ? 0.62 - 0.02 * ctl.assist : 0.62) : 1);
    if (p.aimCam) { p.h = p.camYaw; p.wantH = p.camYaw; }
}
// swimming: how deep his feet are (upright treading: his shoulders at the surface; lying in the stroke: higher)
const CLIMB = 3.8;
function seaY() { return world.I ? world.I.seaY : -57.6; }
function swimY(k) { return seaY() - 1.42 + 0.34 * k; }
function swimCam(dt, pad) {                                         // the remote: the camera follows him round
    const p = player; if (pad) return;
    let dy = p.h - p.camYaw; dy -= Math.round(dy / 6.283185) * 6.283185;
    p.camYaw += dy * Math.min(1, 2 * dt); p.camPitch += (0.25 - p.camPitch) * Math.min(1, dt * 0.8);
}
export function stepPlayer(dt, mx, mz, sprint, cx, cy, fwd, turn, pad) {
    if (!player.on) return;
    const p = player;
    // the camera: the right stick turns it; after a moment without it (always on the remote) it comes round behind him
    // aiming a gun with a controller (0.8.2, owner: "the aim is not really aiming; make it right like real games"): the right
    // stick moves the aim itself (slower, slower still over a target: the aim's friction), he faces where it points and walks
    // without turning (strafing); the camera is over his shoulder, the crosshair in the middle of the screen
    // (the aim's friction grows with Settings > Controls > Aim assist, 0 = none)
    const ak = p.aimCam ? (p.assist ? 0.62 - 0.02 * ctl.assist : 0.62) : 1;
    if (focus.scale > 0.999) lookStep(dt, cx, cy, ak);               // (0.9.7: in Focus, lookFrame turns it each drawn frame, in real time)
    let ws = 0, wx = 0, wz = 0;
    if (pad && (mx * mx + mz * mz) > 0.0004) {                     // the stick (dead zone already applied): a direction from the camera, a speed from how far
        const m = Math.min(1, Math.sqrt(mx * mx + mz * mz)), cy2 = Math.cos(p.camYaw), sy2 = Math.sin(p.camYaw);
        wx = (sy2 * mz - cy2 * mx) / m; wz = (cy2 * mz + sy2 * mx) / m;
        // a gentle push walks (slower the gentler), past half way he jogs, all the way he jogs; the sprint button runs
        ws = sprint ? SPRINT : m < 0.55 ? WALK * Math.max(0.4, m / 0.55) : WALK + (JOG - WALK) * Math.min(1, (m - 0.55) / 0.35);
        p.wantH = Math.atan2(wx, wz);
        // aiming (owner 2026-11-30: "I can walk or slow run while aiming, but not the fast run"): a walk, a light run at full push,
        // slower backwards; never the sprint; he keeps facing the aim whichever way he goes
        if (p.aimCam) { const back = (wx * Math.sin(p.camYaw) + wz * Math.cos(p.camYaw)) < -0.35; p.back = back; ws = Math.min(m < 0.55 ? WALK * Math.max(0.4, m / 0.55) : WALK + (AIM_RUN - WALK) * Math.min(1, (m - 0.55) / 0.35), back ? WALK * 1.15 : AIM_RUN); }
        else p.back = false;
    } else if (!pad) {                                              // the remote: turn on the spot or while walking, ▲ walks ahead
        if (turn) p.wantH += turn * dt * 2.4;
        if (fwd) { p.upT += dt; ws = p.upT > 1.2 ? JOG : WALK; } else p.upT = 0;
        wx = Math.sin(p.wantH); wz = Math.cos(p.wantH);
    }
    // turn toward where he goes (quicker when slow), then speed up / slow down
    let dh = p.wantH - p.h; dh -= Math.round(dh / 6.283185) * 6.283185;
    const tr = (p.speed < 2 ? 12 : p.speed > 5 ? 6.5 : 8.5) * dt; p.h += Math.max(-tr, Math.min(tr, dh));
    p.h -= Math.round(p.h / 6.283185) * 6.283185; p.wantH -= Math.round((p.wantH - p.h) / 6.283185) * 6.283185;
    // (0.9.7, owner: "when I hit he goes forward a lot and misses"): a punch, a swing, a stab plants his feet: he stops at once,
    // only a short step in (a little more when the one he strikes is just out of reach)
    if (p.strike) ws = Math.min(ws, p.strikeV);
    if (p.swim) ws = ws > 0 ? (sprint ? 2.8 : Math.min(1.9, ws)) : 0;
    const acc = p.swim ? 2.5 : (p.strike ? 22 : ws > p.speed ? (p.speed < WALK ? 6 : 4.5) : 9) * (p.air ? 0.15 : 1);   // (in the air: hardly any)
    p.speed += Math.max(-acc * dt, Math.min(acc * dt, ws - p.speed));
    // he moves the way he faces (the turn above is quick), so the feet and the body agree; aiming: he faces the aim and moves
    // the way the stick points
    if (p.aimCam && pad) { p.h = p.camYaw; p.wantH = p.camYaw; }
    const hx = p.aimCam && pad && ws > 0 ? wx : Math.sin(p.h), hz = p.aimCam && pad && ws > 0 ? wz : Math.cos(p.h);
    p.vx = hx * p.speed; p.vz = hz * p.speed;
    const ox0 = p.x, oz0 = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (room.on) room.collide(p, R0); else collideBody(p, R0);
    // (0.25.0) the water: where the sea is what is drawn he swims; he climbs out onto a shore or a quay no higher than CLIMB
    const wet = !room.on && openSea(p.x, p.z);
    if (p.swim) {
        if (!wet && surfY(p.x, p.z) - seaY() < CLIMB) { p.swim = false; p.y = surfY(p.x, p.z); p.speed = Math.min(p.speed, 1.2); }
        else {
            if (!wet) { p.x = ox0; p.z = oz0; p.speed = 0; }             // a cliff, a high wall: not up there
            hullPush(p);
            p.swimK += ((p.speed > 0.5 ? 1 : 0) - p.swimK) * Math.min(1, dt * 3);
            p.swimPh = (p.swimPh + dt * (0.5 + p.speed * 0.28)) % 1;
            p.y += (swimY(p.swimK) - p.y) * Math.min(1, dt * 5);
            p.air = false; p.vy = 0; p.landT = 0;
        }
    } else if (wet && !p.air) {
        if (p.y > seaY() + 0.3) { p.air = true; p.vy = 0; p.airT = 0.3; }   // off the quay's edge: he drops in
        else { p.swim = true; p.swimK = 0; }
    }
    if (p.swim) { if (!pad && !fwd && p.lookT > 0) p.lookT = 9; swimCam(dt, pad); syncPerson(dt); return; }
    const ty = wet ? swimY(0) : surfY(p.x, p.z);
    if (p.landT > 0) p.landT -= dt;
    if (p.air) {                                                    // up and down under gravity, landing on whatever is below
        p.airT += dt; p.vy -= 13 * dt; p.y += p.vy * dt;
        if (p.y <= ty && p.vy < 0) { p.y = ty; p.air = false; p.vy = 0; p.landT = 0.32; p.speed *= 0.7; if (wet) { p.swim = true; p.swimK = 0; p.landT = 0; } }
    } else p.y += (ty - p.y) * Math.min(1, dt * (ty > p.y ? 18 : 10));    // up a kerb quickly, down a little softer
    if (!pad && !fwd && p.lookT > 0) p.lookT = 9;                   // the remote: the camera always follows
    if (!pad) {
        let dy = p.h - p.camYaw; dy -= Math.round(dy / 6.283185) * 6.283185;
        p.camYaw += dy * Math.min(1, 3 * dt * Math.min(1, 0.25 + p.speed / 2));
        p.camPitch += (0.18 - p.camPitch) * Math.min(1, dt * 0.8);
    } else if (!p.touch && p.lookT > 1.5 && p.speed > 0.6) {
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
            const Lt = lots[l];
            if (p.x < Lt.x0 - rad || p.x > Lt.x1 + rad || p.z < Lt.z0 - rad || p.z > Lt.z1 + rad) continue;   // (0.9.4: its box first: most are far)
            const q = Lt.p, n = q.length;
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
    // the parked cars: those of the tile he is on, and of the next ones when he is within 7 m of their edge (0.9.4: not every
    // parked car in the city for each person each step)
    const T = world.T, ti = Math.floor((p.x - world.bx) / T), tj = Math.floor((p.z - world.bz) / T), fx = p.x - world.bx - ti * T, fz = p.z - world.bz - tj * T;
    const di = fx < 7 ? -1 : fx > T - 7 ? 1 : 0, dj = fz < 7 ? -1 : fz > T - 7 ? 1 : 0;
    for (let a = 0; a <= (di ? 1 : 0); a++) for (let b = 0; b <= (dj ? 1 : 0); b++) {
        const t = world.tiles.get((ti + a * di) * 1000 + tj + b * dj); if (t && t.parked.length) boxes(p, t.parked, rad);
    }
    boxes(p, W.left, rad); boxes(p, W.police, rad);
}
// (0.24.0, owner 2026-12-05: "NPCs can't be overlapped by cars or anything: why do they go through cars and walls?") people are
// kept out of the cars on the move too, and of his own car while it all but stands (moving faster, it hits them:
// src/sim/ragdoll.js). No allocation.
export function collideTraffic(p, rad) {
    const W = world.cars; if (W) boxes(p, W.moving, rad);
    const C = world.pcar; if (!C.on || C.speed > 0.8) return;
    const rx = p.x - C.x, rz = p.z - C.z; if (rx * rx + rz * rz > 49) return;
    const fx = C.fx, fz = C.fz, lx = rx * fz - rz * fx, lz = rx * fx + rz * fz, HX = C.hw, HZ = C.hl + 0.05;
    let mx = 0, mz = 0;
    if (Math.abs(lx) < HX && Math.abs(lz) < HZ) { const a = HX - Math.abs(lx), b = HZ - Math.abs(lz); if (a < b) mx = (lx < 0 ? -1 : 1) * (a + rad); else mz = (lz < 0 ? -1 : 1) * (b + rad); }
    else { const ex = lx - Math.max(-HX, Math.min(HX, lx)), ez = lz - Math.max(-HZ, Math.min(HZ, lz)), d = Math.sqrt(ex * ex + ez * ez); if (d >= rad) return; mx = ex / d * (rad - d); mz = ez / d * (rad - d); }
    p.x += fz * mx + fx * mz; p.z += -fx * mx + fz * mz;
}
// the street's people (src/world/people.js asks through world.solid): out of the walls near them, the standing cars, the moving
const Q = { x: 0, z: 0 };
function solidPerson(P, target) {
    Q.x = target ? P.x + P.ox : P.rx; Q.z = target ? P.z + P.oz : P.rz;
    const x = Q.x, z = Q.z;
    pushLots(Q, 0.28); pushPosts(Q, 0.25); const W = world.cars;
    if (W) {
        const T = world.T, ti = Math.floor((Q.x - world.bx) / T), tj = Math.floor((Q.z - world.bz) / T), fx = Q.x - world.bx - ti * T, fz = Q.z - world.bz - tj * T;
        const di = fx < 7 ? -1 : fx > T - 7 ? 1 : 0, dj = fz < 7 ? -1 : fz > T - 7 ? 1 : 0;
        for (let a = 0; a <= (di ? 1 : 0); a++) for (let b = 0; b <= (dj ? 1 : 0); b++) { const t = world.tiles.get((ti + a * di) * 1000 + tj + b * dj); if (t && t.parked.length) boxes(Q, t.parked, 0.28); }
        boxes(Q, W.left, 0.28); boxes(Q, W.police, 0.28);
    }
    collideTraffic(Q, 0.28);
    if (Q.x === x && Q.z === z) return;
    if (target) { P.ox += Q.x - x; P.oz += Q.z - z; } else { P.rx = Q.x; P.rz = Q.z; }
}
world.solid = solidPerson;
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
export function syncPlayer(dt) { const p = player; if (!p.air) p.y += (surfY(p.x, p.z) - p.y) * Math.min(1, dt * 12); syncPerson(dt); }
function footFrame(c, body, ph) { const f = c.foot ? c.foot[body] || 0 : 0; let u = ph + f; if (u >= 1) u -= 1; return u * c.n; }
function syncPerson(dt) {
    const p = player, P = p.P, v = p.speed;
    P.x = P.rx = p.x; P.y = p.y; P.z = P.rz = p.z; P.h = P.rh = p.h; P.gy = p.air ? surfY(p.x, p.z) : -1e9;   // (0.9.7: in the air his shadow stays on the ground)
    if (p.act) return;                                              // an action clip (an attack, getting in) plays itself
    if (p.swim) { P.clip = clipOf('idle'); P.frame = p.idleT; P.w2 = 0; P.gy = -1e9; p.idleT = (p.idleT + dt * 30) % P.clip.n; return; }   // (the stroke: src/sim/fight/pose.js buildSwim)
    if (p.air || p.landT > 0) {                                     // jumping: the take-off, the air, the landing
        const c = p.air ? (p.airT < 0.25 ? clipOf('jumpStart') : clipOf('jumpLoop')) : clipOf('jumpLand');
        P.clip = c; P.w2 = 0;
        P.frame = p.air ? (p.airT < 0.25 ? Math.min(c.n - 1, (p.airT / 0.25) * (c.n - 1)) : ((p.airT - 0.25) * 30) % (c.n - 1)) : Math.min(c.n - 1, (1 - p.landT / 0.32) * (c.n - 1));
        return;
    }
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
    p.phase = (p.phase + (p.back && p.aimCam ? 1 - dt * rate / dur : dt * rate / dur)) % 1;   // (aiming, going backwards: the steps backwards)
    p.idleT = (p.idleT + dt * 30) % clipOf('idle').n;
    // (0.16.2, owner: "sprinting and turning, sometimes not smooth, like shaking") the clips plant the left foot at different
    // points of their cycles (people.json `foot`: the jog at 18 %, the run at 5 %): blended as they were, speeding up or slowing
    // down mixed legs out of step. Each clip is now read from its own left-foot plant: phase 0 = the left foot down in all of them
    P.clip = ca; P.frame = a === 0 ? p.idleT : footFrame(ca, P.body, p.phase); P.clip2 = cb; P.frame2 = footFrame(cb, P.body, p.phase); P.w2 = w;
    if (p.aimPose) { P.clip = w > 0.5 ? cb : ca; P.frame = footFrame(P.clip, P.body, p.phase); P.clip2 = clipOf('aim'); P.frame2 = 8; P.w2 = 0.6; }   // walking with the gun up
}

// out of a vehicle (0.8.6, owner: "getting out, the whole world re-renders"): the foot camera starts where the car's camera is
// and keeps its heading, then glides behind him, instead of a cut to a new view (a sideways one: he stands by the door)
export function camFrom(eye, look) {
    const p = player;
    p.camYaw = Math.atan2(look[0] - eye[0], look[2] - eye[2]); p.camPitch = 0.18;
    p.eye[0] = eye[0]; p.eye[1] = eye[1]; p.eye[2] = eye[2]; p.camInit = true; p.camBlend = 1.2;
}
// the third-person camera: over his right shoulder, never inside a building (pulled in front of the wall)
export function playerCamera(dt, eye, look) {
    const p = player, k = Math.max(p.aimK, (p.phoneK || 0) * 0.75), cp = Math.cos(p.camPitch), sp = Math.sin(p.camPitch), fx = Math.sin(p.camYaw), fz = Math.cos(p.camYaw);   // (0.12.0: his phone out: over the shoulder as when aiming, to see it in his hand)
    // the target: over the right shoulder (aiming: further out, a little higher, the camera closer)
    let sh = 0.38 + 0.24 * k;
    BQ[0] = p.x; BQ[2] = p.z; gatherCars();
    BQ[0] = p.x - fz * sh; BQ[1] = p.y + 1.55; BQ[2] = p.z + fx * sh; if (blocked()) sh = 0;   // (a wall at his right shoulder: straight behind him)
    const tx = p.x - fz * sh, ty = p.y + 1.55 + 0.08 * k - 0.12 * (p.phoneK || 0), tz = p.z + fx * sh;
    let dist = (p.camDist + Math.min(1.2, p.speed * 0.12)) * (1 - k) + 1.75 * k;
    // (0.8.2, owner: "near a car or a wall the camera gets inside it") pulled in before anything between him and it: the
    // buildings and the cars round him, tested along the line and to either side of it (the screen's width near the camera)
    const want = dist;
    for (let s = 0.3; s < want; s += 0.2) {
        const x = tx - fx * cp * s, y = ty + sp * s, z = tz - fz * cp * s;
        BQ[0] = x; BQ[1] = y; BQ[2] = z; let hit = blocked();
        if (!hit) { BQ[0] = x - fz * 0.24; BQ[2] = z + fx * 0.24; hit = blocked(); }
        if (!hit) { BQ[0] = x + fz * 0.24; BQ[2] = z - fx * 0.24; hit = blocked(); }
        if (hit) { dist = Math.max(0, s - 0.3); break; }
    }
    // (0.13.1, owner: "the camera goes inside the character") a wall close behind him: the camera rises over his shoulder and
    // looks down at him rather than coming into his back (at most ~1 m up)
    let lift = dist < 1.15 ? (1.15 - dist) * 1.1 : 0;
    let ex = tx - fx * cp * dist, ey = ty + sp * dist + lift, ez = tz - fz * cp * dist;
    if (dist < 0.7) {                                                  // the wall right behind him: to his side along it (right, then left), looking past him
        for (const sd of SIDES) {
            const rx = -fz * sd, rz = fx * sd, x = p.x + rx * 1.35 - fx * 0.15, z = p.z + rz * 1.35 - fz * 0.15, y = p.y + 1.85;
            BQ[0] = x; BQ[1] = y; BQ[2] = z; if (blocked()) continue;
            BQ[0] = p.x + rx * 0.7; BQ[2] = p.z + rz * 0.7; if (blocked()) continue;
            ex = x; ey = y; ez = z; lift = -1; dist = 1.35; break;   // (lift -1: the side view, looked past him below)
        }
    }
    const E = p.eye;
    if (!p.camInit) { E[0] = ex; E[1] = ey; E[2] = ez; p.camInit = true; }
    else if (p.camBlend > 0) {                                        // just out of a vehicle: glide from the car's camera (0.8.6)
        p.camBlend -= dt; const kk = Math.min(1, dt * 3.2);
        E[0] += (ex - E[0]) * kk; E[1] += (ey - E[1]) * kk; E[2] += (ez - E[2]) * kk;
    } else {
        const cd = Math.sqrt((E[0] - tx) * (E[0] - tx) + (E[2] - tz) * (E[2] - tz)), kk = dist < cd - 0.05 ? 1 : Math.min(1, dt * 14);   // (in at once, out smoothly)
        E[0] += (ex - E[0]) * kk; E[1] += (ey - E[1]) * kk; E[2] += (ez - E[2]) * kk;
    }
    if (room.on) room.camera(E, tx, tz);
    else { const g = heightAt(E[0], E[2]) + 0.4; if (E[1] < g) E[1] = g; }
    eye[0] = E[0]; eye[1] = p.swim ? Math.max(E[1], seaY() + 0.6, hullTop(E[0], E[2])) : E[1]; eye[2] = E[2];   // (swimming: never under the water)
    { const hx = E[0] - p.x, hy = E[1] - p.y - 1.55, hz = E[2] - p.z; p.P.hideCam = hx * hx + hy * hy + hz * hz < 0.62 * 0.62; }   // (still that close: not drawn, src/world/people.js)
    // where it looks: ahead of him (aiming: straight along the aim, so the middle of the screen is where the shot goes)
    const lf = Math.max(0, lift), la = lift < 0 ? 0.9 : 6 - lf * 3.2, lx = (lift < 0 ? p.x : tx) + fx * cp * la, ly = ty - sp * 1.5 + 0.1 - lf * 0.6 - (lift < 0 ? 0.25 : 0), lz = (lift < 0 ? p.z : tz) + fz * cp * la;   // (lifted: looking down nearer; from his side: a little ahead of him: he stays in sight)
    const ax = E[0] + fx * cp * 30, ay = E[1] - sp * 30, az = E[2] + fz * cp * 30;
    look[0] = lx + (ax - lx) * k; look[1] = ly + (ay - ly) * k; look[2] = lz + (az - lz) * k;
}
const SIDES = [1, -1];                                             // (his right, then his left: 0.13.1)
// is the point inside something solid: a building (its lot below the roof) or, near him, a car / a van / a bus
// (numbers through BQ, not arguments: called ~200 times a frame, each number argument would be boxed). The cars near him are
// read from their records every sixth step only and copied into NB (x, z, sin h, cos h, half length, half width, top): reading
// numbers from records of many shapes boxes each one (garbage), the probes then read only the typed array
const NB = new Float32Array(24 * 7); let nearN = 0, nearT = 0, parkN = 0, parkT = 0, parkX = 1e9, parkZ = 1e9;
const BQ = new Float64Array(3);
function gatherCars() {
    if (room.on) { nearN = 0; nearT = 0; parkX = 1e9; return; }    // (0.11.0: in a room under the street, the street's cars 40 m up are not in the way)
    if (nearT-- > 0) return;
    nearT = 5; const C = world.cars; if (!C) { nearN = 0; return; }
    // the parked and left cars (hundreds of records): again only once he has gone 3 m, or each second; then traffic and police
    const mx = BQ[0] - parkX, mz = BQ[2] - parkZ;
    if (mx * mx + mz * mz > 9 || (parkT -= 6) <= 0) { nearN = 0; gather(C.parked); gather(C.left); parkN = nearN; parkX = BQ[0]; parkZ = BQ[2]; parkT = 60; }
    nearN = parkN; gather(C.moving); gather(C.police);
}
function gather(L) {
    const x = BQ[0], z = BQ[2];
    for (let i = 0; i < L.length && nearN < 24; i++) {
        const c = L[i], dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz > 225 || typeof c.y !== 'number') continue;
        const si = c.si, o = nearN++ * 7;
        NB[o] = c.x; NB[o + 1] = c.z; NB[o + 2] = Math.sin(c.h); NB[o + 3] = Math.cos(c.h); NB[o + 4] = HALF_L[si] + 0.2; NB[o + 5] = BOX_W[si] + 0.25;
        NB[o + 6] = c.y + (si === 8 || si === 11 ? 3.4 : si === 12 ? 3.0 : si === 2 || si === 6 || si === 7 ? 2.0 : si === 4 || si === 5 ? 1.3 : 1.6) + 0.15;
    }
}
function blocked() {
    const x = BQ[0], y = BQ[1], z = BQ[2];
    for (let i = 0; i < nearN; i++) {
        const o = i * 7, dx = x - NB[o], dz = z - NB[o + 1], sh = NB[o + 2], ch = NB[o + 3];
        if (Math.abs(dx * sh + dz * ch) < NB[o + 4] && Math.abs(dx * ch - dz * sh) < NB[o + 5] && y < NB[o + 6]) return true;
    }
    if (room.on) return false;
    IBQ[0] = x; IBQ[1] = y; IBQ[2] = z; return insideBuildingQ();
}
