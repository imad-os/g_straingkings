// Side jobs (Phase 3, DESIGN.md 13.2: money between the story's missions), started at their places (src/sim/shops.js kinds):
//  - Mourad's export list (at his garage, in a car): three wanted cars (body + colour); drive one in and sell it (he keeps it)
//  - courier runs (Colis Rapide at Place de France, on foot): a parcel to a street 0.9-2.2 km away against the clock; pays by
//    the distance; then back for the next
//  - street races (their start on the street, in a car): checkpoints along the way to the finish, against a target time;
//    gold / silver / bronze pay, the best time kept
// One job at a time, never during a story mission. The HUD shows the objective, the target (beam + route) and a timer.
import { world } from '../world/world.js';
import { player } from './player.js';
import { drive, leaveCar } from './drive.js';
import { game } from './state.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { heightAt } from '../world/world.js';
import { findRoute } from './route.js';
import { routeTick } from './missions.js';
import { PAINTS } from '../world/car.js';

const STYLES = ['hatch', 'sedan', 'van'], BASE = [900, 1500, 1300];
// paint index -> colour name key (PAINTS: white, white, silver, grey, black, dark blue, red, beige, green, white)
export const COLOR = ['white', 'white', 'silver', 'grey', 'black', 'blue', 'red', 'beige', 'green', 'white'];
export const jobs = { kind: '', t: 0, limit: 0, tx: 0, tz: 0, pay: 0, dist: 0, courierN: 0, wanted: [], best: {}, cps: new Float32Array(128), cpN: 0, cp: 0, race: null, msg: '', count: 0, R: null };
const TMP = new Float32Array(2), ROUTE = new Float32Array(2048);
let seed = 77;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }


export function initJobs() { if (!jobs.wanted.length) for (let i = 0; i < 3; i++) jobs.wanted.push(newWanted()); }
function newWanted() { const si = Math.floor(rnd() * 3), p = [0, 2, 3, 4, 5, 6, 7, 8][Math.floor(rnd() * 8)]; return { si, p, price: BASE[si] + Math.round(rnd() * 5) * 100 }; }
function here() { return player.on ? player : drive.on ? { x: drive.veh.px, z: drive.veh.pz } : player; }

// ---------------------------------------------------------------- the export list
// the wanted entry his car matches (body and colour), or -1
export function wantedMatch() {
    if (!drive.on) return -1;
    for (let i = 0; i < jobs.wanted.length; i++) { const w = jobs.wanted[i]; if (drive.style === STYLES[w.si] && COLOR[PAINTS.indexOf(drive.paint)] === COLOR[w.p]) return i; }
    return -1;
}
export function wantedText(i, t) { const w = jobs.wanted[i]; return t.bodies[w.si] + ' · ' + t['col_' + COLOR[w.p]]; }
// sell the car he sits in (Mourad keeps it): paid, the entry replaced; he stands beside the garage
export function sellCar(env) {
    const i = wantedMatch(); if (i < 0) return '';
    const w = jobs.wanted[i]; game.money += w.price; game.rep += 25; jobs.count++;
    jobs.wanted[i] = newWanted();
    const v = drive.veh, R = v.R; leaveCar(); env.placeOut(v.px + R[0] * 2.5, v.pz + R[2] * 2.5, v.yaw());
    return 'sold';
}

// ---------------------------------------------------------------- courier runs
export function courierPay(d) { return Math.round((150 + d * 0.3) / 10) * 10; }
export function startCourier(from) {
    if (jobs.kind) return false;
    // a street 0.9-2.2 km away (one with a name: the objective says where)
    const D = world.cars.drive;
    for (let tries = 0; tries < 60; tries++) {
        const r = D[Math.floor(rnd() * D.length)]; if (!r.name || r.cls > 4) continue;
        const k = Math.floor(r.p.length / 6) * 3, x = r.p[k], z = r.p[k + 2], d = Math.hypot(x - from.x, z - from.z);
        if (d < 900 || d > 2200) continue;
        jobs.kind = 'courier'; jobs.tx = x; jobs.tz = z; jobs.dist = d; jobs.pay = courierPay(d); jobs.street = r.name;
        jobs.limit = d * 1.45 / 8 + 30; jobs.t = 0;
        return true;
    }
    return false;
}

// ---------------------------------------------------------------- races
// R: the race's place (src/sim/shops.js: px, pz the start, fx, fz the finish). The checkpoints: every ~160 m along the GPS
// route from the start to the finish (one-way streets kept)
export function startRace(R) {
    if (jobs.kind || !drive.on) return false;
    const n = findRoute(R.px, R.pz, R.fx, R.fz, ROUTE, 1024, true); if (n < 2) return false;
    let acc = 0, k = 0;
    for (let i = 1; i < n && k < 62; i++) {
        acc += Math.hypot(ROUTE[i * 2] - ROUTE[i * 2 - 2], ROUTE[i * 2 + 1] - ROUTE[i * 2 - 1]);
        if (acc >= 160 || i === n - 1) { jobs.cps[k * 2] = ROUTE[i * 2]; jobs.cps[k * 2 + 1] = ROUTE[i * 2 + 1]; k++; acc = 0; }
    }
    let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(ROUTE[i * 2] - ROUTE[i * 2 - 2], ROUTE[i * 2 + 1] - ROUTE[i * 2 - 1]);
    jobs.kind = 'race'; jobs.race = R; jobs.cpN = k; jobs.cp = 0; jobs.t = -3; jobs.limit = len / 15.5; jobs.dist = len;
    return true;
}
export function raceTarget(R) { return R.target || 0; }

// ---------------------------------------------------------------- every step
export function jobStep(dt, t) {
    if (!jobs.kind) return;
    jobs.t += dt;
    const h = here();
    if (jobs.kind === 'courier') {
        target(jobs.tx, jobs.tz);
        mission.obj = t.job_courier.replace('%s', jobs.street); mission.timer = Math.max(0, jobs.limit - jobs.t);
        if (Math.hypot(h.x - jobs.tx, h.z - jobs.tz) < 9) {
            game.money += jobs.pay; game.rep += 10; jobs.courierN++; end('delivered', jobs.pay);
        } else if (jobs.t > jobs.limit) end('late', 0);
        return;
    }
    if (jobs.kind === 'race') {
        if (!drive.on) { end('raceOut', 0); return; }
        const i = jobs.cp, x = jobs.cps[i * 2], z = jobs.cps[i * 2 + 1];
        target(x, z);
        mission.obj = jobs.t < 0 ? t.job_ready + ' ' + Math.ceil(-jobs.t) : t.job_race.replace('%n', (i + 1) + ' / ' + jobs.cpN);
        mission.timer = Math.max(0, jobs.t);
        if (jobs.t < 0) { drive.veh.vx *= 0.9; drive.veh.vz *= 0.9; return; }   // the countdown: held at the line
        if (Math.hypot(h.x - x, h.z - z) < 14) {
            jobs.cp++;
            if (jobs.cp >= jobs.cpN) {
                const tm = jobs.t, L = jobs.limit, medal = tm <= L ? 3 : tm <= L * 1.15 ? 2 : tm <= L * 1.3 ? 1 : 0, pay = [0, 300, 600, 1000][medal];
                const id = jobs.race.id; if (!jobs.best[id] || tm < jobs.best[id]) jobs.best[id] = Math.round(tm * 10) / 10;
                game.money += pay; game.rep += medal * 15;
                end(medal ? 'medal' + medal : 'slow', pay, tm);
            }
        }
    }
}
function target(x, z) {
    mission.on = true; mission.target = true; mission.tx = x; mission.tz = z;
    fx.goal.on = true; fx.goal.x = x; fx.goal.z = z; fx.goal.y = heightAt(x, z);
    routeTick(DT);
}
const DT = 1 / 60;
function end(msg, pay, tm) {
    jobs.kind = ''; jobs.race = null; jobs.msg = msg; jobs.msgPay = pay; jobs.msgT = tm || 0;
    mission.obj = ''; mission.timer = -1; mission.target = false; mission.rn = 0; fx.goal.on = false;
}
export function cancelJob() { if (jobs.kind) end('cancelled', 0); }
// for the save
export function jobsSave() { return { w: jobs.wanted.map(w => [w.si, w.p, w.price]), b: jobs.best, c: jobs.courierN, n: jobs.count }; }
export function jobsLoad(o) {
    if (!o) return;
    if (Array.isArray(o.w)) jobs.wanted = o.w.map(a => ({ si: a[0] | 0, p: a[1] | 0, price: a[2] | 0 }));
    if (o.b && typeof o.b === 'object') jobs.best = o.b;
    jobs.courierN = o.c | 0; jobs.count = o.n | 0;
}
