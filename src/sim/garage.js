// His vehicles (0.14.0, owner's phone plan section 9: "his cars: registration, condition, kept in the safehouses' garages; a
// courier brings one to where he is"). A vehicle becomes his when he drives it into the garage of a safehouse he owns (A /
// OK at its door in the vehicle): stored there, registered with a Moroccan plate, its condition and paint kept. WAiNK > My
// vehicles lists them; Scooter Bros (150 DH) drives one to where he is (a courier at the wheel, the story's driven cars:
// src/sim/missions.js), parks it by him and walks off. Out in the city it stays his (its record carries `own`); burnt out,
// it is written off. Saved with the game (src/sim/save.js `gv`). Nothing here runs per frame but the delivery's few steps.
// (0.39.0, owner 2026-12-09) 1. a stolen car is only borrowed: left far behind, it is gone (strayStep); 2. a car becomes his
// when registered at a workshop or one of his garages (regCar: a fee by its value); 3. registered cars are kept between
// sessions; 4. each where he left it (its condition, paint, upgrades); 5. burnt out, its shell stays where it burnt, and the
// phone recovers it rebuilt for a fee (recover); 6. how many he may own = the spaces he has (capacity): two at Ilyas's, two at
// Rue de Fès, his garages (two, then four, then six each) and the spots he rents in the city's car parks (src/world/parkings.js).
// The tow truck (dépannage, towReq): any of his cars, stuck, broken or burning, taken to a workshop or to one of his spaces,
// 500-1000 DH by the distance, about a minute later, out of his sight.
import { npcMake, npcRoute, npcDrive, npcFree } from './missions.js';
import { world, standing, nearestRoad, heightAt, streetHeading, isBike } from '../world/world.js';
import { player } from './player.js';
import { drive, leaveCar } from './drive.js';
import { game } from './state.js';
import { why } from './bank.js';
import { spawnAgent, walkAgent, freeAgent } from './agents.js';
import { PAINTS } from '../world/car.js';
import { valueOf } from './vehdata.js';
import { registerCost, towCost, rebuildCost } from './econ.js';
import { BAYS, bayX, bayZ, BAY_D } from '../world/bays.js';
import { PATROL } from './career.js';

export const garage = { list: [], ver: 0, next: 1, del: null, msg: '', spots: {}, gar: {}, tow: null, extra: () => 0, seen: null, toast: '' };
// del: the delivery under way; spots: car-park id -> spots rented; gar: his garage id -> level 1-3 (owned: 2 / 4 / 6 spaces);
// tow: the tow truck's job; extra: spaces his safehouses add (src/main.js); seen(x, z): in his view now (src/main.js)
export const MAX_VEH = 6, DELIVER = 250;   // (0.39.0: MAX_VEH only the older saves' limit; capacity() now)
export const GAR_SPACES = [0, 2, 4, 6], GAR_UP = [0, 450000, 250000, 350000];   // (a garage: bought, then two more spaces twice)
export const PARK_MAX = 3;
export function capacity() { let n = 2 + garage.extra(); for (const k in garage.gar) n += GAR_SPACES[garage.gar[k]] || 0; for (const k in garage.spots) n += garage.spots[k] | 0; return n; }
// the spaces of one place (a safehouse id, 'g:<garage>', 'pk:<car park>') and how many of his cars are there
export function spacesAt(key) { if (key[0] === 'g' && key[1] === ':') return GAR_SPACES[garage.gar[key.slice(2)] | 0] || 0; if (key[0] === 'p' && key[1] === 'k') return garage.spots[key.slice(3)] | 0; return key === 'home' || key === 'fes' ? 2 : 0; }
export function usedAt(key) { let n = 0; for (const g of garage.list) if (g.at === key) n++; return n; }
// registering the car he drives: '' done, else 'owned', 'full', 'police', 'money', 'car'
export function regState() {
    if (!drive.on) return 'car';
    if (drive.own) return 'owned';
    if (drive.style === 'police' || drive.style === 'bus') return 'police';
    if (garage.list.length >= capacity()) return 'full';
    return registerCost(valueOf(drive.style, 100) || 60000, true);
}
export function regCar() {
    const st = regState(); if (typeof st !== 'number') return st;
    if (game.money < st) return 'noMoney';
    why('register', ''); game.money -= st;
    const G = { id: garage.next++, style: drive.style, plate: '', paint: Math.max(0, PAINTS.indexOf(drive.paint)), rgb: drive.paint.slice ? Array.from(drive.paint) : null, hp: Math.round(drive.hp), at: '', up: drive.up | 0 };
    G.trk = drive.style === 'tesla' ? drive.trk | 0 : 0;               // (0.39.0: a Tesla keeps its tracker until Mourad takes it out)
    G.plate = plate(G.id); garage.list.push(G); drive.own = G.id; garage.ver++;
    return 'registered';
}
// storing the registered car he drives at a place: '' done, else 'unreg', 'full'
export function storeAt(key) {
    if (!drive.on) return 'car';
    const G = drive.own ? garage.list.find(g => g.id === drive.own) : null; if (!G) return 'unreg';
    if (usedAt(key) >= spacesAt(key)) return 'full';
    G.style = drive.style; G.rgb = drive.paint.slice ? Array.from(drive.paint) : G.rgb; G.hp = Math.round(drive.hp); G.at = key; G.up = drive.up; G.gone = false; keepFuel(G.id, drive.fuel);
    removeOut(G.id); leaveCar(); garage.ver++;
    return '';
}
// one of his cars brought out of a place: a car he left at (x, z, h), his to get into ('' or 'busy')
export function takeOut(G, x, z, h) {
    if (drive.on && drive.own === G.id) return 'busy';
    const si = world.cars.styles.indexOf(G.style); if (si < 0) return 'busy';
    removeOut(G.id);
    const bike = isBike(si);
    world.cars.left.push(standing({ style: G.style, si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), z, h, c: G.rgb ? G.rgb.slice() : PAINTS[G.paint] || PAINTS[0], lights: 0, lean: bike ? -0.13 : 0, hp: G.hp, dk: 0, wreck: false, fireT: 0, own: G.id, up: G.up | 0, trk: G.trk | 0 }));
    G.at = ''; garage.ver++;
    return '';
}
// the nearest workshop to (x, z): its index in BAYS (his own garages too) and the pavement before its door
export function nearestShop(x, z, ownToo) {
    let bi = -1, bd = 1e12;
    for (let i = 0; i < BAYS.length; i++) { const B = BAYS[i]; if (B.own && !(ownToo && garage.gar[B.id])) continue; const d = (B.x - x) * (B.x - x) + (B.z - z) * (B.z - z); if (d < bd) { bd = d; bi = i; } }
    return bi;
}
// the tow truck (dépannage): his car G (out in the city: stuck, broken, burning) to a workshop ('shop': before its door) or
// to the first of his spaces with room ('home'); the price by the distance. '' ordered, else 'busy', 'money', 'here', 'none'
export function towPlan(G, dest) {
    const w = whereOf(G); if (w !== 'out') return null;
    let tx = 0, tz = 0, key = '';
    if (dest === 'home') {
        key = ['home', 'fes'].concat(Object.keys(garage.gar).map(k => 'g:' + k), Object.keys(garage.spots).map(k => 'pk:' + k)).find(k => spacesAt(k) > usedAt(k)) || '';
        if (!key) return null;
        const P = garage.placeOf ? garage.placeOf(key) : null; if (!P) return null; tx = P[0]; tz = P[1];
    } else { const i = nearestShop(G.x, G.z, true); if (i < 0) return null; tx = BAYS[i].x; tz = BAYS[i].z; key = '#' + i; }
    return { key, cost: towCost(Math.hypot(tx - G.x, tz - G.z)), d: Math.hypot(tx - G.x, tz - G.z) };
}
export function towReq(G, dest, wreckToo) {
    if (garage.tow) return 'busy';
    if (drive.on && drive.own === G.id) return 'here';
    const P = towPlan(G, dest); if (!P) return 'none';
    const cost = P.cost + (G.gone ? rebuildCost(G.style) : 0);
    if (game.money < cost) return 'money';
    why(G.gone ? 'recover' : 'tow', ''); game.money -= cost;
    garage.tow = { G, key: P.key, t: 35 + Math.min(40, P.d / 60), cost }; garage.ver++;
    return '';
}
export function recoverCost(G) { const P = towPlan(G, 'shop'); return (P ? P.cost : 1000) + rebuildCost(G.style); }
// each second: the tow truck's job done once the car is out of his sight; the stolen cars he left far behind gone
const T2 = new Float32Array(4);
export function towStep(dt) {
    const W = garage.tow; if (!W) return;
    W.t -= dt; if (W.t > 0) return;
    const G = W.G, L = world.cars.left; let c = null; for (const q of L) if (q.own === G.id) c = q;
    if (drive.on && drive.own === G.id) { why('tow', ''); game.money += W.cost; garage.tow = null; garage.toast = 'fx_towOff'; garage.ver++; return; }   // (0.47.0: he got into it while it waited: called off and paid back, it made a second copy of the car he drives)
    if (c && garage.seen && garage.seen(c.x, c.z)) { W.t = 2; return; }   // (not before his eyes: taken when he looks away)
    if (c) { const k = L.indexOf(c); if (k >= 0) L.splice(k, 1); }
    if (G.gone) { G.gone = false; G.hp = 100; G.trk = G.trk | 0; } else if (c) G.hp = Math.max(G.hp, Math.round(c.hp || 0));
    if (W.key[0] === '#') {                                            // before the workshop's door, nose to the street, the doors his
        const B = BAYS[+W.key.slice(1)], x = bayX(B, 0, -BAY_D - 5.5), z = bayZ(B, 0, -BAY_D - 5.5);
        let px = x, pz = z; if (nearestRoad(x, z, T2)) { px = T2[0]; pz = T2[2]; }
        const hd = streetHeading(px, pz); takeOut(G, px - Math.cos(hd) * 1.7, pz + Math.sin(hd) * 1.7, hd);
        garage.wx = px; garage.wz = pz;
    } else { G.at = W.key; garage.wx = garage.wz = 0; }
    garage.toast = W.key[0] === '#' ? 'towedShop' : 'towedHome'; garage.tow = null; garage.ver++;
}
// (owner: "stolen cars are temporary") a car he took and left: gone once he is 350 m away and it has stood 90 s (never his
// own, a mission's, the fight club's, a burning one)
let strayT = 0;
export function strayStep(dt, t, px, pz) {
    strayT += dt; if (strayT < 1) return; strayT = 0;
    const L = world.cars && world.cars.left; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) {
        const c = L[i]; if (c.own || c.patrol || c.fixed || c.npc || c.mission || c.deco || (c.fireT > 0 && !c.wreck)) continue;
        if (c.lt === undefined) { c.lt = t; continue; }
        if (t - c.lt > 90 && (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz) > 350 * 350) L.splice(i, 1);
    }
}
const LET = ['أ', 'ب', 'د', 'ه', 'و', 'ط'];
function plate(id) { const n = 10000 + ((id * 7919 + 4243) % 89999); return n + ' | ' + LET[id % LET.length] + ' | 40'; }   // (40: Tangier's number)
// he drives into his garage at safehouse S: stored ('' when done, else why not: 'full')
export function storeCar(S) {
    if (!drive.on) return 'car';
    const G = drive.own ? garage.list.find(g => g.id === drive.own) : null;
    if (!G) return 'unreg';                                           // (0.39.0: registered at a workshop first)
    if (usedAt(S.id) >= spacesAt(S.id)) return 'full';
    G.style = drive.style; G.paint = Math.max(0, PAINTS.indexOf(drive.paint)); G.rgb = drive.paint.slice ? Array.from(drive.paint) : null; G.hp = Math.round(drive.hp); G.at = S.id; G.up = drive.up;
    removeOut(G.id);
    leaveCar(); garage.ver++;
    return '';
}
// (0.58.0) in another town: his vehicles left out in Tangier wait here, out of the town's streets (the same records, saved as
// before), and stand again where he left them when he comes back (src/main.js travel)
let AWAY = null;
const leftL = () => AWAY || (world.cars && world.cars.left);
export function awayOut(on) {
    const C = world.cars; if (!C) return;
    if (on) { if (!AWAY) AWAY = C.left.filter(c => c.own || c.patrol); }
    else if (AWAY) { for (const c of AWAY) { c.y = heightAt(c.x, c.z); c.lay = 1; C.left.push(c); } AWAY = null; }
}
function removeOut(id) { const L = world.cars && world.cars.left; if (!L) return; for (let i = L.length - 1; i >= 0; i--) if (L[i].own === id) L.splice(i, 1); }
// where it is now: a safehouse's id, or 'out' (in the city: x, z of its record), or 'driving' (he is in it)
export function whereOf(G) {
    if (drive.on && drive.own === G.id) return 'driving';
    const L = leftL(); if (L) for (const c of L) if (c.own === G.id) { G.x = c.x; G.z = c.z; G.hp = c.hp == null ? G.hp : Math.round(c.hp); if (c.wreck || c.hp <= 0) { G.gone = true; G.wx = c.x; G.wz = c.z; G.wh = c.h; } return 'out'; }
    return G.at || 'out';
}
// Scooter Bros: bring vehicle G to him ('' on its way, else why not: 'busy', 'money', 'here', 'gone')
export function deliver(G) {
    if (garage.del || AWAY) return 'busy';                            // (0.58.0: not to another town)
    if (game.money < DELIVER) return 'money';
    const w = whereOf(G); if (w === 'driving') return 'here'; if (G.gone) return 'gone'; if (garage.tow && garage.tow.G === G) return 'busy';
    removeOut(G.id);
    why('deliver', ''); game.money -= DELIVER;
    // from the street 240 m away (then 160, 100) whose route really ends by him and is not a long way round
    const T = DT2, a0 = Math.random() * 6.2832; let N = null, best = 1e9;
    for (let k = 0; k < 9; k++) {
        const a = a0 + k * 2.4, r = k < 3 ? 240 : k < 6 ? 160 : 100; let x = player.x + Math.sin(a) * r, z = player.z + Math.cos(a) * r;
        if (nearestRoad(x, z, T)) { x = T[0]; z = T[2]; }
        const M = npcMake(G.style, x, z, G.rgb || PAINTS[G.paint] || PAINTS[0]); npcRoute(M, player.x, player.z);
        const R = M.R, n = M.n; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(R[i * 2] - R[i * 2 - 2], R[i * 2 + 1] - R[i * 2 - 1]);
        const end = Math.hypot(R[n * 2 - 2] - player.x, R[n * 2 - 1] - player.z), score = end * 4 + Math.max(0, len - r * 2.2);
        if (score < best) { if (N) npcFree(N); N = M; best = score; } else npcFree(M);
        if (end < 30 && len < r * 2.2) break;
    }
    N.c.mission = 'own'; N.c.own = G.id; N.c.hp = G.hp; N.c.up = G.up | 0;
    garage.del = { G, N, t: 0 }; G.at = ''; garage.ver++;
    return '';
}
const DT2 = new Float32Array(4);
// each step: the delivery driving to him, then parked by him for him (its courier gets out and walks off)
export function garageStep(dt) {
    const D = garage.del; if (!D) return;
    D.t += dt;
    const N = D.N, there = npcDrive(N, dt, 11) || (player.on && Math.hypot(player.x - N.c.x, player.z - N.c.z) < 14);
    if (there || D.t > 120) {
        N.v = 0; npcFree(N);
        const c = N.c;
        if (!there && Math.hypot(player.x - c.x, player.z - c.z) > 30) {   // held up on the way (a jam, a dead end): parked on the street nearest him
            const T = DT2, a = player.h + 0.6; let x = player.x + Math.sin(a) * 18, z = player.z + Math.cos(a) * 18;
            if (nearestRoad(x, z, T)) { x = T[0]; z = T[2]; }
            const hd = streetHeading(x, z); c.h = hd; c.x = x - Math.cos(hd) * 1.7; c.z = z + Math.sin(hd) * 1.7; c.y = heightAt(c.x, c.z);
        }
        c.fixed = false; c.npc = false; c.mission = ''; c.lights = 0; c.own = D.G.id; c.kvx = c.kvz = c.kw = 0; c.dk = 0; c.wreck = false; c.fireT = 0;
        world.cars.left.push(c);                                      // (now a car he left there: his to get into)
        const rx = Math.cos(c.h), rz = -Math.sin(c.h), A = spawnAgent(1, 0, c.x + rx * 1.6, c.z + rz * 1.6, c.h + 1.57);   // the courier, out at the driver's door, walking off
        if (A) { A.tag = 'courier'; A.friend = true; walkAgent(A, c.x + rx * 1.6 + Math.sin(c.h) * 30, c.z + rz * 1.6 + Math.cos(c.h) * 30, 1.4); D.A = A; }
        garage.msg = Math.hypot(player.x - c.x, player.z - c.z) > 40 ? 'vehNear' : 'vehHere'; garage.wx = c.x; garage.wz = c.z;   // (no street for cars by him: on the nearest one, the GPS to it)
        garage.ver++; garage.del = null; courier = A; courierT = 0;
    }
}
// his own Citroën C3 (0.16.28, owner): in the garage at Ilyas's from the start (an older save gets it once); white, the roof red
export const C3_PAINT = [0.93, 0.93, 0.92, 0];                       // (the 4th: the accent, red: CAR_FS, car.js C3_VARS)
export function giveC3() {
    if (garage.list.some(g => g.style === 'c3')) return;
    const G = { id: garage.next++, style: 'c3', plate: '', paint: 0, hp: 100, at: 'home', rgb: C3_PAINT.slice(), fresh: true }; G.plate = plate(G.id);
    garage.list.unshift(G);
}
// it waits parked in the street by Ilyas's door the first time (main.js after the save is read and on a new game)
export function parkC3() {
    const G = garage.list.find(g => g.style === 'c3' && g.fresh); if (!G || !world.cars || AWAY) return null;   // (0.58.0: in Tangier only)
    const T = DT2; let x = -650, z = -800; if (nearestRoad(x, z, T)) { x = T[0]; z = T[2]; }
    const h = streetHeading(x, z), si = world.cars.styles.indexOf('c3'), cx = x - Math.cos(h) * 1.7, cz = z + Math.sin(h) * 1.7;
    const c = standing({ style: 'c3', si, kvx: 0, kvz: 0, kw: 0, x: cx, y: heightAt(cx, cz), z: cz, h, c: G.rgb.slice(), lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, own: G.id });
    removeOut(G.id); world.cars.left.push(c); G.at = ''; G.fresh = false; garage.ver++;
    return c;
}
let courier = null, courierT = 0;
export function courierStep(dt) { if (!courier) return; courierT += dt; if (courierT > 25 || courier.tag !== 'courier') { if (courier.tag === 'courier') freeAgent(courier); courier = null; } }
// (0.30.0, owner 2026-12-07: "the owned car's position in the map must be saved, and its state") Where one of his vehicles
// stands out in the city: [x dm, z dm, heading crad, condition, burnt out], from the car he left or the one he is driving
function outOf(g) {
    if (g.gone && g.wx !== undefined) return [Math.round(g.wx * 10), Math.round(g.wz * 10), Math.round((g.wh || 0) * 100), 0, 1];   // (0.39.0: the shell stays where it burnt)
    if (g.gone) return [0, 0, 0, 0, 1];
    if (drive.on && drive.own === g.id && drive.veh) return [Math.round(drive.veh.px * 10), Math.round(drive.veh.pz * 10), Math.round(drive.veh.yaw() * 100), Math.round(drive.hp), 0];
    const L = leftL();
    if (L) for (const c of L) if (c.own === g.id) return [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(c.h * 100), Math.round(c.hp == null ? g.hp : c.hp), c.wreck ? 1 : 0];
    return null;
}
// the car itself, when it is out: the one he drives or the record he left (its colour and upgrades may be newer than G's)
function nowOf(g) {
    if (drive.on && drive.own === g.id) return { c: drive.paint, up: drive.up };
    const L = leftL(); if (L) for (const c of L) if (c.own === g.id) return c;
    return null;
}
// (0.53.4, owner: "my police car the same as my cars: saved where it is") the officer's one patrol car, where he left it or is
// driving it: [x dm, z dm, heading crad, condition, kind (PATROL)]; null: none, or burnt out (another is issued)
const kindOf = (mdl, st) => Math.max(0, PATROL.findIndex(P => (P[3] || 0) === (mdl | 0) && (!st || P[0] === st)));   // (0.57.0: and its style: the motorbike's model is 0)
function patrolOut() {
    if (drive.on && drive.patrol && drive.veh) return drive.hp > 0 ? [Math.round(drive.veh.px * 10), Math.round(drive.veh.pz * 10), Math.round(drive.veh.yaw() * 100), Math.round(drive.hp), kindOf(drive.mdl, drive.style)] : null;
    const L = leftL();
    if (L) for (const c of L) if (c.patrol && !c.wreck && !(c.hp <= 0)) return [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(c.h * 100), Math.round(c.hp == null ? 100 : c.hp), kindOf(c.mdl, c.style)];
    return null;
}
function restorePatrol(L) {
    const o = garage.pt; garage.pt = null; if (!o || !o.every(Number.isFinite)) return;
    const P = PATROL[o[4]] || PATROL[0], si = world.cars.styles.indexOf(P[0]); if (si < 0) return;
    const x = o[0] / 10, z = o[1] / 10;
    L.push(standing({ style: P[0], si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), lay: 1, z, h: o[2] / 100, c: P[1] || PAINTS[0], lights: 2, lean: P[0] === 'pmoto' ? -0.13 : 0, hp: o[3], dk: 0, wreck: false, fireT: 0, patrol: true, mdl: P[3] || 0 }));
}
// (0.58.0) his vehicles' tanks, by id: kept when he stores one or leaves it out, saved with them (garageSave fu)
const FUEL = {};
export function ownFuel(id) { const f = FUEL[id]; return typeof f === 'number' ? f : 1; }
export function keepFuel(id, f) { if (id && Number.isFinite(f)) FUEL[id] = Math.round(Math.max(0, Math.min(1, f)) * 1000) / 1000; }
export function garageSave() {
    if (drive.on && drive.own) keepFuel(drive.own, drive.fuel);
    { const L = leftL(); if (L) for (const c of L) if (c.own && c.fu != null) keepFuel(c.own, c.fu); }
    return { c3: 1, fu: FUEL, pt: patrolOut(), n: garage.next, sp: garage.spots, gl: garage.gar, tw: garage.tow ? garage.tow.cost | 0 : 0, l: garage.list.map(g => {   // (0.47.0 tw: a tow under way, paid back on load)
        const o = outOf(g), n = nowOf(g), col = n && n.c ? Array.from(n.c) : g.rgb;     // (0.32.0: a respray and the upgrades are kept)
        return [g.id, g.style, g.plate, g.paint, o ? o[3] : g.hp, o ? '' : g.at, col ? col.map(v => Math.round(v * 1000) / 1000) : null, o, n ? n.up | 0 : g.up | 0, g.trk | 0];
    }) };
}
// the vehicles he had left out put back where they stood (after the save is read; on a new game: nothing, only cleared)
export function restoreOut() {
    const L = leftL(); if (!L) return;                               // (0.58.0: in another town, into the list kept for Tangier)
    for (let i = L.length - 1; i >= 0; i--) if (L[i].own || L[i].patrol) L.splice(i, 1);
    restorePatrol(L);
    for (const g of garage.list) {
        const o = g.out; g.out = null; if (!o) continue;
        const si = world.cars.styles.indexOf(g.style), x = o[0] / 10, z = o[1] / 10, bike = isBike(si);
        if (si < 0) { g.at = 'home'; continue; }
        if (o[4]) {                                                   // (0.39.0) burnt out: the shell where it burnt, until the phone recovers it
            if (!o[0] && !o[1]) { g.at = 'home'; g.hp = 15; g.gone = false; continue; }   // (an older save: no place kept)
            g.gone = true; g.wx = x; g.wz = z; g.wh = o[2] / 100; g.at = '';
            L.push(standing({ style: g.style, si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), lay: 1, z, h: o[2] / 100, c: g.rgb ? g.rgb.slice() : PAINTS[g.paint] || PAINTS[0], lights: 0, lean: 0, hp: 0, dk: 0.85, wreck: true, fireT: 0, own: g.id, up: 0, trk: g.trk | 0 }));
            continue;
        }
        L.push(standing({ style: g.style, si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), lay: 1, z, h: o[2] / 100, c: g.rgb ? g.rgb.slice() : PAINTS[g.paint] || PAINTS[0], lights: 0, lean: bike ? -0.13 : 0, hp: o[3], dk: 0, wreck: false, fireT: 0, own: g.id, up: g.up | 0, trk: g.trk | 0 }));
        g.at = '';
    }
    garage.ver++;
}
export function garageLoad(o) {
    garage.list = []; garage.next = 1; garage.spots = {}; garage.gar = {}; garage.tow = null;
    for (const k in FUEL) delete FUEL[k]; if (o && o.fu && typeof o.fu === 'object') for (const k in o.fu) keepFuel(+k, +o.fu[k]);   // (0.58.0)
    garage.pt = o && Array.isArray(o.pt) ? o.pt : null;
    if (o && o.tw > 0) { why('tow', ''); game.money += o.tw | 0; }   // (0.47.0: the tow was not kept in the save: its fee paid back)
    if (o && o.sp && typeof o.sp === 'object') for (const k in o.sp) garage.spots[k] = Math.min(PARK_MAX, o.sp[k] | 0);
    if (o && o.gl && typeof o.gl === 'object') for (const k in o.gl) garage.gar[k] = Math.min(3, o.gl[k] | 0);
    if (o && Array.isArray(o.l)) {
        garage.next = o.n | 0 || 1;
        for (const a of o.l) if (Array.isArray(a)) garage.list.push({ id: a[0] | 0, style: String(a[1] || 'hatch'), plate: String(a[2] || ''), paint: a[3] | 0, hp: a[4] | 0, at: Array.isArray(a[7]) ? '' : String(a[5] || 'home'), rgb: Array.isArray(a[6]) ? a[6] : null, out: Array.isArray(a[7]) ? a[7] : null, up: a[8] | 0, trk: a[9] | 0 });
    }
    if (!o || !o.c3) giveC3();                                        // (0.16.28) his own C3, once: in the garage at home
    garage.ver++;
}
giveC3();                                                             // (a first start, before any save)
