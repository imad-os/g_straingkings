// (0.30.0, owner 2026-12-07: "new drones: quadcopter and plane and car RC; when launched the camera switches to them; they
// are stored in the player's own car") The three radio-controlled toys. He stands where he launched it and works it from
// there; the camera goes with it. Sticks as on a real transmitter:
//   quadcopter, stabilised: left stick climb / sink and turn, right stick fly the way it is pushed; let go and it hovers;
//   quadcopter, manual:     left stick the throttle (centre: hover) and turn, right stick tips it, and it stays tipped;
//   plane: the airplane's own flight model, small (src/sim/flight.js);   car: left stick throttle, right stick steering.
// Too far from him (RANGE) the signal is lost and the session ends. No allocation per step.
import { groundAt, insideBuilding } from '../world/world.js';
import { water } from './boat.js';
import { roofUnder } from './chopper.js';
import { makePlane, stepPlane, setAngles, planeCamera, turnBody, turnWorld, angles } from './flight.js';

export const RC_KINDS = ['quad', 'rcplane', 'rccar'];
export const RANGE = [500, 700, 220];
const RCPLANE = { vstall: 7.5, vmax: 22, thrust: 7, roll: 3.2, pitch: 2.1, yaw: 0.9, bank: 0.85, up: 0.5, down: 0.45, brake: 7, ceil: 130,
    pts: [0, 1.4, 3.9, 5.3, 1.9, 0.3, -5.3, 1.9, 0.3, 0, 1.2, -3.8], tough: 1.4, size: 0.17 };
const toy = () => ({ on: true, x: 0, y: 0, z: 0, q: new Float32Array([0, 0, 0, 1]), h: 0, pitch: 0, bank: 0, vx: 0, vy: 0, vz: 0, v: 0, ground: true, wreck: false, manual: false, rot: 0, rpm: 0, knock: 0, view: 0, camInit: false, eye: new Float32Array(3), dir: new Float32Array(3), S: null });
const quad = toy(), car = toy(), wing = makePlane(RCPLANE);
export const rc = { on: false, kind: 0, o: quad, hx: 0, hz: 0, d: 0, t: 0, msg: '', bat: [100, 100, 100] };   // kind 0 quad, 1 plane, 2 car; msg: why it ended
// (0.35.0) the batteries: seconds of use from full at a middling pace; flat, it comes down by itself; charged again in the car
export const LASTS = [240, 300, 360], CHARGE = 100 / 90;
export function rcCharge(dt) { for (let i = 0; i < 3; i++) if ((!rc.on || rc.kind !== i) && rc.bat[i] < 100) rc.bat[i] = Math.min(100, rc.bat[i] + CHARGE * dt); }
const sea = () => groundSea;
let groundSea = -57.6;
export function setSea(y) { groundSea = y; }
const floorAt = (x, y, z) => { if (water(x, z)) return sea(); const r = roofUnder(x, z, y), g = groundAt(x, z); return r > g ? r : g; };

// out of the trunk, 2 m in front of him (the plane: thrown from the hand)
export function rcLaunch(kind, x, y, z, h) {
    const o = kind === 0 ? quad : kind === 1 ? wing : car;
    let px = x + Math.sin(h) * 2, pz = z + Math.cos(h) * 2;
    if (insideBuilding(px, y + 0.5, pz)) { px = x; pz = z; }
    o.on = true; o.x = px; o.z = pz; o.vx = o.vy = o.vz = 0; o.wreck = false; o.camInit = false; o.knock = 0; o.rot = 0;
    setAngles(o, h, 0, 0);
    if (kind === 1) { o.y = floorAt(px, y + 2, pz) + 2.2; o.v = 12; o.thr = 0.65; o.sink = 0; o.ground = false; o.wet = false; o.hp = 100; o.flying = true; o.rpm = 0.7; }
    else { o.y = floorAt(px, y + 1, pz); o.v = 0; o.ground = true; o.rpm = kind === 0 ? 0.4 : 0; }
    rc.on = true; rc.kind = kind; rc.o = o; rc.hx = x; rc.hz = z; rc.d = 0; rc.t = 0; rc.msg = '';
}
export function rcEnd(msg) { if (!rc.on) return; rc.on = false; rc.msg = msg || ''; if (rc.kind === 1) wing.flying = false; rc.o.rpm = 0; }

function stepQuad(o, dt, lx, ly, rx, ry) {
    o.knock = 0;
    angles(o);
    let ax = 0, ay = 0, az = 0;
    const up = -ly;
    if (!o.manual) {
        const h = o.h - lx * 2.4 * dt, s = Math.sin(h), c = Math.cos(h);
        const wf = -ry * 14, wl = -rx * 11;                          // the speed asked for: forward, to its left
        const tx = s * wf + c * wl, tz = c * wf - s * wl;
        const ex = tx - o.vx, ez = tz - o.vz;
        ax = Math.max(-9, Math.min(9, ex * 2.2)); az = Math.max(-9, Math.min(9, ez * 2.2));
        ay = (up * 5 - o.vy) * 3.5;
        // it leans into what it is doing
        const fwdA = ax * s + az * c, leftA = ax * c - az * s;
        setAngles(o, h, o.pitch + (-fwdA * 0.04 - (o.vx * s + o.vz * c) * 0.012 - o.pitch) * Math.min(1, dt * 8), o.bank + (-leftA * 0.05 - o.bank) * Math.min(1, dt * 8));
        if (o.ground && up <= 0.05) { setAngles(o, h, 0, 0); ax = az = ay = 0; o.vx = o.vy = o.vz = 0; }
    } else {
        if (!o.ground) turnBody(o.q, -ry * 3.2, 0, rx * 3.6, dt);
        turnWorld(o.q, -lx * 2.4 * dt);
        angles(o);
        const q = o.q, ux = 2 * (q[0] * q[1] - q[3] * q[2]), uy = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), uz = 2 * (q[1] * q[2] + q[3] * q[0]);
        const T = 9.81 * Math.max(0, 1 + up * 1.2);
        ax = ux * T - o.vx * 0.55; ay = uy * T - 9.81 - o.vy * 0.55; az = uz * T - o.vz * 0.55;
        if (o.ground && up <= 0.1) { setAngles(o, o.h, 0, 0); ax = az = ay = 0; o.vx = o.vy = o.vz = 0; }
    }
    o.vx += ax * dt; o.vy += ay * dt; o.vz += az * dt;
    let nx = o.x + o.vx * dt, ny = o.y + o.vy * dt, nz = o.z + o.vz * dt;
    const sp = Math.sqrt(o.vx * o.vx + o.vy * o.vy + o.vz * o.vz);
    if (insideBuilding(nx, ny + 0.1, nz) && !insideBuilding(o.x, o.y + 0.1, o.z)) {
        if (sp > 9) o.wreck = true;
        if (sp > 2) o.knock = Math.min(1, sp / 12);
        o.vx *= -0.35; o.vz *= -0.35; o.vy *= 0.3; nx = o.x; nz = o.z;
    }
    const floor = floorAt(nx, Math.max(ny, o.y), nz);
    if (ny > groundAt(nx, nz) + 120 && o.vy > 0) { ny = o.y; o.vy = 0; }
    if (ny <= floor) {
        if (water(nx, nz)) o.wreck = true;
        else if (o.vy < -7 || Math.abs(o.bank) > 1 || Math.abs(o.pitch) > 1) o.wreck = true;
        ny = floor; o.vy = 0; o.ground = true; o.vx *= 0.6; o.vz *= 0.6;
    } else o.ground = ny < floor + 0.03;
    o.x = nx; o.y = ny; o.z = nz; o.v = Math.sqrt(o.vx * o.vx + o.vz * o.vz);
    o.rpm = o.ground && up <= 0.05 ? 0.4 : Math.min(1, 0.65 + Math.abs(up) * 0.25 + o.v / 60);
    o.rot = (o.rot + dt * 75 * o.rpm) % 6.283185;
}
function stepRcCar(o, dt, thr, steer) {
    o.knock = 0;
    const want = thr >= 0 ? thr * 13 : thr * 5;
    o.v += Math.max(-14 * dt, Math.min((Math.abs(want) < Math.abs(o.v) || want * o.v < 0 ? 14 : 8) * dt, want - o.v));
    let h = o.h - steer * Math.max(-1, Math.min(1, o.v / 3)) * (2.6 - Math.min(1.2, Math.abs(o.v) / 11)) * dt;
    const s = Math.sin(h), c = Math.cos(h);
    let nx = o.x + s * o.v * dt, nz = o.z + c * o.v * dt;
    const nose = o.v >= 0 ? 0.45 : -0.45;
    if (insideBuilding(nx + s * nose, o.y + 0.15, nz + c * nose)) { if (Math.abs(o.v) > 3) o.knock = Math.min(0.5, Math.abs(o.v) / 20); o.v *= -0.35; nx = o.x; nz = o.z; }
    if (water(nx, nz)) o.wreck = true;
    o.x = nx; o.z = nz; o.vx = s * o.v; o.vz = c * o.v;
    const gy = floorAt(nx, o.y + 0.6, nz);
    if (gy < o.y - 0.06) { o.vy -= 9.81 * dt; o.y = Math.max(gy, o.y + o.vy * dt); } else { o.y = gy; o.vy = 0; }
    const pitch = Math.atan2(floorAt(nx + s * 0.4, o.y + 0.5, nz + c * 0.4) - floorAt(nx - s * 0.4, o.y + 0.5, nz - c * 0.4), 0.8);
    setAngles(o, h, Math.max(-0.5, Math.min(0.5, pitch)), 0);
    o.rpm = Math.min(1, Math.abs(o.v) / 12);
}
// one fixed step: the left stick (lx, ly), the right stick (rx, ry), gas: ZR - ZL (screen sense: stick up is -1)
export function rcStep(dt, lx, ly, rx, ry, gas) {
    if (!rc.on) return;
    const o = rc.o;
    rc.t += dt;
    rc.bat[rc.kind] = Math.max(0, rc.bat[rc.kind] - dt * 100 / LASTS[rc.kind] * (0.6 + 0.6 * o.rpm));
    const flat = rc.bat[rc.kind] <= 0;
    if (flat) { o.manual = false; lx = 0; rx = 0; ry = rc.kind === 1 ? -0.1 : 0; ly = rc.kind === 0 ? 0.45 : 0; gas = 0; if (rc.kind === 1) o.thr = 0; }
    if (rc.kind === 1 && rc.t < 2.5 && !o.manual && Math.abs(ry) < 0.1) ry = 0.7;   // (the throw: it climbs out by itself, over the street's slope)
    if (rc.kind === 0) stepQuad(o, dt, lx, Math.max(-1, Math.min(1, ly - gas)), rx, ry);
    else if (rc.kind === 1) { stepPlane(o, dt, Math.max(-1, Math.min(1, -ly + gas)), lx, ry, rx); if (o.wet) o.wreck = true; }
    else stepRcCar(o, dt, Math.max(-1, Math.min(1, -ly + gas)), rx || lx);
    rc.d = Math.hypot(o.x - rc.hx, o.z - rc.hz);
    if (o.wreck) rcEnd('rc_broke');
    else if (rc.d > RANGE[rc.kind]) rcEnd('rc_lost');
    else if (flat && (rc.kind === 2 ? Math.abs(o.v) < 0.5 : o.ground)) rcEnd('rc_flat');
}
export function rcCamera(dt, eye, look) {
    const o = rc.o;
    if (rc.kind === 1) { planeCamera(o, dt, eye, look); return; }
    const s = Math.sin(o.h), c = Math.cos(o.h);
    if (o.view === 2) {                                             // from its own camera
        const a = rc.kind === 0 ? 0.46 : 0.3, up = rc.kind === 0 ? 0.12 : 0.42;
        eye[0] = o.x + s * a; eye[1] = o.y + up; eye[2] = o.z + c * a;
        look[0] = eye[0] + s * 10; look[1] = eye[1] + Math.sin(o.pitch) * 10 - 0.8; look[2] = eye[2] + c * 10;
        o.camInit = false; return;
    }
    const D = o.dir, E = o.eye;
    if (!o.camInit) { D[0] = s; D[2] = c; }
    const k = 1 - Math.exp(-dt * 4); D[0] += (s - D[0]) * k; D[2] += (c - D[2]) * k;
    const l = Math.hypot(D[0], D[2]) || 1, dx = D[0] / l, dz = D[2] / l;
    const dist = (rc.kind === 0 ? 2.6 : 2.2) * (o.view ? 2.4 : 1), up = (rc.kind === 0 ? 0.9 : 1.0) * (o.view ? 2 : 1);
    let n = 1; while (n > 0.3 && insideBuilding(o.x - dx * dist * n, o.y + up, o.z - dz * dist * n)) n -= 0.15;
    const ex = o.x - dx * dist * n, ez = o.z - dz * dist * n, ey = Math.max(o.y + up, floorAt(ex, o.y + up, ez) + 0.4);
    if (!o.camInit) { E[0] = ex; E[1] = ey; E[2] = ez; o.camInit = true; }
    else { const m = 1 - Math.exp(-dt * 12); E[0] += (ex - E[0]) * m; E[1] += (ey - E[1]) * m; E[2] += (ez - E[2]) * m; }
    eye[0] = E[0]; eye[1] = E[1]; eye[2] = E[2];
    look[0] = o.x + dx * 1.2; look[1] = o.y + 0.35; look[2] = o.z + dz * 1.2;
}
