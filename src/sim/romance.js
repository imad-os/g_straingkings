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

export const GF = 'salma';
export const rel = { met: false, stage: 0, love: 0, trust: 60, day: 0, nextMsg: 360, waitT: -1, date: null, ver: 0, msg: '', msgArg: '',
    sweetDay: -1, giftDay: -1, alibiDay: -1, nights: 0, danger: null, dangerT: 1440, A: null, hx: -837, hz: -214, cafe: '', lastMin: 0, card: '', gone: 0, goA: null,
    pt: null, hurtDay: -9, awayT: 0, howDay: -1, patchDay: -1, teaAt: -1e9 };   // pt (0.16.0): his partner for a while ({ st: 'ask' | 'coming' | 'with', t, x, z, A }); hurtDay: the day she was hurt at his side
export const GIFTS = [[200, 5, 2], [900, 12, 5], [3500, 25, 10]];          // DH, love, trust
const LOOK = [194, 140, 110, 128, 30, 30, 34, 0, 40, 60, 100, 2, 230, 230, 228, 140, 40, 28, 22, 0, 0, 0, 0, 0];   // (skin, a dark fitted top, jeans, white trainers, long dark hair)
const T4 = new Float32Array(4);
let E = null, CORN = null;
export function romanceInit(env) { E = env; }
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
    if (!rel.met) return 'none';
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
export function sendSweet() { if (!rel.met || rel.sweetDay === rel.day) return false; rel.sweetDay = rel.day; me('rl_sweet'); add(2, 1); setTimeout0('rl_sweetR'); return true; }
export function sendGift(i) {
    if (!rel.met) return 'day';                                       // (0.16.26, owner: gifts without a daily limit; money is the limit)
    const G = GIFTS[i]; if (game.money < G[0]) return 'money';
    why('gift', ''); game.money -= G[0]; rel.giftDay = rel.day; me('rl_gift' + i); add(G[1], G[2]); setTimeout0('rl_thanks' + i); return '';
}
export function askHeal() { if (rel.stage < 2 || rel.date) return false; me('rl_ask_heal'); say('rl_heal', undefined, rel.hx, rel.hz); rel.date = { kind: 'heal', at: now(), x: rel.hx, z: rel.hz, where: '', st: 0, t: 0 }; rel.ver++; return true; }
export function askAlibi() {
    if (rel.stage < 3 || rel.alibiDay === rel.day || !(heat.level > 0 && heat.level <= 2)) return false;
    rel.alibiDay = rel.day; me('rl_ask_alibi'); say('rl_alibi'); add(0, -5); E.loseHeat(); return true;
}
let replyK = '', replyT = 0;
function setTimeout0(k) { replyK = k; replyT = 6; }                    // her answer a few seconds later
// she is near and something can be done with A / OK: 'meet' (at the café), 'dinner', 'in' (into his car), or ''
export function relNear() {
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
        walkAgent(rel.A, rel.A.x + 6, rel.A.z + 6, 1.3); rel.A.tag = 'gfGo'; rel.goA = rel.A; rel.gone = 20; rel.A = null; rel.awayT = now() + 120; rel.ver++;
    } else if (n === 'dinner') {
        const cost = Math.min(game.money, 150); why('date', ''); game.money -= cost;
        E.timeJump(90); rel.card = 'rl_c_dinner'; add(8, 3); dateEnd(true);
    }
}
function her(x, z, h) {                                               // Salma in the street (a friend: never a target of the police)
    if (rel.A && rel.A.on) return rel.A;
    const A = spawnAgent(1, 0, x, z, h || 0); if (!A) return null;
    A.friend = true; A.tag = 'gf'; A.mode = 4; A.P.body = 1; A.P.col.set(LOOK); A.P.hp = 100; rel.A = A; return A;
}
function free() { if (rel.A && rel.A.on && (rel.A.tag === 'gf' || rel.A.tag === 'gfGo')) freeAgent(rel.A); rel.A = null; }
function dateEnd(ok) {
    const D = rel.date; rel.date = null;
    if (jobs.kind === 'date') jobs.kind = '';
    mission.obj = ''; mission.target = false; fx.goal.on = false;
    if (gig.pax && gig.pax.gf) gig.pax = null;
    if (rel.A && rel.A.on) { walkAgent(rel.A, rel.A.x + 8, rel.A.z + 8, 1.3); rel.A.tag = 'gfGo'; rel.goA = rel.A; rel.gone = 20; }
    rel.A = null; rel.awayT = now() + 120;
    if (ok && D) setTimeout0(D.kind === 'home' ? 'rl_morning' : 'rl_after');   // (its card says it: no toast over it)
    rel.ver++;
}
function goal(x, z, objK, arg) { jobTarget(x, z); mission.obj = E.t()[objK].replace('%s', arg || ''); }
// each step: dt seconds (= game minutes); hereRoom: the place he is inside now (or null)
export function romanceStep(dt, hereRoom) {
    tick();
    if (replyT > 0 && (replyT -= dt) <= 0 && replyK) { say(replyK); replyK = ''; }
    if (rel.gone > 0 && (rel.gone -= dt) <= 0 && rel.goA) { if (rel.goA.on && rel.goA.tag === 'gfGo') freeAgent(rel.goA); rel.goA = null; }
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
            if (rel.A && d < (D.kind === 'drive' ? 12 : 5)) { D.st = 1; D.t = 0; rel.ver++; if (D.kind === 'heal') { E.heal(); rel.card = 'rl_c_heal'; add(2, 2); dateEnd(true); } }
        }
        return;
    }
    if (heat.level > 0 && D.kind !== 'heal') { say('rl_police'); add(-4, -10); dateEnd(false); return; }   // (the police on a date: she leaves)
    const A = rel.A;
    if (D.kind === 'dinner') { mission.obj = E.t().rl_o_dinner; return; }                       // (A / OK by her: dinner)
    if (D.kind === 'walk') {                                          // she walks beside him to the end of the Corniche walk
        const C = corniche(); goal(C[2], C[3], 'rl_o_walk');
        follow(A, dt);
        if (player.on && Math.hypot(player.x - C[2], player.z - C[3]) < 6) { rel.card = 'rl_c_walk'; add(7, 3); dateEnd(true); }
        return;
    }
    if (D.kind === 'club') {                                          // she goes in with him; a while inside together
        if (D.st === 1) { goal(D.x, D.z, 'rl_o_club'); follow(A, dt); if (hereRoom && hereRoom.id === D.where) { D.st = 2; D.t = 0; free(); } }
        else { mission.obj = E.t().rl_o_inside; if (!hereRoom) { say('rl_left'); add(-2, -3); dateEnd(false); } else if (D.t > 90) { rel.card = 'rl_c_club'; add(9, 3); dateEnd(true); } }
        return;
    }
    if (D.kind === 'drive') {                                         // into his car, to the cliffs, a while there, home again
        if (D.st === 1) {
            if (!drive.on || drive.veh.bike) { mission.obj = E.t().rl_o_car; return; }
            mission.obj = E.t().rl_o_pick; fx.goal.on = false;
            if (A && A.on && Math.hypot(drive.veh.px - A.x, drive.veh.pz - A.z) < 9 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { gig.pax = { body: 1, col: A.P.col.slice(), gf: true }; freeAgent(A); rel.A = null; D.st = 2; D.t = 0; }
        } else if (D.st === 2) { goal(VIEW[0], VIEW[1], 'rl_o_view'); if (Math.hypot(drive.veh.px - VIEW[0], drive.veh.pz - VIEW[1]) < 40 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { D.st = 3; D.t = 0; } }
        else if (D.st === 3) { mission.obj = E.t().rl_o_viewing; fx.goal.on = false; if (D.t > 8) { rel.card = 'rl_c_drive'; add(9, 3); D.st = 4; } }
        else if (D.st === 4) { goal(rel.hx, rel.hz, 'rl_o_takeHome'); if (Math.hypot(drive.veh.px - rel.hx, drive.veh.pz - rel.hz) < 15 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1) { gig.pax = null; add(2, 2); dateEnd(true); } }
        if (D.st >= 2 && !drive.on) { gig.pax = null; say('rl_left'); add(-3, -6); dateEnd(false); }
        return;
    }
    if (D.kind === 'home') {                                          // with her into his safehouse: a fade to black, the morning after
        goal(D.x, D.z, 'rl_o_home'); follow(A, dt);
        if (hereRoom && hereRoom.id === D.where) { free(); rel.nights++; E.timeJump(((8 * 60 + 30) - clock.min + 1440) % 1440); rel.card = 'rl_c_night'; add(10, 5); dateEnd(true); }
    }
}
// (0.17.16, owner: "we can go for missions together and hang out") a free evening: she sits at her café's terrace, to talk to
function terrace(t) {
    const S = cafeOf(); if (!S || !player.on || rel.pt) return;
    const evening = clock.min >= 17 * 60 && clock.min < 23 * 60, d = Math.hypot(player.x - S.px, player.z - S.pz);
    if (evening && d < 90 && !rel.A && !rel.goA && t >= rel.awayT && !jobs.kind) her(S.px + Math.cos(S.h) * 2.2, S.pz - Math.sin(S.h) * 2.2, S.h);
    else if ((!evening || d > 140) && rel.A) free();
}
// ---------------------------------------------------------------- (0.17.16) face to face with her (src/sim/talk.js shows it)
// where she stands now, if he can talk to her (met; on a date, with him, on her way, at her terrace), or null
export function salmaP() {
    if (!rel.met || rel.danger) return null;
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
    if (pt && pt.st === 'with') {
        if (A && A.on) add(A.hold ? 'follow' : 'wait', heat.level > 0 ? 7 : 5);
        add('tea', heat.level === 0 && now() - rel.teaAt > 180 ? 6 : 0);
        add('home', heat.level >= 3 || pt.end < 30 ? 7.5 : 2);
    } else if (!pt) {
        add('job', rel.stage >= 2 && heat.level < 3 && !(D && D.kind !== 'walk') ? 7 : 0);
        add('hang', heat.level === 0 && !D ? (rel.stage >= 2 ? 6 : 6.8) : 0);
        add('dinner', !D && heat.level === 0 && clock.min >= 11 * 60 && clock.min < 20 * 60 ? 4.8 : 0);
    }
    add('sweet', rel.sweetDay !== rel.day && rel.waitT < 0 && heat.level === 0 ? 5.5 : 0);
    add('how', rel.howDay !== rel.day ? 5.2 : 2.5);
    L.sort((a, b) => b[1] - a[1]);
    const out = L.slice(0, heat.level >= 3 ? 2 : 3).map(x => x[0]); out.push('bye');
    return out;
}
// her free in the street to walk with him: the same partner as asked in her thread, from where she stands
function join() {
    let A = rel.A && rel.A.on ? rel.A : null;
    if (rel.date) { rel.date = null; if (jobs.kind === 'date') jobs.kind = ''; mission.obj = ''; mission.target = false; fx.goal.on = false; }
    if (!A) A = ptAgent(player.x + Math.cos(player.h) * 1.4, player.z - Math.sin(player.h) * 1.4, player.h);
    if (!A) return false;
    A.friend = true; A.ally = true; A.tag = 'gfPt'; A.mode = 0; A.w = 2; A.P.noDie = true; A.accK = 1; A.P.hp = Math.max(A.P.hp, 100); A.P.onHurt = null; A.hold = false;
    agents.ally = A; rel.A = null; rel.pt = { st: 'with', t: 0, x: A.x, z: A.z, A, end: PT_HOURS }; rel.msg = 'rl_m_ptwith'; rel.ver++;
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
        case 'wait': if (A && A.on) A.hold = true; return line('wait', 'ok', { end: true });
        case 'follow': if (A && A.on) A.hold = false; return line('follow', 'happy', { end: true });
        case 'tea': rel.teaAt = now() + 30; player.hp = stats.hp; if (A && A.on) A.P.hp = 100; add(4, 3); E.timeJump(30); return line('tea', 'happy', { end: true, endT: 4 });
        case 'job': case 'hang': {
            let no = '';
            if (id === 'job') no = rel.stage < 2 ? 'rl_pt_notyet' : decide(); else if (rel.trust < 35) no = 'rl_pt_trust';
            if (no) return { line: E.t()[no], tone: 'cold', k: no };
            if (!join()) return line('bye', 'ok', { end: true });
            if (id === 'hang') add(2, 1);
            return line(id === 'job' ? 'job' : 'hang', 'happy', { end: true });
        }
        case 'dinner': { const r = askOut('dinner'); return r ? line('no', 'cold') : line('dinner', 'happy'); }
        case 'home': sendHome(); return line('home', 'warm', { end: true });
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
        if (k) { E.bark(line(k, k === 'pain' ? 'scared' : k === 'win' ? 'happy' : 'angry'), A.P); BK.t = 7; }
    }
    BK.had = f; BK.hp = hp;
}
// she walks beside him (a step to his right), at his pace
function follow(A, dt) {
    if (!A || !A.on || !player.on) return;
    if (A.talking) { A.mode = 4; return; }
    const rx = Math.cos(player.h), rz = -Math.sin(player.h), x = player.x + rx * 1.1 - Math.sin(player.h) * 0.4, z = player.z + rz * 1.1 - Math.cos(player.h) * 0.4;
    const d = Math.hypot(A.x - x, A.z - z);
    if (d > 0.6) walkAgent(A, x, z, d > 4 ? 3.2 : d > 1.5 ? 1.9 : 1.3); else A.mode = 4;
}
// danger: reach her (4 minutes), the men round her turn on him; all down: she is safe
function dangerStep(dt) {
    const G = rel.danger, x = rel.hx, z = rel.hz; G.t -= dt;
    if (G.st === 0) {
        goal(x, z, 'rl_o_help', Math.ceil(Math.max(0, G.t)) + ' s');
        const px = player.on ? player.x : drive.veh.px, pz = player.on ? player.z : drive.veh.pz, d = Math.hypot(px - x, pz - z);
        if (d < 70) {
            her(x, z, 0); if (rel.A) rel.A.P.fear = 30;
            for (let k = 0; k < 3; k++) { const a = k * 2.1, M = spawnAgent(1, k === 0 ? 1 : 0, x + Math.sin(a) * 3, z + Math.cos(a) * 3, a + Math.PI); if (M) { M.tag = 'gfThug'; setHostile(M, true); G.men.push(M); } }
            G.st = 1;
        } else if (G.t <= 0) { say('rl_hurt'); add(-5, -12); rel.danger = null; jobs.kind = ''; mission.obj = ''; fx.goal.on = false; free(); }
    } else {
        mission.obj = E.t().rl_o_thugs; fx.goal.on = false;
        if (G.men.every(M => !M.on || M.P.hp <= 0 || M.tag !== 'gfThug')) { rel.danger = null; jobs.kind = ''; mission.obj = ''; say('rl_safe'); rel.card = 'rl_c_safe'; add(15, 15); free(); }
    }
}
// ---------------------------------------------------------------- (0.16.0) his partner
// (owner 2026-12-02: "I want her to help out on missions like a partner, attacking gangsters too, not overpowered, just like the
// other NPCs; she has her own mind and decides to come or not by the relationship"). Asked in her thread (dating or together),
// she thinks it over (a few seconds) and answers by what she feels: love and trust, how close they are, her night shifts at the
// hospital (one night in three), the police after him, being hurt at his side in the last two days. Yes: she comes by taxi and
// waits on the pavement near him (the GPS); then she stays at his side for up to three hours: on foot a step behind him, in his
// car in the passenger seat, at a fight she takes on the nearest enemy (a pistol, aiming as a gang member does, never at the
// police: src/sim/agents.js ally). Hurt badly she pulls out (never killed: P.noDie); 4 stars or more, or left behind 250 m:
// she goes home. Sent home by him, or the time up: a good evening (love and trust up).
const PT_HOURS = 180;
export function partnerOffer() { return rel.met && rel.stage >= 2 && !rel.pt && !rel.date && !rel.danger; }
export function askPartner() {
    if (!partnerOffer()) return false;
    me('rl_ask_pt'); rel.pt = { st: 'ask', t: 5 + Math.random() * 6, x: 0, z: 0, A: null, end: 0 }; rel.ver++; return true;
}
export function sendHome() { if (!rel.pt || rel.pt.st === 'ask') return false; me('rl_pt_bye'); ptEnd(rel.pt.st === 'with' ? 'rl_pt_byeR' : '', rel.pt.st === 'with'); return true; }
// her answer: '' yes, or the reason she gives
function decide() {
    if (rel.day - rel.hurtDay < 2) return 'rl_pt_hurt';
    if (rel.day % 3 === 1 && (clock.min >= 20 * 60 || clock.min < 6 * 60)) return 'rl_pt_shift';
    if (heat.level >= 3) return 'rl_pt_police';
    const want = rel.love / 100 * 0.45 + rel.trust / 100 * 0.4 + (rel.stage - 2) * 0.15 - heat.level * 0.08 + (Math.random() - 0.5) * 0.25;
    if (want >= 0.5) return '';
    return rel.trust < rel.love ? 'rl_pt_trust' : 'rl_pt_notyet';
}
function ptEnd(reply, good) {
    const P = rel.pt; rel.pt = null;
    if (P && P.A && P.A.on) { const A = P.A; A.ally = false; A.tag = 'gfGo'; A.w = 0; walkAgent(A, A.x + 10, A.z + 10, 1.4); rel.goA = A; rel.gone = 25; }
    if (agents.ally && (!P || agents.ally === P.A)) agents.ally = null;
    if (gig.pax && gig.pax.pt) gig.pax = null;
    if (reply) say(reply);
    if (good) add(3, 2);
    if (mission.obj && P && P.st === 'coming') { mission.obj = ''; fx.goal.on = false; }
    rel.ver++;
}
function ptAgent(x, z, h) {
    const A = spawnAgent(1, 2, x, z, h || 0); if (!A) return null;
    A.friend = true; A.ally = true; A.tag = 'gfPt'; A.mode = 0; A.P.body = 1; A.P.col.set(LOOK); A.P.hp = 100; A.P.noDie = true; A.accK = 1;
    A.P.onHurt = null;                                                // (hit: she keeps going; src/sim/combat.js keeps her alive)
    agents.ally = A; return A;
}
function partnerStep(dt) {
    const P = rel.pt; if (!P) return;
    P.t -= dt;
    const px = player.on ? player.x : drive.on ? drive.veh.px : 0, pz = player.on ? player.z : drive.on ? drive.veh.pz : 0;
    if (P.st === 'ask') {
        if (P.t > 0) return;
        const r = decide();
        if (r) { say(r); rel.pt = null; rel.ver++; return; }
        say('rl_pt_yes'); P.st = 'coming'; P.t = 6;                       // (the taxi: a few minutes)
        return;
    }
    if (P.st === 'coming') {
        if (P.t > 0) return;
        if (!P.x) {                                                     // she gets out of the taxi on a street 35 m behind him
            const hh = player.on ? player.h : drive.on ? drive.veh.yaw() : 0; let x = px - Math.sin(hh) * 35, z = pz - Math.cos(hh) * 35;
            if (nearestRoad(x, z, T4)) { x = T4[0]; z = T4[2]; }
            P.x = x; P.z = z; rel.msg = 'rl_m_pt';
        }
        if (!P.A || !P.A.on) { if (player.on || Math.hypot(px - P.x, pz - P.z) < 120) P.A = ptAgent(P.x, P.z, 0); }
        const A = P.A;
        if (A && A.on) { P.x = A.x; P.z = A.z; }
        jobTarget(P.x, P.z); mission.obj = E.t().rl_o_pt;
        const d = Math.hypot(px - P.x, pz - P.z);
        if ((player.on && d < 6) || (drive.on && !drive.veh.bike && d < 10 && Math.hypot(drive.veh.vx, drive.veh.vz) < 1.5)) {
            P.st = 'with'; P.end = PT_HOURS; mission.obj = ''; mission.target = false; fx.goal.on = false; rel.msg = 'rl_m_ptwith'; rel.ver++;
        }
        if (P.t < -90) ptEnd('rl_pt_lost', false);                    // (an hour and a half waiting: she goes home)
        return;
    }
    // with him
    P.end -= dt; if (P.A && P.A.on) barks(P.A, dt);
    if (P.end <= 0) { ptEnd('rl_pt_late', true); return; }
    if (heat.level >= 4) { ptEnd('rl_pt_hot', false); add(0, -3); return; }
    const A = P.A;
    if (A && A.on && A.P.hp <= 45) { rel.hurtDay = rel.day; add(0, -3); ptEnd('rl_pt_out', false); rel.msg = 'rl_m_ptout'; return; }
    if (drive.on && !drive.veh.bike) {                                  // in his car: the passenger seat
        if (A && A.on) {
            if (Math.hypot(px - A.x, pz - A.z) < 12) { gig.pax = { body: 1, col: A.P.col.slice(), gf: true, pt: true }; A.ally = false; freeAgent(A); P.A = null; agents.ally = null; }
            else if (Math.hypot(px - A.x, pz - A.z) > 250) { ptEnd('rl_pt_lost', false); return; }
        } else if (!gig.pax) gig.pax = { body: 1, col: LOOK.slice(), gf: true, pt: true };
        return;
    }
    if (player.on && (!A || !A.on)) {                                   // out of the car (or back from somewhere): at his side again
        if (gig.pax && gig.pax.pt) gig.pax = null;
        const hh = player.h, x = player.x + Math.cos(hh) * 1.4, z = player.z - Math.sin(hh) * 1.4;
        P.A = ptAgent(x, z, hh); return;
    }
    if (A && A.on && Math.hypot(px - A.x, pz - A.z) > 250) ptEnd('rl_pt_lost', false);
}
export function partnerOn() { return !!(rel.pt && rel.pt.st === 'with'); }
// (dev / the checks) someone follows her now
export function dangerNow() { rel.danger = { t: 240, st: 0, men: [] }; wuCall(GF, 0, 18); say('rl_scared', undefined, rel.hx, rel.hz); jobs.kind = 'date'; rel.ver++; }
export function romanceSave() { const D = rel.date; return { m: rel.met ? 1 : 0, s: rel.stage, l: rel.love, tr: rel.trust, d: rel.day, n: rel.nights, c: rel.cafe, sw: rel.sweetDay, g: rel.giftDay, a: rel.alibiDay, dt: D ? [D.kind, D.at, D.x, D.z, D.where] : null }; }
export function romanceLoad(o) {
    if (!o || typeof o !== 'object') return;
    rel.met = !!o.m; rel.stage = o.s | 0; rel.love = +o.l || 0; rel.trust = o.tr === undefined ? 60 : +o.tr; rel.day = o.d | 0; rel.nights = o.n | 0; rel.cafe = o.c || '';
    rel.sweetDay = o.sw === undefined ? -1 : o.sw; rel.giftDay = o.g === undefined ? -1 : o.g; rel.alibiDay = o.a === undefined ? -1 : o.a;
    rel.date = Array.isArray(o.dt) ? { kind: o.dt[0], at: o.dt[1], x: o.dt[2], z: o.dt[3], where: o.dt[4], st: 0, t: 0 } : null;
    rel.nextMsg = now() + 240; rel.ver++;
}
export function romanceHome() { if (nearestRoad(-837, -214, T4)) { rel.hx = T4[0]; rel.hz = T4[2]; } }   // her flat: a street in Iberia
