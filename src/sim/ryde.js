// A ride as a passenger (0.14.0, owner's phone plan section 9 "RydeMe", in the inDrive app: the real app is first of all for
// riders): to the GPS destination in a petit taxi (Tangier's light blue). Ordered from the phone, it comes along the streets
// (the story's driven cars: src/sim/missions.js npcMake / npcRoute / npcDrive) and waits by him; A / OK at its door: in; it
// drives him along the street route (the camera behind it), or A / OK / B skips the rest (the clock moves on by the time it
// would have taken, the loading screen covers the jump); there: he pays the fare and gets out on the pavement; the taxi
// leaves. Never while a story mission or a side job is on, nor with the police after him.
import { npcMake, npcRoute, npcDrive, npcFree, routeTick } from './missions.js';
import { carRoute, snapTo, routeLen } from './route.js';
import { world, nearestRoad, heightAt, onStreet } from '../world/world.js';
import { player, placePlayer, hidePlayer } from './player.js';
import { drive } from './drive.js';
import { jobs } from './jobs.js';
import { heat } from './police.js';
import { game } from './state.js';
import { why } from './bank.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';

export const ryde = { st: 0, N: null, tx: 0, tz: 0, name: '', fare: 0, t: 0, ver: 0, msg: '', paid: 0, mins: 0, driver: '', left: 0, eta: 0, limit: 150, stk: 0, rt: 0, d0: 0, walk: false };   // st: 0 none, 1 coming, 2 waiting, 3 riding, 4 leaving
const TAXI = [0.36, 0.64, 0.82], T2 = new Float32Array(4);
export function rydeFare(d) { return Math.round((30 + d * 0.05) / 5) * 5; }
// '' when it is on its way, else why not: 'busy', 'police', 'car', 'none' (no destination)
export function rydeOrder(tx, tz, name, storyOn) {
    if (ryde.st) return 'busy';
    if (storyOn || jobs.kind) return 'busy';
    if (heat.level > 0) return 'police';
    if (!player.on || drive.on) return 'car';
    if (!name) return 'none';
    // (0.16.20, owner: "I order a ride and no one comes") it started 220 m away as the crow flies, routed on the traffic network with
    // its one-way streets: often a 1-3 km detour, and the order died at 150 s. Now: a street a car reaches with a real way to him
    // as short as can be from 200-380 m away (16 tried), driven on the GPS's car network; a limit from its ETA
    const a0 = Math.random() * 6.2832; let bx = 0, bz = 0, bs = 1e9, bl = 0;
    for (let k = 0; k < 16; k++) {
        const a = a0 + k * 0.785, r = k < 8 ? 200 + Math.random() * 60 : 300 + Math.random() * 80;
        if (snapTo(player.x + Math.sin(a) * r, player.z + Math.cos(a) * r, true, SP) > 40) continue;
        const n = carRoute(SP[0], SP[1], player.x, player.z, RT, 512); if (n < 2) continue;
        const L = routeLen(RT, n), sc = L < 180 ? 2000 - L : L;   // (the shortest real way of at least ~180 m)
        if (sc < bs) { bs = sc; bx = SP[0]; bz = SP[1]; bl = L; }   // (0.47.0: this was inside the comment above, so the taxi always started 220 m off as the crow flies)
    }
    if (bs === 1e9) { const a = a0; bx = player.x + Math.sin(a) * 220; bz = player.z + Math.cos(a) * 220; if (nearestRoad(bx, bz, T2)) { bx = T2[0]; bz = T2[2]; } }
    const N = ryde.N = npcMake('taxi', bx, bz, TAXI); taxiRoute(N, player.x, player.z);
    ryde.driver = DRIVERS[Math.floor(Math.random() * DRIVERS.length)]; ryde.stk = 0; ryde.rt = 0; left(); ryde.limit = 90 + ryde.eta * 2.5;
    ryde.st = 1; ryde.tx = tx; ryde.tz = tz; ryde.name = name; ryde.t = 0; ryde.fare = rydeFare(Math.hypot(tx - player.x, tz - player.z)); ryde.ver++;
    objSt = 0;   // (0.47.0: a new order: its objective built afresh)
    jobs.kind = 'ryde';
    return '';
}
export function rydeCancel() { if (!ryde.st) return; end(); ryde.msg = 'rydeCancel'; }
function end() { if (ryde.N) npcFree(ryde.N); ryde.N = null; ryde.st = 0; ryde.walk = false; mission.target = false; ryde.ver++; if (jobs.kind === 'ryde') jobs.kind = ''; mission.obj = ''; fx.goal.on = false; }
// near its passenger door (on foot, within 4 m) while it waits
export function rydeNear() { const N = ryde.N; return ryde.st === 2 && player.on && N && Math.hypot(player.x - N.c.x, player.z - N.c.z) < 4.5; }
export function rydeBoard() { if (!rydeNear()) return false; hidePlayer(); ryde.walk = false; mission.target = false; taxiRoute(ryde.N, ryde.tx, ryde.tz); ryde.st = 3; ryde.t = 0; ryde.ver++; return true; }
// skip the rest of the ride: the taxi there, the clock moved on (the minutes it would have taken: returned)
export function rydeSkip() {
    if (ryde.st !== 3) return 0;
    const N = ryde.N, d = Math.hypot(ryde.tx - N.c.x, ryde.tz - N.c.z), mins = Math.round(d / 9 / 60 * 60);   // (a game minute a second: ~9 m/s)
    let x = ryde.tx, z = ryde.tz; if (nearestRoad(x, z, T2)) { x = T2[0]; z = T2[2]; }
    N.c.x = x; N.c.z = z; N.c.y = heightAt(x, z); N.n = 2; N.R[0] = N.R[2] = x; N.R[1] = N.R[3] = z; N.i = 1; N.v = 0;
    ryde.mins = mins; ryde.ver++; return mins;
}
// each step: t the texts
export function rydeStep(dt, t) {
    if (!ryde.st) return;
    const N = ryde.N; ryde.t += dt;
    if (ryde.st === 1) {                                              // coming to him
        left(); unstick(N, dt);
        const lk = ryde.left < 1000 ? Math.round(ryde.left / 10) : 1000 + Math.round(ryde.left / 100), mk = Math.max(1, Math.round(ryde.eta / 60));
        if (!objSame(1, lk * 1000 + mk, t)) objSet(t.ry_eta.replace('%s', ryde.driver).replace('%d', ryde.left < 1000 ? Math.round(ryde.left / 10) * 10 + ' m' : (ryde.left / 1000).toFixed(1) + ' km').replace('%m', Math.max(1, Math.round(ryde.eta / 60))));   // (0.47.0: rebuilt only when the distance or the minutes change)
        mission.on = true; mission.target = false;
        fx.goal.on = true; fx.goal.x = N.c.x; fx.goal.z = N.c.z; fx.goal.y = N.c.y;
        if ((ryde.rt += dt) > 8 && N.n > 1 && Math.hypot(player.x - N.R[N.n * 2 - 2], player.z - N.R[N.n * 2 - 1]) > 30) { ryde.rt = 0; taxiRoute(N, player.x, player.z); }   // (he walked off: to where he is now)
        const there = npcDrive(N, dt, 11) || Math.hypot(player.x - N.c.x, player.z - N.c.z) < 12;
        if (there) { N.v = 0; ryde.st = 2; ryde.t = 0; ryde.d0 = Math.hypot(player.x - N.c.x, player.z - N.c.z); ryde.ver++; ryde.msg = 'rydeHere'; }
        if (ryde.t > ryde.limit) { end(); ryde.msg = 'rydeLost'; }
    } else if (ryde.st === 2) {                                       // waiting by him
        // (0.16.20) he is off the streets a car reaches (a lane, steps): it waits at the nearest one and the GPS walks him there;
        // it leaves only when he goes 80 m further off than he was, or after 3 minutes
        const d = player.on ? Math.hypot(player.x - N.c.x, player.z - N.c.z) : 0;
        fx.goal.on = true; fx.goal.x = N.c.x; fx.goal.z = N.c.z; fx.goal.y = N.c.y;
        ryde.walk = d > 20;
        if (ryde.walk) { if (!objSame(2, Math.round(d / 10), t)) objSet(t.ry_walk.replace('%d', Math.round(d / 10) * 10)); mission.target = true; mission.tx = N.c.x; mission.tz = N.c.z; routeTick(dt); }
        else { mission.obj = t.ry_board; mission.target = false; }
        if (player.on && (d > ryde.d0 + 80 || ryde.t > 180)) { end(); ryde.msg = 'rydeLeft'; }
    } else if (ryde.st === 3) {                                       // driving him there
        if (!objSame(3, 0, t)) objSet(t.ry_riding.replace('%s', ryde.name)); fx.goal.on = false; unstick(N, dt);   // (0.47.0: built once a ride)
        const there = npcDrive(N, dt, 12.5);
        if (there || Math.hypot(ryde.tx - N.c.x, ryde.tz - N.c.z) < 18) {      // there: he pays, gets out on the pavement side
            const pay = Math.min(game.money, ryde.fare); why('ryde', ''); game.money -= pay; ryde.paid = pay;
            const rx = -Math.cos(N.c.h), rz = Math.sin(N.c.h); let x = N.c.x + rx * 1.8, z = N.c.z + rz * 1.8;
            for (let k = 0; k < 10 && onStreet(x, z, 0); k++) { x += rx * 0.6; z += rz * 0.6; }
            placePlayer(x, z, N.c.h); ryde.st = 4; ryde.t = 0; ryde.msg = 'rydeDone'; mission.obj = ''; ryde.ver++;
            const a = N.c.h; npcRoute(N, N.c.x + Math.sin(a) * 300, N.c.z + Math.cos(a) * 300);
        }
    } else if (ryde.st === 4) {                                       // it drives off and is gone
        npcDrive(N, dt, 11);
        if (ryde.t > 25 || Math.hypot(player.x - N.c.x, player.z - N.c.z) > 90) end();
        else if (jobs.kind === 'ryde') jobs.kind = '';
    }
}
// (0.47.0) the objective's words are rebuilt only when what they show changes (st: which line, k: its numbers, t: the language)
let objSt = 0, objK = -1, objT = null, objS = '';
function objSame(st, k, t) { if (st === objSt && k === objK && t === objT && mission.obj === objS) return true; objSt = st; objK = k; objT = t; return false; }
function objSet(s) { objS = s; mission.obj = s; }
const DRIVERS = ['Karim', 'Youssef', 'Hamid', 'Said', 'Nabil', 'Rachid', 'Omar', 'Mustapha', 'Abdelilah', 'Hicham'];
const SP = [0, 0], RT = new Float32Array(1024);
// its way on the GPS's car network (one-way streets kept; a place off the streets: the nearest point a car reaches)
function taxiRoute(N, x, z) { const n = carRoute(N.c.x, N.c.z, x, z, N.R, 512); if (n >= 2) { N.n = n; N.i = 0; N.s = 0; } else npcRoute(N, x, z); }
// what is left of its way (m) and the time (s, ~9 m/s in town)
function left() {
    const N = ryde.N, R = N.R; if (!N || N.n < 2) { ryde.left = 0; ryde.eta = 0; return; }
    let L = 0, i = Math.min(N.i, N.n - 2); L += Math.hypot(R[i * 2 + 2] - N.c.x, R[i * 2 + 3] - N.c.z);
    for (let k = i + 1; k < N.n - 1; k++) L += Math.hypot(R[k * 2 + 2] - R[k * 2], R[k * 2 + 3] - R[k * 2 + 1]);
    ryde.left = L; ryde.eta = L / 9;
}
// held up for 4 s (a stopped car, a queue that never moves): it slips past for 3 s
function unstick(N, dt) {
    if (N.v < 0.5 && N.i < N.n - 1) ryde.stk += dt; else ryde.stk = 0;
    if (ryde.stk > 4) { N.ghost = 3; ryde.stk = 0; }
}
// the camera while he rides: behind and above the taxi, eased (eye, look: out)
const CE = new Float32Array(3); let ceOn = false;
export function rydeView(dt, eye, look) {
    const c = ryde.N.c, fx = Math.sin(c.h), fz = Math.cos(c.h);
    const ex = c.x - fx * 7.5, ey = c.y + 3.2, ez = c.z - fz * 7.5, k = ceOn ? Math.min(1, dt * 4) : 1; ceOn = true;
    CE[0] += (ex - CE[0]) * k; CE[1] += (ey - CE[1]) * k; CE[2] += (ez - CE[2]) * k;
    eye[0] = CE[0]; eye[1] = CE[1]; eye[2] = CE[2]; look[0] = c.x + fx * 6; look[1] = c.y + 1; look[2] = c.z + fz * 6;
}
export function rydeViewReset() { ceOn = false; }
