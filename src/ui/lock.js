// (0.34.0) Breaking into a car (src/sim/locks.js), on the screen. Two games, built once, redrawn only when they change.
//  pick: (a traditional key lock, 2-4 pins) the left stick (◀ ▶) sets the pick's angle; pull the right stick down (▲, ZR or A) to
//        turn the cylinder. Near the right angle it turns further; forced where it will not go, the pick bends and breaks.
//        0.38.0: each pin has its own indicator (waiting / the one being picked / set), its LED goes amber when the pick is
//        near the right place and green, with a tick, when it is there. All pins set: the door opens.
//  hack: (a modern electronic lock, from WAiNK) a code of arrows shows for a moment, then he enters it: the D-pad, the arrows
//        or flicks of a stick. Through the last code the doors open.
// done: 1 opened, -1 failed (the alarm), -2 stepped away. B / Back steps away.
import { btnText } from '../controls.js';
export const lock = { open: false, mode: '', tier: 1, done: 0, ang: 90, sweet: 90, tol: 12, pins: 2, picks0: 3, ticks: 0, k: 0, turn: 0, stress: 0, picks: 3,
    hl: false, hr: false, ht: false, armed: false, zone: 0, code: [], round: 0, rounds: 2, at: 0, show: 0, left: 0, strikes: 0, flick: false };
const DIRS = ['up', 'right', 'down', 'left'], GLYPH = { up: '▲', right: '▶', down: '▼', left: '◀' };
let E = null, root = null, elTitle, elSub, elHint, elState, pickBox, hackBox, elPick, elCyl, elPins, elPicks, elCode, elBar, rnd = Math.random;
const PINC = [];                                  // (the class last written to each pin: nothing is rewritten that did not change)
const BARX = []; for (let i = 0; i <= 100; i++) BARX.push('scaleX(' + i / 100 + ')');   // (0.47.0: the hack's time bar in 100 steps, the strings made once)
let barQ = -1;
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
export function lockSetup(env) { E = env; }   // { t(): the strings, sound(kind), end(done, mode) }
function build() {
    root = el('div', 'sf lk', null, document.body); root.id = 'lk';
    elTitle = el('div', 'sf-t', '', root); elSub = el('div', 'lk-sub', '', root);
    pickBox = el('div', 'lk-pickbox', null, root);
    const face = el('div', 'lk-face', null, pickBox); elCyl = el('div', 'lk-cyl', null, face); el('i', 'lk-slot', null, elCyl); el('i', 'lk-wrench', null, elCyl);
    elPick = el('div', 'lk-pick', null, face);
    elPins = el('div', 'lk-pins', null, root); elPicks = el('div', 'lk-picks', null, root);
    hackBox = el('div', 'lk-hack', null, root); elCode = el('div', 'lk-code', null, hackBox); const bar = el('div', 'lk-bar', null, hackBox); elBar = el('i', null, null, bar);
    elState = el('div', 'sf-wrong', '', root);
    elHint = el('div', 'sf-hint', '', root);
}
function open(mode, tier, name) {
    if (!root) build();
    lock.open = true; lock.mode = mode; lock.tier = tier; lock.done = 0; lock.hl = lock.hr = lock.ht = false; lock.armed = false;
    const t = E.t(); elSub.textContent = name || ''; elState.textContent = '';
    elTitle.textContent = mode === 'pick' ? t.lk_pick : t.lk_hack; elHint.textContent = mode === 'pick' ? btnText(t.lk_pickHint) : t.lk_hackHint;
    pickBox.style.display = elPins.style.display = elPicks.style.display = mode === 'pick' ? '' : 'none'; hackBox.style.display = mode === 'hack' ? '' : 'none';
    root.classList.add('on'); document.body.classList.add('safeOn');
}
// pins: the lock's levels (2-4, src/sim/locks.js pinsOf): more pins = a narrower sweet spot and two picks instead of three at four
export function pickOpen(tier, name, pins) {
    open('pick', tier, name);
    lock.pins = Math.max(2, Math.min(4, pins | 0 || 2)); lock.tol = 12 - (lock.pins - 2) * 2; lock.k = 0; lock.picks = lock.pins >= 4 ? 2 : 3; lock.picks0 = lock.picks;
    lock.ang = 90; lock.turn = lock.stress = 0; lock.zone = 0;
    elPins.textContent = ''; PINC.length = 0;
    for (let i = 0; i < lock.pins; i++) { const p = el('div', 'lk-pin', null, elPins); el('i', 'lk-led', null, p); const tube = el('div', 'lk-tube', null, p); el('b', 'lk-drv', null, tube); el('span', 'lk-n', String(i + 1), p); PINC.push(''); }
    sweet(); picksText(); PAINTED.a = -1; paintPick(); paintPins();
}
export function hackOpen(tier, name) {
    open('hack', tier, name);
    lock.rounds = tier >= 3 ? 3 : 2; lock.round = 0; lock.strikes = 0; lock.flick = true; newCode();
}
export function lockClose() { lock.open = false; if (root) root.classList.remove('on'); document.body.classList.remove('safeOn'); }
function finish(done) {
    if (lock.done) return;
    lock.done = done; const mode = lock.mode;
    if (done === 1) { elState.textContent = mode === 'pick' ? E.t().lk_open : E.t().lk_hacked; E.sound('ok'); } else if (done === -1) { elState.textContent = E.t().lk_alarm; E.sound('bad'); }
    if (done === -2) { lockClose(); E.end(done, mode); return; }
    setTimeout(() => { lockClose(); E.end(done, mode); }, 700);
}
function sweet() { let s; do { s = 15 + rnd() * 150; } while (Math.abs(s - lock.ang) < 32); lock.sweet = s; }
function picksText() {
    elState.textContent = E.t().lk_picks.replace('%d', lock.picks);
    elPicks.textContent = ''; for (let i = 0; i < lock.picks0; i++) el('i', 'lk-pk' + (i < lock.picks ? '' : ' gone'), null, elPicks);
}
// each pin: waiting, the one being picked (its LED amber near the right place, green on it), or set (its driver pin lifted)
function paintPins() {
    for (let i = 0; i < lock.pins; i++) {
        const c = 'lk-pin' + (i < lock.k ? ' set' : i === lock.k ? ' now' + (lock.zone === 2 ? ' hot' : lock.zone === 1 ? ' warm' : '') : '');
        if (PINC[i] !== c) { PINC[i] = c; elPins.children[i].className = c; }
    }
}
// 0 far from the pin's place, 1 near it (the LED glows amber), 2 on it (green: the cylinder will turn all the way)
function zoneNow() { const d = Math.abs(lock.ang - lock.sweet); return d <= lock.tol ? 2 : d <= lock.tol * 2.3 ? 1 : 0; }
const PAINTED = { a: -1, t: -1, s: -1 };
function paintPick() {
    if (PAINTED.a === lock.ang && PAINTED.t === lock.turn && PAINTED.s === lock.stress) return;   // (nothing moved: nothing written)
    PAINTED.a = lock.ang; PAINTED.t = lock.turn; PAINTED.s = lock.stress;
    elPick.style.transform = 'rotate(' + (lock.ang - 90 + (lock.stress > 0 ? Math.sin(lock.stress * 60) * 2.5 : 0)).toFixed(1) + 'deg)';
    elPick.style.background = lock.stress > 0.05 ? 'rgb(255,' + Math.round(220 - lock.stress * 190) + ',' + Math.round(200 - lock.stress * 170) + ')' : '';
    elCyl.style.transform = 'rotate(' + (lock.turn * 90).toFixed(1) + 'deg)';
}
// how far the cylinder will go with the pick where it is (0..1)
function reach() { const d = Math.abs(lock.ang - lock.sweet) - lock.tol; return d <= 0 ? 1 : Math.max(0.06, 0.8 - d / 45); }
function newCode() {
    const n = 3 + lock.round; lock.code.length = 0; for (let i = 0; i < n; i++) lock.code.push(DIRS[(rnd() * 4) | 0]);
    lock.at = 0; lock.show = 1.1 + n * 0.45; lock.left = 3 + n * 0.9; paintCode();
    elState.textContent = E.t().lk_round.replace('%a', lock.round + 1).replace('%b', lock.rounds) + '  ·  ' + E.t().lk_strikes.replace('%d', lock.strikes);
}
function paintCode() {
    elCode.textContent = '';
    for (let i = 0; i < lock.code.length; i++) el('div', 'lk-key' + (i < lock.at ? ' ok' : lock.show > 0 ? ' see' : ''), i < lock.at || lock.show > 0 ? GLYPH[lock.code[i]] : '?', elCode);
}
function enter(d) {
    if (lock.done || lock.show > 0) return;
    if (d === lock.code[lock.at]) {
        lock.at++; E.sound('tick'); paintCode();
        if (lock.at >= lock.code.length) { if (++lock.round >= lock.rounds) finish(1); else { E.sound('ok'); newCode(); } }
    } else miss();
}
function miss() { E.sound('bad'); if (++lock.strikes >= 3) finish(-1); else newCode(); }
// the remote / keyboard: a: the action, down: pressed or let go
export function lockInput(a, down) {
    if (!lock.open) return false;
    if (down && (a === 'cancel' || a === 'menu')) { finish(-2); return true; }
    if (lock.mode === 'hack') { if (down && GLYPH[a]) enter(a); return true; }
    if (a === 'left' || a === 'right') { const was = a === 'left' ? lock.hl : lock.hr; if (down && !was && !lock.done) lock.ang = Math.max(0, Math.min(180, lock.ang + (a === 'left' ? -3 : 3))); if (a === 'left') lock.hl = down; else lock.hr = down; paintPick(); }
    else if (a === 'up') lock.ht = down;
    return true;
}
// a controller's press (the sticks and held buttons are read in lockStep)
export function lockButton(i) {
    if (!lock.open) return false;
    if (i === 1) finish(-2);
    else if (lock.mode === 'hack' && i >= 12 && i <= 15) enter(i === 12 ? 'up' : i === 13 ? 'down' : i === 14 ? 'left' : 'right');
    return true;
}
function bar(q) { if (q !== barQ) { barQ = q; elBar.style.transform = BARX[q]; } }
// each step: lx the left stick (and D-pad) across, pull: a turning button held or the right stick down, sx / sy: whichever
// stick is pushed (the hack's flicks)
export function lockStep(dt, lx, pull, sx, sy) {
    if (!lock.open || lock.done) return;
    if (lock.mode === 'hack') {
        const far = Math.abs(sx) > 0.7 || Math.abs(sy) > 0.7;
        if (!far) { if (Math.abs(sx) < 0.35 && Math.abs(sy) < 0.35) lock.flick = false; }
        else if (!lock.flick) { lock.flick = true; enter(Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up')); }
        if (lock.done) return;
        if (lock.show > 0) { if ((lock.show -= dt) <= 0) paintCode(); bar(100); return; }
        lock.left -= dt; bar(Math.round(Math.max(0, Math.min(1, lock.left / (3 + lock.code.length * 0.9))) * 100));   // (0.47.0: written only when its step changes, no string per frame)
        if (lock.left <= 0) miss();
        return;
    }
    const move = lx * Math.abs(lx) * 80 + ((lock.hr ? 1 : 0) - (lock.hl ? 1 : 0)) * 36;
    let tension = pull || lock.ht;
    if (!lock.armed) { if (!tension) lock.armed = true; tension = false; }   // (the press that opened this screen turns nothing)
    if (tension) {
        const max = reach();
        lock.turn = Math.min(max, lock.turn + dt * 1.5);
        if (lock.turn >= 1) {
            E.sound('click'); lock.turn = 0; lock.stress = 0; lock.armed = false;
            if (++lock.k >= lock.pins) { lock.zone = 0; paintPins(); finish(1); } else { sweet(); lock.zone = zoneNow(); paintPins(); }
        } else if (lock.turn >= max && (lock.stress += dt / 0.9) >= 1) {
            lock.stress = 0; lock.turn = 0; lock.armed = false; E.sound('bad');
            if (--lock.picks <= 0) finish(-1); else picksText();
        }
    } else {
        lock.turn = Math.max(0, lock.turn - dt * 4); lock.stress = Math.max(0, lock.stress - dt * 0.6);
        if (move) lock.ang = Math.max(0, Math.min(180, lock.ang + move * dt));
    }
    const z = zoneNow();
    if (z !== lock.zone) { const was = lock.zone; lock.zone = z; if (z === 2 && was < 2) { lock.ticks++; E.sound('tick'); } paintPins(); }   // (the tick: the pick has just found the pin's place)
    paintPick();
}
