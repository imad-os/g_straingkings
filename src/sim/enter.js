// Getting into cars and out of them (Phase 2, DESIGN.md 6: A / OK = enter a vehicle, exit it). On foot near a car (parked,
// one the player left, or traffic that has stopped): he walks to the driver's door (the car's left: Morocco drives on the
// right), pulls the driver out of a traffic car (the driver runs off), sits down and drives it away; the car keeps its
// style and paint. Getting out: the car slows to a stop first, he gets up out of the seat at the door, and the car stays
// there (world.cars.left, the 8 most recent). Two-wheelers (Phase 3): he steps to its left side and swings onto the seat,
// rides it in sight (src/sim/player.js rideSync), gets off at a stop and leaves it on its stand; a hard hit throws him off
// (it lies on its side, he falls and gets up, hurt by the speed of the hit). No allocation per step.
import { world, isBike } from '../world/world.js';
import { ejectPerson, clipOf } from '../world/people.js';
import { player, placePlayer, hidePlayer, knockDown } from './player.js';
import { hurtPlayer } from './agents.js';
import { drive, enterCar, leaveCar, carOrigin, setCondition } from './drive.js';
import { leftCar, wreck } from './wreck.js';
import { takePoliceCar } from './police.js';
import { crime } from './combat.js';

const STYLES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus'];
const LISTS = [];
export const seq = { on: false, kind: 0, list: null, car: null, t: 0, phase: 0, dx: 0, dz: 0, steal: false, near: null, nearList: null };
const ORG = new Float32Array(3);

// the car he could get into: within 3.4 m of him, the nearest (traffic only when stopped)
export function carNear() {
    seq.near = null; seq.nearList = null;
    const C = world.cars; if (!C || !player.on) return null;
    let best = 3.4 * 3.4;
    if (!LISTS.length) LISTS.push(C.parked, C.left, C.moving, C.police);
    for (let l = 0; l < LISTS.length; l++) {
        const list = LISTS[l];
        for (let i = 0; i < list.length; i++) {
            const c = list[i], dx = c.x - player.x, dz = c.z - player.z, d = dx * dx + dz * dz;
            if (d < best && c.si !== 8 && !c.npc && !c.wreck && c !== wreck.rec && (list === C.parked || list === C.left || c.v < 1.5 && (list === C.moving || c.mode >= 3 && c.mode !== 4))) { best = d; seq.near = c; seq.nearList = list; }
        }
    }
    return seq.near;
}
// the driver's door of a car at (x, z) facing h: 1.25 m to its left, 0.35 m ahead of its middle
function door(c) {
    const hx = Math.sin(c.h), hz = Math.cos(c.h), b = isBike(c.si), side = b ? 0.72 : 1.25, ahead = b ? -0.15 : 0.35;   // (a bike: beside its seat)
    seq.dx = c.x + hz * side + hx * ahead; seq.dz = c.z - hx * side + hz * ahead;
}

export function startEnter() {
    const c = carNear(); if (!c || seq.on) return false;
    seq.on = true; seq.kind = 0; seq.car = c; seq.list = seq.nearList; seq.t = 0; seq.phase = 0; seq.steal = seq.list === world.cars.moving;
    if (seq.steal) c.v = 0;
    door(c);
    return true;
}
// one step of getting in; returns true when he is in (main switches to the car)
export function stepEnter(dt) {
    const c = seq.car, p = player;
    seq.t += dt;
    if (seq.phase === 0) {                                           // walk to the door
        const dx = seq.dx - p.x, dz = seq.dz - p.z, d = Math.hypot(dx, dz);
        if (seq.steal) c.v = 0;
        if (d < 0.25 || seq.t > 2.5) {
            p.x = seq.dx; p.z = seq.dz; p.h = p.wantH = Math.atan2(c.x - p.x, c.z - p.z); p.speed = 0;   // facing the car
            seq.phase = seq.steal ? 1 : 2; seq.t = 0;
            act(seq.steal ? 'push' : 'interact', 0);
        } else {
            p.h = Math.atan2(dx, dz); p.speed = Math.min(3.3, 1.5 + d);
            p.x += dx / d * p.speed * dt; p.z += dz / d * p.speed * dt;
            p.act = null;
        }
        return false;
    }
    if (seq.phase === 1) {                                           // pull the driver out: he runs off
        act('push', seq.t);
        if (seq.t > 0.7) { ejectPerson(seq.dx + Math.sin(c.h) * 0.2, c.y + 0.15, seq.dz + Math.cos(c.h) * 0.2, p.x, p.z); crime(p.x, p.z, 1); seq.phase = 2; seq.t = 0; }   // a carjacking: seen, it counts
        return false;
    }
    if (seq.phase === 2) {                                           // sit down into the seat (onto a bike: quicker)
        const bike = isBike(c.si);
        act('sitEnter', seq.t * (bike ? 2.4 : 1.6));
        if (seq.t > (bike ? 0.42 : 0.65)) {
            const list = seq.list, i = list.indexOf(c);
            const cx = c.x, cz = c.z, ch = c.h, cs = c.si, cc = c.c, chp = c.hp;
            if (list === world.cars.moving) { c.far = true; c.x = 1e9; c.road = null; }      // its slot drives on somewhere else later
            else if (list === world.cars.police) takePoliceCar(c);                         // (its record goes back to the pool)
            else if (i >= 0) list.splice(i, 1);
            if (list === world.cars.parked && c.tile) { const k = c.tile.parked.indexOf(c); if (k >= 0) c.tile.parked.splice(k, 1); }
            enterCar(cx, cz, ch, STYLES[cs] || 'hatch', cc, false);
            if (chp != null && list === world.cars.left) setCondition(chp);   // (the condition he left it in)
            p.act = null; hidePlayer(); if (bike) player.P.on = true;          // (on a bike he stays in sight: main.js rideSync)
            seq.on = false;
            return true;
        }
    }
    return false;
}
// getting out: from the driver's seat at the door, standing up; the car stays where it stopped
export function startExit() {
    if (seq.on || !drive.on) return false;
    seq.on = true; seq.kind = 1; seq.t = 0; seq.phase = 0;
    return true;
}
export function stepExit(dt) {
    const v = drive.veh, R = v.R;
    seq.t += dt;
    if (seq.phase === 0) {                                           // the car slows to a stop
        v.input.throttle = 0; v.input.brake = 1; v.input.steer = 0;
        if (Math.abs(v.fwdSpeed) < 1.2 || seq.t > 3) {
            carOrigin(ORG);
            const yaw = v.yaw(), C = world.cars, bike = isBike(drive.si);
            const rec = { style: STYLES[drive.si], si: drive.si, x: ORG[0], y: ORG[1], z: ORG[2], h: yaw, c: drive.paint, lights: drive.si === 3 && drive.hp > 0 ? 2 : 0, lean: bike ? -0.13 : 0, hp: 100, dk: 0, wreck: false, fireT: 0 };
            C.left.push(rec); leftCar(rec);
            let n = 0; for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) n++;
            if (n > 8) for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) { C.left.splice(i, 1); break; }   // the oldest he left (not the fight club's)
            leaveCar();
            const off = bike ? 0.75 : 1.25;
            placePlayer(ORG[0] + R[0] * off, ORG[2] + R[2] * off, yaw - Math.PI / 2);
            seq.phase = 1; seq.t = 0;
        }
        return false;
    }
    act('sitExit', seq.t * 1.5);
    if (seq.t > 0.75) { player.act = null; seq.on = false; return true; }
    return false;
}
// thrown off a two-wheeler by a hard hit (v: the speed into it, m/s): the bike stays on its side, he lands ahead of it
export function bailOut(v, quiet) {                                  // quiet: the fate's own screen plays (no fall, no hurt)
    if (!drive.on || !isBike(drive.si)) return;
    const b = drive.veh, R = b.R, C = world.cars; carOrigin(ORG);
    const yaw = b.yaw(), fx = Math.sin(yaw), fz = Math.cos(yaw), side = b.lean > 0 ? 1 : -1;
    const rec = { style: STYLES[drive.si], si: drive.si, x: ORG[0], y: ORG[1], z: ORG[2], h: yaw, c: drive.paint, lights: 0, lean: side * 1.42, hp: 100, dk: 0, wreck: false, fireT: 0 };
    C.left.push(rec); leftCar(rec);
    let n = 0; for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) n++;
    if (n > 8) for (let i = 0; i < C.left.length; i++) if (!C.left[i].fixed) { C.left.splice(i, 1); break; }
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
