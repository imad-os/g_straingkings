// Getting into cars and out of them (Phase 2, DESIGN.md 6: A / OK = enter a vehicle, exit it). On foot near a car (parked,
// one the player left, or traffic that has stopped): he walks to the driver's door (the car's left: Morocco drives on the
// right), pulls the driver out of a traffic car (who then resists, attacks or runs: main.js carjacked), sits down and drives it away; the car keeps its
// style and paint. Getting out: the car slows to a stop first, he gets up out of the seat at the door, and the car stays
// there (world.cars.left, the 8 most recent). Two-wheelers (Phase 3): he steps to its left side and swings onto the seat,
// rides it in sight (src/sim/player.js rideSync), gets off at a stop and leaves it on its stand; a hard hit throws him off
// (it lies on its side, he falls and gets up, hurt by the speed of the hit). No allocation per step.
import { world, standing, isBike, isBig, HALF_L, BOX_W } from '../world/world.js';
import { ejectPerson, clipOf } from '../world/people.js';
import { player, placePlayer, hidePlayer, knockDown } from './player.js';
import { hurtPlayer } from './agents.js';
import { drive, enterCar, leaveCar, carOrigin, setCondition, setUpgrades } from './drive.js';
import { leftCar, wreck } from './wreck.js';
import { setFuel } from './drive.js';
import { ownFuel } from './garage.js';
import { takePoliceCar } from './police.js';
import { crime } from './combat.js';
import { isCriminal } from './career.js';   // (0.40.0: an officer takes only his own patrol car)
import { doorDims } from '../world/car.js';
import { seatAt, doorOfSeat, doorOf, doorStand, pickSeat, toLocal, seatCount } from './seats.js';   // (0.65.0 every seat, by its own door)

export const STYLES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];
const LISTS = [];
// (0.10.8) what the pulled-out driver does next: main.js (resist, attack, or run)
export const enterHooks = { jacked: null, alarm: null, canExit: null };   // (0.67.0 canExit: Play together, not out of the friend's car at speed)
// (0.67.0 Play together) the friend's car when he is in it (src/main.js coopStep fills it): got into as a parked car, by a free seat
export const coopCars = [];
export const seq = { on: false, kind: 0, list: null, car: null, t: 0, phase: 0, dx: 0, dz: 0, steal: false, near: null, nearList: null, own: false, h0: 0, seat: 0 };   // (0.65.0 seat: the one he goes to / leaves; kind 2: changing seats)
// the driver's door (0.8.0, owner: "he sits outside; he should open the door, get inside, then sit"): a: 0 shut .. 1 open;
// car: the record it belongs to, or null = his car (src/main.js draws the leaf and the doorway: src/world/car.js buildDoor)
export const carDoor = { a: 0, car: null, si: 0, close: false, door: 0 };   // (0.65.0 door: which of the car's doors, src/sim/seats.js)
// the driver's seat in the car's frame (x toward the door, y up, z ahead); any seat: src/sim/seats.js seatAt
export function seatLocal(si, out) { return seatAt(si, 0, out); }
export function doorStep(dt) {                                       // the door swinging shut after him
    if (!carDoor.close) return;
    carDoor.a -= dt / 0.35;
    if (carDoor.a <= 0) { carDoor.a = 0; carDoor.close = false; carDoor.car = null; }
}
const SL = new Float32Array(3);
function smooth(k) { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); }
function turnTo(a, b, k) { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return a + d * k; }
// his body placed by hand (not by the walk): at (x, y, z) facing h
function placeBody(x, y, z, h) { const P = player.P; P.on = true; P.x = P.rx = x; P.y = y; P.z = P.rz = z; P.h = P.rh = h; P.lean = 0; }
const ORG = new Float32Array(3);

// the car he could get into: within 3.4 m of him, the nearest (traffic only when stopped)
export function carNear() {
    seq.near = null; seq.nearList = null;
    const C = world.cars; if (!C || !player.on) return null;
    let best = 3.4 * 3.4;
    if (!LISTS.length) LISTS.push(C.parked, C.left, C.moving, C.police, coopCars);
    for (let l = 0; l < LISTS.length; l++) {
        const list = LISTS[l];
        for (let i = 0; i < list.length; i++) {
            const c = list[i], dx = c.x - player.x, dz = c.z - player.z;
            let d = dx * dx + dz * dz;
            if (isBig(c.si) && d < 100) {                                // (0.18.0 a bus or a truck: from its side, not its middle)
                const s = Math.sin(c.h), k = Math.cos(c.h), ex = Math.max(0, Math.abs(dz * s - dx * k) - BOX_W[c.si]), ez = Math.max(0, Math.abs(dx * s + dz * k) - HALF_L[c.si]);
                const e = Math.sqrt(ex * ex + ez * ez) + 1.0; d = e * e;
            }
            if (d < best && !c.npc && !c.wreck && (isCriminal() || (list !== C.police && (c.si !== 3 || c.patrol))) && c !== wreck.rec && !(c.hp <= 0) && (list === C.parked || list === C.left || c.v < 1.5 && (list === coopCars || list === C.moving || c.mode >= 3 && c.mode !== 4))) { best = d; seq.near = c; seq.nearList = list; }
        }
    }
    return seq.near;
}
// where he stands by the door of seat s of a car (0.65.0: any of its doors; the driver's: 1.25 m to its left, as before)
const DS = new Float32Array(3);
function door(c, s) {
    doorStand(c.si, doorOfSeat(c.si, s | 0), DS);
    const hx = Math.sin(c.h), hz = Math.cos(c.h);
    seq.dx = c.x + hz * DS[0] + hx * DS[2]; seq.dz = c.z - hx * DS[0] + hz * DS[2];
}
// (0.18.0) the way round a long vehicle's nose when he is on the other side of it from its door: two points to walk first
const VIA = new Float32Array(4);
let via = 0, viaN = 0;
function around(c) {
    via = viaN = 0; if (!isBig(c.si)) return;
    const D = doorOf(c.si, doorOfSeat(c.si, seq.seat)) || doorDims(STYLES[c.si]), s = Math.sin(c.h), k = Math.cos(c.h), lx = (player.x - c.x) * k - (player.z - c.z) * s, lz = (player.x - c.x) * s + (player.z - c.z) * k;
    if (lx * D.side >= D.W2 || lz > HALF_L[c.si] + 0.4) { if (lx * D.side >= 0) return; }
    const x = D.W2 + 0.8, z = HALF_L[c.si] + 0.9;
    if (lz <= HALF_L[c.si] + 0.4) { VIA[0] = c.x - k * D.side * x + s * z; VIA[1] = c.z + s * D.side * x + k * z; viaN = 1; }
    VIA[viaN * 2] = c.x + k * D.side * x + s * z; VIA[viaN * 2 + 1] = c.z - s * D.side * x + k * z; viaN++;
}

export function startEnter() {
    const c = carNear(); if (!c || seq.on) return false;
    seq.on = true; seq.kind = 0; seq.car = c; seq.list = seq.nearList; seq.t = 0; seq.phase = 0; seq.steal = seq.list === world.cars.moving; seq.own = false;
    if (seq.steal) c.v = 0;
    else if (seq.list === world.cars.parked && !c.own && !c.picked && enterHooks.alarm) enterHooks.alarm(c);   // (0.34.0: a picked lock stays quiet)   // (0.16.4: a parked car broken into: maybe its alarm)
    // (0.65.0) the seat of the door nearest him; the driver's when there is a driver to pull out (traffic, a police car in use)
    toLocal(c.x, c.z, c.h, player.x, player.z, DS);
    seq.seat = isBike(c.si) || seq.steal || (seq.list === world.cars.police && !c.patrol) ? 0 : Math.max(0, pickSeat(c.si, DS[0], DS[2], c.seatsT | 0, -1));   // (0.67.0 seatsT: the friend's seat in his car)
    door(c, seq.seat); around(c);
    return true;
}
// one step of getting in; returns true when he is in (main switches to the car)
export function stepEnter(dt) {
    const c = seq.car, p = player;
    seq.t += dt;
    if (seq.phase === 0) {                                           // walk to the door
        const walk = via < viaN, dx = (walk ? VIA[via * 2] : seq.dx) - p.x, dz = (walk ? VIA[via * 2 + 1] : seq.dz) - p.z, d = Math.hypot(dx, dz);
        if (seq.steal) c.v = 0;
        if (walk && (d < 0.3 || seq.t > 3.5)) { if (seq.t > 3.5) { p.x += dx; p.z += dz; } via++; seq.t = 0; return false; }
        if (!walk && (d < 0.25 || seq.t > 2.5)) {
            p.wantH = Math.atan2(c.x - seq.dx, c.z - seq.dz); p.speed = 0;   // facing the car (0.74.0: the last step to the door and the turn to it in the next moments, not in one frame)
            seq.phase = seq.steal ? 1 : 2; seq.t = 0;
            act(seq.steal ? 'push' : 'interact', 0);
        } else {
            p.h = Math.atan2(dx, dz); p.speed = Math.min(3.3, 1.5 + d);
            p.x += dx / d * p.speed * dt; p.z += dz / d * p.speed * dt;
            p.act = null;
        }
        return false;
    }
    if (seq.phase === 1 || seq.phase === 2) { const k = Math.min(1, dt * 14); p.x += (seq.dx - p.x) * k; p.z += (seq.dz - p.z) * k; p.h = turnTo(p.h, p.wantH, k); }
    if (seq.phase === 1) {                                           // pull the driver out: he runs off
        act('push', seq.t);
        if (!isBike(c.si)) { carDoor.car = c; carDoor.si = c.si; carDoor.door = 0; carDoor.close = false; carDoor.a = Math.min(1, seq.t / 0.35); }
        if (seq.t > 0.7) { const Q = ejectPerson(seq.dx + Math.sin(c.h) * 0.2, c.y + 0.15, seq.dz + Math.cos(c.h) * 0.2, p.x, p.z); crime(p.x, p.z, 6); if (Q && enterHooks.jacked) enterHooks.jacked(Q); seq.phase = 2; seq.t = 0; }   // (0.10.8: the driver reacts, main.js carjacked)   // a carjacking: seen, it counts
        return false;
    }
    const bike = isBike(c.si);
    if (seq.phase === 2 && !bike) {                                  // a car: the door opens
        carDoor.car = c; carDoor.si = c.si; carDoor.door = Math.max(0, doorOfSeat(c.si, seq.seat)); carDoor.close = false;
        if (seq.steal) carDoor.a = 1; else { act('interact', seq.t * 1.4); carDoor.a = smooth(seq.t / 0.45); }
        if (seq.t > (seq.steal ? 0.05 : 0.45)) { seq.phase = 3; seq.t = 0; seq.h0 = p.h; seq.own = true; }
        return false;
    }
    if (seq.phase === 3) {                                           // in through the doorway, turning, down into the seat
        const k = smooth(seq.t / 0.8), cs = Math.cos(c.h), sn = Math.sin(c.h);
        seatAt(c.si, seq.seat, SL);
        const sx = c.x + SL[0] * cs + SL[2] * sn, sz = c.z - SL[0] * sn + SL[2] * cs;
        const gy = p.y;
        act('sitEnter', seq.t * 1.2);
        placeBody(seq.dx + (sx - seq.dx) * k, gy + (c.y + SL[1] - gy) * smooth((seq.t - 0.35) / 0.45), seq.dz + (sz - seq.dz) * k, turnTo(seq.h0, c.h, smooth(seq.t / 0.6)));
        if (seq.t <= 0.8) return false;
    }
    if (seq.phase === 2 || seq.phase === 3) {                        // (a bike: onto the seat, quicker)
        if (bike) act('sitEnter', seq.t * 2.4);
        if (!bike || seq.t > 0.42) {
            const list = seq.list, i = list.indexOf(c);
            const cx = c.x, cz = c.z, ch = c.h, cs = c.si, cc = list === coopCars ? Float32Array.from(c.c) : c.c, chp = c.hp;   // (0.67.0: the friend's car's paint copied: his record keeps changing)
            if (list === world.cars.moving) { c.far = true; c.x = 1e9; c.road = null; }      // its slot drives on somewhere else later
            else if (list === world.cars.police) { takePoliceCar(c); crime(cx, cz, 9); }   // (its record goes back to the pool; a police car taken: src/sim/police.js)
            else if (i >= 0) list.splice(i, 1);
            if (list === world.cars.parked && c.tile) { const k = c.tile.parked.indexOf(c); if (k >= 0) c.tile.parked.splice(k, 1); c.on = false; c.taken = true; }   // (0.10.8: its place stays empty; it was never taken off its tile before)
            const cown = c.own | 0, cup = c.up | 0, cpat = !!c.patrol, cmdl = c.mdl | 0;
            enterCar(cx, cz, ch, STYLES[cs] || 'hatch', cc, false);
            drive.own = cown; drive.patrol = cpat; drive.mdl = cmdl; setUpgrades(cup); if (drive.style === 'tesla') drive.trk = c.trk === 0 ? 0 : 1;   // (0.39.0: a Tesla's tracker, out only at Mourad's)                             // (0.14.0: one of his own vehicles: src/sim/garage.js)
            drive.seat = seq.seat < seatCount(cs) ? seq.seat : 0;   // (0.65.0: the seat he sat in)
            drive.net = c.net | 0;                                            // (0.67.0 Play together: a shared car keeps its id)
            if (c.depot) crime(cx, cz, 12);
            if (list === world.cars.parked && !c.fixed && !c.mission) crime(cx, cz, 12);   // a parked car stolen (seen from near: src/sim/police.js)
            if (chp != null && list === world.cars.left) setCondition(chp);   // (the condition he left it in)
            setFuel(c.fu != null ? c.fu : cown ? ownFuel(cown) : cpat ? 1 : 0.3 + ((c.x * 13 + c.z * 7) % 1 + 1) % 1 * 0.6);   // (0.58.0: the tank as it was; a car in the street: 30 to 90 %)
            p.act = null; hidePlayer(); player.P.on = true;                 // (he stays in sight, in the seat: main.js rider)
            if (!bike) { carDoor.car = null; carDoor.close = true; }                // the door shuts after him
            seq.on = false; seq.own = false;
            return true;
        }
    }
    return false;
}
// getting out: from the driver's seat at the door, standing up; the car stays where it stopped
export function startExit() {
    if (seq.on || !drive.on || (enterHooks.canExit && !enterHooks.canExit())) return false;
    seq.on = true; seq.kind = 1; seq.t = 0; seq.phase = 0; seq.own = false; seq.seat = drive.seat | 0;   // (0.65.0: out by his own seat's door)
    return true;
}
let exitRec = null;
export function stepExit(dt) {
    const v = drive.veh, R = v.R;
    seq.t += dt;
    if (seq.phase === 0) {                                           // the car slows to a stop
        v.input.throttle = 0; v.input.brake = 1; v.input.steer = 0;
        if (Math.abs(v.fwdSpeed) < 1.2 || seq.t > 3) {
            if (!isBike(drive.si)) { seq.phase = 4; seq.t = 0; carDoor.car = null; carDoor.si = drive.si; carDoor.door = Math.max(0, doorOfSeat(drive.si, seq.seat)); carDoor.close = false; return false; }   // a car: the door first
            carOrigin(ORG);
            const yaw = v.yaw(), C = world.cars, bike = isBike(drive.si);
            const rec = standing({ style: STYLES[drive.si], si: drive.si, kvx: 0, kvz: 0, kw: 0, x: ORG[0], y: ORG[1], z: ORG[2], h: yaw, c: drive.paint, lights: (drive.si === 3 || drive.patrol) && drive.hp > 0 ? 2 : 0, lean: bike ? -0.13 : 0, hp: 100, dk: 0, wreck: false, fireT: 0, patrol: drive.patrol, mdl: drive.mdl, own: drive.own, patrol: drive.patrol, mdl: drive.mdl, up: drive.up, trk: drive.trk, tesla: drive.style === 'tesla' });
            C.left.push(rec); leftCar(rec);
            let n = 0; for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) n++;
            if (n > 8) for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed && !C.left[i].own && !C.left[i].patrol) { C.left.splice(i, 1); break; }   // the oldest he left (not the fight club's)
            leaveCar();
            const off = bike ? 0.75 : 1.25;
            placePlayer(ORG[0] + R[0] * off, ORG[2] + R[2] * off, yaw - Math.PI / 2);
            seq.phase = 1; seq.t = 0;
        }
        return false;
    }
    if (seq.phase === 4) {                                           // the door opens, he is still in his seat
        v.input.throttle = 0; v.input.brake = 1; v.input.steer = 0;
        carDoor.a = smooth(seq.t / 0.4);
        if (seq.t < 0.4) return false;
        carOrigin(ORG);
        const yaw = v.yaw(), C = world.cars;
        const rec = standing({ style: STYLES[drive.si], si: drive.si, kvx: 0, kvz: 0, kw: 0, x: ORG[0], y: ORG[1], z: ORG[2], h: yaw, c: drive.paint, lights: (drive.si === 3 || drive.patrol) && drive.hp > 0 ? 2 : 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, patrol: drive.patrol, mdl: drive.mdl, own: drive.own, patrol: drive.patrol, mdl: drive.mdl, up: drive.up, trk: drive.trk, tesla: drive.style === 'tesla' });
        C.left.push(rec); leftCar(rec);
        let n = 0; for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) n++;
        if (n > 8) for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed && !C.left[i].own && !C.left[i].patrol) { C.left.splice(i, 1); break; }
        leaveCar();
        carDoor.car = rec; exitRec = rec;
        door(rec, seq.seat);                                         // where he will stand: by his seat's door
        placePlayer(seq.dx, seq.dz, yaw - Math.PI / 2 * exitSide(rec.si)); seq.own = true; seq.phase = 5; seq.t = 0;   // (0.74.0: on into phase 5 at once: for one frame he was drawn standing outside, then back in his seat)
    }
    if (seq.phase === 5) {                                           // out of the seat, through the doorway, standing up
        const c = exitRec, k = smooth(seq.t / 0.8), cs = Math.cos(c.h), sn = Math.sin(c.h);
        seatAt(c.si, seq.seat, SL);
        const sx = c.x + SL[0] * cs + SL[2] * sn, sz = c.z - SL[0] * sn + SL[2] * cs, gy = player.y, sd = exitSide(c.si);
        act('sitExit', seq.t * 1.4);
        placeBody(sx + (seq.dx - sx) * k, c.y + SL[1] + (gy - c.y - SL[1]) * smooth(seq.t / 0.45), sz + (seq.dz - sz) * k, turnTo(c.h, c.h - Math.PI / 2 * sd, smooth(seq.t / 0.7)));
        if (seq.t < 0.8) return false;
        player.x = seq.dx; player.z = seq.dz; player.h = player.wantH = c.h - Math.PI / 2 * sd; carDoor.close = true; seq.own = false;
        player.act = null; seq.on = false; return true;
    }
    act('sitExit', seq.t * 1.5);
    if (seq.t > 0.75) { player.act = null; seq.on = false; return true; }
    return false;
}
// the side his seat's door is on (1: the driver's side), to face away from the car getting out
function exitSide(si) { const D = doorOf(si, doorOfSeat(si, seq.seat)) || doorDims(STYLES[si]); return D ? D.side : 1; }
// (0.65.0) changing seats without getting out (the car stands still): from seat a to seat b in 0.7 s, ducking between them;
// main.js draws him there (rider) and lets him drive once he is in the driver's seat
export const sw = { from: 0, to: 0, k: 1 };
export function startSwitch(to) {
    if (seq.on || !drive.on || drive.veh.bike || to < 0 || to === drive.seat) return false;
    seq.on = true; seq.kind = 2; seq.t = 0; sw.from = drive.seat | 0; sw.to = to; sw.k = 0;
    return true;
}
export function stepSwitch(dt) {
    seq.t += dt; sw.k = smooth(seq.t / 0.7);
    if (seq.t < 0.7) return false;
    drive.seat = sw.to; sw.k = 1; seq.on = false; return true;
}
// thrown off a two-wheeler by a hard hit (v: the speed into it, m/s): the bike stays on its side, he lands ahead of it
export function bailOut(v, quiet) {                                  // quiet: the fate's own screen plays (no fall, no hurt)
    if (!drive.on || !isBike(drive.si)) return;
    const b = drive.veh, R = b.R, C = world.cars; carOrigin(ORG);
    const yaw = b.yaw(), fx = Math.sin(yaw), fz = Math.cos(yaw), side = b.lean > 0 ? 1 : -1;
    const rec = standing({ style: STYLES[drive.si], si: drive.si, kvx: 0, kvz: 0, kw: 0, x: ORG[0], y: ORG[1], z: ORG[2], h: yaw, c: drive.paint, lights: 0, lean: side * 1.42, hp: 100, dk: 0, wreck: false, fireT: 0, own: drive.own, patrol: drive.patrol, mdl: drive.mdl, up: drive.up, trk: drive.trk, tesla: drive.style === 'tesla' });
    C.left.push(rec); leftCar(rec);
    let n = 0; for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) n++;
    if (n > 8) for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed && !C.left[i].own && !C.left[i].patrol) { C.left.splice(i, 1); break; }
    leaveCar();
    const throwD = Math.min(3.5, 0.8 + v * 0.18);
    placePlayer(ORG[0] + fx * throwD + R[0] * 0.4 * side, ORG[2] + fz * throwD + R[2] * 0.4 * side, yaw + Math.PI);
    if (quiet) return;
    knockDown(3.2);
    hurtPlayer(Math.max(0, Math.min(70, (v - 4) * 5.5)), ORG[0], ORG[2]);
}
// an action clip on the player (frames from time t, in s)
function act(name, t) {
    const P = player.P, c = clipOf(name); if (!c) return;
    player.act = name; P.clip = c; P.frame = Math.min(c.n - 1, t * 30); P.w2 = 0;
}
