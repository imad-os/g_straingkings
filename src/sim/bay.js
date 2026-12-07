// (0.32.0) The workshops' door and what happens behind it (src/world/bays.js). Drive in and slow down: the door rolls down,
// the car is turned to face out, the garage's screen opens; closed again, the door rolls up and he drives away. Whether the
// police saw him go in is settled the moment the door starts down. No allocation per step.
import { BAYS, BAY_W, BAY_D, bayX, bayZ, bayLx, bayLz } from '../world/bays.js';

export const bay = { st: 0, i: -1, k: 0, seen: false, served: -1, near: -1 };   // st: 0 open, 1 closing, 2 shut (the screen), 3 opening; k: how far down, 0..1
export function bayReset() { bay.st = 0; bay.i = -1; bay.k = 0; bay.served = -1; bay.near = -1; }
// each step with the car (x, z), its speed; usable: a car that fits; wanted: the police see him now; shopping: the screen is up.
// Returns '' or what to do now: 'shut' (turn the car, open the screen), 'done' (the door is up again)
export function bayStep(dt, x, z, speed, usable, seenNow, shopping) {
    bay.near = -1;
    for (let i = 0; i < BAYS.length; i++) {
        const B = BAYS[i]; if (Math.abs(B.x - x) > 18 || Math.abs(B.z - z) > 18) continue;
        bay.near = i; break;
    }
    if (bay.st === 0) {
        if (bay.near < 0 || !usable) { if (bay.near < 0) bay.served = -1; return ''; }
        const B = BAYS[bay.near], lx = bayLx(B, x, z), lz = bayLz(B, x, z);
        const in_ = Math.abs(lx) < BAY_W - 0.7 && lz > -1.5 && lz < 3;
        if (!in_) { if (lz < -2.2 || Math.abs(lx) > BAY_W) bay.served = -1; return ''; }
        if (speed < 4 && bay.served !== bay.near) { bay.i = bay.near; bay.st = 1; bay.seen = seenNow; }
        return '';
    }
    if (bay.st === 1) { bay.k = Math.min(1, bay.k + dt / 1.1); if (bay.k >= 1) { bay.st = 2; return 'shut'; } return ''; }
    if (bay.st === 2) { if (!shopping) bay.st = 3; return ''; }
    bay.k = Math.max(0, bay.k - dt / 0.9);
    if (bay.k <= 0) { bay.st = 0; bay.served = bay.i; return 'done'; }
    return '';
}
// the car's place behind the shut door: the middle, facing out
const OUT = new Float32Array(3);
export function bayPose() { const B = BAYS[bay.i]; OUT[0] = bayX(B, 0, 0.5); OUT[1] = bayZ(B, 0, 0.5); OUT[2] = B.h + Math.PI; return OUT; }
// the camera inside, by the door, on the car (eye, look: world)
// the car still in a workshop, nose to the street (on its way out): watched from outside; false when clear of it
export function bayLeaving(x, z, h) {
    for (let i = 0; i < BAYS.length; i++) {
        const B = BAYS[i]; if (B.y === null || Math.abs(bayLx(B, x, z)) > BAY_W) continue;
        const lz = bayLz(B, x, z); if (lz < -BAY_D - 2.5 || lz > BAY_D || Math.sin(h) * B.fx + Math.cos(h) * B.fz > -0.3) continue;
        LEAVE.i = i; return true;
    }
    return false;
}
const LEAVE = { i: 0 };
export function bayOutView(eye, look, x, y, z) {
    const B = BAYS[LEAVE.i];
    eye[0] = bayX(B, 3.2, -BAY_D - 6.5); eye[1] = B.y + 2.5; eye[2] = bayZ(B, 3.2, -BAY_D - 6.5);
    look[0] = x; look[1] = y + 0.5; look[2] = z;
}
export function bayView(eye, look) {
    const B = BAYS[bay.i], y = B.y === null ? 0 : B.y;
    eye[0] = bayX(B, -2.0, -3.9); eye[1] = y + 2.15; eye[2] = bayZ(B, -2.0, -3.9);
    look[0] = bayX(B, 0.9, 0.4); look[1] = y + 0.55; look[2] = bayZ(B, 0.9, 0.4);
}
