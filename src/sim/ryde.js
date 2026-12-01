// A ride as a passenger (0.14.0, owner's phone plan section 9 "RydeMe", in the inDrive app: the real app is first of all for
// riders): to the GPS destination in a petit taxi (Tangier's light blue). Ordered from the phone, it comes along the streets
// (the story's driven cars: src/sim/missions.js npcMake / npcRoute / npcDrive) and waits by him; A / OK at its door: in; it
// drives him along the street route (the camera behind it), or A / OK / B skips the rest (the clock moves on by the time it
// would have taken, the loading screen covers the jump); there: he pays the fare and gets out on the pavement; the taxi
// leaves. Never while a story mission or a side job is on, nor with the police after him.
import { npcMake, npcRoute, npcDrive, npcFree } from './missions.js';
import { world, nearestRoad, heightAt, onStreet } from '../world/world.js';
import { player, placePlayer, hidePlayer } from './player.js';
import { drive } from './drive.js';
import { jobs } from './jobs.js';
import { heat } from './police.js';
import { game } from './state.js';
import { why } from './bank.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';

export const ryde = { st: 0, N: null, tx: 0, tz: 0, name: '', fare: 0, t: 0, ver: 0, msg: '', paid: 0, mins: 0 };   // st: 0 none, 1 coming, 2 waiting, 3 riding, 4 leaving
const TAXI = [0.36, 0.64, 0.82], T2 = new Float32Array(4);
export function rydeFare(d) { return Math.round((30 + d * 0.05) / 5) * 5; }
// '' when it is on its way, else why not: 'busy', 'police', 'car', 'none' (no destination)
export function rydeOrder(tx, tz, name, storyOn) {
    if (ryde.st) return 'busy';
    if (storyOn || jobs.kind) return 'busy';
    if (heat.level > 0) return 'police';
    if (!player.on || drive.on) return 'car';
    if (!name) return 'none';
    const a = Math.random() * 6.2832;                                  // it starts ~220 m away, on a street
    let x = player.x + Math.sin(a) * 220, z = player.z + Math.cos(a) * 220;
    if (nearestRoad(x, z, T2)) { x = T2[0]; z = T2[2]; }
    const N = ryde.N = npcMake('taxi', x, z, TAXI); npcRoute(N, player.x, player.z);
    ryde.st = 1; ryde.tx = tx; ryde.tz = tz; ryde.name = name; ryde.t = 0; ryde.fare = rydeFare(Math.hypot(tx - player.x, tz - player.z)); ryde.ver++;
    jobs.kind = 'ryde';
    return '';
}
export function rydeCancel() { if (!ryde.st) return; end(); ryde.msg = 'rydeCancel'; }
function end() { if (ryde.N) npcFree(ryde.N); ryde.N = null; ryde.st = 0; ryde.ver++; if (jobs.kind === 'ryde') jobs.kind = ''; mission.obj = ''; fx.goal.on = false; }
// near its passenger door (on foot, within 4 m) while it waits
export function rydeNear() { const N = ryde.N; return ryde.st === 2 && player.on && N && Math.hypot(player.x - N.c.x, player.z - N.c.z) < 4.5; }
export function rydeBoard() { if (!rydeNear()) return false; hidePlayer(); npcRoute(ryde.N, ryde.tx, ryde.tz); ryde.st = 3; ryde.t = 0; ryde.ver++; return true; }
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
        mission.obj = t.ry_coming; mission.on = true; mission.target = false;
        fx.goal.on = true; fx.goal.x = N.c.x; fx.goal.z = N.c.z; fx.goal.y = N.c.y;
        const there = npcDrive(N, dt, 11) || Math.hypot(player.x - N.c.x, player.z - N.c.z) < 12;
        if (there) { N.v = 0; ryde.st = 2; ryde.ver++; ryde.msg = 'rydeHere'; }
        if (ryde.t > 150) { end(); ryde.msg = 'rydeLost'; }
    } else if (ryde.st === 2) {                                       // waiting by him
        mission.obj = t.ry_board; fx.goal.on = true; fx.goal.x = N.c.x; fx.goal.z = N.c.z; fx.goal.y = N.c.y;
        if (player.on && Math.hypot(player.x - N.c.x, player.z - N.c.z) > 80) { end(); ryde.msg = 'rydeLeft'; }
    } else if (ryde.st === 3) {                                       // driving him there
        mission.obj = t.ry_riding.replace('%s', ryde.name); fx.goal.on = false;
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
// the camera while he rides: behind and above the taxi, eased (eye, look: out)
const CE = new Float32Array(3); let ceOn = false;
export function rydeView(dt, eye, look) {
    const c = ryde.N.c, fx = Math.sin(c.h), fz = Math.cos(c.h);
    const ex = c.x - fx * 7.5, ey = c.y + 3.2, ez = c.z - fz * 7.5, k = ceOn ? Math.min(1, dt * 4) : 1; ceOn = true;
    CE[0] += (ex - CE[0]) * k; CE[1] += (ey - CE[1]) * k; CE[2] += (ez - CE[2]) * k;
    eye[0] = CE[0]; eye[1] = CE[1]; eye[2] = CE[2]; look[0] = c.x + fx * 6; look[1] = c.y + 1; look[2] = c.z + fz * 6;
}
export function rydeViewReset() { ceOn = false; }
