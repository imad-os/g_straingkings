// Character progression (0.8.8, owner 2026-11-30; it grew out of 0.8.7's Focus levels): ONE level per playable character,
// 1 to 20, from ONE pool of XP; every ability follows the level, a little more at each one:
//   Strength  maximum HP 100 -> 150, melee damage x1.00 -> x1.30
//   Stamina   sprint 20 -> 55 s, swimming 25 -> 60 s (swimming itself is not in the game yet), recovery 4 -> 8 % a second
//   Focus     slow motion 3 -> 10 s
// The XP to the next level grows with the level (CURVE: base + grow x (level - 1) ^ pow, rounded to 10; app_config can
// change it: xpBase, xpGrow, xpPow): 150 for level 2, ~600 for 6, ~1 600 for 11, ~4 100 for 20 (~37 000 in all).
//
// XP comes only from events that the game's own systems already raise (never from a per-frame score):
//   clean driving   +10 for each 60 s driven (moving, in play) without a collision; any collision restarts the minute
//                   (drive.js push / car-to-car / damageCar, a person knocked down: focusCollision)
//                   +75 for a driving challenge (a race with a medal, a courier delivery) finished without a collision
//   missions        +150 passing a mission he never died in, +100 passing one he never failed (both can add up); once per
//                   mission and character (the dedupe is saved)
//   combat          +50 winning an encounter (every enemy who turned on him down, he still standing); +30 for each enemy
//                   killed while he has not been hurt in that encounter (at most 6 a encounter)
//   precision       +15 a headshot on an enemy; +20 once a streak reaches 3 headshots in a row (a body hit or a miss ends it)
//   combat challenge +75 a fight-club win, once per fighter
//   stamina         +10 a sprint cycle: sprinting without a break from (nearly) full until the stamina is gone; +10 a swimming
//                   cycle the same way (swimStep: ready for when he can swim)
// Anti-farming: civilians who hit back, his own people and the ring's fighters are no "enemies"; clean driving counts only
// moving (over 5 m/s) and needs 300 m in the minute; courier clean bonuses stop after 5; mission / race / ring bonuses are
// once; a cycle counts only from 90 % of the stamina and once per emptying.
//
// Death or arrest (once per fate: focusFate with the fate's number): the XP toward the next level goes back to 0; the level
// and everything it gave stay (as do the fate's other costs: money, guns). A new game, another character, a failed mission:
// nothing lost. Saved apart from the story: MyPC.save('focus') (v 2; a 0.8.7 save is turned into levels).
// No allocation per step.
export const MAX_LEVEL = 20;
export const CURVE = { base: 150, grow: 60, pow: 1.45 };
export const NEXT_XP = new Int32Array(MAX_LEVEL + 1);                 // NEXT_XP[l]: the XP from level l to l + 1 (0 at the top)
export function setCurve(base, grow, pow) {
    if (base > 0) CURVE.base = +base; if (grow >= 0) CURVE.grow = +grow; if (pow > 0) CURVE.pow = +pow;
    for (let l = 1; l < MAX_LEVEL; l++) NEXT_XP[l] = Math.round((CURVE.base + CURVE.grow * Math.pow(l - 1, CURVE.pow)) / 10) * 10;
    NEXT_XP[MAX_LEVEL] = 0;
}
setCurve();
// the abilities at a level: [level 1, level 20], straight in between
export const ABIL = { hp: [200, 300], melee: [2, 2.6], sprint: [40, 110], swim: [50, 120], recov: [8, 16], focus: [6, 20] };   // (0.13.1, owner: strength, stamina and Focus x2: the base, the maximum and every step)
export function abilityAt(k, level) { const A = ABIL[k], t = (Math.max(1, Math.min(MAX_LEVEL, level)) - 1) / (MAX_LEVEL - 1), v = A[0] + (A[1] - A[0]) * t; return k === 'hp' ? Math.round(v) : v; }
// what the rest of the game reads (written when the level changes): hp, melee (x), sprint / swim (s), recov (% a second), focus (s)
export const stats = { hp: 200, melee: 2, sprint: 40, swim: 50, recov: 8, focus: 6, hpGain: 0 };
export const XP = { drive: 10, driveChal: 75, missionNoDeath: 150, missionNoFail: 100, encounter: 50, cleanKill: 30, head: 15, headStreak: 20, combatChal: 75, sprint: 10, swim: 10 };
const SLOW = 0.35, REGEN = 40, MIN_SPEED = 5, MIN_DIST = 300, MAX_CLEAN_KILLS = 6, MAX_COURIER = 5;

export const focus = {
    char: 'rayan', level: 1, xp: 0, energy: 3, on: false, scale: 1,      // level 1-20, xp toward the next one
    feed: [], feedN: 0, ver: 0, upT: 0, upLevel: 0,                         // the HUD's messages (kind, xp), a level-up to show
    total: 0, lost: 0                                                       // XP given in this session; XP lost at the last fate (the checks)
};
const C = {};                         // per character: { lvl, xp, tot, m: { missionId: flags }, rc: { raceId: 1 }, ft: { tier: 1 }, cc: courier bonuses }
const MF_DIED = 1, MF_FAILED = 2, MF_DONE = 4;
for (let i = 0; i < 6; i++) focus.feed.push({ kind: '', xp: 0, t: 0 });

function rec(id) { return C[id] || (C[id] = { lvl: 1, xp: 0, tot: 0, m: {}, rc: {}, ft: {}, cc: 0 }); }
export function focusMax() { return stats.focus; }
function applyLevel() {
    const L = focus.level, was = stats.hp;
    stats.hp = abilityAt('hp', L); stats.melee = abilityAt('melee', L); stats.sprint = abilityAt('sprint', L); stats.swim = abilityAt('swim', L);
    stats.recov = abilityAt('recov', L); stats.focus = abilityAt('focus', L);
    stam.max = stats.sprint; swim.max = stats.swim;
    return stats.hp - was;
}
function save() { dirty = false; saveT = 0; try { MyPC.save('focus', { v: 2, cur: focus.char, c: C }); } catch (e) { } }
// (0.47.0) the small XP gains (driving, a headshot, sprinting...) saved at most every 10 s, not at each one; a level, a mission,
// a job's bonus at once; focusFlush: now (the game's quit / pause save)
let dirty = false, saveT = 0;
export function focusFlush() { if (dirty) save(); }
export function loadFocus(o) {
    if (o && (o.v === 1 || o.v === 2) && o.c && typeof o.c === 'object') for (const id in o.c) {
        const s = o.c[id], r = rec(id);
        if (o.v === 1) { r.lvl = 1; r.xp = 0; r.tot = 0; gain(r, Math.max(0, +s.xp || 0)); }          // (0.8.7: one total, turned into levels)
        else { r.lvl = Math.max(1, Math.min(MAX_LEVEL, s.lvl | 0)); r.xp = r.lvl >= MAX_LEVEL ? 0 : Math.max(0, Math.min(NEXT_XP[r.lvl] - 1, s.xp | 0)); r.tot = Math.max(0, s.tot | 0); }
        r.cc = Math.max(0, s.cc | 0);
        if (s.m && typeof s.m === 'object') for (const k in s.m) r.m[k] = s.m[k] | 0;
        if (s.rc && typeof s.rc === 'object') for (const k in s.rc) r.rc[k] = 1;
        if (s.ft && typeof s.ft === 'object') for (const k in s.ft) r.ft[k] = 1;
    }
    setCharacter(o && typeof o.cur === 'string' ? o.cur : focus.char, true);
}
// the playable character (only Rayan in the story so far): his own level and XP; the energy and the stamina start full
export function setCharacter(id, loading) {
    const was = focus.char; focus.char = id; const r = rec(id);
    focus.level = r.lvl; focus.xp = r.xp; applyLevel(); stats.hpGain = 0;
    focus.energy = focusMax(); stam.v = stam.max; stam.tired = false; swim.v = swim.max; stopFocus(); focus.scale = 1; focus.ver++;
    if (!loading && id !== was) save();                     // (which character is played is kept too)
}
// XP into a record: level after level while it reaches the next (nothing is kept past level 20)
function gain(r, n) {
    r.tot += n; r.xp += n; let up = 0;
    while (r.lvl < MAX_LEVEL && r.xp >= NEXT_XP[r.lvl]) { r.xp -= NEXT_XP[r.lvl]; r.lvl++; up++; }
    if (r.lvl >= MAX_LEVEL) r.xp = 0;
    return up;
}
// the one way XP is given
function award(kind, n) {
    const r = rec(focus.char), up = gain(r, n);
    focus.level = r.lvl; focus.xp = r.xp; focus.total += n;
    const F = focus.feed[focus.feedN % focus.feed.length]; F.kind = kind; F.xp = n; F.t = 3; focus.feedN++;
    if (up) {                                                // a new level: its gains at once, his health up by the new HP, all full
        stats.hpGain += applyLevel(); focus.upLevel = focus.level; focus.upT = 5; focus.energy = focusMax(); stam.v = stam.max; stam.tired = false;
    }
    focus.ver++;
    if (up || kind === 'mission' || kind === 'driveChal' || kind === 'combatChal' || kind === 'debug') save(); else dirty = true;   // (0.47.0: batched: see focusFlush)
}
// the next level's XP (0 at level 20) and what one more level gives
export function nextXP() { return NEXT_XP[focus.level]; }

// ---------------------------------------------------------------- slow motion
// the button (R3 on a controller, Play / Pause on the remote): on, or off again early
export function toggleFocus() {
    if (focus.on) { stopFocus(); return true; }
    if (focus.energy < 0.5) return false;
    focus.on = true; focus.ver++; return true;
}
export function stopFocus() { if (focus.on) { focus.on = false; focus.ver++; } }
// each fixed step (dt: game time; the energy runs in real time, dt / scale); allowed: in play, not in a menu or a cutscene
export function focusStep(dt, allowed) {
    const real = dt / focus.scale;
    if (focus.on && !allowed) stopFocus();
    if (focus.on) { focus.energy -= real; if (focus.energy <= 0) { focus.energy = 0; stopFocus(); } }
    else if (focus.energy < focusMax()) focus.energy = Math.min(focusMax(), focus.energy + real * focusMax() / REGEN);
    const want = focus.on ? SLOW : 1;
    focus.scale += (want - focus.scale) * Math.min(1, real * 8);
    if (Math.abs(focus.scale - want) < 0.005) focus.scale = want;
    for (let i = 0; i < focus.feed.length; i++) if (focus.feed[i].t > 0) focus.feed[i].t -= real;
    if (focus.upT > 0) focus.upT -= real;
    if (dirty && (saveT += real) >= 10) save();   // (0.47.0)
}
// death, arrest (once per fate: n is the fate's own number, so a second call for the same fate does nothing): the XP toward
// the next level is lost, the level stays; the energy and the stamina are full again, the encounter and the streak are over
let fateSeen = -1;
export function focusFate(n) {
    stopFocus(); focus.scale = 1; enc.on = false; enc.n = 0; streak = 0; drv.t = drv.d = 0; chal.on = false;
    if (n !== undefined) {
        if (n === fateSeen) return; fateSeen = n;
        const r = rec(focus.char); focus.lost = r.xp; r.xp = 0; focus.xp = 0; save();
    }
    focus.energy = focusMax(); stam.v = stam.max; stam.tired = false; stam.run = 0; focus.ver++;
}

// ---------------------------------------------------------------- stamina: sprint (and swimming, when it comes)
// v: seconds of it left (max = the level's), run: how long without a break, tired: emptied, back at 25 % before it runs again
const stam = { v: 20, max: 20, run: 0, tired: false, from: 0 };
const swim = { v: 25, max: 25, run: 0, tired: false, from: 0 };
export const stamina = stam;
function cycle(S, dt, on, kind) {
    if (S.tired && S.v >= S.max * 0.25) S.tired = false;
    const go = on && !S.tired && S.v > 0;
    if (go) {
        if (S.run === 0) S.from = S.v / S.max;                     // (where this run started)
        S.run += dt; S.v -= dt;
        if (S.v <= 0) {
            S.v = 0; S.tired = true;
            if (S.from >= 0.9 && S.run >= S.max * 0.85) award(kind, XP[kind]);   // a whole cycle: once, then it must refill
            S.run = 0;
        }
    } else {
        S.run = 0;
        if (S.v < S.max) S.v = Math.min(S.max, S.v + dt * S.max * stats.recov / 100);
    }
    return go;
}
// each fixed step on foot: he wants to sprint (the button and the stick pushed); true = he may (false: out of breath)
export function sprintStep(dt, want) { return cycle(stam, dt, want, 'sprint'); }
// swimming (not in the game yet): the same cycle with its own duration
export function swimStep(dt, swimming) { return cycle(swim, dt, swimming, 'swim'); }

// ---------------------------------------------------------------- clean driving
const drv = { t: 0, d: 0 };                      // clean seconds and metres since the last collision (or the last bonus)
const chal = { on: false, clean: true };         // a driving challenge under way
// each fixed step at the wheel (in play): speed in m/s
export function focusDrive(dt, speed) {
    if (speed < MIN_SPEED) return;
    drv.t += dt; drv.d += speed * dt;
    if (drv.t >= 60) { const ok = drv.d >= MIN_DIST; drv.t -= 60; drv.d = 0; if (ok) award('drive', XP.drive); }
}
// a collision (a wall, a car, a person, damage): the clean minute starts again, the challenge is no longer clean
export function focusCollision() { drv.t = 0; drv.d = 0; chal.clean = false; }
export function focusLeftCar() { drv.t = 0; drv.d = 0; }
export function challengeStart() { chal.on = true; chal.clean = true; }
// a job's end (src/sim/jobs.js end): kind, how it ended, the race's id / the fighter's tier
export function focusJobEnd(kind, msg, id) {
    const r = rec(focus.char);
    if (kind === 'race' || kind === 'courier') {
        const won = kind === 'race' ? /^medal/.test(msg) : msg === 'delivered', clean = chal.on && chal.clean;
        chal.on = false;
        if (!won || !clean) return;
        if (kind === 'race') { if (r.rc[id]) return; r.rc[id] = 1; }
        else { if (r.cc >= MAX_COURIER) return; r.cc++; }
        award('driveChal', XP.driveChal);
    } else if (kind === 'fight' && (msg === 'ringWin' || msg === 'ringChamp')) {
        if (r.ft[id]) return; r.ft[id] = 1;
        award('combatChal', XP.combatChal);
    }
}

// ---------------------------------------------------------------- missions
// failed: why ('down' = he died); passed: its id. Each mission rewards once per character.
export function focusMissionFail(id, why) {
    const r = rec(focus.char); r.m[id] = (r.m[id] | 0) | (why === 'down' ? MF_DIED | MF_FAILED : MF_FAILED); save();
}
export function focusMissionPass(id) {
    const r = rec(focus.char), f = r.m[id] | 0; if (f & MF_DONE) return;
    r.m[id] = f | MF_DONE;
    let n = 0; if (!(f & MF_DIED)) n += XP.missionNoDeath; if (!(f & MF_FAILED)) n += XP.missionNoFail;
    if (n) award('mission', n); else save();
}

// ---------------------------------------------------------------- combat: encounters, kills, headshots
// an encounter: from the first enemy turning on him until every one of them is down (a win) or gone; enemies are agents
// (src/sim/agents.js) that are not his people, not in the ring and not a civilian who hit back
const enc = { on: false, n: 0, list: [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null], hurt: false, kills: 0, bonus: 0 };
function isEnemy(A) { return !A.friend && !A.ring && !A.civ; }
export function encHostile(A) {
    if (!isEnemy(A)) return;
    if (!enc.on) { enc.on = true; enc.n = 0; enc.hurt = false; enc.kills = 0; enc.bonus = 0; }
    for (let i = 0; i < enc.n; i++) if (enc.list[i] === A) return;
    if (enc.n < enc.list.length) enc.list[enc.n++] = A;
}
export function encPlayerHurt() { if (enc.on) enc.hurt = true; }
function member(A) { for (let i = 0; i < enc.n; i++) if (enc.list[i] === A) return i; return -1; }
export function encDeath(A) {
    if (!enc.on || member(A) < 0) return;
    enc.kills++;
    if (!enc.hurt && enc.bonus < MAX_CLEAN_KILLS) { enc.bonus++; award('cleanKill', XP.cleanKill); }
    encCheck();
}
export function encGone(A) {                     // freed from the pool alive (far away, the wanted level lost): out of it
    const i = member(A); if (!enc.on || i < 0) return;
    if (A.P && A.P.hp > 0) { enc.list[i] = enc.list[--enc.n]; enc.list[enc.n] = null; }
    encCheck();
}
function encCheck() {
    for (let i = 0; i < enc.n; i++) { const A = enc.list[i]; if (A.on && A.P.hp > 0) return; }
    const won = enc.kills > 0;
    enc.on = false; for (let i = 0; i < enc.n; i++) enc.list[i] = null; enc.n = 0;
    if (won) award('encounter', XP.encounter);
}
let streak = 0;
// a shot fired by him (src/sim/combat.js shoot): head = it struck an enemy's head; hit = it struck an enemy at all
export function focusShot(head, hit) {
    if (!head) { if (hit || streak) streak = 0; return; }
    streak++;
    award('head', XP.head);
    if (streak === 3) award('headStreak', XP.headStreak);
}
export function isEnemyP(P) { return !!(P && P.agent && P.agent.on && isEnemy(P.agent) && P.hp > 0); }
// the checks (tests/focus.mjs)
export function focusDebug() { return { enc: enc.on, encN: enc.n, kills: enc.kills, hurt: enc.hurt, streak, drvT: drv.t, drvD: drv.d, chal: chal.on, clean: chal.clean, rec: rec(focus.char) }; }
// the checks only (tests/character.mjs, through SK.F): XP as if earned, a level set directly
export function debugAward(n) { award('debug', n); }
export function debugLevel(l) { const r = rec(focus.char); r.lvl = Math.max(1, Math.min(MAX_LEVEL, l)); r.xp = 0; focus.level = r.lvl; focus.xp = 0; applyLevel(); focus.ver++; }
