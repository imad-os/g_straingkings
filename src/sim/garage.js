// His vehicles (0.14.0, owner's phone plan section 9: "his cars: registration, condition, kept in the safehouses' garages; a
// courier brings one to where he is"). A vehicle becomes his when he drives it into the garage of a safehouse he owns (A /
// OK at its door in the vehicle): stored there, registered with a Moroccan plate, its condition and paint kept. WAiNK > My
// vehicles lists them; Scooter Bros (150 DH) drives one to where he is (a courier at the wheel, the story's driven cars:
// src/sim/missions.js), parks it by him and walks off. Out in the city it stays his (its record carries `own`); burnt out,
// it is written off. Saved with the game (src/sim/save.js `gv`). Nothing here runs per frame but the delivery's few steps.
import { npcMake, npcRoute, npcDrive, npcFree } from './missions.js';
import { world, nearestRoad, heightAt, streetHeading } from '../world/world.js';
import { player } from './player.js';
import { drive, leaveCar } from './drive.js';
import { game } from './state.js';
import { why } from './bank.js';
import { spawnAgent, walkAgent, freeAgent } from './agents.js';
import { PAINTS } from '../world/car.js';

export const garage = { list: [], ver: 0, next: 1, del: null, msg: '' };   // del: the delivery under way
export const MAX_VEH = 6, DELIVER = 150;
const LET = ['أ', 'ب', 'د', 'ه', 'و', 'ط'];
function plate(id) { const n = 10000 + ((id * 7919 + 4243) % 89999); return n + ' | ' + LET[id % LET.length] + ' | 40'; }   // (40: Tangier's number)
// he drives into his garage at safehouse S: stored ('' when done, else why not: 'full')
export function storeCar(S) {
    if (!drive.on) return 'car';
    let G = drive.own ? garage.list.find(g => g.id === drive.own) : null;
    if (!G) {
        if (garage.list.length >= MAX_VEH) return 'full';
        G = { id: garage.next++, style: drive.style, plate: '', paint: 0, hp: 100, at: '' }; G.plate = plate(G.id); garage.list.push(G);
    }
    G.style = drive.style; G.paint = Math.max(0, PAINTS.indexOf(drive.paint)); G.rgb = drive.paint.slice ? Array.from(drive.paint) : null; G.hp = Math.round(drive.hp); G.at = S.id; G.up = drive.up;
    removeOut(G.id);
    leaveCar(); garage.ver++;
    return '';
}
function removeOut(id) { const L = world.cars && world.cars.left; if (!L) return; for (let i = L.length - 1; i >= 0; i--) if (L[i].own === id) L.splice(i, 1); }
// where it is now: a safehouse's id, or 'out' (in the city: x, z of its record), or 'driving' (he is in it)
export function whereOf(G) {
    if (drive.on && drive.own === G.id) return 'driving';
    const L = world.cars && world.cars.left; if (L) for (const c of L) if (c.own === G.id) { G.x = c.x; G.z = c.z; G.hp = c.hp == null ? G.hp : Math.round(c.hp); if (c.wreck) G.gone = true; return 'out'; }
    return G.at || 'out';
}
// Scooter Bros: bring vehicle G to him ('' on its way, else why not: 'busy', 'money', 'here', 'gone')
export function deliver(G) {
    if (garage.del) return 'busy';
    if (game.money < DELIVER) return 'money';
    const w = whereOf(G); if (w === 'driving') return 'here'; if (G.gone) return 'gone';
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
    garage.list.unshift(G); if (garage.list.length > MAX_VEH) garage.list.length = MAX_VEH;
}
// it waits parked in the street by Ilyas's door the first time (main.js after the save is read and on a new game)
export function parkC3() {
    const G = garage.list.find(g => g.style === 'c3' && g.fresh); if (!G || !world.cars) return null;
    const T = DT2; let x = -650, z = -800; if (nearestRoad(x, z, T)) { x = T[0]; z = T[2]; }
    const h = streetHeading(x, z), si = world.cars.styles.indexOf('c3'), cx = x - Math.cos(h) * 1.7, cz = z + Math.sin(h) * 1.7;
    const c = { style: 'c3', si, kvx: 0, kvz: 0, kw: 0, x: cx, y: heightAt(cx, cz), z: cz, h, c: G.rgb.slice(), lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, own: G.id };
    removeOut(G.id); world.cars.left.push(c); G.at = ''; G.fresh = false; garage.ver++;
    return c;
}
let courier = null, courierT = 0;
export function courierStep(dt) { if (!courier) return; courierT += dt; if (courierT > 25 || courier.tag !== 'courier') { if (courier.tag === 'courier') freeAgent(courier); courier = null; } }
// (0.30.0, owner 2026-12-07: "the owned car's position in the map must be saved, and its state") Where one of his vehicles
// stands out in the city: [x dm, z dm, heading crad, condition, burnt out], from the car he left or the one he is driving
function outOf(g) {
    if (g.gone) return [0, 0, 0, 0, 1];
    if (drive.on && drive.own === g.id && drive.veh) return [Math.round(drive.veh.px * 10), Math.round(drive.veh.pz * 10), Math.round(drive.veh.yaw() * 100), Math.round(drive.hp), 0];
    const L = world.cars && world.cars.left;
    if (L) for (const c of L) if (c.own === g.id) return [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(c.h * 100), Math.round(c.hp == null ? g.hp : c.hp), c.wreck ? 1 : 0];
    return null;
}
// the car itself, when it is out: the one he drives or the record he left (its colour and upgrades may be newer than G's)
function nowOf(g) {
    if (drive.on && drive.own === g.id) return { c: drive.paint, up: drive.up };
    const L = world.cars && world.cars.left; if (L) for (const c of L) if (c.own === g.id) return c;
    return null;
}
export function garageSave() {
    return { c3: 1, n: garage.next, l: garage.list.map(g => {
        const o = outOf(g), n = nowOf(g), col = n && n.c ? Array.from(n.c) : g.rgb;     // (0.32.0: a respray and the upgrades are kept)
        return [g.id, g.style, g.plate, g.paint, o ? o[3] : g.hp, o ? '' : g.at, col ? col.map(v => Math.round(v * 1000) / 1000) : null, o, n ? n.up | 0 : g.up | 0];
    }) };
}
// the vehicles he had left out put back where they stood (after the save is read; on a new game: nothing, only cleared)
export function restoreOut() {
    const L = world.cars && world.cars.left; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].own) L.splice(i, 1);
    for (const g of garage.list) {
        const o = g.out; g.out = null; if (!o) continue;
        const si = world.cars.styles.indexOf(g.style), x = o[0] / 10, z = o[1] / 10, bike = g.style === 'scooter' || g.style === 'moto';
        if (o[4]) { g.at = 'home'; g.hp = 15; g.gone = false; continue; }   // (burnt out: towed home, barely alive; his C3 and the RC kit in it are never lost for good)
        if (si < 0) { g.at = 'home'; continue; }
        L.push({ style: g.style, si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), z, h: o[2] / 100, c: g.rgb ? g.rgb.slice() : PAINTS[g.paint] || PAINTS[0], lights: 0, lean: bike ? -0.13 : 0, hp: o[3], dk: 0, wreck: false, fireT: 0, own: g.id, up: g.up | 0 });
        g.at = '';
    }
    garage.ver++;
}
export function garageLoad(o) {
    garage.list = []; garage.next = 1;
    if (o && Array.isArray(o.l)) {
        garage.next = o.n | 0 || 1;
        for (const a of o.l) if (Array.isArray(a)) garage.list.push({ id: a[0] | 0, style: String(a[1] || 'hatch'), plate: String(a[2] || ''), paint: a[3] | 0, hp: a[4] | 0, at: Array.isArray(a[7]) ? '' : String(a[5] || 'home'), rgb: Array.isArray(a[6]) ? a[6] : null, out: Array.isArray(a[7]) ? a[7] : null, up: a[8] | 0 });
    }
    if (!o || !o.c3) giveC3();                                        // (0.16.28) his own C3, once: in the garage at home
    garage.ver++;
}
giveC3();                                                             // (a first start, before any save)
