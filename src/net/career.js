// Careers together (0.69.0, docs/MULTIPLAYER_PLAN.md phase 5). The host's world counts: his police calls and cases, his story
// missions are the team's. His device runs them; the guest's device gets a copy of his call (cop.call with mate: true, so the call
// card, the GPS and the wheel work as for one of his own), sees the suspects drawn from the host's messages (src/net/foes.js, their
// state with them), and sends his orders on them ('O': the host's device does what the order does, src/sim/cop.js mateOrder). When a
// call or a mission ends well, the guest gets his own share ('P'): the pay and XP of a call (the pay only on his own shift), the pay,
// reputation and XP of a mission, as an assist (the host's story moves on, the guest's own story stays where it is). Shifts, salary,
// gigs, side jobs, businesses and shopping stay each player's own. Also here: giving money or a weapon face to face (an offer, his
// yes, then given), the quick lines and a spot marked on the map. The world's side (toasts, the GPS, the money's book) comes from
// src/main.js through teamInit. Nothing here allocates per frame (the messages' arrays are kept and reused).
import { link, send } from './link.js';
import { GH, SUS, mateFoe } from './foes.js';
import { cop, CMDS, mateOrder, acceptCall, dropCall } from '../sim/cop.js';
import { career, isPolice, addXp } from '../sim/career.js';
import { story } from '../sim/missions.js';
import { game } from '../sim/state.js';
import { arms, WEAPONS } from '../sim/combat.js';

export const CK = ['rob', 'fight', 'snatch', 'vandal', 'stolen', 'sus', 'armed', 'case'];   // a call's kind, as its index
const PH = ['', 'stop', 'cuff', 'run', 'shoot', 'drive', 'faint', 'book', 'scene'];          // what the scene asks now (cop.js phaseOf)
const RES = ['', 'done', 'failed', 'gone', 'missed', 'late', 'declined'];                    // how his call ended
export const LINES = 6;                                                                       // the quick lines (t.co_l0 ...)
export const team = {
    cT: 0, cK: -1, cKey: '', cRes: '',      // (host) the call last sent: when, its kind, what it said; how it ended
    qT: 0, qI: -2, qX: 0, qZ: 0,            // (host) the mission last sent: when, which, its target
    xp: 0, on: false,                       // (host) the XP of the mission under way (storyHooks.xp), and whether one is under way
    mI: -1, mX: 0, mZ: 0, mOn: false,       // (guest) the host's mission: which, its target
    oT: 0, G: null,                         // (guest) my last order: when; the suspect my quick order is for
    n: 0, give: null, got: null, took: -1,  // the gifts: my offer (n, kind, val, ammo, t), his offer to me, the one I said yes to
    lineT: 0, pingT: 0, ping: { x: 0, z: 0, t: 0 }
};
let E = null;
// env: toast(s, ms), say(key) a message key's text, name() the friend's name, pin(id, name, x, z), unpin(id), street(x, z),
// money(n, why), banner(head, title, sub), sound(id), here() the friend is in my town, near() how far he is (m), me() [x, z]
export function teamInit(env) { E = env; }
const nm = () => E.name();

// ---------------------------------------------------------------- the host
const MC = ['C', -1, 0, 0, 0, 0, 0, 0, 0, -1, 0], MQ = ['Q', -1, 0, 0, 0], MP = ['P', 0, 0, 0, 0, -1, -1];
function booked(C) { const o = C.out && C.out['']; let n = o ? o[1] : 0; for (const A of C.sus) if (A.sus && A.sus.st === 'booked') n++; return n; }
function phase(C) { const i = PH.indexOf(C.phase || ''); return i < 0 ? 8 : i; }
// (coopTick, the host, 15 a second) my call and my mission, for his copy of them
export function teamHost(now, idx, tx, tz, target) {
    if (!E.here() || !isPolice() && !story.cur && team.qI < 0) { if (!E.here()) { team.cK = -1; team.qI = -2; } return; }
    const C = isPolice() ? cop.call : null;
    if (C && !C.mate) {
        const k = CK.indexOf(C.kind); if (k < 0) return;
        const key = k + '|' + C.st + '|' + Math.ceil(C.t) + '|' + cop.ver + '|' + (C.st === 0 ? 0 : Math.round(C.x) + ',' + Math.round(C.z));
        if ((key !== team.cKey && now - team.cT > 150) || now - team.cT > 1500) {
            team.cKey = key; team.cT = now; team.cK = k;
            MC[1] = k; MC[2] = Math.round(C.x * 10) / 10; MC[3] = Math.round(C.z * 10) / 10; MC[4] = C.st; MC[5] = Math.max(0, Math.min(1e6, Math.ceil(C.t))); MC[6] = phase(C);
            MC[7] = Math.min(99, C.all | 0); MC[8] = Math.min(99, booked(C)); MC[9] = C.kind === 'case' ? Math.min(99, story.idx) : -1; MC[10] = 0;
            send(MC);
        }
    } else if (team.cK >= 0) { team.cK = -1; team.cKey = ''; MC[1] = -1; MC[10] = Math.max(0, RES.indexOf(cop.lastRes || '')); send(MC); }
    // the mission: which one, its target (10 m steps), every second
    const i = story.cur ? Math.min(99, idx) : -1, x = Math.round(tx / 10) * 10, z = Math.round(tz / 10) * 10, tg = story.cur && target ? 1 : 0;
    if (i !== team.qI || (i >= 0 && (now - team.qT > 1000 && (x !== team.qX || z !== team.qZ || tg !== MQ[4])))) {
        team.qI = i; team.qT = now; team.qX = x; team.qZ = z;
        MQ[1] = i; MQ[2] = x; MQ[3] = z; MQ[4] = tg; send(MQ);
    }
}
// a mission's XP while it runs (src/main.js storyHooks.xp), counted for his share
export function teamXp(n) { if (story.cur) team.xp += n; }
export function teamMission(on) { if (on && !team.on) team.xp = 0; team.on = on; }
// his share: kind 1 a call done (pay on a shift, XP), 2 a mission passed (pay, XP, rep), 3 a mission failed
export function teamPay(kind, pay, xp, rep, idx, ck) {
    if (!link.on || !link.host || !E.here()) return;
    MP[1] = kind; MP[2] = Math.max(0, Math.min(1e6, Math.round(pay))); MP[3] = Math.max(0, Math.min(1e5, Math.round(xp))); MP[4] = Math.max(-1e4, Math.min(1e4, Math.round(rep)));
    MP[5] = Math.max(-1, Math.min(99, idx | 0)); MP[6] = Math.max(-1, Math.min(7, ck | 0)); send(MP);
}
// his device: he takes my call
export function onAccept() { if (acceptCall()) E.toast(E.say('co_took').replace('%s', nm()), 3500); }
// his order on one of my suspects: done here, what it did back to him
const MR = ['R', '', 0, 0, 0];
export function onOrder(m) {
    const id = CMDS[m[1] | 0]; let A = m[2] > 0 ? mateFoe(m[2] | 0) : null; if (!id) return;
    if (A && Math.hypot(A.x - m[5], A.z - m[6]) > 4) A = null;   // (0.70.1: not where he saw it: that one went and another took its place)
    const r = mateOrder(id, A, m[3], m[4]);
    MR[1] = r[0] || ''; MR[2] = r[1]; MR[3] = r[2]; MR[4] = r[3]; send(MR);
    if (r[2]) E.toast(E.say('co_arrested').replace('%s', nm()), 3000);
}

// ---------------------------------------------------------------- the guest
// the host's call: my copy of it (the call card, the GPS); he runs the scene
export function onCall(m) {
    if (!isPolice()) return;
    if (m[1] < 0) {
        const C = cop.call;
        if (C && C.mate) { cop.call = null; cop.ver++; E.unpin('call'); const r = RES[m[10] | 0]; if (r && r !== 'done' && r !== 'gone' && E.say('cl_' + r) !== 'cl_' + r) E.toast(E.say('cl_' + r), 3500); }
        return;
    }
    let C = cop.call;
    if (C && !C.mate) dropCall();
    if (!C || !C.mate) { C = cop.call = { mate: true, kind: '', x: 0, z: 0, h: 0, st: -1, t: 0, sus: [], out: {}, all: 0, nb: 0, idx: -1, street: '', dist: 0, met: true, car: null, farT: 0, phase: '', vic: null, N: null, tr: false }; }
    const kind = CK[m[1] | 0], moved = Math.abs(C.x - m[2]) + Math.abs(C.z - m[3]) > 20, st = m[4] | 0, was = C.st;
    C.kind = kind; C.x = m[2]; C.z = m[3]; C.t = m[5]; C.phase = PH[m[6] | 0] === 'scene' ? '' : PH[m[6] | 0]; C.all = m[7] | 0; C.nb = m[8] | 0; C.idx = m[9] | 0;
    if (was !== st || moved || !C.street) C.street = E.street(C.x, C.z);
    C.st = st; cop.ver++;
    if (was < 0 && st === 0) { E.toast(E.say('co_call').replace('%s', nm()).replace('%k', E.say('ck_' + kind)), 4000); E.sound('ok'); }
    if (st >= 1 && (was < 1 || moved)) E.pin('call', E.say('ck_' + kind) + (C.street ? '  ·  ' + C.street : ''), C.x, C.z);
}
// the order the A button gives near one of his suspects (as cop.js quickOrder): '' none; team.G: the one it is for
const Q_ARR = { 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 };
export function mateQuick(px, pz, h) {
    team.G = null; const C = cop.call; if (!C || !C.mate || C.st === 0) return '';
    let best = '', bs = 1e9; const hx = Math.sin(h), hz = Math.cos(h);
    for (let i = 0; i < GH.length; i++) {
        const G = GH[i]; if (!G || !G.id || !G.P.on || G.dead || !G.sus) continue;
        const dx = G.x - px, dz = G.z - pz, d = Math.sqrt(dx * dx + dz * dz); if (d >= 6) continue;
        let id = '';
        if (d < 3.4 && Q_ARR[G.sus]) id = 'arrest'; else if (G.sus === 1 || G.sus === 2) id = 'hands';
        if (!id) continue;
        const s = d - (d > 0.3 ? (dx * hx + dz * hz) / d : 1) * 0.8 - (id === 'arrest' ? 3 : 0);
        if (s < bs) { bs = s; best = id; team.G = G; }
    }
    return best;
}
// an order of mine on his call (the wheel, or A): to the suspect shown, else the nearest in reach; '' sent, else a message key
const MO = ['O', 0, 0, 0, 0, 0, 0], RNG = { stop: 24, hands: 16, down: 16, letgo: 7, cuff: 4, search: 4, arrest: 4, send: 8 };
export function mateCommand(id, G, px, pz) {
    const C = cop.call; if (!C || !C.mate) return 'c_noCall';
    if (id === 'accept') { if (C.st !== 0) return 'c_already'; send(['A']); return 'c_accepted'; }
    if (C.st === 0) return 'c_noCall';
    const k = CMDS.indexOf(id); if (k < 0) return '';
    const now = performance.now(); if (now - team.oT < 300) return ''; team.oT = now;
    let T = G && G.id && G.P.on && G.sus ? G : null;
    if (!T && id !== 'send') {
        let bd = RNG[id] || 4; bd *= bd;
        for (let i = 0; i < GH.length; i++) { const Q = GH[i]; if (!Q || !Q.id || !Q.P.on || Q.dead || !Q.sus || Q.sus >= 13) continue; const q = (Q.x - px) ** 2 + (Q.z - pz) ** 2; if (q < bd) { bd = q; T = Q; } }
        if (!T) return id === 'stop' || id === 'hands' || id === 'down' ? 'c_noOne' : 'c_noSuspect';
    }
    MO[1] = k; MO[2] = T ? T.id : 0; MO[3] = Math.round(px * 10) / 10; MO[4] = Math.round(pz * 10) / 10; MO[5] = T ? Math.round(T.x * 10) / 10 : 0; MO[6] = T ? Math.round(T.z * 10) / 10 : 0; send(MO);   // (0.70.1: where he saw it)
    return '';
}
// what my order did, from his device
export function onReply(m) {
    const key = m[1]; if (!key) return;
    let s = E.say(key); if (key === 'c_found') s = s.replace('%f', E.found(m[4] | 0));
    E.toast(s.replace('%d', ''), 2600);
    if (m[2] > 0 && isPolice()) addXp(m[2] | 0);
    if (m[3] && isPolice()) { career.st.arr++; career.ver++; }
}
// my share of his call or mission
export function onPay(m) {
    const kind = m[1] | 0, pay = m[2], xp = m[3] | 0, rep = m[4] | 0;
    if (kind === 3) { E.toast(E.say('co_mFail').replace('%s', nm()), 4000); return; }
    let up = false;
    if (kind === 1) {
        if (!isPolice()) return;
        const p = career.shift ? pay : 0; if (p > 0) E.money(p, 'police');
        if (xp > 0) up = addXp(xp);
        const ck = CK[m[6] | 0] || 'rob';
        E.banner(E.say('co_assist'), E.say('ck_' + ck), (p ? E.say('cl_done') : E.say('cl_doneOff')).replace('%d', p).replace('%x', xp) + (up ? E.up() : ''));
        return;
    }
    if (pay > 0) E.money(pay, 'mission');
    if (rep) game.rep = (game.rep || 0) + rep;
    if (isPolice() && xp > 0) up = addXp(xp);
    E.banner(E.say('co_assist'), E.title(m[5] | 0), (pay > 0 ? '+' + pay + ' DH' : '') + (isPolice() && xp > 0 ? (pay > 0 ? '   ·   ' : '') + '+' + xp + ' XP' : '') + (up ? E.up() : ''));
    E.save();
}
// his story mission: me as backup (its target on my GPS and a line on the screen; my own story waits)
export function onStory(m) {
    const i = m[1] | 0;
    if (i < 0) { if (team.mOn) { team.mOn = false; team.mI = -1; E.unpin('mate'); E.backup(''); } return; }
    if (!team.mOn || i !== team.mI) { team.mOn = true; team.mI = i; E.backup(E.title(i)); E.toast(E.say('co_mStart').replace('%s', nm()).replace('%m', E.title(i)), 4000); }
    const tg = m[4] === 1, moved = Math.abs(m[2] - team.mX) + Math.abs(m[3] - team.mZ) > 25;
    if (tg && (moved || !E.pinned('mate'))) { team.mX = m[2]; team.mZ = m[3]; E.pin('mate', E.title(i), m[2], m[3]); }
    else if (!tg && E.pinned('mate')) E.unpin('mate');
}
// the link closed: nothing of his left here
export function teamOff() {
    const C = cop.call; if (C && C.mate) { cop.call = null; cop.ver++; E.unpin('call'); }
    if (team.mOn) { team.mOn = false; team.mI = -1; E.unpin('mate'); E.backup(''); }
    team.cK = -1; team.cKey = ''; team.qI = -2; team.give = team.got = null; team.took = -1; team.G = null; team.ping.t = 0; cop.team = false;
}

// ---------------------------------------------------------------- gifts face to face
const GIVE_D = 5, GIVE_T = 25000;
// what I can give him now ('' yes, else a message key)
export function giveWhy(kind, val) {
    if (!link.on || !E.here()) return 'co_gNoFriend';
    if (E.near() > GIVE_D) return 'co_gFar';
    if (team.give && performance.now() - team.give.t < GIVE_T) return 'co_gWait';
    if (kind === 1) return game.money >= val ? '' : 'co_gNoMoney';
    const w = arms.cur; return w > 0 && arms.have[w] ? '' : 'co_gNoWeapon';
}
export function giveOffer(kind, val) {
    const why = giveWhy(kind, val); if (why) { E.toast(E.say(why).replace('%s', nm()), 3000); return false; }
    const w = arms.cur, W = WEAPONS[w], ammo = kind === 2 && !W.melee ? Math.min(1e4, (arms.mag[w] | 0) + (arms.ammo[w] | 0)) : 0, v = kind === 1 ? Math.floor(val) : w;
    team.give = { n: ++team.n, kind, val: v, ammo, t: performance.now() };
    send(['G', team.give.n, kind, v, ammo]);
    E.toast(E.say('co_gOffered').replace('%s', nm()), 3000);
    return true;
}
export function giveText(kind, val, ammo) { return kind === 1 ? val + ' DH' : E.weapon(val) + (ammo > 0 ? ' (' + ammo + ')' : ''); }
// his offer: shown until I take it (A beside him) or it runs out
export function onOffer(m) {
    team.got = { n: m[1], kind: m[2], val: m[3] | 0, ammo: m[4] | 0, t: performance.now() };
    E.toast(E.say('co_gOffer').replace('%s', nm()).replace('%g', giveText(team.got.kind, team.got.val, team.got.ammo)), 5000); E.sound('ok');
}
export function offerOpen() { const g = team.got; if (!g) return false; if (performance.now() - g.t > GIVE_T || !E.here()) { team.got = null; return false; } return E.near() <= GIVE_D + 1; }
export function offerTake() {
    if (!offerOpen()) return false;
    const g = team.got; team.got = null; team.took = g.n; send(['g', g.n, 1]); return true;
}
// my offer answered: given (taken from mine first, then sent), or not
export function onAnswer(m) {
    const g = team.give; if (!g || g.n !== m[1]) return; team.give = null;
    if (m[2] !== 1) { E.toast(E.say('co_gNo').replace('%s', nm()), 3000); return; }
    if (g.kind === 1) { if (game.money < g.val) { E.toast(E.say('co_gNoMoney'), 3000); return; } E.money(-g.val, 'gift'); }
    else {
        const w = g.val; if (!arms.have[w]) { E.toast(E.say('co_gNoWeapon'), 3000); return; }
        const W = WEAPONS[w]; g.ammo = W && !W.melee ? Math.min(1e4, (arms.mag[w] | 0) + (arms.ammo[w] | 0)) : 0;   // (0.70.1: the ammo he has now, not when he offered)
        arms.have[w] = false; arms.mag[w] = 0; arms.ammo[w] = 0; if (arms.cur === w) arms.cur = 0;
    }
    send(['J', g.n, g.kind, g.val, g.ammo]);
    E.toast(E.say('co_gGave').replace('%s', nm()).replace('%g', giveText(g.kind, g.val, g.ammo)), 3500); E.save();
}
// given: mine now (only the one I said yes to)
export function onGiven(m) {
    if (m[1] !== team.took) return; team.took = -1;
    if (m[2] === 1) E.money(Math.floor(m[3]), 'gift');
    else { const w = m[3] | 0, W = WEAPONS[w]; if (!W) return; arms.have[w] = true; if (!W.melee) arms.ammo[w] = Math.min(9999, (arms.ammo[w] | 0) + (m[4] | 0)); }
    E.toast(E.say('co_gGot').replace('%s', nm()).replace('%g', giveText(m[2], m[3] | 0, m[4] | 0)), 3500); E.sound('ok'); E.save();
}

// ---------------------------------------------------------------- quick lines, a spot on the map
export function sayLine(i) {
    const now = performance.now(); if (!link.on || now - team.lineT < 800 || i < 0 || i >= LINES) return false;
    team.lineT = now; send(['Y', i]); E.toast(E.say('co_you') + ': ' + E.say('co_l' + i), 2500); return true;
}
export function onLine(i) { if (i >= LINES) return; E.toast(nm() + ': ' + E.say('co_l' + i), 4000); E.sound('ok'); }
export function sendPing(x, z) {
    const now = performance.now(); if (!link.on || now - team.pingT < 1500) return false;
    team.pingT = now; send(['Z', Math.round(x * 10) / 10, Math.round(z * 10) / 10]); E.toast(E.say('co_pinged').replace('%s', nm()), 2500); return true;
}
export function onPing(x, z) {
    const P = team.ping; P.x = x; P.z = z; P.t = 60;
    const M = E.me(), d = Math.round(Math.hypot(x - M[0], z - M[1]) / 10) * 10;
    E.toast(E.say('co_ping').replace('%s', nm()).replace('%d', d), 4000); E.sound('ok');
    if (d > 40) E.pin('ping', E.say('co_spot').replace('%s', nm()), x, z, true);
}
export function teamStep(dt) { if (team.ping.t > 0) team.ping.t = Math.max(0, team.ping.t - dt); }
