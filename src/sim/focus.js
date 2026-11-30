// Focus (0.8.7, owner 2026-11-30): a permanent progression per playable character and the slow motion it buys.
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
// Anti-farming: civilians who hit back, his own people and the ring's fighters are no "enemies"; clean driving counts only
// moving (over 5 m/s) and needs 300 m in the minute; courier clean bonuses stop after 5; mission / race / ring bonuses are once.
//
// Levels (cumulative XP): 1 at 0 (3 s of slow motion), 2 at 500 (5 s), 3 at 1250 (7 s), 4 at 2500 (10 s). XP and levels never
// go down (death, arrest, a failed mission, another character, a new game: kept, saved apart with MyPC.save('focus')); only
// the energy, the seconds of slow motion left, is reset (full again after a death or an arrest, and on a character switch).
// No allocation per step: numbers and a fixed feed of messages.
export const LEVEL_XP = [0, 500, 1250, 2500];
export const LEVEL_SEC = [3, 5, 7, 10];
export const XP = { drive: 10, driveChal: 75, missionNoDeath: 150, missionNoFail: 100, encounter: 50, cleanKill: 30, head: 15, headStreak: 20, combatChal: 75 };
const SLOW = 0.35, REGEN = 40, MIN_SPEED = 5, MIN_DIST = 300, MAX_CLEAN_KILLS = 6, MAX_COURIER = 5;

export const focus = {
    char: 'rayan', xp: 0, level: 0, energy: LEVEL_SEC[0], on: false, scale: 1,
    feed: [], feedN: 0, ver: 0, upT: 0, upLevel: 0,                         // the HUD's messages (kind, xp), a level-up to show
    total: 0                                                                // XP given in this session (the checks)
};
const C = {};                         // per character: { xp, m: { missionId: flags }, rc: { raceId: 1 }, ft: { tier: 1 }, cc: courier bonuses }
const MF_DIED = 1, MF_FAILED = 2, MF_DONE = 4;
for (let i = 0; i < 6; i++) focus.feed.push({ kind: '', xp: 0, t: 0 });

function rec(id) { return C[id] || (C[id] = { xp: 0, m: {}, rc: {}, ft: {}, cc: 0 }); }
export function levelOf(xp) { let l = 0; while (l + 1 < LEVEL_XP.length && xp >= LEVEL_XP[l + 1]) l++; return l; }
export function focusMax() { return LEVEL_SEC[focus.level]; }
function save() { try { MyPC.save('focus', { v: 1, cur: focus.char, c: C }); } catch (e) { } }
export function loadFocus(o) {
    if (o && o.v === 1 && o.c && typeof o.c === 'object') for (const id in o.c) {
        const s = o.c[id], r = rec(id);
        r.xp = Math.max(0, +s.xp || 0); r.cc = Math.max(0, s.cc | 0);
        if (s.m && typeof s.m === 'object') for (const k in s.m) r.m[k] = s.m[k] | 0;
        if (s.rc && typeof s.rc === 'object') for (const k in s.rc) r.rc[k] = 1;
        if (s.ft && typeof s.ft === 'object') for (const k in s.ft) r.ft[k] = 1;
    }
    setCharacter(o && typeof o.cur === 'string' ? o.cur : focus.char, true);
}
// the playable character (only Rayan in the story so far): his own XP; the energy starts full
export function setCharacter(id, loading) {
    const was = focus.char; focus.char = id; const r = rec(id);
    focus.xp = r.xp; focus.level = levelOf(r.xp); focus.energy = focusMax(); stopFocus(); focus.scale = 1; focus.ver++;
    if (!loading && id !== was) save();                     // (which character is played is kept too)
}
// the one way XP is given
function award(kind, n) {
    const r = rec(focus.char), was = focus.level;
    r.xp += n; focus.xp = r.xp; focus.total += n; focus.level = levelOf(r.xp);
    const F = focus.feed[focus.feedN % focus.feed.length]; F.kind = kind; F.xp = n; F.t = 3; focus.feedN++;
    if (focus.level > was) { focus.upLevel = focus.level; focus.upT = 5; focus.energy = focusMax(); }   // a new level: full, and longer
    focus.ver++; save();
}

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
}
// death, arrest: the progression stays, the energy is full again, the encounter and the streak are over
export function focusFate() { stopFocus(); focus.scale = 1; focus.energy = focusMax(); enc.on = false; enc.n = 0; streak = 0; drv.t = drv.d = 0; chal.on = false; focus.ver++; }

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
