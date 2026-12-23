// The game menu (owner 2026-11-28: "like a 2026 game, premium, nothing cheap"; 0.48.0, owner 2026-12-11: one layout in every
// menu). Every screen is a list on the left and one panel on the right. Under each row's name only its current value, so an open
// menu shows every setting at once; a row's choices are listed in the panel, never under the row. A row is one of:
//  opt  a choice: ◀ ▶ change it at once, OK moves into the panel's list (▲ ▼ choose, OK sets, Back leaves it unchanged)
//  grp  a shop's category (paint, role, upgrades...): its goods in the panel; ◀ ▶ / OK move into it, OK there buys / does it
//       (nothing is bought by ◀ ▶), the panel stays open
//  lvl  a level 0..max (volumes, aim assist): ◀ ▶ a step, OK one up; a big bar in the panel
//  cyc  a value stepped without a list (the dev camera); sub  a page ›; act  does it (a reset asks for a second OK)
//  bind a button (Controls): OK opens the grid of every button over the panel
// Screens: title, main (paused), settings, graphics, controls, audio, hudset, game, dev, goto (the map), missions, shop. Rows
// are described by build(screen) (texts, values, choices); the DOM is built once per screen and paint() only sets texts and
// classes. Nothing here runs per frame: only on a press or a settings change.
import { CUSTOM, countOf, load, modeText, valueText, setIdx, optText, pips } from '../settings.js';
import { DEF_XCOL, POLICE, ACTS, RADIO_ACTS, MOVE_ACTS, FOOT, DRIVE, ctl, XCOLS, XSIZES, bindTo, resetControls, isDefault, glyph, saveControls, KB0, km as KMS, kb, kbBind, kbDefault, resetKeys, saveKeys, keyName, btnText, layout } from '../controls.js';
import { strokeRoute } from './gps.js';
import { ACCENTS, HUD_PARTS, hudOpt, applyTheme, saveHud, resetHud, isDefaultHud } from './theme.js';
import { MAP_CATS, mapIcon, mapState, setMapState } from './mapicons.js';
import { ICON } from './play.js';

let elTitleSub = null, elTitleVer = null;
let E = null, root = null, elTitle = null, elScroll = null, elList = null, elRight = null, elFoot = null, elWhere = null, elWhereSub = null;
let listY = 0, elBar = null, elThumb = null;               // how far the list is scrolled (px, by transform); its scrollbar
let hideT = 0, screen = 'main', focus = 0, rows = [], sig = '', mapBase = null, placeIdx = 0, heightIdx = 0;
let pf = -1;                                               // in the panel: the choice under the cursor (-1: on the list)
let armId = '', armT = 0;                                  // a row that asks for a second OK (a reset, New game) and until when
let MS = [];                                               // the Missions screen's list (E.missions(), when it opens)
let P = {};                                                // the panel's parts
const pick = { open: false, kb: false, c: 0, a: 0, f: 0, el: null, title: null, sub: null, grid: null, tiles: [] };   // the button grid
export const menuState = { open: false, map: false, title: false, top: false };   // title: the title screen; map: a map is on the panel (main.js: no live frames then)

const PARENT = { coopgive: 'coop', coopsay: 'coop', cooptrip: 'main', coop: 'main', settings: 'main', dev: 'main', missions: 'main', graphics: 'settings', controls: 'settings', keys: 'settings', audio: 'settings', hudset: 'settings', game: 'settings', goto: 'dev' };
const PREVIEW = { settings: 1, graphics: 1, controls: 1, keys: 1, audio: 1, hudset: 1, game: 1, dev: 1 };   // a page's row shows that page's rows in the panel
const DENSE = { graphics: 1, controls: 1, keys: 1, audio: 1, hudset: 1, dev: 1 };                    // long pages: smaller rows
const AROWS = ['master', 'fx', 'veh', 'amb', 'music', 'ui', 'radio', 'gps'];      // Settings > Audio (0.8.0)
const MI_CYCLE = [3, 1, 2, 0];                                                   // the map icons' choices: both maps, minimap, city map, off
const PICK_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, -1, 12, 13, 14, 15];       // the grid's buttons, four to a row
const IMPACT = { preset: 3, fps: 3, res: 3, numbers: 0, fx: 3, blur: 1, shadows: 3, surface: 2, build: 3, view: 2, people: 2, cars: 1, carq: 2, reset: 0 };
function shape(b) { return b < 0 ? 'gn' : b >= KB0 ? 'gkb' : b < 4 ? 'gf' : b < 8 ? 'gs' : b < 10 ? 'gx' : b < 12 ? 'gk' : 'gd'; }   // a button's chip: face, shoulder, small, stick, D-pad, none
function chip(b, parent, big) { const g = glyph(b); return el('span', 'bg ' + shape(b) + (g.length > 2 && b >= 0 && b < KB0 ? ' gw' : '') + (big ? ' big' : ''), g, parent); }   // (0.73.0 gw: a word on it, View / Menu)
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
const lab = (x) => typeof x === 'string' ? x : x.t;

export function initMenu(env) {
    E = env;
    root = el('div', 'gm', null, document.body); root.style.display = 'none';
    el('div', 'gm-shade', null, root);
    const top = el('div', 'gm-top', null, root);
    const logo = el('div', 'gm-logo', null, top);
    logo.appendChild(document.createTextNode('Tanger ')); el('b', null, 'City', logo); el('small', null, 'Tanger · Tangier · طنجة', logo);
    const where = el('div', 'gm-where', null, top); elWhere = el('div', null, '', where); elWhereSub = el('span', null, '', where);
    el('div', 'gm-rule', null, root);
    const tl = el('div', 'gt-logo', null, root);                // the title screen's own parts: the big logo, the tag line, the version
    el('div', 'gt-k', 'Tanger', tl); el('div', 'gt-k b', 'City', tl); elTitleSub = el('div', 'gt-sub', '', tl);
    el('div', 'gt-line', null, tl);
    elTitleVer = el('div', 'gt-ver', '', root);
    const left = el('div', 'gm-left', null, root);
    elTitle = el('div', 'gm-title', '', left);
    elScroll = el('div', 'gm-scroll', null, left); elList = el('div', 'gm-list', null, elScroll);
    elBar = el('div', 'gm-bar', null, elScroll); elThumb = el('i', null, null, elBar);
    elRight = el('div', 'gm-right', null, root);
    elFoot = el('div', 'gm-foot', null, root);
    pick.el = el('div', 'gm-pick', null, root);                 // the button grid (Controls), over the panel
    const box = el('div', 'pk-box', null, pick.el);
    pick.title = el('div', 'pk-t', '', box); pick.sub = el('div', 'pk-s', '', box);
    pick.grid = el('div', 'pk-grid', null, box);
    pick.note = el('div', 'pk-n', '', box);
}

// a shop's screen over the city (from play: A / OK at its door)
export function openShop() { openMenu(true); show('shop', 0); }
// the title screen (0.8.5): over the city seen from the air, before play; closes into the game (Continue / New game)
export function openTitle() { menuState.title = true; openMenu(true); show('title', 0); }
function closeTitle() { menuState.title = false; menuState.top = false; openMenu(false); }
export function openMenu(on) {
    if (on === menuState.open) return;
    menuState.open = on;
    if (!on && screen === 'graphics') E.save();
    if (!on) pickClose();
    clearTimeout(hideT);                                       // closed, the menu is out of the page (display: none)
    if (on) { root.style.display = 'block'; if (!menuState.title) show('main', 0); void root.offsetWidth; root.classList.add('on'); }
    else { root.classList.remove('on'); hideT = setTimeout(() => { root.style.display = 'none'; }, 200); }
    E.onOpen(on);
}
export function menuGo(name) { openMenu(true); show(name, 0); }   // (dev: a screen at once)
export function menuRefresh() { if (menuState.open) paint(); }

// ---------------------------------------------------------------- the rows of each screen
function opt(id, n, d, opts, cur, set, o) { const r = { id, k: 'opt', n, d, opts, cur, set, v: cur >= 0 && cur < opts.length ? lab(opts[cur]) : '' }; if (o) Object.assign(r, o); return r; }
function act(id, n, v, d, go, o) { const r = { id, k: 'act', n, v, d, go }; if (o) Object.assign(r, o); return r; }
function sub(id, n, v, d, go, o) { const r = { id, k: 'sub', n, v, d, go }; if (o) Object.assign(r, o); return r; }
function lvl(id, n, d, val, max, v, set) { return { id, k: 'lvl', n, d, val, max, v, set }; }
const OF = (t) => [t.off, t.on];
const pct = (t, m) => m ? m * 10 + ' %' : t.a_off;
function ctlDefault() { return isDefault(FOOT) && isDefault(DRIVE) && isDefault(POLICE) && ctl.vib && !ctl.invY && ctl.cam === 2 && ctl.assist === 5 && ctl.xcol === DEF_XCOL && ctl.xsize === 1; }
function careerSub(t) { return E.career() === 'badge' ? t.ti_crimeSub : t.ti_policeNew; }
function hudSave() { applyTheme(); saveHud(); E.hudChanged(); }
function tripRows(I, t) {   // (0.70.0) the coach with the host: his question, also at the top of Play together
    const V = E.coopInv(); if (!V) return false;
    I.push(act('ct_yes', t.co_tGo.replace('%t', E.coopTown(V.id)), V.price + ' DH', t.p_co_trip, () => E.coopTripAns(true)));
    I.push(act('ct_no', t.co_tStay, t.v_co_tStay, t.p_co_trip, () => E.coopTripAns(false)));
    return true;
}
function build(name) {
    const t = E.t(), S = E.S(), I = [], sec = (s) => I.push({ s }), go = (n) => () => show(n, 0);
    const settingsRow = () => sub('settings', t.n_settings, modeText(S, t), t.p_settings, go('settings'));
    if (name === 'title') {
        if (E.hasSave()) I.push(act('cont', t.n_cont, E.storyText() + '  ·  ' + E.moneyText(), '', () => { closeTitle(); E.titleDone(false); }));
        I.push(act('newg', t.n_newg, E.hasSave() ? t.ti_newSub : t.ti_newFirst, '', () => { closeTitle(); E.titleDone(true); }, { conf: E.hasSave(), confV: t.ti_newConfirm }));
        if (!E.streetOk() && E.career() === 'badge') I.push(act('career', t.ti_crime, t.sd_lock16, '', () => E.street16()));   // (0.57.0: under 16, street life locked)
        else I.push(act('career', E.career() === 'badge' ? t.ti_crime : t.ti_police, careerSub(t), '', () => { closeTitle(); E.careerSwitch(E.career() === 'badge' ? 'underworld' : 'badge'); E.titleDone(false); }));   // (0.40.0)
        I.push(settingsRow());
    } else if (name === 'main') {
        I.push(act('resume', t.n_resume, t.v_resume, t.p_resume, () => openMenu(false)));
        if (E.isCop()) I.push(act('cmds', t.n_cmds, t.v_cmds, t.p_cmds, () => { openMenu(false); E.cmdWheel(); }));   // (0.41.0 the police wheel for the remote)
        else I.push(sub('missions', t.n_missions, E.storyText(), t.p_missions, () => show('missions', -1)));
        if (!(E.pads() > 0)) I.push(act('phone', t.n_phone, t.v_phone, t.p_phone, () => { openMenu(false); E.openPhone(); }));   // (a controller has its own button for it)
        if (E.coopOk()) I.push(sub('coop', t.n_coop, E.coopText(), t.p_coop, go('coop')));   // (0.66.0 Play together: My PC on the same Wi-Fi)
        if (E.radioOk() && E.driving()) I.push(act('radio', t.n_radio, t.v_radio, t.p_radio, () => { openMenu(false); E.radioWheel(); }));
        I.push(settingsRow());
        I.push(act('bug', t.n_bug, t.v_bug, t.p_bug, () => { openMenu(false); E.bug(); }));
        if (E.devOk()) I.push(sub('dev', t.n_dev, t.v_dev, t.p_dev, go('dev')));   // (0.39.4: the owner's profile only)
    } else if (name === 'cooptrip') {   // (0.70.0) the host bought the coach: come along (his own fare) or stay (he leaves the game)
        if (!tripRows(I, t)) I.push(act('ct_none', t.co_tOver, '', '', () => show('main', 0)));
    } else if (name === 'coop') {   // (0.66.0) My PC draws the rooms, the Accept dialog and the errors
        tripRows(I, t);
        if (E.coopOn()) I.push(act('coop_leave', t.co_leave, E.coopText(), t.p_co_leave, () => { E.coopLeave(); show('main', 0); }));
        else {
            I.push(act('coop_host', t.co_host, t.v_co_host, t.p_co_host, () => { openMenu(false); E.coopHost(); }));
            I.push(act('coop_join', t.co_join, t.v_co_join, t.p_co_join, () => { openMenu(false); E.coopJoin(); }));
        }
        if (E.coopGuest()) I.push(act('coop_ff', t.co_ff, (E.coopFF() ? t.on : t.off) + '  ·  ' + t.co_ffHost, t.p_co_ff, () => { }));   // (0.68.0: the host decides)
        else I.push(opt('coop_ff', t.co_ff, t.p_co_ff, OF(t), E.coopFF() ? 1 : 0, (i) => E.coopFFSet(!!i)));
        if (E.coopTeam()) {   // (0.69.0 careers together: gifts face to face, the quick lines, a spot on the map)
            I.push(sub('coopgive', t.n_coopgive, t.v_co_give, t.p_co_give, go('coopgive')));
            I.push(sub('coopsay', t.n_coopsay, t.v_co_say, t.p_co_say, go('coopsay')));
            I.push(act('coop_ping', t.co_pingRow, t.v_co_ping, t.p_co_ping, () => E.coopPing()));
        }
    } else if (name === 'coopgive') {   // (0.69.0) money or the weapon in his hand, next to the friend; the friend takes it with OK
        for (const n of [100, 500, 1000]) { const w = E.coopGiveWhy(1, n); I.push(act('cg_' + n, t.co_giveM.replace('%d', n), w ? t[w].replace('%s', t.co_friend) : '', t.p_co_give, () => E.coopGive(1, n))); }
        const w = E.coopGiveWhy(2, 0); I.push(act('cg_w', t.co_giveW, w ? t[w].replace('%s', t.co_friend) : E.coopWeapon(), t.p_co_give, () => E.coopGive(2, 0)));
    } else if (name === 'coopsay') {   // (0.69.0) the quick lines: shown on the friend's screen
        for (let i = 0; i < E.coopLines; i++) I.push(act('cs_' + i, t['co_l' + i], '', t.p_co_say, () => E.coopSay(i)));
    } else if (name === 'settings') {
        const M = E.mix();
        I.push(sub('graphics', t.n_graphics, modeText(S, t) + '  ·  ' + valueText(S, 'res', t), t.p_graphics, go('graphics')));
        I.push(sub('controls', t.n_controls, ctlDefault() ? t.c_default : t.c_custom, t.p_controls, go('controls')));
        I.push(sub('keys', t.n_keys, kbDefault(FOOT) && kbDefault(DRIVE) && kbDefault(POLICE) && KMS.sens === 5 && !KMS.invY ? t.c_default : t.c_custom, t.p_keys, go('keys')));   // (0.59.0)
        I.push(sub('audio', t.n_audio, t.a_master + '  ·  ' + pct(t, M.master), t.p_audio, go('audio')));
        I.push(sub('hudset', t.n_hudset, hudOpt.on ? t.accents[hudOpt.acc] + '  ·  ' + t.hsizes[hudOpt.size] : t.off, t.p_hudset, go('hudset')));
        I.push(sub('game', t.n_game, E.seasonText() + '  ·  ' + t.n_blood + ' ' + (E.blood() ? t.on : t.off).toLowerCase() + '  ·  ' + E.ageText(), t.p_game, go('game')));
    } else if (name === 'game') {
        I.push(opt('season', t.n_season, t.p_season, t.seasons, E.seasonIdx(), (i) => E.seasonSet(i), { wrap: 1 }));
        I.push(opt('hints', t.n_hints, t.p_hints, OF(t), E.hints() ? 1 : 0, (i) => { if (!!i !== E.hints()) E.hintsToggle(); }));
        I.push(opt('blood', t.n_blood, t.p_blood, OF(t), E.blood() ? 1 : 0, (i) => { if (!!i !== E.blood()) E.bloodToggle(); }));
        I.push(opt('age', t.n_age, t.p_age, E.ageNames(), E.ageIdx(), (i) => E.ageSet(i)));
        I.push(act('mature', t.n_mature, E.matureText(), t.p_mature, () => E.matureToggle()));
    } else if (name === 'dev') {
        sec(t.ds_world);
        I.push(opt('time', t.n_time, t.p_time, t.tods, E.tod(), (i) => E.todSet(i), { wrap: 1 }));
        I.push(opt('weather', t.n_weather, t.p_weather, t.weathers, E.weatherIdx(), (i) => E.weatherSet(i), { wrap: 1 }));
        I.push({ id: 'camera', k: 'cyc', n: t.n_camera, v: E.camText(), d: t.p_camera, step: (d) => E.camStep(d) });
        I.push(sub('goto', t.n_goto, E.placeName(placeIdx) + '  ·  ' + t.heights[heightIdx], t.p_goto, () => show('goto', placeIdx), { step: (d) => { const m = E.places().length; placeIdx = (placeIdx + d + m) % m; }, map: 1 }));
        sec(t.ds_veh);
        I.push(act('car', E.driving() ? t.n_carOut : t.n_car, '', btnText(t.p_car), () => { openMenu(false); E.car(); }));
        I.push(opt('spawn', t.n_spawn, t.p_spawn, E.spawnNames(), E.spawnIdx(), (i) => { E.spawnSet(i); openMenu(false); E.spawn(); }, { step: (d) => E.spawnStep(d) }));   // (OK in the panel: that one, now)
        I.push(opt('carlod', t.n_carlod, t.p_carlod, t.cl_lv, E.carlodIdx(), (i) => E.carlodSet(i)));
        I.push(opt('carview', t.n_carview, t.p_carview, t.cv_md, E.carviewIdx(), (i) => E.carviewSet(i)));
        sec(t.ds_tests);
        I.push(act('bench', t.n_bench, t.v_bench, t.p_bench, () => { openMenu(false); E.bench(); }));
        I.push(act('measure', t.n_measure, t.v_measure, t.p_measure, () => { openMenu(false); E.measure(); }));
        I.push(act('playrec', t.n_playrec, t.v_playrec, t.p_playrec, () => { openMenu(false); E.playrec(); }));
        if (E.know) I.push(act('know', t.n_know, t.v_know, t.p_know, () => { openMenu(false); E.know(); }));
        sec(t.ds_debug);
        I.push(opt('debug', t.n_debug, t.p_debug, OF(t), E.debug() ? 1 : 0, (i) => { if (!!i !== E.debug()) E.debugToggle(); }));
        I.push(act('fightlab', t.n_fightlab, E.fightlab() ? t.on : t.off, t.p_fightlab, () => { E.fightToggle(); openMenu(false); }));
    } else if (name === 'graphics') {
        const G = (id) => {
            const n = id === 'preset' ? (E.conOk() ? 4 : 3) : countOf(S, id), L = [];
            for (let i = 0; i < n; i++) L.push(id === 'preset' ? { t: t.presets[i], v: t['pc_' + i] } : optText(S, id, i, t));
            const cus = id === 'preset' && S.preset === CUSTOM;
            return opt(id, t['o_' + id], id === 'preset' ? t['d_preset' + Math.min(S.preset, CUSTOM)] : t['d_' + id], L, cus ? -1 : pips(S, id)[0],
                (i) => { setIdx(S, id, i); E.changed(id === 'fps' || id === 'res' || id === 'preset'); E.save(); }, cus ? { v: t.presets[CUSTOM] } : null);
        };
        I.push(G('preset'));
        sec(t.s_display); for (const id of ['fps', 'res', 'numbers']) I.push(G(id));
        sec(t.s_detail); if (E.conOk()) { I.push(G('fx')); if (S.fx) I.push(G('blur')); }                      // (0.78.0: an Xbox, a strong PC)
        for (const id of ['shadows', 'surface', 'build', 'view', 'people', 'cars', 'carq']) I.push(G(id));
        sec('');
        I.push(act('reset', t.o_reset, '', t.d_reset, () => { E.reset(); E.changed(true); E.save(); }, { conf: 1 }));
    } else if (name === 'controls') {
        for (let c = 0; c < 3; c++) {
            if (c === POLICE && !E.isCop()) continue;                                   // (0.46.3 the officer's buttons: the police career only)
            sec(c === POLICE ? t.c_police : c ? t.c_drive : t.c_foot);
            const order = ACTS[c].map((id, i) => i), k = ACTS[c].indexOf('kick');       // (0.21.1: the kick listed right under the strike)
            if (k >= 0) { order.splice(k, 1); order.splice(ACTS[c].indexOf('attack') + 1, 0, k); }
            for (const a of order) {
                if (c === DRIVE && RADIO_ACTS.indexOf(a) >= 0 && !E.radioOk()) continue;   // (the car radio: only with MyPC.music)
                if (MOVE_ACTS[c].indexOf(a) >= 0) continue;                                  // (0.9.0: the D-pad is shortcuts, not walking)
                I.push({ id: 'b' + c + '_' + a, k: 'bind', c, a, n: t['a_' + ACTS[c][a]], v: glyph(ctl.b[c][a]), chip: ctl.b[c][a], d: c === POLICE ? t.c_policeP : c ? t.c_driveP : t.c_footP });
            }
        }
        sec(t.c_cam);
        I.push(opt('invy', t.c_invy, t.c_invyP, OF(t), ctl.invY ? 1 : 0, (i) => { ctl.invY = !!i; saveControls(); }));
        I.push(opt('camspd', t.c_camspd, t.c_camspdP, t.camSpdV, ctl.cam, (i) => { ctl.cam = i; saveControls(); }));
        if (E.canRumble()) I.push(opt('vib', t.c_vib, t.c_vibP, OF(t), ctl.vib ? 1 : 0, (i) => { ctl.vib = !!i; saveControls(); if (i) E.buzz(0.6, 0.6, 200); }));   // (0.73.0: where the controller can)
        sec(t.c_aim);                                                                    // (0.8.2: the free aim's assist and crosshair)
        I.push(lvl('assist', t.c_assist, t.c_assistP, ctl.assist, 10, ctl.assist ? '⁦' + ctl.assist + ' / 10⁩' : t.a_off, (v) => { ctl.assist = v; saveControls(); }));   // (the number isolated left-to-right)
        I.push(opt('xcol', t.c_xcol, t.c_xcolP, t.xcolV.map((x, q) => ({ t: x, sw: XCOLS[q][0] })), ctl.xcol, (i) => { ctl.xcol = i; saveControls(); }, { xh: 1, wrap: 1 }));
        I.push(opt('xsize', t.c_xsize, t.c_xsizeP, t.xsizeV, ctl.xsize, (i) => { ctl.xsize = i; saveControls(); }, { xh: 1 }));
        sec('');
        I.push(act('creset', t.c_reset, '', t.c_resetP, () => { resetControls(); E.controlsChanged(); E.toast(t.c_resetDone); }, { conf: 1 }));
    } else if (name === 'keys') {                            // (0.59.0) the keyboard and the mouse: every action, walking and steering too
        for (let c = 0; c < 3; c++) {
            if (c === POLICE && !E.isCop()) continue;
            sec(c === POLICE ? t.c_police : c ? t.c_drive : t.c_foot);
            const order = ACTS[c].map((id, i) => i), k = ACTS[c].indexOf('kick');
            if (k >= 0) { order.splice(k, 1); order.splice(ACTS[c].indexOf('attack') + 1, 0, k); }
            for (const m of MOVE_ACTS[c].slice().reverse()) { order.splice(order.indexOf(m), 1); order.unshift(m); }   // (walking / steering first)
            for (const a of order) {
                if (c === DRIVE && RADIO_ACTS.indexOf(a) >= 0 && !E.radioOk()) continue;
                I.push({ id: 'k' + c + '_' + a, k: 'kbind', c, a, n: t['a_' + ACTS[c][a]], v: keyName(kb.b[c][a]), chip: kb.b[c][a], d: c === POLICE ? t.km_policeP : c ? t.km_driveP : t.km_footP });
            }
        }
        sec(t.km_mouse);
        I.push(lvl('msens', t.km_sens, t.km_sensP, KMS.sens, 10, '⁦' + KMS.sens + ' / 10⁩', (v) => { KMS.sens = Math.max(1, v); saveKeys(); }));
        I.push(opt('minv', t.km_inv, t.km_invP, OF(t), KMS.invY ? 1 : 0, (i) => { KMS.invY = !!i; saveKeys(); }));
        sec('');
        I.push(act('kreset', t.km_reset, '', t.km_resetP, () => { resetKeys(); E.controlsChanged(); E.toast(t.km_resetDone); }, { conf: 1 }));
    } else if (name === 'audio') {
        const M = E.mix();
        sec(t.s_audio);
        for (const id of AROWS) I.push(lvl(id, t[(id === 'radio' || id === 'gps' ? 'a_v' : 'a_') + id], t['ad_' + id], M[id], 10, pct(t, M[id]), (v) => { M[id] = v; E.mixChanged(id); }));   // (0.16.36: a_radio / a_gps are actions)
        if (E.radioOk()) {
            sec(t.s_radio);
            for (const id of ['rauto', 'rstop']) I.push(opt(id, t['a_' + id], t['ad_' + id], OF(t), E.radioOpt(id) ? 1 : 0, (i) => { if (!!i !== !!E.radioOpt(id)) E.radioOptToggle(id); }));
        }
        sec('');
        I.push(act('areset', t.a_areset, '', t.ad_areset, () => { E.mixReset(); E.toast(t.a_resetDone); }, { conf: 1 }));
    } else if (name === 'hudset') {
        const off = !hudOpt.on;
        sec(t.s_hlook);
        I.push(opt('on', t.h_on, t.hd_on, OF(t), hudOpt.on ? 1 : 0, (i) => { hudOpt.on = !!i; hudSave(); }));
        I.push(opt('size', t.h_size, t.hd_size, t.hsizes, hudOpt.size, (i) => { hudOpt.size = i; hudSave(); }, { dim: off }));
        I.push(opt('acc', t.h_acc, t.hd_acc, t.accents.map((x, q) => ({ t: x, sw: ACCENTS[q][1] })), hudOpt.acc, (i) => { hudOpt.acc = i; hudSave(); }, { wrap: 1 }));
        sec(t.s_hshow);
        for (const p of HUD_PARTS) I.push(opt(p, t['h_' + p], t['hd_' + p] || '', OF(t), hudOpt[p] ? 1 : 0, (i) => { hudOpt[p] = !!i; hudSave(); }, { dim: off }));
        sec(t.s_hmap);                                                                   // (0.16.22: the map icons, each kind)
        for (let ci = 0; ci < MAP_CATS.length; ci++) I.push(opt('mi' + ci, t[MAP_CATS[ci][2]], t.hd_mapi, MI_CYCLE.map(k => t.mi_s[k]), MI_CYCLE.indexOf(mapState(ci)), (i) => { setMapState(ci, MI_CYCLE[i]); hudSave(); }, { icon: ci }));
        sec('');
        I.push(act('hreset', t.h_hreset, '', t.hd_hreset || '', () => { resetHud(); hudSave(); E.toast(t.h_resetDone); }, { conf: 1 }));
    } else if (name === 'shop') {                             // a shop, a safehouse, a garage, the station (src/sim/shops.js shopMenu)
        for (const e of E.shopMenu()) {
            if (typeof e === 'string') { const v = E.goodValue(e); I.push(act(e, E.goodName(e), v, E.goodText(e), () => shopUse(e), { big: v, tiles: E.goodInfo(e) })); }
            else if (e.s) sec(t['ss_' + e.s] || '');
            else {
                const ids = e.ids, opts = ids.map(id => ({ t: E.goodName(id), v: E.goodValue(id), cur: E.goodCur(id), lock: E.goodLock(id), sw: E.goodSwatch(id) }));
                I.push({ id: 'g:' + e.g, k: 'grp', n: t['g_' + e.g], v: E.groupValue(e.g, ids), d: t['gd_' + e.g], ids, opts, cur: opts.findIndex(o => o.cur), set: (i) => shopUse(ids[i]) });
            }
        }
        if (!I.some(r => r.s === undefined)) I.push(act('none', t.st_nothing, '', '', () => {}));
    }
    return I;
}
function shopUse(id) { E.goodUse(id); }

// ---------------------------------------------------------------- screens
function signature(items) { let s = ''; for (const r of items) s += (r.s !== undefined ? '§' + r.s : r.id) + '|'; return s; }
function render(items) {
    elList.textContent = ''; rows = []; listY = -1;
    for (const r of items) {
        if (r.s !== undefined) { el('div', 'gs-sec', r.s, elList); continue; }
        const e = el('div', 'gm-item' + (r.k === 'sub' ? ' sub' : '') + (r.k === 'bind' || r.k === 'kbind' ? ' ck' : ''), null, elList);
        const l = el('div', 'l', null, e);
        if (r.icon !== undefined) { const cv = el('canvas', 'mi', null, l); cv.width = cv.height = 64; mapIcon(cv.getContext('2d'), r.icon, 32, 32, 26); }
        const n = el('span', null, r.n, l);
        rows.push({ el: e, n, v: el('div', 'v', '', e), d: r, chipB: -2 });
    }
}
function show(name, f) {
    screen = name; pf = -1; armId = ''; sig = '';
    menuState.top = name === 'title';
    if (menuState.title && E.back) E.back(name !== 'title');      // the title screen: Back is My PC's (Quit)
    const t = E.t();
    root.classList.toggle('title', name === 'title');
    pickClose();
    elList.className = 'gm-list' + (name === 'goto' ? ' go-list' : DENSE[name] ? ' dense' : '');
    elTitle.textContent = name === 'title' ? '' : name === 'main' ? t.n_pause : name === 'shop' ? E.shopTitle() : t['n_' + name] || '';
    focus = typeof f === 'number' ? f : 0;
    if (name === 'missions') {
        elList.textContent = ''; rows = []; listY = -1;
        MS = E.missions();
        el('div', 'gs-sec', t.ms_act, elList);
        for (const m of MS) {
            const r = el('div', 'gm-item ms s' + m.st, null, elList);
            const l = el('div', 'l', null, r); el('i', 'dot', null, l);
            l.appendChild(document.createTextNode(m.st === 3 ? t.ms_mission + ' ' + (m.i + 1) : m.title));
            rows.push({ id: 'm' + m.i, el: r, v: el('div', 'v', '', r), m });
        }
        if (!MS.length) { const r = el('div', 'gm-item', null, elList); el('div', 'l', t.storyEnd, r); rows.push({ id: 'none', el: r, v: el('div', 'v', '', r) }); }
        if (focus < 0) {                                       // it opens on the mission to play now
            focus = 0;
            for (let k = 0; k < rows.length; k++) if (rows[k].m && (rows[k].m.st === 1 || rows[k].m.st === 2)) { focus = k; break; } else if (rows[k].m && rows[k].m.st === 0) focus = k;
        }
    } else if (name === 'goto') {
        elList.textContent = ''; rows = []; listY = -1;
        for (let k = 0, n = E.places().length; k < n; k++) { const r = el('div', 'gm-item', null, elList); el('div', 'l', E.placeName(k), r); rows.push({ id: 'p' + k, el: r, v: el('div', 'v', '', r) }); }
    } else {
        const items = build(name); sig = signature(items); render(items);
        if (typeof f === 'string') focus = Math.max(0, rows.findIndex(R => R.d.id === f));
    }
    focus = Math.max(0, Math.min(rows.length - 1, focus));
    buildRight(); paint();
}
function buildRight() {
    elRight.textContent = ''; P = {}; menuState.map = false;
    if (screen === 'title') return;
    const t = E.t(), card = el('div', 'gm-card', null, elRight);
    P.h = el('h2', null, '', card);
    if (screen === 'missions') {
        P.tag = el('div', 'ms-tag', '', card);
        P.p = el('p', null, '', card);
        P.info = el('div', 'ms-info', null, card);
        P.objs = el('div', 'ms-objs', null, card);
        P.map = el('canvas', 'gm-map ms-map', null, card); P.map.width = 960; P.map.height = 280;
        return;
    }
    P.big = el('div', 'gm-big', '', card);
    P.p = el('p', null, '', card);
    if (screen === 'goto') { mapParts(card, t); return; }
    P.lvl = el('div', 'gm-lvl', null, card); P.lvlN = -1;
    if (screen === 'controls') P.xh = el('div', 'gm-xh', null, card);
    P.opts = el('div', 'gm-opts', null, card); P.optKey = ''; P.optEls = [];
    P.tiles = el('div', 'gm-tiles', null, card); P.tileKey = '';
    if (screen === 'graphics') {
        P.imp = el('div', 'gs-impact', null, card); el('span', null, t.impact, P.imp); P.impDots = [];
        for (let k = 0; k < 3; k++) P.impDots.push(el('i', null, null, P.imp));
        const ld = el('div', 'gs-load', null, card);
        el('div', 't', t.l_title, ld);
        const m = el('div', 'gs-meter', null, ld); P.meter = el('i', null, null, m);
        P.verdict = el('div', 'gs-verdict', '', ld);
        card.classList.add('gfx');                                    // (0.78.0: closer together: four presets and the load meter fit; what stood under it is in the list and the title line)
    }
    if (screen === 'controls') {
        P.pad = el('div', 'ck-pad', null, card); P.pad.innerHTML = PAD_SVG; P.padB = {}; padFor = '';
        const B = P.pad.querySelectorAll('[data-b]'); for (let k = 0; k < B.length; k++) P.padB[B[k].getAttribute('data-b')] = B[k];
        P.note = el('div', 'ck-note', btnText(t.c_sticks), card);
    }
    if (screen === 'keys') P.note = el('div', 'ck-note', t.km_note, card);
    if (screen === 'hudset') buildPreview(card);
    if (screen === 'dev') mapParts(card, t);
}
function mapParts(card, t) {
    P.map = el('canvas', 'gm-map', null, card); P.map.width = 960; P.map.height = 560;
    P.chips = el('div', 'gm-chips', null, card); P.chipEls = [];
    for (let k = 0; k < 3; k++) P.chipEls.push(el('div', 'gm-chip', t.heights[k], P.chips));
}
function buildFoot() {
    const t = E.t(), kmo = KMS.on, pad = !kmo && E.pads() > 0, A = kmo ? '↵' : pad ? 'A' : 'OK', B = kmo ? 'Esc' : pad ? 'B' : '↩';   // (0.59.0: Enter / Esc on a keyboard)
    elFoot.textContent = '';
    const hint = (key, cls, text) => { const s = el('span', null, null, elFoot); el('span', 'k ' + (cls || ''), key, s); s.appendChild(document.createTextNode(text)); };
    if (pick.open && pick.kb) { hint('Esc', 'b', t.f_cancel); hint('⌫', '', t.f_nokey); return; }
    if (pick.open) { hint(A, 'a', t.f_assign); hint(B, 'b', t.f_cancel); hint('◀ ▶ ▲ ▼', '', t.f_choose); return; }
    if (screen === 'missions') {
        const m = rows[focus] && rows[focus].m;
        hint(A, 'a', m && m.st === 1 && !m.auto ? (m.tracked ? t.f_untrack : t.f_track) : m && m.st === 2 ? t.f_track : t.f_select);
        hint(B, 'b', t.f_back); hint('▲ ▼', '', t.f_choose); return;
    }
    if (screen === 'goto') { hint(A, 'a', t.f_go); hint(B, 'b', t.f_back); hint('◀ ▶', '', t.go_height); hint('▲ ▼', '', t.f_choose); return; }
    if (pf >= 0) { hint(A, 'a', screen === 'shop' ? t.f_take : t.f_set); hint(B, 'b', t.f_back); hint('▲ ▼', '', t.f_choose); return; }
    const r = rows[focus] && rows[focus].d;
    hint(A, 'a', !r ? t.f_select : r.k === 'opt' || r.k === 'grp' ? t.f_options : r.k === 'sub' ? t.f_open : r.k === 'bind' || r.k === 'kbind' ? t.f_change : t.f_select);
    if (screen === 'title') { hint('▲ ▼', '', t.f_choose); return; }
    hint(B, 'b', screen === 'main' ? t.f_resume : screen === 'shop' ? t.f_leave : t.f_back);
    if (r && (r.k === 'opt' || r.k === 'lvl' || r.k === 'cyc' || r.step)) hint('◀ ▶', '', screen === 'dev' && r.id === 'goto' ? t.f_place : t.f_change);
    hint('▲ ▼', '', t.f_choose);
}

// ---------------------------------------------------------------- painting (text and classes only)
function paint() {
    const t = E.t(), S = E.S();
    setText(elWhere, E.where()); setText(elWhereSub, t.tods[E.tod()] + '  ·  ' + E.weatherText() + '  ·  ' + modeText(S, t));
    if (screen === 'missions') { paintMissions(t); buildFoot(); follow(); return; }
    if (screen === 'goto') {
        for (let k = 0; k < rows.length; k++) { rows[k].el.classList.toggle('f', k === focus); setText(rows[k].v, E.placeArea(k)); }
        setText(P.h, E.placeName(focus)); P.big.style.display = 'none'; setText(P.p, E.placeArea(focus));
        for (let k = 0; k < 3; k++) P.chipEls[k].classList.toggle('on', k === heightIdx);
        drawMap(focus); menuState.map = true; buildFoot(); follow(); return;
    }
    const items = build(screen), s = signature(items);
    if (s !== sig) { sig = s; render(items); focus = Math.max(0, Math.min(rows.length - 1, focus)); if (pf >= 0 && !(rows[focus].d.opts && pf < rows[focus].d.opts.length)) pf = -1; }
    else { let k = 0; for (const r of items) if (r.s === undefined) rows[k++].d = r; }
    if (screen === 'shop') setText(elTitle, E.shopTitle());
    const now = performance.now();
    for (let k = 0; k < rows.length; k++) {
        const R0 = rows[k], r = R0.d;
        R0.el.classList.toggle('f', k === focus); R0.el.classList.toggle('held', k === focus && pf >= 0); R0.el.classList.toggle('dim', !!r.dim);
        setText(R0.n, r.n);
        if (r.k === 'bind' || r.k === 'kbind') { const key = r.k === 'kbind' ? r.chip + ':' + r.v : r.chip; if (R0.chipB !== key) { R0.v.textContent = ''; chip(r.chip, R0.v); R0.chipB = key; } }   // (a key's name: learnt from the keyboard)
        else setText(R0.v, armId === r.id && armT > now ? r.confV || t.f_again : r.v || '');
    }
    if (screen === 'title') { setText(elTitleSub, t.ti_tag); setText(elTitleVer, 'v' + E.version()); buildFoot(); follow(); return; }
    paintPanel(t, S);
    buildFoot(); follow();
}
function paintPanel(t, S) {
    const R0 = rows[focus]; if (!R0) return;
    const r = R0.d, inP = pf >= 0 && !!r.opts;
    setText(P.h, r.n);
    const p = r.k === 'grp' ? (inP ? E.goodText(r.ids[pf]) : (r.d || '') + '   ·   ' + t.st_money + ': ' + E.moneyText()) : r.d || '';
    setText(P.p, p); P.p.style.display = p ? '' : 'none';
    const big = r.k === 'lvl' || r.k === 'cyc' ? r.v : r.k === 'act' && r.big ? r.big : '';
    setText(P.big, big); P.big.style.display = big ? '' : 'none';
    P.lvl.style.display = r.k === 'lvl' ? '' : 'none';
    if (r.k === 'lvl') {
        if (P.lvlN !== r.max) { P.lvl.textContent = ''; for (let q = 0; q < r.max; q++) el('i', null, null, P.lvl); P.lvlN = r.max; }
        for (let q = 0; q < r.max; q++) P.lvl.children[q].classList.toggle('on', q < r.val);
    }
    let L = r.opts || null, ro = false;
    if (!L && r.k === 'sub' && PREVIEW[r.id]) { L = build(r.id).filter(x => x.s === undefined).slice(0, 9).map(x => ({ t: x.n, v: x.v })); ro = true; }   // a page: its rows and their values, to read
    if (screen === 'controls' && r.k === 'bind') L = null;
    paintOpts(L, ro, inP ? pf : -1, r);
    paintTiles(r.tiles);
    if (screen === 'graphics') {
        for (let k = 0; k < 3; k++) P.impDots[k].classList.toggle('on', k < (IMPACT[r.id] || 0));
        P.imp.style.display = IMPACT[r.id] ? '' : 'none';
        const Ld = load(S, E.tier());
        P.meter.style.transform = 'scaleX(' + Math.max(0.04, Math.min(1, Ld / 1.4)).toFixed(3) + ')';
        setText(P.verdict, Ld <= 1 ? t.l_ok : Ld <= 1.3 ? t.l_mid : t.l_high);
        P.verdict.style.color = Ld <= 1 ? 'var(--ok)' : Ld <= 1.3 ? 'var(--warn)' : 'var(--bad)';
    }
    if (screen === 'controls') paintControls(t, r);
    if (screen === 'keys') paintKeys(t, r);
    if (screen === 'hudset') paintPreview();
    if (P.map && screen === 'dev') {
        const on = !!r.map;
        P.map.style.display = P.chips.style.display = on ? '' : 'none'; menuState.map = on;
        if (on) { drawMap(placeIdx); for (let k = 0; k < 3; k++) P.chipEls[k].classList.toggle('on', k === heightIdx); }
    }
}
// the panel's list: a row's choices (✓ the one now, gold the one under the cursor) or a page's rows to read
function paintOpts(L, ro, f, r) {
    const box = P.opts;
    if (!L || !L.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    let key = ro ? 'r' : 'o'; for (const o of L) key += '|' + lab(o) + (o.sw || '');
    if (key !== P.optKey) {
        P.optKey = key; box.textContent = ''; box.className = 'gm-opts' + (ro ? ' ro' : '') + (L.length > (screen === 'graphics' ? 5 : 7) ? ' two' : ''); P.optEls = []; box.style.setProperty('--rows', Math.ceil(L.length / 2));
        for (const o of L) { const e = el('div', 'op', null, box); el('span', 'ck', '', e); if (o.sw) el('span', 'sw', null, e).style.background = o.sw; el('span', 'ot', lab(o), e); el('small', null, '', e); P.optEls.push(e); }
        box.scrollTop = 0;
    }
    for (let k = 0; k < L.length; k++) {
        const o = L[k], e = P.optEls[k], cur = !ro && (r.k === 'grp' ? !!o.cur : k === r.cur);
        e.classList.toggle('cur', cur); e.classList.toggle('f', k === f); e.classList.toggle('lock', !!o.lock);
        setText(e.firstChild, cur ? '✓' : ''); setText(e.lastChild, o.v || '');
    }
    const fe = P.optEls[f >= 0 ? f : Math.max(0, r.cur | 0)];       // keep the chosen one in view
    if (fe) {
        const y = fe.offsetTop, h = fe.offsetHeight;
        if (y < box.scrollTop) box.scrollTop = y; else if (y + h > box.scrollTop + box.clientHeight) box.scrollTop = y + h - box.clientHeight;
    }
}
function paintTiles(T) {                                       // the service record's numbers (the station)
    const box = P.tiles;
    if (!T || !T.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    const key = T.map(x => x[0] + x[1]).join('|'); if (key === P.tileKey) return; P.tileKey = key;
    box.textContent = '';
    for (const x of T) { const d = el('div', null, null, box); el('b', null, String(x[1]), d); el('span', null, x[0], d); }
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

// ---------------------------------------------------------------- input (arrows + OK on the remote; A / B / + on a controller)
export function menuInput(action) {
    if (!menuState.open) return false;
    if (E.ui) E.ui(action === 'confirm' ? 'ok' : action === 'cancel' || action === 'menu' ? 'back' : action === 'left' || action === 'right' ? 'switch' : 'select');
    if (pick.open) return pickInput(action);
    if (action === 'menu') { if (!menuState.title) openMenu(false); return true; }
    const t = E.t(), dir = action === 'right' ? 1 : action === 'left' ? -1 : 0, d = document.documentElement.dir === 'rtl' ? -dir : dir;
    if (screen === 'missions') return missionsInput(action, t);
    if (screen === 'goto') {
        if (action === 'cancel') { show('dev', 'goto'); return true; }
        if (action === 'up' || action === 'down') { const n = rows.length; focus = (focus + (action === 'down' ? 1 : n - 1)) % n; paint(); return true; }
        if (d) { heightIdx = (heightIdx + d + 3) % 3; paint(); return true; }
        if (action === 'confirm') { placeIdx = focus; openMenu(false); E.goTo(placeIdx, heightIdx); }
        return true;
    }
    const r = rows[focus] && rows[focus].d;
    if (pf >= 0 && r && r.opts) {                             // in the panel's list
        const n = r.opts.length;
        if (action === 'cancel') { pf = -1; paint(); return true; }
        if (action === 'up' || action === 'down') { pf = (pf + (action === 'down' ? 1 : n - 1)) % n; paint(); return true; }
        if (d && n > 7) { const h = Math.ceil(n / 2); pf = pf < h ? Math.min(n - 1, pf + h) : pf - h; paint(); return true; }   // (two columns: across)
        if (action === 'confirm') { const i = pf; if (r.k === 'opt') pf = -1; r.set(i); if (menuState.open) paint(); }
        return true;
    }
    if (action === 'cancel') {
        if (screen === 'title') return false;                 // the first screen: Back is My PC's (guide, section 11)
        if (screen === 'main' || screen === 'shop') openMenu(false);
        else { if (screen === 'graphics') E.save(); show(screen === 'settings' && menuState.title ? 'title' : PARENT[screen], screen); }
        return true;
    }
    if (!r) return true;
    if (action === 'up' || action === 'down') { const n = rows.length; focus = (focus + (action === 'down' ? 1 : n - 1)) % n; armId = ''; paint(); return true; }
    if (d) {
        if (r.k === 'opt' && !r.step) { const n = r.opts.length, i = r.cur < 0 ? (d > 0 ? 0 : n - 1) : n === 2 ? 1 - r.cur : r.wrap ? (r.cur + d + n) % n : Math.max(0, Math.min(n - 1, r.cur + d)); if (i !== r.cur) r.set(i); }   // (wrap: a cycle, season, colours)
        else if (r.k === 'grp') { const n = r.opts.length; pf = r.cur < 0 ? (d > 0 ? 0 : n - 1) : ((r.cur + d) % n + n) % n; }   // (browse: nothing is bought)
        else if (r.k === 'lvl') r.set(Math.max(0, Math.min(r.max, r.val + d)));
        else if (r.step) r.step(d);
        if (menuState.open) paint(); return true;
    }
    if (action !== 'confirm') return true;
    if (r.k === 'opt' || r.k === 'grp') pf = Math.max(0, r.cur);
    else if (r.k === 'lvl') r.set(r.val >= r.max ? 0 : r.val + 1);
    else if (r.k === 'cyc') r.step(1);
    else if (r.k === 'bind') { pickOpen(r.c, r.a); return true; }
    else if (r.k === 'kbind') { capOpen(r.c, r.a); return true; }
    else if (r.conf && !(armId === r.id && armT > performance.now())) { armId = r.id; armT = performance.now() + 4000; }
    else { armId = ''; const s0 = screen; r.go(); if (screen !== s0) return true; }
    if (menuState.open) paint();
    return true;
}
function missionsInput(action, t) {
    if (action === 'cancel') { show('main', 'missions'); return true; }
    if (action === 'up' || action === 'down') { const n = rows.length; focus = (focus + (action === 'down' ? 1 : n - 1)) % n; paint(); return true; }
    const m = rows[focus] && rows[focus].m;
    if (action === 'confirm' && m) {
        const r = E.missionGo(m.i);
        if (r === 'set' || r === 'active') { openMenu(false); E.toast(t.ms_set + '  ·  ' + m.title + (m.dist >= 0 ? '  ·  ' + km(m.dist) : '')); return true; }
        if (r === 'off') E.toast(t.ms_off); else if (r === 'job') E.toast(t.ms_job);
        show('missions', focus);
    }
    return true;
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
        setText(r.v, m.st === 0 ? t.ms_done : m.st === 3 ? t.ms_locked : m.st === 2 ? t.ms_active + (now ? '  ·  ' + now : '')
            : m.auto ? t.ms_auto : placeOf(m) + '  ·  ' + km(m.dist));
    }
    const r = rows[focus], m = r && r.m;
    if (!m) { setText(P.h, t.storyEnd); setText(P.tag, ''); setText(P.p, ''); P.info.textContent = ''; P.objs.textContent = ''; P.map.style.display = 'none'; return; }
    setText(P.h, m.st === 3 ? t.ms_mission + ' ' + (m.i + 1) : m.title);
    P.tag.className = 'ms-tag s' + m.st + (m.tracked ? ' trk' : '');
    setText(P.tag, [t.ms_done, t.ms_avail, t.ms_active, t.ms_locked][m.st] + (m.st === 1 || m.st === 2 ? '  ·  ' + (m.tracked ? t.ms_tracking : m.auto ? t.ms_auto : t.ms_notrack) : ''));
    setText(P.p, m.st === 3 ? t.ms_lockedP : m.brief);
    P.info.textContent = '';
    if (m.st !== 3) {
        infoRow(P.info, t.ms_where, m.auto && m.x === null ? t.ms_auto : placeOf(m) + (m.dist >= 0 ? '  ·  ' + km(m.dist) : ''));
        if (m.pay || m.rep) infoRow(P.info, m.pay < 0 ? t.ms_pay : t.ms_reward, (m.pay > 0 ? '+' + m.pay + ' DH' : m.pay < 0 ? -m.pay + ' DH' : '') + (m.rep ? (m.pay ? '  ·  ' : '') + '+' + m.rep + ' ' + t.ms_rep : ''));
    }
    P.objs.textContent = '';
    if (m.objs.length) {
        el('div', 'oh', t.ms_objs, P.objs);
        for (const o of m.objs) { const q = el('div', 'o' + (o.done ? ' done' : o.now ? ' now' : ''), null, P.objs); el('i', null, o.done ? '✓' : '▸', q); q.appendChild(document.createTextNode(o.t)); }
    }
    const showMap = m.x !== null && (m.st === 1 || m.st === 2);       // (where to go: the next one, the running one's target)
    P.map.style.display = showMap ? '' : 'none'; menuState.map = showMap;
    if (showMap) drawMissionMap(m);
}
// the map around him and the place (the whole city drawn once, large, then the part that holds both, with a margin)
function drawMissionMap(m) {
    if (!msBase) msBase = E.drawCity(1920, 840);
    const c = P.map.getContext('2d'), W = P.map.width, H = P.map.height, BX = msBase.X, BZ = msBase.Z, me = E.camXZ();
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
    if (G && Math.abs(G.tx - m.x) + Math.abs(G.tz - m.z) < 2) strokeRoute(c, G.route, G.rn, X, Z, 6);   // the GPS route itself (gold)
    else { c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeStyle = 'rgba(31,168,116,0.75)'; c.beginPath(); c.moveTo(px, pz); c.lineTo(x, z); c.stroke(); c.setLineDash([]); }
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#f3c14e';   // (the accent colour, never hard-coded)
    c.beginPath(); c.arc(x, z, 26, 0, 6.2832); c.globalAlpha = 0.22; c.fillStyle = acc; c.fill(); c.globalAlpha = 1;
    c.beginPath(); c.arc(x, z, 11, 0, 6.2832); c.fillStyle = acc; c.fill(); c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke();
    c.save(); c.translate(px, pz); c.rotate(-me[2]);
    c.beginPath(); c.moveTo(0, 13); c.lineTo(9, -9); c.lineTo(0, -3); c.lineTo(-9, -9); c.closePath();
    c.fillStyle = '#7fe28f'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#060a11'; c.stroke(); c.restore();
    const rtl = document.documentElement.dir === 'rtl';
    c.font = '500 17px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.72)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr';
    c.fillText(E.t().osm, rtl ? 12 : W - 12, H - 10);
}

// ---------------------------------------------------------------- Controls (0.6.4)
// a generic controller drawn for the panel (an original shape): the focused action's button lights up in the accent colour,
// the buttons used by the set show white, the free ones grey; + (the menu) is fixed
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
    + '<g class="fixed" data-b="9"><circle class="k" cx="236" cy="74" r="10"/><text x="236" y="79">+</text></g>'
    + '</svg>';
// (0.73.0) the picture as his controller is: the names printed on it, and A B X Y (✕ ○ □ △) where an Xbox or a PlayStation pad has them:
// A at the bottom, B on the right, X on the left, Y on top (a Nintendo pad: A right, B bottom, X top, Y left)
const FACE_N = [[334, 94], [306, 122], [306, 66], [278, 94]], FACE_X = [[306, 122], [334, 94], [278, 94], [306, 66]];
// what is printed on an Xbox pad's two small buttons: two windows (View), three lines (Menu)
const SIGN = { 8: 'M180.5 70.5h5.5v5.5h-5.5z M182.8 73v5h5v-5z', 9: 'M231.5 70.5h9 M231.5 74h9 M231.5 77.5h9' };
let padFor = '';
function padFace() {
    const L = layout(); if (padFor === L) return; padFor = L;
    const F4 = L === 'xbox' || L === 'playstation' ? FACE_X : FACE_N;
    for (const k in P.padB) {
        const b = +k, g = P.padB[k], x = g.querySelector('text'), c = g.querySelector('circle'), s = glyph(b);
        x.textContent = L === 'xbox' && SIGN[b] ? '' : s; x.style.fontSize = s.length > 2 ? '7.5px' : '';
        const o = g.querySelector('.ic'); if (o) o.remove();
        if (L === 'xbox' && SIGN[b]) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', 'ic'); p.setAttribute('d', SIGN[b]); g.appendChild(p); }
        if (b < 4) { c.setAttribute('cx', F4[b][0]); c.setAttribute('cy', F4[b][1]); x.setAttribute('x', F4[b][0]); x.setAttribute('y', F4[b][1] + 6); }
        else if (b === 8 || b === 9) x.setAttribute('y', s.length > 2 ? 77 : 79);
    }
}
function aname(c, a) { return E.t()['a_' + ACTS[c][a]]; }
function ctxName(t, c) { return c === POLICE ? t.c_police : c ? t.c_drive : t.c_foot; }
function paintControls(t, r) {
    const bind = r.k === 'bind', c = bind ? r.c : -1, lit = bind ? r.chip : r.id === 'invy' || r.id === 'camspd' ? 11 : r.id === 'assist' || r.id === 'xcol' || r.id === 'xsize' ? 6 : -1;
    P.big.textContent = ''; P.big.style.display = bind ? '' : P.big.style.display;
    if (bind) { P.big.className = 'gm-big ck-big'; chip(lit, P.big, true); el('span', 'ctx', ctxName(t, c), P.big); }
    else { P.big.className = 'gm-big'; if (r.k === 'lvl') P.big.textContent = r.v; }
    P.pad.style.display = P.note.style.display = bind ? '' : 'none';
    P.xh.textContent = ''; P.xh.style.display = r.xh ? '' : 'none';
    if (r.xh) for (let h = 0; h < 2; h++) {                    // the crosshair as it will look (and over a target, red)
        const x = el('div', 'xhair on prev' + (h ? ' hit' : ''), null, P.xh);
        x.style.setProperty('--xc', XCOLS[ctl.xcol][0]); x.style.setProperty('--xh', XCOLS[ctl.xcol][1]); x.style.setProperty('--xs', XSIZES[ctl.xsize]);
        for (let k = 0; k < 5; k++) el('i', null, null, x);
    }
    padFace();
    for (const k in P.padB) { const b = +k, g = P.padB[k]; if (b === 9) continue; g.classList.toggle('on', b === lit); g.classList.toggle('used', c >= 0 && ctl.rev[c][b] >= 0 && b !== lit); }
}
// the grid of every button: OK gives the action that button (a button already in use swaps), Back closes it
function pickOpen(c, a) {
    pick.open = true; pick.c = c; pick.a = a; pick.f = Math.max(0, PICK_ORDER.indexOf(ctl.b[c][a]));
    pick.grid.textContent = ''; pick.tiles = [];
    for (const b of PICK_ORDER) { const tl = el('div', 'pk-tile', null, pick.grid); chip(b, tl, true); el('div', 'u', '', tl); pick.tiles.push(tl); }
    pick.el.style.display = 'flex'; void pick.el.offsetWidth; pick.el.classList.add('on');
    paintPick(); buildFoot();
}
function pickClose() { KMS.cap = null; if (!pick.el) return; pick.open = false; pick.kb = false; pick.el.classList.remove('on'); pick.el.style.display = 'none'; }
function paintPick() {
    const t = E.t(), c = pick.c, cur = ctl.b[c][pick.a];
    setText(pick.title, t.c_pick); setText(pick.sub, aname(c, pick.a) + '  ·  ' + ctxName(t, c)); setText(pick.note, t.c_pickP);
    for (let k = 0; k < PICK_ORDER.length; k++) {
        const b = PICK_ORDER[k], tl = pick.tiles[k], o = b >= 0 ? ctl.rev[c][b] : -1;
        tl.classList.toggle('f', k === pick.f); tl.classList.toggle('cur', b === cur); tl.classList.toggle('used', o >= 0 && b !== cur);
        setText(tl.lastChild, b === cur ? t.c_now : o >= 0 ? aname(c, o) : b < 0 ? t.c_none : t.c_free);
    }
}
function pickInput(action) {
    if (action === 'cancel' || action === 'menu') { pickClose(); paint(); return true; }
    if (pick.kb) return true;                                    // (a key to bind: it comes from the keyboard itself, capGot)
    const rtl = document.documentElement.dir === 'rtl', n = PICK_ORDER.length;
    if (action === 'left' || action === 'right') { const d = (action === 'right' ? 1 : -1) * (rtl ? -1 : 1), row = pick.f - pick.f % 4; pick.f = row + (pick.f % 4 + d + 4) % 4; paintPick(); return true; }
    if (action === 'up' || action === 'down') { pick.f = (pick.f + (action === 'down' ? 4 : n - 4)) % n; paintPick(); return true; }
    if (action !== 'confirm') return true;
    const c = pick.c, a = pick.a, b = PICK_ORDER[pick.f], was = ctl.b[c][a], other = b >= 0 ? ctl.rev[c][b] : -1;
    bindTo(c, a, b); pickClose(); E.controlsChanged();
    E.toast(aname(c, a) + '  ' + glyph(b) + (other >= 0 && other !== a ? '   ·   ' + aname(c, other) + '  ' + glyph(was) : ''));
    paint();
    return true;
}

// (0.59.0) Settings > Keyboard and mouse: the action's key, big, and the set it belongs to
function paintKeys(t, r) {
    if (r.k !== 'kbind') { P.big.className = 'gm-big'; return; }
    P.big.textContent = ''; P.big.className = 'gm-big ck-big'; P.big.style.display = '';
    chip(r.chip, P.big, true); el('span', 'ctx', ctxName(t, r.c), P.big);
}
// the next key or mouse button pressed is the action's (src/controls.js KMS.cap): Esc cancels, Backspace / Delete leaves it free
function capOpen(c, a) {
    pick.open = true; pick.kb = true; pick.c = c; pick.a = a;
    pick.grid.textContent = ''; pick.tiles = [];
    const tl = el('div', 'pk-tile f cur', null, pick.grid); chip(kb.b[c][a], tl, true); el('div', 'u', E.t().c_now, tl);
    pick.el.style.display = 'flex'; void pick.el.offsetWidth; pick.el.classList.add('on');
    paintCap(); buildFoot();
    KMS.cap = capGot;
}
function paintCap() {
    if (!pick.open || !pick.kb) return;
    const t = E.t();
    setText(pick.title, t.km_press); setText(pick.sub, aname(pick.c, pick.a) + '  ·  ' + ctxName(t, pick.c));
    setText(pick.note, document.hasFocus() ? t.km_pressP : t.km_focus + '  ' + t.km_pressP);
}
function capGot(id) {
    if (!pick.open || !pick.kb) return;
    if (id === -2) { pickClose(); paint(); return; }
    const c = pick.c, a = pick.a, b = id >= KB0 ? id : -1, was = kb.b[c][a], other = b >= 0 ? kb.rev[c][b - KB0] : -1;
    kbBind(c, a, b); pickClose(); E.controlsChanged();
    E.toast(aname(c, a) + '  ' + keyName(b) + (other >= 0 && other !== a ? '   ·   ' + aname(c, other) + '  ' + keyName(was) : ''));
    paint();
}
if (typeof window !== 'undefined') window.addEventListener('focus', () => paintCap());   // (the first click gave the page the keyboard)

// ---------------------------------------------------------------- the city map (drawn once, then the markers)
function drawMap(sel) {
    if (!mapBase) mapBase = E.drawCity(960, 560);
    const c = P.map.getContext('2d');
    c.drawImage(mapBase.cv, 0, 0);
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#f3c14e';
    const Pl = E.places(), X = mapBase.X, Z = mapBase.Z;
    for (let i = 0; i < Pl.length; i++) {
        const x = X(Pl[i][2]), z = Z(Pl[i][3]), on = i === sel;
        c.beginPath(); c.arc(x, z, on ? 11 : 6, 0, 6.2832);
        c.fillStyle = on ? acc : 'rgba(244,239,230,0.75)'; c.fill();
        if (on) { c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke(); c.beginPath(); c.arc(x, z, 20, 0, 6.2832); c.globalAlpha = 0.6; c.strokeStyle = acc; c.stroke(); c.globalAlpha = 1; }
    }
    const me = E.camXZ();                                      // where the camera is now
    c.save(); c.translate(X(me[0]), Z(me[1])); c.rotate(-me[2]);
    c.beginPath(); c.moveTo(0, 12); c.lineTo(8, -8); c.lineTo(0, -3); c.lineTo(-8, -8); c.closePath();
    c.fillStyle = '#7fe28f'; c.fill(); c.restore();
    const sp = Pl[sel];
    c.font = '700 26px "Barlow Condensed", Arial'; c.fillStyle = '#f4efe6'; c.textAlign = 'center';
    c.fillText(E.placeName(sel).toUpperCase(), X(sp[2]), Z(sp[3]) - 26);
    const rtl = document.documentElement.dir === 'rtl';         // the map's licence (ODbL), in the corner of the map itself
    c.font = '500 19px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.72)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr';
    c.fillText(E.t().osm, rtl ? 14 : 960 - 14, 560 - 14);
}

// ---------------------------------------------------------------- Settings > HUD & map: a small picture of the HUD
// the real HUD's rules, at a quarter of the screen, following every option
const PV = { w0: 0 };
function buildPreview(card) {
    const box = el('div', 'hprev', null, card), sc = el('div', 'hp-sc', null, box), p = el('div', 'ply', null, sc);
    const l = el('div', 'ply-l', null, p); PV.where = el('div', 'ply-where', 'Boulevard Pasteur', l);
    PV.mm = el('div', 'mm hp-mm', null, l); el('i', 'mm-ring', null, PV.mm); el('b', 'hp-me', null, PV.mm);
    const r = el('div', 'ply-r', null, p), col = el('div', 'hcol', null, r);
    PV.clock = el('div', 'clk', '21:20', col); PV.money = el('div', 'cash', '12 500 DH', col);
    const vit = el('div', 'vit', null, col);
    const icon = (d, parent) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', d); s.appendChild(q); parent.appendChild(s); };
    PV.hp = el('span', 'hp', null, vit); icon('M12 21.2s-7.6-4.7-9.7-9.5C.8 8.3 2.7 4.3 6.5 3.9c2.2-.2 3.9.9 5.5 2.9 1.6-2 3.3-3.1 5.5-2.9 3.8.4 5.7 4.4 4.2 7.8-2.1 4.8-9.7 9.5-9.7 9.5z', PV.hp); el('b', null, '100', PV.hp);
    PV.ar = el('span', 'ar', null, vit); icon('M12 1.8l8.4 3.1v6.2c0 5.2-3.5 9.6-8.4 11.3-4.9-1.7-8.4-6.1-8.4-11.3V4.9z', PV.ar); el('b', null, '50', PV.ar);
    PV.heat = el('div', 'heat hot', null, col); for (let k = 0; k < 5; k++) el('i', k < 2 ? 'on' : null, null, PV.heat);
    PV.fo = el('div', 'fo show', null, col); const fh = el('div', 'fo-h', null, PV.fo); el('span', 'fo-l', E.t().fo_name, fh);
    el('i', null, null, el('div', 'fo-e', null, PV.fo)).style.transform = 'scaleX(0.7)';
    PV.w = el('div', 'wcol', null, r); const w = el('div', 'wpn', null, PV.w); icon(ICON.pistol, w); el('b', 'am', '12 / 36', w); el('span', 'wn', E.t().weapons[2], PV.w);
    PV.speed = el('div', 'hp-speed', null, sc); el('b', null, '64', PV.speed); el('small', null, E.t().kmh, PV.speed);
    PV.box = box; PV.w0 = 0;
}
function paintPreview() {
    if (!PV.box) return;
    const w = PV.box.clientWidth; if (w && w !== PV.w0) { PV.w0 = w; PV.box.firstChild.style.transform = 'scale(' + (w / window.innerWidth).toFixed(4) + ')'; }   // (the screen at the panel's width)
    const O = hudOpt, vis = (e, on) => { e.style.display = on ? '' : 'none'; };
    PV.box.classList.toggle('off', !O.on);
    vis(PV.where, O.street); vis(PV.mm, O.minimap); vis(PV.clock, O.clock); vis(PV.money, O.money); vis(PV.hp, O.health); vis(PV.ar, O.armour);
    vis(PV.heat, O.wanted); vis(PV.fo, O.focus); vis(PV.w, O.weapon); vis(PV.speed, O.speed);
}
export { isDefaultHud };
