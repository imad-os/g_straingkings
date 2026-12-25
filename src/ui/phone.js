// The phone (0.10.0, owner 2026-12-01, docs/phone_funcs.md, Step 1): a premium phone that slides up at the bottom right, a
// home screen (status bar, the game's clock, two widgets: the GPS and the weather, the apps), apps that open with a zoom and
// go back with B, notification cards at the top of the screen (with the phone shut too) and badges on the icons. Every app
// shows the game's own data (no copies): Maps = the GPS (src/sim/nav.js) to any place, shop, business, mission, street or
// waypoint; Weather = the real weather set and its forecast (src/world/rain.js picks the next changes ahead); Settings.
// The DOM is built once; shut = display: none; a screen is written when it is opened or its data changed (nav.ver,
// weather.ver), the live numbers twice a second while open; nothing per frame while shut but phoneTick's few comparisons.
// Input: the remote (arrows, OK, Back), a controller (D-pad, A, B: the sticks and triggers still play when the game keeps
// running), the keyboard, the mouse. Settings > Keep the game running: off = the world waits (main.js holds it).
import { nav, navSet, navClear, navSave, navUnsave, navIsSaved } from '../sim/nav.js';
import { weather, KINDS , season } from '../world/rain.js';
import { clock, clockText } from '../sim/clock.js';
import { SHOPS, BIZ, shops } from '../sim/shops.js';
import { world, streetAt } from '../world/world.js';
import { MODELS, ratings, valueOf } from '../sim/vehdata.js';
import { exportPrice, paintName, COLOR, jobs, cancelJob } from '../sim/jobs.js';
import { bank } from '../sim/bank.js';
import { wu, wuAdd, wuUnread, wuRead } from '../sim/msgs.js';
import { sn, ACC, likesOf, accOf, snPost } from '../sim/social.js';
import { ryde, rydeOrder, rydeCancel, rydeFare } from '../sim/ryde.js';
import { garage, deliver, whereOf, DELIVER, capacity, towReq, towPlan, recoverCost } from '../sim/garage.js';
import { radio, musicPlay, musicAct, songPos } from '../audio/radio.js';
import { vc, NADIA, viceOffer, viceTake, viceCancel } from '../sim/vice.js';
import { MEN, men, menOffer, askMen, menHome } from '../sim/men.js';
import { rel, GF, GIFTS, askOut, sendSweet, sendGift, askHeal, askAlibi, partnerOffer, askPartner, sendHome, romanceEnd } from '../sim/romance.js';
import { photos, photoUrl, photoDelete, photoById, photoRelease } from '../sim/photos.js';
import { fit } from '../sim/fit.js';
import { focus as FO, stats as CS, abilityAt, NEXT_XP, MAX_LEVEL } from '../sim/focus.js';
import { scan } from '../sim/scanner.js';
import { tesla, autoOn, autoOff } from '../sim/tesla.js';
import { drive as DRV } from '../sim/drive.js';
import { gig, gigAccept, gigCancel, gigRating, APPS3 } from '../sim/gigs.js';
import { mg, mgInit, mgOpen, mgClose, mgInput, mgTick } from './minigames.js';
import { age, ageHidden } from '../sim/age.js';
import { career, isPolice, appHidden, toNext, RANKS } from '../sim/career.js';   // (0.40.0 apps by career)
import { cop } from '../sim/cop.js';                                       // (0.46.4 the Dispatch app's call)

export const phone = { open: false, keep: true, size: 1, wall: 0, notif: true, ring: 0, tone: 0, ver: 0, live: false, game: false };   // game: a mini-game is on (the world waits)   // live: an app that needs the world going (WAiNK's camera)
let E = null, root = null, body = null, homeEl = null, appEl = null, titleEl = null, cardEl = null, listEl = null, hintEl = null, clockEl = null;
let wuVer = -1, bankVer = -1, snVer = -1, aimEl = null, scanRec = null, scanHp = -1, scanVer = -1, copT = 0;
const RT = { top: 0, acc: 0, r: [0, 0, 0, 0] };
const appEls = [];
let gameEl = null, gigVer = -1, mgVer = -1, phVer = -1, rydeVer = -1, garVer = -1, muVer = -1, muT = 0, copVer = -1;
const REPLY = [];                                            // (0.14.0) a contact's answer to a photo, due at game time `at`
let backEl = null, gridEl = null, wGps = null, wWx = null, noteEl = null, navEl = null, navArrow = null, navDist = null, navStreet = null, navEta = null;
let screen = null, stack = [], sel = 0, homeSel = 0, closeT = 0, liveT = 0, noteT = 0, shownVer = -1, wxVer = -1, navShown = '', lastClock = '';
const notes = [], badges = {};
const WALLS = [
    'radial-gradient(120% 80% at 80% 0%, #24406a 0%, #0b1424 55%, #04070d 100%)',
    'linear-gradient(160deg, #f0a35e 0%, #b4515a 38%, #3a2140 72%, #120b16 100%)',
    'linear-gradient(170deg, #1d6f8c 0%, #0e3550 50%, #061220 100%)',
    'radial-gradient(90% 60% at 30% 10%, #c9b48a 0%, #7a5f3d 45%, #2a1d12 100%)',
    'radial-gradient(110% 70% at 70% 0%, #1fa874 0%, #0b4a36 50%, #03150f 100%)',
    'linear-gradient(165deg, #3a3f48 0%, #1b1e24 55%, #0a0b0e 100%)'
];
// the apps: id, colours of the icon's tile, the icon (24 x 24 path)
const APPS = [
    { id: 'maps', c0: '#1fa874', c1: '#0b5a3f', d: 'M12 2.5a6.5 6.5 0 00-6.5 6.5c0 4.9 6.5 12.5 6.5 12.5s6.5-7.6 6.5-12.5A6.5 6.5 0 0012 2.5zm0 9.2a2.7 2.7 0 110-5.4 2.7 2.7 0 010 5.4z' },
    { id: 'weather', c0: '#4aa3ff', c1: '#1b4f9a', d: 'M7 18.5a4.5 4.5 0 01-.6-9 6 6 0 0111.4 1.6A3.8 3.8 0 0117.5 18.5zM7.6 6.2L6.4 4.4M3.9 9.6L2 9M11.2 4.8l.2-2.1' },
    { id: 'wink', c0: '#b26bff', c1: '#4b1f8a', d: 'M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8zm0-2.2a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM2 2h5v1.6H3.6V7H2zm15 0h5v5h-1.6V3.6H17zM2 17h1.6v3.4H7V22H2zm18.4 0H22v5h-5v-1.6h3.4z' },
    { id: 'cops', c0: '#3d6bff', c1: '#b3243a', d: 'M7 3h2v4h6V3h2v4h1a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V9a2 2 0 012-2h1zm2 8a2 2 0 100 4 2 2 0 000-4zm5 0v1.8h4V11zm0 3.2V16h4v-1.8z' },
    { id: 'disp', c0: '#2f6bff', c1: '#0b2a6e', d: 'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5zm0 4.2l-1.5 3.1-3.4.5 2.5 2.4-.6 3.4 3-1.6 3 1.6-.6-3.4 2.5-2.4-3.4-.5z' },   // (0.40.0) the police career's dispatch
    { id: 'agenda', c0: '#ff6a55', c1: '#b3261e', d: 'M6 2.5h2v2h8v-2h2v2h1.5A2.5 2.5 0 0122 7v12.5a2.5 2.5 0 01-2.5 2.5h-15A2.5 2.5 0 012 19.5V7a2.5 2.5 0 012.5-2.5H6zM4 9.5v10h16v-10zm2.5 2.5h3v3h-3zm4.75 0h3v3h-3zm4.75 0h3v3h-3z' },
    { id: 'fit', c0: '#2c2c2e', c1: '#111113', d: 'M12 20.6l-1.3-1.2C6 15.2 3 12.4 3 8.9 3 6.1 5.2 4 7.9 4c1.6 0 3.1.7 4.1 1.9C13 4.7 14.5 4 16.1 4 18.8 4 21 6.1 21 8.9c0 3.5-3 6.3-7.7 10.5zM5.5 11.5h3.2l1.3-2.6 2.4 5.2 1.6-3.2h4.5' },
    { id: 'bank', c0: '#ffb648', c1: '#a15b07', d: 'M12 2l9.5 5v2h-19V7zM4.5 10.5h3v7h-3zm6 0h3v7h-3zm6 0h3v7h-3zM2.5 19h19v2.5h-19z' },
    { id: 'snap', c0: '#ff5f8f', c1: '#7a1f9a', d: 'M8.6 4.5L10 2.8h4l1.4 1.7H19a2.5 2.5 0 012.5 2.5v10.5A2.5 2.5 0 0119 20H5a2.5 2.5 0 01-2.5-2.5V7A2.5 2.5 0 015 4.5zM12 7.5a4.6 4.6 0 100 9.2 4.6 4.6 0 000-9.2zm0 2a2.6 2.6 0 110 5.2 2.6 2.6 0 010-5.2z' },
    { id: 'yummo', c0: '#ffc244', c1: '#f2a900', ic: '#00a082', d: 'M5 8h14l-1.2 12.5H6.2zM8.5 8V7a3.5 3.5 0 017 0v1h-2V7a1.5 1.5 0 00-3 0v1zM9 12.5a3 3 0 006 0h-1.6a1.4 1.4 0 01-2.8 0z' },   // (0.12.0 the gig apps: src/sim/gigs.js)
    { id: 'yalla', c0: '#1b1d1f', c1: '#0a0b0c', ic: '#c1f11d', d: 'M5 11l1.6-4.2A2 2 0 018.5 5.5h7a2 2 0 011.9 1.3L19 11h.5A1.5 1.5 0 0121 12.5V17h-2v1.5a1 1 0 01-2 0V17H7v1.5a1 1 0 01-2 0V17H3v-4.5A1.5 1.5 0 014.5 11zm2.2 0h9.6l-1.1-3.2a.8.8 0 00-.8-.5H8.6a.8.8 0 00-.8.5zM6.5 13a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4zm11 0a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4z' },
    { id: 'ghost', c0: '#2a0c10', c1: '#050506', ic: '#ff2d3a', d: 'M12 2.5a7 7 0 00-7 7V21l2.3-1.6L9.7 21l2.3-1.6 2.3 1.6 2.4-1.6L19 21V9.5a7 7 0 00-7-7zm-2.6 6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8zm5.2 0a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z' },
    { id: 'games', c0: '#ff7a3d', c1: '#d6246e', d: 'M7 7h10a5 5 0 014.9 6l-.8 4a2.6 2.6 0 01-4.5 1.2L14.5 16h-5l-2.1 2.2A2.6 2.6 0 012.9 17l-.8-4A5 5 0 017 7zm0 3v1.3H5.7v1.4H7V14h1.4v-1.3h1.3v-1.4H8.4V10zm8.8.2a1 1 0 100 2 1 1 0 000-2zm-2 2a1 1 0 100 2 1 1 0 000-2z' },
    { id: 'settings', c0: '#8b93a3', c1: '#3c424e', d: 'M12 8.6a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8zm8.3 4.6l1.9 1.5-2 3.4-2.3-.9a7.7 7.7 0 01-2 1.2L15.5 21h-4l-.4-2.6a7.7 7.7 0 01-2-1.2l-2.3.9-2-3.4 1.9-1.5a7.8 7.8 0 010-2.4L4.8 9.3l2-3.4 2.3.9a7.7 7.7 0 012-1.2L11.5 3h4l.4 2.6a7.7 7.7 0 012 1.2l2.3-.9 2 3.4-1.9 1.5a7.8 7.8 0 010 2.4z' },
    { id: 'cam', c0: '#3a3a3c', c1: '#1c1c1e', d: 'M9 4.5L7.6 6.5H4.5A2.5 2.5 0 002 9v9a2.5 2.5 0 002.5 2.5h15A2.5 2.5 0 0022 18V9a2.5 2.5 0 00-2.5-2.5h-3.1L15 4.5zM12 9a4.3 4.3 0 110 8.6A4.3 4.3 0 0112 9zm0 2a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zM18 8.6a.9.9 0 110 1.8.9.9 0 010-1.8z' },   // (0.14.0 the camera, the gallery)
    { id: 'photos', c0: '#ffffff', c1: '#e9e9ee', ic: '#ff9f0a', d: 'M12 3.2a2.6 2.6 0 012.6 2.6v.2a2.6 2.6 0 014.2 3 2.6 2.6 0 01-1.5 5 2.6 2.6 0 01-4.1 3.2 2.6 2.6 0 01-4.4 0 2.6 2.6 0 01-4.1-3.2 2.6 2.6 0 01-1.5-5 2.6 2.6 0 014.2-3v-.2A2.6 2.6 0 0112 3.2zm0 6a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z' },
    { id: 'msg', c0: '#33d17a', c1: '#0e6b3a', d: 'M12 2.8c-5.2 0-9.4 3.8-9.4 8.5 0 2.6 1.3 4.9 3.3 6.5L5 21.4l4.2-2.1c.9.2 1.8.4 2.8.4 5.2 0 9.4-3.8 9.4-8.5S17.2 2.8 12 2.8zm-4.3 9.9a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8zm4.3 0a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8zm4.3 0a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8z' },
    { id: 'music', c0: '#ff4e6a', c1: '#e3163c', d: 'M18.5 3.2v11.6a3 3 0 11-1.8-2.8V7.6l-7.4 1.6v7.6a3 3 0 11-1.8-2.8V6.6z' }   // (0.14.4 Music: MyPC.music, src/audio/radio.js)
];
const COLS = 4, GRID = 14;   /* (0.40.0: + Dispatch) */                                  // (0.14.4: Settings on the home screen, Music in the dock)                                  // (0.10.5: rows of four on the page, the rest in the dock; 0.12.0: three rows)
let HROWS_ = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12], [13, 14, 15, 16]];
let ageShown = -1;
function layoutApps() {                                    // (0.13.0) the apps shown (Ghost hidden under 18): the grid's rows of four, then the dock
    const key = age.v + career.id; if (ageShown === key) return; ageShown = key;   // (0.40.0: and by career)
    const vis = [], dock = [];
    APPS.forEach((A, i) => { const on = !((A.id === 'ghost' && age.kid) || appHidden(A.id)); if (appEls[i]) appEls[i].style.display = on ? '' : 'none'; if (on) (i < GRID ? vis : dock).push(i); });
    HROWS_ = []; for (let k = 0; k < vis.length; k += COLS) HROWS_.push(vis.slice(k, k + COLS)); HROWS_.push(dock);
    if (appEls[homeSel] && appEls[homeSel].style.display === 'none') homeSel = 0;
}

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
const SVGNS = 'http://www.w3.org/2000/svg';
let fpvOn = false;
function fpvFlags() {                                       // first person (on foot): the phone big and still, in his hand
    const f = phone.open && !!(E.fpv && E.fpv());
    if (f === fpvOn) return; fpvOn = f; root.classList.toggle('fpv', f);
    if (f) { const c = E.skin && E.skin(); if (c) root.style.setProperty('--skin', 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'); }
}
function svg(d, parent, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.appendChild(p); parent.appendChild(s); return s;
}
const T = () => E.t();

export function initPhone(env) {
    E = env;
    mgInit({ t: () => E.t(), click: () => E.click(), tick: () => E.tick(), save: () => E.save(), over: () => E.tick(), stickX: () => E.stickX() });
    root = el('div', 'ph', null, document.body); root.style.display = 'none';
    // (0.12.0, owner: first person while the phone is out) his right hand holding it: the palm and fingers behind the phone (their
    // tips round its left edge), the thumb over its right edge; in his skin's colour (--skin); drawn once, never moved
    const hb = document.createElementNS(SVGNS, 'svg'), hf = document.createElementNS(SVGNS, 'svg');
    hb.setAttribute('class', 'ph-hand back'); hf.setAttribute('class', 'ph-hand front');
    for (const h of [hb, hf]) { h.setAttribute('viewBox', '0 0 380 780'); h.setAttribute('preserveAspectRatio', 'none'); }
    hb.innerHTML = '<defs><linearGradient id="phSh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.38"/></linearGradient></defs>' +
        '<g class="sk"><path d="M150 640C200 560 360 530 430 590L520 980L130 980Z"/><rect x="-30" y="452" width="150" height="54" rx="27"/><rect x="-36" y="514" width="160" height="58" rx="29"/><rect x="-33" y="580" width="155" height="56" rx="28"/><rect x="-24" y="643" width="140" height="50" rx="25"/></g>' +
        '<g fill="url(#phSh)"><path d="M150 640C200 560 360 530 430 590L520 980L130 980Z"/><rect x="-30" y="452" width="150" height="54" rx="27"/><rect x="-36" y="514" width="160" height="58" rx="29"/><rect x="-33" y="580" width="155" height="56" rx="28"/><rect x="-24" y="643" width="140" height="50" rx="25"/></g>' +
        '<g fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="3"><path d="M-12 506h40M-16 572h40M-12 636h36"/></g>';
    hf.innerHTML = '<g transform="translate(18 92)"><path class="sk" d="M470 980C440 820 420 760 372 700C340 662 322 640 330 618C338 596 366 594 388 612C420 640 452 690 490 760Z"/>' +
        '<path fill="url(#phSh)" d="M470 980C440 820 420 760 372 700C340 662 322 640 330 618C338 596 366 594 388 612C420 640 452 690 490 760Z"/>' +
        '<path d="M336 616C342 602 362 600 376 612C366 618 350 624 336 616Z" fill="#fff" fill-opacity="0.35"/></g>';
    root.appendChild(hb);
    body = el('div', 'ph-body', null, root);
    root.appendChild(hf);
    const bar = el('div', 'ph-bar', null, body); clockEl = el('b', null, '', bar); el('i', 'ph-notch', null, bar);
    const ind = el('span', 'ph-ind', null, bar); el('i', 'sig', null, ind); el('i', 'bat', null, ind);
    // the home screen
    homeEl = el('div', 'ph-home', null, body);
    const big = el('div', 'ph-big', null, homeEl); el('b', null, '', big); el('span', null, '', big);
    const wid = el('div', 'ph-wid', null, homeEl);
    wGps = el('div', 'ph-w gps', null, wid); wWx = el('div', 'ph-w wx', null, wid);
    for (const w of [wGps, wWx]) { el('small', null, '', w); el('b', null, '', w); el('span', null, '', w); }
    wGps.onclick = () => { if (phone.open) openApp('maps'); }; wWx.onclick = () => { if (phone.open) openApp('weather'); };
    gridEl = el('div', 'ph-grid', null, homeEl);
    const dock = el('div', 'ph-dock', null, homeEl);                   // (0.10.3, owner: "like iOS": the first row on the page, the second in the dock)
    APPS.forEach((A, i) => {
        const b = el('div', 'ph-app', null, i < GRID ? gridEl : dock); appEls.push(b); b.style.setProperty('--c0', A.c0); b.style.setProperty('--c1', A.c1); if (A.ic) b.style.setProperty('--ic', A.ic);
        const tile = el('i', 'tile', null, b); svg(A.d, tile); el('em', 'badge', '', tile); el('span', null, '', b);
        b.onclick = () => { if (phone.open) { homeSel = i; openApp(A.id); } };
    });
    // an app's screen
    appEl = el('div', 'ph-scr', null, body); appEl.style.display = 'none';
    const head = el('div', 'ph-head', null, appEl);
    backEl = el('i', 'back', '‹', head); backEl.onclick = () => { if (phone.open) goBack(); };
    titleEl = el('b', null, '', head);
    cardEl = el('div', 'ph-card', null, appEl);
    const lw = el('div', 'ph-lw', null, appEl); listEl = el('div', 'ph-list', null, lw);
    gameEl = el('div', 'ph-game', null, appEl); gameEl.style.display = 'none';   // (0.12.0: a mini-game's canvas, src/ui/minigames.js)
    hintEl = el('div', 'ph-hint', '', body);
    // the notification card (also with the phone shut) and the GPS's turn banner
    noteEl = el('div', 'ph-note', null, document.body); noteEl.style.display = 'none';
    el('i', null, null, noteEl); const nt = el('div', null, null, noteEl); el('small', null, '', nt); el('b', null, '', nt); el('span', null, '', nt);
    aimEl = el('div', 'wk-aim', null, document.body); aimEl.style.display = 'none'; el('i', null, null, aimEl); el('b', null, '', aimEl);
    navEl = el('div', 'ph-nav', null, document.body); navEl.style.display = 'none';
    navArrow = el('i', 'arw', null, navEl); svg('M12 3l7 8h-4.5v10h-5V11H5z', navArrow);
    const nb = el('div', null, null, navEl); navDist = el('b', null, '', nb); navStreet = el('span', null, '', nb); navEta = el('em', null, '', navEl);
    applyLook();
}
function applyLook() {
    if (!root) return;
    root.style.setProperty('--wall', WALLS[phone.wall] || WALLS[0]);
    root.style.setProperty('--pk', [0.86, 1, 1.14][phone.size] || 1);
}
// ---------------------------------------------------------------- open / close
export function openPhone(on) {
    if (!root || on === phone.open) return;
    phone.open = on; clearTimeout(closeT);
    if (on) {
        fpvOn = false; root.classList.remove('fpv'); fpvFlags();
        root.style.display = 'block'; void root.offsetWidth; root.classList.add('on');
        layoutApps(); screen = null; stack.length = 0; homeSel = Math.min(homeSel, APPS.length - 1);
        paintHome(); showHome(true); hints();
        if (wu.call) { badges.msg = 0; stack.length = 0; push(callScreen()); }
    } else {
        root.classList.remove('on'); closeT = setTimeout(() => { if (!phone.open) root.style.display = 'none'; }, 280);
        screen = null; stack.length = 0; liveFlags(); gameFlags();
    }
    E.onOpen(on);
}
function liveFlags() {                                    // WAiNK: the world goes on (its camera), the aim in the middle of the screen
    const w = phone.open && !!screen && screen.app === 'wink';
    if (w !== phone.live) { phone.live = w; E.onOpen(true); }
    aimEl.style.display = w ? 'block' : 'none'; if (!w) { scanRec = null; aimEl.classList.remove('on'); }
}
function hints() {
    if (screen && screen.game) { hintEl.textContent = screen.game === 'dood' ? T().mg_helpD : T().mg_helpS; return; }
    // (0.14.1, owner: "easy to spot on a TV from the couch") the buttons as coloured keys: A / OK green, B / Back red
    hintEl.textContent = '';
    (E.pads() ? T().ph_hintPad : T().ph_hintRemote).split('  ·  ').forEach((p, i) => {
        const k = p.indexOf(' '), w = el('span', 'hk', null, hintEl);
        el('b', i ? 'no' : 'ok', k > 0 ? p.slice(0, k) : p, w); if (k > 0) w.appendChild(document.createTextNode(p.slice(k)));
    });
}
function gameFlags() {                                     // a mini-game on screen: the canvas instead of the list, the world held
    const g = phone.open && screen && screen.game ? screen.game : '';
    if (g !== (phone.game || '')) {
        if (phone.game) mgClose();
        phone.game = g || false; gameEl.style.display = g ? 'block' : 'none'; listEl.parentNode.style.display = g ? 'none' : '';
        if (g) { cardEl.style.display = 'none'; mgOpen(g, gameEl); }
        hints(); E.onOpen(true);
    }
}
function showHome(on) { homeEl.style.display = on ? 'block' : 'none'; appEl.style.display = on ? 'none' : 'flex'; if (on) paintHome(); }
function paintHome() {
    const t = T(), big = homeEl.firstChild;
    big.firstChild.textContent = clockText(); big.lastChild.textContent = t.ph_today + '  ·  ' + t['w_' + KINDS[weather.kind]];
    for (let i = 0; i < APPS.length; i++) {
        const b = appEls[i]; b.lastChild.textContent = t['ap_' + APPS[i].id]; b.classList.toggle('f', i === homeSel);
        const n = badges[APPS[i].id] || 0, bd = b.firstChild.lastChild; bd.textContent = n > 9 ? '9+' : n ? '' + n : ''; bd.style.display = n ? 'block' : 'none';
    }
    widgets();
}
function widgets() {
    const t = T();
    const g = wGps.children; g[0].textContent = t.ph_gps;
    if (nav.on) { g[1].textContent = nav.name; g[2].textContent = dist(nav.left) + '  ·  ' + mins(nav.eta); } else { g[1].textContent = t.ph_noDest; g[2].textContent = ''; }
    const w = wWx.children; w[0].textContent = t.ap_weather; w[1].textContent = t['w_' + KINDS[weather.kind]];
    w[2].textContent = weather.held ? "" : t.w_in.replace("%d", Math.max(1, Math.round(weather.t / 60))) + ' · ' + t['w_' + KINDS[weather.q[0] === undefined ? weather.kind : weather.q[0]]];
}
// ---------------------------------------------------------------- formatting
function dist(m) { return m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' km' : (Math.max(10, Math.round(m / 10) * 10)) + ' m'; }
function mins(s) { const m = Math.max(1, Math.round(s / 60)); return m + ' min'; }
function arriveAt(s) { const m = Math.floor((clock.min + s) % 1440), h = Math.floor(m / 60), n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }   // (a game minute each real second)
// ---------------------------------------------------------------- screens: { title, card(el), rows() -> [{ t, s, r, act, cls }] }
function openApp(id) {
    badges[id] = 0;
    if (id === 'cam') { E.camera(); return; }                        // (0.14.0: the camera takes the whole screen)
    stack.length = 0; push(APPS3.indexOf(id) >= 0 ? gigMain(id) : id === 'photos' ? photosMain() : id === 'music' ? musicMain() : id === 'games' ? gamesMain() : id === 'agenda' ? agendaMain() : id === 'fit' ? fitMain() : id === 'maps' ? mapsMain() : id === 'weather' ? weatherMain() : id === 'wink' ? winkMain() : id === 'cops' ? copsMain() : id === 'disp' ? dispMain() : id === 'msg' ? msgMain() : id === 'bank' ? bankMain() : id === 'snap' ? snapMain() : settingsMain());
}
export function openAppId(id) { if ((id === 'ghost' && age.kid) || appHidden(id)) return; if (!phone.open) openPhone(true); const i = APPS.findIndex(A => A.id === id); if (i >= 0) { homeSel = i; openApp(id); } }   // (the checks, main.js)
function push(S) { if (screen) { screen.sel = sel; stack.push(screen); } screen = S; sel = S.sel || 0; liveFlags(); gameFlags(); showHome(false); appEl.classList.remove('in'); void appEl.offsetWidth; appEl.classList.add('in'); paint(); }
function goBack() {
    if (stack.length) { screen = stack.pop(); sel = screen.sel || 0; liveFlags(); gameFlags(); paint(); return; }
    if (screen) { screen = null; liveFlags(); gameFlags(); showHome(true); return; }
    openPhone(false);
}
let rowsNow = [];
function paint() {
    if (!screen) return;
    appEl.dataset.app = screen.app || '';
    titleEl.textContent = screen.title();
    if (screen.game) { backEl.textContent = '‹ ' + (stack.length ? stack[stack.length - 1].title() : ''); cardEl.style.display = 'none'; return; }
    backEl.textContent = '‹ ' + (stack.length ? stack[stack.length - 1].title() : '');
    cardEl.textContent = ''; cardEl.style.display = screen.card ? 'block' : 'none'; if (screen.card) screen.card(cardEl);
    rowsNow = screen.rows();
    if (screen.first && !screen.painted) { const i = rowsNow.findIndex(r => (r.cls || '').indexOf('reply') >= 0); sel = i >= 0 ? i : rowsNow.length - 1; }   // (a thread: on the reply, else the newest)
    screen.painted = true;
    while (sel < rowsNow.length - 1 && isSec(rowsNow[sel])) sel++;
    if (sel >= rowsNow.length) sel = Math.max(0, rowsNow.length - 1);
    listEl.textContent = '';
    const isBtn = (r) => !!(r && r.act && /\b(good|warn)\b/.test(r.cls || ''));   // (0.14.1: accept / OK and cancel / decline: coloured buttons)
    const solo = (r) => !r || isBtn(r) || /\b(sec|bub|reply)\b/.test(r.cls || '');      // (iOS grouped lists: a section's rows in one rounded card, hairlines between)
    rowsNow.forEach((r, i) => {
        const g = solo(r) ? '' : (solo(rowsNow[i - 1]) ? ' gs' : '') + (solo(rowsNow[i + 1]) ? ' ge' : '');
        const e = el('div', 'ph-row' + (r.cls ? ' ' + r.cls : '') + (isBtn(r) ? ' btn' : '') + g + (i === sel ? ' f' : ''), null, listEl);
        if (r.img !== undefined) { const im = el('img', 'th', null, e); if (r.img) im.src = r.img; }   // (0.14.0: a photo's thumbnail)
        const txt = el('div', 'tx', null, e); el('b', null, r.t, txt); if (r.s) el('span', null, r.s, txt);
        if (r.bar !== undefined) { const b = el('i', 'bar', null, e), u = el('u', null, null, b); u.style.width = Math.round(r.bar * 100) + '%'; }
        if (r.sw !== undefined) { el('i', 'sw' + (r.sw ? ' on' : ''), null, e); }
        else { if (r.r) el('em', null, r.r, e); if (r.act && !isBtn(r)) el('i', 'go', r.go === '‹ ›' ? '›' : r.go || '›', e); }
        e.onclick = () => { if (!phone.open) return; sel = i; activate(); };
    });
    follow();
    shownVer = nav.ver; wxVer = weather.ver;
}
function follow() {                                       // keep the focused row in view (whole rows)
    const rows = listEl.children; if (!rows.length) { listEl.style.transform = ''; return; }
    const r = rows[sel], lw = listEl.parentNode, h = lw.clientHeight, top = r.offsetTop, bot = top + r.offsetHeight;
    let y = -(parseFloat(listEl.dataset.y || '0'));
    if (top < y) y = top; else if (bot > y + h) y = bot - h;
    listEl.dataset.y = '' + (-y); listEl.style.transform = 'translateY(' + (-y) + 'px)';
}
function isSec(r) { return !!r && /\bsec\b/.test(r.cls || ''); }
function focusRow(i) { const rows = listEl.children; if (rows[sel]) rows[sel].classList.remove('f'); sel = i; if (rows[sel]) rows[sel].classList.add('f'); follow(); }
function activate() { const r = rowsNow[sel]; if (r && r.act) { E.click(); r.act(); } }
// (0.47.0) live screens (Cop Scanner each second, an offer's countdown, the GPS card) without rebuilding the DOM: the card is
// built aside and only its changed text written; the rows likewise when the same rows come back, else one full paint
let scratch = null;
function sameShape(a, b) {
    if (a.childNodes.length !== b.childNodes.length) return false;
    for (let i = 0; i < a.childNodes.length; i++) {
        const x = a.childNodes[i], y = b.childNodes[i];
        if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) return false;
        if (x.nodeType === 1 && (x.className !== y.className || x.style.cssText !== y.style.cssText || !sameShape(x, y))) return false;
    }
    return true;
}
function syncText(a, b) { for (let i = 0; i < a.childNodes.length; i++) { const x = a.childNodes[i], y = b.childNodes[i]; if (x.nodeType === 3) { if (y.data !== x.data) y.data = x.data; } else syncText(x, y); } }
function cardSync() {
    if (!scratch) scratch = document.createElement('div');
    scratch.textContent = ''; screen.card(scratch);
    if (sameShape(scratch, cardEl)) { syncText(scratch, cardEl); return; }
    cardEl.textContent = ''; while (scratch.firstChild) cardEl.appendChild(scratch.firstChild);
}
function liveSync() {
    if (!screen) return;
    const R = screen.rows(), L = listEl.children;
    if (R.length !== rowsNow.length || L.length !== R.length) { paint(); return; }
    for (let i = 0; i < R.length; i++) { const a = R[i], b = rowsNow[i]; if (a.t !== b.t || a.cls !== b.cls || !a.s !== !b.s || !a.r !== !b.r || a.sw !== b.sw || a.bar !== b.bar || a.img !== b.img || !a.act !== !b.act) { paint(); return; } }
    if (screen.card) cardSync();
    for (let i = 0; i < R.length; i++) {
        const a = R[i], b = rowsNow[i];
        if (a.s && a.s !== b.s) { const e = L[i].querySelector('.tx span'); if (e) e.textContent = a.s; }
        if (a.r && a.r !== b.r) { const e = L[i].querySelector('em'); if (e) e.textContent = a.r; }
    }
    rowsNow = R;                                                     // (the rows' latest actions)
}
// ---------------------------------------------------------------- input
export function phoneInput(a) {
    if (!phone.open) return false;
    if (a === 'cancel') { E.click(); goBack(); return true; }
    if (a === 'menu') { openPhone(false); return true; }
    if (screen && screen.game) { if (a === 'left' || a === 'right' || a === 'confirm') mgInput(a, true); return true; }   // (a mini-game: B / Back quits it)
    if (!screen) {                                         // the home screen: a grid of apps
        let i = homeSel, r = 0; while (r < HROWS_.length - 1 && HROWS_[r].indexOf(i) < 0) r++;
        const row = HROWS_[r], c = row.indexOf(i), rtl = document.documentElement.dir === 'rtl';   // (0.47.0: the grid runs right to left in Arabic)
        if (a === (rtl ? 'right' : 'left')) i = row[Math.max(0, c - 1)]; else if (a === (rtl ? 'left' : 'right')) i = row[Math.min(row.length - 1, c + 1)];
        else if (a === 'up' && r > 0) { const R2 = HROWS_[r - 1]; i = R2[Math.min(R2.length - 1, Math.round(c * (R2.length - 1) / Math.max(1, row.length - 1)))]; }
        else if (a === 'down' && r < HROWS_.length - 1) { const R2 = HROWS_[r + 1]; i = R2[Math.min(R2.length - 1, Math.round(c * (R2.length - 1) / Math.max(1, row.length - 1)))]; }
        else if (a === 'confirm') { E.click(); openApp(APPS[homeSel].id); return true; }
        if (i !== homeSel) { homeSel = i; paintHome(); E.tick(); }
        return true;
    }
    if (a === 'up' || a === 'down') {                         // (section headers are not stops: iOS lists)
        let i = sel + (a === 'up' ? -1 : 1); while (i >= 0 && i < rowsNow.length && isSec(rowsNow[i])) i += a === 'up' ? -1 : 1;
        if (i >= 0 && i < rowsNow.length) { focusRow(i); E.tick(); }
    }
    else if ((a === 'left' || a === 'right') && rowsNow[sel] && rowsNow[sel].side) { rowsNow[sel].side((a === 'right') !== (document.documentElement.dir === 'rtl') ? 1 : -1); E.tick(); }   // (0.47.0: mirrored in Arabic, as the menu's sliders)
    else if ((a === 'left' || a === 'right') && screen.app === 'wink') E.turn(a === 'right' ? 1 : -1);   // (the remote: WAiNK turns him to aim)
    else if (a === 'confirm') activate();
    return true;
}
// (0.12.0) a button let go while the phone is open: the mini-games' held steering / sprint
export function phoneHeld(a, down) { if (phone.open && screen && screen.game && (a === 'left' || a === 'right' || a === 'confirm')) mgInput(a, down); }
export function phoneButtonUp(i) { if (i === 14) phoneHeld('left', false); else if (i === 15) phoneHeld('right', false); else if (i === 0) phoneHeld('confirm', false); }
// a controller's buttons while the phone is open: D-pad, A, B (the rest still plays)
export function phoneButton(i) {
    if (!phone.open) return false;
    if (i === 12) return phoneInput('up'); if (i === 13) return phoneInput('down'); if (i === 14) return phoneInput('left'); if (i === 15) return phoneInput('right');
    if (i === 0) return phoneInput('confirm'); if (i === 1) return phoneInput('cancel');
    return false;
}
// ---------------------------------------------------------------- notifications
let quiet = false;
export function noteQuiet(on) { quiet = on; if (on && noteEl) noteEl.classList.remove('on'); }   // (0.87.0: a cut scene has the screen to itself: the banners come after it)
export function notify(app, title, text, silent) {
    if (app && !(phone.open && screen && screen.app === app)) badges[app] = (badges[app] || 0) + 1;
    if (phone.open && !screen) paintHome();
    if (!phone.notif) return;
    if (!silent && !quiet && E.note) E.note(phone.tone);                          // (0.16.4 the owner's notification sounds)
    notes.push({ app, title, text, snd: quiet && !silent }); if (notes.length > 4) notes.shift();
    if (!noteT) nextNote();
}
function nextNote() {
    if (quiet) { noteEl.style.display = 'none'; noteT = setTimeout(nextNote, 600); return; }
    const n = notes.shift(); if (!n) { noteEl.classList.remove('on'); noteT = setTimeout(() => { noteEl.style.display = 'none'; noteT = 0; }, 260); return; }
    const A = APPS.find(x => x.id === n.app) || APPS[0], ic = noteEl.firstChild; ic.style.setProperty('--c0', A.c0); ic.style.setProperty('--c1', A.c1);
    ic.textContent = ''; svg(A.d, ic);
    const tx = noteEl.lastChild; tx.children[0].textContent = (n.app ? T()['ap_' + n.app] || '' : T().ap_maps) + '  ·  ' + T().sn_now; tx.children[1].textContent = n.title; tx.children[2].textContent = n.text || '';
    if (n.snd && E.note) E.note(phone.tone);
    noteEl.style.display = 'flex'; void noteEl.offsetWidth; noteEl.classList.add('on');
    noteT = setTimeout(() => { noteEl.classList.remove('on'); noteT = setTimeout(nextNote, 320); }, 3800);
}
// ---------------------------------------------------------------- each frame (cheap): the clock, the live numbers, the GPS banner, events
export function phoneTick(dt, hudOn) {
    if (!root) return;
    if (E.ring) E.ring(!!wu.call, phone.ring);                          // (0.16.4) the ringtone while a call rings
    if (nav.arrived) { notify('maps', T().m_arrived, nav.arrived); nav.arrived = ''; }
    if (weather.ver !== wxVer && weather.ver) { wxVer = weather.ver; if (weather.kind >= 2) notify('weather', T().ap_weather, T().w_changed.replace('%s', T()['w_' + KINDS[weather.kind]])); if (phone.open && screen && screen.app === 'weather') paint(); }
    if (scan.ver !== scanVer) copEvents();
    if (wu.ver !== wuVer) wuEvents();
    if (bank.ver !== bankVer) bankEvents();
    if (sn.ver !== snVer) snEvents();
    if (wu.call) callTick(dt);
    if (gig.note) { const O = gig.note; gig.note = null; notify(O.app, T().gg_kind[O.kind], T().gg_note.replace('%s', offerTitle(O)).replace('%d', O.pay)); }
    if (garage.ver !== garVer) { garVer = garage.ver; if (phone.open && screen && screen.app === 'wink' && !phone.live) paint(); }
    if (ryde.ver !== rydeVer) { rydeVer = ryde.ver; if (phone.open && screen && screen.app === 'yalla') paint(); }
    if (cop.ver !== copVer) { copVer = cop.ver; if (phone.open && screen && screen.app === 'disp') paint(); }   // (0.46.4 a call offered, taken or over)
    if (gig.ver !== gigVer) { gigVer = gig.ver; if (phone.open && screen && APPS3.indexOf(screen.app) >= 0) paint(); }
    if (phone.game) mgTick(dt);
    if (radio.ver !== muVer) { muVer = radio.ver; if (phone.open && screen && screen.app === 'music') paint(); }
    if (phone.open && screen && screen.app === 'music' && (muT += dt) > 0.25) { muT = 0; musicProgress(); }
    if (photos.ver !== phVer) { phVer = photos.ver; if (phone.open && screen && (screen.app === 'photos' || screen.app === 'msg' || screen.app === 'snap')) paint(); }
    for (let i = REPLY.length - 1; i >= 0; i--) if (E.time() >= REPLY[i].at) { const R = REPLY[i]; REPLY.splice(i, 1); wuAdd(R.who, { k: 'wu_photoR', p: R.n, m: clock.min }); E.save(); }
    if (phone.open) fpvFlags();
    if (phone.live && (copT -= dt) <= 0) { copT = 0.25; winkTick(); }
    else if (phone.open && screen && screen.app === 'cops' && (copT -= dt) <= 0) { copT = 1; liveSync(); }   // (0.47.0: only the texts that changed; a full paint when the rows did)
    liveT -= dt;
    if (liveT <= 0) {
        liveT = 0.5;
        if (phone.open) {
            const c = clockText(); if (c !== lastClock) { lastClock = c; clockEl.textContent = c; if (!screen) homeEl.firstChild.firstChild.textContent = c; }
            if (!screen) widgets();
            else if (APPS3.indexOf(screen.app) >= 0 && screen.offer) { if (screen.card) cardSync(); }   // (0.47.0: the countdown's text node, not the card rebuilt)
            else if (screen.app === 'maps' && screen.live) { if (nav.ver !== shownVer) paint(); else if (screen.card) cardSync(); }
        }
        banner(hudOn);
    }
}
// the GPS's banner at the top while a route is on: the next turn (an arrow, how far, onto which street), the arrival time
function banner(hudOn) {
    const show = nav.on && hudOn && !phone.open && !E.hideNav();
    if (!show) { if (navShown) { navEl.style.display = 'none'; navShown = ''; } return; }
    const t = T(), ar = E.lang() === 'ar';
    const turn = nav.rn > 1 ? nav.turn : 0, d = turn ? nav.turnD : nav.left;
    const st = turn && nav.turnSt ? (ar ? nav.turnSt.nameAr || nav.turnSt.name : nav.turnSt.name) : nav.name;
    const key = turn + '|' + Math.round(d / 10) + '|' + st + '|' + Math.round(nav.eta / 30) + '|' + nav.lane;
    if (key === navShown) return; navShown = key;
    navEl.style.display = 'flex';
    navArrow.style.transform = 'rotate(' + (turn * 90) + 'deg)';
    navDist.textContent = dist(d) + '  ' + (turn ? (turn < 0 ? t.m_turnL : t.m_turnR) : t.m_straight);
    navStreet.textContent = (nav.lane ? (nav.lane < 0 ? t.m_keepL : t.m_keepR) + '  ·  ' : '') + (turn && st ? t.m_onto.replace('%s', st) : st);   // (0.13.1: the lane)
    navEta.textContent = mins(nav.eta) + '  ·  ' + dist(nav.left);
}
// ---------------------------------------------------------------- Maps
function catalogue(kind) {                              // destinations of one kind (the game's own lists), with their distance
    const t = T(), me = E.me(), out = [];
    const add = (k, id, n, x, z, s) => out.push({ k, id, n, x, z, s, d: Math.hypot(x - me[0], z - me[1]) });
    if (kind === 'places' || kind === 'all') { const P = world.I.places; for (let i = 1; i < P.length; i++) add('place', '' + i, E.placeName(i), P[i][2], P[i][3], t.k_place); }
    if (kind === 'services' || kind === 'all') for (const S of SHOPS) if (S.kind !== 'biz' && !ageHidden(S) && (S.px || S.x)) add(S.kind, S.id, E.shopName(S), S.px || S.x, S.pz || S.z, t['k_' + S.kind]);
    if (kind === 'biz' || kind === 'all') for (const S of SHOPS) if (S.kind === 'biz' && !ageHidden(S) && E.bizOpen(S)) add('biz', S.id, E.shopName(S), S.px || S.x, S.pz || S.z, (shops.owned[S.id] ? t.m_owned : t.m_forSale + '  ·  ' + BIZ[S.id].price + ' DH'));
    if (kind === 'all') { const M = E.nextMission(); if (M) add('mission', '' + M.i, M.title, M.x, M.z, t.k_mission); }
    return out;
}
function go(D) {
    E.trackMission(false);
    navSet(D.k, D.id, D.n, D.x, D.z); notify('', T().m_destSet.replace('%s', D.n), ''); E.save();
    stack.length = 0; screen = null; push(mapsMain());
}
function destRows(list, empty) {
    const t = T();
    if (!list.length) return [{ t: empty || t.m_empty, cls: 'dim' }];
    return list.map(D => ({ t: D.n, s: D.s, r: dist(D.d), act: () => go(D) }));
}
function mapsMain() {
    return {
        app: 'maps', live: true, title: () => T().ap_maps,
        card: (c) => {
            const t = T();
            if (!nav.on) { el('b', null, t.ph_noDest, c); el('span', null, t.m_pinD, c); return; }
            el('small', null, t.k_mission === t['k_' + nav.kind] ? t.k_mission : (t['k_' + nav.kind] || t.k_pin), c);
            el('b', null, nav.name, c);
            const row = el('div', 'nums', null, c);
            el('em', null, dist(nav.left), row); el('em', null, mins(nav.eta), row); el('em', null, t.m_arrive.replace('%s', arriveAt(nav.eta)), row);
            const turn = nav.rn > 1 ? nav.turn : 0, st = turn && nav.turnSt ? (E.lang() === 'ar' ? nav.turnSt.nameAr || nav.turnSt.name : nav.turnSt.name) : '';
            el('span', 'turn', nav.rn < 2 ? t.m_line : turn ? dist(nav.turnD) + '  ·  ' + (turn < 0 ? t.m_turnL : t.m_turnR) + (st ? ' ' + t.m_onto.replace('%s', st) : '') : t.m_straight, c);
            el('span', null, (nav.walk ? t.m_walk : t.m_drive) + (E.missionOn() ? '  ·  ' + t.m_paused : ''), c);
        },
        rows: () => {
            const t = T(), R = [];
            if (nav.on) {
                R.push({ t: t.m_cancel, act: () => { navClear(); E.save(); paint(); }, cls: 'warn' });
                if (DRV.on && DRV.style === 'tesla') R.push(tesla.auto ? { t: t.ts_autoStop, act: () => { autoOff(); paint(); }, cls: 'warn' } : { t: t.ts_auto, s: t.ts_autoD, act: () => { if (autoOn()) { notify('maps', t.ts_auto, t.ts_autoOn); openPhone(false); } else notify('maps', t.ts_auto, t.ts_autoNo); }, cls: 'good' });   // (0.39.0: the Tesla drives itself along the route)
                if (!navIsSaved()) R.push({ t: t.m_save, act: () => { navSave(); E.save(); paint(); } }); else R.push({ t: t.m_savedOk, cls: 'dim' });
            }
            R.push({ t: t.mp_city, s: t.mp_cityD, act: () => { openPhone(false); E.openMap(); } });   // (0.10.5: the city map, from the phone)
            const M = E.nextMission();
            if (M) R.push({ t: t.m_next, s: M.title, r: dist(Math.hypot(M.x - E.me()[0], M.z - E.me()[1])), act: () => go({ k: 'mission', id: '' + M.i, n: M.title, x: M.x, z: M.z }) });
            R.push({ t: t.m_route, s: t.m_modesD[nav.mode], r: t.m_modes[nav.mode], go: '‹ ›', act: () => { nav.mode = (nav.mode + 1) % 3; nav.ver++; E.save(); paint(); }, side: (d) => { nav.mode = (nav.mode + d + 3) % 3; nav.ver++; E.save(); paint(); } });
            R.push({ t: t.m_pin, s: t.m_pinD, act: () => { openPhone(false); E.pickOnMap(); } });
            R.push({ t: t.m_saved, r: '' + nav.saved.length, act: () => push(savedScreen()) });
            R.push({ t: t.m_recent, act: () => push(listScreen(t.m_recent, () => nav.recent.map(D => ({ ...D, s: t['k_' + D.k] || '', d: Math.hypot(D.x - E.me()[0], D.z - E.me()[1]) })))) });
            R.push({ t: t.m_nearby, act: () => push(listScreen(t.m_nearby, () => catalogue('all').filter(D => D.d < 1500).sort((a, b) => a.d - b.d))) });
            R.push({ t: t.m_search, act: search });
            R.push({ t: t.m_places, act: () => push(listScreen(t.m_places, () => catalogue('places').sort((a, b) => a.d - b.d))) });
            R.push({ t: t.m_services, act: () => push(listScreen(t.m_services, () => catalogue('services').sort((a, b) => a.d - b.d))) });
            R.push({ t: t.m_biz, act: () => push(listScreen(t.m_biz, () => catalogue('biz').sort((a, b) => a.d - b.d))) });
            return R;
        }
    };
}
function listScreen(title, list) { return { app: 'maps', title: () => title, rows: () => destRows(list().map(D => ({ k: D.k, id: D.id, n: D.n, x: D.x, z: D.z, s: D.s, d: D.d }))) }; }
function savedScreen() {
    return {
        app: 'maps', title: () => T().m_saved,
        rows: () => {
            const t = T(), me = E.me();
            if (!nav.saved.length) return [{ t: t.m_empty, cls: 'dim' }];
            return nav.saved.map((D, i) => ({ t: D.n, s: t['k_' + D.k] || '', r: dist(Math.hypot(D.x - me[0], D.z - me[1])), act: () => go(D), go: '›', side: (d) => { if (d < 0) { navUnsave(i); E.save(); paint(); } } }));
        }
    };
}
function search() {
    E.keyboard(T().m_searchLabel).then((q) => {
        if (!q || !phone.open) return;
        const s = q.trim().toLowerCase(); if (!s) return;
        const all = catalogue('all').filter(D => D.n.toLowerCase().indexOf(s) >= 0);
        const me = E.me(), seen = {}, R = world.area.roads;            // the streets by name (their middle)
        for (let i = 0; i < R.length && all.length < 40; i++) {
            const r = R[i], n = r.name; if (!n) continue;
            const hit = n.toLowerCase().indexOf(s) >= 0 || (r.nameAr && r.nameAr.indexOf(q.trim()) >= 0); if (!hit) continue;
            const p = r.p, m = Math.floor(p.length / 6) * 3, x = p[m], z = p[m + 2], key = n;
            if (seen[key] && seen[key].d <= Math.hypot(x - me[0], z - me[1])) continue;
            const D = { k: 'street', id: 'r' + i, n: E.lang() === 'ar' ? r.nameAr || n : n, x, z, s: T().k_street, d: Math.hypot(x - me[0], z - me[1]) };
            if (seen[key]) all.splice(all.indexOf(seen[key]), 1, D); else all.push(D);
            seen[key] = D;
        }
        all.sort((a, b) => a.d - b.d);
        push({ app: 'maps', title: () => T().m_results.replace('%s', q.trim()), rows: () => destRows(all, T().m_none) });
    });
}
// a waypoint from the city map (src/ui/bigmap.js)
const LTR = (s) => '\u2066' + s + '\u2069';         // (a plate reads left to right, its Arabic letter in the middle, in every language)
export function setWaypoint(x, z) {
    E.trackMission(false);
    const st = streetAt(x, z, 40), name = st ? (E.lang() === 'ar' ? st.nameAr || st.name : st.name) : T().m_pinName;
    navSet('pin', 'pin', name, x, z); notify('maps', T().m_destSet.replace('%s', name), ''); E.save();
}
// ---------------------------------------------------------------- Weather
function weatherMain() {
    return {
        app: 'weather', title: () => T().ap_weather,
        card: (c) => {
            const t = T();
            el('small', null, t.w_now + '  ·  ' + clockText() + (season.v >= 0 && t.seasons ? '  ·  ' + t.seasons[season.v] : ''), c);   // (0.14.6 the season)
            el('b', null, t['w_' + KINDS[weather.kind]], c);
            const row = el('div', 'nums', null, c);
            el('em', null, t.w_windFrom + ' ' + Math.round(10 + weather.wind * 50) + ' km/h', row);
            el('em', null, t.w_rainNow + ' ' + Math.round(weather.rain * 100) + '%', row);
            el('em', null, t.w_fogNow + ' ' + (weather.fog > 0.5 ? '< 300 m' : weather.fog > 0.15 ? '~ 1 km' : '> 5 km'), row);
            el('span', null, weather.dirX > 0.3 ? t.w_west : weather.dirX < -0.3 ? t.w_levante : '', c);
        },
        rows: () => {
            const t = T(), R = [];
            if (weather.held) { R.push({ t: t.w_held, cls: 'dim' }); return R; }
            R.push({ t: t.w_forecast, cls: 'sec' });
            let at = weather.t;
            for (let i = 0; i < weather.q.length; i++) {
                const k = weather.q[i];
                R.push({ t: t['w_' + KINDS[k]], s: warnOf(k), r: i ? t.w_then.replace('%d', Math.round(weather.qd[i - 1] / 60)) : t.w_in.replace('%d', Math.max(1, Math.round(at / 60))) });
                at += weather.qd[i];
            }
            return R;
        }
    };
}
function warnOf(k) { const t = T(); return k === 2 ? t.w_warnRain : k === 3 ? t.w_warnFog : k === 4 ? t.w_warnWind : ''; }
// ---------------------------------------------------------------- WAiNK: the vehicle in the middle of the screen, read off its own data
function winkTick() {
    const S = E.scanCar(), c = S.rec;
    aimEl.classList.toggle('on', !!c);
    if (c !== scanRec || (c && (c.hp === undefined ? 100 : c.hp) !== scanHp)) { scanRec = c; scanHp = c ? (c.hp === undefined ? 100 : c.hp) : -1; scanKind = S.kind; paint(); }
    else if (c && screen && screen.card) { cardEl.textContent = ''; screen.card(cardEl); }
    if (c) aimEl.lastChild.textContent = T().wk_cat[MODELS[c.style] ? MODELS[c.style][2] : 'compact'] + '  ·  ' + Math.round(S.d) + ' m';
    else aimEl.lastChild.textContent = '';
}
let scanKind = '';
function winkMain() {
    return {
        app: 'wink', title: () => T().ap_wink,
        card: (cd) => {
            const t = T(), c = scanRec;
            if (!c) { el('b', null, t.wk_none, cd); el('span', null, t.wk_aimD, cd); return; }
            const M = MODELS[c.style] || MODELS.hatch;
            el('small', null, t.wk_cat[M[2]] + '  ·  ' + t.wk_state[scanKind], cd);
            el('b', null, M[0] + ' ' + M[1], cd);
            el('span', null, t.wk_dist.replace('%d', Math.round(E.scanCar().d)), cd);
        },
        rows: () => {
            const t = T(), c = scanRec;
            const mine = { t: t.veh_mine, s: t.veh_mineD, r: '' + (garage.list.length + (E.patrolCar && E.patrolCar() ? 1 : 0)), act: () => push(vehList()) };   // (0.14.0: his own vehicles, Scooter Bros)
            if (!c) return [mine, { t: t.wk_aim, s: t.wk_aimD, cls: 'dim' }];
            const M = MODELS[c.style] || MODELS.hatch, hp = c.hp === undefined ? 100 : Math.max(0, c.hp), pn = paintName(c.c), R = ratings(c.style, hp, RT);
            const sp = t.wk_special[c.style], ex = M[3] ? exportPrice(c.style, c.c) : 0, val = valueOf(c.style, hp);
            // (0.34.0) how it is secured, and the immobiliser's hack
            const L = E.lockOf(c, scanKind), sec = [];
            sec.push({ t: t.wk_sec, r: t.wk_lock[L && c.hacked ? 1 : L], cls: L >= 2 && !c.hacked ? 'warn' : L ? '' : 'good' });
            if (L >= 2 && !c.hacked && scanKind === 'parked') sec.push(E.scanCar().d < 9 ? { t: t.wk_hack, s: t.wk_hackD, cls: 'good', act: () => E.hack(c) } : { t: t.wk_hack, s: t.wk_hackFar, cls: 'dim' });
            // (a car to hack: the hack first, under his thumb; else My vehicles stays on top)
            const top = sec.length > 1 ? [sec[1], sec[0], mine] : [mine, sec[0]];
            return top.concat([
                { t: t.wk_paint, r: sp || (pn ? t['col_' + pn] : '—') },
                { t: t.wk_cond, r: Math.round(hp) + '%', bar: hp / 100 },
                { t: t.wk_value, r: val ? val.toLocaleString('en-US') + ' DH' : t.wk_noSale },
                { t: t.wk_resale, r: ex ? t.wk_onList.replace('%d', ex) : M[3] ? t.wk_notList : t.wk_noSale, cls: ex ? 'good' : '' },
                { t: t.wk_top, s: R.top + ' km/h', bar: R.r[0] / 10, r: R.r[0] + '/10' },
                { t: t.wk_acc, s: R.acc + ' s', bar: R.r[1] / 10, r: R.r[1] + '/10' },
                { t: t.wk_hand, bar: R.r[2] / 10, r: R.r[2] + '/10' },
                { t: t.wk_dur, bar: R.r[3] / 10, r: R.r[3] + '/10' }
            ]);
        }
    };
}
// ---------------------------------------------------------------- My vehicles (0.14.0, src/sim/garage.js): his registered
// vehicles, where each one is (a safehouse's garage, out in the city, under him), its condition; Scooter Bros brings one
function vehName(G) { const M = MODELS[G.style] || MODELS.hatch; return M[0] + ' ' + M[1]; }
function vehWhere(G) { const t = T(), w = whereOf(G); return G.gone ? t.veh_wreck : garage.tow && garage.tow.G === G ? t.veh_towing : w === 'driving' ? t.veh_driving : w === 'out' ? (G.x !== undefined ? E.where(G.x, G.z) : t.veh_out) : t.veh_in.replace('%s', E.safeName(w)); }
function vehList() {
    return {
        app: 'wink', title: () => T().veh_mine,
        card: (cd) => { const t = T(); el('small', null, t.veh_count.replace('%d', garage.list.length).replace('%m', capacity()), cd); el('span', null, t.veh_how, cd); },
        rows: () => {
            const t = T(), P = E.patrolCar ? E.patrolCar() : null;       // (0.53.4: the officer's patrol car first)
            const R = garage.list.map(G => ({ t: vehName(G), s: LTR(G.plate) + '  ·  ' + vehWhere(G), bar: G.hp / 100, r: G.hp + '%', act: () => push(vehScreen(G.id)) }));
            if (P) R.unshift({ t: P.name, s: P.where, bar: P.hp / 100, r: P.hp + '%', act: () => push(patrolScreen()) });
            return R.length ? R : [{ t: t.veh_none, s: t.veh_how, cls: 'dim' }];
        }
    };
}
function patrolScreen() {
    return {
        app: 'wink', title: () => T().cr_patrol,
        card: (cd) => { const P = E.patrolCar(); if (!P) return; const t = T(); el('b', null, P.name, cd); el('em', null, t.wk_cond + ' ' + P.hp + '%', cd); el('span', null, P.where, cd); },
        rows: () => {
            const t = T(), P = E.patrolCar(); if (!P) return [{ t: t.veh_none, cls: 'dim' }];
            if (P.driving) return [{ t: P.where, cls: 'dim' }];
            return [{ t: t.cr_patrolCall, cls: 'good', act: () => E.callPatrol() }, { t: t.ph_gps, s: E.where(P.x, P.z), act: () => go({ k: 'pin', id: 'vehp', n: t.cr_patrol, x: P.x, z: P.z }) }];
        }
    };
}
function vehScreen(id) {
    const G = () => garage.list.find(g => g.id === id);
    return {
        app: 'wink', title: () => G() ? vehName(G()) : '',
        card: (cd) => { const g = G(); if (!g) return; const t = T(); el('small', null, t.veh_plate, cd); el('b', 'big', LTR(g.plate), cd); const row = el('div', 'nums', null, cd); el('em', null, t.wk_cond + ' ' + g.hp + '%', row); el('em', null, (valueOf(g.style, g.hp) || 0).toLocaleString('en-US') + ' DH', row); el('span', null, vehWhere(g), cd); },
        rows: () => {
            const t = T(), g = G(); if (!g) return [{ t: t.veh_none, cls: 'dim' }];
            const w = whereOf(g), R = [];
            if (garage.del && garage.del.G === g) R.push({ t: t.veh_coming, cls: 'good' });
            else if (w !== 'driving' && !g.gone) R.push({ t: t.veh_deliver, s: t.veh_deliverD.replace('%d', DELIVER), cls: 'good', act: () => { const r = deliver(g); notify('wink', T().ap_wink, r ? (r === 'money' ? t.veh_money : t.gg_busy) : t.veh_onWay); E.save(); paint(); } });
            if (w === 'out' && g.x !== undefined) R.push({ t: t.ph_gps, s: E.where(g.x, g.z), act: () => go({ k: 'pin', id: 'veh' + id, n: vehName(g), x: g.x, z: g.z }) });
            // (0.39.0) the tow truck (dépannage) and, for a burnt-out one, its recovery rebuilt
            const towed = (r, ok) => { notify('wink', T().ap_wink, r ? (r === 'money' ? t.veh_money : r === 'none' ? t.veh_noSpace : r === 'here' ? t.veh_getOut : t.gg_busy) : ok); E.save(); paint(); };
            if (garage.tow && garage.tow.G === g) R.push({ t: t.veh_towing, s: t.veh_towingD.replace('%d', Math.max(1, Math.ceil(garage.tow.t))), cls: 'good' });
            else if (g.gone) R.push({ t: t.veh_recover, s: t.veh_recoverD, r: E.money$(recoverCost(g)), cls: 'good', act: () => towed(towReq(g, 'shop'), t.veh_recovering) });
            else if (w === 'out' || w === 'driving') {
                const A = towPlan(g, 'shop'), H = towPlan(g, 'home');
                if (A) R.push({ t: t.veh_towShop, s: t.veh_towShopD, r: E.money$(A.cost), act: () => towed(towReq(g, 'shop'), t.veh_towOrdered) });
                if (H) R.push({ t: t.veh_towHome, s: t.veh_towHomeD.replace('%s', E.safeName(H.key)), r: E.money$(H.cost), act: () => towed(towReq(g, 'home'), t.veh_towOrdered) });
            }
            if (g.trk) R.push({ t: t.veh_tracked, s: t.veh_trackedD, cls: 'warn' });
            return R;
        }
    };
}
// ---------------------------------------------------------------- Cop Scanner: the police radio (src/sim/scanner.js), units near him
const NOTE_KINDS = { search: 1, lost: 1, block: 1, heli: 1 };
function copEvents() {                                       // a notice for the events that matter (the new ones since last time)
    const n = Math.min(scan.ver - Math.max(0, scanVer), scan.log.length); scanVer = scan.ver;
    for (let i = n - 1; i >= 0; i--) { const e = scan.log[i]; if (NOTE_KINDS[e.k] && !(phone.open && screen && screen.app === 'cops')) notify('cops', T().ap_cops, copText(e)); else if (!(phone.open && screen && screen.app === 'cops')) badges.cops = (badges.cops || 0) + 1; }
    if (phone.open && screen && screen.app === 'cops') paint();
}
function hhmm(m) { const h = Math.floor(m / 60) % 24, n = Math.floor(m % 60); return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
function vehDesc(e) {
    const t = T(); if (!e.v) return t.cs_foot;
    const M = MODELS[e.v], pn = paintName(e.p), sp = t.wk_special[e.v];
    return t.cs_car.replace('%v', M ? t.wk_cat[M[2]] : e.v).replace('%p', sp || (pn ? t['col_' + pn] : ''));
}
function copText(e) {
    const t = T(), w = e.road ? (E.lang() === 'ar' ? e.road.nameAr || e.road.name : e.road.name) || E.where(e.x, e.z) : E.where(e.x, e.z);
    switch (e.k) {
        case 'crime': return t.cs_t_crime.replace('%c', t.cs_crime[e.a] || t.cs_crime[1]).replace('%w', w) + (e.b ? t.cs_byCop : t.cs_byCall) + ' ' + vehDesc(e);
        case 'level': return (e.b ? t.cs_t_up : t.cs_t_level).replace('%n', e.a) + ' ' + vehDesc(e);
        case 'unit': return t.cs_t_unit.replace('%u', t.cs_unit[e.a] || t.cs_unit[0]).replace('%s', t.cs_call.replace('%d', 10 + e.b)).replace('%w', w);
        case 'block': return t.cs_t_block.replace('%w', w);
        case 'heli': return (e.a ? t.cs_t_heliA : t.cs_t_heli).replace('%w', w);
        case 'search': return t.cs_t_search.replace('%w', w);
        case 'spotted': return t.cs_t_spot.replace('%w', w) + ' ' + vehDesc(e);
        case 'lost': return t.cs_t_lost;
        case 'down': return t.cs_t_down.replace('%w', w);
    }
    return '';
}
function bearing(dx, dz) { const a = Math.atan2(dx, -dz); return T().cs_dir[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; }
function copsMain() {
    return {
        app: 'cops', title: () => T().ap_cops,
        card: (cd) => {
            const t = T(), H = E.wanted();
            if (!H.level) { el('b', null, t.cs_quiet, cd); el('span', null, t.cs_quietD, cd); return; }
            el('small', null, t.cs_wanted.replace('%d', H.level) + '  ' + '★★★★★'.slice(0, H.level), cd);
            el('b', null, H.seen ? t.cs_pursuit : t.cs_search.replace('%s', Math.ceil(H.left) + ' s'), cd);
        },
        rows: () => {
            const t = T(), R = [], me = E.me(), PC = E.policeCars(); let n = 0;
            for (let i = 0; i < PC.length; i++) if (PC[i].mode && PC[i].mode !== 4 && Math.hypot(PC[i].x - me[0], PC[i].z - me[1]) < 900) n++;
            R.push({ t: t.cs_units, r: n ? t.cs_unitsN.replace('%d', n) : '', act: () => push(unitsScreen()) });
            R.push({ t: t.cs_feed, cls: 'sec' });
            if (!scan.log.length) R.push({ t: t.cs_none, cls: 'dim' });
            for (let i = 0; i < scan.log.length; i++) { const e = scan.log[i]; R.push({ t: copText(e), r: hhmm(e.m), cls: 'msg' + (e.k === 'lost' ? ' good' : e.k === 'level' || e.k === 'block' ? ' warn' : '') }); }
            return R;
        }
    };
}
function unitsScreen() {
    return {
        app: 'cops', title: () => T().cs_units,
        rows: () => {
            const t = T(), me = E.me(), PC = E.policeCars(), R = [];
            for (let i = 0; i < PC.length; i++) {
                const c = PC[i]; if (!c.mode || c.mode === 4) continue;
                const dx = c.x - me[0], dz = c.z - me[1], d = Math.hypot(dx, dz); if (d > 900) continue;
                R.push({ t: t.cs_unit[c.unit] + '  ·  ' + t.cs_call.replace('%d', 10 + i), s: (c.mode === 1 ? t.cs_role[c.role] : t.cs_mode[c.mode]), r: t.cs_near.replace('%d', Math.round(d / 10) * 10).replace('%s', bearing(dx, dz)), d });
            }
            R.sort((a, b) => a.d - b.d);
            return R.length ? R : [{ t: t.cs_none, cls: 'dim' }];
        }
    };
}
// ---------------------------------------------------------------- WhatUp: his contacts' messages (src/sim/msgs.js), calls
function cname(id) { return id === MEN ? T().mn_name : id === GF ? T().rl_name : id === NADIA ? T().vc_name : E.personName(id) || E.shopNameId(id) || id; }
function msgText(m) {
    const t = T();
    if (m.st) return E.storyText(m.k);
    if (m.k === 'wu_newList') return t.wu_newList.replace('%s', t.bodies[m.p[0]] + ' · ' + t['col_' + COLOR[m.p[1]]]);
    if (m.k === 'wu_safeFull') return t.wu_safeFull.replace('%s', E.shopNameId(m.p));
    if (m.k === 'wu_photo') return '📷 ' + t.wu_photo;
    if (m.k === 'wu_photoR') return t.wu_photoR[(m.p | 0) % t.wu_photoR.length];
    if (m.k === 'rl_text') return t.rl_text[(m.p | 0) % t.rl_text.length];                       // (0.15.1 Salma)
    if (m.k.startsWith('rl_ok_') || m.k === 'rl_later') return (t[m.k] || '').replace('%t', hhmm(m.p | 0)).replace('%s', m.x !== undefined ? E.where(m.x, m.z) : '');
    if (m.k.startsWith('wu_mem_')) { const L = t[m.k] || ['']; return L[(m.p | 0) % L.length].replace('%m', E.storyText((m.q || '') + '.title')).replace('%d', m.p | 0); }   // (0.16.13 the story's people remember)
    if (m.k === 'wu_ring') return t.wu_ring.replace('%s', typeof m.p === 'string' ? m.p : t.fighters[m.p] || '');   // (0.12.1: the fighter's name, any hall)
    return t[m.k] || '';
}
function wuEvents() {                                        // a notice for each new message from someone (not his own)
    wuVer = wu.ver; let unread = 0;
    for (const who of wu.order) {
        if (who === GF && !age.love) continue;                            // (0.31.0: under 16, her thread is not there)
        const L = wu.th[who]; unread += wuUnread(who);
        for (let i = 0; i < L.length; i++) { const m = L[i]; if (m.me || m.n) continue; m.n = 1; if (!(phone.open && screen && screen.who === who)) notify('msg', cname(who), msgText(m).slice(0, 90)); }
    }
    badges.msg = unread; if (phone.open && !screen) paintHome();
    if (phone.open && screen && screen.app === 'msg') paint();
}
function callTick(dt) {
    const c = wu.call;
    if (!c.rang) { c.rang = true; notify('msg', T().wu_calling.replace('%s', cname(c.who)), T().wu_callHint, true); }   // (the ringtone instead: phoneTick)
    const now = E.time(); if (!c.at) c.at = now + c.t;        // (rings for c.t seconds of game time, whatever the frame rate)
    if (phone.open && screen && screen.call) { c.at = Math.max(c.at, now + 2); return; }   // (answering: it waits)
    if (now >= c.at) { wuAdd(c.who, { k: 'wu_missed', m: clock.min, n: 1 }); badges.msg = (badges.msg || 0) + 1; wu.call = null; E.save(); if (phone.open && screen && screen.call) goBack(); }
}
function callScreen() {
    return {
        app: 'msg', call: true, title: () => T().wu_call,
        card: (cd) => { const c = wu.call; if (!c) return; el('small', null, T().wu_call, cd); el('b', null, cname(c.who), cd); el('span', 'ring', T().wu_calling.replace('%s', cname(c.who)), cd); },
        rows: () => {
            const t = T(), c = wu.call; if (!c) return [{ t: t.wu_none, cls: 'dim' }];
            return [{ t: t.wu_answer, cls: 'good', act: () => { const who = c.who; wu.call = null; stack.length = 0; screen = null; push(msgMain()); push(thread(who)); } },
                { t: t.wu_decline, cls: 'warn', act: () => { const who = c.who; wu.call = null; wuAdd(who, { k: 'wu_later', me: 1, m: clock.min }); E.save(); stack.length = 0; screen = null; push(msgMain()); } }];
        }
    };
}
function msgMain() {
    return {
        app: 'msg', title: () => T().ap_msg,
        rows: () => {
            const t = T(), R = [];
            if (wu.call) R.push({ t: t.wu_calling.replace('%s', cname(wu.call.who)), cls: 'good', act: () => push(callScreen()) });
            if (!wu.order.some(w => w !== GF || age.love)) R.push({ t: t.wu_none, cls: 'dim' });
            for (const who of wu.order) {
                if (who === GF && !age.love) continue;
                const L = wu.th[who], last = L[L.length - 1], n = wuUnread(who);
                R.push({ t: cname(who), s: (last.me ? t.wu_you + ': ' : '') + msgText(last).slice(0, 70), r: n ? '● ' + n : hhmm(last.m || 0), cls: n ? 'unread' : '', act: () => push(thread(who)) });
            }
            return R;
        }
    };
}
function thread(who) {
    return {
        app: 'msg', who, title: () => cname(who),
        rows: () => {
            const t = T(), L = wu.th[who] || [], R = []; wuRead(who); badges.msg = 0; for (const w of wu.order) if (w !== GF || age.love) badges.msg += wuUnread(w);
            for (let i = 0; i < L.length; i++) {
                const m = L[i], txt = msgText(m), loc = m.x !== undefined && m.x !== null && (m.x || m.z);
                R.push({ img: m.ph ? photoUrl(m.ph, true) : undefined, t: txt, s: loc ? E.where(m.x, m.z) : '', r: hhmm(m.m || 0), cls: 'msg bub' + (m.me ? ' me' : '') + (m.k === 'wu_missed' ? ' warn' : ''), act: loc ? () => go({ k: m.inv !== undefined ? 'mission' : 'msg', id: who + i, n: m.inv !== undefined ? E.missionTitle(m.inv) || cname(who) : E.where(m.x, m.z), x: m.x, z: m.z }) : null, go: '›' });
            }
            const last = L[L.length - 1];
            if (last && !last.me && last.inv !== undefined && last.inv === E.storyIdx()) {
                R.push({ t: t.wu_onWay, cls: 'reply', act: () => { wuAdd(who, { k: 'wu_onWay', me: 1, m: clock.min }); E.save(); go({ k: 'mission', id: '' + last.inv, n: E.missionTitle(last.inv), x: last.x, z: last.z }); } });
                R.push({ t: t.wu_later, cls: 'reply', act: () => { wuAdd(who, { k: 'wu_later', me: 1, m: clock.min }); E.save(); paint(); } });
            }
            if (who === MEN) {                                                  // (0.88.0) his men, after the story's second ending
                if (menOffer()) R.push({ t: t.mn_call, s: t.mn_callD, cls: 'reply', act: () => { askMen(); E.save(); paint(); } });
                else if (men.st) R.push({ t: t.mn_home, cls: 'warn', act: () => { menHome(); E.save(); paint(); } });
                else if (men.rest > 0) R.push({ t: t.mn_rest, cls: 'dim' });
            }
            if (who === GF) gfRows(R, t);                                       // (0.15.1) what he can say to Salma
            if (who === NADIA) {                                                // (0.15.3) Nadia's next job
                if (vc.cur) R.push({ t: t.vc_onIt.replace('%s', t['vc_job' + vc.cur]), cls: 'dim' });
                else if (viceOffer()) R.push({ t: t.vc_take.replace('%s', t['vc_job' + (vc.done + 1)]), cls: 'good', act: () => { const r = viceTake(); E.save(); if (r) notify('msg', t.vc_name, t.rl_busy); openPhone(false); } });
                if (vc.cur || jobs.kind === 'vice') R.push({ t: t.fx_viceCancel, cls: 'warn', act: () => { viceCancel(); E.save(); paint(); } });   // (0.47.0: a way out of her job: it blocks missions and gigs)
            }
            return R.length ? R : [{ t: t.wu_none, cls: 'dim' }];
        },
        card: who === GF ? gfCard : undefined,
        first: true
    };
}
// ---------------------------------------------------------------- Salma's thread (0.15.1, src/sim/romance.js): where they stand,
// then what he can say: ask her out, something sweet, a gift; her help (patching him up, an alibi), the date planned
function gfCard(cd) {
    const t = T(); el('small', null, t.rl_stages[rel.stage] || '', cd); el('b', null, t.rl_name, cd);
    const row = el('div', 'nums', null, cd); el('em', null, '♥ ' + t.rl_love + ' ' + Math.round(rel.love), row); el('em', null, t.rl_trust + ' ' + Math.round(rel.trust), row);
}
function gfRows(R, t) {
    const D = rel.date;
    if (D) R.push({ t: t['rl_dk_' + D.kind] + '  ·  ' + hhmm(D.at % 1440), s: E.where(D.x, D.z), cls: 'good', act: () => go({ k: 'pin', id: 'gf', n: t.rl_name, x: D.x, z: D.z }) });
    else R.push({ t: t.rl_out, cls: 'reply', act: () => push(gfDates()) });
    if (D || (jobs.kind === 'date' && !rel.danger)) R.push({ t: t.fx_dateCancel, cls: 'warn', act: () => { romanceEnd(); E.save(); paint(); } });   // (0.47.0: a way out of a date: it blocks missions, gigs and jobs)
    if (rel.sweetDay !== rel.day) R.push({ t: t.rl_sweetRow, cls: 'reply', act: () => { sendSweet(); E.save(); paint(); } });
    R.push({ t: t.rl_giftRow, cls: 'reply', act: () => push(gfGifts()) });
    if (rel.stage >= 2 && !D && E.hp()[0] < 120) R.push({ t: t.rl_healRow, cls: 'reply', act: () => { askHeal(); E.save(); paint(); } });
    const H = E.wanted(); if (rel.stage >= 3 && rel.alibiDay !== rel.day && H && H.level > 0 && H.level <= 2) R.push({ t: t.rl_alibiRow, cls: 'reply', act: () => { askAlibi(); E.save(); paint(); } });
    // (0.16.0) his partner for a while: she decides; once with him (or on her way), he can send her home
    if (partnerOffer()) R.push({ t: t.rl_k_pt, s: t.rl_d_pt, cls: 'reply', act: () => { askPartner(); E.save(); paint(); } });
    else if (rel.pt && rel.pt.st !== 'ask') R.push({ t: t.rl_k_ptoff, cls: 'warn', act: () => { sendHome(); E.save(); paint(); } });
}
function gfDates() {
    return {
        app: 'msg', title: () => T().rl_out,
        rows: () => {
            const t = T(), R = [], K = ['dinner', 'walk', 'drive'];
            if (rel.stage >= 2 && E.adult()) K.push('club');
            if (rel.stage >= 3 && E.adult()) K.push('home');
            for (const k of K) R.push({ t: t['rl_dk_' + k], s: t['rl_dd_' + k], act: () => { const r = askOut(k); E.save(); goBack(); if (r === 'busy') notify('msg', t.rl_name, t.rl_busy); } });
            return R;
        }
    };
}
function gfGifts() {
    return {
        app: 'msg', title: () => T().rl_giftRow,
        rows: () => {
            const t = T();
            return GIFTS.map((G, i) => ({ t: t.rl_giftN[i], r: G[0].toLocaleString('en-US') + ' DH', cls: 'good', act: () => { const r = sendGift(i); E.save(); goBack(); if (r === 'money') notify('msg', t.rl_name, t.veh_money); } }));
        }
    };
}
// ---------------------------------------------------------------- BuckMe: his money and every change of it (src/sim/bank.js)
function money(a) { return (a > 0 ? '+' : a < 0 ? '−' : '') + Math.abs(a).toLocaleString('en-US') + ' DH'; }
function bankEvents() {
    const n = Math.min(bank.ver - Math.max(0, bankVer), bank.log.length); bankVer = bank.ver; if (bankVer < 0) return;
    for (let i = n - 1; i >= 0; i--) { const e = bank.log[i]; if (Math.abs(e.a) >= 50 && !(phone.open && screen && screen.app === 'bank')) notify('bank', money(e.a), T().bk_k[e.k] || T().bk_k.other); }
    if (phone.open && screen && screen.app === 'bank') paint();
}
function bankMain() {
    return {
        app: 'bank', title: () => T().ap_bank,
        card: (cd) => {
            const t = T(); let inn = 0, out = 0; for (const e of bank.log) { if (e.a > 0) inn += e.a; else out -= e.a; }
            el('small', null, t.bk_cash, cd); el('b', 'big', E.money().toLocaleString('en-US') + ' DH', cd);
            const row = el('div', 'nums', null, cd); el('em', 'in', t.bk_in + ' ' + money(inn), row); el('em', 'out', t.bk_out + ' ' + money(-out), row);
            el('span', null, t.bk_last.replace('%d', bank.log.length), cd);
        },
        rows: () => {
            const t = T(), R = [];
            const B = SHOPS.filter(S => S.kind === 'biz' && shops.owned[S.id]);
            if (B.length) { R.push({ t: t.bk_takings, cls: 'sec' }); for (const S of B) R.push({ t: E.shopName(S), r: t.bk_waiting.replace('%d', Math.floor(S.cash || 0)), act: () => go({ k: 'biz', id: S.id, n: E.shopName(S), x: S.px || S.x, z: S.pz || S.z }) }); }
            R.push({ t: t.bk_tx, cls: 'sec' });
            if (!bank.log.length) R.push({ t: t.bk_none, cls: 'dim' });
            for (const e of bank.log) R.push({ t: t.bk_k[e.k] || t.bk_k.other, s: (e.w && E.shopNameId(e.w) ? E.shopNameId(e.w) + '  ·  ' : '') + hhmm(e.m), r: money(e.a), cls: e.a > 0 ? 'good' : 'neg' });
            return R;
        }
    };
}
// ---------------------------------------------------------------- Snapmatic: the city's feed (src/sim/social.js)
function postText(P) { return P.k === 'photo' ? '📍 ' + P.p : (T().sn_t[P.k] || '').replace('%p', P.p); }
function ago(P) { const s = E.time() - P.t; return s < 60 ? T().sn_now : T().sn_ago.replace('%d', Math.round(s / 60)); }
function snEvents() {
    snVer = sn.ver; const P = sn.fresh; sn.fresh = null;
    if (P && P.u >= 0 && sn.follow[P.u]) notify('snap', T().sn_new.replace('%s', ACC[P.u].h), postText(P).slice(0, 80));
    else if (P && !(phone.open && screen && screen.app === 'snap')) badges.snap = (badges.snap || 0) + 1;
    if (phone.open && screen && screen.app === 'snap' && !screen.post) paint();
}
function postRow(P) { const a = accOf(P.u); return { img: P.ph ? photoUrl(P.ph, true) : undefined, t: postText(P), s: a.h + '  ·  ' + ago(P) + '  ·  ♥ ' + likesOf(P, E.time()), cls: 'msg post', act: () => push(postScreen(P)) }; }
function snapMain() {
    return {
        app: 'snap', title: () => T().ap_snap,
        rows: () => {
            const t = T(), R = [], nf = Object.keys(sn.follow).filter(k => sn.follow[k]).length;
            R.push({ t: t.sn_following, r: '' + nf, act: () => push(peopleScreen()) });
            R.push({ t: t.sn_feed, cls: 'sec' });
            if (!sn.posts.length) R.push({ t: t.sn_none, cls: 'dim' });
            for (const P of sn.posts) R.push(postRow(P));
            return R;
        }
    };
}
function postScreen(P) {
    return {
        app: 'snap', post: true, title: () => accOf(P.u).n,
        card: (cd) => { const pic = el('div', 'pic k-' + P.k, null, cd); if (P.ph) { const im = el('img', null, null, pic); const u = photoUrl(P.ph, false) || photoUrl(P.ph, true); if (u) im.src = u; } else el('i', null, null, pic); el('small', null, accOf(P.u).h + '  ·  ' + ago(P), cd); el('span', 'ptxt', postText(P), cd); },
        rows: () => {
            const t = T(), key = P.t + ':' + P.u, liked = !!sn.liked[key];
            return [
                { t: liked ? t.sn_liked : t.sn_like, r: '♥ ' + likesOf(P, E.time()), cls: liked ? 'good' : '', act: () => { sn.liked[key] = !liked; paint(); } },
                { t: t.sn_go, s: P.p, act: () => go({ k: 'post', id: key, n: P.p, x: P.x, z: P.z }) },
                P.u >= 0 ? { t: t.sn_profile + '  ' + ACC[P.u].h, act: () => push(profileScreen(P.u)) } : { t: accOf(P.u).h, cls: 'dim' },
                { t: t.sn_comments, cls: 'sec' },
                { t: t.sn_c[P.c[0]], s: ACC[((P.u + 3 + P.c[0]) % ACC.length + ACC.length) % ACC.length].h, cls: 'msg' },
                { t: t.sn_c[P.c[1]], s: ACC[((P.u + 7 + P.c[1]) % ACC.length + ACC.length) % ACC.length].h, cls: 'msg' }
            ];
        }
    };
}
function profileScreen(u) {
    const a = ACC[u];
    return {
        app: 'snap', title: () => a.n,
        card: (cd) => { const t = T(), n = sn.posts.filter(P => P.u === u).length; el('small', null, a.h, cd); el('b', null, a.n, cd); el('span', null, t.sn_posts.replace('%d', n) + '  ·  ' + (1200 + u * 2371 % 9000 + (sn.follow[u] ? 1 : 0)) + ' ' + t.sn_following.toLowerCase(), cd); },
        rows: () => {
            const t = T(), R = [{ t: sn.follow[u] ? t.sn_unfollow : t.sn_follow, cls: sn.follow[u] ? '' : 'good', act: () => { sn.follow[u] = !sn.follow[u]; E.save(); paint(); } }];
            for (const P of sn.posts) if (P.u === u) R.push(postRow(P));
            return R;
        }
    };
}
function peopleScreen() {
    return {
        app: 'snap', title: () => T().sn_following,
        rows: () => ACC.map((a, u) => ({ t: a.n, s: a.h, r: sn.follow[u] ? '✓' : '', act: () => push(profileScreen(u)) }))
    };
}
// ---------------------------------------------------------------- Agenda (0.10.5, owner: "the missions in the phone, not called missions"):
// the story's jobs as his diary: done, next (on the GPS with A), in progress, the later ones still unknown
// (0.40.0) the police career's Dispatch app: rank, police XP, the shift, the service record, the calls (Stage 2: dispatch)
// (0.46.0, owner: "how do I check the assignment's status? it needs an app") the case of the day: its title, what to do now or
// why it waits (off duty, done today, a call under way); A on it when it is open: the GPS to the station, where the commissioner waits
function caseRows(t) {
    const C = E.caseInfo ? E.caseInfo() : null; if (!C) return [];
    return [{ t: t.cr_caseHead + (C.total ? '  ·  ' + C.n + ' / ' + C.total : ''), cls: 'sec' },
        { t: C.title, s: C.why, r: C.run ? '●' : '', cls: C.run || C.open ? 'good' : '', act: C.open ? () => go({ k: 'pin', id: 'station', n: T().cr_wayStation, x: C.x, z: C.z }) : !C.run && C.why === t.cr_caseShift ? toStation : null }];   // (0.55.2: the station where the commissioner waits, not the nearest one; off duty: the nearest, for the shift)
}
function toStation() { const S = E.stationAt && E.stationAt(); if (S) go({ k: 'pin', id: 'station', n: T().cr_wayStation, x: S.px || S.x, z: S.pz || S.z }); }
// (0.46.4) the call offered or under way: take it or decline it here, or its way back on the GPS
function callRows(t) {
    const C = cop.call; if (!C || C.kind === 'case') return [{ t: t.cr_noCall, cls: 'dim' }];
    const R = [{ t: t.cr_callHead, cls: 'sec' }, { t: t['ck_' + C.kind], s: (C.street || '') + '  ·  ' + Math.round(C.dist / 10) * 10 + ' m', r: C.st === 2 ? '●' : '' }];
    if (C.st === 0) R.push({ t: t.cw_accept, cls: 'good', act: () => E.acceptCall && E.acceptCall() }, { t: t.cr_decline, cls: 'warn', act: () => E.declineCall && E.declineCall() });
    else if (C.tr) R.push({ t: t.cr_wayStation, s: t.sb_toStation.replace('%n', '' + C.sus.filter(A => A.sus && (A.sus.st === 'custody' || A.sus.st === 'held')).length).replace('%d', Math.round(C.dist / 10) * 10), act: () => toStation() });   // (0.52.0: those he arrested, to a station)
    else R.push({ t: C.st === 2 ? t.cl_scene : t.cl_go.replace('%s', C.street || ''), act: () => go({ k: 'pin', id: 'call', n: t['ck_' + C.kind], x: C.x, z: C.z }) });
    return R;
}
function dispMain() {
    return {
        app: 'disp', title: () => T().ap_disp,
        rows: () => {
            const t = T(), n = toNext(), S = career.st, h = Math.floor(career.shiftMin / 60), m = Math.floor(career.shiftMin % 60);
            return [
                { t: t.cr_ranks[career.rank], s: (n ? t.cr_xp.replace('%n', n) : t.cr_top).replace('%x', career.xp), cls: 'sec' },
                { t: career.shift ? t.cr_on.replace('%h', h + ':' + (m < 10 ? '0' : '') + m) : t.cr_off },
                ...caseRows(t),
                { t: t.cr_patrol, cls: 'sec' },
                { t: E.patrolInfo ? E.patrolInfo() : '', s: t.cr_patrolCall, act: () => E.callPatrol && E.callPatrol() },
                ...callRows(t),
                { t: t.cr_record, cls: 'sec' },
                { t: t.cr_stats.replace('%a', S.arr).replace('%s', S.stops).replace('%c', S.calls).replace('%p', S.purs).replace('%f', S.fail).replace('%w', S.shifts), cls: 'dim' },
                { t: t.cr_station, s: t.cr_wayStation, act: toStation },
            ];
        }
    };
}
// (0.47.0) the side activity under way, first in the Agenda, with a way out (it blocks the missions, gigs and other jobs)
function runRows(t, R) {
    const k = jobs.kind, cancel = (f) => () => { f(); E.save(); paint(); };
    if (k === 'courier' || k === 'race' || k === 'fight') R.push({ t: t.gg_cur, cls: 'sec' }, { t: t.fx_jobCancel, s: E.objective() || '', cls: 'warn', act: cancel(cancelJob) });
    else if (gig.cur) R.push({ t: t.gg_cur, cls: 'sec' }, { t: t.fx_gigCancel, s: offerTitle(gig.cur.O), cls: 'warn', act: cancel(gigCancel) });
    else if (rel.date || (k === 'date' && !rel.danger)) R.push({ t: t.gg_cur, cls: 'sec' }, { t: t.fx_dateCancel, s: rel.date ? t['rl_dk_' + rel.date.kind] || '' : '', cls: 'warn', act: cancel(romanceEnd) });
    else if (vc.cur || k === 'vice') R.push({ t: t.gg_cur, cls: 'sec' }, { t: t.fx_viceCancel, s: vc.cur ? t['vc_job' + vc.cur] || '' : '', cls: 'warn', act: cancel(viceCancel) });
    return R;
}
function agendaMain() {
    return {
        app: 'agenda', title: () => T().ap_agenda,
        rows: () => {
            const t = T(), L = E.missions(), R = runRows(t, []);                 // (0.47.0: what is under way first)
            if (isPolice()) {                                                       // (0.46.0: the cases, today's first, then the list)
                const R2 = R.concat(caseRows(t));
                for (const m of L) R2.push({ t: m.title, s: m.st === 0 ? t.ag_done : m.st === 2 ? t.ms_active : m.st === 1 ? t.cr_caseNext : t.ms_locked, r: m.st === 0 ? '✓' : m.st === 2 ? '●' : '', cls: m.st === 3 ? 'dim' : m.st === 2 ? 'good' : '', act: m.st !== 3 ? () => push(agendaItem(m.i)) : null });
                return R2;
            }
            if (!L.length) { R.push({ t: t.wu_none, cls: 'dim' }); return R; }
            const act = L.filter(m => m.st === 2 || m.st === 1), done = L.filter(m => m.st === 0), later = L.filter(m => m.st === 3);
            if (act.length) { R.push({ t: t.ag_next, cls: 'sec' }); for (const m of act) R.push({ t: m.title, s: m.st === 2 ? t.ms_active : (m.area || m.street) + (m.dist >= 0 ? '  ·  ' + dist(m.dist) : ''), r: m.st === 2 ? '●' : '', cls: m.st === 2 ? 'good' : '', act: () => push(agendaItem(m.i)) }); }
            if (later.length) { R.push({ t: t.ms_locked, cls: 'sec' }); R.push({ t: t.ag_hidden + '  ·  ' + later.length, s: t.ms_lockedP, cls: 'dim' }); }   // (one line for all the unknown ones)
            if (done.length) { R.push({ t: t.ag_done, cls: 'sec' }); for (let k = done.length - 1; k >= 0; k--) { const m = done[k]; R.push({ t: m.title, s: m.pay ? '+' + m.pay.toLocaleString('en-US') + ' DH' : '', r: '✓', act: () => push(agendaItem(m.i)) }); } }
            return R;
        }
    };
}
function agendaItem(i) {
    const M = () => E.missions()[i];
    return {
        app: 'agenda', title: () => M().title,
        card: (cd) => { const t = T(), m = M(); el('small', null, (m.st === 0 ? t.ms_done : m.st === 2 ? t.ms_active : m.auto ? t.ms_auto : t.ms_avail), cd); el('span', 'ptxt', m.brief, cd); },
        rows: () => {
            const t = T(), m = M(), R = [];
            if (m.x !== null && m.st !== 0) R.push({ t: m.st === 2 ? t.ag_running : t.ag_gps, s: (m.street ? m.street + ', ' : '') + m.area + (m.dist >= 0 ? '  ·  ' + dist(m.dist) : ''), cls: 'good', act: m.st === 1 && !m.auto ? () => go({ k: 'mission', id: '' + m.i, n: m.title, x: m.x, z: m.z }) : null });
            if (m.pay) R.push({ t: t.ms_reward, r: (m.pay > 0 ? '+' : '') + m.pay.toLocaleString('en-US') + ' DH  ·  ' + m.rep + ' ' + t.ms_rep });
            if (m.objs && m.objs.length && m.st !== 1) { R.push({ t: t.ms_objs, cls: 'sec' }); for (const o of m.objs) R.push({ t: (o.done ? '✓ ' : o.now ? '▸ ' : '') + o.t, cls: o.done ? 'msg dim' : o.now ? 'msg good' : 'msg' }); }   // (0.47.0: the objective's text, not "[object Object]"; done / current marked as in the menu)
            return R;
        }
    };
}
// ---------------------------------------------------------------- Fitness (0.10.5, owner: "the character screen as a fitness app"):
// his health and armour now, his steps and distances (src/sim/fit.js), his level and what it gives (src/sim/focus.js)
function km(m) { return (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km'; }
function stat(k, v) { return k === 'hp' ? String(Math.round(v)) + ' HP' : k === 'melee' ? '+' + Math.round((v - 1) * 100) + ' %' : k === 'recov' ? v.toFixed(1) + ' % / s' : v.toFixed(1) + ' s'; }
function fitMain() {
    return {
        app: 'fit', title: () => T().ap_fit,
        card: (cd) => {
            const t = T(), hp = E.hp();
            el('small', null, t.fit_health + '  ·  ' + t.fit_level.replace('%n', FO.level), cd);
            el('b', 'big', Math.round(hp[0]) + ' / ' + CS.hp, cd);
            const row = el('div', 'nums', null, cd); el('em', 'in', '♥ ' + Math.round(hp[0] / CS.hp * 100) + ' %', row); if (hp[1] > 0) el('em', null, t.fit_armour + ' ' + Math.round(hp[1]), row);
            el('em', null, FO.level >= MAX_LEVEL ? t.ch_max : FO.xp.toLocaleString('en-US') + ' / ' + NEXT_XP[FO.level].toLocaleString('en-US') + ' XP', row);
        },
        rows: () => {
            const t = T(), L = FO.level;
            return [
                { t: t.fit_today, cls: 'sec' },
                { t: t.fit_steps, r: Math.round(fit.dSteps).toLocaleString('en-US'), bar: Math.min(1, fit.dSteps / 10000) },
                { t: t.fit_walk, r: km(fit.dWalk) }, { t: t.fit_sprint, r: km(fit.dSprint) }, { t: t.fit_drive, r: km(fit.dDrive) },
                { t: t.fit_total, cls: 'sec' },
                { t: t.fit_steps, r: Math.round(fit.steps).toLocaleString('en-US') },
                { t: t.fit_walk, r: km(fit.walk) }, { t: t.fit_sprint, r: km(fit.sprint) }, { t: t.fit_drive, r: km(fit.drive) },
                { t: t.fit_abil, cls: 'sec' },
                { t: t.ch_str, s: t.s_hp + ' ' + stat('hp', abilityAt('hp', L)) + '  ·  ' + t.s_melee + ' ' + stat('melee', abilityAt('melee', L)), bar: (L - 1) / (MAX_LEVEL - 1) },
                { t: t.ch_sta, s: t.s_sprint + ' ' + stat('sprint', abilityAt('sprint', L)) + '  ·  ' + t.s_swim + ' ' + stat('swim', abilityAt('swim', L)), bar: (L - 1) / (MAX_LEVEL - 1) },
                { t: t.ch_foc, s: stat('focus', abilityAt('focus', L)) + '  ·  ' + t.s_slow, bar: (L - 1) / (MAX_LEVEL - 1) },
                { t: t.ch_how, cls: 'msg dim' }
            ];
        }
    };
}
// ---------------------------------------------------------------- the gig apps (0.12.0, src/sim/gigs.js): Glovo, inDrive, Ghost
function stars(v) { return '★ ' + v.toFixed(1); }
function streetOf(O, w) { return E.lang() === 'ar' ? (w ? O.bStAr : O.aStAr) || (w ? O.bSt : O.aSt) : (w ? O.bSt : O.aSt); }
function offerTitle(O) { const t = T(); return O.drone ? (O.dk === 2 ? t.gg_sites[O.sx] : O.dk === 4 ? t.gg_roofs[O.sx] : O.mark) : O.kind === 'protect' || O.kind === 'vip' ? E.shopNameId(O.from) : O.kind === 'photo' || O.kind === 'debt' ? O.mark : O.kind === 'hit' ? O.mark : O.kind === 'steal' ? t.bodies[O.si] + ' · ' + t['col_' + COLOR[O.p]] : O.kind === 'pkg' ? t.gg_kind.pkg : O.kind === 'ride' ? O.who : O.from; }
function offerLine(O) {
    const t = T();
    if (O.kind === 'food' || O.kind === 'shop') return t.gg_foodD.replace('%s', O.from).replace('%c', O.who).replace('%t', streetOf(O, 1));
    if (O.kind === 'ride') return t.gg_rideD.replace('%s', O.who).replace('%t', streetOf(O, 0)).replace('%u', streetOf(O, 1));
    if (O.drone) return t.gg_droneD[O.dk].replace('%s', offerTitle(O)) + '  ·  ' + t.gg_needs.replace('%s', t['rc_' + ['quad', 'rcplane', 'rccar'][[0, 0, 1, 2, 0][O.dk]]]);   // (0.39.0)
    if (O.kind === 'hit') return t.gg_hitD.replace('%s', O.mark).replace('%t', streetOf(O, 0));
    if (O.kind === 'protect') return t.gg_protectD.replace('%c', E.shopNameId(O.from));                     // (0.15.2 the vice jobs)
    if (O.kind === 'vip') return t.gg_vipD.replace('%c', E.shopNameId(O.from));
    if (O.kind === 'photo') return t.gg_photoD.replace('%s', O.mark).replace('%c', E.shopNameId(O.from));
    if (O.kind === 'debt') return t.gg_debtD.replace('%s', O.mark).replace('%t', streetOf(O, 0));
    if (O.kind === 'steal') return t.gg_stealD.replace('%s', t.bodies[O.si] + ' · ' + t['col_' + COLOR[O.p]]).replace('%t', streetOf(O, 1));
    return t.gg_pkgD.replace('%t', streetOf(O, 0)).replace('%u', streetOf(O, 1));
}
function gigMain(app) {
    return {
        app, title: () => T()['ap_' + app],
        card: (cd) => {
            const t = T(), S = gig.st[app];
            el('small', null, T()['ap_' + app] + '  ·  ' + (gig.cur && gig.cur.O.app === app ? t.gg_cur : gig.on[app] ? t.gg_on : t.gg_off), cd);
            el('b', 'big', S.earn.toLocaleString('en-US') + ' DH', cd);
            const row = el('div', 'nums', null, cd); el('em', 'in', stars(gigRating(app)), row); el('em', null, t.gg_done.replace('%d', S.n), row);
            if (gig.cur && gig.cur.O.app === app) el('span', 'turn', E.objective(), cd);
        },
        rows: () => {
            const t = T(), R = [];
            if (app === 'yalla') {                                     // (0.14.0) as a passenger: a petit taxi to the GPS destination
                R.push({ t: t.ry_sec, cls: 'sec' });
                if (ryde.st) R.push({ t: ryde.st === 1 ? t.ry_onWay : ryde.st === 2 ? t.ry_waiting : ryde.st === 3 ? t.ry_inCar : t.ry_done, s: (ryde.st === 1 ? ryde.driver + '  ·  ~' + Math.max(1, Math.round(ryde.eta / 60)) + ' min  ·  ' : '') + ryde.name + '  ·  ' + ryde.fare + ' DH', cls: 'good' }, ...(ryde.st < 3 ? [{ t: t.ry_cancel, cls: 'warn', act: () => { rydeCancel(); paint(); } }] : []));
                else if (!nav.on) R.push({ t: t.ry_order, s: t.ry_noDest, act: () => { stack.length = 0; screen = null; push(mapsMain()); } });
                else R.push({ t: t.ry_order, s: t.ry_orderD.replace('%s', nav.name).replace('%d', rydeFare(Math.hypot(nav.tx - E.me()[0], nav.tz - E.me()[1]))), cls: 'good', act: () => {
                    const r = rydeOrder(nav.tx, nav.tz, nav.name, E.storyOn()); if (!r) { notify('yalla', T().ap_yalla, t.ry_assigned.replace('%s', ryde.driver).replace('%m', Math.max(1, Math.round(ryde.eta / 60)))); openPhone(false); } else { notify('yalla', T().ap_yalla, r === 'police' ? t.ry_police : r === 'car' ? t.ry_car : t.gg_busy); paint(); } } });
                R.push({ t: t.gg_drive, cls: 'sec' });
            }
            if (gig.cur && gig.cur.O.app === app) {
                const O = gig.cur.O;
                R.push({ t: t.gg_cur, cls: 'sec' });
                R.push({ t: offerTitle(O), s: offerLine(O), r: O.pay + ' DH', cls: 'good' });
                R.push({ t: t.gg_cancel, cls: 'warn', act: () => { gigCancel(); E.save(); paint(); } });
                return R;
            }
            R.push({ t: t.gg_online, s: app === 'yalla' ? t.gg_onlineR : app === 'ghost' ? t.gg_onlineG : t.gg_onlineD, sw: gig.on[app], act: () => { gig.on[app] = !gig.on[app]; gig.nextT = Math.min(gig.nextT, 5); gig.ver++; E.save(); paint(); } });
            R.push({ t: app === 'yalla' ? t.gg_rides : app === 'ghost' ? t.gg_jobs : t.gg_offers, cls: 'sec' });
            const L = gig.offers.filter(O => O.app === app);
            if (!L.length) R.push({ t: gig.on[app] ? t.gg_wait4 : t.gg_goOn, cls: 'dim' });
            for (const O of L) R.push({ t: offerTitle(O), s: t.gg_kind[O.kind] + '  ·  ' + dist(O.d0) + (O.d ? '  ·  ' + t.gg_tripD.replace('%s', dist(O.d)) : ''), r: O.pay.toLocaleString('en-US') + ' DH', act: () => push(offerScreen(O)) });
            return R;
        }
    };
}
function offerScreen(O) {
    const done = (r) => {
        const t = T();
        if (r === '') { notify(O.app, T()['ap_' + O.app], t.gg_started); E.save(); openPhone(false); return; }
        notify(O.app, T()['ap_' + O.app], r === 'car' ? t.gg_needCar : r === 'drone' ? t.gg_needDrone : r === 'declined' ? t.gg_declined : t.gg_busy);
        if (r === 'declined') goBack(); else paint();
    };
    return {
        app: O.app, offer: true, title: () => T().gg_kind[O.kind],
        card: (cd) => {
            const t = T();
            el('small', null, t.gg_kind[O.kind] + '  ·  ' + t.gg_expires.replace('%d', Math.max(0, Math.ceil(O.left))), cd);
            el('b', 'big', O.pay.toLocaleString('en-US') + ' DH', cd);
            const row = el('div', 'nums', null, cd); el('em', null, t.gg_pickupD.replace('%s', dist(O.d0)), row); if (O.d) el('em', null, t.gg_tripD.replace('%s', dist(O.d)), row);
            el('span', null, offerLine(O), cd);
        },
        rows: () => {
            const t = T();
            if (gig.offers.indexOf(O) < 0) return [{ t: t.gg_expires.replace('%d', 0), cls: 'dim' }];
            if (O.app === 'yalla') return [
                { t: t.gg_acceptAt.replace('%d', O.pay), cls: 'good', act: () => done(gigAccept(O, 0)) },
                { t: t.gg_counter.replace('%d', Math.round(O.pay * 1.15 / 5) * 5), s: t.gg_counterD, act: () => done(gigAccept(O, 1)) },
                { t: t.gg_counter.replace('%d', Math.round(O.pay * 1.3 / 5) * 5), s: t.gg_counterD, act: () => done(gigAccept(O, 2)) },
                { t: t.gg_decline, cls: 'warn', act: () => { gig.offers.splice(gig.offers.indexOf(O), 1); gig.ver++; goBack(); } }
            ];
            return [
                { t: t.gg_accept, cls: 'good', act: () => done(gigAccept(O, 0)) },
                { t: t.gg_decline, cls: 'warn', act: () => { const i = gig.offers.indexOf(O); if (i >= 0) gig.offers.splice(i, 1); gig.ver++; goBack(); } }
            ];
        }
    };
}
// ---------------------------------------------------------------- Photos (0.14.0): the gallery (src/sim/photos.js): newest first,
// a photo: big, where and when; sent on WhatUp (a contact answers a few seconds later), posted on Snapmatic, deleted
function when(p) { const m = p.t | 0, h = Math.floor(m / 60) % 24, n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
// ---------------------------------------------------------------- Music (0.14.4, owner: "a music app, so I can hear music even
// without a car, similar to Apple Music"): his own playlists and favourite stations from My PC's MyMusic through MyPC.music (the
// same player as the car radio: src/audio/radio.js); Now Playing (the artwork or the station's logo, the title, the artist, the
// progress), play / pause (a green Play), next, previous, shuffle, repeat, then Playlists and Radio. Started here, it plays on
// foot and goes on in and out of a vehicle (the phone connects to it: main.js btLink).
const REP = { off: 0, all: 1, one: 2 };
function fmtT(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function musicProgress() {
    const st = radio.state, bar = cardEl && cardEl.querySelector('.mprog u'), tm = cardEl && cardEl.querySelectorAll('.mtime i');
    if (!st || !bar || st.live || !st.dur) return;
    const p = Math.min(st.dur, songPos()); bar.style.transform = 'scaleX(' + (p / st.dur).toFixed(3) + ')';   // (0.47.0: a transform, not the width: no layout)
    if (tm && tm.length === 2) { const a = fmtT(p), b = '-' + fmtT(st.dur - p); if (tm[0].textContent !== a) tm[0].textContent = a; if (tm[1].textContent !== b) tm[1].textContent = b; }
}
function musicMain() {
    return {
        app: 'music', title: () => T().ap_music,
        card: (cd) => {
            const t = T(), st = radio.state, has = !!(st && st.has);
            const row = el('div', 'mnow', null, cd), art = el('div', 'mart' + (has && st.playing ? ' on' : ''), null, row);
            const logo = has && st.live ? (st.logo || (st.station && st.station.logo) || '') : '';
            if (logo && /^https:\/\//.test(logo)) { const im = el('img', null, null, art); im.alt = ''; im.onerror = () => { im.remove(); }; im.src = logo; } else el('span', null, '♫', art);
            const tx = el('div', 'mtx', null, row);
            if (!radio.ok) { el('b', null, t.mu_off, tx); return; }
            el('b', null, has ? st.title || (st.from && st.from.name) || '—' : t.mu_none, tx);
            el('span', null, has ? st.artist || (st.live ? t.mu_live : '') : t.mu_noneD, tx);
            if (has && st.from && st.from.name) el('small', null, t.mu_from.replace('%s', st.from.name), tx);
            if (has && !st.live && st.dur) { const pb = el('div', 'mprog', null, cd); el('u', null, null, pb); const tm = el('div', 'mtime', null, cd); el('i', null, '', tm); el('i', null, '', tm); musicProgress(); }
            else if (has && st.live) el('em', 'mlive', t.mu_live, cd);
            const note = radio.noteT > 0 ? (radio.note ? t[radio.note] || '' : radio.noteArg) : st && st.error;
            if (note) el('span', 'mwarn', note, cd);
            el('small', 'mwhere', E.driving() ? t.mu_inCar : t.mu_onPhone, cd);
        },
        rows: () => {
            const t = T(), st = radio.state, has = !!(st && st.has), R = [];
            if (!radio.ok) return [{ t: t.mu_offD, cls: 'dim' }];
            if (has && st.playing) R.push({ t: '❚❚  ' + t.mu_pause, act: () => musicAct('toggle') });
            else R.push({ t: '▶  ' + t.mu_play, cls: 'good', act: () => musicAct('toggle') });
            if (has) {
                R.push({ t: '⏭  ' + t.mu_next, act: () => musicAct('next') });
                R.push({ t: '⏮  ' + t.mu_prev, act: () => musicAct('prev') });
                if (!st.live) {
                    R.push({ t: t.mu_shuffle, sw: !!st.shuffle, act: () => musicAct('shuffle') });
                    R.push({ t: t.mu_repeat, r: t.mu_rep[REP[st.repeat] || 0], act: () => musicAct('repeat') });
                }
            }
            if (radio.read && !radio.lists.length && !radio.favs.length) { R.push({ t: t.mu_empty, cls: 'dim' }); return R; }
            const cur = has && st.from ? st.from.id : '';
            if (radio.lists.length) {
                R.push({ t: t.mu_lists, cls: 'sec' });
                for (const L of radio.lists) R.push({ t: L.name, s: L.count != null ? t.mu_songs.replace('%d', L.count) : t.mu_folder, r: L.id === cur && st.playing ? '♫' : '', cls: L.id === cur ? 'cur' : '', act: () => { musicPlay('list', L.id); paint(); } });
            }
            if (radio.favs.length) {
                R.push({ t: t.mu_radio, cls: 'sec' });
                for (const F of radio.favs) R.push({ t: F.name, s: (F.genres || '').toString().split(',').slice(0, 2).join(', '), r: F.id === cur && st.playing ? '♫' : '', cls: F.id === cur ? 'cur' : '', act: () => { musicPlay('station', F.id); paint(); } });
            }
            return R;
        }
    };
}
function photosMain() {
    return {
        app: 'photos', title: () => T().ap_photos,
        card: (cd) => { const t = T(); el('small', null, photos.store === 'usb' ? t.ph_onUsb : t.ph_session, cd); el('b', null, t.ph_count.replace('%d', photos.list.length), cd); },
        rows: () => {
            const t = T(), R = [{ t: t.ph_take, s: t.ph_takeD, cls: 'good', act: () => E.camera() }];
            if (!photos.list.length) R.push({ t: t.ph_none, cls: 'dim' });
            for (let i = photos.list.length - 1; i >= 0; i--) { const p = photos.list[i]; R.push({ img: photoUrl(p.id, true), t: p.place || '—', s: when(p) + '  ·  ' + (p.cam === 'selfie' ? t.cam_selfie : t.cam_back), act: () => push(photoScreen(p.id)) }); }
            return R;
        }
    };
}
function photoScreen(id) {
    return {
        app: 'photos', title: () => T().ap_photos,
        card: (cd) => { const p = photoById(id); if (!p) return; const pic = el('div', 'pic shot', null, cd); const im = el('img', null, null, pic); const u = photoUrl(id, false) || photoUrl(id, true); if (u) im.src = u; el('small', null, when(p), cd); el('span', 'ptxt', p.place || '', cd); },
        rows: () => {
            const t = T(), p = photoById(id); if (!p) return [{ t: t.ph_none, cls: 'dim' }];
            return [
                { t: t.ph_send, act: () => push(sendScreen(id)) },
                { t: t.ph_post, act: () => { snPost(id, p.place || '', p.x, p.z, E.time()); E.save(); notify('snap', T().ap_snap, t.ph_posted); paint(); } },
                { t: t.ph_go, s: p.place, act: () => go({ k: 'pin', id: 'ph' + id, n: p.place || t.ap_photos, x: p.x, z: p.z }) },
                { t: t.ph_del, cls: 'warn', act: () => { photoDelete(id); photoRelease(); goBack(); } }
            ];
        }
    };
}
function sendScreen(id) {
    return {
        app: 'photos', title: () => T().ph_send,
        rows: () => {
            const t = T(), K = wu.order.filter(w => w !== GF || age.love), L = K.length ? K.slice(0, 10) : ['ilyas', 'mourad'];
            return L.map(who => ({ t: cname(who), act: () => { wuAdd(who, { k: 'wu_photo', me: 1, ph: id, m: clock.min }); REPLY.push({ who, at: E.time() + 6 + Math.random() * 10, n: Math.floor(Math.random() * 6) }); E.save(); notify('msg', cname(who), t.ph_sent.replace('%s', cname(who))); goBack(); } }));
        }
    };
}
// ---------------------------------------------------------------- Arcade (0.12.0): the two mini-games (src/ui/minigames.js)
function gamesMain() {
    return {
        app: 'games', title: () => T().ap_games,
        rows: () => {
            const t = T();
            return [
                { t: t.mg_games, cls: 'sec' },
                { t: t.mg_dood, s: t.mg_doodD, r: t.mg_best.replace('%d', mg.best.dood), act: () => push(gameScreen('dood')) },
                { t: t.mg_stack, s: t.mg_stackD, r: t.mg_best.replace('%d', mg.best.stack), act: () => push(gameScreen('stack')) }
            ];
        }
    };
}
function gameScreen(kind) { return { app: 'games', game: kind, title: () => kind === 'dood' ? T().mg_dood : T().mg_stack, rows: () => [] }; }
// ---------------------------------------------------------------- Settings
function settingsMain() {
    const t = T(), side = (f) => (d) => { f(d); applyLook(); E.save(); paint(); };
    return {
        app: 'settings', title: () => T().ap_settings,
        rows: () => {
            const t = T();
            return [
                { t: t.s_keep, s: t.s_keepD, sw: phone.keep, act: () => side(() => { phone.keep = !phone.keep; E.onOpen(true); })(1), side: side(() => { phone.keep = !phone.keep; E.onOpen(true); }) },
                { t: t.s_wall, r: t.s_walls[phone.wall], go: '‹ ›', act: () => side(() => { phone.wall = (phone.wall + 1) % WALLS.length; })(1), side: side((d) => { phone.wall = (phone.wall + d + WALLS.length) % WALLS.length; }) },
                { t: t.s_size, r: t.s_sizes[phone.size], go: '‹ ›', act: () => side(() => { phone.size = (phone.size + 1) % 3; })(1), side: side((d) => { phone.size = Math.max(0, Math.min(2, phone.size + d)); }) },
                { t: t.s_notif, s: t.s_notifD, sw: phone.notif, act: () => side(() => { phone.notif = !phone.notif; })(1), side: side(() => { phone.notif = !phone.notif; }) },
                { t: t.s_ring, r: t.s_rings[phone.ring], go: '‹ ›', act: () => side(() => { phone.ring = 1 - phone.ring; E.ringTry(phone.ring); })(1), side: side(() => { phone.ring = 1 - phone.ring; E.ringTry(phone.ring); }) },   // (0.16.4)
                { t: t.s_tone, r: t.s_tones[phone.tone], go: '‹ ›', act: () => side(() => { phone.tone = 1 - phone.tone; E.note(phone.tone); })(1), side: side(() => { phone.tone = 1 - phone.tone; E.note(phone.tone); }) },
                { t: t.s_voice, s: t.s_voiceD, cls: 'dim' }
            ];
        }
    };
}
// ---------------------------------------------------------------- save
export function phoneSaveData() { return { k: phone.keep ? 1 : 0, s: phone.size, w: phone.wall, n: phone.notif ? 1 : 0, r: phone.ring, o: phone.tone, mg: [mg.best.dood, mg.best.stack] }; }
export function phoneLoad(o) {
    if (!o || typeof o !== 'object') return;
    phone.keep = o.k !== 0; phone.size = o.s >= 0 && o.s <= 2 ? o.s | 0 : 1; phone.wall = o.w >= 0 && o.w < WALLS.length ? o.w | 0 : 0; phone.notif = o.n !== 0; phone.ring = o.r === 1 ? 1 : 0; phone.tone = o.o === 1 ? 1 : 0;
    if (Array.isArray(o.mg)) { mg.best.dood = o.mg[0] | 0; mg.best.stack = o.mg[1] | 0; }
    applyLook();
}
export function phoneRefresh() { if (phone.open) { layoutApps(); hints(); if (screen) paint(); else paintHome(); } }
