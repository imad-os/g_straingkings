// The game menu (owner 2026-11-28: "like a 2026 game, premium, nothing cheap"): a full-screen pause screen over the dimmed
// city. OK on the remote or + on a controller opens it; the world pauses behind it. Three screens:
//  - main: Resume, Go to, Camera, Time of day, Graphics, Measure & send, Report a bug, Hide the HUD; the right panel tells
//    what the focused entry does (Go to shows the city map, Graphics a summary with the load meter)
//  - goto: Tangier's places on the left, the city map on the right, the height as chips (◀▶), OK goes there
//  - graphics: preset cards (Light / Detailed / Ultra, Custom when changed), display and detail options with bars,
//    the focused option explained on the right with its cost, and how heavy everything is for this device
// The DOM is built once per screen; moving the focus only toggles classes (animated with transform / opacity).
import { RES, OPTS, CUSTOM, step, pips, valueText, load, modeText } from '../settings.js';

let E = null, root = null, elTitle = null, elScroll = null, elList = null, elRight = null, elFoot = null, elWhere = null, elWhereSub = null;
let listY = 0, elBar = null, elThumb = null;               // how far the list is scrolled (px, by transform); its scrollbar
let newT = 0;                                              // 'start over' asked once: a second OK before then confirms
let hideT = 0, screen = 'main', focus = 0, rows = [], mapBase = null, mapCv = null, placeIdx = 0, heightIdx = 0;
export const menuState = { open: false, map: false };   // map: the city map is on the card (main.js: no live frames then)

// owner 2026-11-28: a short pause menu, everything else in submenus (Settings, Developer tools)
const MAIN = ['resume', 'story', 'map', 'settings', 'bug', 'dev'];
const SETTINGS = ['graphics', 'hud', 'blood'];
const DEV = ['camera', 'time', 'goto', 'car', 'bench', 'measure', 'debug', 'weather'];
const LISTS = { main: MAIN, settings: SETTINGS, dev: DEV };
const PARENT = { settings: 'main', dev: 'main', graphics: 'settings', goto: 'dev' };       // Back goes one level up
const GROWS = ['preset', 'S:display', 'fps', 'res', 'numbers', 'S:detail', 'shadows', 'surface', 'build', 'view', 'people', 'cars', 'reset'];
const NOV = { resume: 1, map: 1, car: 1, measure: 1, bug: 1, bench: 1 };    // main entries with no value line (the card on the right explains them)
const IMPACT = { preset: 3, fps: 3, res: 3, numbers: 0, shadows: 3, surface: 2, build: 3, view: 2, people: 2, cars: 1, reset: 0 };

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
}

// a shop's screen over the city (from play: A / OK at its door)
export function openShop() { openMenu(true); show('shop', 0); }
export function openMenu(on) {
    if (on === menuState.open) return;
    menuState.open = on;
    if (!on && screen === 'graphics') E.save();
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
    root.classList.toggle('wide', name === 'graphics');
    elList.className = 'gm-list' + (name === 'goto' ? ' go-list' : '');
    elList.textContent = ''; rows = []; listY = -1;
    elTitle.textContent = name === 'main' ? t.n_pause : name === 'goto' ? t.n_goto : name === 'graphics' ? t.n_graphics : name === 'shop' ? E.shopTitle() : t['n_' + name];
    if (name === 'shop') {                                    // a shop, a safehouse, a garage (src/sim/shops.js)
        for (const id of E.shopRows()) { const r = el('div', 'gm-item', null, elList); el('div', 'l', E.goodName(id), r); el('div', 'v', '', r); rows.push({ id, el: r }); }
    } else if (LISTS[name]) {
        for (const id of LISTS[name]) {
            const r = el('div', 'gm-item' + (id === 'settings' || id === 'dev' || id === 'graphics' || id === 'goto' ? ' sub' : ''), null, elList);
            el('div', 'l', t['n_' + id] || id, r); if (!NOV[id]) el('div', 'v', '', r); rows.push({ id, el: r });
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
    hint(pad ? 'A' : 'OK', 'a', screen === 'goto' ? t.f_go : screen === 'shop' ? t.f_take : t.f_select);
    hint(pad ? 'B' : '↩', 'b', screen === 'main' ? t.f_resume : screen === 'shop' ? t.f_leave : t.f_back);
    if (screen === 'shop') { hint('▲ ▼', '', t.f_choose); return; }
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
    if (LISTS[screen]) {
        for (let k = 0; k < rows.length; k++) {
            const r = rows[k], id = r.id;
            r.el.classList.toggle('f', k === focus);
            const v = id === 'goto' ? E.placeName(placeIdx) + '  ·  ' + t.heights[heightIdx] : id === 'camera' ? '◀  ' + E.camText() + '  ▶' : id === 'time' ? '◀  ' + t.tods[E.tod()] + '  ▶' : id === 'weather' ? '◀  ' + E.weatherText() + '  ▶'
                : id === 'graphics' ? modeText(S, t) : id === 'hud' ? (E.hud() ? t.on : t.off) : id === 'blood' ? (E.blood() ? t.on : t.off)
                : id === 'story' ? (newT > performance.now() ? t.newConfirm : E.storyText()) : id === 'settings' ? modeText(S, t) : t['v_' + id] || '';
            if (!NOV[id]) setText(r.el.lastChild, id === 'debug' ? (E.debug() ? t.on : t.off) : v);
            if (id === 'car') setText(r.el.firstChild, E.driving() ? t.n_carOut : t.n_car);
        }
        const id = rows[focus].id;
        setText(R.h, id === 'car' && E.driving() ? t.n_carOut : t['n_' + id]); setText(R.p, t['p_' + id]);
        setText(R.big, id === 'camera' ? E.camText() : id === 'time' ? t.tods[E.tod()] : id === 'weather' ? E.weatherText() : id === 'graphics' ? t.presets[S.preset] : id === 'hud' ? (E.hud() ? t.on : t.off)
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
    if (action === 'menu') { openMenu(false); return true; }
    if (action === 'cancel') {
        if (screen === 'main' || screen === 'shop') openMenu(false);
        else { if (screen === 'graphics') E.save(); const up = PARENT[screen]; show(up, LISTS[up].indexOf(screen)); }
        return true;
    }
    const n = screen === 'goto' ? E.places().length : rows.length;
    if (action === 'up' || action === 'down') { focus = (focus + (action === 'down' ? 1 : n - 1)) % n; paint(); return true; }
    if (screen === 'shop') { if (action === 'confirm') { E.goodUse(rows[focus].id); paint(); } return true; }
    const dir = action === 'right' ? 1 : action === 'left' ? -1 : 0;
    const rtl = document.documentElement.dir === 'rtl', d = rtl ? -dir : dir;
    if (LISTS[screen]) {
        const id = rows[focus].id;
        if (d) {
            if (id === 'camera') E.camStep(d); else if (id === 'time') E.todStep(d); else if (id === 'weather') E.weatherStep(d);
            else if (id === 'hud') E.hudToggle(); else if (id === 'blood') E.bloodToggle();
            else if (id === 'goto') { const m = E.places().length; placeIdx = (placeIdx + d + m) % m; }
            else if (id === 'graphics') { step(S, 'preset', d); E.changed(false); E.save(); }
            paint(); return true;
        }
        if (action === 'confirm') {
            if (id === 'resume') openMenu(false);
            else if (id === 'settings' || id === 'dev') show(id, 0);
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
