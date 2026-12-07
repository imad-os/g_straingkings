// (0.28.0, owner 2026-12-07: "a small airplane with a front propeller ... controls like the real airplane / drone with
// auto-levelling and manual modes") Winged flight, for his Cessna and the RC plane. Two modes, as on a radio transmitter:
//   stabilised: the stick sets how far it banks and pitches; let go and it levels itself and holds its height;
//   manual:     the stick sets how fast it rolls and pitches; it stays where it is left, and can loop and roll.
// The throttle stays where it is put. Below the stall speed the wings give up: it sinks and the nose drops. On the ground it
// taxis, rolls and lifts off; set down too hard, banked or nose first, and it is damaged. Body frame: x left, y up, z nose.
// No allocation per step.
import { world, groundAt, insideBuilding } from '../world/world.js';
import { water } from './boat.js';
import { roofUnder } from './chopper.js';

export const CESSNA = { vstall: 21, vmax: 52, thrust: 7.5, roll: 1.9, pitch: 1.1, yaw: 0.5, bank: 0.75, up: 0.38, down: 0.32, brake: 9, ceil: 320,
    pts: [0, 1.4, 3.9, 5.3, 1.9, 0.3, -5.3, 1.9, 0.3, 0, 1.2, -3.8], tough: 1, size: 1 };
const G = 9.81;
export function makePlane(S) {
    return { S, on: false, flying: false, x: 0, y: 0, z: 0, q: new Float32Array([0, 0, 0, 1]), h: 0, pitch: 0, bank: 0, v: 0, sink: 0, thr: 0, vx: 0, vz: 0, vy: 0,
        ground: true, wreck: false, wet: false, hp: 100, manual: false, knock: 0, thump: 0, splash: 0, rot: 0, rpm: 0, view: 0, camInit: false, eye: new Float32Array(3), dir: new Float32Array(3) };
}
export const plane = makePlane(CESSNA);

// ---------------------------------------------------------------- rotations
const F = new Float64Array(3), U = new Float64Array(3), L = new Float64Array(3);
function axes(q) {
    const x = q[0], y = q[1], z = q[2], w = q[3];
    L[0] = 1 - 2 * (y * y + z * z); L[1] = 2 * (x * y + w * z); L[2] = 2 * (x * z - w * y);
    U[0] = 2 * (x * y - w * z); U[1] = 1 - 2 * (x * x + z * z); U[2] = 2 * (y * z + w * x);
    F[0] = 2 * (x * z + w * y); F[1] = 2 * (y * z - w * x); F[2] = 1 - 2 * (x * x + y * y);
}
export function angles(P) {                                       // heading, pitch (+ nose up), bank (+ right wing down)
    axes(P.q);
    P.pitch = Math.asin(Math.max(-1, Math.min(1, F[1])));
    if (Math.abs(F[1]) < 0.995) P.h = Math.atan2(F[0], F[2]);
    P.bank = Math.atan2(L[1], U[1]);
}
export function setAngles(P, h, p, r) {                    // q = yaw h, then pitch p, then bank r
    const cy = Math.cos(h / 2), sy = Math.sin(h / 2), cp = Math.cos(-p / 2), sp = Math.sin(-p / 2), cr = Math.cos(r / 2), sr = Math.sin(r / 2);
    const x1 = cy * sp, y1 = sy * cp, z1 = -sy * sp, w1 = cy * cp, q = P.q;
    q[0] = x1 * cr + y1 * sr; q[1] = y1 * cr - x1 * sr; q[2] = w1 * sr + z1 * cr; q[3] = w1 * cr - z1 * sr;
    P.h = h; P.pitch = p; P.bank = r;
}
export function turnBody(q, wx, wy, wz, dt) {                     // q = q * (a small turn about the body's own axes)
    const ax = wx * dt / 2, ay = wy * dt / 2, az = wz * dt / 2, x = q[0], y = q[1], z = q[2], w = q[3];
    q[0] = x + w * ax + y * az - z * ay; q[1] = y + w * ay + z * ax - x * az; q[2] = z + w * az + x * ay - y * ax; q[3] = w - x * ax - y * ay - z * az;
    norm(q);
}
export function turnWorld(q, a) {                                 // q = (a turn about the world's up) * q
    const s = Math.sin(a / 2), c = Math.cos(a / 2), x = q[0], y = q[1], z = q[2], w = q[3];
    q[0] = c * x + s * z; q[1] = c * y + s * w; q[2] = c * z - s * x; q[3] = c * w - s * y;
}
function norm(q) { const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; }
const toward = (a, b, max) => a + Math.max(-max, Math.min(max, b - a));

// ---------------------------------------------------------------- the ground under it, the walls round it
const sea = () => (world.I ? world.I.seaY : -57.6);
export function planeFloor(x, y, z) {
    if (water(x, z)) return sea();
    const r = roofUnder(x, z, y), g = groundAt(x, z);
    return r > g ? r : g;
}
function hits(P, x, y, z) {
    const T = P.S.pts, k = P.S.size;
    axes(P.q);
    for (let i = 0; i < T.length; i += 3) {
        const a = T[i] * k, b = T[i + 1] * k, c = T[i + 2] * k;
        if (insideBuilding(x + L[0] * a + U[0] * b + F[0] * c, y + L[1] * a + U[1] * b + F[1] * c, z + L[2] * a + U[2] * b + F[2] * c)) return true;
    }
    return false;
}
export function putPlane(P, x, z, h) {
    P.on = true; P.flying = false; P.x = x; P.z = z; P.v = P.sink = P.thr = P.vx = P.vy = P.vz = 0; P.ground = true; P.wreck = P.wet = false; P.hp = 100; P.rpm = 0; P.knock = P.thump = P.splash = 0;
    setAngles(P, h, 0, 0); P.y = planeFloor(x, groundAt(x, z) + 2, z); P.camInit = false;
}
export function planeNear(P, x, z, r) { return P.on && !P.flying && !P.wreck && (P.x - x) * (P.x - x) + (P.z - z) * (P.z - z) < r * r; }
export function planeStopped(P) { return P.ground && P.v < 2.5; }

function damage(P, d, hard) {
    P.hp = Math.max(0, P.hp - d / P.S.tough); P.thump = Math.min(1, hard);
    if (P.hp <= 0) P.wreck = true;
}
// one fixed step. dthr -1..1 (throttle up / down), rud -1..1 (right +), pit -1..1 (nose up +), rol -1..1 (right +)
export function stepPlane(P, dt, dthr, rud, pit, rol) {
    if (!P.on) return;
    const S = P.S;
    P.knock = P.thump = P.splash = 0;
    if (!P.flying || P.wreck) { dthr = -1; rud = pit = rol = 0; }
    P.thr = Math.max(0, Math.min(1, P.thr + dthr * dt * 0.7));
    P.rpm = toward(P.rpm, P.flying && !P.wreck ? 0.25 + 0.75 * P.thr : 0, dt * 0.8);
    P.rot = (P.rot + dt * 60 * P.rpm) % 6.283185;
    if (P.wet) { P.v = Math.max(0, P.v - dt * 8); P.y = toward(P.y, sea() - 0.5, dt * 0.6); P.x += P.vx * dt; P.z += P.vz * dt; P.vx *= 1 - dt; P.vz *= 1 - dt; return; }
    const drag = S.thrust / (S.vmax * S.vmax);
    if (P.ground) {
        angles(P);
        // the roll on its wheels: throttle, drag, the tyres; throttle right down and moving: the brakes
        const brake = dthr < -0.2 && P.thr <= 0.01 ? S.brake : P.thr <= 0.01 ? 2.2 : 0.6;
        P.v = Math.max(0, P.v + (P.thr * S.thrust - drag * P.v * P.v) * dt - brake * dt * (P.v > 0.05 || P.thr < 0.1 ? 1 : 0));
        const steer = Math.max(-1, Math.min(1, rud + rol)), h = P.h - steer * dt * Math.min(1, P.v / 5) * (P.v > 18 ? 0.35 : 0.9);
        // the tail down / up: pull back past the stall speed and it flies (stabilised: it lifts off by itself a little later)
        let want = P.v > S.vstall * 0.85 && pit > 0.1 ? pit * 0.2 : 0;
        if (!P.manual && P.v > S.vstall * 1.4 && pit > -0.3 && P.thr > 0.7) want = Math.max(want, 0.11);
        setAngles(P, h, toward(Math.max(0, P.pitch), want, dt * 0.45), 0);
        if (P.v > S.vstall * 1.02 && P.pitch > 0.06) { P.ground = false; P.sink = 0; P.y += 0.15; }
    } else {
        angles(P);
        const lift0 = Math.min(1, (P.v / S.vstall) * (P.v / S.vstall));
        if (!P.manual) {
            const r = toward(P.bank, rol * S.bank, S.roll * 0.65 * dt);
            const p = toward(P.pitch, pit > 0 ? pit * S.up : pit * S.down, S.pitch * 0.7 * dt);
            setAngles(P, P.h, p, r);
        } else turnBody(P.q, -pit * S.pitch, 0, rol * S.roll, dt);
        // the banked wing turns it; the rudder helps
        axes(P.q);
        const bk = Math.max(-1.05, Math.min(1.05, Math.atan2(L[1], Math.abs(U[1]) + 0.001)));
        turnWorld(P.q, -(G * Math.tan(bk) / Math.max(P.v, S.vstall) * (U[1] < 0 ? -0.4 : 1) + rud * S.yaw) * dt);
        // too slow: the nose drops
        if (lift0 < 0.92) turnBody(P.q, (0.92 - lift0) * 1.1 * (U[1] >= 0 ? 1 : -1) * (F[1] > -0.5 ? 1 : 0), 0, 0, dt);
        norm(P.q); axes(P.q);
        P.v = Math.max(0, P.v + (P.thr * S.thrust - drag * P.v * P.v - G * F[1] * 0.65) * dt);
        // what the wings do not carry (too slow, or on a knife edge), it falls
        const lift = P.wreck ? 0 : Math.min(1, (P.v / S.vstall) * (P.v / S.vstall)) * Math.min(1, 0.3 + 1.2 * Math.abs(U[1]));   // (a turn holds its height; on a knife edge it falls)
        P.sink = lift > 0.97 ? Math.max(0, P.sink - 9 * dt) : Math.min(40, P.sink + G * (1 - lift) * dt);
        angles(P);
    }
    axes(P.q);
    P.vx = F[0] * P.v; P.vz = F[2] * P.v; P.vy = P.ground ? 0 : F[1] * P.v - P.sink;
    const lim = world.half + 200;
    let nx = Math.max(-lim, Math.min(lim, P.x + P.vx * dt)), nz = Math.max(-lim, Math.min(lim, P.z + P.vz * dt)), ny = P.y + P.vy * dt;
    if (ny > groundAt(nx, nz) + S.ceil && P.vy > 0) { ny = P.y; P.vy = 0; if (!P.manual) setAngles(P, P.h, Math.min(0, P.pitch), P.bank); }
    // a wall: stopped against it, damaged by how fast
    if (hits(P, nx, ny, nz) && !hits(P, P.x, P.y, P.z)) {
        const sp = P.v;
        if (sp > 3) { damage(P, sp * (P.ground ? 1.2 : 2.2), sp / 20); P.knock = Math.min(1, sp / 18); }
        P.v = 0; P.vx = P.vz = 0; nx = P.x; nz = P.z; if (!P.ground) P.sink = Math.max(P.sink, 4);
    }
    P.x = nx; P.z = nz;
    const floor = planeFloor(P.x, Math.max(ny, P.y), P.z);
    if (P.ground) {
        if (water(P.x, P.z)) { P.ground = false; ny = P.y; }
        else if (floor < P.y - 1.2) { P.ground = false; ny = P.y; P.sink = 0; }    // (off an edge)
        else ny = floor;
    }
    if (!P.ground && ny <= floor) {
        angles(P);
        const down = -P.vy, tilt = Math.abs(P.bank), nose = P.pitch;
        ny = floor;
        if (water(P.x, P.z)) { P.wet = true; P.splash = 1; P.thr = 0; damage(P, 15 + Math.max(0, down - 3) * 6, 0.6); setAngles(P, P.h, 0, 0); P.v *= 0.4; }
        else {
            if (down > 9 || tilt > 0.8 || nose < -0.35) { damage(P, 100 * P.S.tough, 1); P.v *= 0.25; }
            else if (down > 4.5 || tilt > 0.35 || nose < -0.14) { damage(P, 12 + Math.max(0, down - 4.5) * 7, 0.7); P.v *= 0.6; }
            else if (down > 2) P.thump = 0.25;
            P.ground = true; P.sink = 0; setAngles(P, P.h, Math.max(0, Math.min(0.15, nose)), 0);
        }
    }
    P.y = ny;
}
// the camera: view 0 behind, 1 farther, 2 from just behind the propeller
export function planeCamera(P, dt, eye, look) {
    axes(P.q);
    const k = P.S.size, D = P.dir;
    if (P.view === 2) {
        const a = 4.1 * k, b = 2.5 * k;
        eye[0] = P.x + F[0] * a + U[0] * b; eye[1] = P.y + F[1] * a + U[1] * b; eye[2] = P.z + F[2] * a + U[2] * b;
        look[0] = eye[0] + F[0] * 30; look[1] = eye[1] + F[1] * 30 - 1; look[2] = eye[2] + F[2] * 30;
        P.camInit = false; return;
    }
    const tx = F[0], ty = Math.max(-0.7, Math.min(0.7, F[1] * 0.75)), tz = F[2];
    if (!P.camInit) { D[0] = tx; D[1] = ty; D[2] = tz; }
    const a = 1 - Math.exp(-dt * 3.2); D[0] += (tx - D[0]) * a; D[1] += (ty - D[1]) * a; D[2] += (tz - D[2]) * a;
    const l = Math.sqrt(D[0] * D[0] + D[1] * D[1] + D[2] * D[2]) || 1, dx = D[0] / l, dy = D[1] / l, dz = D[2] / l;
    const dist = (P.view ? 25 : 14.5) * k, up = (P.view ? 7 : 4.2) * k, E = P.eye;
    let n = 1; while (n > 0.4 && insideBuilding(P.x - dx * dist * n, P.y - dy * dist * n + up, P.z - dz * dist * n)) n -= 0.12;
    const ex = P.x - dx * dist * n, ez = P.z - dz * dist * n, ey = Math.max(P.y - dy * dist * n + up, planeFloor(ex, P.y + up, ez) + 1.2 * k);
    if (!P.camInit) { E[0] = ex; E[1] = ey; E[2] = ez; P.camInit = true; }
    else { const m = 1 - Math.exp(-dt * 9); E[0] += (ex - E[0]) * m; E[1] += (ey - E[1]) * m; E[2] += (ez - E[2]) * m; }
    eye[0] = E[0]; eye[1] = E[1]; eye[2] = E[2];
    look[0] = P.x + dx * 8 * k; look[1] = P.y + (1.8 + dy * 8) * k; look[2] = P.z + dz * 8 * k;
}
