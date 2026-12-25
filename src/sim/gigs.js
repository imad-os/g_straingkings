// Gig apps (0.12.0, owner 2026-12-01: "work through their apps like normal: open the app, accept the clients"). Three apps on
// his phone (src/ui/phone.js); 0.13.0, owner: "the same names: Glovo for deliveries, inDrive for rides; a private game, not
// commercial": the real names and colours (the icons are our own drawings), Ghost stays fictional:
//  - Glovo (food and grocery delivery, yellow and green): go online, orders come in; accept one, pick it up at the restaurant /
//    shop (someone comes out of the door with the bag), take it to the client's street: the client comes down from home to
//    the pavement, takes it, pays (a tip when it is quick and the food was not knocked about), goes back in
//  - inDrive (rides, lime on black; the passenger names a fare and he can ask for more, like the real app): in a car; the
//    passenger waits on the pavement, walks to the car and gets in (seen in the passenger seat: src/main.js paxSeat), is
//    driven to the destination, gets out and walks off; scared off by the police or by being thrown about
//  - Ghost (the dark one, black and red): contracts for far more money: a hit (a man and his guard on a street), a car to bring
//    to a drop (a body and colour, as on Mourad's list) and a package (a contact hands it over; the police may have been
//    tipped off: a star on the way)
//    (0.39.0, owner: "a killing job for 3000 DH is not realistic, at least 10-15k; more Ghost jobs with the drones"): the
//    underworld's prices (a hit 12-18 thousand), and drone contracts (src/sim/spy.js through spy.via 'ghost'): film a meeting,
//    tail a man, photograph sites from the RC plane, bug a talk with the RC car, drop a package on a roof terrace
// One gig at a time (jobs.kind = 'gig', so no other side job, nor a story mission, at the same time). Offers come every
// 15-35 s while an app is online and he is free; they wait a minute. No allocation per step (offers are made rarely).
import { isBig, world, insideLot, onStreet } from '../world/world.js';
import { player } from './player.js';
import { drive, leaveCar } from './drive.js';
import { spawnAgent, freeAgent, walkAgent } from './agents.js';
import { jobs, jobTarget, jobEnd, STYLES, COLOR, BASE } from './jobs.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { why } from './bank.js';
import { game } from './state.js';
import { heat } from './police.js';
import { crime } from './combat.js';
import { PAINTS } from '../world/car.js';
import { age } from './age.js';
import { SHOPS } from './shops.js';
import { isOpen } from './places.js';
import { clock } from './clock.js';
import { setHostile } from './agents.js';
import { vipOpen } from './club.js';
import { toLocal } from '../world/interior.js';
import { partyDress } from '../world/people.js';
import { rcOwned } from './shops.js';
import { SPY, spyHooks } from './spy.js';
import { isPolice } from './career.js';   // (0.40.0 no Ghost jobs for an officer)
import { TEXT } from '../i18n.js';   // (0.47.0: the streets' Arabic names in the objectives)

export const FOOD = ['Snack Al Boughaz', 'Pizza Malabata', 'Tacos du Détroit', 'Chez Hadj Poisson', 'Burger Tanja', 'Dar Tajine', 'Sandwich Spartel', 'La Brochette d’Or', 'Msemen Lalla Fatima', 'Sushi Marina Bay'];
export const SHOPN = ['Supérette Atlas', 'Hanout Souani', 'Mini-Marché Iberia', 'Épicerie du Marshan'];
export const CLIENTS = ['Youssef', 'Salma', 'Hamza', 'Imane', 'Mehdi', 'Khadija', 'Omar', 'Nour', 'Ayoub', 'Sara', 'Rachid', 'Hiba', 'Anas', 'Meryem', 'Karim', 'Zineb', 'Ilyas B.', 'Ghita'];
export const MARKS = ['Le Borgne', 'Tito', 'Driss “Moto”', 'Hamid Sardines', 'El Gordo', 'Saïd Lunettes', 'Babou'];
export const APPS3 = ['yummo', 'yalla', 'ghost'];
const MARKS2_N = 5;   // (0.15.2 all fictional; 0.47.0: their names and titles in the texts, t.fx_marks2, the offer keeps the index: O.m2)
let isNight = false;
// on: online per app; offers: [{ id, app, kind, from, who, ax, az, bx, bz, d, pay, left, ask }]; cur: the gig under way;
// st: per app { n done, earn, stars (sum), rated }; pax: the passenger seated in his car (look), or null
export const gig = { on: { yummo: false, yalla: false, ghost: false }, offers: [], ver: 0, cur: null, st: {}, pax: null, nextT: 6, note: null, msg: '', noTip: false };   // noTip: dev / the checks
for (const a of APPS3) gig.st[a] = { n: 0, earn: 0, stars: 0, rated: 0 };
let seed = 4242, oid = 1;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function pick(L) { return L[Math.floor(rnd() * L.length)]; }
const PT = new Float32Array(4), D2 = new Float32Array(2);
const HERE = { x: 0, z: 0 };   // (0.47.0: one object, not a new one each call while he drives)
function here() { if (player.on || !drive.on) return player; HERE.x = drive.veh.px; HERE.z = drive.veh.pz; return HERE; }
function hx() { return player.on ? player.x : drive.on ? drive.veh.px : player.x; }
function hz() { return player.on ? player.z : drive.on ? drive.veh.pz : player.z; }

// a point on the pavement of a named street dMin..dMax from (x, z): PT = x, z, and the way off the street (nx, nz: toward the
// buildings on that side). false when none was found
function streetPoint(x, z, dMin, dMax, named) {
    const D = world.cars && world.cars.drive; if (!D) return false;
    for (let tries = 0; tries < 80; tries++) {
        const r = D[Math.floor(rnd() * D.length)]; if ((named && !r.name) || r.cls > 4 || r.p.length < 9) continue;   // (three points at least: the one picked has neighbours)
        const n = r.p.length / 3, k = Math.min(n - 2, 1 + Math.floor(rnd() * (n - 2))) * 3;
        const px = r.p[k], pz = r.p[k + 2], d = Math.hypot(px - x, pz - z); if (d < dMin || d > dMax) continue;
        let tx = r.p[k + 3] - r.p[k - 3], tz = r.p[k + 5] - r.p[k - 1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const s = rnd() < 0.5 ? 1 : -1, nx = -tz * s, nz = tx * s;
        let off = r.hw + 0.6; while (off < r.hw + 14 && onStreet(px + nx * off, pz + nz * off, 0)) off += 0.5;   // (off any asphalt: a wide boulevard, a junction)
        off += 1.2; if (insideLot(px + nx * off, pz + nz * off) || onStreet(px + nx * off, pz + nz * off, 0.3)) continue;                                      // (on the pavement, not in a building)
        if (!(Math.abs(nx) + Math.abs(nz) > 0.5) || !isFinite(px + pz)) continue;
        PT[0] = px + nx * off; PT[1] = pz + nz * off; PT[2] = nx; PT[3] = nz; streetName = r.name || ''; streetNameAr = r.nameAr || r.name || '';
        return true;
    }
    return false;
}
let streetName = '', streetNameAr = '';
// the door of the building beside a pavement point (x, z) on the side (nx, nz): the last point outside the lot, up to 30 m in;
// the pavement point itself when no building is there
function doorOf(x, z, nx, nz, out) {
    let lx = x, lz = z;
    for (let s = 1; s <= 30; s += 0.75) { const px = x + nx * s, pz = z + nz * s; if (insideLot(px, pz)) { out[0] = lx; out[1] = lz; return true; } lx = px; lz = pz; }
    out[0] = x + nx * 2.5; out[1] = z + nz * 2.5; return false;
}

// ---------------------------------------------------------------- offers
function makeOffer(app) {
    const x = hx(), z = hz(), O = { id: oid++, app, kind: '', from: '', who: '', ax: 0, az: 0, anx: 0, anz: 0, bx: 0, bz: 0, bnx: 0, bnz: 0, d: 0, pay: 0, left: 60, ask: 0,
        aSt: '', aStAr: '', bSt: '', bStAr: '', si: 0, p: 0, mark: '' };
    if (app === 'yummo') {
        O.kind = rnd() < 0.75 ? 'food' : 'shop'; O.from = O.kind === 'food' ? pick(FOOD) : pick(SHOPN); O.who = pick(CLIENTS);
        if (!streetPoint(x, z, 150, 1100, true)) return null; O.ax = PT[0]; O.az = PT[1]; O.anx = PT[2]; O.anz = PT[3]; O.aSt = streetName; O.aStAr = streetNameAr;
        if (!streetPoint(O.ax, O.az, 450, 1700, true)) return null; O.bx = PT[0]; O.bz = PT[1]; O.bnx = PT[2]; O.bnz = PT[3]; O.bSt = streetName; O.bStAr = streetNameAr;
        O.d = Math.hypot(O.bx - O.ax, O.bz - O.az); O.pay = Math.round((55 + O.d * 0.12 + (O.kind === 'shop' ? 25 : 0)) / 5) * 5;
    } else if (app === 'yalla') {
        O.kind = 'ride'; O.who = pick(CLIENTS);
        if (!streetPoint(x, z, 120, 800, true)) return null; O.ax = PT[0]; O.az = PT[1]; O.anx = PT[2]; O.anz = PT[3]; O.aSt = streetName; O.aStAr = streetNameAr;
        if (!streetPoint(O.ax, O.az, 900, 3600, true)) return null; O.bx = PT[0]; O.bz = PT[1]; O.bnx = PT[2]; O.bnz = PT[3]; O.bSt = streetName; O.bStAr = streetNameAr;
        O.d = Math.hypot(O.bx - O.ax, O.bz - O.az); O.pay = Math.round((70 + O.d * 0.15) * (0.85 + rnd() * 0.3) / 5) * 5;
    } else {
        // (0.15.2) the night's vice jobs too: protection money from a club, a deal in a club's VIP booth, photos of a man who should
        // not be seen leaving a club, a debt to collect (hurt, not killed)
        const k = rnd(); O.kind = k < 0.22 ? 'hit' : k < 0.42 ? 'steal' : k < 0.58 ? 'pkg' : k < 0.72 || !isNight ? 'debt' : k < 0.82 ? 'protect' : k < 0.91 || !age.x ? 'vip' : 'photo'; O.left = 90;
        if (rnd() < droneShare()) {                                   // (0.39.0) a drone contract, for a drone he owns
            const L = []; for (let i = 0; i < DRONE_K.length; i++) if (rcOwned(SPY[i].kind)) L.push(i);
            const i = pick(L); O.kind = DRONE_K[i]; O.dk = i; O.drone = true; O.mark = i === 2 || i === 4 ? '' : pick(MARKS); O.sx = Math.floor(rnd() * 4);   // (a site / roof terrace: gg_sites / gg_roofs[O.sx])
            O.pay = Math.round((DRONE_PAY[i] + rnd() * 4000) / 100) * 100; O.d0 = 300;
            return O;
        }
        if (O.kind === 'protect' || O.kind === 'vip' || O.kind === 'photo') {
            const L = SHOPS.filter(S => S.kind === 'club' && isOpen(S, clock.min) && Math.hypot(S.px - x, S.pz - z) > 250 && Math.hypot(S.px - x, S.pz - z) < 2600);
            if (!L.length) return null;
            const S = pick(L); O.from = S.id; O.ax = S.px; O.az = S.pz; O.anx = -Math.cos(S.h); O.anz = Math.sin(S.h);
            O.mark = ''; O.m2 = O.kind === 'photo' ? Math.floor(rnd() * MARKS2_N) : -1;   // (0.47.0: an index into t.fx_marks2)
            O.pay = Math.round((O.kind === 'protect' ? 8000 + rnd() * 4000 : O.kind === 'vip' ? 12000 + rnd() * 4000 : 9000 + rnd() * 4000) / 100) * 100;
        } else if (O.kind === 'debt') {
            O.mark = pick(MARKS); if (!streetPoint(x, z, 400, 2000, true)) return null; O.ax = PT[0]; O.az = PT[1]; O.anx = PT[2]; O.anz = PT[3]; O.aSt = streetName; O.aStAr = streetNameAr;
            O.pay = Math.round((6000 + rnd() * 3000) / 100) * 100;
        } else if (O.kind === 'hit') {
            O.mark = pick(MARKS); if (!streetPoint(x, z, 500, 2200, true)) return null; O.ax = PT[0]; O.az = PT[1]; O.anx = PT[2]; O.anz = PT[3]; O.aSt = streetName; O.aStAr = streetNameAr;
            O.pay = Math.round((12000 + rnd() * 6000) / 100) * 100;
        } else if (O.kind === 'steal') {
            O.si = Math.floor(rnd() * STYLES.length); O.p = [0, 2, 3, 4, 5, 6, 7, 8][Math.floor(rnd() * 8)];
            if (!streetPoint(x, z, 800, 2600, true)) return null; O.bx = PT[0]; O.bz = PT[1]; O.bnx = PT[2]; O.bnz = PT[3]; O.bSt = streetName; O.bStAr = streetNameAr;
            O.pay = Math.round(BASE[O.si] * (1.25 + rnd() * 0.4) / 100) * 100;
        } else {
            if (!streetPoint(x, z, 200, 1200, true)) return null; O.ax = PT[0]; O.az = PT[1]; O.anx = PT[2]; O.anz = PT[3]; O.aSt = streetName; O.aStAr = streetNameAr;
            if (!streetPoint(O.ax, O.az, 1000, 2600, true)) return null; O.bx = PT[0]; O.bz = PT[1]; O.bnx = PT[2]; O.bnz = PT[3]; O.bSt = streetName; O.bStAr = streetNameAr;
            O.d = Math.hypot(O.bx - O.ax, O.bz - O.az); O.pay = Math.round((4000 + O.d * 2) / 100) * 100;
        }
    }
    O.d0 = Math.hypot((O.ax || O.bx) - x, (O.az || O.bz) - z);
    return O;
}
// (0.39.0) the drone contracts (src/sim/spy.js SPY order), their base pay, and the share of Ghost offers they make when he owns
// a drone (a third with one, half with all three)
const DRONE_K = ['dmeet', 'dtail', 'dsurvey', 'dear', 'ddrop'], DRONE_PAY = [9000, 12000, 10000, 11000, 13000];
function droneShare() { let n = 0; for (let i = 0; i < 3; i++) if (rcOwned(i)) n++; return n ? 0.2 + n * 0.1 : 0; }
// a Ghost drone job done (or failed) through src/sim/spy.js: counted in the app
spyHooks.ghost = (pay) => { const S = gig.st.ghost; if (pay > 0) { S.n++; S.earn += pay; S.stars += 5; } else S.stars += 1; S.rated++; gig.ver++; };
// dev / the checks: an offer of this app (and kind) now
export function gigOffer(app, kind) { for (let i = 0; i < 60; i++) { const O = makeOffer(app); if (O && (!kind || O.kind === kind)) { gig.offers.push(O); gig.ver++; gig.note = O; return O; } } return null; }
export function gigFree(storyOn) { return !gig.cur && !jobs.kind && !storyOn; }
// every step: offers come and go while an app is online and he is free; the gig under way
export function gigStep(dt, t, storyOn, night) {
    isNight = !!night;
    for (let i = gig.offers.length - 1; i >= 0; i--) { const O = gig.offers[i]; O.left -= dt; if (O.left <= 0 || !gig.on[O.app]) { gig.offers.splice(i, 1); gig.ver++; } }
    if (gigFree(storyOn) && (gig.on.yummo || gig.on.yalla || gig.on.ghost)) {
        if ((gig.nextT -= dt) <= 0) {
            gig.nextT = 15 + rnd() * 20;
            const L = []; for (const a of APPS3) if (gig.on[a] && gig.offers.filter(o => o.app === a).length < 3 && (a !== 'ghost' || ((night || rnd() < 0.5) && !age.kid && !isPolice()))) L.push(a);
            if (L.length) { const O = makeOffer(pick(L)); if (O) { gig.offers.push(O); gig.ver++; gig.note = O; } }
        }
    }
    if (IN_LIST.length) stepLeaving(dt);   // (0.47.0: every step, also once the gig is over: they used to keep their place in the pool)
    if (gig.cur) step(dt, t);
}
// (0.47.0) the name of a photo job's man in the player's language (an offer kept with a name of its own: that name)
export function gigMark(O, t) { return O.m2 >= 0 && t && t.fx_marks2 ? t.fx_marks2[O.m2] || O.mark : O.mark; }
// (0.47.0) a street's name in the player's language (w: 0 the first point, 1 the second), as the phone's streetOf
function stOf(O, w, t) { return t === TEXT.ar ? (w ? O.bStAr : O.aStAr) || (w ? O.bSt : O.aSt) : (w ? O.bSt : O.aSt); }
// (0.47.0) the objective's words rebuilt only when what they show changes (k: the line, t: the language); the names in them
// do not change during a gig
let objK = -1, objT = null, objS = '';
function ob(k, t) { if (k === objK && t === objT && mission.obj === objS) return false; objK = k; objT = t; return true; }
function obs(s) { objS = s; mission.obj = s; }

// ---------------------------------------------------------------- accepting
// ask: the fare he asks for (inDrive: 0 = the passenger's own; 1 = +15 %, 2 = +30 %: they may pick another driver).
// Returns '' when it started, else why not: 'car', 'busy', 'declined'
export function gigAccept(O, ask) {
    if (gig.cur || jobs.kind) return 'busy';
    if (O.drone) {                                                    // (0.39.0) a drone contract: src/sim/spy.js runs it
        if (!rcOwned(SPY[O.dk].kind)) return 'drone';
        if (!gigEnv.drone || !gigEnv.drone(O)) return 'busy';
        const i = gig.offers.indexOf(O); if (i >= 0) gig.offers.splice(i, 1); gig.ver++;
        return '';
    }
    if (O.app === 'yalla' && (!drive.on || drive.veh.bike || isBig(drive.si))) return 'car';
    if (ask) { const ok = rnd() < (ask === 1 ? 0.7 : 0.4); gig.offers.splice(gig.offers.indexOf(O), 1); gig.ver++; if (!ok) return 'declined'; O.pay = Math.round(O.pay * (ask === 1 ? 1.15 : 1.3) / 5) * 5; }
    else { const i = gig.offers.indexOf(O); if (i >= 0) gig.offers.splice(i, 1); }
    gig.cur = { O, s: 0, t: 0, A: null, B: null, t1: null, hpLast: 0, door: new Float32Array(2), doorOk: false, hp0: drive.on ? drive.hp : 100, lim: 0, handT: 0, outT: 0, tip: 0, tipped: false, tipT: 0, off: 0, sp: 0 };
    const C = gig.cur;
    if (O.kind === 'food' || O.kind === 'shop') C.lim = (Math.hypot(O.ax - hx(), O.az - hz()) + O.d) / 7 + 130;   // (0.16.22: + the walks in and out of the shop and to the client)
    else if (O.kind === 'ride') C.lim = (Math.hypot(O.ax - hx(), O.az - hz()) + O.d) / 9 + 90;
    else if (O.kind === 'pkg') C.lim = O.d / 8 + 75;
    jobs.kind = 'gig'; jobs.t = 0; gig.ver++;
    return '';
}
export function gigCancel() { if (!gig.cur) return; finish('gigCancel', 0, 0); }

// ---------------------------------------------------------------- the gig's steps
// the person who comes out of a door to him (staff, a client, a contact): spawned at the door, walks to him (to the car's
// side when he is in one), hands over (or takes) in 1.2 s, goes back in and is gone at the door
function sideOf(out, pass, A) {                                // where someone (A) stands to reach him: before him, or at the car's door
    if (!drive.on) {
        out[0] = player.x + Math.sin(player.h) * 0.9; out[1] = player.z + Math.cos(player.h) * 0.9;
        // (0.85.0) he looks at the road from the kerb: nobody walks round him into the traffic, they stop on their own side of him
        if (A && onStreet(out[0], out[1], 0.2)) { const dx = A.x - player.x, dz = A.z - player.z, d = Math.sqrt(dx * dx + dz * dz) || 1; out[0] = player.x + dx / d * 0.9; out[1] = player.z + dz / d * 0.9; }
        return;
    }
    const v = drive.veh, yw = v.yaw(), s = pass ? -1 : 1;
    out[0] = v.px + Math.cos(yw) * 1.45 * s; out[1] = v.pz - Math.sin(yw) * 1.45 * s;
}
function near() { return drive.on ? 17 : 10; }                  // (how close counts as there: a car stays on the asphalt, the pavement may be across a wide street)
function stopped() { return player.on || (drive.on && Math.abs(drive.veh.speed) < 1.4); }
function comeOut(C, x, z, nx, nz) {                            // spawn the person at the building's door, turned to the street
    doorOf(x, z, nx, nz, C.door);
    const A = spawnAgent(1, 0, C.door[0], C.door[1], Math.atan2(-nx, -nz)); if (!A) return null;
    A.tag = 'gig'; A.mode = 4; A.friend = true; A.P.threat = false; civvies(A);
    return A;
}
function civvies(A) {                                         // dressed as anyone in the street (not a crew's tracksuit)
    const tp = TOPS[Math.floor(rnd() * TOPS.length)], bt = BOTS[Math.floor(rnd() * BOTS.length)], c = A.P.col;
    A.P.body = rnd() < 0.45 ? 1 : 0;
    c[4] = tp[0]; c[5] = tp[1]; c[6] = tp[2]; c[7] = rnd() < 0.5 ? 1 : 0; c[8] = bt[0]; c[9] = bt[1]; c[10] = bt[2]; c[11] = 1; c[12] = 230; c[13] = 230; c[14] = 226; c[15] = 0;
}
const TOPS = [[226, 222, 212], [64, 96, 150], [150, 40, 46], [44, 110, 80], [205, 170, 110], [40, 40, 44], [240, 240, 236], [110, 70, 130]];
const BOTS = [[40, 50, 80], [60, 60, 66], [150, 130, 100], [26, 26, 30], [90, 80, 60]];
function goIn(C, A) { if (!A || !A.on) return; walkAgent(A, C.door[0], C.door[1], 1.3); A.tag = 'gigIn'; }
function handover(C, A, dt, pass) {                           // true once the person reached him and the 1.2 s handover is done
    if (!A || !A.on) return true;
    sideOf(D2, pass, A);
    const d = Math.hypot(A.x - D2[0], A.z - D2[1]);
    if (C.handT <= 0) {
        if (d > 0.7 && C.t < 25) { if (A.mode !== 5 || Math.hypot(A.gx - D2[0], A.gz - D2[1]) > 0.5) walkAgent(A, D2[0], D2[1], d > 6 ? 2.2 : 1.4); return false; }
        A.mode = 4; A.talk = 1.2; C.handT = 1.2; return false;
    }
    C.handT -= dt; return C.handT <= 0;
}
const IN_LIST = [];
function stepLeaving(dt) {                                    // the ones going back in: gone at their door (or after 14 s)
    for (let i = IN_LIST.length - 1; i >= 0; i--) {
        const A = IN_LIST[i]; A.inT = (A.inT || 0) + dt;
        if (!A.on || A.tag !== 'gigIn') { IN_LIST.splice(i, 1); continue; }
        if (A.mode === 4 || A.inT > 14) { freeAgent(A); IN_LIST.splice(i, 1); }
    }
}
function leave(C, A) { if (!A || !A.on) return; goIn(C, A); A.inT = 0; if (IN_LIST.indexOf(A) < 0) IN_LIST.push(A); }
function step(dt, t) {
    const C = gig.cur, O = C.O, x = hx(), z = hz();
    C.t += dt; jobs.t = C.t;
    mission.timer = C.lim ? Math.max(0, C.lim - C.t) : -1;
    if (O.app === 'yummo') {
        // (0.16.22, owner: "the first point is the restaurant or the grocery; there I get out and pick the order up from the shop,
        // then go to point B and hand it to a person waiting for me") the shop's door; on foot into its doorway, the order brought
        // to the counter's door; the client waiting on the pavement at B, the order handed over on foot
        if (!C.doorOk) { C.doorOk = true; doorOf(O.ax, O.az, O.anx, O.anz, C.door); }
        if (C.s === 0) {                                      // to the restaurant / shop: in through its door, on foot
            const dd = Math.hypot(x - C.door[0], z - C.door[1]);
            jobTarget(dd < 45 ? C.door[0] : O.ax, dd < 45 ? C.door[1] : O.az);
            if (ob(dd > 45 ? 1 : drive.on ? 2 : 3, t)) obs(dd > 45 ? t.gg_pick.replace('%s', O.from) : (drive.on ? t.gg_park : t.gg_walkIn).replace('%s', O.from));   // (0.47.0: built when it changes)
            if (player.on && Math.hypot(player.x - C.door[0], player.z - C.door[1]) < 2.6) { C.A = comeOut(C, O.ax, O.az, O.anx, O.anz); if (C.A) { C.s = 1; C.t0 = C.t; C.handT = 0; } }
        } else if (C.s === 1) {                               // at the counter: the order brought to him at the door
            if (ob(4, t)) obs(t.gg_collect.replace('%s', O.from)); fx.goal.on = false;
            if (handover(C, C.A, dt, false)) { leave(C, C.A); C.A = null; C.s = 2; C.hp0 = drive.on ? drive.hp : -1; C.tPick = C.t; C.B = null; }   // (0.47.0: on foot: the car's health taken the first step he drives, -1 till then)
        } else if (C.s === 2) {                               // to the client, who waits on the pavement
            const d = Math.hypot(x - O.bx, z - O.bz);
            if (C.hp0 < 0 && drive.on) C.hp0 = drive.hp;   // (0.47.0: picked up on foot: the knocks counted from the car's health as he drives off, not from 100)
            if (!C.B && d < 140) { C.B = spawnAgent(1, 0, O.bx, O.bz, Math.atan2(-O.bnx, -O.bnz)); if (C.B) { C.B.tag = 'gig'; C.B.mode = 4; C.B.friend = true; civvies(C.B); } }
            const bx = C.B && C.B.on ? C.B.x : O.bx, bz = C.B && C.B.on ? C.B.z : O.bz;
            jobTarget(bx, bz);
            if (ob(d > 40 ? 5 : drive.on ? 6 : 7, t)) obs(d > 40 ? t.gg_drop.replace('%s', O.who).replace('%t', stOf(O, 1, t)) : (drive.on ? t.gg_handTo : t.gg_giveTo).replace('%s', O.who));   // (0.47.0: built when it changes; the street in Arabic too)
            if (C.t1 == null && d < 40) C.t1 = C.t;            // (on time: there before the limit)
            if (player.on && C.B && C.B.on && Math.hypot(player.x - bx, player.z - bz) < 3.2) { C.A = C.B; C.B = null; C.s = 3; C.handT = 0; }
            else if (player.on && !C.B && d < 4) { C.A = comeOut(C, O.bx, O.bz, O.bnx, O.bnz); if (C.A) { C.s = 3; C.handT = 0; } }
        } else if (C.s === 3) {                               // handing it over
            if (ob(8, t)) obs(t.gg_giveTo.replace('%s', O.who)); fx.goal.on = false;
            if (handover(C, C.A, dt, false)) {
                const late = (C.t1 == null ? C.t : C.t1) > C.lim, knocks = Math.max(0, C.hp0 - (drive.on ? drive.hp : C.hpLast || C.hp0));
                const stars = Math.max(1, 5 - (late ? 2 : 0) - (knocks > 12 ? 2 : knocks > 4 ? 1 : 0));
                const tip = stars >= 5 ? Math.round(O.pay * 0.2 / 5) * 5 : stars === 4 ? Math.round(O.pay * 0.08 / 5) * 5 : 0;
                leave(C, C.A); C.A = null; finish(tip ? 'gigTip' : 'gigDone', O.pay + tip, stars, tip);
            }
        }
        if (drive.on) C.hpLast = drive.hp;                    // (the car's knocks counted while he drove)
        return;
    }
    if (O.app === 'yalla') {
        if (C.s < 3 && (!drive.on || drive.veh.bike)) { C.off += dt; if (C.off > 25) { finish('gigNoCar', 0, 1); return; } mission.obj = t.gg_backCar; return; }
        C.off = 0;
        if (C.s === 0) {                                      // to the passenger
            jobTarget(O.ax, O.az); if (ob(10, t)) obs(t.gg_pax.replace('%s', O.who).replace('%t', stOf(O, 0, t)));   // (0.47.0)
            const d = Math.hypot(x - O.ax, z - O.az);
            if (d < 70 && !C.A) { C.A = spawnAgent(1, 0, O.ax, O.az, Math.atan2(-O.anx, -O.anz)); if (C.A) { C.A.tag = 'gig'; C.A.mode = 4; C.A.friend = true; civvies(C.A); } }
            if (C.A && d < near() && stopped()) { C.s = 1; C.handT = 0; C.t0 = C.t; }
        } else if (C.s === 1) {                               // the passenger walks to the door and gets in
            if (ob(11, t)) obs(t.gg_getsIn.replace('%s', O.who)); fx.goal.on = false;
            const A = C.A; sideOf(D2, true);
            if (!A || !A.on) { C.s = 2; gig.pax = { body: 0, col: null }; }
            else {
                const d = Math.hypot(A.x - D2[0], A.z - D2[1]);
                if (d > 0.8 && C.t - C.t0 < 14) { if (A.mode !== 5 || Math.hypot(A.gx - D2[0], A.gz - D2[1]) > 0.5) walkAgent(A, D2[0], D2[1], d > 5 ? 2 : 1.4); }
                else { gig.pax = { body: A.P.body, col: A.P.col.slice() }; A.tag = ''; freeAgent(A); C.A = null; C.s = 2; C.hp0 = drive.hp; C.tPick = C.t; }
            }
        } else if (C.s === 2) {                               // to the destination; scared off by the police, by a wild ride
            jobTarget(O.bx, O.bz); if (ob(12, t)) obs(t.gg_ride.replace('%s', O.who).replace('%t', stOf(O, 1, t)));   // (0.47.0)
            if (heat.level > 0 || drive.hp < C.hp0 - 30) { if (stopped()) { out(C, O); finish('gigScared', 0, 1); } else if (ob(13, t)) obs(t.gg_scared.replace('%s', O.who)); return; }
            const d = Math.hypot(x - O.bx, z - O.bz);
            if (d < near() && stopped()) {
                const late = C.t > C.lim, knocks = Math.max(0, C.hp0 - drive.hp);
                const stars = Math.max(1, 5 - (late ? 2 : 0) - (knocks > 12 ? 2 : knocks > 4 ? 1 : 0));
                const tip = stars >= 5 ? Math.round(O.pay * 0.1 / 5) * 5 : 0;
                out(C, O); finish(tip ? 'gigTip' : 'gigDone', O.pay + tip, stars, tip);
            }
        }
        return;
    }
    // Ghost
    if (O.kind === 'protect' || O.kind === 'vip' || O.kind === 'photo' || O.kind === 'debt') { vice(C, O, dt, t, x, z); return; }
    if (O.kind === 'hit') {
        jobTarget(O.ax, O.az); if (ob(20, t)) obs(t.gg_hit.replace('%s', O.mark).replace('%t', stOf(O, 0, t)));   // (0.47.0)
        const d = Math.hypot(x - O.ax, z - O.az);
        if (!C.A && d < 130) {
            C.A = spawnAgent(1, 2, O.ax, O.az, Math.atan2(-O.anx, -O.anz));
            if (C.A) { C.A.tag = 'mark'; C.A.mode = 4; C.A.aggro = 9; C.A.P.hp = 120; C.A.P.threat = true; C.B = spawnAgent(1, 4, O.ax + O.anx * 1.6 + O.anz * 1.2, O.az + O.anz * 1.6 - O.anx * 1.2, Math.atan2(-O.anx, -O.anz)); if (C.B) { C.B.tag = 'guard'; C.B.mode = 4; C.B.aggro = 11; } }
        }
        if (C.A) {
            if (C.A.P.hp <= 0 && (!C.A.on || C.A.tag === 'mark')) { if (C.B && C.B.on && C.B.tag === 'guard') C.B.tag = ''; finish('gigHit', O.pay, 5); return; }   // (0.47.0: only when he is down; gone from the pool alive was paid as a hit)
            if (!C.A.on || C.A.tag !== 'mark') C.A = null;   // (gone from the pool: he is back when he comes close again)
            else { fx.goal.on = true; fx.goal.x = C.A.x; fx.goal.z = C.A.z; }
        }
        return;
    }
    if (O.kind === 'steal') {
        const ok = drive.on && drive.style === STYLES[O.si] && COLOR[PAINTS.indexOf(drive.paint)] === COLOR[O.p];
        if (!ok) { if (ob(21, t)) obs(t.gg_steal.replace('%s', t.bodies[O.si] + ' · ' + t['col_' + COLOR[O.p]])); mission.target = false; fx.goal.on = false; mission.rn = 0; return; }
        if (drive.own) { mission.obj = t.fx_stealOwn || t.gg_steal.replace('%s', t.bodies[O.si] + ' · ' + t['col_' + COLOR[O.p]]); mission.target = false; fx.goal.on = false; mission.rn = 0; return; }   // (0.47.0: his own registered car was paid for and came back: not taken)
        jobTarget(O.bx, O.bz); if (ob(22, t)) obs(t.gg_stealDrop.replace('%t', stOf(O, 1, t)));   // (0.47.0)
        if (Math.hypot(x - O.bx, z - O.bz) < near() && stopped()) {
            const v = drive.veh, R = v.R, yw = v.yaw(); leaveCar(); gigEnv.placeOut(v.px + R[0] * 2.5, v.pz + R[2] * 2.5, yw);
            finish('gigStole', O.pay, 5);
        }
        return;
    }
    // the package
    if (C.s === 0) {
        jobTarget(O.ax, O.az); if (ob(23, t)) obs(t.gg_pkgA.replace('%t', stOf(O, 0, t)));   // (0.47.0)
        const d = Math.hypot(x - O.ax, z - O.az);
        if (d < near() && stopped()) { C.A = comeOut(C, O.ax, O.az, O.anx, O.anz); if (C.A) { C.s = 1; C.handT = 0; C.t = 0; dark(C.A); } }
    } else if (C.s === 1) {
        mission.obj = t.gg_wait; fx.goal.on = false;
        if (handover(C, C.A, dt, false)) { leave(C, C.A); C.A = null; C.s = 2; C.t = 0; C.tipped = !gig.noTip && rnd() < 0.4; C.tipT = 8 + rnd() * 10; }
    } else if (C.s === 2) {
        jobTarget(O.bx, O.bz); if (ob(24, t)) obs(t.gg_pkgB.replace('%t', stOf(O, 1, t)));   // (0.47.0)
        if (C.tipped && C.tipT > 0 && (C.tipT -= dt) <= 0) { crime(x, z, 12); gig.msg = 'gigTipped'; }
        if (C.t > C.lim) { finish('gigLate', 0, 1); return; }
        if (Math.hypot(x - O.bx, z - O.bz) < near() && stopped()) { C.A = comeOut(C, O.bx, O.bz, O.bnx, O.bnz); if (C.A) { C.s = 3; C.handT = 0; dark(C.A); } }
    } else if (C.s === 3) {
        mission.obj = t.gg_wait; fx.goal.on = false;
        if (handover(C, C.A, dt, false)) { leave(C, C.A); C.A = null; finish('gigPkg', O.pay, 5); }
    }
}
// ---------------------------------------------------------------- (0.15.2) the vice jobs
const LP = new Float32Array(2);
function vice(C, O, dt, t, x, z) {
    if (C.S === undefined) { C.S = SHOPS.find(q => q.id === O.from) || null; C.nm = C.S ? gigEnv.shopName(C.S) : ''; }   // (0.47.0: found once a gig, not every step)
    const S = C.S, name = C.nm;
    if (O.kind === 'protect') {
        if (C.s === 0) {                                              // to the club: the manager comes out
            jobTarget(O.ax, O.az); if (ob(30, t)) obs(t.gg_protectA.replace('%c', name));   // (0.47.0)
            if (Math.hypot(x - O.ax, z - O.az) < 9 && stopped()) { C.A = spawnAgent(1, 0, O.ax, O.az, Math.atan2(O.anx, O.anz)); if (C.A) { C.A.tag = 'gig'; C.A.mode = 4; C.A.friend = true; suit(C.A); C.s = 1; C.t = 0; C.refuse = rnd() < 0.4; } }
        } else if (C.s === 1) {
            mission.obj = t.gg_wait; fx.goal.on = false;
            if (handover(C, C.A, dt, false)) {
                if (!C.refuse) { leave(C, C.A); C.A = null; finish('gigProtect', O.pay, 5); return; }
                const A = C.A; A.friend = false; A.tag = 'gigMan'; setHostile(A, true); A.P.hp = 90;   // (he will not pay: the doorman with him)
                C.B = spawnAgent(1, 1, O.ax, O.az, 0); if (C.B) { C.B.tag = 'gigMan'; setHostile(C.B, true); const c = C.B.P.col; c[4] = 14; c[5] = 14; c[6] = 16; c[8] = 12; c[9] = 12; c[10] = 14; c[15] = 240; }
                C.s = 2; gig.msg = 'gigRefuse';
            }
        } else {
            const A = C.A; mission.obj = t.gg_protectFight; if (A && A.on) { fx.goal.on = true; fx.goal.x = A.x; fx.goal.z = A.z; }
            if (!A || !A.on || A.P.hp <= 0) { finish('gigNoPay', 0, 1); return; }
            if (A.P.hp < 50) { setHostile(A, false); A.mode = 3; A.tag = ''; if (C.B && C.B.on) { setHostile(C.B, false); C.B.mode = 3; C.B.tag = ''; } finish('gigProtect', O.pay, 4); }
        }
        return;
    }
    if (O.kind === 'vip') {
        const inHere = gigEnv.room() === S;
        if (C.s === 0) { jobTarget(O.ax, O.az); if (ob(31, t)) obs(t.gg_vipA.replace('%c', name)); if (inHere) { C.s = 1; C.t = 0; C.inT = 0; vipOpen(); fx.goal.on = false; mission.target = false; } }
        else if (C.s === 1) {
            mission.obj = t.gg_vipB; if (!inHere) { finish('gigLeft', 0, 1); return; }
            toLocal(player.x, player.z, LP); if (LP[0] > 4.75 && LP[1] > 11.7 && LP[1] < 15.3) { if ((C.inT += dt) > 2.5) { C.s = 2; gig.msg = 'gigVipDone'; } } else C.inT = 0;
        } else { mission.obj = t.gg_vipC; if (!inHere) { if (!gig.noTip && rnd() < 0.3) { crime(x, z, 12); gig.msg = 'gigTipped'; } finish('gigVip', O.pay, 5); } }
        return;
    }
    if (O.kind === 'photo') {
        if (C.s === 0) {                                              // by the club: he comes out with her, walks off along the pavement
            jobTarget(O.ax, O.az); if (ob(32, t)) obs(t.gg_photoA.replace('%c', name).replace('%s', gigMark(O, t)));   // (0.47.0)
            if (Math.hypot(x - O.ax, z - O.az) < 70) {
                const fx0 = O.anz, fz0 = -O.anx;                       // (along the street)
                C.A = spawnAgent(1, 0, O.ax, O.az, Math.atan2(fx0, fz0)); C.B = spawnAgent(1, 0, O.ax + O.anz * 0.8, O.az - O.anx * 0.8, Math.atan2(fx0, fz0));
                if (C.A) { C.A.tag = 'gig'; C.A.friend = true; suit(C.A); walkAgent(C.A, O.ax + fx0 * 45, O.az + fz0 * 45, 1.05); }
                if (C.B) { C.B.tag = 'gig'; C.B.friend = true; C.B.P.body = 1; partyDress(C.B.P, rnd, ''); walkAgent(C.B, O.ax + fx0 * 45 + O.anz * 0.8, O.az + fz0 * 45 - O.anx * 0.8, 1.05); }
                C.s = 1; C.t = 0;
            }
        } else {
            const A = C.A; if (ob(33, t)) obs(t.gg_photoB.replace('%s', gigMark(O, t))); mission.target = false;
            if (A && A.on) { fx.goal.on = true; fx.goal.x = A.x; fx.goal.z = A.z; }
            if (!A || !A.on || C.t > 80) { for (const Q of [C.A, C.B]) if (Q && Q.on) freeAgent(Q); C.A = C.B = null; finish('gigMissed', 0, 1); }
        }
        return;
    }
    // a debt: hurt him (under half his health), do not kill him
    jobTarget(O.ax, O.az); if (ob(34, t)) obs(t.gg_debtA.replace('%s', O.mark).replace('%t', stOf(O, 0, t)));   // (0.47.0)
    if (!C.A && Math.hypot(x - O.ax, z - O.az) < 120) { C.A = spawnAgent(1, 0, O.ax, O.az, Math.atan2(-O.anx, -O.anz)); if (C.A) { C.A.tag = 'mark'; C.A.mode = 4; C.A.aggro = 7; C.A.P.hp = 100; C.A.P.threat = true; } }
    const A = C.A; if (!A) return;
    if (!A.on || A.tag !== 'mark') { C.A = null; return; }   // (0.47.0: gone from the pool (its place maybe someone else's now): he is back when he comes close again)
    if (A.on) { fx.goal.on = true; fx.goal.x = A.x; fx.goal.z = A.z; }
    if (A.P.hp <= 0) { finish('gigDebtDead', 0, 1); return; }
    if (A.P.hp < 50) { setHostile(A, false); A.mode = 3; A.tag = ''; finish('gigDebt', O.pay, 5); }
}
function suit(A) { const c = A.P.col; A.P.body = 0; c[4] = 30; c[5] = 32; c[6] = 40; c[7] = 1; c[8] = 26; c[9] = 28; c[10] = 34; c[12] = 20; c[13] = 16; c[14] = 14; }   // (a dark suit)
// the phone's camera took a picture (src/main.js camCapture): the man of a photo job in it? (eye, look direction)
export function gigPhoto(ex, ey, ez, dx, dy, dz) {
    const C = gig.cur; if (!C || C.O.kind !== 'photo' || C.s !== 1 || !C.A || !C.A.on) return false;
    const A = C.A, vx = A.x - ex, vy = A.P.y + 1.5 - ey, vz = A.z - ez, d = Math.hypot(vx, vy, vz);
    if (d > 40 || (vx * dx + vy * dy + vz * dz) / d < 0.965) return false;
    for (const Q of [C.A, C.B]) if (Q && Q.on) { walkAgent(Q, Q.x + 30, Q.z, 1.2); Q.tag = 'gigIn'; Q.inT = 0; IN_LIST.push(Q); }
    C.A = C.B = null; finish('gigPhoto', C.O.pay, 5); return true;
}
function dark(A) { const c = A.P.col; c[4] = 24; c[5] = 24; c[6] = 26; c[7] = 9; c[8] = 22; c[9] = 22; c[10] = 26; }   // (a contact: dark clothes, a hood)
// the passenger gets out on his side of the car and walks off along the pavement
function out(C, O) {
    const P = gig.pax; gig.pax = null; if (!drive.on || !P) return;
    sideOf(D2, true);
    const A = spawnAgent(1, 0, D2[0], D2[1], drive.veh.yaw() - 1.57); if (!A) return;
    A.tag = 'gigIn'; A.friend = true; if (P.col) { A.P.col.set(P.col); A.P.body = P.body; }
    doorOf(O.bx, O.bz, O.bnx, O.bnz, C.door); walkAgent(A, C.door[0], C.door[1], 1.3); A.inT = 0; IN_LIST.push(A);
}
function finish(msg, pay, stars, tip) {
    const C = gig.cur; if (!C) return; const O = C.O, S = gig.st[O.app];
    if (C.A && C.A.on && (C.A.tag === 'gig')) freeAgent(C.A);
    if (C.B && C.B.on && C.B.tag === 'gig' && O.app === 'yummo') freeAgent(C.B);   // (0.16.22: the client waiting, on a cancel)
    if (O.kind === 'hit' && C.A && C.A.on && C.A.P.hp > 0) { C.A.tag = ''; C.A.aggro = 9; }
    if (gig.pax) { gig.pax = null; }
    if (pay > 0) { why(O.app, O.app); game.money += pay; game.rep += O.app === 'ghost' ? 30 : 6; S.n++; S.earn += pay; }
    if (stars) { S.stars += stars; S.rated++; }
    gig.cur = null; gig.ver++;
    jobEnd(msg, pay); jobs.msgTip = tip || 0; jobs.msgStars = stars || 0; jobs.msgApp = O.app;
}
// (0.47.0) New Game / another career: the apps as at the start (offline, no orders done, no offers, no gig under way)
export function gigsReset() {
    if (gig.cur) { finish('', 0, 0); jobs.msgApp = ''; jobs.msgTip = 0; jobs.msgStars = 0; }
    for (let i = 0; i < IN_LIST.length; i++) { const A = IN_LIST[i]; if (A.on && A.tag === 'gigIn') freeAgent(A); }
    IN_LIST.length = 0; gig.offers.length = 0; gig.pax = null; gig.note = null; gig.msg = ''; gig.nextT = 6; objK = -1;
    for (const a of APPS3) { gig.on[a] = false; const S = gig.st[a]; S.n = 0; S.earn = 0; S.stars = 0; S.rated = 0; }
    gig.ver++;
}
export function gigRating(app) { const S = gig.st[app]; return S.rated ? Math.min(5, (S.stars + 4.8 * 5) / (S.rated + 5)) : 4.8; }   // (starts at 4.8, five reviews' weight)
export const gigEnv = { placeOut: null, shopName: (S) => S.id, room: () => null, drone: null };
// for the save
export function gigSave() { const o = {}; for (const a of APPS3) { const S = gig.st[a]; o[a] = [S.n, S.earn, S.stars, S.rated, gig.on[a] ? 1 : 0]; } return o; }
export function gigLoad(o) {
    if (!o || typeof o !== 'object') return;
    for (const a of APPS3) { const v = o[a]; if (!Array.isArray(v)) continue; const S = gig.st[a]; S.n = v[0] | 0; S.earn = v[1] | 0; S.stars = v[2] | 0; S.rated = v[3] | 0; gig.on[a] = !!v[4]; }
}
