// The test car (Phase 1, DESIGN.md 14): a petit taxi to drive around the whole city with the owner's car physics
// (src/sim/vehicle.js: four suspended wheels, tyre grip, weight transfer, engine and automatic gearbox). It drives on the
// surface the city draws (the street's height along its centre line, the kerb onto pavements and lanes, the hills), stops
// against building walls and parked cars, and falls back onto the nearest street if it ever ends up in the sea.
// Controller: left stick steer, ZR gas, ZL brake / reverse, B handbrake, Y view, A get out. Remote: ▲ gas, ▼ brake /
// reverse, ◀ ▶ steer. Chase camera (near, far, bonnet). Nothing is allocated per step.
import { Vehicle, SPECS } from './vehicle.js';
import { Bike, BIKE_SPECS } from './bike.js';
import { STYLES } from '../world/car.js';
import { BIKES } from '../world/bike.js';
import { world, standing, heightAt, footAt, GQ, groundQ, groundV, onStreet, nearestRoad, COLL_R, COLL_S, HALF_L, BOX_W, isBig, insideBuilding, IBQ, insideBuildingQ } from '../world/world.js';
import { focusCollision } from './focus.js';
import { carDamage } from './wreck.js';

// each body style: its size and wheels (src/world/car.js STYLES) and an everyday engine (real numbers, Tangier TAXI's city
// steering): the petit taxi / hatchback (1.5 diesel), the saloon (1.6 diesel), the van (1.9 diesel)
function dimsOf(style) {
    const B = BIKES[style];
    if (B) return { bike: true, w: B.W, l: B.L, h: B.H, cg: B.cg, wb: B.wb, r: B.r, front: B.L / 2, back: -B.L / 2, cr: B.cr, cs: B.cs,
        wheels: [{ x: 0, y: B.r, z: B.wb / 2, r: B.r }, { x: 0, y: B.r, z: -B.wb / 2, r: B.r }] };
    const ST = STYLES[style], W2 = ST.W / 2, WB = ST.wb, zf = WB / 2 - 0.05 + (style === 'van' ? 0.1 : 0), zr = -WB / 2 - 0.05;
    const si = STYLE_NAMES.indexOf(style);
    const wx = W2 - (ST.truck ? 0.17 : 0.12);
    return { bike: false, cr: COLL_R[si], cs: COLL_S[si], w: ST.W, l: ST.L, h: ST.H, cg: Math.min(0.62, ST.H * 0.38), front: ST.L / 2, back: -ST.L / 2,
        wheels: [{ x: wx, y: ST.r, z: zf, r: ST.r }, { x: -wx, y: ST.r, z: zf, r: ST.r }, { x: wx, y: ST.r, z: zr, r: ST.r }, { x: -wx, y: ST.r, z: zr, r: ST.r }] };
}
const CITY = { cl: 0, nitro: 0, drive: 'f', turbo: 1, cyl: 4, diesel: 1, shift: 0.4, steerFade: 0.02, steerSlack: 0.03, steerCatch: 0, steerRate: 3.6 };
const CAR_SPECS = {
    hatch: Object.assign({ model: 'hatch', cls: 'T', mass: 1180, power: 66, torque: 200, rpm: 4600, gears: [3.73, 2.05, 1.32, 0.97, 0.76], final: 4.21, cda: 0.68, mu: 1.0, steer: 0.7 }, CITY),
    sedan: Object.assign({ model: 'sedan', cls: 'T', mass: 1340, power: 85, torque: 250, rpm: 4500, gears: [3.73, 2.05, 1.32, 0.97, 0.78, 0.64], final: 4.07, cda: 0.66, mu: 1.0, steer: 0.66 }, CITY),
    van: Object.assign({ model: 'van', cls: 'T', mass: 1720, power: 75, torque: 250, rpm: 4200, gears: [4.0, 2.2, 1.4, 1.0, 0.8], final: 4.3, cda: 0.92, mu: 0.96, steer: 0.6 }, CITY),
    police: Object.assign({ model: 'police', cls: 'T', mass: 1390, power: 110, torque: 300, rpm: 4600, gears: [3.73, 2.05, 1.32, 0.97, 0.78, 0.64], final: 4.07, cda: 0.68, mu: 1.04, steer: 0.68 }, CITY),
    pickup: Object.assign({ model: 'pickup', cls: 'T', mass: 1950, power: 110, torque: 350, rpm: 4000, gears: [4.2, 2.4, 1.5, 1.0, 0.8, 0.66], final: 3.9, cda: 1.02, mu: 0.98, steer: 0.58 }, CITY),   // a 2.4 diesel double cab
    taxi: Object.assign({ model: 'taxi', cls: 'T', mass: 1180, power: 66, torque: 200, rpm: 4600, gears: [3.73, 2.05, 1.32, 0.97, 0.76], final: 4.21, cda: 0.7, mu: 1.0, steer: 0.7 }, CITY),   // (a petit taxi: the hatch's 1.5 diesel)
    c3: Object.assign({ model: 'c3', cls: 'T', mass: 1090, power: 61, torque: 118, rpm: 5750, gears: [3.42, 1.95, 1.36, 1.05, 0.85], final: 4.19, cda: 0.66, mu: 1.0, steer: 0.72 }, CITY, { diesel: 0, turbo: 0, cyl: 3 }),   // (his own Citroën C3: the 1.2 PureTech 82)
    // (0.18.0) the big ones: heavy, rear-driven diesels geared for ~80-90 km/h
    bus: Object.assign({ model: 'bus', cls: 'T', mass: 10500, power: 175, torque: 760, rpm: 2500, gears: [5.6, 3.3, 2.1, 1.45, 1.05, 0.8], final: 4.8, cda: 4.6, mu: 0.92, steer: 0.68 }, CITY, { drive: 'r', cyl: 6, shift: 0.55, steerRate: 2.4 }),
    truck: Object.assign({ model: 'truck', cls: 'T', mass: 7500, power: 155, torque: 640, rpm: 2700, gears: [5.8, 3.4, 2.15, 1.45, 1.05, 0.8], final: 4.6, cda: 4.4, mu: 0.93, steer: 0.66 }, CITY, { drive: 'r', cyl: 6, shift: 0.55, steerRate: 2.6 }),
    tipper: Object.assign({ model: 'tipper', cls: 'T', mass: 9000, power: 175, torque: 780, rpm: 2600, gears: [5.8, 3.4, 2.15, 1.45, 1.05, 0.8], final: 4.7, cda: 4.2, mu: 0.93, steer: 0.66 }, CITY, { drive: 'r', cyl: 6, shift: 0.55, steerRate: 2.6 }),
    // (0.39.0) the Tesla Model 3 Long Range (owner's request): two motors, all wheels driven, one gear, full torque from rest
    tesla: Object.assign({ model: 'tesla', cls: 'T', mass: 1850, power: 300, torque: 493, rpm: 16000, gears: [1.0], final: 9.0, cda: 0.53, mu: 1.06, steer: 0.68 }, CITY, { drive: 'a', ev: 1, diesel: 0, turbo: 0, cyl: 0, shift: 0 }),
    suv: Object.assign({ model: 'suv', cls: 'T', mass: 1760, power: 125, torque: 320, rpm: 4800, gears: [3.8, 2.1, 1.4, 1.0, 0.8, 0.66], final: 3.9, cda: 0.95, mu: 1.0, steer: 0.62 }, CITY)   // a 2.0 diesel
};
const STYLE_NAMES = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];
for (const k in CAR_SPECS) SPECS['strait_' + k] = CAR_SPECS[k];
let DIMS = dimsOf('hatch');

export const drive = { seat: 0, net: 0, thrown: new Float32Array(12), thrownN: 0, trk: 0, up: 0, safe: false, own: 0, rams: 0, ramCops: 0, crashAt: -1e9, on: false, veh: null, vehs: {}, style: 'hatch', si: 0, dims: DIMS, paint: [0.16, 0.55, 0.66], view: 0, behind: false, steerNow: 0, hit: 0, eye: new Float32Array(3), look: new Float32Array(3), dir: new Float32Array(2),
    camInit: false, model: new Float32Array(3), stuckT: 0, kmh: 0, hitKind: 0, scrape: 0, slide: 0, crash: 0, hitX: 0.5, hitZ: 0.5, hitN: 0,
    hp: 100, dmg: 0, knockV: 0, knockT: 0, pull: 0, coughT: 0.5, coughOn: 0, t: 0, fireT: -1, lastDmg: 0, fuel: 1, fuelMsg: '' };   // (0.58.0 fuel: the tank, 0 .. 1)   // crash: a two-wheeler's hardest hit this step (m/s into it: he comes off above ~6)
const TMP = new Float32Array(3);
const NOW = new Float64Array(1);                   // (0.47.0) performance.now() of this step (pushDyn; in a typed array: no number boxed)
const LAND = new Float64Array(3);                 // (0.47.0) the last place it stood on its wheels above the sea: x, z, 1 once set

// ---------------------------------------------------------------- the ground under a wheel (what src/sim/vehicle.js asks)
// the street's height (its centre line) + the kerb off the asphalt; the slope from the street's height around the point
function surfY(x, z) { return footAt(x, z); }   // (0.84.0: the ground as drawn, was the nearest street's height)
const TQ = new Float64Array(2);                    // (the point through a typed array: the physics' calls box no number, 0.4.8)
const track = {
    query(x, z, hint, q) { TQ[0] = x; TQ[1] = z; return queryQ(q); }
};
function queryQ(q) {
    {
        // the ground as drawn (src/world/world.js groundAt: the asphalt and the kerbs on screen); its slope from four points around
        const x = TQ[0], z = TQ[1], e = 0.7, on = onStreet(x, z, 0);
        GQ[0] = x; GQ[1] = z; groundV(); const h0 = GQ[2];             // (0.44.3: groundV, the height left in GQ[2]: no number boxed)
        GQ[0] = x + e; groundV(); const ge = GQ[2]; GQ[0] = x - e; groundV(); const gw = GQ[2]; GQ[0] = x; GQ[1] = z + e; groundV(); const gs = GQ[2]; GQ[1] = z - e; groundV(); const gn = GQ[2];
        const gx = (ge - gw) / (2 * e), gz = (gs - gn) / (2 * e);
        const l = Math.sqrt(gx * gx + 1 + gz * gz);
        q.y = h0; q.nx = -gx / l; q.ny = 1 / l; q.nz = -gz / l;
        q.i = 0; q.s = 0; q.d = 0; q.off = on ? 0 : 1;
        return q;
    }
}
const Q = { y: 0.5, nx: 0.5, ny: 0.5, nz: 0.5, i: 0, s: 0, d: 0, off: 0 };   // (number fields as doubles from the start: one shape)   // (0.47.0: ny too; every field is written before it is read)

// ---------------------------------------------------------------- get in, get out
// the car of a style (hatch / sedan / van) at (x, z) facing heading; snap: onto the nearest street first (the test car)
export function enterCar(x, z, heading, style, paint, snap, keep) {
    style = style || 'hatch'; drive.seat = 0; drive.net = 0; drive.own = 0; drive.patrol = false; drive.siren = false; drive.mdl = 0; drive.trk = style === 'tesla' ? 1 : 0;                         // (0.14.0: src/sim/enter.js sets it again for one of his own)
    if (!drive.vehs[style]) { drive.vehs[style] = BIKES[style] ? new Bike(BIKE_SPECS[style], dimsOf(style)) : new Vehicle(CAR_SPECS[style], dimsOf(style)); drive.vehs[style].hint = 0; }
    drive.veh = drive.vehs[style]; drive.style = style; drive.si = STYLE_NAMES.indexOf(style); drive.dims = DIMS = drive.veh.dims || (drive.veh.dims = dimsOf(style));
    if (paint) drive.paint = paint;
    setUpgrades(0);                 // (0.32.0: the vehicle objects are kept per style: no tuning carried over)
    if (snap !== false && nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
    const v = drive.veh;
    v.setPose(x, surfY(x, z) + DIMS.cg + 0.35, z, heading);
    for (let i = 0; i < 30; i++) v.step(1 / 60, track, Q);              // settle on its springs
    v.vx = v.vz = 0;
    LAND[2] = 0;                                                        // (0.47.0: another car, another place: no last spot on land yet)
    drive.on = true; drive.camInit = false; drive.stuckT = 0; drive.steerNow = 0;
    if (!keep) { drive.fuel = 1; setCondition(100); }
}
// ---------------------------------------------------------------- the fuel (0.58.0, owner 2026-12-14: "cars should have a fuel
// indicator, and gas stations where I fill up"). The tank, 0 .. 1: a full one goes about 45 km (the game's distances, shorter
// than real life's so it matters in a town of a few km), a little at idle; empty, the engine stops (no drive, the brakes work).
// A police car on duty, the bus and a helicopter or plane never run dry. Filled at the fuel stations (src/sim/shops.js 'fuel').
export const TANK_L = { hatch: 45, sedan: 55, van: 70, police: 55, scooter: 7, moto: 14, pickup: 75, suv: 65, bus: 300, taxi: 50, c3: 45, truck: 300, tipper: 300, tesla: 0, pmoto: 18 };
const FUEL_KM = 45;
export function setFuel(f) { drive.fuel = Math.max(0, Math.min(1, f)); if (drive.veh) drive.veh.fuelCut = drive.hp <= 0 || drive.fuel <= 0; }
export const fuelFree = () => drive.style === 'bus' || drive.style === 'tesla';   // (the Tesla: electric) (0.64.0, owner: "police require to fill up the gas too": a patrol car, a police car, the police motorbike burn fuel and fill up at the pumps as any car)
export function fuelStep(dt) {
    if (!drive.on || drive.hp <= 0 || fuelFree() || drive.fuel <= 0) return;
    const was = drive.fuel, sp = Math.abs(drive.veh.fwdSpeed || 0);
    drive.fuel = Math.max(0, was - (sp * dt / (FUEL_KM * 1000)) - dt * 0.00002);   // (idle: 1 % in about 8 minutes)
    if (was > 0.12 && drive.fuel <= 0.12) drive.fuelMsg = 'fuelLow';
    if (drive.fuel <= 0) { drive.veh.fuelCut = true; drive.fuelMsg = 'fuelOut'; }
}
// ---------------------------------------------------------------- the vehicle's condition (0.7.1, owner 2026-11-29: "health
// points: it loses speed and control as it gets worse, smoke at 30 %, it catches fire at 0 %, side effects in between")
// 100 .. 0, lost in knocks harder than ~15 km/h (the speed into the wall or the other car; a heavy vehicle takes less), in
// gunfire (src/sim/agents.js hurtPlayer) and while it burns. What it does, from 100 down:
//   below 70 the engine is tired: less pull, a lower top speed (151 km/h at 70, ~80 at 30, ~50 at 10)
//   below 50 the steering pulls to one side (a bent track rod) as soon as it moves
//   from 60 grey smoke from the bonnet, thin wisps growing with the damage; at 30 the engine coughs (the pedal cuts out for a moment,
//   more often the worse it gets) and the car wanders
//   at 0 the engine dies and catches fire: 9 s to get out before the tank goes (src/sim/wreck.js)
// Mended at the respray garages (src/sim/shops.js); a car he gets into keeps the condition he left it in.
const TOUGH = { hatch: 1, sedan: 1.05, van: 1.25, police: 1.15, scooter: 0.85, moto: 0.9, pickup: 1.35, suv: 1.3, bus: 2.2, truck: 1.9, tipper: 2.1, tesla: 1.15, pmoto: 1 };
// (0.32.0) the workshop's upgrades, two bits each: engine, brakes, tyres, armour (0..3)
export function upLevel(up, k) { return (up >> (k * 2)) & 3; }
export function setUpgrades(up) {
    drive.up = up | 0; const v = drive.veh; if (!v || v.bike || !v.spec) return;
    const e = upLevel(drive.up, 0), b = upLevel(drive.up, 1), g = upLevel(drive.up, 2);
    v.power = v.spec.power * (1 + 0.14 * e); v.torqueMax = v.spec.torque * (1 + 0.14 * e); v.brakeGrip = 1 + 0.12 * b; v.mu = v.spec.mu * (1 + 0.07 * g);
}
export function setCondition(hp) {
    drive.hp = hp; drive.fireT = hp > 0 ? -1 : 0; drive.coughOn = 0; drive.coughT = 0.5; drive.dmg = 0;
    drive.pull = Math.random() < 0.5 ? -1 : 1;
    if (drive.veh) { drive.veh.fuelCut = hp <= 0 || drive.fuel <= 0; drive.veh.stalled = false; }   // (0.58.0: an empty tank too)
}
// d points off (no lower than 0); returns what it took
export function damageCar(d) {
    if (!drive.on || drive.hp <= 0 || !(d > 0)) return 0;
    if (drive.safe) return 0;                                           // (behind a workshop's shut door)
    d = Math.min(drive.hp, d / (TOUGH[drive.style] || 1) / (1 + 0.45 * upLevel(drive.up, 3)));
    drive.hp -= d; drive.lastDmg = d; focusCollision();                   // (0.8.7 Focus: damage ends a clean drive)
    if (drive.hp < 0.5) { drive.hp = 0; drive.fireT = 0; drive.veh.fuelCut = true; }
    return d;
}
// the pedal and the wheel as the damage lets them through (written into throttle / steer before the physics step)
const IN = new Float32Array(2);
function conditionInput(dt, v, steer, throttle) {
    const hp = drive.hp, sp = Math.abs(v.fwdSpeed);
    drive.t += dt;
    if (hp <= 0) { IN[0] = steer; IN[1] = 0; return; }
    if (hp < 70) {
        const f = hp / 70, vmax = 12 + 30 * Math.pow(f, 1.3);
        throttle *= 0.35 + 0.65 * f;
        if (sp > vmax) throttle *= Math.max(0, 1 - (sp - vmax) / 3);
    }
    if (hp < 50) steer += drive.pull * (50 - hp) / 50 * 0.13 * Math.min(1, sp / 8);
    if (hp < 30) {
        const k = (30 - hp) / 30, t = drive.t;
        steer += Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1) * k * 0.1 * Math.min(1, sp / 6);
        if (drive.coughOn > 0) { drive.coughOn -= dt; throttle *= 0.08; }
        else if ((drive.coughT -= dt) <= 0) { drive.coughOn = 0.18 + Math.random() * 0.25 * (0.5 + k); drive.coughT = 0.6 + Math.random() * (1 + 3.5 * (1 - k)); }
    }
    IN[0] = Math.max(-1, Math.min(1, steer)); IN[1] = throttle;
}
export function leaveCar() { drive.on = false; }

// ---------------------------------------------------------------- one fixed step: input, physics, walls, parked cars
// input: steer (+ left), throttle, brake (0..1), handbrake (0 / 1)
export function stepCar(dt, steer, throttle, brake, handbrake) {
    const v = drive.veh; if (!v) return;
    conditionInput(dt, v, steer, throttle);
    v.input.steer = IN[0]; v.input.throttle = IN[1]; v.input.brake = brake; v.input.handbrake = handbrake; v.input.nitro = 0;
    v.step(dt, track, Q);
    drive.hit = Math.max(0, drive.hit - dt * 2); drive.crash = 0;
    drive.scrape = 0;
    drive.dmg = 0;
    NOW[0] = performance.now();                                          // (0.47.0: the clock read once a step, not at every touch)
    walls(v);
    parkedCars(v);
    // the hardest knock this step (m/s into it, over ~15 km/h); one crash lasts a few steps: within 0.4 s only what is harder
    // than the knock already counted adds to it
    if ((drive.knockT -= dt) <= 0) drive.knockV = 0;
    if (drive.dmg > 4 && drive.dmg > drive.knockV) { damageCar((drive.dmg - Math.max(4, drive.knockV)) * 3.2); drive.knockV = drive.dmg; drive.knockT = 0.4; }
    drive.kmh = Math.abs(v.fwdSpeed) * 3.6;
    // (0.20.0) sliding on its tyres (for their sound): sideways faster than they hold, or the brakes locked at speed
    const side = Math.abs(v.vx * v.R[0] + v.vz * v.R[2]);
    drive.slide = DIMS.bike || Math.abs(v.R[4]) < 0.8 || v.speed < 6 ? 0 : Math.max(0, Math.min(1, (side - 3.2) / 5), handbrake && v.speed > 9 ? 0.6 : 0, brake > 0.9 && v.fwdSpeed > 17 ? 0.5 : 0);
    // in the sea or far under the street: back on the nearest street
    if (v.py < world.I.seaY - 2 || v.py < groundUnder(v) - 6) recover(v);   // (0.47.0: moved, not got into again: enterCar wiped who owns it, its patrol, model, tracker, upgrades and paint)
    else if (v.wheels[0].contact && v.wheels[1].contact && v.py > world.I.seaY + 0.5) { LAND[0] = v.px; LAND[1] = v.pz; LAND[2] = 1; }   // (0.47.0: the last place it stood on its wheels above the sea)
    // (0.47.0) on its roof or its side and all but still for 2 s: set back on its wheels where it lies (it never rolled back by itself)
    if (!DIMS.bike && v.R[4] < 0.3 && v.speed < 1) { if ((drive.stuckT += dt) > 2) { v.setPose(v.px, surfY(v.px, v.pz) + DIMS.cg + 0.35, v.pz, v.yaw()); drive.stuckT = 0; } }
    else drive.stuckT = 0;
}
// (0.47.0) the car back on land (the nearest street on land, else the last place it stood on its wheels), still, on its springs
function groundUnder(v) { GQ[0] = v.px; GQ[1] = v.pz; groundV(); return GQ[2]; }   // (0.84.0: as drawn: on a beach under the road he was "under the street" and put back up on it)
function recover(v) {
    let x = v.px, z = v.pz;
    if (nearestRoad(x, z, TMP) && (heightAt(TMP[0], TMP[2]) > world.I.seaY + 0.5 || !(LAND[2] > 0))) { x = TMP[0]; z = TMP[2]; }
    else if (LAND[2] > 0) { x = LAND[0]; z = LAND[1]; }
    v.setPose(x, surfY(x, z) + DIMS.cg + 0.35, z, v.yaw());
    v.input.throttle = 0; v.input.brake = 0; v.input.handbrake = 0;
    for (let i = 0; i < 30; i++) v.step(1 / 60, track, Q);              // settle on its springs (as enterCar)
    v.vx = v.vz = 0;
    drive.camInit = false; drive.stuckT = 0;
}

// the car's footprint: 4 corners + the middle of each end and side, against every building near it (lots of the chunks
// within 70 m): a point inside a building is pushed out through the nearest wall, with an impulse that stops the car there
const PTS = new Float32Array(24);
let npts = 16;                                     // (a long vehicle, 0.18.0: two more points down each side)
function footprint(v) {
    const R = v.R, hx = DIMS.w / 2 + 0.03, hz = DIMS.l / 2;
    let ax = R[0], az = R[2], al = Math.sqrt(ax * ax + az * az) || 1; ax /= al; az /= al;
    let fx = R[6], fz = R[8], fl = Math.sqrt(fx * fx + fz * fz) || 1; fx /= fl; fz /= fl;
    const cx = v.px - R[6] * v.cgZ, cz = v.pz - R[8] * v.cgZ;           // the body's middle (the centre of mass is nearer the front)
    let k = 0;
    for (let i = 0; i < 8; i++) {
        const sx = i < 4 ? (i & 1 ? 1 : -1) : i < 6 ? 0 : (i === 6 ? 1 : -1), sz = i < 4 ? (i & 2 ? 1 : -1) : i < 6 ? (i === 4 ? 1 : -1) : 0;
        PTS[k++] = cx + ax * hx * sx + fx * hz * sz; PTS[k++] = cz + az * hx * sx + fz * hz * sz;
    }
    if (DIMS.l > 6) for (let i = 0; i < 4; i++) {
        const sx = i & 1 ? 1 : -1, sz = i & 2 ? 0.5 : -0.5;
        PTS[k++] = cx + ax * hx * sx + fx * hz * sz; PTS[k++] = cz + az * hx * sx + fz * hz * sz;
    }
    npts = k;
}
function walls(v) {
    footprint(v);
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;                  // (0.44.3) the footprint's box: a lot whose box misses it is skipped
    for (let k = 0; k < npts; k += 2) { const x = PTS[k], z = PTS[k + 1]; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z; }
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (bx1 < ch.lx0 || bx0 > ch.lx1 || bz1 < ch.lz0 || bz0 > ch.lz1) continue;   // (0.82.0: by its buildings' box: the ends of a long one could be driven through)
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const Lt = lots[l]; if (bx1 < Lt.x0 || bx0 > Lt.x1 || bz1 < Lt.z0 || bz0 > Lt.z1) continue;   // (no point of it can be inside)
            const p = Lt.p, n = p.length;
            for (let k = 0; k < npts; k += 2) {
                const x = PTS[k], z = PTS[k + 1];
                let inside = false, best = 1e9, nx = 0, nz = 0;
                for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
                    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
                }
                if (!inside) continue;
                for (let i = 0, j = n - 2; i < n; j = i, i += 2) {                 // the nearest wall: out through it
                    const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, l2 = ex * ex + ez * ez || 1e-9;
                    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), qx = ax + ex * t - x, qz = az + ez * t - z, d = Math.sqrt(qx * qx + qz * qz);
                    if (d < best) { best = d; nx = qx / (d || 1); nz = qz / (d || 1); }
                }
                OV[0] = OV[1] = 0; push(v, x, z, nx, nz, best + 0.01, 0.15);
            }
        }
    }
}
// parked cars: three circles along each car (theirs and ours), pushed apart
function parkedCars(v) {
    if (!world.cars) return;
    against(v, world.cars.parked); against(v, world.cars.left); against(v, world.cars.moving); against(v, world.cars.police);
}
function against(v, P) {
    if (!P) return;
    const R = v.R; let fx = R[6], fz = R[8]; const fl = Math.sqrt(fx * fx + fz * fz) || 1; fx /= fl; fz /= fl;
    const cx = v.px - R[6] * v.cgZ, cz = v.pz - R[8] * v.cgZ, r = DIMS.cr, cs = DIMS.cs;   // (a two-wheeler: smaller circles closer together)
    for (let i = 0; i < P.length; i++) {
        const o = P[i], dx = o.x - cx, dz = o.z - cz;
        if (dx * dx + dz * dz > 196) continue;                             // (14 m: two buses end to end)
        const ox = Math.sin(o.h), oz = Math.cos(o.h), r2 = COLL_R[o.si], os = COLL_S[o.si];   // (its size: a bike, a car, a bus)
        const da = DIMS.l > 6 ? 0.5 : 1, db = os > 2 ? 0.5 : 1;   // (long ones: five circles, no gap between them)
        for (let a = -1; a <= 1; a += da) for (let b = -1; b <= 1; b += db) {
            const px = cx + fx * cs * a, pz = cz + fz * cs * a, qx = o.x + ox * os * b, qz = o.z + oz * os * b;
            const ex = px - qx, ez = pz - qz, d = Math.sqrt(ex * ex + ez * ez);
            if (d >= r + r2 || d < 1e-4) continue;
            const ov = o.v || 0;                                           // a moving car's own speed along its heading
            OV[0] = ox * ov + o.kvx; OV[1] = oz * ov + o.kvz;
            pushDyn(v, o, px - ex / d * r, pz - ez / d * r, ex / d, ez / d, r + r2 - d, P === world.cars.moving || P === world.cars.police);
        }
    }
}
// (0.8.2, owner: "hitting a scooter is the same as hitting a wall; each object its own weight"): another vehicle is not a wall.
// The impulse at the touching point is shared by the two masses (kg below): a scooter is flung, spun and knocked over and his
// car hardly slows; a parked car is shoved and turned, his car loses as much as it gives; a bus barely moves. What was hit
// slides on, turning, and stops with the tyres' grip (knockStep); a car in traffic loses its speed and stops. His damage is
// the knock as felt: a light thing hit hard hurts his car little. The pushing out of the overlap is shared the same way.
export const MASS = new Float32Array([1150, 1350, 1900, 1450, 130, 210, 2000, 2100, 11500, 1150, 1090, 7500, 9000, 1850, 290]);
const KN = []; const KN_MAX = 12; const KO = { o: null, t: 0 };
function P_MOVING(o) { return !!world.cars && world.cars.moving.indexOf(o) >= 0; }
// a traffic vehicle knocked out of the traffic: a record among the left ones with the knock's momentum (its own speed + the
// impulse), the traffic slot freed to drive on somewhere else (as when he takes a car); a rider thrown off. Only on a crash
function detach(o, Fx, Fz, x, z, mo) {
    const C = world.cars, sh = Math.sin(o.h), ch = Math.cos(o.h), ov = o.v || 0, bike = o.si === 4 || o.si === 5 || o.si === 14;
    const L = HALF_L[o.si], W = BOX_W[o.si], I = mo * (4 * L * L + 4 * W * W) / 12, cx = x - o.x, cz = z - o.z;
    const r = standing({ style: o.style, si: o.si, kvx: sh * ov + Fx / mo, kvz: ch * ov + Fz / mo, kw: (cz * Fx - cx * Fz) / I, x: o.x, y: o.y, z: o.z, h: o.h, c: o.c, lights: 0, lean: 0, hp: o.hp, dk: o.dk || 0, wreck: false, fireT: 0, knocked: true });
    if (bike) r.lean = (cx * ch - cz * sh) > 0 ? -1.42 : 1.42;
    C.left.push(r);
    if (KN.length >= KN_MAX) { const q = KN.shift(); q.kvx = q.kvz = q.kw = 0; } KN.push(r);
    o.far = true; o.x = 1e9; o.road = null; o.v = 0;
    if (bike && drive.thrownN < 2) { const k = drive.thrownN++ * 6, T = drive.thrown; T[k] = r.x; T[k + 1] = r.y + 0.9; T[k + 2] = r.z; T[k + 3] = r.kvx * 0.7; T[k + 4] = Math.min(4, 1.6 + Math.sqrt(r.kvx * r.kvx + r.kvz * r.kvz) * 0.08); T[k + 5] = r.kvz * 0.7; }
}                     // what is sliding after a knock (records with kvx, kvz, kw)
function pushDyn(v, o, x, z, nx, nz, depth, traffic) {
    const mo = MASS[o.si], ms = MASS[drive.si], share = mo / (ms + mo);
    v.px += nx * depth * share; v.pz += nz * depth * share;
    if (!traffic) { o.x -= nx * depth * (1 - share); o.z -= nz * depth * (1 - share); }
    const rx = x - v.px, ry = 0, rz = z - v.pz;
    const pvx = v.vx + (v.wy * rz - v.wz * ry) - OV[0], pvz = v.vz + (v.wx * ry - v.wy * rx) - OV[1];
    const vn = pvx * nx + pvz * nz;
    if (vn >= 0) return;
    const im = v.invMassAt(rx, ry, rz, nx, 0, nz), j = -(1 + 0.2) * vn / (im + 1 / mo);
    v.impulse(nx * j, 0, nz * j, rx, ry, rz);
    const tx = pvx - nx * vn, tz = pvz - nz * vn, tl = Math.sqrt(tx * tx + tz * tz);   // scraping along it
    let jt = 0; if (tl > 0.05) { jt = Math.min(j * 0.3, tl / (im + 1 / mo)); v.impulse(-tx / tl * jt, 0, -tz / tl * jt, rx, ry, rz); }
    // the other: shoved along -n (and dragged along the scrape), turned by where it was struck
    const Fx = -nx * j + (tl > 0.05 ? tx / tl * jt : 0), Fz = -nz * j + (tl > 0.05 ? tz / tl * jt : 0);
    const felt = -vn * Math.min(1, 2 * share);                       // (the knock his car feels)
    const feltO = -vn * Math.min(1, 2 * (1 - share)), now = NOW[0];   // (0.14.0) and the other one: its condition (src/sim/wreck.js)   // (0.47.0: the step's time)
    if (feltO > 4 && (o !== KO.o || now - KO.t > 450)) carDamage(o, (feltO - 4) * 3.2 * (o.crew ? 0.3 : 1));   // (a police car: built for ramming)
    if (feltO > 1) { KO.o = o; KO.t = now; }
    if (traffic) {
        // (0.8.4) a car in traffic hit hard: once is an accident; again within 20 s is on purpose (src/sim/police.js, crime 8)
        if (-vn > 3.5 && !(o.hitT > 0)) { if (o.crew) drive.ramCops++; else { const now = NOW[0]; if (now - drive.crashAt < 20000) drive.rams++; drive.crashAt = now; } }   // (a police car rammed: an attack on officers)
        o.hitT = 0.5; const dv = (Fx * Math.sin(o.h) + Fz * Math.cos(o.h)) / mo; o.v = Math.max(0, (o.v || 0) + dv - Math.abs(-vn) * (1 - share) * 0.5);
        // (0.39.0, owner: "physics for any vehicle that touches me: my car hitting a motorcycle must respect the mass") a traffic
        // vehicle given a real shove (a bike, or a car hit hard) leaves the traffic: it slides, turns and stops as the knocked
        // parked ones do, a bike goes over and its rider is thrown (main.js takes drive.thrown)
        const kick = j / mo; if (!o.crew && P_MOVING(o) && (kick > 2.6 || ((o.si === 4 || o.si === 5 || o.si === 14) && -vn > 2.2))) detach(o, Fx, Fz, x, z, mo); }
    else {
        const L = HALF_L[o.si], W = BOX_W[o.si], I = mo * (4 * L * L + 4 * W * W) / 12, cx = x - o.x, cz = z - o.z;
        o.kvx += Fx / mo; o.kvz += Fz / mo; o.kw += (cz * Fx - cx * Fz) / I;
        if ((o.si === 4 || o.si === 5 || o.si === 14) && Math.abs(-vn) > 2 && Math.abs(o.lean) < 1) o.lean = (cx * Math.cos(o.h) - cz * Math.sin(o.h)) > 0 ? -1.42 : 1.42;   // (a bike goes over)
        if (KN.indexOf(o) < 0) { if (KN.length >= KN_MAX) { const q = KN.shift(); q.kvx = q.kvz = q.kw = 0; } KN.push(o); }
    }
    const hk = Math.min(1, felt / 8); if (hk > drive.hit) drive.hitKind = o.si === 4 || o.si === 5 || o.si === 14 ? 3 : isBig(o.si) ? 4 : 2;
    if (tl > 3 && -vn < 4) drive.scrape = Math.max(drive.scrape, tl);
    drive.hit = Math.max(drive.hit, hk); if (DIMS.bike) drive.crash = Math.max(drive.crash, felt);
    if (felt > 1) focusCollision();                                  // (a car or a bike struck)
    if (felt > drive.dmg) drive.dmg = felt;
    if (felt > 4) { drive.hitX = x; drive.hitZ = z; drive.hitN = 2; }
}
// each step: what was knocked slides on and turns, the tyres' grip (a bike on its side: its body) stopping it; not into buildings
export function knockStep(dt) {
    for (let i = KN.length - 1; i >= 0; i--) {
        const o = KN[i], sp = Math.sqrt(o.kvx * o.kvx + o.kvz * o.kvz), dec = (o.si === 4 || o.si === 5 || o.si === 14 ? 7 : 6.5) * dt;
        if (sp > dec) { o.kvx -= o.kvx / sp * dec; o.kvz -= o.kvz / sp * dec; } else { o.kvx = 0; o.kvz = 0; }
        o.kw *= Math.exp(-dt * 2.5);
        const nx = o.x + o.kvx * dt, nz = o.z + o.kvz * dt;
        if (insideBuilding(nx, o.y + 0.6, nz)) { o.kvx *= -0.2; o.kvz *= -0.2; } else { o.x = nx; o.z = nz; }
        o.h += o.kw * dt; GQ[0] = o.x; GQ[1] = o.z; groundV(); o.y = GQ[2];
        if (sp < 0.05 && Math.abs(o.kw) < 0.02) { o.kvx = o.kvz = o.kw = 0; KN.splice(i, 1); }
    }
}
// move the car out by depth along (nx, nz) and take the speed into that wall out with an impulse at the touching point
const OV = new Float32Array(2);                     // the velocity of what we touch (a moving car), else 0
function push(v, x, z, nx, nz, depth, bounce) {
    v.px += nx * depth; v.pz += nz * depth;
    const rx = x - v.px, ry = 0, rz = z - v.pz;
    const pvx = v.vx + (v.wy * rz - v.wz * ry) - OV[0], pvz = v.vz + (v.wx * ry - v.wy * rx) - OV[1];
    const vn = pvx * nx + pvz * nz;
    if (vn >= 0) return;
    const im = v.invMassAt(rx, ry, rz, nx, 0, nz), j = -(1 + bounce) * vn / im;
    v.impulse(nx * j, 0, nz * j, rx, ry, rz);
    const tx = pvx - nx * vn, tz = pvz - nz * vn, tl = Math.sqrt(tx * tx + tz * tz);   // scraping along the wall
    if (tl > 0.05) { const jt = Math.min(j * 0.35, tl / im); v.impulse(-tx / tl * jt, 0, -tz / tl * jt, rx, ry, rz); }
    const hk = Math.min(1, -vn / 8); if (hk > drive.hit) drive.hitKind = 1;
    if (tl > 3 && -vn < 4) drive.scrape = Math.max(drive.scrape, tl);
    drive.hit = Math.max(drive.hit, hk); if (DIMS.bike) drive.crash = Math.max(drive.crash, -vn);
    if (-vn > 1) focusCollision();                                   // (a wall, a lamp, a tree, a parked car)
    if (-vn > drive.dmg) drive.dmg = -vn;
    if (-vn > 4) { drive.hitX = x; drive.hitZ = z; drive.hitN = OV[0] || OV[1] ? 2 : 1; }   // (where the last hard knock was: 1 a wall, 2 a moving car; the checks print it)
}

// ---------------------------------------------------------------- chase camera (Tangier TAXI's): near, far, bonnet
export function carCamera(dt, eye, look) {
    const v = drive.veh, R = v.R, sp = Math.max(0, v.fwdSpeed);
    let dx = R[6], dz = R[8];
    if (v.speed > 4 && v.fwdSpeed > 2) { const k = 0.65; dx = dx * (1 - k) + v.vx / v.speed * k; dz = dz * (1 - k) + v.vz / v.speed * k; }   // reversing: stays behind
    const dl = Math.sqrt(dx * dx + dz * dz) || 1; dx /= dl; dz /= dl;
    const D = drive.dir;
    if (!drive.camInit) { D[0] = dx; D[1] = dz; }
    const a = 1 - Math.exp(-dt * 7); D[0] += (dx - D[0]) * a; D[1] += (dz - D[1]) * a;
    const fl = Math.sqrt(D[0] * D[0] + D[1] * D[1]) || 1, fx = D[0] / fl, fz = D[1] / fl;
    let dist, height, ahead;
    if (drive.view === 1) { dist = 9 + sp * 0.03; height = 3.4; ahead = 6; }
    else if (drive.view === 2) { dist = -0.6; height = 1.05; ahead = 30; }
    else if (DIMS.bike) { dist = 3.9 + sp * 0.03; height = 1.75 + sp * 0.004; ahead = 5; }
    else { dist = 6.2 + sp * 0.022; height = 2.25 + sp * 0.004; ahead = 5; }
    if (!DIMS.bike && DIMS.l > 6) {                                   // (0.18.0) a bus or a truck: further back and higher; the bonnet view from its nose
        if (drive.view === 2) { dist = -(DIMS.l / 2 + 0.25 - (v.cgZ || 0)); height = 1.45; }
        else { dist += (DIMS.l - 4.4) * 1.1 + 1; height += (DIMS.h - 1.5) * 1.9; ahead += 5; }
    }
    // (0.13.1, owner: "the camera goes inside walls in a car") pulled in before a building between the car and where the camera
    // wants to be: along the line from the roof back to it, and a little to either side (the screen's width near the camera);
    // in at once, out again smoothly; never nearer than 1.4 m
    let pulled = false;
    if (drive.view !== 2 && dist > 0) {
        const want = dist, oy = v.py + height * 0.75;
        for (let s = 1.4; s <= want + 0.01; s += 0.5) {
            const q = s / want, x = v.px - fx * s, y = oy + (v.py + height - oy) * q, z = v.pz - fz * s;
            IBQ[0] = x; IBQ[1] = y; IBQ[2] = z; let hit = insideBuildingQ();
            if (!hit) { IBQ[0] = x - fz * 0.45; IBQ[2] = z + fx * 0.45; hit = insideBuildingQ(); }
            if (!hit) { IBQ[0] = x + fz * 0.45; IBQ[2] = z - fx * 0.45; hit = insideBuildingQ(); }
            if (hit) { dist = Math.max(1.4, s - 0.6); pulled = true; break; }
        }
    }
    if (drive.behind) {                                              // (0.16.34 looking behind, held: from in front of the car back over it)
        const db = DIMS.bike ? 3.6 : 5.6, hb = DIMS.bike ? 1.6 : 2.1;
        eye[0] = v.px + fx * db; eye[1] = v.py + hb; eye[2] = v.pz + fz * db;
        look[0] = v.px - fx * 8; look[1] = v.py + 0.8; look[2] = v.pz - fz * 8; drive.camInit = false; return;
    }
    const tx = v.px - fx * dist, ty = v.py + height, tz = v.pz - fz * dist, E = drive.eye;
    if (!drive.camInit || drive.view === 2) { E[0] = tx; E[1] = ty; E[2] = tz; drive.camInit = true; }
    else {
        const cd = Math.sqrt((E[0] - v.px) * (E[0] - v.px) + (E[2] - v.pz) * (E[2] - v.pz));
        const k = pulled && dist < cd - 0.05 ? 1 : 1 - Math.exp(-dt * 12);   // (in at once before a wall, out smoothly)
        E[0] += (tx - E[0]) * k; E[1] += (ty - E[1]) * k; E[2] += (tz - E[2]) * k;
        if (E[1] < v.py + 0.8) E[1] = v.py + 0.8;
        GQ[0] = E[0]; GQ[1] = E[2]; groundV(); const g = GQ[2] + 0.6; if (E[1] < g) E[1] = g;     // never under the ground
    }
    eye[0] = E[0]; eye[1] = E[1]; eye[2] = E[2];
    look[0] = v.px + fx * ahead; look[1] = v.py + (drive.view === 2 ? 0.9 : 0.8); look[2] = v.pz + fz * ahead;
    if (drive.hit > 0.05 && drive.view !== 2) { const s = drive.hit * drive.hit * 0.25; eye[0] += Math.sin(v.px * 37 + drive.hit * 91) * s; eye[1] += Math.cos(v.pz * 41 + drive.hit * 77) * s; }
}
// the model's origin (ground, middle of the body) for drawing: the centre of mass minus the cg height and the cg's offset
export function carOrigin(out) {
    const v = drive.veh, R = v.R, cg = DIMS.cg, cz = v.cgZ || 0;
    out[0] = v.px - R[3] * cg - R[6] * cz; out[1] = v.py - R[4] * cg - R[7] * cz; out[2] = v.pz - R[5] * cg - R[8] * cz;
    return out;
}
// (0.10.1, the phone's WAiNK scanner: a style's own numbers, read only) mass kg, power kW, torque Nm, CdA, grip, steer; bikes: top m/s
export function specOf(style) {
    const S = CAR_SPECS[style]; if (S) return S;
    const B = BIKE_SPECS[style]; return B ? { mass: B.mass, power: B.power, torque: 0, cda: 0.5, mu: B.grip, steer: B.steer, top: B.top } : null;
}
