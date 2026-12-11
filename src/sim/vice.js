// The arc against the ring (0.15.3, owner 2026-12-02: "missions with this kind of activities"; no sexual content: the game's
// content limit): Nadia (fictional, a journalist) is after a ring that brings women into the city's clubs against their will;
// once he has done a few of Ghost's night jobs (or his name is known: reputation 400), she writes to him at night in WhatUp
// (18+ only, as Ghost). Three jobs, each started from her thread ("I'm in"), the next one offered the next day:
//  1 the lieutenant: Rachid "El Mahi" meets his men outside a club by night: a photo of him with the phone's camera (within
//    40 m, on him), then his two men come for him (deal with them);
//  2 the van: a van takes women across the city: stop it (block its way with a car, or ram it three times), deal with the
//    driver and his man; the women get out and walk to Nadia's car, free;
//  3 the house: the ring's house in Bni Makada, guarded (five armed men and El Mahi himself): take it.
// Paid 2,000 / 3,000 / 6,000 DH and reputation; dying or being arrested on a job: it can be taken again. Saved ('vc').
import { clock } from './clock.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { spawnAgent, walkAgent, freeAgent, setHostile } from './agents.js';
import { wuAdd } from './msgs.js';
import { game } from './state.js';
import { why } from './bank.js';
import { jobs, jobTarget } from './jobs.js';
import { gig } from './gigs.js';
import { SHOPS } from './shops.js';
import { isOpen } from './places.js';
import { npcMake, npcRoute, npcDrive, npcFree } from './missions.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { nearestRoad } from '../world/world.js';
import { partyDress } from '../world/people.js';
import { age } from './age.js';
import { seen } from './salmawalk.js';   // (0.47.0: the ones sent off are freed once out of sight)

export const NADIA = 'nadia';
export const vc = { met: false, done: 0, cur: 0, s: 0, t: 0, day: -1, ver: 0, msg: '', card: '', A: [], N: null, hits: 0, club: '' };
const PAY = [0, 2000, 3000, 6000], REP = [0, 80, 120, 300];
const HOUSE = [-645, 3282], T4 = new Float32Array(4);
let E = null;
export function viceInit(env) { E = env; }
function say(k, x, z) { const m = { k, m: clock.min }; if (x !== undefined) { m.x = x; m.z = z; } wuAdd(NADIA, m); }
function me(k) { wuAdd(NADIA, { k, me: 1, m: clock.min }); }
function day() { return E.day(); }
export function viceOffer() { return vc.met && !vc.cur && vc.done < 3 && day() > vc.day && age.x; }   // her next job can be taken now
export function viceTake() {
    if (!viceOffer() || jobs.kind || gig.cur || E.storyOn()) return 'busy';
    me('vc_in'); vc.cur = vc.done + 1; vc.s = 0; vc.t = 0; vc.hits = 0; jobs.kind = 'vice'; vc.ver++;
    if (vc.cur === 1) { const S = club(); vc.club = S ? S.id : ''; }
    return '';
}
function club() { const L = SHOPS.filter(S => S.kind === 'club'); return L[(vc.done * 7 + 3) % L.length] || null; }
function spawnMen(n, x, z, w, hp) {
    const L = [];
    for (let k = 0; k < n; k++) {
        const a = k / n * 6.283 + 0.4, A = spawnAgent(1, w[k % w.length], x + Math.sin(a) * (2 + k * 0.6), z + Math.cos(a) * (2 + k * 0.6), a + Math.PI);
        if (A) { A.tag = 'vcMan'; if (hp) A.P.hp = hp; const c = A.P.col; c[4] = 20; c[5] = 20; c[6] = 24; c[8] = 18; c[9] = 18; c[10] = 22; c[15] = 200; L.push(A); }
    }
    return L;
}
function down(L, from) { for (let i = from || 0; i < L.length; i++) { const A = L[i]; if (A && A.on && A.P.hp > 0 && A.tag === 'vcMan') return false; } return true; }   // (0.47.0: an index loop, no closure per step; from: the first one counted)
// (0.47.0) the ones sent off ('vcGo': the women, El Mahi walking away) held a place in the agents' pool for good: freed after
// 20 s, or once out of sight and 40 m off
const GO = [];
function goAdd(A) { A.tag = 'vcGo'; A.goT = 0; if (GO.indexOf(A) < 0) GO.push(A); }
function goStep(dt, px, pz) {
    for (let i = GO.length - 1; i >= 0; i--) {
        const A = GO[i];
        if (!A.on || A.tag !== 'vcGo') { GO.splice(i, 1); continue; }
        A.goT += dt;
        if (A.goT > 20 || (A.goT > 2 && Math.hypot(A.x - px, A.z - pz) > 40 && !seen(A.x, A.z))) { freeAgent(A); GO.splice(i, 1); }
    }
}
// (0.47.0) the objective's words rebuilt only when what they show changes (k: the line and its number, t: the language)
let objK = -1, objT = null, objS = '';
function obj(k, t) { if (k === objK && t === objT && mission.obj === objS) return false; objK = k; objT = t; return true; }
function objSet(s) { objS = s; mission.obj = s; }
let clubS = null, clubId = null;   // (0.47.0: the club of job 1, found once, not every step)
function end(ok) {
    const n = vc.cur;
    for (const A of vc.A) if (A && A.on && (A.tag === 'vcMan' || A.tag === 'vcW' || A.tag === 'vcBoss')) { if (A.tag === 'vcW') { walkAgent(A, A.x + 20, A.z + 20, 1.3); goAdd(A); } else if (!ok) freeAgent(A); }   // (0.47.0: goAdd: freed later)
    vc.A = []; if (vc.N) { npcFree(vc.N); vc.N = null; }
    if (jobs.kind === 'vice') jobs.kind = '';
    mission.obj = ''; mission.target = false; fx.goal.on = false; vc.cur = 0; vc.s = 0;
    if (ok) {
        vc.done = n; vc.day = day(); why('vice', ''); game.money += PAY[n]; game.rep += REP[n];
        vc.card = 'vc_c_done' + n; vc.msg = 'vc_m_done'; say('vc_thanks' + n);
        if (n === 3) vc.msg = 'vc_m_end';
    } else vc.msg = 'vc_m_fail';
    vc.ver++;
}
// each step (dt s); she first writes once the time has come
export function viceStep(dt, night) {
    if (GO.length) goStep(dt, player.on ? player.x : drive.on ? drive.veh.px : player.x, player.on ? player.z : drive.on ? drive.veh.pz : player.z);   // (0.47.0)
    if (!vc.met) {
        if (age.x && night && (game.rep >= 400 || (gig.st.ghost && gig.st.ghost.n >= 2)) && !E.storyOn()) { vc.met = true; vc.day = day() - 1; say('vc_hi'); vc.msg = 'vc_m_met'; vc.ver++; }
        return;
    }
    if (!vc.cur) return;
    if (E.dead()) { end(false); return; }
    const t = E.t(); vc.t += dt;
    const px = player.on ? player.x : drive.on ? drive.veh.px : player.x, pz = player.on ? player.z : drive.on ? drive.veh.pz : player.z;
    if (vc.cur === 1) {                                               // the lieutenant: outside a club, by night; a photo; his men
        if (clubId !== vc.club || !clubS) { clubId = vc.club; clubS = SHOPS.find(q => q.id === vc.club) || club(); }   // (0.47.0: found once)
        const S = clubS;
        if (vc.s === 0) {
            jobTarget(S.px, S.pz); if (obj(night ? 1 : 2, t)) objSet((night ? t.vc_o1a : t.vc_o1night).replace('%c', E.shopName(S)));   // (0.47.0: built when it changes)
            if (night && Math.hypot(px - S.px, pz - S.pz) < 70) {
                const fx0 = Math.sin(S.h + Math.PI / 2) * 5, fz0 = Math.cos(S.h + Math.PI / 2) * 5, bx = S.px + Math.sin(S.h + Math.PI) * 4 + fx0, bz = S.pz + Math.cos(S.h + Math.PI) * 4 + fz0;
                const B = spawnAgent(1, 2, bx, bz, 0); if (B) { B.tag = 'vcBoss'; B.mode = 4; B.friend = true; B.P.hp = 160; const c = B.P.col; c[4] = 200; c[5] = 200; c[6] = 196; c[8] = 30; c[9] = 30; c[10] = 34; }
                vc.A = [B].concat(spawnMen(2, bx + 1.5, bz + 1.5, [2, 1], 0)); for (const A of vc.A.slice(1)) { A.mode = 4; A.friend = true; }
                vc.s = 1; vc.t = 0;
            }
        } else if (vc.s === 1) {
            const B = vc.A[0]; mission.obj = t.vc_o1b; mission.target = false; if (B && B.on) { fx.goal.on = true; fx.goal.x = B.x; fx.goal.z = B.z; }
            if (!B || !B.on || vc.t > 150) { end(false); return; }
        } else {                                                      // seen: his men come
            mission.obj = t.vc_o1c; fx.goal.on = false;
            if (down(vc.A, 1)) { const B = vc.A[0]; if (B && B.on) { walkAgent(B, B.x + 40, B.z + 40, 3); goAdd(B); } end(true); }   // (0.47.0: no copy of the list per step; El Mahi freed later)
        }
        return;
    }
    if (vc.cur === 2) {                                               // the van: stop it, the men, the women free
        if (vc.s === 0) {
            // it starts ~300 m from him and goes by the streets to the ring's house (a start whose route is real: more than a line)
            let hx = HOUSE[0], hz = HOUSE[1]; if (nearestRoad(hx, hz, T4)) { hx = T4[0]; hz = T4[2]; }
            for (let k = 0; k < 8; k++) {
                const a = Math.random() * 6.28; let x = px + Math.sin(a) * 300, z = pz + Math.cos(a) * 300; if (nearestRoad(x, z, T4)) { x = T4[0]; z = T4[2]; }
                if (vc.N) npcFree(vc.N);
                vc.N = npcMake('van', x, z, [0.86, 0.86, 0.84]); vc.N.c.mission = 'vice'; npcRoute(vc.N, hx, hz);
                if (vc.N.n > 4) break;
            }
            vc.s = 1; vc.t = 0; say('vc_van');
        } else if (vc.s === 1) {
            const N = vc.N, c = N.c; if (obj(10 + vc.hits, t)) objSet(t.vc_o2a.replace('%d', vc.hits)); fx.goal.on = true; fx.goal.x = c.x; fx.goal.z = c.z; fx.goal.y = c.y; mission.target = false;
            let stop = false;
            if (drive.on) {
                const v = drive.veh, dx = v.px - c.x, dz = v.pz - c.z, d = Math.hypot(dx, dz), sp = Math.hypot(v.vx, v.vz);
                const ahead = dx * Math.sin(c.h) + dz * Math.cos(c.h), side = Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h));
                if (ahead > 2 && ahead < 9 && side < 2.6 && sp < 3) stop = true;      // (his car across its way)
                if (d < 5 && sp > 5 && vc.t - (vc.hitT || -9) > 1.2) { vc.hits++; vc.hitT = vc.t; N.v *= 0.5; E.impact(); if (vc.hits >= 3) stop = true; }
            }
            if (stop) { N.v = 0; vc.s = 2; vc.t = 0; const sx = c.x + Math.cos(c.h) * 2, sz = c.z - Math.sin(c.h) * 2; vc.A = spawnMen(2, sx, sz, [2, 4], 0); for (const A of vc.A) setHostile(A, true); }
            else { if (npcDrive(N, dt, 10) || Math.hypot(px - c.x, pz - c.z) > 700 || vc.t > 420) { end(false); return; } }   // (at the house, lost, or too long: failed)
        } else if (vc.s === 2) {
            const c = vc.N.c; mission.obj = t.vc_o2b; fx.goal.on = false;
            if (down(vc.A)) {                                         // the back opens: three women out, walking to Nadia's car
                const bx = c.x - Math.sin(c.h) * 3.2, bz = c.z - Math.cos(c.h) * 3.2;
                for (let k = 0; k < 3; k++) { const W = spawnAgent(1, 0, bx + (k - 1) * 0.8, bz, c.h + Math.PI); if (W) { W.tag = 'vcW'; W.friend = true; W.mode = 4; W.P.body = 1; partyDress(W.P, Math.random, ''); walkAgent(W, bx - Math.sin(c.h) * 20 + (k - 1), bz - Math.cos(c.h) * 20, 1.2); vc.A.push(W); } }
                vc.s = 3; vc.t = 0;
            }
        } else { mission.obj = t.vc_o2c; if (vc.t > 6) end(true); }
        return;
    }
    // the house
    if (vc.s === 0) {
        jobTarget(HOUSE[0], HOUSE[1]); mission.obj = t.vc_o3a;
        if (Math.hypot(px - HOUSE[0], pz - HOUSE[1]) < 90) {
            vc.A = spawnMen(5, HOUSE[0], HOUSE[1], [3, 2, 6, 2, 5], 120);
            const B = spawnAgent(1, 6, HOUSE[0] + 1, HOUSE[1] + 1, 0); if (B) { B.tag = 'vcMan'; B.P.hp = 220; const c = B.P.col; c[4] = 200; c[5] = 200; c[6] = 196; c[8] = 30; c[9] = 30; c[10] = 34; vc.A.push(B); }
            for (const A of vc.A) setHostile(A, true);
            vc.s = 1; vc.t = 0;
        }
    } else {
        let left = 0; for (let i = 0; i < vc.A.length; i++) { const A = vc.A[i]; if (A && A.on && A.P.hp > 0 && A.tag === 'vcMan') left++; }   // (0.47.0: counted, no new list per step)
        if (obj(100 + left, t)) objSet(t.vc_o3b.replace('%d', left)); mission.target = false; fx.goal.on = false;
        if (!left) end(true);
    }
}
// the phone's camera took a picture (src/main.js camCapture): El Mahi in it?
export function vicePhoto(ex, ey, ez, dx, dy, dz) {
    if (vc.cur !== 1 || vc.s !== 1) return false;
    const B = vc.A[0]; if (!B || !B.on) return false;
    const vx = B.x - ex, vy = B.P.y + 1.5 - ey, vz = B.z - ez, d = Math.hypot(vx, vy, vz);
    if (d > 40 || (vx * dx + vy * dy + vz * dz) / d < 0.965) return false;
    vc.s = 2; vc.t = 0; vc.msg = 'vc_m_seen';
    for (const A of vc.A.slice(1)) if (A && A.on) { A.friend = false; setHostile(A, true); }
    return true;
}
// (0.47.0) the job under way ended quietly (respawn, a New Game, another career, the phone's Cancel): its people sent away,
// it can be taken again
export function viceCancel() { if (!vc.cur) { if (jobs.kind === 'vice') jobs.kind = ''; return; } end(false); vc.msg = ''; }
// (0.47.0) New Game / another career: the arc as at the start
export function viceReset() {
    viceCancel();
    for (let i = 0; i < GO.length; i++) if (GO[i].on && GO[i].tag === 'vcGo') freeAgent(GO[i]);
    GO.length = 0; clubS = null; clubId = null; objK = -1;
    vc.met = false; vc.done = 0; vc.cur = 0; vc.s = 0; vc.t = 0; vc.day = -1; vc.msg = ''; vc.card = ''; vc.A = []; vc.hits = 0; vc.hitT = undefined; vc.club = ''; vc.ver++;
}
export function viceSave() { return { m: vc.met ? 1 : 0, d: vc.done, y: vc.day }; }
export function viceLoad(o) { if (!o) return; vc.met = !!o.m; vc.done = o.d | 0; vc.day = o.y === undefined ? -1 : o.y; vc.ver++; }
