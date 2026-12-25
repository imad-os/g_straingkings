// The player on foot (Phase 2, DESIGN.md 6): Rayan, in the third person. Controller: the left stick walks relative to the
// camera (pushed fully: a jog; B held: a sprint), the right stick turns the camera, which comes round behind him by itself
// after a moment. TV remote (Easy controls): ▲ walks ahead (held: breaks into a jog), ◀ ▶ turn him, ▼ turns him round; the
// camera follows behind. He walks on the surface the city draws (the street's height, kerbs, steps), stops at building walls
// and parked cars, and is drawn by the crowd's renderer with two clips blended: idle / walk / jog / sprint by his speed,
// in step with his feet. Nothing is allocated per step.
import { hullPush, hullTop } from './boat.js';
import { crowd, newPerson, dress, clipOf, footFrame, gaitOf, GAIT } from '../world/people.js';
import { applyOutfit } from './clothes.js';
import { world, BOX_W, HALF_L, IBQ, insideBuildingQ, footAt, GQ, groundV, pushLots, pushPosts, openSea } from '../world/world.js';
import { ship, toWorld, SPOT, DECK } from '../world/ship.js';
import { rng } from '../engine/math.js';
import { ctl } from '../controls.js';
import { focus } from './focus.js';

const WALK = 1.35, JOG = 3.6, SPRINT = 6.6, AIM_RUN = 2.5, R0 = 0.3;          // (0.6.5: a little quicker, nearer the clips' own strides)
// the clips' natural speed (m/s) and loop length (s): playing a clip at another speed makes the feet slide less than
// changing its rate would make them look hurried, so the blend follows the speed and the phase is shared

export const player = { on: false, touch: false, strike: false, strikeV: 0, P: null, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, speed: 0, want: 0, wantH: 0, phase: 0, idleT: 0,
    aimPose: false, aimCam: false, aimK: 0, assist: false, over: false, back: false, air: false, vy: 0, airT: 0, landT: 0, hp: 100, armour: 0, calmT: 0, dead: false, hurtT: 0, camBlend: 0, camYaw: 0, camPitch: 0.18, camDist: 3.6, lookT: 9, eye: new Float32Array(3), look: new Float32Array(3), camInit: false, upT: 0, turnT: 0, act: null, actT: 0,
    climb: 0.5, swim: false, swimPh: 0, swimK: 0,                                   // (0.25.0) in the water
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
    player.x = x; player.z = z; player.h = player.wantH = h; player.y = surfY(x, z); player.swim = false; player.climb = 0;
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
// (0.87.0) up the ship's rope ladder (src/world/ship.js): from the water at its foot, or down off the open rail he simply jumps
const LAD = [0, 0], CL_UP = 1.35;                                    // metres a second on the rungs
export function ladderNear() { const p = player; if (!ship.on || !p.on || !p.swim || p.dead) return false; toWorld(SPOT.ladder[0], SPOT.ladder[1], LAD); return (p.x - LAD[0]) * (p.x - LAD[0]) + (p.z - LAD[1]) * (p.z - LAD[1]) < 3.2 * 3.2; }
export function climbLadder() { if (!ladderNear()) return false; const p = player; p.climb = 0.001; p.swim = false; p.speed = 0; p.vx = p.vz = 0; p.air = false; return true; }
function climbStep(dt) {
    const p = player, top = ship.sea + DECK; p.climb += dt; toWorld(SPOT.ladder[0], SPOT.ladder[1] + 0.12, LAD);
    const k = Math.min(1, dt * 7); let dh = Math.atan2(ship.uz, -ship.ux) - p.h; dh -= Math.round(dh / 6.283185) * 6.283185; p.h += dh * k; p.wantH = p.h;
    if (p.y < top - 0.02) { p.x += (LAD[0] - p.x) * k; p.z += (LAD[1] - p.z) * k; if (p.climb > 0.35) p.y = Math.min(top, p.y + CL_UP * dt); p.swimPh = (p.swimPh + dt * 0.85) % 1; }
    else { toWorld(SPOT.gateIn[0], SPOT.gateIn[1], LAD); const dx = LAD[0] - p.x, dz = LAD[1] - p.z, d = Math.sqrt(dx * dx + dz * dz), s = Math.min(d, 1.7 * dt); p.y = top; if (d < 0.05) { p.climb = 0; } else { p.x += dx / d * s; p.z += dz / d * s; p.speed = 1.5; } }
}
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
    if (p.climb > 0) { climbStep(dt); if (!pad) swimCam(dt, pad); syncPerson(dt); return; }   // (0.87.0: on the ship's ladder)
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
    // (0.87.1, owner on an Xbox: "not responsive as normal games": he turns, starts and stops in about half the time: tests/latency.mjs)
    let dh = p.wantH - p.h; dh -= Math.round(dh / 6.283185) * 6.283185;
    const tr = (p.speed < 2 ? 16 : p.speed > 5 ? 8.5 : 12) * dt; p.h += Math.max(-tr, Math.min(tr, dh));
    p.h -= Math.round(p.h / 6.283185) * 6.283185; p.wantH -= Math.round((p.wantH - p.h) / 6.283185) * 6.283185;
    // (0.9.7, owner: "when I hit he goes forward a lot and misses"): a punch, a swing, a stab plants his feet: he stops at once,
    // only a short step in (a little more when the one he strikes is just out of reach)
    if (p.strike) ws = Math.min(ws, p.strikeV);
    if (p.swim) ws = ws > 0 ? (sprint ? 2.8 : Math.min(1.9, ws)) : 0;
    const acc = p.swim ? 2.5 : (p.strike ? 22 : ws > p.speed ? (p.speed < WALK ? 16 : p.speed < JOG ? 12 : 8) : 16) * (p.air ? 0.15 : 1);   // (in the air: hardly any)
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
    pushLots(p, rad);                                               // (0.44.3: the 3 x 3 chunks round it, as the street's people: it walked every
                                                                    //  loaded chunk for each officer each step; the same push, tests/perfchase.mjs)
    const W = world.cars; if (!W) return;
    // the parked cars: those of the tile he is on, and of the next ones when he is within 7 m of their edge (0.9.4: not every
    // parked car in the city for each person each step)
    const T = world.T, ti = Math.floor((p.x - world.bx) / T), tj = Math.floor((p.z - world.bz) / T), fx = p.x - world.bx - ti * T, fz = p.z - world.bz - tj * T;
    const di = fx < 7 ? -1 : fx > T - 7 ? 1 : 0, dj = fz < 7 ? -1 : fz > T - 7 ? 1 : 0;
    for (let a = 0; a <= (di ? 1 : 0); a++) for (let b = 0; b <= (dj ? 1 : 0); b++) {
        const t = world.tiles.get((ti + a * di) * 1000 + tj + b * dj); if (t && t.parked.length) boxes(p, t.parked, rad);
    }
    boxesNear(p, W.left, 1, rad); boxesNear(p, W.police, 2, rad);
}
// (0.24.0, owner 2026-12-05: "NPCs can't be overlapped by cars or anything: why do they go through cars and walls?") people are
// kept out of the cars on the move too, and of his own car while it all but stands (moving faster, it hits them:
// src/sim/ragdoll.js). No allocation.
export function collideTraffic(p, rad) {
    const W = world.cars; if (W) boxesNear(p, W.moving, 0, rad);
    const C = world.pcar; if (!C.on || C.speed > 0.8) return;
    const rx = p.x - C.x, rz = p.z - C.z; if (!(rx * rx + rz * rz <= 49)) return;
    const fx = C.fx, fz = C.fz, lx = rx * fz - rz * fx, lz = rx * fx + rz * fz, HX = C.hw, HZ = C.hl + 0.05;
    let mx = 0, mz = 0;
    if (Math.abs(lx) < HX && Math.abs(lz) < HZ) { const a = HX - Math.abs(lx), b = HZ - Math.abs(lz); if (a < b) mx = (lx < 0 ? -1 : 1) * (a + rad); else mz = (lz < 0 ? -1 : 1) * (b + rad); }
    else { const ex = lx - Math.max(-HX, Math.min(HX, lx)), ez = lz - Math.max(-HZ, Math.min(HZ, lz)), d = Math.sqrt(ex * ex + ez * ez) || 1e-6; if (d >= rad) return; mx = ex / d * (rad - d); mz = ez / d * (rad - d); }   // (0.47.0: on the box's very edge d was 0: NaN)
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
        boxesNear(Q, W.left, 1, 0.28); boxesNear(Q, W.police, 2, 0.28);
    }
    collideTraffic(Q, 0.28);
    if (Q.x === x && Q.z === z) return;
    if (target) { P.ox += Q.x - x; P.oz += Q.z - z; } else { P.rx = Q.x; P.rz = Q.z; }
}
world.solid = solidPerson;
// cars standing still (parked, left, police): each a box 1.84 x 4.2; o pushed out of it
// (0.75.0: every person near asks for every car, 60 times a second: where the cars are is read off the records once a step into a
// table (boxStep: a step begins), and only the cars within 10 m by it are looked at; the 7 m test in `boxes` decides, as before)
const BXN = 160, BXT = [new Float32Array(BXN * 2), new Float32Array(BXN * 2), new Float32Array(BXN * 2)], BXC = new Int32Array(3).fill(-1);
export function boxStep() { BXC.fill(-1); }
function boxesNear(p, P, k, rad) {
    const n = P.length, T = BXT[k]; if (n > BXN) { boxes(p, P, rad, 0, n); return; }
    if (BXC[k] !== n) { for (let i = 0; i < n; i++) { const o = P[i]; T[i * 2] = o.x; T[i * 2 + 1] = o.z; } BXC[k] = n; }
    const x = p.x, z = p.z;
    for (let i = 0; i < n; i++) { const dx = T[i * 2] - x, dz = T[i * 2 + 1] - z; if (dx * dx + dz * dz <= 100) boxes(p, P, rad, i, i + 1); }
}
function boxes(p, P, rad, i0 = 0, i1 = P.length) {
    for (let i = i0; i < i1; i++) {
        const o = P[i], dx = o.x - p.x, dz = o.z - p.z; if (!(dx * dx + dz * dz <= 49)) continue;   // (7 m: a bus's end; 0.53.3: `!(<=)` so a car at NaN is left out, `>` let it through)
        // the car as a box 1.84 x 4.2 in its own frame (across = (oz, -ox), along = (ox, oz)): him pushed out of it
        const ox = Math.sin(o.h), oz = Math.cos(o.h), rx = -dx, rz = -dz;
        const lx = rx * oz - rz * ox, lz = rx * ox + rz * oz, HX = BOX_W[o.si], HZ = HALF_L[o.si] + 0.05;   // (its size: a bike, a car, a bus)
        let mx = 0, mz = 0;
        if (Math.abs(lx) < HX && Math.abs(lz) < HZ) {                         // inside: out through the nearest side
            const px = HX - Math.abs(lx), pz = HZ - Math.abs(lz);
            if (px < pz) mx = Math.sign(lx || 1) * (px + rad); else mz = Math.sign(lz || 1) * (pz + rad);
        } else {
            const cx = Math.max(-HX, Math.min(HX, lx)), cz = Math.max(-HZ, Math.min(HZ, lz)), ex = lx - cx, ez = lz - cz, d = Math.sqrt(ex * ex + ez * ez) || 1e-6;   // (0.47.0: on the box's very edge d was 0: NaN)
            if (d >= rad) continue;
            mx = ex / d * (rad - d); mz = ez / d * (rad - d);
        }
        p.x += oz * mx + ox * mz; p.z += -ox * mx + oz * mz;
    }
}

// the animation: the walk and the run mixed by his speed, sharing one phase (the feet stay in step); idle on its own
export function syncPlayer(dt) { const p = player; if (!p.air) p.y += (surfY(p.x, p.z) - p.y) * Math.min(1, dt * 12); syncPerson(dt); }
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
    // (0.74.0) the walk and the run mixed for his speed, so that his feet stay where he puts them down (src/world/people.js gaitOf: the
    // jog and run clips alone, made for 6 and 9 m/s, slid under him at 3.6 and 6.6; 0.6.5 had met them half way). Standing <-> walking
    // below that. Both clips are read from the left foot's plant (0.16.2, owner: "sprinting and turning ... like shaking")
    gaitOf(v, P.body, P.scale);
    const g = GAIT[0], slow = g < 0, ca = clipOf(slow ? 'idle' : 'walk'), cb = clipOf(slow ? 'walk' : 'run'), w = slow ? 1 + g : g, st = dt * GAIT[1];
    p.phase = (p.phase + (p.back && p.aimCam ? 1 - st : st)) % 1;     // (aiming, going backwards: the steps backwards)
    p.idleT = (p.idleT + dt * 30) % clipOf('idle').n;
    P.clip = ca; P.frame = slow ? p.idleT : footFrame(ca, P.body, p.phase); P.clip2 = cb; P.frame2 = footFrame(cb, P.body, p.phase); P.w2 = w;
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
    let dist = (p.camDist + Math.min(1.2, p.speed * 0.12)) * (1 - k) + 1.75 * k - (p.arrK || 0) * 1.15;   // (arrK: closer while he puts the handcuffs on, 0.52.0)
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
    const E = p.eye, CO = p.camO || (p.camO = new Float32Array(5));
    // (0.87.1) turned by the stick, the camera goes round him at once: only his own way from place to place is eased. Eased as well, it trailed the stick by 100 ms
    if (p.camInit && p.camBlend <= 0) {
        const d = Math.min(dist + 0.05, Math.sqrt((E[0] - tx) * (E[0] - tx) + (E[1] - ty) * (E[1] - ty) + (E[2] - tz) * (E[2] - tz)));
        E[0] += -(fx * cp - CO[0]) * d - (fz - CO[4]) * sh; E[1] += (sp - CO[1]) * d; E[2] += -(fz * cp - CO[2]) * d + (fx - CO[3]) * sh;
    }
    CO[0] = fx * cp; CO[1] = sp; CO[2] = fz * cp; CO[3] = fx; CO[4] = fz;
    if (!p.camInit) { E[0] = ex; E[1] = ey; E[2] = ez; p.camInit = true; }
    else if (p.camBlend > 0) {                                        // just out of a vehicle: glide from the car's camera (0.8.6)
        p.camBlend -= dt; const kk = Math.min(1, dt * 3.2);
        E[0] += (ex - E[0]) * kk; E[1] += (ey - E[1]) * kk; E[2] += (ez - E[2]) * kk;
    } else {
        const cd = Math.sqrt((E[0] - tx) * (E[0] - tx) + (E[2] - tz) * (E[2] - tz)), kk = dist < cd - 0.05 ? 1 : Math.min(1, dt * 14);   // (in at once, out smoothly)
        E[0] += (ex - E[0]) * kk; E[1] += (ey - E[1]) * kk; E[2] += (ez - E[2]) * kk;
    }
    if (room.on) room.camera(E, tx, tz);
    else { GQ[0] = E[0]; GQ[1] = E[2]; groundV(); const g = GQ[2] + 0.4; if (E[1] < g) E[1] = g; }   // (0.84.0: the ground as drawn: the nearest street's height is that of the road over the cave or the beach, and the camera flew up to it)
    eye[0] = E[0]; eye[1] = p.swim ? Math.max(E[1], seaY() + 0.6, hullTop(E[0], E[2])) : E[1]; eye[2] = E[2];   // (swimming: never under the water)
    { const hx = E[0] - p.x, hy = E[1] - p.y - 1.55, hz = E[2] - p.z; p.P.hideCam = hx * hx + hy * hy + hz * hz < 0.62 * 0.62; }   // (still that close: not drawn, src/world/people.js)
    // where it looks: ahead of him (aiming: straight along the aim, so the middle of the screen is where the shot goes)
    const lf = Math.max(0, lift), la = lift < 0 ? 0.9 : 6 - lf * 3.2, lx = (lift < 0 ? p.x : tx) + fx * cp * la, ly = ty - sp * 1.5 + 0.1 - lf * 0.6 - (lift < 0 ? 0.25 : 0), lz = (lift < 0 ? p.z : tz) + fz * cp * la;   // (lifted: looking down nearer; from his side: a little ahead of him: he stays in sight)
    const ax = E[0] + fx * cp * 30, ay = E[1] - sp * 30, az = E[2] + fz * cp * 30;
    look[0] = lx + (ax - lx) * k; look[1] = ly + (ay - ly) * k; look[2] = lz + (az - lz) * k;
}
// (0.52.0) how far back the camera could stand from (x, z) looking along yaw (slope down pitch) before a wall or a car: the arrest
// picks the clearest side with it (src/sim/arrest.js)
export function camRoom(x, z, yaw, pitch, far) {
    const p = player, cp = Math.cos(pitch), sp = Math.sin(pitch), fx = Math.sin(yaw), fz = Math.cos(yaw);
    BQ[0] = x; BQ[2] = z; nearT = 0; parkX = 1e9; gatherCars();
    for (let s = 0.4; s < far; s += 0.2) {
        const a = x - fx * cp * s, b = z - fz * cp * s; BQ[1] = p.y + 1.45 + sp * s;
        for (let k = -1; k <= 1; k++) { BQ[0] = a - fz * 0.4 * k; BQ[2] = b + fx * 0.4 * k; if (blocked()) return s; }
    }
    return far;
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
        NB[o + 6] = c.y + (si === 8 || si === 11 ? 3.4 : si === 12 ? 3.0 : si === 2 || si === 6 || si === 7 ? 2.0 : si === 4 || si === 5 || si === 14 ? 1.3 : 1.6) + 0.15;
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
