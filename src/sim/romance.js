// His girlfriend (0.15.1, owner 2026-12-02: "in the main character's room he can have a girlfriend and a relationship"; kept to
// affection: dates, texts, gifts, jealousy, a night together = a fade to black, no sexual content: the game's content limit).
// Salma (fictional, 26, a nurse at the hospital) is met once at a café terrace in the evening (17:00-23:00): A / OK by her and
// she gives him her number (WhatUp contact 'salma'). From then on, in her WhatUp thread:
//  - she writes now and then (every 6-10 game hours); answer within a day or she minds (trust down, "are you ignoring me?");
//  - ask her out: dinner (a café, 20:00, 150 DH), a walk on the Corniche (18:30), a club night (23:00, once dating; the clubs
//    need the 18+ answer), a drive to the cliffs at Marchan (21:00, he picks her up at her place and takes her home after);
//    she names the time (today if there is time, else tomorrow); the GPS takes him there; not coming = trust down;
//  - something sweet (once a day), a gift (flowers 200, perfume 900, a watch 3,500 DH; once a day);
//  - once together: invite her to his place (22:00 at his safehouse: they go in, "Later that night", the morning after);
//  - she helps: patches him up at her place when he is hurt (dating), gives him an alibi when 1-2 stars (together, once a day);
//  - she can be in danger: with his reputation up, now and then someone follows her (a call): reach her in 4 minutes and deal
//    with the men, or she is hurt (trust down).
// Love 0-100 (dates, gifts, kind words) and trust 0-100 (keeping his word, answering, no police on a date): talking 1, dating 2
// (love 30), together 3 (love 70, trust 50); trust under 15: she ends it (talking again, love 10). Saved ('gf').
import { clock } from './clock.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { room } from './player.js';
import { story } from './missions.js';
import { spawnAgent, walkAgent, freeAgent, setHostile, agents } from './agents.js';
import { wu, wuAdd, wuCall } from './msgs.js';
import { game } from './state.js';
import { why } from './bank.js';
import { heat } from './police.js';
import { jobs, jobTarget } from './jobs.js';
import { gig } from './gigs.js';
import { SHOPS, shops } from './shops.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { world, nearestRoad } from '../world/world.js';
import { age } from './age.js';
import { stats } from './focus.js';
import { walkInit, seen, hiddenSpot, spot, goTo, newWay, walkOff, goneStep, goneCount } from './salmawalk.js';
import { banterInit, banterStep, banterReset } from './salmatalk.js';

export const GF = 'salma';
export const rel = { met: false, stage: 0, love: 0, trust: 60, day: 0, nextMsg: 360, waitT: -1, date: null, ver: 0, msg: '', msgArg: '',
    sweetDay: -1, giftDay: -1, alibiDay: -1, nights: 0, danger: null, dangerT: 1440, A: null, hx: -837, hz: -214, cafe: '', lastMin: 0, card: '', gone: 0, goA: null,
    pt: null, drop: false, car: [0, 0, 0], hurtDay: -9, awayT: 0, howDay: -1, patchDay: -1, teaAt: -1e9 };   // pt (0.16.0): his partner for a while ({ st: 'ask' | 'coming' | 'with', t, x, z, A }); hurtDay: the day she was hurt at his side
export const GIFTS = [[200, 5, 2], [900, 12, 5], [3500, 25, 10]];          // DH, love, trust
const LOOK = [194, 140, 110, 128, 30, 30, 34, 0, 40, 60, 100, 2, 230, 230, 228, 140, 40, 28, 22, 0, 0, 0, 0, 0];   // (skin, a dark fitted top, jeans, white trainers, long dark hair)
const T4 = new Float32Array(4), T4on = { who: null };
const PT_LONG = 480;                      // (0.22.0) game minutes with him after which she goes home, but only once a mission is over
let E = null, CORN = null;
export function romanceInit(env) {
    E = env; walkInit(env);
    banterInit({ say: (k, extra) => herSay(k, extra), air: () => E.air(), busy: () => E.busy(), done: () => { const P = rel.pt; if (P && P.st === 'with' && P.age > PT_LONG) { herSay('leave_late'); ptEnd('rl_pt_late', true); } } });
}
// absolute game minutes (days counted when the clock wraps)
function now() { return rel.day * 1440 + clock.min; }
function tick() { if (clock.min < rel.lastMin - 600) rel.day++; rel.lastMin = clock.min; }
function say(k, p, x, z) { const m = { k, m: clock.min }; if (p !== undefined) m.p = p; if (x !== undefined) { m.x = x; m.z = z; } wuAdd(GF, m); }
function me(k, p) { const m = { k, me: 1, m: clock.min }; if (p !== undefined) m.p = p; wuAdd(GF, m); rel.waitT = -1; }
function add(l, t) { if (l < 0) l = l / 2; if (t < 0) t = t / 2;   // (0.16.26, owner: losses halved)
    rel.love = Math.max(0, Math.min(100, rel.love + l)); rel.trust = Math.max(0, Math.min(100, rel.trust + t)); stageNow(); rel.ver++; }
function stageNow() {
    if (!rel.met) return;
    const was = rel.stage;
    rel.stage = rel.love >= 25 && rel.trust >= 40 ? 3 : rel.love >= 15 ? 2 : 1;   // (0.16.26, owner: "too hard": dating after the first date, his girlfriend after the second; was love 70 + trust 50, dating 30)
    if (rel.trust < 15) { rel.stage = 1; rel.love = 10; rel.trust = 30; say('rl_breakup'); rel.msg = 'rl_m_breakup'; }
    else if (rel.stage > was) rel.msg = rel.stage === 3 ? 'rl_m_together' : 'rl_m_dating';
}
export function cafeOf() { return SHOPS.find(s => s.id === rel.cafe) || SHOPS.find(s => s.tpl === 'cafe') || null; }
function corniche() {                                                 // the walk: a point on the Corniche and one ~300 m along
    if (CORN) return CORN;
    let best = 1e18, a = null, R = null;
    for (const r of world.area.roads) if (/mohammed vi|corniche/i.test(r.name)) for (let k = 0; k < r.p.length; k += 3) { const d = (r.p[k] - 1500) ** 2 + (r.p[k + 2] - 400) ** 2; if (d < best) { best = d; a = k; R = r; } }
    if (!R) return (CORN = [1500, 400, 1800, 450]);
    let b = a, bd = 0; for (let k = 0; k < R.p.length; k += 3) { const d = Math.hypot(R.p[k] - R.p[a], R.p[k + 2] - R.p[a + 2]); if (Math.abs(d - 300) < Math.abs(bd - 300)) { bd = d; b = k; } }
    return (CORN = [R.p[a], R.p[a + 2], R.p[b], R.p[b + 2]]);
}
const VIEW = [-700, -770];                                            // the cliffs at Marchan over the strait (the drive's end)
// a date asked from her thread: kind 'dinner' | 'walk' | 'club' | 'drive' | 'home'; '' when she says yes, else why not
export function askOut(kind) {
    if (!age.love || !rel.met) return 'none';
    if (rel.date || rel.pt) return 'busy';
    me('rl_ask_' + kind);
    if (rel.trust < 30) { say('rl_no'); return 'no'; }
    if ((kind === 'club' || kind === 'home') && !age.x) { say('rl_no'); return 'no'; }
    if (kind === 'club' && rel.stage < 2) { say('rl_no'); return 'no'; }
    if (kind === 'home' && rel.stage < 3) { say('rl_notyet'); return 'no'; }
    const hour = { dinner: 20 * 60, walk: 18 * 60 + 30, club: 23 * 60, drive: 21 * 60, home: 22 * 60 }[kind];
    let at = rel.day * 1440 + hour; if (at - now() < 45) at += 1440;
    let x = 0, z = 0, where = '';
    if (kind === 'dinner') { const S = cafeOf(); x = S.px + Math.cos(S.h) * 2.2; z = S.pz - Math.sin(S.h) * 2.2; where = S.id; }   // (0.17.7: on the pavement before its door, not in the wall)
    else if (kind === 'walk') { const C = corniche(); x = C[0]; z = C[1]; }
    else if (kind === 'club') { const S = SHOPS.filter(s => s.kind === 'club').sort((a, b) => Math.hypot(a.px - rel.hx, a.pz - rel.hz) - Math.hypot(b.px - rel.hx, b.pz - rel.hz))[0]; x = S.px + Math.cos(S.h) * 2.2; z = S.pz - Math.sin(S.h) * 2.2; where = S.id; }
    else if (kind === 'drive') { x = rel.hx; z = rel.hz; }
    else { const S = SHOPS.find(s => s.id === 'fes' && shops.owned.fes) || SHOPS.find(s => s.id === 'home'); x = S.px; z = S.pz; where = S.id; }   // (his own flat once he has one; else the safehouse)
    rel.date = { kind, at, x, z, where, st: 0, t: 0 };
    say('rl_ok_' + kind, Math.floor(at % 1440), x, z);
    rel.ver++; return '';
}
export function sendSweet() { if (!age.love || !rel.met || rel.sweetDay === rel.day) return false; rel.sweetDay = rel.day; me('rl_sweet'); add(2, 1); setTimeout0('rl_sweetR'); return true; }
export function sendGift(i) {
    if (!age.love || !rel.met) return 'day';                                       // (0.16.26, owner: gifts without a daily limit; money is the limit)
    const G = GIFTS[i]; if (game.money < G[0]) return 'money';
    why('gift', ''); game.money -= G[0]; rel.giftDay = rel.day; me('rl_gift' + i); add(G[1], G[2]); setTimeout0('rl_thanks' + i); return '';
}
export function askHeal() { if (!age.love || rel.stage < 2 || rel.date) return false; me('rl_ask_heal'); say('rl_heal', undefined, rel.hx, rel.hz); rel.date = { kind: 'heal', at: now(), x: rel.hx, z: rel.hz, where: '', st: 0, t: 0 }; rel.ver++; return true; }
export function askAlibi() {
    if (!age.love || rel.stage < 3 || rel.alibiDay === rel.day || !(heat.level > 0 && heat.level <= 2)) return false;
    rel.alibiDay = rel.day; me('rl_ask_alibi'); say('rl_alibi'); add(0, -5); E.loseHeat(); return true;
}
let replyK = '', replyT = 0;
function setTimeout0(k) { replyK = k; replyT = 6; }                    // her answer a few seconds later
// (0.31.0) under 16: no romance. Whatever was going on stops (no message, no hard feelings; what there was is kept in the
// save for when the age says otherwise), and nothing of hers happens, shows or can be asked
export function romanceOff() {
    const D = rel.date, P = rel.pt, X = rel.danger;
    if (X) { for (const m of X.men) if (m && m.on) freeAgent(m); rel.danger = null; }
    if (P && P.st === 'coming') { mission.obj = ''; mission.target = false; fx.goal.on = false; }
    if (P) { if (P.A) { if (agents.ally === P.A) agents.ally = null; if (P.A.on) freeAgent(P.A); } rel.pt = null; }
    if (rel.A) { if (rel.A.on) freeAgent(rel.A); rel.A = null; }
    if (D || X) { rel.date = null; if (jobs.kind === 'date') jobs.kind = ''; mission.obj = ''; mission.target = false; fx.goal.on = false; }
    if (gig.pax && (gig.pax.gf || gig.pax.pt)) gig.pax = null;
    if (wu.call && wu.call.who === GF) { wu.call = null; wu.ver++; }
    if (D || P || X) rel.ver++;
    rel.drop = false; rel.waitT = -1; rel.msg = ''; rel.card = ''; replyK = '';
}
// she is near and something can be done with A / OK: 'meet' (at the café), 'dinner', 'in' (into his car), or ''
export function relNear() {
    if (!age.love) return '';
    if (rel.date && rel.date.st === 0 && rel.date.early && player.on) return 'wait';   // (0.17.7 early at the place: wait for her)
    const A = rel.A; if (!A || !A.on || !player.on) return '';
    const d = Math.hypot(player.x - A.x, player.z - A.z);
    if (!rel.met) return d < 2.6 ? 'meet' : '';
    const D = rel.date; if (!D || D.st !== 1) return '';
    if (D.kind === 'dinner' && d < 2.6) return 'dinner';
    return '';
}
export function relTalk() {
    const n = relNear();
    if (n === 'wait') { const D = rel.date; E.timeJump(Math.max(1, Math.round(D.at - 25 - now()))); D.early = false; return; }
    if (n === 'meet') {
        rel.met = true; rel.stage = 1; rel.love = 10; rel.trust = 60; rel.cafe = (cafeOf() || {}).id || '';
        say('rl_hi'); rel.card = 'rl_c_meet'; rel.msg = 'rl_m_met'; rel.nextMsg = now() + 300;
        free('leave_meet'); rel.awayT = now() + 120; rel.ver++;
    } else if (n === 'dinner') {
        const cost = Math.min(game.money, 150); why('date', ''); game.money -= cost;
        E.timeJump(90); rel.card = 'rl_c_dinner'; add(8, 3); dateEnd(true);
    }
}
function dress(A) { A.friend = true; A.P.body = 1; A.P.col.set(LOOK); A.P.hp = 100; }
// (0.22.0, owner: "she never spawns from nowhere") she is wanted at (x, z): far off (nobody sees that far) she is simply there;
// else she appears out of sight and walks to it
function her(x, z, h) {                                               // Salma in the street (a friend: never a target of the police)
    if (rel.A && rel.A.on) return rel.A;
    const px = hereX(), pz = hereZ(); let sx = x, sz = z;
    if (Math.hypot(px - x, pz - z) < 120 && seen(x, z)) { if (!hs(x, z, 22, 55)) return null; sx = spot()[0]; sz = spot()[1]; }   // (0.47.0 hs: a failed search waits 0.75 s)
    else if (Math.hypot(px - x, pz - z) < 14) { if (!hs(x, z, 22, 55)) return null; sx = spot()[0]; sz = spot()[1]; }
    const A = spawnAgent(1, 0, sx, sz, h || 0); if (!A) return null;
    dress(A); A.tag = 'gf'; A.mode = 4; rel.A = A; newWay(A);
    A.dest = sx === x && sz === z ? null : { x, z, h: h || 0 }; A.destT = 0; A.best = 1e9;
    return A;
}
function herStep(dt) {
    const A = rel.A; if (!A || !A.on || !A.dest) return;
    if (A.talking) { A.mode = 4; return; }
    // no step forward for a while (a terrace's furniture, a corner): close by, she stays where she is; farther and unseen, set there
    A.destT = (A.destT || 0) + dt;
    const D = A.dest, left = Math.hypot(A.x - D.x, A.z - D.z);
    if (left < A.best - 0.5) { A.best = left; A.destT = 0; }
    const stuck = A.destT > 6;
    if (stuck && left >= 9 && !seen(A.x, A.z) && !seen(D.x, D.z)) { A.x = A.px = D.x; A.z = A.pz = D.z; }
    if (goTo(A, D.x, D.z, 1.45, dt) || left < 2.4 || stuck && left < 9) { A.mode = 4; A.h = D.h; A.dest = null; }
}
// (0.47.0) a hidden spot for her, a failed search (28 tries along the streets) not tried again for 0.75 s: it ran every step
let hsT = 0;
function hs(x, z, near, far) { if (hsT > 0) return false; if (hiddenSpot(x, z, near, far)) return true; hsT = 0.75; return false; }
function hereX() { return player.on ? player.x : drive.on ? drive.veh.px : player.x; }
function hereZ() { return player.on ? player.z : drive.on ? drive.veh.pz : player.z; }
// she leaves: on foot, out of sight (src/sim/salmawalk.js)
function free(k) { const A = rel.A; rel.A = null; if (A && A.on && (A.tag === 'gf' || A.tag === 'gfGo')) { if (k && Math.hypot(hereX() - A.x, hereZ() - A.z) < 30) herSay(k, undefined, A.P); walkOff(A, hereX(), hereZ()); } }
// out of his car by its right door
function stepOut() {
    const c = rel.car, x = c[0] - Math.cos(c[2]) * 1.6, z = c[1] + Math.sin(c[2]) * 1.6;
    if (gig.pax && (gig.pax.gf || gig.pax.pt)) gig.pax = null;
    const A = spawnAgent(1, 0, x, z, c[2]); if (A) { dress(A); A.tag = 'gfGo'; }
    return A;
}
// sent home while he drives: she gets out once the car stands
function dropStep() {
    if (!rel.drop) return;
    if (!gig.pax || !gig.pax.pt) { rel.drop = false; return; }
    if (drive.on && Math.hypot(drive.veh.vx, drive.veh.vz) > 1) return;
    rel.drop = false; const A = stepOut(); if (A) walkOff(A, hereX(), hereZ());
}
function dateEnd(ok) {
    const D = rel.date; rel.date = null;
    if (jobs.kind === 'date') jobs.kind = '';
    mission.obj = ''; mission.target = false; fx.goal.on = false;
    if (gig.pax && gig.pax.gf && !gig.pax.pt) { const A = stepOut(); if (A) { herSay('leave_date', undefined, A.P); walkOff(A, hereX(), hereZ()); } }
    else if (D && D.st > 0 && D.kind !== 'home') { if (rel.A && rel.A.on) free('leave_date'); else herSay('leave_date'); }
    else free();
    rel.awayT = now() + 120;
    if (ok && D) setTimeout0(D.kind === 'home' ? 'rl_morning' : 'rl_after');   // (its card says it: no toast over it)
    rel.ver++;
}
function goal(x, z, objK, arg) { jobTarget(x, z); const t = E.t(); if (objK === gK && arg === gA && t === gT && mission.obj === gS) return; gK = objK; gA = arg; gT = t; gS = mission.obj = t[objK].replace('%s', typeof arg === 'number' ? arg + ' s' : arg || ''); }   // (0.47.0: built when it changes; arg: words, or a number of seconds)
let gK = '', gA = null, gT = null, gS = '';
// each step: dt seconds (= game minutes); hereRoom: the place he is inside now (or null)
export function romanceStep(dt, hereRoom) {
    if (hsT > 0) hsT -= dt;   // (0.47.0)
    tick();
    if (!age.love) { romanceOff(); return; }
    if (replyT > 0 && (replyT -= dt) <= 0 && replyK) { say(replyK); replyK = ''; }
    goneStep(dt, hereX(), hereZ()); herStep(dt); dropStep();
    if (drive.on) { rel.car[0] = drive.veh.px; rel.car[1] = drive.veh.pz; rel.car[2] = drive.veh.yaw(); }
    const t = now();
    // not met yet: she sits out the evening at the café's terrace (17:00-23:00), nobody's business until he talks to her
    if (!rel.met) {
        const S = cafeOf(); if (!S || !player.on) return;
        const evening = clock.min >= 17 * 60 && clock.min < 23 * 60, d = Math.hypot(player.x - S.px, player.z - S.pz);
        if (evening && d < 90 && !rel.A) her(S.px + Math.cos(S.h) * 2.2, S.pz - Math.sin(S.h) * 2.2, S.h);
        else if ((!evening || d > 140) && rel.A) free();
        return;
    }
    // her messages, and his silence
    if (t >= rel.nextMsg) { rel.nextMsg = t + 360 + Math.random() * 240; say('rl_text', Math.floor(Math.random() * 8)); if (rel.waitT < 0) rel.waitT = t; }
    if (rel.waitT >= 0 && t - rel.waitT > 2880) {                   // (0.16.26: she minds after two game days, was one)
        rel.waitT = t; say('rl_ignored'); add(-3, -8); }
    // danger: with his name known, now and then someone follows her (not during a date, a story mission or a job)
    if (!rel.danger && !rel.date && !rel.pt && rel.stage >= 2 && game.rep >= 300 && !E.storyOn() && !jobs.kind && t > rel.dangerT) {
        rel.dangerT = t + 1440 * (2 + Math.random() * 2);
        if (Math.random() < 0.5) { rel.danger = { t: 240, st: 0, men: [] }; wuCall(GF, 0, 18); say('rl_scared', undefined, rel.hx, rel.hz); jobs.kind = 'date'; rel.ver++; }
    }
    partnerStep(dt);                                                  // (0.16.0 his partner for a while)
    if (presentHer()) { const who = rel.pt || rel.date; if (who !== T4on.who) { T4on.who = who; banterReset(); } banterStep(dt, true); }   // (reset only for a new outing)
    if (rel.danger) { dangerStep(dt); return; }
    const D = rel.date; if (!D) { terrace(t); return; }
    D.t += dt;
    if (D.st === 0) {                                                 // planned: she is there from 30 minutes before
        // (0.17.7, owner: "she never shows up") a story mission or a job at the hour of the date held her back without a word and
        // then counted as his no-show: now she moves it two hours later and says so; a no-show only when he was free
        const busy = E.storyOn() || (jobs.kind && jobs.kind !== 'date');
        if (busy && t >= D.at - 30) { D.at = t + 120; say('rl_later', Math.floor(D.at % 1440), D.x, D.z); rel.ver++; return; }
        if (t > D.at + 60) { say('rl_noshow'); add(-5, -15); dateEnd(false); return; }
        if (t < D.at - 30) {                                          // early: the place on the maps; there already, he can wait for her
            const d0 = player.on ? Math.hypot(player.x - D.x, player.z - D.z) : 1e9;
            D.early = d0 < 25;
            return;
        }
        if (t >= D.at - 30) {
            jobs.kind = 'date';
            goal(D.x, D.z, 'rl_o_meet', E.where(D.x, D.z));
            const d = player.on ? Math.hypot(player.x - D.x, player.z - D.z) : drive.on ? Math.hypot(drive.veh.px - D.x, drive.veh.pz - D.z) : 1e9;
            if (d < 160 && !rel.A) her(D.x, D.z, 0);
            if (rel.A && d < (D.kind === 'drive' ? 12 : 5) && Math.hypot(rel.A.x - D.x, rel.A.z - D.z) < (D.kind === 'drive' ? 14 : 8)) { D.st = 1; D.t = 0; rel.ver++; if (D.kind === 'heal') { E.heal(); rel.card = 'rl_c_heal'; add(2, 2); dateEnd(true); } }
        }
        return;
    }
    if (heat.level > 0 && D.kind !== 'heal' && !D.cop) { D.cop = true; add(-3, -6); }   // (0.22.0: the police on a date: she minds, but stays)
    const lost = !rel.A || !rel.A.on;
    if ((D.kind === 'walk' || D.kind === 'home' || D.kind === 'club' && D.st === 1 || D.kind === 'drive' && D.st === 1 && D.back) && player.on && lost) { if (hs(player.x, player.z, 18, 40)) { const B = spawnAgent(1, 0, spot()[0], spot()[1], 0); if (B) { dress(B); B.tag = 'gf'; B.mode = 4; rel.A = B; herSay('catch', undefined, B.P); } } }   // (0.47.0: also out of his car on a drive)
    else if ((D.kind === 'dinner' || D.kind === 'drive' && D.st === 1 && !D.back) && lost) her(D.x, D.z, 0);   // (0.47.0: lost from the pool at the café or at her door: back there)
    // (0.47.0) she could not be brought back for a minute (no hidden spot near him): the outing ends, no hard feelings, instead of
    // holding jobs.kind 'date' for good
    if (lost && (D.kind === 'dinner' || D.kind === 'drive' && D.st === 1 || player.on && (D.kind === 'walk' || D.kind === 'home' || D.kind === 'club' && D.st === 1))) { if ((D.lost = (D.lost || 0) + dt) > 60) { partDate(); return; } }
    else D.lost = 0;
    const A = rel.A;
    if (D.kind === 'dinner') { mission.obj = E.t().rl_o_dinner; return; }                       // (A / OK by her: dinner)
    if (D.kind === 'walk') {                                          // she walks beside him to the end of the Corniche walk
        const C = corniche(); goal(C[2], C[3], 'rl_o_walk');
        follow(A, dt);
        if (player.on && Math.hypot(player.x - C[2], player.z - C[3]) < 6) { rel.card = 'rl_c_walk'; add(7, 3); dateEnd(true); }
        return;
    }
    if (D.kind === 'club') {                                          // she goes in with him; a while inside together
        if (D.st === 1) { goal(D.x, D.z, 'rl_o_club'); follow(A, dt); if (hereRoom && hereRoom.id === D.where) { D.st = 2; D.t = 0; if (rel.A) { freeAgent(rel.A); rel.A = null; } } }
        else { mission.obj = E.t().rl_o_inside; if (!hereRoom) { say('rl_left'); add(-2, -3); dateEnd(false); } else if (D.t > 90) { rel.card = 'rl_c_club'; add(9, 3); dateEnd(true); } }
        return;
    }
    if (D.kind === 'drive') {                                         // into his car, to the cliffs, a while there, home again
        if (D.st >= 2 && !drive.on && player.on && gig.pax && gig.pax.gf) {   // (0.24.0) he got out: so does she, and walks with him
            const B = stepOut(); if (B) { B.tag = 'gf'; B.mode = 4; rel.A = B; D.back = D.st; D.st = 1; D.board = 0; } return;
        }
        if (D.st === 1) {
            if (D.back && !drive.on) { follow(A, dt); mission.obj = E.t().rl_o_car; return; }
            if (!drive.on || drive.veh.bike) { mission.obj = E.t().rl_o_car; return; }
            mission.obj = E.t().rl_o_pick; fx.goal.on = false;
            if (A && A.on && Math.hypot(drive.veh.px - A.x, drive.veh.pz - A.z) < 14 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { A.dest = null; if (boarding(A, dt, D)) { gig.pax = { body: 1, col: A.P.col.slice(), gf: true }; freeAgent(A); rel.A = null; D.st = D.back || 2; D.back = 0; D.t = 0; herSay('car_in'); } }
        } else if (D.st === 2) { goal(VIEW[0], VIEW[1], 'rl_o_view'); if (Math.hypot(drive.veh.px - VIEW[0], drive.veh.pz - VIEW[1]) < 40 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { D.st = 3; D.t = 0; } }
        else if (D.st === 3) { mission.obj = E.t().rl_o_viewing; fx.goal.on = false; if (D.t > 8) { rel.card = 'rl_c_drive'; add(9, 3); D.st = 4; } }
        else if (D.st === 4) { goal(rel.hx, rel.hz, 'rl_o_takeHome'); if (Math.hypot(drive.veh.px - rel.hx, drive.veh.pz - rel.hz) < 15 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { gig.pax = null; add(2, 2); dateEnd(true); } }
        return;
    }
    if (D.kind === 'home') {                                          // with her into his safehouse: a fade to black, the morning after
        goal(D.x, D.z, 'rl_o_home'); follow(A, dt);
        if (hereRoom && hereRoom.id === D.where) { if (rel.A) { freeAgent(rel.A); rel.A = null; } rel.nights++; E.timeJump(((8 * 60 + 30) - clock.min + 1440) % 1440); rel.card = 'rl_c_night'; add(10, 5); dateEnd(true); }
    }
}
// (0.17.16, owner: "we can go for missions together and hang out") a free evening: she sits at her café's terrace, to talk to
function terrace(t) {
    const S = cafeOf(); if (!S || !player.on || rel.pt) return;
    const evening = clock.min >= 17 * 60 && clock.min < 23 * 60, d = Math.hypot(player.x - S.px, player.z - S.pz);
    if (evening && d < 90 && !rel.A && !goneCount() && t >= rel.awayT && !jobs.kind) her(S.px + Math.cos(S.h) * 2.2, S.pz - Math.sin(S.h) * 2.2, S.h);
    else if ((!evening || d > 140) && rel.A) free();
}
// ---------------------------------------------------------------- (0.17.16) face to face with her (src/sim/talk.js shows it)
// where she stands now, if he can talk to her (met; on a date, with him, on her way, at her terrace), or null
export function salmaP() {
    if (!age.love || !rel.met || rel.danger) return null;
    const A = (rel.pt && rel.pt.A) || rel.A; if (!A || !A.on || A.tag === 'gfGo' || A.P.hp <= 0 || A.P.down > 0) return null;
    return A.P;
}
export function salmaHold(on) { const A = (rel.pt && rel.pt.A) || rel.A; if (A && A.on) A.talking = on; }
// a line of hers by name (t.gf[k]: variants, never the same twice running)
const lastV = {};
function line(k, tone, extra) {
    const L = E.t().gf[k] || [''];
    let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === lastV[k]) i = (i + 1) % L.length; lastV[k] = i;
    return Object.assign({ line: L[i], tone, k: k + '_' + i }, extra);
}
const hurtHim = () => player.hp < stats.hp * 0.7;
export function salmaGreet() {
    const P = salmaP();
    if (P && P.hp < 75) return line('hi_hurt', 'scared');
    if (heat.level > 0) return line('hi_heat', 'scared');
    if (rel.waitT >= 0 || rel.trust < 35) return line('hi_upset', 'cold');
    if (hurtHim()) return line('hi_youhurt', 'scared');
    if (rel.pt) return line('hi_with', 'happy');
    if (rel.stage >= 3) return line('hi_love', 'happy');
    return line(clock.min >= 21 * 60 || clock.min < 6 * 60 ? 'hi_night' : 'hi', 'warm');
}
// what he can say to her now: scored from how things are, the best three and Goodbye; each once a talk
export function salmaOpts(used) {
    const L = [], add = (id, s) => { if (!used[id] && s > 0) L.push([id, s]); };
    const P = salmaP(), D = rel.date, pt = rel.pt, A = pt && pt.A;
    add('sorry', rel.waitT >= 0 || rel.trust < 35 ? 10 : 0);
    add('ok', P && P.hp < 75 ? 9 : 0);
    add('patch', hurtHim() && rel.stage >= 2 && rel.patchDay !== rel.day ? 8.5 : 0);
    const mine = pt && pt.st === 'with' && A && A.on;
    if (mine) add('tea', heat.level === 0 && now() - rel.teaAt > 180 ? 6 : 0);
    else if (!pt) {
        add('job', rel.stage >= 2 && heat.level < 3 && !(D && D.kind !== 'walk') ? 7 : 0);
        add('hang', heat.level === 0 && !D ? (rel.stage >= 2 ? 6 : 6.8) : 0);
        add('dinner', !D && heat.level === 0 && clock.min >= 11 * 60 && clock.min < 20 * 60 ? 4.8 : 0);
    }
    add('sweet', rel.sweetDay !== rel.day && rel.waitT < 0 && heat.level === 0 ? 5.5 : 0);
    add('how', rel.howDay !== rel.day ? 5.2 : 2.5);
    L.sort((a, b) => b[1] - a[1]);
    // (0.24.0, owner 2026-12-05: "I tell her to wait here but she always follows me; she says goodbye but still follows me") with
    // him: "wait here" / "come with me" is always offered (it used to lose its place to other lines), "never mind" closes the
    // talk, and "see you" sends her home
    if (mine) return [pt.wait ? 'follow' : 'wait'].concat(L.slice(0, 1).map(x => x[0]), ['on', 'bye']);
    const out = L.slice(0, heat.level >= 3 ? 2 : 3).map(x => x[0]); out.push('bye');
    return out;
}
// her free in the street to walk with him: the same partner as asked in her thread, from where she stands
function join() {
    let A = rel.A && rel.A.on ? rel.A : null;
    if (rel.date) { rel.date = null; if (jobs.kind === 'date') jobs.kind = ''; mission.obj = ''; mission.target = false; fx.goal.on = false; }
    if (!A) A = ptAgent(player.x + Math.cos(player.h) * 1.4, player.z - Math.sin(player.h) * 1.4, player.h);
    if (!A) return false;
    asAlly(A); A.w = 2; A.P.hp = Math.max(A.P.hp, PT_HP); A.hold = false; A.dest = null;
    rel.A = null; rel.pt = withHim(A); rel.msg = 'rl_m_ptwith'; rel.ver++;
    return true;
}
// his line to her: what happens, and her answer { line, tone, k, end: the talk is over }
export function salmaPick(id) {
    const A = rel.pt && rel.pt.A;
    switch (id) {
        case 'how': {
            if (rel.howDay !== rel.day) { rel.howDay = rel.day; add(1, 1); }
            return line(rel.trust < 45 ? 'how_cold' : clock.min >= 21 * 60 || clock.min < 6 * 60 ? 'how_tired' : 'how', rel.trust < 45 ? 'cold' : 'warm');
        }
        case 'sweet': rel.sweetDay = rel.day; add(2, 1); return line('sweet', 'happy');
        case 'sorry': rel.waitT = -1; add(1, 6); return line('sorry', 'warm');
        case 'ok': add(1, 2); return line('ok', 'scared');
        case 'patch': rel.patchDay = rel.day; player.hp = stats.hp; add(2, 2); return line('patch', 'scared');
        case 'wait': if (A && A.on) waitHere(A); return line('wait', 'ok', { end: true });
        case 'follow': if (rel.pt) rel.pt.wait = null; if (A && A.on) A.hold = false; return line('follow', 'happy', { end: true });
        case 'on': return line(rel.pt && rel.pt.wait ? 'wait' : 'follow', 'ok', { end: true });
        case 'tea': rel.teaAt = now() + 30; player.hp = stats.hp; if (A && A.on) A.P.hp = PT_HP; add(4, 3); E.timeJump(30); return line('tea', 'happy', { end: true, endT: 4 });
        case 'job': case 'hang': {
            let no = '';
            if (id === 'job') no = rel.stage < 2 ? 'rl_pt_notyet' : decide(); else if (rel.trust < 35) no = 'rl_pt_trust';
            if (no) return { line: E.t()[no], tone: 'cold', k: no };
            if (!join()) return line('bye', 'ok', { end: true });
            if (id === 'hang') add(2, 1);
            return line(id === 'job' ? 'job' : 'hang', 'happy', { end: true });
        }
        case 'dinner': { const r = askOut('dinner'); return r ? line('no', 'cold') : line('dinner', 'happy'); }
        case 'home': sendHome(true); return line('home', 'warm', { end: true });
        case 'bye':                                                    // (0.24.0) "see you" to her beside him: she goes
            if (rel.pt && rel.pt.st !== 'ask') { sendHome(true); return line('home', 'warm', { end: true, endT: 1.8 }); }
            if (rel.date && rel.date.st > 0 && rel.date.kind !== 'dinner') { partDate(); return line('home', 'warm', { end: true, endT: 1.8 }); }
            break;
    }
    return line(rel.trust < 45 ? 'bye_cold' : 'bye', rel.trust < 45 ? 'cold' : 'warm', { end: true, endT: 1.8 });
}
// (0.17.16) what she shouts beside him: going in, hurt, when it is over (not on top of each other)
const BK = { had: false, hp: 100, t: 0 };
function barks(A, dt) {
    if (BK.t > 0) BK.t -= dt;
    const f = !!A.tgt, hp = A.P.hp;
    if (BK.t <= 0 && !A.talking) {
        const k = hp < BK.hp - 1 ? 'pain' : f && !BK.had ? 'fight' : !f && BK.had && hp > 0 ? 'win' : '';
        if (k) { herSay(k, undefined, A.P); BK.t = 7; }
    }
    if (A.letgo) { A.letgo = false; if (BK.t <= 0 && Math.random() < 0.7) { herSay('r_letgo', undefined, A.P); BK.t = 20; } }   // (0.22.0: she does not chase him away from his side)
    BK.had = f; BK.hp = hp;
}
// her tone for a line's name, and saying it (the words on screen, her recording): true when said
const TONES = { leave_meet: 'happy', leave_date: 'warm', leave_late: 'warm', come: 'happy', here: 'happy', catch: 'warm', car_in: 'ok', air: 'ok', arrest: 'scared',
    m_go: 'ok', m_win: 'happy', m_fail: 'cold', arrive: 'ok', rem: 'ok', r_letgo: 'ok', r_car: 'happy', r_bike: 'scared', r_crash: 'scared', r_fast: 'scared',
    r_heat: 'scared', r_kill: 'scared', r_attack: 'angry', r_hurt: 'scared', r_rain: 'happy', r_run: 'happy', r_idle: 'warm', r_chat: 'warm',
    fight: 'angry', pain: 'scared', win: 'happy', home: 'warm' };
export const said = [];                                          // (dev / the checks) the lines she has said
export function herSay(k, extra, P) {
    const gf = E.t().gf; let a;
    if (k === 'rem' && extra && extra.key) a = { line: E.t().gf_rem + ' ' + extra.text.replace(/\s*[\/·]\s*OK\b/, ''), tone: 'ok', k: extra.key };
    else { if (!gf[k]) return false; a = line(k, TONES[k] || 'ok'); if (extra && extra.text) a.line += ' (' + extra.text + ')'; }
    said.push(a.k); if (said.length > 60) said.shift();
    E.bark(a, P || (rel.pt && rel.pt.A && rel.pt.A.on ? rel.pt.A.P : null));
    return true;
}
// she is at his side now (partner, or walking / driving with him on a date)
function presentHer() {
    const P = rel.pt;
    if (P) { if (P.st !== 'with') return false; if (gig.pax && gig.pax.pt) return true; const A = P.A; return !!(A && A.on && !A.hold && Math.hypot(A.x - hereX(), A.z - hereZ()) < 30); }
    const D = rel.date; if (!D || D.st < 1 || (D.kind !== 'walk' && D.kind !== 'drive' && D.kind !== 'home')) return false;
    if (gig.pax && gig.pax.gf) return true;
    return !!(rel.A && rel.A.on && Math.hypot(rel.A.x - hereX(), rel.A.z - hereZ()) < 30);
}
// she walks beside him (a step to his right), at his pace; further behind, along the streets, hurrying
function follow(A, dt) {
    if (!A || !A.on || !player.on) return;
    if (A.talking) { A.mode = 4; return; }
    A.dest = null;
    const rx = Math.cos(player.h), rz = -Math.sin(player.h), x = player.x + rx * 1.1 - Math.sin(player.h) * 0.4, z = player.z + rz * 1.1 - Math.cos(player.h) * 0.4;
    const d = Math.hypot(A.x - x, A.z - z);
    if (d > 150 && !seen(A.x, A.z)) { freeAgent(A); rel.A = null; return; }      // (far behind: she comes up again from near him)
    if (d > 7) goTo(A, x, z, d > 14 ? 5.2 : 3.4, dt); else if (d > 0.6) walkAgent(A, x, z, d > 4 ? 3.2 : d > 1.5 ? 1.9 : 1.3); else A.mode = 4;
}
// to the car's right door; true once she is there (or after a while)
function boarding(A, dt, O) {
    const v = drive.veh, yw = v.yaw(), x = v.px - Math.cos(yw) * 1.5, z = v.pz + Math.sin(yw) * 1.5;
    O.board = (O.board || 0) + dt;
    if (Math.hypot(A.x - v.px, A.z - v.pz) < 2.8 || O.board > 7 || !seen(A.x, A.z)) { O.board = 0; return true; }
    walkAgent(A, x, z, 3.6); return false;
}
// danger: reach her (4 minutes), the men round her turn on him; all down: she is safe
function dangerStep(dt) {
    const G = rel.danger, x = rel.hx, z = rel.hz; G.t -= dt;
    if (G.st === 0) {
        goal(x, z, 'rl_o_help', Math.ceil(Math.max(0, G.t)));   // (0.47.0: the seconds as a number: the words built when it changes)
        const px = drive.on ? drive.veh.px : player.x, pz = drive.on ? drive.veh.pz : player.z, d = Math.hypot(px - x, pz - z);
        if (d < 70) {
            her(x, z, 0); if (rel.A) rel.A.P.fear = 30;
            for (let k = 0; k < 3; k++) { const a = k * 2.1, M = spawnAgent(1, k === 0 ? 1 : 0, x + Math.sin(a) * 3, z + Math.cos(a) * 3, a + Math.PI); if (M) { M.tag = 'gfThug'; setHostile(M, true); G.men.push(M); } }
            G.st = 1;
        } else if (G.t <= 0) { say('rl_hurt'); add(-5, -12); rel.danger = null; jobs.kind = ''; mission.obj = ''; fx.goal.on = false; free(); }
    } else {
        mission.obj = E.t().rl_o_thugs; fx.goal.on = false;
        let up = 0; for (let i = 0; i < G.men.length; i++) { const M = G.men[i]; if (M.on && M.P.hp > 0 && M.tag === 'gfThug') up++; }   // (0.47.0: counted, no closure per step)
        if (!up) { rel.danger = null; jobs.kind = ''; mission.obj = ''; say('rl_safe'); rel.card = 'rl_c_safe'; add(15, 15); free(); }
    }
}
// ---------------------------------------------------------------- (0.16.0) his partner
// (owner 2026-12-02: "I want her to help out on missions like a partner, attacking gangsters too, not overpowered, just like the
// other NPCs; she has her own mind and decides to come or not by the relationship"). Asked in her thread (dating or together),
// she thinks it over (a few seconds) and answers by what she feels: love and trust, how close they are, her night shifts at the
// hospital (one night in three), the police after him, being hurt at his side in the last two days. Yes: she walks to him from
// round a corner (the GPS shows her).
// (0.22.0, owner 2026-12-04: "she can't just leave me in the middle of walking, driving or a mission; she can leave only when the
// mission is done, or if she got arrested or killed; she can pass time with me") then she stays: on foot a step behind him, in his
// car in the passenger seat, at a fight she takes on his enemies near him (a pistol, aiming as a gang member does, never at the
// police: src/sim/agents.js ally). No time limit, no leaving for the police or a wound. She goes only: sent home by him; after a
// mission ends once she has been out with him a long while (PT_LONG); arrested with him; or killed. Left behind (a fast car, the
// boat, the helicopter, a motorbike), she waits or catches up, coming round a corner on foot, never appearing in front of him.
const PT_HP = 160;
export function partnerOffer() { return age.love && rel.met && rel.stage >= 2 && !rel.pt && !rel.date && !rel.danger; }
export function askPartner() {
    if (!partnerOffer()) return false;
    me('rl_ask_pt'); rel.pt = { st: 'ask', t: 5 + Math.random() * 6, x: 0, z: 0, A: null, age: 0, arrests: game.arrests }; rel.ver++; return true;
}
export function sendHome(face) { if (!rel.pt || rel.pt.st === 'ask') return false; me('rl_pt_bye'); ptEnd(rel.pt.st === 'with' ? 'rl_pt_byeR' : '', rel.pt.st === 'with', face); rel.awayT = now() + 120; return true; }
// "wait here": that spot is where she stays, until he tells her to come (also while he drives off, goes in somewhere, or goes so
// far that she is no longer simulated: back there when he returns)
function waitHere(A) { asAlly(A); A.hold = true; A.dest = null; newWay(A); if (rel.pt) rel.pt.wait = { x: A.x, z: A.z, h: A.h, in: room.on }; }
function waitStep(P) {
    const S = P.wait, A = P.A, px = hereX(), pz = hereZ(), d = Math.hypot(px - S.x, pz - S.z);
    if (A) { A.hold = true; if (S.in !== room.on || (d > 200 && !seen(A.x, A.z))) { if (agents.ally === A) agents.ally = null; freeAgent(A); P.A = null; } else { P.x = S.x; P.z = S.z; } return; }
    if (S.in === room.on && d < 120) { P.A = ptAgent(S.x, S.z, S.h); if (P.A) P.A.hold = true; }
}
// parting in the middle of an outing: she walks off, no hard feelings
function partDate() {
    rel.date = null; if (jobs.kind === 'date') jobs.kind = ''; mission.obj = ''; mission.target = false; fx.goal.on = false;
    free(); rel.awayT = now() + 120; rel.ver++;
}
// her answer: '' yes, or the reason she gives
function decide() {
    if (rel.day - rel.hurtDay < 2) return 'rl_pt_hurt';
    if (rel.day % 3 === 1 && (clock.min >= 20 * 60 || clock.min < 6 * 60)) return 'rl_pt_shift';
    if (heat.level >= 3) return 'rl_pt_police';
    const want = rel.love / 100 * 0.45 + rel.trust / 100 * 0.4 + (rel.stage - 2) * 0.15 - heat.level * 0.08 + (Math.random() - 0.5) * 0.25;
    if (want >= 0.5) return '';
    return rel.trust < rel.love ? 'rl_pt_trust' : 'rl_pt_notyet';
}
function ptEnd(reply, good, face) {                                 // face: said to her face (the talk speaks her goodbye)
    const P = rel.pt; rel.pt = null;
    if (P && P.A && P.A.on) { if (!face && Math.hypot(P.A.x - hereX(), P.A.z - hereZ()) < 30 && reply !== 'rl_pt_late') herSay('home', undefined, P.A.P); walkOff(P.A, hereX(), hereZ()); }
    else if (gig.pax && gig.pax.pt) { rel.drop = true; herSay('home'); }
    if (agents.ally && (!P || agents.ally === P.A)) agents.ally = null;
    if (reply) say(reply);
    if (good) add(3, 2);
    if (mission.obj && P && P.st === 'coming') { mission.obj = ''; fx.goal.on = false; }
    rel.ver++;
}
function asAlly(A) { A.friend = true; A.ally = true; A.tag = 'gfPt'; A.mode = 0; A.P.noDie = false; A.accK = 1; A.P.onHurt = null; A.ring = false; agents.ally = A; }
function withHim(A) { return { st: 'with', wait: null, t: 0, x: A ? A.x : 0, z: A ? A.z : 0, A, age: 0, arrests: game.arrests, lag: 0, board: 0, away: 0, still: 0 }; }
function ptAgent(x, z, h) {
    const A = spawnAgent(1, 2, x, z, h || 0); if (!A) return null;
    dress(A); asAlly(A); A.P.hp = PT_HP; newWay(A); return A;
}
// walking to him on her own (coming, catching up): not yet fighting at his side
function walking(A) { A.ally = false; A.tgt = null; if (agents.ally === A) agents.ally = null; }
function partnerStep(dt) {
    const P = rel.pt; if (!P) return;
    P.t -= dt;
    const px = hereX(), pz = hereZ(), air = E.air();
    if (P.st === 'ask') {
        if (P.t > 0) return;
        const r = decide();
        if (r) { say(r); rel.pt = null; rel.ver++; return; }
        say('rl_pt_yes'); herSay('come'); P.st = 'coming'; P.t = 6;
        return;
    }
    if (P.st === 'coming') {
        if (P.t > 0) return;
        if (!P.A || !P.A.on) {                                          // she comes from round a corner, on foot
            if (!room.on && !air && hs(px, pz, 30, 60)) { P.A = ptAgent(spot()[0], spot()[1], 0); if (P.A) { walking(P.A); rel.msg = 'rl_m_pt'; } }
        }
        if (P.A && (!P.A.on || P.A.tag !== 'gfPt')) P.A = null;
        const A = P.A;
        if (A && A.on) {
            P.x = A.x; P.z = A.z;
            const d = Math.hypot(px - A.x, pz - A.z);
            if (A.talking) A.mode = 4; else if (d > 3 && !air) goTo(A, px, pz, d > 20 ? 3.4 : 1.9, dt); else A.mode = 4;
            if ((player.on && !room.on && (d < 6 || (d < 14 && P.t < -150))) || (drive.on && !drive.veh.bike && d < 12 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1.5)) {
                asAlly(A); rel.pt = withHim(A); mission.obj = ''; mission.target = false; fx.goal.on = false; rel.msg = 'rl_m_ptwith'; rel.ver++; herSay('here', undefined, A.P); return;
            }
            if (d > 220 && !seen(A.x, A.z)) { freeAgent(A); P.A = null; }
            if (!jobs.kind && !story.cur) { jobTarget(P.x, P.z); mission.obj = E.t().rl_o_pt; }
        }
        if (P.t < -600) ptEnd('rl_pt_lost', false);                    // (ten hours: she goes home)
        return;
    }
    // with him
    P.age += dt;
    if (P.wait && !(P.A && Math.hypot(P.A.x - px, P.A.z - pz) < 30)) P.arrests = game.arrests;   // (waiting somewhere else: not taken with him)
    if (game.arrests > P.arrests) {                                     // arrested with him
        herSay('arrest'); if (P.A && P.A.on) freeAgent(P.A); if (gig.pax && gig.pax.pt) gig.pax = null; agents.ally = null; rel.pt = null; rel.ver++; add(-2, -4); setTimeout0('rl_pt_arrest'); return;
    }
    let A = P.A;
    if (A && (!A.on || A.tag !== 'gfPt')) { if (agents.ally === A) agents.ally = null; A = P.A = null; }
    if (A && A.P.hp <= 0) {                                             // killed (the ambulance takes her: back on her feet in a few days)
        rel.hurtDay = rel.day + 1; add(0, -5); A.tag = 'gfDown'; A.ally = false; agents.ally = null; rel.pt = null; rel.ver++; rel.msg = 'rl_m_ptout'; setTimeout0('rl_pt_out'); replyT = 40; return;
    }
    if (A) barks(A, dt);
    if (P.wait) { waitStep(P); return; }                            // told to wait: nothing brings her after him
    if (drive.on && !drive.veh.bike && !(gig.pax && !gig.pax.pt)) {    // in his car: the passenger seat, by its door
        if (gig.pax && gig.pax.pt) return;
        if (A) {
            const d = Math.hypot(px - A.x, pz - A.z);
            walking(A);
            if (d < 14 && Math.hypot(drive.veh.vx, drive.veh.vz) < 4) { if (boarding(A, dt, P)) { gig.pax = { body: 1, col: A.P.col.slice(), gf: true, pt: true }; freeAgent(A); P.A = null; herSay('car_in'); } }
            else { goTo(A, px, pz, 5.2, dt); if (d > 60 && !seen(A.x, A.z)) { freeAgent(A); P.A = null; } }
        } else if (Math.hypot(drive.veh.vx, drive.veh.vz) < 1) {        // he has stopped: she comes up and gets in
            if ((P.still += dt) > 3 && hs(px, pz, 18, 40)) { P.A = ptAgent(spot()[0], spot()[1], 0); if (P.A) { walking(P.A); herSay('catch', undefined, P.A.P); } P.still = 0; }
        } else P.still = 0;
        return;
    }
    if (air) { if (A) { walking(A); A.mode = 4; if (Math.hypot(px - A.x, pz - A.z) > 150 && !seen(A.x, A.z)) { freeAgent(A); P.A = null; } } return; }   // (flying, on the water: she waits)
    if (!player.on) return;
    if (gig.pax && gig.pax.pt) {                                        // he got out: so does she, by her door
        gig.pax = null; const B = ptAgent(rel.car[0] - Math.cos(rel.car[2]) * 1.6, rel.car[1] + Math.sin(rel.car[2]) * 1.6, rel.car[2]); P.A = B; return;
    }
    if (A && A.P.inRoom !== room.on) { freeAgent(A); A = P.A = ptAgent(player.x + Math.cos(player.h) * 1.1, player.z - Math.sin(player.h) * 1.1, player.h); return; }   // (through a door with him)
    if (!A) {
        if (room.on) { P.A = ptAgent(player.x + Math.cos(player.h) * 1.1, player.z - Math.sin(player.h) * 1.1, player.h); return; }
        if ((P.away += dt) > 2 && hs(px, pz, 18, 40)) { P.A = ptAgent(spot()[0], spot()[1], 0); if (P.A) { walking(P.A); herSay('catch', undefined, P.A.P); } P.away = 0; }
        return;
    }
    const d = Math.hypot(px - A.x, pz - A.z);
    if (A.ally) {                                                       // left behind a wall, or far: along the streets to him
        if (!A.tgt && !room.on && (d > 30 || (d > 8 && !A.sees))) P.lag += dt; else P.lag = 0;
        if (P.lag > 2) { walking(A); newWay(A); P.lag = 0; }
    } else {
        if (d < 4 || (d < 9 && A.sees)) { asAlly(A); }
        else { if (A.talking) A.mode = 4; else goTo(A, px, pz, d > 12 ? 5.4 : 3.4, dt); if (d > 150 && !seen(A.x, A.z)) { freeAgent(A); P.A = null; } }
    }
}
export function partnerOn() { return !!(rel.pt && rel.pt.st === 'with'); }
// (dev / the checks) someone follows her now
export function dangerNow() { if (!age.love) return; rel.danger = { t: 240, st: 0, men: [] }; wuCall(GF, 0, 18); say('rl_scared', undefined, rel.hx, rel.hz); jobs.kind = 'date'; rel.ver++; }
// (0.47.0) the date under way ended quietly (respawn after death or an arrest, a New Game, another career, the phone's Cancel):
// she is taken away, his car's seat empty, the objective gone; no message, no loss of love or trust
export function romanceEnd() {
    const D = rel.date;
    if (gig.pax && gig.pax.gf && !gig.pax.pt) gig.pax = null;
    if (!D) { if (jobs.kind === 'date' && !rel.danger) jobs.kind = ''; return; }
    rel.date = null; if (jobs.kind === 'date' && !rel.danger) jobs.kind = '';
    if (rel.A) { if (rel.A.on && (rel.A.tag === 'gf' || rel.A.tag === 'gfGo')) freeAgent(rel.A); rel.A = null; }
    mission.obj = ''; mission.target = false; fx.goal.on = false; rel.awayT = now() + 120; rel.ver++;
}
// (0.47.0) New Game / another career: as before he ever met her (her flat's place kept)
export function romanceReset() {
    romanceOff();
    rel.met = false; rel.stage = 0; rel.love = 0; rel.trust = 60; rel.day = 0; rel.nextMsg = 360; rel.waitT = -1; rel.date = null; rel.msgArg = '';
    rel.sweetDay = -1; rel.giftDay = -1; rel.alibiDay = -1; rel.nights = 0; rel.danger = null; rel.dangerT = 1440; rel.A = null; rel.cafe = ''; rel.lastMin = clock.min; rel.gone = 0; rel.goA = null;
    rel.pt = null; rel.drop = false; rel.hurtDay = -9; rel.awayT = 0; rel.howDay = -1; rel.patchDay = -1; rel.teaAt = -1e9; T4on.who = null; replyT = 0; hsT = 0; rel.ver++;
}
export function romanceSave() { const D = rel.date, S = rel.pt && rel.pt.wait; return { pw: S && !S.in ? [Math.round(S.x * 10) / 10, Math.round(S.z * 10) / 10, Math.round(S.h * 100) / 100] : 0, p: rel.pt && rel.pt.st === 'with' ? Math.round(rel.pt.age) + 1 : 0, m: rel.met ? 1 : 0, s: rel.stage, l: rel.love, tr: rel.trust, d: rel.day, n: rel.nights, c: rel.cafe, sw: rel.sweetDay, g: rel.giftDay, a: rel.alibiDay, dt: D ? [D.kind, D.at, D.x, D.z, D.where] : null }; }
export function romanceLoad(o) {
    if (!o || typeof o !== 'object') return;
    rel.met = !!o.m; rel.stage = o.s | 0; rel.love = +o.l || 0; rel.trust = o.tr === undefined ? 60 : +o.tr; rel.day = o.d | 0; rel.nights = o.n | 0; rel.cafe = o.c || '';
    rel.sweetDay = o.sw === undefined ? -1 : o.sw; rel.giftDay = o.g === undefined ? -1 : o.g; rel.alibiDay = o.a === undefined ? -1 : o.a;
    rel.date = Array.isArray(o.dt) ? { kind: o.dt[0], at: o.dt[1], x: o.dt[2], z: o.dt[3], where: o.dt[4], st: 0, t: 0 } : null;
    rel.nextMsg = now() + 240; rel.ver++;
    rel.pt = null; rel.drop = false; if (o.p) { rel.pt = withHim(null); rel.pt.age = o.p - 1; if (Array.isArray(o.pw)) rel.pt.wait = { x: o.pw[0], z: o.pw[1], h: o.pw[2], in: false }; }      // (0.22.0: she was with him: she still is)
}
export function romanceHome() { if (nearestRoad(-837, -214, T4)) { rel.hx = T4[0]; rel.hz = T4[2]; } }   // her flat: a street in Iberia
