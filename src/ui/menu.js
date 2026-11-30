// The game menu (owner 2026-11-28: "like a 2026 game, premium, nothing cheap"): a full-screen pause screen over the dimmed
// city. OK on the remote or + on a controller opens it; the world pauses behind it. Three screens:
//  - main: Resume, Go to, Camera, Time of day, Graphics, Measure & send, Report a bug, Hide the HUD; the right panel tells
//    what the focused entry does (Go to shows the city map, Graphics a summary with the load meter)
//  - goto: Tangier's places on the left, the city map on the right, the height as chips (◀▶), OK goes there
//  - missions (0.6.4): every mission of the act, its state, what to do and where, the reward, the objectives so far, a map;
//    OK puts the next one on the GPS (or takes it off)
//  - controls (0.6.4): every action on foot and at the wheel with its button; OK opens a panel with every button of the
//    controller (the D-pad too) to choose from; the camera's options; the defaults
//  - graphics: preset cards (Light / Detailed / Ultra, Custom when changed), display and detail options with bars,
//    the focused option explained on the right with its cost, and how heavy everything is for this device
// The DOM is built once per screen; moving the focus only toggles classes (animated with transform / opacity).
import { RES, OPTS, CUSTOM, step, pips, valueText, load, modeText } from '../settings.js';
import { FOOT, DRIVE, ACTS, RADIO_ACTS, ctl, CAM_SPEEDS, XCOLS, XSIZES, bindTo, resetControls, isDefault, glyph, saveControls } from '../controls.js';
import { strokeRoute } from './gps.js';

let E = null, root = null, elTitle = null, elScroll = null, elList = null, elRight = null, elFoot = null, elWhere = null, elWhereSub = null;
let listY = 0, elBar = null, elThumb = null;               // how far the list is scrolled (px, by transform); its scrollbar
let newT = 0;                                              // 'start over' asked once: a second OK before then confirms
let hideT = 0, screen = 'main', focus = 0, rows = [], mapBase = null, mapCv = null, placeIdx = 0, heightIdx = 0;
let MS = [];                                               // the Missions screen's list (E.missions(), when it opens)
const pick = { open: false, c: 0, a: 0, f: 0, el: null, title: null, sub: null, grid: null, tiles: [] };   // the button panel
export const menuState = { open: false, map: false };   // map: the city map is on the card (main.js: no live frames then)

// owner 2026-11-28: a short pause menu, everything else in submenus (Settings, Developer tools)
const MAIN = ['resume', 'radio', 'missions', 'story', 'map', 'settings', 'bug', 'dev'];   // ('radio' only in a car with MyPC.music, 0.8.3)
const SETTINGS = ['controls', 'graphics', 'audio', 'hud', 'hints', 'blood'];
const DEV = ['camera', 'time', 'goto', 'car', 'bench', 'measure', 'debug', 'weather'];
const LISTS = { main: MAIN, settings: SETTINGS, dev: DEV };
const PARENT = { settings: 'main', dev: 'main', graphics: 'settings', goto: 'dev', controls: 'settings', missions: 'main', audio: 'settings' };
const SUBS = { settings: 1, dev: 1, graphics: 1, goto: 1, controls: 1, missions: 1, audio: 1 };
const AROWS = ['master', 'fx', 'veh', 'amb', 'music', 'ui', 'areset'];          // Settings > Audio (0.8.0)
const RROWS = ['rauto', 'rstop'];                                                // + the car radio's (0.8.3, with MyPC.music)
// the panel's buttons, four to a row: the face buttons, the shoulders and triggers, − and the stick clicks (and none), the D-pad
const PICK_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, -1, 12, 13, 14, 15];       // Back goes one level up
const GROWS = ['preset', 'S:display', 'fps', 'res', 'numbers', 'S:detail', 'shadows', 'surface', 'build', 'view', 'people', 'cars', 'carq', 'reset'];
const NOV = { resume: 1, map: 1, car: 1, measure: 1, bug: 1, bench: 1, radio: 1 };
function shape(b) { return b < 0 ? 'gn' : b < 4 ? 'gf' : b < 8 ? 'gs' : b < 10 ? 'gx' : b < 12 ? 'gk' : 'gd'; }   // a button's chip: face, shoulder, small, stick, D-pad, none
function chip(b, parent, big) { const c = el('span', 'bg ' + shape(b) + (big ? ' big' : ''), glyph(b), parent); return c; }    // main entries with no value line (the card on the right explains them)
const IMPACT = { preset: 3, fps: 3, res: 3, numbers: 0, shadows: 3, surface: 2, build: 3, view: 2, people: 2, cars: 1, carq: 2, reset: 0 };

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }

export function initMenu(env) {
    E = env;
    root = el('div', 'gm', null, document.body); root.style.display = 'none';
    el('div', 'gm-shade', null, root);
    const top = el('div', 'gm-top', null, root);
    const logo = el('div', 'gm-logo', null, top);
    logo.appendChild(document.createTextNode('Strait ')); el('b', null, 'Kings', logo); el('small', null, 'Tanger · Tangier · طنجة', logo);
    const where = el('div', 'gm-where', null, top); elWhere = el('div', null, '', where); elWhereSub = el('span', null, '', where);
    el('div', 'gm-rule', null, root);
    const left = el('div', 'gm-left', null, root);
    elTitle = el('div', 'gm-title', '', left);
    elScroll = el('div', 'gm-scroll', null, left); elList = el('div', 'gm-list', null, elScroll);
    elBar = el('div', 'gm-bar', null, elScroll); elThumb = el('i', null, null, elBar);
    elRight = el('div', 'gm-right', null, root);
    elFoot = el('div', 'gm-foot', null, root);
    // the button panel (Controls): over the menu, every button of the controller to choose from
    pick.el = el('div', 'gm-pick', null, root);
    const box = el('div', 'pk-box', null, pick.el);
    pick.title = el('div', 'pk-t', '', box); pick.sub = el('div', 'pk-s', '', box);
    pick.grid = el('div', 'pk-grid', null, box);
    pick.note = el('div', 'pk-n', '', box);
}

// a shop's screen over the city (from play: A / OK at its door)
export function openShop() { openMenu(true); show('shop', 0); }
export function openMenu(on) {
    if (on === menuState.open) return;
    menuState.open = on;
    if (!on && screen === 'graphics') E.save();
    if (!on) pickClose();
    // closed, the menu is out of the page (display: none): nothing hidden keeps asking for fonts or layout
    clearTimeout(hideT);
    if (on) { root.style.display = 'block'; show('main', 0); void root.offsetWidth; root.classList.add('on'); }
    else { root.classList.remove('on'); hideT = setTimeout(() => { root.style.display = 'none'; }, 200); }
    E.onOpen(on);
}

// ---------------------------------------------------------------- screens
function show(name, f) {
    screen = name; focus = f || 0;
    const t = E.t();
    root.classList.toggle('wide', name === 'graphics' || name === 'controls' || name === 'audio');
    pickClose();
    elList.className = 'gm-list' + (name === 'goto' ? ' go-list' : '');
    elList.textContent = ''; rows = []; listY = -1;
    elTitle.textContent = name === 'main' ? t.n_pause : name === 'goto' ? t.n_goto : name === 'graphics' ? t.n_graphics : name === 'shop' ? E.shopTitle() : t['n_' + name];
    if (name === 'shop') {                                    // a shop, a safehouse, a garage (src/sim/shops.js)
        for (const id of E.shopRows()) { const r = el('div', 'gm-item', null, elList); el('div', 'l', E.goodName(id), r); el('div', 'v', '', r); rows.push({ id, el: r }); }
    } else if (LISTS[name]) {
        for (const id of LISTS[name]) {
            if (id === 'radio' && !(E.radioOk() && E.driving())) continue;
            const r = el('div', 'gm-item' + (SUBS[id] ? ' sub' : ''), null, elList);
            el('div', 'l', t['n_' + id] || id, r); if (!NOV[id]) el('div', 'v', '', r); rows.push({ id, el: r });
        }
    } else if (name === 'missions') {
        MS = E.missions();
        el('div', 'gs-sec', t.ms_act, elList);
        for (const m of MS) {
            const r = el('div', 'gm-item ms s' + m.st, null, elList);
            const l = el('div', 'l', null, r); el('i', 'dot', null, l);
            l.appendChild(document.createTextNode(m.st === 3 ? t.ms_mission + ' ' + (m.i + 1) : m.title));
            el('div', 'v', '', r); rows.push({ id: 'm' + m.i, el: r, m });
        }
        if (!MS.length) { const r = el('div', 'gm-item', null, elList); el('div', 'l', t.storyEnd, r); rows.push({ id: 'none', el: r }); }
    } else if (name === 'controls') {
        const t2 = t;
        for (let c = 0; c < 2; c++) {
            el('div', 'gs-sec', c ? t2.c_drive : t2.c_foot, elList);
            for (let a = 0; a < ACTS[c].length; a++) {
                if (c === DRIVE && RADIO_ACTS.indexOf(a) >= 0 && !E.radioOk()) continue;   // (the car radio: only with MyPC.music)
                const r = el('div', 'gs-row ck', null, elList);
                el('div', 'n', t2['a_' + ACTS[c][a]], r); const v = el('div', 'val', null, r);
                rows.push({ id: 'b', c, a, el: r, v, chipB: -2 });
            }
        }
        for (const id of ['invy', 'camspd', 'assist', 'xcol', 'xsize', 'creset']) {
            if (id === 'invy') el('div', 'gs-sec', t2.c_cam, elList);
            if (id === 'assist') el('div', 'gs-sec', t2.c_aim, elList);              // (0.8.2: the free aim's assist and crosshair)
            if (id === 'creset') el('div', 'gs-sec', '', elList);
            const r = el('div', 'gs-row', null, elList);
            el('div', 'n', t2['c_' + id.replace('creset', 'reset')], r);
            const v = el('div', 'val', null, r), vt = el('div', 'vt', '', v), bar = el('div', 'bar', null, v);
            const n = id === 'camspd' ? CAM_SPEEDS.length : id === 'assist' ? 10 : id === 'xsize' ? XSIZES.length : 0;
            if (id === 'xcol') { bar.classList.add('sw'); for (let q = 0; q < XCOLS.length; q++) { const i = el('i', null, null, bar); i.style.background = XCOLS[q][0]; } }
            else if (n) for (let q = 0; q < n; q++) el('i', null, null, bar); else bar.style.display = 'none';
            rows.push({ id, el: r, vt, bar });
        }
    } else if (name === 'audio') {                              // a level for each kind of sound: a bar of ten
        el('div', 'gs-sec', t.s_audio, elList);
        for (const id of AROWS) {
            const r = el('div', 'gs-row', null, elList);
            el('div', 'n', t['a_' + id], r);
            const v = el('div', 'val', null, r), vt = el('div', 'vt', '', v), bar = el('div', 'bar', null, v);
            if (id === 'areset') { vt.textContent = t.go; bar.style.display = 'none'; } else for (let q = 0; q < 10; q++) el('i', null, null, bar);
            rows.push({ id, el: r, vt, bar });
        }
        if (E.radioOk()) {
            el('div', 'gs-sec', t.s_radio, elList);
            for (const id of RROWS) { const r = el('div', 'gs-row', null, elList); el('div', 'n', t['a_' + id], r); const v = el('div', 'val', null, r), vt = el('div', 'vt', '', v); rows.push({ id, el: r, vt }); }
        }
    } else if (name === 'goto') {
        for (let k = 0, n = E.places().length; k < n; k++) { const r = el('div', 'gm-item', null, elList); el('div', 'l', E.placeName(k), r); el('div', 'v', '', r); rows.push({ id: 'p' + k, el: r }); }
    } else {
        for (const id of GROWS) {
            if (id.startsWith('S:')) { el('div', 'gs-sec', t['s_' + id.slice(2)], elList); continue; }
            if (id === 'preset') {
                const r = el('div', 'gs-cards', null, elList), cards = [];
                for (let p = 0; p < 3; p++) { const c = el('div', 'gs-pc', null, r); el('b', null, t.presets[p], c); el('span', null, t['pc_' + p], c); cards.push(c); }
                rows.push({ id, el: r, cards });
                continue;
            }
            const r = el('div', 'gs-row', null, elList);
            el('div', 'n', id === 'reset' ? t.o_reset : t['o_' + id], r);
            const v = el('div', 'val', null, r), vt = el('div', 'vt', '', v), bar = el('div', 'bar', null, v);
            if (id === 'reset') { vt.textContent = t.go; bar.style.display = 'none'; }
            rows.push({ id, el: r, vt, bar, nb: -1 });
        }
    }
    if (focus < 0) {                                          // the Missions screen opens on the mission to play now
        focus = 0;
        for (let k = 0; k < rows.length; k++) if (rows[k].m && (rows[k].m.st === 1 || rows[k].m.st === 2)) { focus = k; break; } else if (rows[k].m && rows[k].m.st === 0) focus = k;
    }
    buildRight(); buildFoot(); paint();
}
let R = {};
function buildRight() {
    elRight.textContent = ''; R = {}; menuState.map = false;
    const card = el('div', 'gm-card', null, elRight);
    R.h = el('h2', null, '', card);
    if (screen === 'graphics') {
        R.p = el('p', null, '', card);
        R.imp = el('div', 'gs-impact', null, card); R.impT = el('span', null, E.t().impact, R.imp); R.impDots = [];
        for (let k = 0; k < 3; k++) R.impDots.push(el('i', null, null, R.imp));
        const ld = el('div', 'gs-load', null, card);
        el('div', 't', E.t().l_title, ld);
        const m = el('div', 'gs-meter', null, ld); R.meter = el('i', null, null, m);
        R.verdict = el('div', 'gs-verdict', '', ld);
        R.mode = el('p', null, '', ld); R.mode.style.marginTop = '1vh';
        return;
    }
    if (screen === 'audio') { R.big = el('div', 'ck-big', null, card); R.p = el('p', null, '', card); return; }
    if (screen === 'controls') {
        R.big = el('div', 'ck-big', null, card);
        R.p = el('p', null, '', card);
        R.pad = el('div', 'ck-pad', null, card); R.pad.innerHTML = PAD_SVG; R.padB = {};
        const B = R.pad.querySelectorAll('[data-b]'); for (let k = 0; k < B.length; k++) R.padB[B[k].getAttribute('data-b')] = B[k];
        R.note = el('div', 'ck-note', E.t().c_sticks, card);
        return;
    }
    if (screen === 'missions') {
        R.tag = el('div', 'ms-tag', '', card);
        R.p = el('p', null, '', card);
        R.info = el('div', 'ms-info', null, card);
        R.objs = el('div', 'ms-objs', null, card);
        R.map = el('canvas', 'gm-map ms-map', null, card); R.map.width = 960; R.map.height = 280;
        return;
    }
    R.big = el('div', 'gm-big', '', card);
    R.p = el('p', null, '', card);
    if (screen === 'goto' || screen === 'dev') {
        R.map = el('canvas', 'gm-map', null, card); R.map.width = 960; R.map.height = 560;
        R.chips = el('div', 'gm-chips', null, card); R.chipEls = [];
        for (let k = 0; k < 3; k++) R.chipEls.push(el('div', 'gm-chip', E.t().heights[k], R.chips));
    }
}
function buildFoot() {
    const t = E.t(), pad = E.pads() > 0;
    elFoot.textContent = '';
    const hint = (key, cls, text) => { const s = el('span', null, null, elFoot); el('span', 'k ' + (cls || ''), key, s); s.appendChild(document.createTextNode(text)); };
    let a = screen === 'goto' ? t.f_go : screen === 'shop' ? t.f_take : t.f_select;
    if (screen === 'missions') { const m = rows[focus] && rows[focus].m; a = m && m.st === 1 && !m.auto ? (m.tracked ? t.f_untrack : t.f_track) : m && m.st === 2 ? t.f_track : t.f_select; }
    if (pick.open) a = t.f_assign;
    hint(pad ? 'A' : 'OK', 'a', a);
    hint(pad ? 'B' : '↩', 'b', screen === 'main' ? t.f_resume : screen === 'shop' ? t.f_leave : pick.open ? t.f_cancel : t.f_back);
    if (screen === 'shop') { hint('▲ ▼', '', t.f_choose); return; }
    if (screen === 'missions' || screen === 'controls') { hint('▲ ▼', '', t.f_choose); return; }
    hint('◀ ▶', '', screen === 'goto' ? t.go_height : t.f_change);
    hint('▲ ▼', '', t.f_choose);
}

// ---------------------------------------------------------------- painting (text and classes only)
function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
function paint() {
    const t = E.t(), S = E.S();
    setText(elWhere, E.where()); setText(elWhereSub, t.tods[E.tod()] + '  ·  ' + E.weatherText() + '  ·  ' + modeText(S, t));
    if (screen === 'shop') {
        for (let k = 0; k < rows.length; k++) { const r = rows[k]; r.el.classList.toggle('f', k === focus); setText(r.el.lastChild, E.goodValue(r.id)); }
        const id = rows[focus].id;
        setText(R.h, E.goodName(id)); setText(R.big, E.goodValue(id)); R.big.style.display = ''; setText(R.p, E.goodText(id));
        if (R.map) R.map.style.display = R.chips.style.display = 'none';
        menuState.map = false; return;
    }
    if (screen === 'missions') { paintMissions(t); follow(); return; }
    if (screen === 'controls') { paintControls(t); follow(); return; }
    if (screen === 'audio') {
        const M = E.mix();
        for (let k = 0; k < rows.length; k++) {
            const r = rows[k], id = r.id; r.el.classList.toggle('f', k === focus);
            if (id === 'areset') continue;
            if (id === 'rauto' || id === 'rstop') { setText(r.vt, '◀  ' + (E.radioOpt(id) ? t.on : t.off) + '  ▶'); continue; }
            setText(r.vt, M[id] ? M[id] * 10 + ' %' : t.a_off);
            for (let q = 0; q < 10; q++) r.bar.children[q].classList.toggle('on', q < M[id]);
        }
        const id = rows[focus].id;
        setText(R.h, t['a_' + id]); setText(R.p, t['ad_' + id]);
        if (R.big) { setText(R.big, id === 'areset' ? '' : id === 'rauto' || id === 'rstop' ? (E.radioOpt(id) ? t.on : t.off) : M[id] ? M[id] * 10 + ' %' : t.a_off); R.big.style.display = R.big.textContent ? '' : 'none'; }
        follow(); return;
    }
    if (LISTS[screen]) {
        for (let k = 0; k < rows.length; k++) {
            const r = rows[k], id = r.id;
            r.el.classList.toggle('f', k === focus);
            const v = id === 'goto' ? E.placeName(placeIdx) + '  ·  ' + t.heights[heightIdx] : id === 'camera' ? '◀  ' + E.camText() + '  ▶' : id === 'time' ? '◀  ' + t.tods[E.tod()] + '  ▶' : id === 'weather' ? '◀  ' + E.weatherText() + '  ▶'
                : id === 'graphics' ? modeText(S, t) : id === 'hud' ? (E.hud() ? t.on : t.off) : id === 'hints' ? (E.hints() ? t.on : t.off) : id === 'blood' ? (E.blood() ? t.on : t.off)
                : id === 'story' ? (newT > performance.now() ? t.newConfirm : E.storyText()) : id === 'settings' ? modeText(S, t)
                : id === 'controls' ? (isDefault(FOOT) && isDefault(DRIVE) && !ctl.invY && ctl.cam === 2 && ctl.assist === 5 && !ctl.xcol && ctl.xsize === 1 ? t.c_default : t.c_custom) : id === 'missions' ? E.storyText()
                : id === 'audio' ? t.a_master + '  ·  ' + (E.mix().master ? E.mix().master * 10 + ' %' : t.a_off) : t['v_' + id] || '';
            if (!NOV[id]) setText(r.el.lastChild, id === 'debug' ? (E.debug() ? t.on : t.off) : v);
            if (id === 'car') setText(r.el.firstChild, E.driving() ? t.n_carOut : t.n_car);
        }
        const id = rows[focus].id;
        setText(R.h, id === 'car' && E.driving() ? t.n_carOut : t['n_' + id]); setText(R.p, t['p_' + id]);
        setText(R.big, id === 'camera' ? E.camText() : id === 'time' ? t.tods[E.tod()] : id === 'weather' ? E.weatherText() : id === 'graphics' ? t.presets[S.preset] : id === 'hud' ? (E.hud() ? t.on : t.off) : id === 'hints' ? (E.hints() ? t.on : t.off)
            : id === 'blood' ? (E.blood() ? t.on : t.off) : '');
        R.big.style.display = R.big.textContent ? '' : 'none';
        if (R.map) {
            const showMap = id === 'goto';
            R.map.style.display = showMap ? '' : 'none'; R.chips.style.display = showMap ? '' : 'none'; menuState.map = showMap;
            if (showMap) drawMap(placeIdx);
            for (let k = 0; k < 3; k++) R.chipEls[k].classList.toggle('on', k === heightIdx);
        }
    } else if (screen === 'goto') {
        for (let k = 0; k < rows.length; k++) { rows[k].el.classList.toggle('f', k === focus); setText(rows[k].el.lastChild, E.placeArea(k)); }
        setText(R.h, E.placeName(focus)); setText(R.big, ''); R.big.style.display = 'none'; setText(R.p, E.placeArea(focus));
        for (let k = 0; k < 3; k++) R.chipEls[k].classList.toggle('on', k === heightIdx);
        drawMap(focus); menuState.map = true;
    } else {
        for (let k = 0; k < rows.length; k++) {
            const r = rows[k], id = r.id;
            r.el.classList.toggle('f', k === focus);
            if (id === 'preset') { for (let p = 0; p < 3; p++) r.cards[p].classList.toggle('on', S.preset === p); continue; }
            if (id === 'reset') continue;
            setText(r.vt, valueText(S, id, t));
            const [i, n] = pips(S, id);
            if (r.nb !== n) { r.bar.textContent = ''; for (let q = 0; q < n; q++) el('i', null, null, r.bar); r.nb = n; }
            for (let q = 0; q < n; q++) r.bar.children[q].classList.toggle('on', q <= i);
        }
        const id = rows[focus].id;
        setText(R.h, id === 'preset' ? t.presets[S.preset] : id === 'reset' ? t.o_reset : t['o_' + id]);
        setText(R.p, id === 'preset' ? t['d_preset' + Math.min(S.preset, CUSTOM)] : t['d_' + id]);
        for (let k = 0; k < 3; k++) R.impDots[k].classList.toggle('on', k < IMPACT[id]);
        R.imp.style.visibility = IMPACT[id] ? 'visible' : 'hidden';
        const L = load(S, E.tier());
        R.meter.style.transform = 'scaleX(' + Math.max(0.04, Math.min(1, L / 1.4)).toFixed(3) + ')';
        setText(R.verdict, L <= 1 ? t.l_ok : L <= 1.3 ? t.l_mid : t.l_high);
        R.verdict.style.color = L <= 1 ? 'var(--ok)' : L <= 1.3 ? 'var(--warn)' : 'var(--bad)';
        setText(R.mode, modeText(S, t) + '  ·  ' + valueText(S, 'res', t));
    }
    follow();
}
// keep the focused entry inside the list's box (a margin above and below, so the next one shows), scrolled by transform
// to a row's top; rows that do not fit whole fade out (no half rows), and a thin scrollbar shows where the list is
function follow() {
    const f = rows[focus] && rows[focus].el; if (!f) return;
    const vh = elScroll.clientHeight, total = elList.offsetHeight, pad = Math.min(vh * 0.2, f.offsetHeight * 1.3);
    const first = listY < 0, max = Math.max(0, total - vh), C = elList.children;
    let y = first ? 0 : listY;
    if (f.offsetTop - y < pad) y = f.offsetTop - pad;
    if (f.offsetTop + f.offsetHeight - y > vh - pad) y = f.offsetTop + f.offsetHeight - vh + pad;
    y = Math.max(0, Math.min(max, y));
    if (y > 0 && y < max) {                                 // start at a row: the next one down, the previous one up
        let snap = 0;
        for (let k = 0; k < C.length; k++) { const o = C[k].offsetTop; if (y > listY ? o >= y - 1 : o <= y + 1) { snap = o; if (y > listY) break; } }
        y = Math.max(0, Math.min(max, snap));
    }
    y = Math.round(y);
    if (y !== listY) {
        if (first) elList.style.transition = 'none';
        elList.style.transform = y ? 'translateY(' + (-y) + 'px)' : '';
        if (first) { void elList.offsetWidth; elList.style.transition = ''; }
        listY = y;
    }
    for (let k = 0; k < C.length; k++) { const a = C[k].offsetTop - y; C[k].classList.toggle('out', a < -1 || a + C[k].offsetHeight > vh + 1); }
    elBar.style.display = max > 0 ? '' : 'none';
    if (max > 0) { const h = vh * vh / total; elThumb.style.height = Math.round(h) + 'px'; elThumb.style.transform = 'translateY(' + Math.round(y / max * (vh - h)) + 'px)'; }
}


// ---------------------------------------------------------------- Missions (0.6.4)
function km(d) { return d < 0 ? '' : d < 950 ? Math.max(10, Math.round(d / 10) * 10) + ' m' : (Math.round(d / 100) / 10) + ' ' + E.t().km; }
function placeOf(m) { return m.street && m.area && m.area !== m.street ? m.street + ' · ' + m.area : m.street || m.area || E.t().city; }
function infoRow(parent, k, v) { const r = el('div', 'ir', null, parent); el('span', 'k', k, r); el('span', 'v', v, r); }
let msBase = null;
function paintMissions(t) {
    for (let k = 0; k < rows.length; k++) {
        const r = rows[k], m = r.m; r.el.classList.toggle('f', k === focus); if (!m) continue;
        r.el.classList.toggle('trk', m.tracked);
        const now = m.st === 2 && m.objs.length ? m.objs[m.objs.length - 1].t : '';
        setText(r.el.lastChild, m.st === 0 ? t.ms_done : m.st === 3 ? t.ms_locked : m.st === 2 ? t.ms_active + (now ? '  ·  ' + now : '')
            : m.auto ? t.ms_auto : placeOf(m) + '  ·  ' + km(m.dist));
    }
    const r = rows[focus], m = r && r.m;
    if (!m) { setText(R.h, t.storyEnd); setText(R.tag, ''); setText(R.p, ''); R.info.textContent = ''; R.objs.textContent = ''; R.map.style.display = 'none'; return; }
    setText(R.h, m.st === 3 ? t.ms_mission + ' ' + (m.i + 1) : m.title);
    R.tag.className = 'ms-tag s' + m.st + (m.tracked ? ' trk' : '');
    setText(R.tag, [t.ms_done, t.ms_avail, t.ms_active, t.ms_locked][m.st] + (m.st === 1 || m.st === 2 ? '  ·  ' + (m.tracked ? t.ms_tracking : m.auto ? t.ms_auto : t.ms_notrack) : ''));
    setText(R.p, m.st === 3 ? t.ms_lockedP : m.brief);
    R.info.textContent = '';
    if (m.st !== 3) {
        infoRow(R.info, t.ms_where, m.auto && m.x === null ? t.ms_auto : placeOf(m) + (m.dist >= 0 ? '  ·  ' + km(m.dist) : ''));
        if (m.pay || m.rep) infoRow(R.info, m.pay < 0 ? t.ms_pay : t.ms_reward, (m.pay > 0 ? '+' + m.pay + ' DH' : m.pay < 0 ? -m.pay + ' DH' : '') + (m.rep ? (m.pay ? '  ·  ' : '') + '+' + m.rep + ' ' + t.ms_rep : ''));
    }
    R.objs.textContent = '';
    if (m.objs.length) {
        el('div', 'oh', t.ms_objs, R.objs);
        for (const o of m.objs) { const q = el('div', 'o' + (o.done ? ' done' : o.now ? ' now' : ''), null, R.objs); el('i', null, o.done ? '✓' : '▸', q); q.appendChild(document.createTextNode(o.t)); }
    }
    const showMap = m.x !== null && (m.st === 1 || m.st === 2);       // (where to go: the next one, the running one's target)
    R.map.style.display = showMap ? '' : 'none'; menuState.map = showMap;
    if (showMap) drawMissionMap(m);
    buildFoot();
}
// the map around him and the place (the whole city drawn once, large, then the part that holds both, with a margin)
function drawMissionMap(m) {
    if (!msBase) msBase = E.drawCity(1920, 840);
    const c = R.map.getContext('2d'), W = R.map.width, H = R.map.height, BX = msBase.X, BZ = msBase.Z, me = E.camXZ();
    let x0 = Math.min(me[0], m.x), x1 = Math.max(me[0], m.x), z0 = Math.min(me[1], m.z), z1 = Math.max(me[1], m.z);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let w = Math.max(1400, (x1 - x0) * 1.35 + 300), h = Math.max(w * H / W, (z1 - z0) * 1.35 + 300); w = Math.max(w, h * W / H); h = w * H / W;
    x0 = cx - w / 2; z0 = cz - h / 2;
    const k = W / w, X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
    c.fillStyle = '#071220'; c.fillRect(0, 0, W, H);
    const sx = BX(x0), sz = BZ(z0), sw = BX(x0 + w) - sx, sh = BZ(z0 + h) - sz;
    c.drawImage(msBase.cv, sx, sz, sw, sh, 0, 0, W, H);
    const x = X(m.x), z = Z(m.z), px = X(me[0]), pz = Z(me[1]);
    const G = m.tracked ? E.gps() : null;
    if (G && Math.abs(G.tx - m.x) + Math.abs(G.tz - m.z) < 2) {        // the GPS route itself (gold), as on the minimap
        strokeRoute(c, G.route, G.rn, X, Z, 6);
    } else {                                                         // not on the GPS: a dashed line from him to it
        c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeStyle = 'rgba(31,168,116,0.75)';
        c.beginPath(); c.moveTo(px, pz); c.lineTo(x, z); c.stroke(); c.setLineDash([]);
    }
    c.beginPath(); c.arc(x, z, 26, 0, 6.2832); c.fillStyle = 'rgba(243,193,78,0.22)'; c.fill();
    c.beginPath(); c.arc(x, z, 11, 0, 6.2832); c.fillStyle = '#f3c14e'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke();
    c.save(); c.translate(px, pz); c.rotate(-me[2]);
    c.beginPath(); c.moveTo(0, 13); c.lineTo(9, -9); c.lineTo(0, -3); c.lineTo(-9, -9); c.closePath();
    c.fillStyle = '#7fe28f'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#060a11'; c.stroke(); c.restore();
    const rtl = document.documentElement.dir === 'rtl';
    c.font = '500 17px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.72)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr';
    c.fillText(E.t().osm, rtl ? 12 : W - 12, H - 10);
}

// ---------------------------------------------------------------- Controls (0.6.4)
// a generic controller drawn for the card (an original shape): the focused action's button lights up in gold, the buttons
// used by the set show white, the free ones grey; + (the menu) is fixed
const PAD_SVG = '<svg viewBox="0 0 420 250" xmlns="http://www.w3.org/2000/svg">'
    + '<path class="pb" d="M62 76 Q72 44 124 42 L296 42 Q348 44 358 76 L402 192 Q412 238 366 241 Q334 243 310 204 L292 176 L128 176 L110 204 Q86 243 54 241 Q8 238 18 192 Z"/>'
    + '<g data-b="6"><rect class="k" x="88" y="4" width="66" height="17" rx="7"/><text x="121" y="17">ZL</text></g>'
    + '<g data-b="4"><rect class="k" x="80" y="24" width="82" height="16" rx="8"/><text x="121" y="37">L</text></g>'
    + '<g data-b="7"><rect class="k" x="266" y="4" width="66" height="17" rx="7"/><text x="299" y="17">ZR</text></g>'
    + '<g data-b="5"><rect class="k" x="258" y="24" width="82" height="16" rx="8"/><text x="299" y="37">R</text></g>'
    + '<g data-b="10"><circle class="k" cx="124" cy="96" r="27"/><circle class="kr" cx="124" cy="96" r="17"/><text x="124" y="101">L3</text></g>'
    + '<g data-b="11"><circle class="k" cx="256" cy="142" r="25"/><circle class="kr" cx="256" cy="142" r="16"/><text x="256" y="147">R3</text></g>'
    + '<g data-b="12"><rect class="k" x="155" y="113" width="22" height="22" rx="4"/><text x="166" y="129">▲</text></g>'
    + '<g data-b="13"><rect class="k" x="155" y="149" width="22" height="22" rx="4"/><text x="166" y="165">▼</text></g>'
    + '<g data-b="14"><rect class="k" x="135" y="131" width="22" height="22" rx="4"/><text x="146" y="147">◀</text></g>'
    + '<g data-b="15"><rect class="k" x="175" y="131" width="22" height="22" rx="4"/><text x="186" y="147">▶</text></g>'
    + '<g data-b="2"><circle class="k" cx="306" cy="66" r="15"/><text x="306" y="72">X</text></g>'
    + '<g data-b="0"><circle class="k" cx="334" cy="94" r="15"/><text x="334" y="100">A</text></g>'
    + '<g data-b="1"><circle class="k" cx="306" cy="122" r="15"/><text x="306" y="128">B</text></g>'
    + '<g data-b="3"><circle class="k" cx="278" cy="94" r="15"/><text x="278" y="100">Y</text></g>'
    + '<g data-b="8"><circle class="k" cx="184" cy="74" r="10"/><text x="184" y="79">−</text></g>'
    + '<g class="fixed"><circle class="k" cx="236" cy="74" r="10"/><text x="236" y="79">+</text></g>'
    + '</svg>';
function aname(c, a) { return E.t()['a_' + ACTS[c][a]]; }
function paintControls(t) {
    for (let k = 0; k < rows.length; k++) {
        const r = rows[k]; r.el.classList.toggle('f', k === focus);
        if (r.id === 'b') { const b = ctl.b[r.c][r.a]; if (r.chipB !== b) { r.v.textContent = ''; chip(b, r.v); r.chipB = b; } }
        else if (r.id === 'invy') setText(r.vt, ctl.invY ? t.on : t.off);
        else if (r.id === 'camspd') { setText(r.vt, t.camSpdV[ctl.cam]); for (let q = 0; q < r.bar.children.length; q++) r.bar.children[q].classList.toggle('on', q <= ctl.cam); }
        else if (r.id === 'assist') { setText(r.vt, ctl.assist ? '\u2066' + ctl.assist + ' / 10\u2069' : t.a_off); for (let q = 0; q < 10; q++) r.bar.children[q].classList.toggle('on', q < ctl.assist); }   // (the number isolated left-to-right: in Arabic it read "10 / 3")
        else if (r.id === 'xcol') { setText(r.vt, t.xcolV[ctl.xcol]); for (let q = 0; q < r.bar.children.length; q++) r.bar.children[q].classList.toggle('on', q === ctl.xcol); }
        else if (r.id === 'xsize') { setText(r.vt, t.xsizeV[ctl.xsize]); for (let q = 0; q < r.bar.children.length; q++) r.bar.children[q].classList.toggle('on', q <= ctl.xsize); }
        else if (r.id === 'creset') setText(r.vt, t.go);
    }
    const r = rows[focus], c = r.id === 'b' ? r.c : -1, lit = r.id === 'b' ? ctl.b[r.c][r.a] : r.id === 'invy' || r.id === 'camspd' ? 11 : r.id === 'assist' || r.id === 'xcol' || r.id === 'xsize' ? 6 : -1;
    setText(R.h, r.id === 'b' ? aname(r.c, r.a) : r.id === 'creset' ? t.c_reset : t['c_' + r.id]);
    R.big.textContent = '';
    if (r.id === 'b') { chip(lit, R.big, true); el('span', 'ctx', c ? t.c_drive : t.c_foot, R.big); }
    else if (r.id === 'xcol' || r.id === 'xsize') {                    // the crosshair as it will look (and over a target, red)
        for (let h = 0; h < 2; h++) { const x = el('div', 'xhair on prev' + (h ? ' hit' : ''), null, R.big); x.style.setProperty('--xc', XCOLS[ctl.xcol][0]); x.style.setProperty('--xh', XCOLS[ctl.xcol][1]); x.style.setProperty('--xs', XSIZES[ctl.xsize]); for (let k = 0; k < 5; k++) el('i', null, null, x); }
    }
    setText(R.p, r.id === 'b' ? (c ? t.c_driveP : t.c_footP) : t['c_' + (r.id === 'creset' ? 'reset' : r.id) + 'P']);
    for (const k in R.padB) { const b = +k, g = R.padB[k]; g.classList.toggle('on', b === lit); g.classList.toggle('used', c >= 0 && ctl.rev[c][b] >= 0 && b !== lit); }
}
// the panel of every button: OK gives the action that button (a button already in use swaps), Back closes it
function pickOpen(c, a) {
    pick.open = true; pick.c = c; pick.a = a; pick.f = Math.max(0, PICK_ORDER.indexOf(ctl.b[c][a]));
    pick.grid.textContent = ''; pick.tiles = [];
    for (const b of PICK_ORDER) { const tl = el('div', 'pk-tile', null, pick.grid); chip(b, tl, true); el('div', 'u', '', tl); pick.tiles.push(tl); }
    pick.el.style.display = 'flex'; void pick.el.offsetWidth; pick.el.classList.add('on');
    paintPick(); buildFoot();
}
function pickClose() { if (!pick.el) return; pick.open = false; pick.el.classList.remove('on'); pick.el.style.display = 'none'; }
function paintPick() {
    const t = E.t(), c = pick.c, cur = ctl.b[c][pick.a];
    setText(pick.title, t.c_pick); setText(pick.sub, aname(c, pick.a) + '  ·  ' + (c ? t.c_drive : t.c_foot)); setText(pick.note, t.c_pickP);
    for (let k = 0; k < PICK_ORDER.length; k++) {
        const b = PICK_ORDER[k], tl = pick.tiles[k], o = b >= 0 ? ctl.rev[c][b] : -1;
        tl.classList.toggle('f', k === pick.f); tl.classList.toggle('cur', b === cur); tl.classList.toggle('used', o >= 0 && b !== cur);
        setText(tl.lastChild, b === cur ? t.c_now : o >= 0 ? aname(c, o) : b < 0 ? t.c_none : t.c_free);
    }
}
function pickInput(action) {
    if (action === 'cancel' || action === 'menu') { pickClose(); buildFoot(); paint(); return true; }
    const rtl = document.documentElement.dir === 'rtl', n = PICK_ORDER.length;
    if (action === 'left' || action === 'right') { const d = (action === 'right' ? 1 : -1) * (rtl ? -1 : 1), row = pick.f - pick.f % 4; pick.f = row + (pick.f % 4 + d + 4) % 4; paintPick(); return true; }
    if (action === 'up' || action === 'down') { pick.f = (pick.f + (action === 'down' ? 4 : n - 4)) % n; paintPick(); return true; }
    if (action !== 'confirm') return true;
    const c = pick.c, a = pick.a, b = PICK_ORDER[pick.f], was = ctl.b[c][a], other = b >= 0 ? ctl.rev[c][b] : -1;
    bindTo(c, a, b); pickClose(); E.controlsChanged();
    E.toast(aname(c, a) + '  ' + glyph(b) + (other >= 0 && other !== a ? '   ·   ' + aname(c, other) + '  ' + glyph(was) : ''));
    buildFoot(); paint();
    return true;
}

// ---------------------------------------------------------------- the city map (drawn once, then the markers)
function drawMap(sel) {
    if (!mapBase) mapBase = E.drawCity(960, 560);
    const c = R.map.getContext('2d');
    c.drawImage(mapBase.cv, 0, 0);
    const P = E.places(), X = mapBase.X, Z = mapBase.Z;
    for (let i = 0; i < P.length; i++) {
        const x = X(P[i][2]), z = Z(P[i][3]), on = i === sel;
        c.beginPath(); c.arc(x, z, on ? 11 : 6, 0, 6.2832);
        c.fillStyle = on ? '#f3c14e' : 'rgba(244,239,230,0.75)'; c.fill();
        if (on) { c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke(); c.beginPath(); c.arc(x, z, 20, 0, 6.2832); c.strokeStyle = 'rgba(243,193,78,0.6)'; c.stroke(); }
    }
    const me = E.camXZ();                                      // where the camera is now
    c.save(); c.translate(X(me[0]), Z(me[1])); c.rotate(-me[2]);
    c.beginPath(); c.moveTo(0, 12); c.lineTo(8, -8); c.lineTo(0, -3); c.lineTo(-8, -8); c.closePath();
    c.fillStyle = '#7fe28f'; c.fill(); c.restore();
    const sp = P[sel];
    c.font = '700 26px "Barlow Condensed", Arial'; c.fillStyle = '#f4efe6'; c.textAlign = 'center';
    c.fillText(E.placeName(sel).toUpperCase(), X(sp[2]), Z(sp[3]) - 26);
    // the map's licence (ODbL), in the corner of the map itself
    const rtl = document.documentElement.dir === 'rtl';
    c.font = '500 19px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.72)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr';
    c.fillText(E.t().osm, rtl ? 14 : 960 - 14, 560 - 14);
}

// ---------------------------------------------------------------- input (arrows + OK on the remote; A / B / + on a controller)
export function menuInput(action) {
    if (!menuState.open) return false;
    if (E.ui) E.ui(action === 'confirm' ? 'ok' : action === 'cancel' || action === 'menu' ? 'back' : action === 'left' || action === 'right' ? 'switch' : 'select');
    const t = E.t(), S = E.S();
    if (pick.open) return pickInput(action);
    if (action === 'menu') { openMenu(false); return true; }
    if (action === 'cancel') {
        if (screen === 'main' || screen === 'shop') openMenu(false);
        else { if (screen === 'graphics') E.save(); const up = PARENT[screen]; show(up, LISTS[up].indexOf(screen)); }
        return true;
    }
    const n = screen === 'goto' ? E.places().length : rows.length;
    if (action === 'up' || action === 'down') { focus = (focus + (action === 'down' ? 1 : n - 1)) % n; paint(); return true; }
    if (screen === 'shop') {
        if (action === 'confirm') {
            E.goodUse(rows[focus].id);
            const ids = E.shopRows();                                  // (a business bought: its rows change)
            if (ids.length !== rows.length || ids.some((id, i) => id !== rows[i].id)) show('shop', 0); else paint();
        }
        return true;
    }
    if (screen === 'missions') {
        const m = rows[focus] && rows[focus].m;
        if (action === 'confirm' && m) {
            const r = E.missionGo(m.i);
            if (r === 'set' || r === 'active') { openMenu(false); E.toast(t.ms_set + '  ·  ' + m.title + (m.dist >= 0 ? '  ·  ' + km(m.dist) : '')); return true; }
            if (r === 'off') E.toast(t.ms_off); else if (r === 'job') E.toast(t.ms_job);
            const f = focus; show('missions', f);
        }
        return true;
    }
    if (screen === 'audio') {
        const id = rows[focus].id, dir2 = action === 'right' ? 1 : action === 'left' ? -1 : 0, d2 = document.documentElement.dir === 'rtl' ? -dir2 : dir2, M = E.mix();
        if (id === 'areset') { if (action === 'confirm') { E.mixReset(); E.toast(t.a_resetDone); } }
        else if (id === 'rauto' || id === 'rstop') { if (d2 || action === 'confirm') E.radioOptToggle(id); }
        else if (d2) { M[id] = Math.max(0, Math.min(10, M[id] + d2)); E.mixChanged(id); }
        else if (action === 'confirm') { M[id] = M[id] >= 10 ? 0 : M[id] + 1; E.mixChanged(id); }
        paint(); return true;
    }
    if (screen === 'controls') {
        const r = rows[focus], dir2 = action === 'right' ? 1 : action === 'left' ? -1 : 0, d2 = document.documentElement.dir === 'rtl' ? -dir2 : dir2;
        if (r.id === 'b') { if (action === 'confirm') pickOpen(r.c, r.a); return true; }
        if (r.id === 'invy' && (d2 || action === 'confirm')) { ctl.invY = !ctl.invY; saveControls(); }
        else if (r.id === 'camspd' && (d2 || action === 'confirm')) { ctl.cam = d2 ? Math.max(0, Math.min(CAM_SPEEDS.length - 1, ctl.cam + d2)) : (ctl.cam + 1) % CAM_SPEEDS.length; saveControls(); }
        else if (r.id === 'assist' && (d2 || action === 'confirm')) { ctl.assist = d2 ? Math.max(0, Math.min(10, ctl.assist + d2)) : (ctl.assist + 1) % 11; saveControls(); }
        else if (r.id === 'xcol' && (d2 || action === 'confirm')) { ctl.xcol = (ctl.xcol + (d2 || 1) + XCOLS.length) % XCOLS.length; saveControls(); }
        else if (r.id === 'xsize' && (d2 || action === 'confirm')) { ctl.xsize = d2 ? Math.max(0, Math.min(XSIZES.length - 1, ctl.xsize + d2)) : (ctl.xsize + 1) % XSIZES.length; saveControls(); }
        else if (r.id === 'creset' && action === 'confirm') { resetControls(); E.controlsChanged(); E.toast(t.c_resetDone); }
        paint(); return true;
    }
    const dir = action === 'right' ? 1 : action === 'left' ? -1 : 0;
    const rtl = document.documentElement.dir === 'rtl', d = rtl ? -dir : dir;
    if (LISTS[screen]) {
        const id = rows[focus].id;
        if (d) {
            if (id === 'camera') E.camStep(d); else if (id === 'time') E.todStep(d); else if (id === 'weather') E.weatherStep(d);
            else if (id === 'hud') E.hudToggle(); else if (id === 'hints') E.hintsToggle(); else if (id === 'blood') E.bloodToggle();
            else if (id === 'goto') { const m = E.places().length; placeIdx = (placeIdx + d + m) % m; }
            else if (id === 'graphics') { step(S, 'preset', d); E.changed(false); E.save(); }
            paint(); return true;
        }
        if (action === 'confirm') {
            if (id === 'resume') openMenu(false);
            else if (id === 'radio') { openMenu(false); E.radioWheel(); }
            else if (id === 'settings' || id === 'dev' || id === 'controls' || id === 'audio') show(id, 0);
            else if (id === 'missions') show('missions', -1);
            else if (id === 'blood') { E.bloodToggle(); paint(); }
            else if (id === 'goto') show('goto', placeIdx);
            else if (id === 'graphics') show('graphics', 0);
            else if (id === 'measure') { openMenu(false); E.measure(); }
            else if (id === 'bench') { openMenu(false); E.bench(); }
            else if (id === 'car') { openMenu(false); E.car(); }
            else if (id === 'map') { openMenu(false); E.openMap(); }
            else if (id === 'debug') { E.debugToggle(); paint(); }
            else if (id === 'bug') { openMenu(false); E.bug(); }
            else if (id === 'hud') { E.hudToggle(); paint(); }
            else if (id === 'hints') { E.hintsToggle(); paint(); }
            else if (id === 'story') { if (newT > performance.now()) { newT = 0; openMenu(false); E.newGame(); } else { newT = performance.now() + 4000; paint(); } }
            else if (id === 'camera') { E.camStep(1); paint(); }
            else if (id === 'time') { E.todStep(1); paint(); }
            else if (id === 'weather') { E.weatherStep(1); paint(); }
        }
        return true;
    }
    if (screen === 'goto') {
        if (d) { heightIdx = (heightIdx + d + 3) % 3; paint(); return true; }
        if (action === 'confirm') { placeIdx = focus; openMenu(false); E.goTo(placeIdx, heightIdx); }
        return true;
    }
    const id = rows[focus].id;                               // graphics
    if (id === 'reset') { if (action === 'confirm') { E.reset(); E.changed(true); paint(); } return true; }
    if (d || action === 'confirm') {
        step(S, id, d || 1);
        E.changed(id === 'fps' || id === 'res' || id === 'preset');
        paint();
    }
    return true;
}
export function menuRefresh() { if (menuState.open) paint(); }
