// Side jobs (Phase 3, DESIGN.md 13.2: money between the story's missions), started at their places (src/sim/shops.js kinds):
//  - Mourad's export list (at his garage, in a car): three wanted cars (body + colour); drive one in and sell it (he keeps it)
//  - courier runs (Colis Rapide at Place de France, on foot): a parcel to a street 0.9-2.2 km away against the clock; pays by
//    the distance; then back for the next
//  - street races (their start on the street, in a car): checkpoints along the way to the finish, against a target time;
//    gold / silver / bronze pay, the best time kept
//  - the fight club (Le Hangar, an empty lot behind the port's gate, from sunset): a crowd and the promoter wait there at
//    night, three cars light the ring; bare-knuckle fights against five fighters, each harder (health, punch, pace, guard),
//    for a purse; down = knocked out (he gets up, no hospital), out of the circle = forfeit; then the title to defend
// One job at a time, never during a story mission. The HUD shows the objective, the target (beam + route) and a timer.
import { why } from './bank.js';
import { world } from '../world/world.js';
import { player, placePlayer } from './player.js';
import { agents, spawnAgent, freeAgent, setHostile } from './agents.js';
import { arms } from './combat.js';
import { clipOf } from '../world/people.js';
import { drive, leaveCar } from './drive.js';
import { game } from './state.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { heightAt } from '../world/world.js';
import { findRoute } from './route.js';
import { routeTick } from './missions.js';
import { PAINTS } from '../world/car.js';
import { focusJobEnd, challengeStart } from './focus.js';
import { room } from './player.js';
import { FIRST } from './places.js';
import { racersStart, racersStep, racersFinish, racersStop, PRIZE } from './racers.js';

export const STYLES = ['hatch', 'sedan', 'van', 'pickup', 'suv'], BASE = [15000, 24000, 21000, 30000, 39000];   // (0.39.1, owner: selling cars pays more; was 6 000-15 500)   // (the export list's bodies: t.bodies)
// paint index -> colour name key (PAINTS: white, white, silver, grey, black, dark blue, red, beige, green, white)
export const COLOR = ['white', 'white', 'silver', 'grey', 'black', 'blue', 'red', 'beige', 'green', 'white'];
export const jobs = { kind: '', t: 0, limit: 0, tx: 0, tz: 0, pay: 0, dist: 0, courierN: 0, wanted: [], best: {}, cps: new Float32Array(128), cpN: 0, cp: 0, race: null, msg: '', count: 0, R: null,
    raceId: '', ring: 0, tier: 0, foe: null, venue: null, crowd: [], crowdOn: false, prevW: 0, koT: 0, wins: 0, rings: {}, foeName: '', F: null };   // rings: fights won per hall (0.12.1)   // the fight club: fights won (the next one), his opponent, the crowd
const TMP = new Float32Array(2), ROUTE = new Float32Array(2048);
let seed = 77;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }


export function initJobs() { if (!jobs.wanted.length) for (let i = 0; i < 3; i++) jobs.wanted.push(newWanted()); }
function newWanted() { const si = Math.floor(rnd() * STYLES.length), p = [0, 2, 3, 4, 5, 6, 7, 8][Math.floor(rnd() * 8)]; return { si, p, price: BASE[si] + Math.round(rnd() * 5) * 1500 }; }
const HERE = { x: 0, z: 0 };   // (0.47.0: one object, not a new one each step while he drives)
function here() { if (player.on || !drive.on) return player; HERE.x = drive.veh.px; HERE.z = drive.veh.pz; return HERE; }
// (0.47.0) the objective's words rebuilt only when what they show changes (k: the line and its numbers, t: the language)
let objK = -1, objT = null, objS = '';
function objNew(k, t) { if (k === objK && t === objT && mission.obj === objS) return false; objK = k; objT = t; return true; }
function objSet(s) { objS = s; mission.obj = s; }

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
    if (drive.own) return 'fx_noExportOwn';   // (0.47.0: his own registered car was paid for and came back: refused)
    const w = jobs.wanted[i]; why('export', 'mourad'); game.money += w.price; game.rep += 25; jobs.count++;
    jobs.wanted[i] = newWanted();
    const v = drive.veh, R = v.R; leaveCar(); env.placeOut(v.px + R[0] * 2.5, v.pz + R[2] * 2.5, v.yaw());
    return 'sold';
}

// ---------------------------------------------------------------- courier runs
export function courierPay(d) { return Math.round((250 + d * 0.45) / 10) * 10; }
// (0.11.0) kind: 'parcel', 'express' (a quarter less time, 60 % more pay) or 'fragile' (35 % more; broken if he is hurt)
export function startCourier(from, kind) {
    if (jobs.kind) return false;
    // a street 0.9-2.2 km away (one with a name: the objective says where)
    const D = world.cars.drive;
    for (let tries = 0; tries < 60; tries++) {
        const r = D[Math.floor(rnd() * D.length)]; if (!r.name || r.cls > 4) continue;
        const k = Math.floor(r.p.length / 6) * 3, x = r.p[k], z = r.p[k + 2], d = Math.hypot(x - from.x, z - from.z);
        if (d < 900 || d > 2200) continue;
        jobs.kind = 'courier'; jobs.tx = x; jobs.tz = z; jobs.dist = d; jobs.pay = courierPay(d); jobs.street = r.name;
        jobs.limit = d * 1.45 / 8 + 30; jobs.t = 0; challengeStart();
        jobs.ck = kind || 'parcel'; jobs.hp0 = player.hp;
        if (jobs.ck === 'express') { jobs.limit *= 0.75; jobs.pay = Math.round(jobs.pay * 1.6 / 10) * 10; } else if (jobs.ck === 'fragile') jobs.pay = Math.round(jobs.pay * 1.35 / 10) * 10;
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
    jobs.kind = 'race'; jobs.race = R; jobs.cpN = k; jobs.cp = 0; jobs.t = -3; jobs.limit = len / 15.5; jobs.dist = len; challengeStart();
    racersStart(R, ROUTE, n); jobs.place = 4;                         // (0.39.0: three rivals on the same way)
    return true;
}
export function raceTarget(R) { return R.target || 0; }

// ---------------------------------------------------------------- every step
export function jobStep(dt, t) {
    if (!jobs.kind || jobs.kind === 'gig' || jobs.kind === 'ryde' || jobs.kind === 'date' || jobs.kind === 'vice') return;   // (0.15.1 a date: src/sim/romance.js)
    jobs.t += dt;
    const h = here();
    if (jobs.kind === 'fight') { fightStep(dt, t); return; }
    if (jobs.kind === 'courier') {
        target(jobs.tx, jobs.tz);
        if (objNew(1, t)) objSet(t.job_courier.replace('%s', jobs.street)); mission.timer = Math.max(0, jobs.limit - jobs.t);
        if (Math.hypot(h.x - jobs.tx, h.z - jobs.tz) < 9) {
            why('courier', 'colis'); game.money += jobs.pay; game.rep += 10; jobs.courierN++; end('delivered', jobs.pay);
        } else if (jobs.t > jobs.limit) end('late', 0);
        else if (jobs.ck === 'fragile' && player.hp < jobs.hp0 - 4) end('broken', 0);   // (the fragile parcel: broken when he is hurt)
        return;
    }
    if (jobs.kind === 'race') {
        if (!drive.on) { end('raceOut', 0); return; }
        const i = jobs.cp, x = jobs.cps[i * 2], z = jobs.cps[i * 2 + 1];
        target(x, z);
        if (jobs.t >= 0) jobs.place = racersStep(dt, jobs.t, drive.veh.px, drive.veh.pz);
        if (objNew(jobs.t < 0 ? 2000 + Math.ceil(-jobs.t) : 10000 + jobs.place * 1000 + i, t)) objSet(jobs.t < 0 ? t.job_ready + ' ' + Math.ceil(-jobs.t) : t.rc_pos.replace('%p', jobs.place).replace('%n', 4) + '  ·  ' + t.job_race.replace('%n', (i + 1) + ' / ' + jobs.cpN));   // (0.47.0: built when the countdown, place or checkpoint changes)
        mission.timer = Math.max(0, jobs.t);
        if (jobs.t < 0) { drive.veh.vx *= 0.9; drive.veh.vz *= 0.9; return; }   // the countdown: held at the line
        if (Math.hypot(h.x - x, h.z - z) < 14) {
            jobs.cp++;
            if (jobs.cp >= jobs.cpN) {
                const tm = jobs.t, place = racersFinish(), medal = place <= 3 ? 4 - place : 0, pay = PRIZE[place - 1];   // (0.39.0: paid by his place against the rivals)
                jobs.msgPlace = place;
                const id = jobs.race.id; jobs.raceId = id; if (!jobs.best[id] || tm < jobs.best[id]) jobs.best[id] = Math.round(tm * 10) / 10;
                why('race', jobs.raceId || ''); game.money += pay; game.rep += medal * 15;
                end(medal ? 'medal' + medal : 'raceLast', pay, tm);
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
export { target as jobTarget, end as jobEnd };   // (0.12.0: the gig apps, src/sim/gigs.js)

// ---------------------------------------------------------------- the fight club
// the fighters (names in the texts: t.fighters): health, punch (x), pace (x the time between punches), guard (chance to
// block a punch: 80 % less), the purse (DH); after the fifth, the title is defended against him again
export const FIGHTERS = [
    { hp: 140, dmg: 1.0, rate: 1.0, block: 0, purse: 1500 },          // (0.39.0: purses with the bets of the night)
    { hp: 185, dmg: 1.3, rate: 0.88, block: 0.12, purse: 2700 },
    { hp: 235, dmg: 1.6, rate: 0.78, block: 0.22, purse: 4200 },
    { hp: 300, dmg: 1.9, rate: 0.68, block: 0.32, purse: 6000 },
    { hp: 380, dmg: 2.3, rate: 0.58, block: 0.42, purse: 9600 }
];
const RING_R = 6.2, OUT_R = 9;
// (0.12.1, 20 indoor halls) each hall its own five fighters (S.roster: a first name, a nickname) and its own progress; the halls
// further down the list are tougher and pay more (S.mult); Le Hangar ('ring') keeps 0.4.7's five
export function ringTier(S) { S = S || jobs.venue; const n = S ? (S.id === 'ring' ? jobs.ring : jobs.rings[S.id] || 0) : jobs.ring; return Math.min(n, FIGHTERS.length - 1); }
export function fighterName(S, k, t, ar) {
    if (!S || S.id === 'ring' || !S.roster) return t.fighters[k];
    const r = S.roster[k]; return t.fnick.replace('%s', FIRST[r[0]][ar ? 1 : 0]).replace('%n', t.nicks[r[1]]);
}
export function foeOf(S, k) { const F = FIGHTERS[k], m = S && S.mult || 1; return { hp: Math.round(F.hp * m), dmg: F.dmg * m, rate: F.rate / Math.sqrt(m), block: Math.min(0.6, F.block * m), purse: Math.round(F.purse * m / 10) * 10 }; }
// leaving a fight hall: a fight still on is lost, the people of the ring sent away
export function ringLeave() { if (jobs.kind === 'fight') { fightEnd(false); end('ringOut', 0); } dismiss(); }
// the venue's crowd: near it at night (within 70 m) the promoter and eight people stand around the ring; gone by day or
// when he is 110 m away. Called every step (open: from sunset)
export function ringTick(open) {
    const S = jobs.venue; if (!S || S.tpl) return;                   // (the indoor halls: their crowd is the room's)
    const h = here(), d = Math.hypot(h.x - S.cx, h.z - S.cz);
    if (jobs.crowdOn) {
        let n = 0; for (let i = 0; i < jobs.crowd.length; i++) { const A = jobs.crowd[i]; if (A.on && A.tag === 'ring') n++; }
        if (!n || ((d > 110 || !open) && jobs.kind !== 'fight')) dismiss();
    } else if (open && d < 70 && !jobs.kind) gather(S);
}
function gather(S) {
    jobs.crowd.length = 0;
    const P = spawnAgent(1, 0, S.px, S.pz, Math.atan2(S.cx - S.px, S.cz - S.pz));       // the promoter, at the edge by the street
    if (P) { P.tag = 'ring'; P.mode = 4; P.cheer = 0; jobs.crowd.push(P); }
    for (let i = 0; i < 8; i++) {
        const a = S.a0 + 0.55 + i / 8 * (6.2832 - 1.1), r = RING_R + (i % 3) * 0.6, x = S.cx + Math.sin(a) * r, z = S.cz + Math.cos(a) * r;
        const A = spawnAgent(1, 0, x, z, a + Math.PI); if (!A) continue;
        A.tag = 'ring'; A.mode = 4; A.cheer = i % 2; jobs.crowd.push(A);
    }
    jobs.crowdOn = true;
}
function dismiss() {
    for (let i = 0; i < jobs.crowd.length; i++) { const A = jobs.crowd[i]; if (A.on && A.tag === 'ring' && !A.hostile) freeAgent(A); }
    jobs.crowd.length = 0; jobs.crowdOn = false; lights(0);
}
function lights(on) { const C = jobs.venue && jobs.venue.cars; if (C) for (let i = 0; i < C.length; i++) C[i].lights = on; }
// a fight: he and his opponent face each other across the ring; 3 s, then the bell
export function startFight(S, night, t, ar) {
    if (jobs.kind || !player.on) return false;
    jobs.venue = S;
    if (!S.tpl && !jobs.crowdOn) gather(S);
    const k = ringTier(S), F = foeOf(S, k), ux = Math.sin(S.a0), uz = Math.cos(S.a0);             // a0: the way from the promoter in
    jobs.F = F; jobs.foeName = t ? fighterName(S, k, t, ar) : '';
    const A = spawnAgent(1, 0, S.cx + ux * 2.6, S.cz + uz * 2.6, S.a0 + Math.PI); if (!A) return false;
    A.tag = 'ringfoe'; A.ring = true; A.dmgK = F.dmg; A.rateK = F.rate; A.P.hp = F.hp; A.P.block = F.block; A.P.extraLife = 12;
    placePlayer(S.cx - ux * 2.6, S.cz - uz * 2.6, S.a0); if (room.on) player.y = room.y;
    jobs.kind = 'fight'; jobs.foe = A; jobs.tier = k; jobs.t = -3; jobs.koT = 0;
    jobs.prevW = arms.cur; arms.cur = 0; arms.act = 0; arms.ring = true; game.spar = true; game.ko = false;
    lights(night ? 1 : 0);
    return true;
}
// the knockout: he falls (the fall clip), lies there, then gets up (the clip backwards); true while it plays (no control)
export function koStep(dt) {
    if (jobs.koT <= 0) return false;
    jobs.koT -= dt;
    const T = 4 - jobs.koT, P = player.P, c = clipOf('die');
    player.act = 'ko'; player.speed = 0; P.clip = c; P.w2 = 0;
    P.frame = T < 1.3 ? Math.min(c.n - 1.01, T / 1.3 * (c.n - 1)) : T < 2.8 ? c.n - 1.01 : Math.max(0, (1 - (T - 2.8) / 1.2) * (c.n - 1.01));
    if (jobs.koT <= 0) { player.act = null; player.hp = Math.max(player.hp, 30); }
    return true;
}
function fightStep(dt, t) {
    const S = jobs.venue, A = jobs.foe, F = jobs.F || FIGHTERS[jobs.tier], h = here(), nm = jobs.foeName || t.fighters[jobs.tier];
    mission.on = true; mission.timer = -1; mission.target = false;
    mission.foe = A && A.on ? Math.max(0, A.P.hp) / F.hp : 0; mission.foeName = nm;
    if (jobs.t < 0) { if (objNew(3000 + Math.ceil(-jobs.t), t)) objSet(t.job_ready + ' ' + Math.ceil(-jobs.t)); if (A) { A.hostile = false; A.mode = 4; } return; }
    if (objNew(4000, t)) objSet(t.job_fight.replace('%s', nm));   // (0.47.0: built once a fight)
    if (A && A.on && A.P.hp > 0 && !A.hostile && !game.ko) { A.mode = 0; setHostile(A, true); }
    if (game.ko) { jobs.koT = 4; fightEnd(false); end('ringKO', 0); return; }
    if (!A || !A.on || A.P.hp <= 0) {                                         // he won: the purse, the next fighter
        const n = S.id === 'ring' ? jobs.ring : jobs.rings[S.id] || 0, pay = F.purse, champ = n === FIGHTERS.length - 1;
        why('ring', S.id); game.money += pay; game.rep += 20 + jobs.tier * 10 + (S.lvl || 0); jobs.wins++;
        if (n < FIGHTERS.length) { if (S.id === 'ring') jobs.ring++; else jobs.rings[S.id] = n + 1; }
        fightEnd(true); end(champ ? 'ringChamp' : 'ringWin', pay); return;
    }
    if (!player.on || Math.hypot(h.x - S.cx, h.z - S.cz) > OUT_R) { fightEnd(false); end('ringOut', 0); }
}
function fightEnd(won) {
    const A = jobs.foe; jobs.foe = null;
    arms.ring = false; game.spar = false; game.ko = false; if (arms.have[jobs.prevW]) arms.cur = jobs.prevW;
    mission.foe = -1;
    if (A && A.on) {
        if (A.P.hp > 0) { setHostile(A, false); A.ring = false; A.mode = 4; A.tag = 'ring'; jobs.crowd.push(A); }   // he stays to watch
        else A.tag = '';                                                     // knocked out: he lies there a while
    }
}
function end(msg, pay, tm) {
    focusJobEnd(jobs.kind, msg, jobs.kind === 'race' && jobs.race ? jobs.race.id : jobs.kind === 'fight' ? jobs.tier : '');   // (0.8.7 Focus)
    if (jobs.kind === 'race') racersStop();
    jobs.kind = ''; jobs.race = null; jobs.msg = msg; jobs.msgPay = pay; jobs.msgT = tm || 0;
    mission.obj = ''; mission.timer = -1; mission.target = false; mission.rn = 0; fx.goal.on = false;
}
export function cancelJob() { if (jobs.kind === 'fight') fightEnd(false); if (jobs.kind) end('cancelled', 0); }
// (0.47.0) New Game / another career: the side jobs as at the start (no job under way, a new export list, no best times);
// the fight club's progress: ringReset
export function jobsReset() {
    if (jobs.kind === 'fight') fightEnd(false); if (jobs.kind === 'race') racersStop();
    jobs.kind = ''; jobs.race = null; jobs.msg = ''; jobs.t = 0; jobs.wanted.length = 0; initJobs(); jobs.best = {}; jobs.courierN = 0; jobs.count = 0; jobs.raceId = '';
    mission.obj = ''; mission.timer = -1; mission.target = false; fx.goal.on = false; objK = -1;
}
export function ringReset() { if (jobs.kind === 'fight') { fightEnd(false); jobs.kind = ''; } dismiss(); jobs.venue = null; jobs.foe = null; jobs.F = null; jobs.foeName = ''; jobs.tier = 0; jobs.koT = 0; jobs.ring = 0; jobs.rings = {}; jobs.wins = 0; }   // (0.47.0: the fight halls as at the start)
// for the save
export function jobsSave() { return { w: jobs.wanted.map(w => [w.si, w.p, w.price]), b: jobs.best, c: jobs.courierN, n: jobs.count, r: jobs.ring, f: jobs.wins, rh: jobs.rings }; }
export function jobsLoad(o) {
    if (!o) return;
    if (Array.isArray(o.w)) jobs.wanted = o.w.map(a => ({ si: a[0] | 0, p: a[1] | 0, price: Math.max(a[2] | 0, BASE[a[0] | 0] || 0) }));   // (0.39.1: older saves' lower prices raised)
    if (o.b && typeof o.b === 'object') jobs.best = o.b;
    jobs.courierN = o.c | 0; jobs.count = o.n | 0; jobs.ring = Math.max(0, Math.min(FIGHTERS.length, o.r | 0)); jobs.wins = o.f | 0;
    jobs.rings = {}; if (o.rh && typeof o.rh === 'object') for (const k in o.rh) jobs.rings[k] = Math.max(0, Math.min(FIGHTERS.length, o.rh[k] | 0));
}
// (0.10.1, the phone's WAiNK) what the export garage pays today for a vehicle of this style and paint, 0 when not on the list
export function exportPrice(style, paint) {
    for (let i = 0; i < jobs.wanted.length; i++) { const w = jobs.wanted[i]; if (style === STYLES[w.si] && COLOR[PAINTS.indexOf(paint)] === COLOR[w.p]) return w.price; }
    return 0;
}
export function paintName(paint) { const i = PAINTS.indexOf(paint); return i >= 0 ? COLOR[i] : ''; }
