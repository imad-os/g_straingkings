// The city bot's drive mode (0.10.9, DESIGN.md 14 Phase 3 item 1; dev only: SK.botDriveStart, run by
// tools/citybot-drive.mjs). The test car drives itself with the real car physics (src/sim/drive.js stepCar) street after
// street: at each street's end it takes the street driven least (src/sim/follow.js visits), keeps to the right lane (the
// middle of a one-way street), slows for corners by how much the street ahead turns. While it drives it notes what a player
// would feel, each finding through the city bot's list (src/sim/citybot.js add: type, how bad, where, the street):
//  - wheelOff: a wheel off the ground for over 0.15 s on the street, the wheel nearly straight (not the body rolling in a corner)
//  - airborne: all four wheels off
//  - jolt: the body's pitch or roll turning faster than 1.4 rad/s (a step or a kink in the surface)
//  - bump: the body's vertical speed changing by more than 3 m/s within a step (a hard knock from below)
//  - hitWall: a building's wall hit while on the street's line (the street runs through a lot)
//  - stopNothing: over 4 m/s lost in 0.3 s with no brake and nothing hit
//  - offAsphalt: the car's middle off the drawn asphalt for over 0.6 s while it follows the street's line
//  - stuck: under 3 m in 6 s on the street (put back further on); botOff: the same off the street's line (the bot's own miss)
//  - deadEnd: a street end with no way on for a car (it turns back)
// One finding of a type per 30 m (the first; the worst kept). Nothing allocated per step.
import { world, onStreet, insideBuilding } from '../world/world.js';
import { drive, enterCar } from './drive.js';
import { makeFollower, startFollow, stepFollow, followPos } from './follow.js';
import { add } from './citybot.js';

export const botDrive = { on: false, F: null, L: null, km: 0, t: 0, steps: 0, roads: 0, driven: 0, turbo: 1, resets: 0, held: 0,
    seen: new Map(), why: { stuck: 0, deadEnd: 0, lost: 0 }, rep: new Map(), vt: 0, lastFind: '', target: 1, draw: 1 };
const OUT = new Float32Array(3);
let minG = 4, wheelT = 0, airT = 0, offT = 0, stuckT = 0, sx = 0, sz = 0, pPitch = 0, pRoll = 0, pVy = 0, pSpeed = 0, slowT = 0, slow0 = 0, hitAny = 0, warm = 0;

export function botDriveStart(x, z, h) {
    const R = world.area.roads, B = botDrive;
    B.F = makeFollower(R, false); B.L = makeFollower(R, false);
    B.F.visits = new Uint16Array(R.length); B.F.plan = true;
    startFollow(B.F, x, z, h); followPos(B.F);
    B.F.visits[B.F.r]++;
    B.roads = 0; for (let i = 0; i < R.length; i++) if (!R[i].steps && !R[i].lane) B.roads++;
    B.on = true; B.km = 0; B.t = 0; B.steps = 0; B.resets = 0; B.held = 0; B.seen.clear(); B.rep.clear(); B.why.stuck = B.why.deadEnd = B.why.lost = 0;
    place(0);
}
// the car on the follower's point, along the street (after a reset: further on)
function place(ahead) {
    const F = botDrive.F;
    if (ahead) stepFollow(F, ahead);
    enterCar(F.x, F.z, Math.atan2(F.dx, F.dz), 'sedan', null, true);
    F.uturn = 0; sx = F.x; sz = F.z; stuckT = 0; wheelT = airT = offT = 0; warm = 0.8; pSpeed = 0; slowT = 0;
    const v = drive.veh; pPitch = v.R[7]; pRoll = v.R[1]; pVy = v.vy;
}
function once(type, sev, x, z, info) {                           // one finding of a type per 30 m cell
    const k = type + (Math.floor(x / 30) * 100000 + Math.floor(z / 30));
    if (botDrive.seen.has(k)) return;
    botDrive.seen.set(k, 1); botDrive.lastFind = type;
    add(type, sev, x, z, info);
}
// put back after a stall: further on each time the same 40 m spot stalls again (a loop: 25, 75, 225 m ...)
function reset(why, ahead, x, z) {
    const B = botDrive, k = Math.floor(x / 40) * 100000 + Math.floor(z / 40), n = (B.rep.get(k) || 0) + 1;
    B.rep.set(k, n); B.why[why]++; B.resets++;
    if (n > 5) { jump(); return; }                                  // (a closed-off bit of street: somewhere not driven yet)
    place(ahead * Math.pow(3, Math.min(4, n - 1)));
}
// to the nearest street not driven yet within 3 km (none: any street there), going along it
function jump() {
    const B = botDrive, F = B.F, R = F.roads, v = drive.veh;
    let best = 9e6, bi = -1;
    for (let i = 0; i < R.length; i++) { const r = R[i]; if (r.steps || r.lane || F.visits[i] || r.p.length < 6) continue; const d = (r.p[0] - v.px) ** 2 + (r.p[2] - v.pz) ** 2; if (d < best) { best = d; bi = i; } }
    if (bi < 0) bi = Math.floor(Math.random() * R.length);
    const r = R[bi]; F.r = bi; F.s = 0; F.dir = 1; F.nr = -1; F.visits[bi]++; followPos(F); B.jumps = (B.jumps || 0) + 1;
    place(0);
}
function wrap(a) { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; }
// is the tile under (x, z) built (its ground drawn)? The car waits until it is
export function botHeld() { warm = 0.4; }
export function botReady(x, z) {
    const W = world, t = W.tiles.get(Math.floor((x - W.bx) / W.T) * 1000 + Math.floor((z - W.bz) / W.T));
    return !t || t.st === 4;
}
// the controls for this step: into out [steer, throttle, brake]
export function botControls(dt, out) {
    const B = botDrive, F = B.F, L = B.L, v = drive.veh;
    const px = v.px, pz = v.pz, fl = Math.sqrt(v.R[6] * v.R[6] + v.R[8] * v.R[8]) || 1, fx = v.R[6] / fl, fz = v.R[8] / fl;
    // the follower stays level with the car (at most 30 m a step forward)
    for (let k = 0; k < 60; k++) { const ax = px - F.x, az = pz - F.z; if (ax * F.dx + az * F.dz <= 0) break; stepFollow(F, 0.5); }
    const speed = Math.sqrt(v.vx * v.vx + v.vz * v.vz);
    const r = F.roads[F.r], lane = r.one || r.hw < 3.5 ? 0 : Math.min(r.hw * 0.4, 1.8);   // (narrow streets: the middle)
    // the look-ahead: a copy of the follower further on (the same choices: the plan)
    const look = (r.hw < 4 ? 3.5 : 5) + speed * (r.hw < 4 ? 0.45 : 0.6);   // (shorter in narrow streets: no cutting the corner's building)
    copy(L, F); stepFollow(L, look);
    const tx = L.x + (-L.dz) * lane, tz = L.z + L.dx * lane;          // (the right lane: right of the way is (-dz, dx))
    const want = Math.atan2(tx - px, tz - pz), err = wrap(want - Math.atan2(fx, fz));
    // the corner ahead: how much the street turns between 10 and 30 m on
    copy(L, F); stepFollow(L, 10); const h1 = Math.atan2(L.dx, L.dz); stepFollow(L, 20); const h2 = Math.atan2(L.dx, L.dz);
    const turn = Math.abs(wrap(h2 - h1)) + Math.abs(wrap(h1 - Math.atan2(F.dx, F.dz))) * 0.6;
    const vmax = r.cls <= 3 ? 15 : r.hw < 3 ? 7 : 11;
    const vt = Math.max(3, Math.min(vmax, vmax - turn * (r.hw < 4 ? 12 : 9))); B.vt = vt;
    out[0] = Math.max(-1, Math.min(1, err * 2.2 * B.target));        // (target: the steering's sign, measured at the start)
    out[1] = speed < vt ? Math.min(1, (vt - speed) * 0.35 + 0.15) : 0;
    out[2] = speed > vt + 1 ? Math.min(1, (speed - vt) * 0.25) : 0;
    return out;
}
function copy(L, F) { L.r = F.r; L.s = F.s; L.dir = F.dir; L.nr = F.nr; L.ne = F.ne; L.x = F.x; L.z = F.z; L.dx = F.dx; L.dz = F.dz; L.uturn = 0; }
// after the step: what the car felt
export function botWatch(dt, brake, steer) {
    const B = botDrive, F = B.F, v = drive.veh;
    B.t += dt; B.steps++;
    const px = v.px, pz = v.pz, speed = Math.sqrt(v.vx * v.vx + v.vz * v.vz);
    B.km += speed * dt / 1000;
    if (warm > 0) { warm -= dt; pPitch = v.R[7]; pRoll = v.R[1]; pVy = v.vy; pSpeed = speed; return; }
    const r = F.roads[F.r], ex = px - F.x, ez = pz - F.z, offLine = Math.abs(ex * F.dz - ez * F.dx);
    // wheels
    if (v.grounded < 4 && speed > 3 && Math.abs(steer) < 0.35) { wheelT += dt; minG = Math.min(minG, v.grounded); } else { if (wheelT > 0.15) once('wheelOff', Math.min(5, Math.round(wheelT * 10)), px, pz, 'up to ' + (4 - minG) + ' wheel(s) off ' + wheelT.toFixed(2) + ' s at ' + Math.round(speed * 3.6) + ' km/h'); wheelT = 0; minG = 4; }
    if (v.grounded === 0 && speed > 3) airT += dt; else { if (airT > 0.12) once('airborne', Math.min(5, Math.round(airT * 8)), px, pz, 'in the air ' + airT.toFixed(2) + ' s at ' + Math.round(speed * 3.6) + ' km/h'); airT = 0; }
    // the body's pitch / roll rate, the vertical knock
    const pr = Math.abs(v.R[7] - pPitch) / dt, rr = Math.abs(v.R[1] - pRoll) / dt, dvy = Math.abs(v.vy - pVy);
    if (pr > 1.4 || rr > 1.4) once('jolt', Math.min(5, Math.round(Math.max(pr, rr))), px, pz, (pr > rr ? 'pitch ' : 'roll ') + Math.max(pr, rr).toFixed(1) + ' rad/s at ' + Math.round(speed * 3.6) + ' km/h');
    if (dvy > 3) once('bump', Math.min(5, Math.round(dvy)), px, pz, 'vertical speed changed ' + dvy.toFixed(1) + ' m/s in a step');
    pPitch = v.R[7]; pRoll = v.R[1]; pVy = v.vy;
    // knocks: a wall, or nothing
    if (drive.hit > 0.05) hitAny = 0.5; else hitAny -= dt;
    if (drive.hit > 0.2 && offLine < r.hw + 1) {
        const ax = px + v.R[6] * 2.6, az = pz + v.R[8] * 2.6;
        if (insideBuilding(ax, v.py + 1, az) || insideBuilding(px, v.py + 1, pz)) once('hitWall', Math.min(5, Math.round(drive.hit * 5)), px, pz, 'a building hit ' + offLine.toFixed(1) + ' m from the street line');
    }
    if (pSpeed - speed > 0.4 && brake < 0.05 && hitAny <= 0) { if (slowT <= 0) slow0 = pSpeed; slowT = 0.3; }
    if (slowT > 0) { slowT -= dt; if (slow0 - speed > 4 && brake < 0.05 && hitAny <= 0) { once('stopNothing', Math.min(5, Math.round(slow0 - speed)), px, pz, Math.round(slow0 * 3.6) + ' -> ' + Math.round(speed * 3.6) + ' km/h, nothing hit'); slowT = 0; } }
    pSpeed = speed;
    // off the asphalt while on the line
    if (!onStreet(px, pz, 0.3) && offLine < 2.5 && !r.lane) offT += dt; else { if (offT > 0.6) once('offAsphalt', Math.min(5, Math.round(offT * 2)), px, pz, offT.toFixed(1) + ' s off the drawn asphalt on the street line'); offT = 0; }
    // stuck: put back further on
    if ((stuckT += dt) > 6) {
        const d = Math.sqrt((px - sx) ** 2 + (pz - sz) ** 2);
        if (d < 3) {                                                  // (what holds it: a wall ahead, no asphalt ahead, the slope)
            const ax = px + v.R[6] * 2.8, az = pz + v.R[8] * 2.8, why = insideBuilding(ax, v.py + 1, az) ? 'a building ahead' : !onStreet(ax, az, 0.3) ? 'no asphalt ahead' : Math.abs(v.R[7]) > 0.2 ? 'slope ' + Math.round(Math.abs(v.R[7]) * 100) + ' %' : drive.hit > 0.05 ? 'against something' : 'nothing found';
            if (offLine > r.hw + 0.5) once('botOff', 1, px, pz, 'stopped ' + offLine.toFixed(1) + ' m off the line (' + why + '): the bot missed the street, not the city');   // (its own error)
            else once('stuck', 5, px, pz, 'under 3 m in 6 s on the street: ' + why);
            reset('stuck', 25, px, pz); return;
        }
        stuckT = 0; sx = px; sz = pz;
    }
    // a dead end: the follower turned back
    if (F.uturn) { F.uturn = 0; once('deadEnd', 2, F.x, F.z, 'no way on for a car'); reset('deadEnd', 3, F.x, F.z); return; }
    // far from the line (it missed a turn): back on it
    if (offLine > r.hw + 12) { once('lost', 3, px, pz, 'the car ended ' + Math.round(offLine) + ' m from the street line'); reset('lost', 10, px, pz); }
}
export function botCoverage() {
    const V = botDrive.F ? botDrive.F.visits : null; if (!V) return 0;
    let n = 0; const R = world.area.roads; for (let i = 0; i < R.length; i++) if (V[i] && !R[i].steps && !R[i].lane) n++;
    botDrive.driven = n; return n;
}
