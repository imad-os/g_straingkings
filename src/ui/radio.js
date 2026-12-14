// The car radio's screens (0.8.3, src/audio/radio.js for the music itself): drawn in the game's own style, never a MyMusic
// screen. In a car: one slim line at the top of the screen with what plays (0.8.4, owner: "smaller, at the very top, only the
// title"; it lights up a moment on a new station / song, shows a message for a while, and offers the radio on getting in),
// and the radio wheel
// (owner: "like GTA 6, a button that opens a radio wheel to choose stations or playlists"): held L on a controller (the right
// stick points at one, letting go of L tunes it), or Pause menu > Radio with the remote (arrows, OK). The wheel's ring is one
// source at a time (Radio: the favourite stations; Playlists), with "Radio off" at the top; more than 11: pages.
// DOM work only when something changes (radio.ver) and 4 times a second for the progress bar: nothing per frame.
import { radio, tuneStation, tuneList, radioAct, playing } from '../audio/radio.js';
import { axis } from '../controls.js';   // (0.59.0: the right stick, or the mouse)

const PER = 11;                   // items on one page of the wheel (+ "Radio off")
let E = null, hud = null;
let pill = null, pIcon = null, pText = null, flashT = 0;
let wEl = null, wRing = null, wName = null, wSub = null, wTabs = null, wPage = null, wHint = null;
let seenVer = -1, shown = false, lastKey = '', offerT = 0, visible = false;
export const wheel = { open: false, mode: 'hold', src: 'radio', sel: 0, page: 0, items: [], moved: false };

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function initials(s) { s = (s || '').trim(); if (!s) return '♪'; const w = s.split(/\s+/); return (w[0][0] + (w[1] ? w[1][0] : '')).toUpperCase(); }
// a logo (https only) or the name's initials on a disc
function setLogo(img, ini, url, name, list) {
    ini.textContent = list ? '♫' : initials(name);
    if (url && /^https:\/\//.test(url)) { if (img.getAttribute('src') !== url) { img.style.display = 'none'; img.setAttribute('src', url); } }
    else { img.removeAttribute('src'); img.style.display = 'none'; }
}
function logoBox(cls, parent) {
    const b = el('div', cls, null, parent), ini = el('span', 'ini', '', b), img = el('img', null, null, b);
    img.alt = ''; img.style.display = 'none';
    img.onload = () => { img.style.display = ''; }; img.onerror = () => { img.style.display = 'none'; };
    return [b, img, ini];
}
export function initRadioUI(h, env) {
    E = env; hud = h;
    // (owner 2026-11-30: "the music UI is big: make it small, at the very top, only the title"): one slim line at the top
    pill = el('div', 'rad', null, hud); pill.style.display = 'none';
    pIcon = el('b', 'rad-icon', '', pill); pText = el('span', 'rad-title', '', pill);
    wEl = el('div', 'rwheel', null, hud); wEl.style.display = 'none';
    const disc = el('div', 'rw-disc', null, wEl); wRing = el('div', 'rw-ring', null, disc);
    const mid = el('div', 'rw-mid', null, disc);
    wTabs = el('div', 'rw-tabs', null, mid); wName = el('div', 'rw-name', '', mid); wSub = el('div', 'rw-sub', '', mid); wPage = el('div', 'rw-page', '', mid);
    wHint = el('div', 'rw-hint', '', wEl);
}
// what the line says: a message for a while, else the station's name (live) or the song's title, else the offer on getting in
function lineText() {
    const t = E.t(), s = radio.state;
    if (radio.noteT > 0) return radio.note ? t[radio.note] || radio.note : radio.noteArg;
    if (s && s.has && s.playing) return s.live ? (s.station && s.station.name) || (s.from && s.from.name) || s.title : s.title || (s.from && s.from.name) || '';
    return offerT > 0 ? offerText() : '';
}
function paint() {
    const s = radio.state, txt = lineText();
    pText.textContent = txt;
    pIcon.textContent = radio.noteT > 0 ? '!' : s && s.has && s.playing ? (s.live ? '●' : '♪') : '▶';
    pill.classList.toggle('live', !!(s && s.live && s.playing) && radio.noteT <= 0);
    pill.classList.toggle('warn', radio.noteT > 0);
    const key = s && s.has && s.playing ? (s.live ? 'L' + ((s.from && s.from.id) || '') : 'S' + s.title) : '';
    if (key && key !== lastKey) flashT = 2.2;                  // a new station / song: the line lights up a moment
    if (key) lastKey = key;
    setVis();
}
function setVis() {
    const v = shown && !wheel.open && !!pText.textContent;
    if (v !== visible) { visible = v; pill.style.display = v ? '' : 'none'; }
    pill.classList.toggle('new', flashT > 0);
}
function offerText() {
    const t = E.t(), b = E.btn('radio');
    const st = radio.state, cur = st && st.has && st.from && st.from.name;   // (0.50.0: stopped, it still names what is on the player: X goes on with it)
    const name = cur || (radio.src === 'radio' ? (radio.favs.find(f => f.id === radio.lastStation) || radio.favs[0] || {}).name : (radio.lists.find(l => l.id === radio.lastList) || radio.lists[0] || {}).name);
    if (!radio.read || !name || b < 0) return '';
    return t.r_offer.replace('{b}', E.glyph(b)).replace('{name}', name);
}
// each frame (cheap: compares two numbers, a few timers)
export function radioFrame(dt, inCar) {
    if (!pill) return;
    const want = radio.ok && (inCar || (radio.phone && playing()));   // (0.14.4: the phone's music on foot shows here too)
    if (want !== shown) { shown = want; seenVer = -1; if (want) offerT = 5; else if (wheel.open && wheel.mode === 'hold') closeWheel(false); }
    if (radio.noteT > 0) { radio.noteT -= dt; if (radio.noteT <= 0) radio.ver++; }
    if (offerT > 0) { offerT -= dt; if (offerT <= 0) radio.ver++; }
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) setVis(); }
    if (radio.ver !== seenVer) { seenVer = radio.ver; paint(); if (wheel.open) paintWheel(); }
    if (wheel.open) wheelStick();
}
// ---------------------------------------------------------------- the radio wheel
function itemsOf(src) {
    const out = [{ off: true }];
    const L = src === 'radio' ? radio.favs : radio.lists, n = L.length, p0 = wheel.page * PER;
    for (let i = p0; i < n && i < p0 + PER; i++) out.push(L[i]);
    return out;
}
function pages() { const n = (wheel.src === 'radio' ? radio.favs : radio.lists).length; return Math.max(1, Math.ceil(n / PER)); }
function build() {
    const t = E.t(); wheel.items = itemsOf(wheel.src); wRing.textContent = '';
    const N = Math.max(wheel.items.length, 6), s = radio.state, cur = s && s.has && s.from ? s.from.id : '';
    for (let i = 0; i < wheel.items.length; i++) {
        const it = wheel.items[i], a = i / N * Math.PI * 2, x = Math.sin(a) * 24, y = -Math.cos(a) * 24;
        const b = el('div', 'rw-it' + (it.off ? ' off' : '') + (!it.off && it.id === cur && s.playing ? ' cur' : ''), null, wRing);
        b.style.transform = 'translate(' + x.toFixed(2) + 'vh, ' + y.toFixed(2) + 'vh)';
        if (it.off) { el('span', 'ini', '⏻', b); continue; }
        const [, img, ini] = logoBox('rad-logo', b); setLogo(img, ini, it.logo || '', it.name, wheel.src !== 'radio');
    }
    wTabs.textContent = '';
    const xb = E.btn('rsrc');
    for (const [src, name] of [['radio', t.r_radio], ['list', t.r_lists]]) el('span', src === wheel.src ? 'on' : '', name, wTabs);
    if (xb >= 0) { const c = el('span', 'k', null, wTabs); el('b', null, E.glyph(xb), c); }
    wHint.textContent = '';
    const hint = (b, txt) => { const c = el('span', 'rc', null, wHint); el('b', null, b, c); el('span', null, txt, c); };
    if (wheel.mode === 'hold') { hint('◉', t.r_point); const l = E.btn('rwheel'); if (l >= 0) hint(E.glyph(l), t.r_release); }
    else { hint('◀ ▶', t.r_choose); hint(E.glyph(0), t.r_tune); }
    hint(E.glyph(1), t.r_close);
    paintWheel();
}
function paintWheel() {
    const t = E.t(), its = wheel.items, k = Math.max(0, Math.min(its.length - 1, wheel.sel));
    for (let i = 0; i < wRing.children.length; i++) wRing.children[i].classList.toggle('sel', i === k);
    const it = its[k] || { off: true };
    wName.textContent = it.off ? t.r_off : it.name || '';
    wSub.textContent = it.off ? '' : wheel.src === 'radio' ? [it.genres, it.country].filter(Boolean).join('  ·  ') : it.kind === 'folder' && it.count == null ? t.r_folder : t.r_songs.replace('{n}', it.count == null ? '?' : it.count);
    const np = pages(); wPage.textContent = np > 1 ? '▲ ' + (wheel.page + 1) + ' / ' + np + ' ▼' : '';
    const empty = its.length < 2;
    if (empty) wSub.textContent = wheel.src === 'radio' ? t.r_noFavs : t.r_noLists;
}
export function openWheel(mode) {
    if (!radio.ok || !wEl) return false;
    wheel.open = true; wheel.mode = mode || 'hold'; wheel.src = radio.src; wheel.page = 0; wheel.moved = false;
    // start on what plays (if it is on this page), else on "Radio off"
    const s = radio.state, id = s && s.has && s.from ? s.from.id : '', L = wheel.src === 'radio' ? radio.favs : radio.lists;
    const at = L.findIndex(x => x.id === id); if (at >= 0) wheel.page = Math.floor(at / PER);
    build(); wheel.sel = at >= 0 ? 1 + at % PER : 0; paintWheel();
    wEl.style.display = ''; wEl.classList.toggle('menu', wheel.mode === 'menu'); setVis();
    return true;
}
// close; tune = take the chosen one (or "Radio off")
export function closeWheel(tune) {
    if (!wheel.open) return;
    wheel.open = false; wEl.style.display = 'none'; setVis();
    if (!tune) return;
    const it = wheel.items[wheel.sel]; if (!it) return;
    if (it.off) { radioAct('off'); return; }
    const s = radio.state; if (s && s.playing && s.from && s.from.id === it.id) return;   // (already on)
    if (wheel.src === 'radio') tuneStation(it.id); else tuneList(it.id);
}
function setSrc(src) { if (src === wheel.src) return; wheel.src = src; wheel.page = 0; wheel.sel = 0; build(); }
function setPage(d) { const np = pages(), p = Math.max(0, Math.min(np - 1, wheel.page + d)); if (p === wheel.page) return; wheel.page = p; wheel.sel = Math.min(wheel.sel, PER); build(); wheel.sel = Math.max(0, Math.min(wheel.sel, wheel.items.length - 1)); }   // (0.47.0: kept on the new page's items; past its end OK tuned nothing)
// the right stick points at one (held L)
function wheelStick() {
    const x = axis(2), y = axis(3), m = x * x + y * y; if (m < 0.3) return;
    const N = Math.max(wheel.items.length, 6); let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2;
    const k = Math.round(a / (Math.PI * 2 / N)) % N;
    if (k < wheel.items.length && k !== wheel.sel) { wheel.sel = k; wheel.moved = true; paintWheel(); }
}
// the remote / D-pad / buttons while it is open: true = used
export function wheelInput(action) {
    if (!wheel.open) return false;
    const rtl = document.documentElement.dir === 'rtl', n = wheel.items.length;
    if (action === 'left' || action === 'right') { const d = (action === 'right') !== rtl ? 1 : -1; wheel.sel = (wheel.sel + d + n) % n; wheel.moved = true; paintWheel(); }
    else if (action === 'up' || action === 'down') { if (pages() > 1) setPage(action === 'down' ? 1 : -1); else setSrc(wheel.src === 'radio' ? 'list' : 'radio'); }
    else if (action === 'confirm') closeWheel(true);                 // (OK also sends 'jump': not that, or the OK that opened it would close it)
    else if (action === 'cancel' || action === 'menu') closeWheel(false);
    else if (action === 'src') setSrc(wheel.src === 'radio' ? 'list' : 'radio');
    return true;
}
export function radioShown() { return shown; }
