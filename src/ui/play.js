// The play HUD (Phase 2, DESIGN.md 7): the minimap (bottom left: the streets around him turned with the camera, police cars
// and officers, enemies, the mission's target and its route, the search circle while wanted), health and armour bars under
// it with the street's name above, money and the heat (top right), the weapon and its ammo, the objective line, subtitles, a
// red edge when hurt, and the full-screen fate card (hospital / arrested). DOM written only when a value changes; the minimap
// is a small 2D canvas redrawn 15 times a second from map tiles (256 m, 1 px a metre) drawn once each, one per frame at most.
// The minimap's canvas is not on the page: it goes into a texture and is drawn inside the game's own WebGL frame (a round
// quad, drawMinimapGL). A canvas or image layer over the low-latency game canvas made Chromium keep one full-screen image per
// frame (0.4.7: 15 MB a second, the browser check crashed); it also saves the compositor a blended layer every frame.
import { boats } from '../sim/boat.js';
import { clock, clockText } from '../sim/clock.js';
import { player, room } from '../sim/player.js';
import { club } from '../world/interior.js';
import { crowd } from '../world/people.js';
import { drive } from '../sim/drive.js';
import { arms, WEAPONS } from '../sim/combat.js';
import { heat, policeCars, WIT } from '../sim/police.js';
import { heli } from '../sim/heli.js';
import { agents } from '../sim/agents.js';
import { game } from '../sim/state.js';
import { world, roadsNear, heightAt } from '../world/world.js';
import { SHOPS, shops, ownsPlace } from '../sim/shops.js';
import { age, ageHidden } from '../sim/age.js';
import { ryde } from '../sim/ryde.js';
import { story, missionTitle } from '../sim/missions.js';
import { MAP_CATS, catOf, mapShow, mapIcon, ownTag, patrolTag, medalTag } from './mapicons.js';
import { CIRCUITS } from '../sim/circuits.js';
import { jobs } from '../sim/jobs.js';
import { gl, program } from '../engine/gl.js';
import { strokeRoute } from './gps.js';
import { nav } from '../sim/nav.js';
import { rc, RANGE } from '../sim/rc.js';
import { rel, cafeOf } from '../sim/romance.js';
import { hudOpt, theme } from './theme.js';
import { career, isPolice, RANK_XP } from '../sim/career.js';   // (0.40.0)
import { cop } from '../sim/cop.js';                       // (0.41.0 the call card)
import { POLICE, P as PA, btnOf, glyph } from '../controls.js';   // (0.46.4 the card's button to take a call)
import { focus, focusMax, stamina, abilityAt, stats as CS } from '../sim/focus.js';
import { mate } from '../net/remote.js';   // (0.66.0)
import { GH } from '../net/foes.js';
import { team } from '../net/career.js';   // (0.69.0 careers together: his suspects, his spot)
function callHeld(C) { let n = 0; for (const A of C.sus) if (A.sus && (A.sus.st === 'custody' || A.sus.st === 'held')) n++; return n; }   // (0.52.0 those he takes to the station)
function callBooked(C) { if (C.mate) return C.nb; const o = C.out && C.out['']; let n = o ? o[1] : 0; for (const A of C.sus) if (A.sus && A.sus.st === 'booked') n++; return n; }   // (0.46.4 of a call's suspects, those arrested)

const TILE = 256, MMPX = 300, MMR = 150, VIEW = 150;
let mmSq = false;                                                     // (0.42.0) the police career's square map: markers kept inside its edges
function mmD(x, z) { return mmSq ? Math.max(Math.abs(x), Math.abs(z)) * 1.04 : Math.sqrt(x * x + z * z); }            // the minimap: 300 px canvas, 150 m from the centre to the rim
export const mission = { more: new Float32Array(8), moreN: 0, on: false, tx: 0, tz: 0, target: false, obj: '', sub: '', subT: 0, route: new Float32Array(4096), rn: 0, title: '',
    banner: '', bannerSub: '', bannerT: 0, bannerKind: '', bannerHead: '', timer: -1, foe: -1, foeName: '', cine: false };   // cine: a story cutscene (black bars, the HUD hidden)   // bannerKind jobpass / jobfail: a side job's result (its own title)   // foe: the fight club's opponent's health (0-1), -1 none   // timer: a job's clock (s), -1 none   // the banner: a mission starting, passed or failed (src/sim/missions.js)
let root = null, E = {}, mm = null, mmc = null, mmT = 0, uiT = 0, tiles = new Map(), want = [], mmBox = null, mmGL = null, mmDirty = false;
const MMF = new Float32Array(4);                                  // the minimap's place on the game canvas (fractions: left, bottom, w, h)
const shown = { st: -1, fe: -1, fon: null, fver: -1, feed: -1, up: null, ver: -1, arOn: null, clk: -1, cine: null, foe: null, foeName: null, timer: null, banner: null, money: -1, hp: -1, ar: -1, heat: -1, seen: null, wpn: -1, mag: -1, ammo: -1, obj: null, sub: null, where: null, fate: '', hurt: -1, show: null, pol: null };   // (0.47.0 pol: the officer's HUD shown)

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
export const ICON = {                                                  // weapon silhouettes (24 x 24)
    fists: 'M7 10V6.5a1.5 1.5 0 013 0V9h.5V5.5a1.5 1.5 0 013 0V9h.5V6a1.5 1.5 0 013 0v3.5h.4V8a1.4 1.4 0 012.8 0v5.5c0 3.6-2.6 6.5-6.2 6.5h-1.6C9.2 20 7 17.5 6 15l-1.6-3.3a1.4 1.4 0 012.4-1.5z',
    bat: 'M3.2 19.4l1.4 1.4 2.5-2.1 12.6-12.2c1.3-1.3 1.4-3 .4-4s-2.7-.9-4 .4L4 15.5l-.1 1.4-1.2 1.2z',
    pistol: 'M3 7h15l1-1h2v4h-2.5l-.5.8V12h-5.5l-.8 1.4.6 4.6a1 1 0 01-1 1.1H8.6a1 1 0 01-1-1.2l.8-5.1L7.5 11H3z',
    smg: 'M2 8h15V7h2v1h3v3h-3.5v1H15l-1 1.5V20h-2.5l-.6-5.2-1-.8H8.6l-.9 3.6-2.4-.4.9-4.2H4.5L2 11.5z',
    knife: 'M2.5 14.6l11-9.6c1.6-1.4 4-1.5 5.6-.4L9.2 15.6zM9.7 16.2l1.6 1.4-4.3 4.2a1.3 1.3 0 01-1.9 0l-.9-.9a1.3 1.3 0 010-1.9z',
    shotgun: 'M1.5 8h21v1.6h-5v1.7h-4.6V9.6h-1.6v2.3H7.6l-3.7 4.5-2.4-1.3 2.9-3.5H2.6z',
    rifle: 'M1 9.5h4l1-1.5h11V7h2v1h3.5v2h-6.2l-1 1.1h-3l-.6 3.4-1.4 3.2-2.3-.8 1.1-3.3.3-2.5H8.2L6.2 13H1z',
    molotov: 'M10 2.6h4v2.2l.8 1.6c1.5.9 2.2 2.4 2.2 4.1V20a2 2 0 01-2 2H9a2 2 0 01-2-2v-9.5c0-1.7.7-3.2 2.2-4.1l.8-1.6zM11.4 0c1.1 1 1.6 1.8 1.1 2.4h-1.9c-.3-.7 0-1.5.8-2.4z'
};
const HEART = 'M12 21.2s-7.6-4.7-9.7-9.5C.8 8.3 2.7 4.3 6.5 3.9c2.2-.2 3.9.9 5.5 2.9 1.6-2 3.3-3.1 5.5-2.9 3.8.4 5.7 4.4 4.2 7.8-2.1 4.8-9.7 9.5-9.7 9.5z';
const SHIELD = 'M12 1.8l8.4 3.1v6.2c0 5.2-3.5 9.6-8.4 11.3-4.9-1.7-8.4-6.1-8.4-11.3V4.9z';
function svgIcon(d, parent) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); if (d) p.setAttribute('d', d); s.appendChild(p); parent.appendChild(s); return p;
}
// 0.8.5 (owner 2026-11-30, "like this picture"): the minimap alone bottom left in a ring of the accent colour (the street's name
// above it only when Settings > HUD asks); top right a column (the clock, the money, health and armour as an icon and a number,
// five wanted stars, dim until wanted) beside a square weapon box (its icon, the ammo, the name under it). Both corners are
// scaled by one transform (--hs, Settings > HUD > Size); each part can be hidden (hudOpt, src/ui/theme.js).
export function initPlay(hud, env) {
    E = env;
    root = el('div', 'ply', null, hud);
    el('div', 'lb t', null, root); el('div', 'lb b', null, root);                // a cutscene's black bars
    const left = el('div', 'ply-l', null, root);
    E.where = el('div', 'ply-where', '', left);
    mmBox = el('div', 'mm', null, left);
    mm = document.createElement('canvas'); mm.width = MMPX; mm.height = MMPX; mmc = mm.getContext('2d');   // (not on the page)
    el('i', 'mm-ring', null, mmBox);
    initMinimapGL();
    window.addEventListener('resize', playLayout);
    const right = el('div', 'ply-r', null, root);
    const col = el('div', 'hcol', null, right);
    E.clock = el('div', 'clk', '', col);                         // the time of day (0.8.2, src/sim/clock.js)
    E.money = el('div', 'cash', '', col);
    const vit = el('div', 'vit', null, col); E.vit = vit;
    E.hpBox = el('span', 'hp', null, vit); svgIcon(HEART, E.hpBox); E.hp = el('b', null, '', E.hpBox);
    E.arBox = el('span', 'ar', null, vit); E.arBox.style.setProperty('--p', '0%'); svgIcon(SHIELD, E.arBox); E.ar = el('b', null, '', E.arBox);
    E.heat = el('div', 'heat', null, col); E.stars = []; for (let k = 0; k < 5; k++) E.stars.push(el('i', null, null, E.heat));   // (0.8.4: five stars)
    // (0.40.0 / 0.41.0) the police career's own panel: a light bar, his insignia (a chevron per rank), the rank, the service's name,
    // the XP to the next rank, the shift's clock; and the call card (left, under the minimap's top): its kind, the street, how far
    E.duty = el('div', 'duty', null, col);
    el('div', 'dlb', null, E.duty).appendChild(document.createElement('i'));
    const dh = el('div', 'dh', null, E.duty); E.dutyI = el('div', 'dins', null, dh); for (let k = 0; k < 5; k++) el('i', null, null, E.dutyI);
    const dt = el('div', 'dt', null, dh); E.dutyR = el('b', null, '', dt); E.dutyU = el('span', null, '', dt);
    E.dutyX = el('i', null, null, el('div', 'dxp', null, E.duty));
    const dm = el('div', 'dm', null, E.duty); E.dutyXt = el('span', null, '', dm); E.dutyS = el('span', 'dsh', '', dm);
    E.call = el('div', 'pcall', null, root); E.callK = el('small', null, '', E.call); E.callS = el('b', null, '', E.call); E.callD = el('span', null, '', E.call);
    // (0.55.0) the car he chases: the takedown bar (top, in the middle) and the red tag over the car (src/ui/play.js chaseFrame)
    E.chase = el('div', 'pchase', null, root); E.chK = el('b', null, '', E.chase); E.chB = el('i', null, null, el('div', 'cb', null, E.chase)); E.chD = el('span', null, '', E.chase);
    E.tag = el('div', 'ptag', null, root); el('u', null, null, E.tag); E.tagA = el('i', null, null, E.tag); E.tagD = el('b', null, '', E.tag);
    // Focus (0.8.7): the energy (the seconds of slow motion left); 0.8.8: no level or XP on the HUD (Pause menu > Character), and
    // the stamina under it while it is not full (sprinting, getting his breath back)
    E.fo = el('div', 'fo', null, col); const fh = el('div', 'fo-h', null, E.fo);
    E.foL = el('span', 'fo-l', '', fh);
    E.foE = el('i', null, null, el('div', 'fo-e', null, E.fo));
    E.sta = el('div', 'fo sta', null, col); E.staL = el('span', 'fo-l', '', el('div', 'fo-h', null, E.sta)); E.staE = el('i', null, null, el('div', 'fo-e', null, E.sta));
    E.feed = el('div', 'fo-feed', null, col); E.feedL = []; for (let k = 0; k < 3; k++) { const d = el('div', null, null, E.feed); E.feedL.push([d, el('b', null, '', d), el('span', null, '', d)]); }
    const wcol = el('div', 'wcol', null, right); E.wbox = wcol;
    const w = el('div', 'wpn', null, wcol);
    E.path = svgIcon(null, w);
    E.ammo = el('b', 'am', '', w);
    E.wname = el('span', 'wn', '', wcol);
    E.obj = el('div', 'obj', '', root); E.timer = el('div', 'jtimer', '', root);
    E.foe = el('div', 'foe', null, root); E.foeN = el('span', null, '', E.foe); E.foeB = el('i', null, null, el('div', 'fb', null, E.foe)); E.sub = el('div', 'sub', '', root);
    E.hurt = el('div', 'hurt', null, root);
    E.vig = el('div', 'fvig', null, root);                                   // Focus: the picture's edge tinted while time slows
    E.up = el('div', 'fup', null, root); E.upK = el('small', null, '', E.up); E.upT = el('b', null, '', E.up); E.upS = el('span', null, '', E.up);
    E.ban = el('div', 'mban', null, root); E.banK = el('small', null, '', E.ban); E.banT = el('b', null, '', E.ban); E.banS = el('span', null, '', E.ban);
    E.fate = el('div', 'fate', null, root); E.fateT = el('b', null, '', E.fate); E.fateS = el('span', null, '', E.fate);
    for (const k in shown) shown[k] = k === 'fate' ? '' : null;
}
// Settings > HUD changed (or the HUD appears): each part shown or not, the minimap's place on the canvas again
function applyOpts() {
    shown.ver = theme.ver; shown.arOn = null; shown.heat = null;
    const O = hudOpt, vis = (e, on) => { e.style.display = on ? '' : 'none'; };
    vis(E.where, O.street); vis(mmBox, O.minimap); vis(E.clock, O.clock); vis(E.money, O.money); vis(E.hpBox, O.health);
    vis(E.heat, O.wanted && !isPolice()); vis(E.duty, O.wanted && isPolice()); vis(E.wbox, O.weapon); vis(E.feed, O.focus); shown.cv = -1;   // (0.40.0: no stars for an officer)
    playLayout();
}
// a bar that comes and goes (called at 10 Hz): in (display, then the fade), held 1.5 s after it is no longer needed, then out
const BV = [{ on: false, t: 0 }, { on: false, t: 0 }];
function barShow(b, e, need) {
    if (need) { b.t = 15; if (!b.on) { b.on = true; e.style.display = 'block'; void e.offsetWidth; e.classList.add('show'); } return; }
    if (!b.on) return;
    if (--b.t === 3) e.classList.remove('show');                     // (the fade: 0.3 s)
    else if (b.t <= 0) { b.on = false; e.style.display = 'none'; }
}
// Focus on the HUD (0.8.7): written only when a value changes (the energy in steps of 1 %)
function focusTexts(t) {
    const mx = focusMax(), fe = Math.round(focus.energy / mx * 100);
    if (fe !== shown.fe) { shown.fe = fe; E.foE.style.transform = 'scaleX(' + fe / 100 + ')'; }
    if (focus.on !== shown.fon) { shown.fon = focus.on; E.fo.classList.toggle('on', focus.on); E.vig.classList.toggle('on', focus.on); }
    if (focus.ver !== shown.fver) { shown.fver = focus.ver; E.foL.textContent = t.fo_name; E.staL.textContent = t.st_name; }
    const st = Math.round(stamina.v / stamina.max * 100);
    if (st !== shown.st) { shown.st = st; E.staE.style.transform = 'scaleX(' + st / 100 + ')'; E.sta.classList.toggle('tired', stamina.tired); }
    // (0.8.9, owner: "only when needed") each bar shows while it is used or refilling, and fades out 1.5 s after it is full again
    barShow(BV[0], E.fo, hudOpt.focus && (focus.on || focus.energy < mx - 0.05));
    barShow(BV[1], E.sta, hudOpt.focus && (stamina.tired || stamina.v < stamina.max - 0.05));
    // the last three rewards, newest first, each for 3 s
    const F = focus.feed, N = F.length; let act = 0; for (let i = 0; i < N; i++) if (F[i].t > 0) act++;
    const key = focus.feedN * 8 + act;
    if (key !== shown.feed) {
        shown.feed = key;
        for (let k = 0, j = 0; k < 3; k++) {
            let e = null; while (j < N && !e) { const q = F[(focus.feedN - 1 - j + N * 4) % N]; j++; if (q.t > 0) e = q; }
            const L = E.feedL[k]; L[0].style.display = e ? '' : 'none';
            if (e) { L[1].textContent = '+' + e.xp; L[2].textContent = t['fx_' + e.kind] || ''; }
        }
    }
    const ban = mission.bannerT > 0.2 && !!mission.banner; if (ban && focus.upT > 0) focus.upT = Math.max(focus.upT, 4);   // (0.43.0: a level-up waits for the mission's banner, never over it)
    const up = focus.upT > 0 && !ban;
    if (up !== shown.up) {
        shown.up = up; E.up.classList.toggle('on', up);
        if (up) { const L = focus.upLevel; E.upK.textContent = t.ch_level; E.upT.textContent = L >= 20 ? t.ch_max : t.lv_up.replace('%n', L); E.upS.textContent = abilityAt('hp', L) + ' HP  ·  ' + t.st_sprint + ' ' + Math.round(abilityAt('sprint', L)) + ' s  ·  ' + t.fo_name + ' ' + abilityAt('focus', L).toFixed(1) + ' s'; }
    }
}
function money(n) { const s = String(Math.max(0, Math.round(n))); let o = ''; for (let i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) o += ' '; o += s[i]; } return o; }

// every frame (cheap: a few comparisons; text at 10 Hz, the minimap at 15 Hz). show: the play HUD is on (on foot or driving)
export function playFrame(dt, t, eye, yaw, show, where, vp) {
    if (!root) return;
    if (show !== shown.show) { shown.show = show; root.style.display = show ? 'block' : 'none'; if (show) applyOpts(); }
    // the fate card fades in and out over the picture (also while the rest is hidden)
    const f = game.over && game.cardT > 1.2 && !game.wait ? game.over : '';   // (0.68.0: not while the friend can still help him)
    if (f !== shown.fate) {
        shown.fate = f; E.fate.classList.toggle('on', !!f);
        if (f) { E.fateT.textContent = f === 'dead' ? t.fateDead : t.fateBusted; E.fateS.textContent = (f === 'dead' ? t.fateDeadSub : t.fateBustedSub) + (game.lost ? '   −' + money(game.lost) + ' DH' : ''); }
    }
    if (!show) { if (CH.tag || CH.bar >= 0) chaseOff(); return; }
    const hurt = player.hurtT > 0 ? 1 : 0; if (hurt !== shown.hurt) { shown.hurt = hurt; E.hurt.classList.toggle('on', !!hurt); }
    if ((uiT -= dt) <= 0) { uiT = 0.1; texts(t, where); }
    if (vp) chaseFrame(dt, t, vp);                                    // (0.55.0)
    if (hudOpt.minimap && (mmT -= dt) <= 0) { mmT = 1 / 15; drawMinimap(eye, yaw); mmDirty = true; }
    if (want.length) makeTile();
}
// (0.55.0, owner: "an indicator on the escaping car so I know where it is; when chased by car a bar I fill by hitting it, full
// he crashes") The call's car, while a suspect drives it (cop.call.N, src/sim/crimes.js): a red arrow over it on the screen with
// how far it is, and on the screen's edge, turned towards it, when it is off the screen or behind the camera. Once the chase is
// on (N.flee) the takedown bar: 100 - N.hp, filled by each knock (ram) and shot (wreck.js carDamage), flashing on a hit; full,
// the car crashes (crimes.js wreckCar) and the bar says so while he gets out. Written only when a value changes; the tag moves
// by a transform (its own layer).
const CH = { tag: false, x: -1, y: -1, a: 999, edge: null, d: -1, bar: -1, hit: null, done: null, after: 0, txt: '' };
function chaseOff() {
    if (CH.tag) { CH.tag = false; E.tag.style.display = 'none'; }
    if (CH.bar >= 0) { CH.bar = -1; E.chase.style.display = 'none'; }
}
function chaseFrame(dt, t, vp) {
    const C = cop.call, N = C && C.st > 0 && C.N && C.N.c ? C.N : null;
    if (N && N.dead) CH.after = 2.2; else if (!N && CH.after > 0) CH.after -= dt;
    if (!N && CH.after <= 0) { chaseOff(); return; }
    // the bar: from the chase's start until a moment after the crash
    const on = N ? N.flee || N.dead : CH.after > 0;
    if (on) {
        const done = !N || N.dead, p = done ? 100 : Math.max(0, Math.min(100, Math.round(100 - N.hp)));
        if (CH.bar < 0) { E.chase.style.display = 'block'; E.chK.textContent = t.cs_td || 'Takedown'; CH.hit = null; CH.done = null; CH.txt = ''; }
        if (p !== CH.bar) { CH.bar = p; E.chB.style.transform = 'scaleX(' + p / 100 + ')'; }
        const hit = !done && N.hitF > 0; if (hit !== CH.hit) { CH.hit = hit; E.chase.classList.toggle('hit', hit); }
        if (done !== CH.done) { CH.done = done; E.chase.classList.toggle('done', done); }
        const tx = done ? t.cs_crash : t.cs_tdHint; if (tx !== CH.txt) { CH.txt = tx; E.chD.textContent = tx || ''; }
    } else if (CH.bar >= 0) { CH.bar = -1; E.chase.style.display = 'none'; }
    // the tag over the car (none once he is out of it)
    if (!N) { if (CH.tag) { CH.tag = false; E.tag.style.display = 'none'; } return; }
    const c = N.c, x = c.x, y = (c.y || 0) + 2.3, z = c.z, W = window.innerWidth, H = window.innerHeight;
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    let nx, ny, edge;
    if (w > 0.05) { nx = cx / w; ny = cy / w; edge = Math.abs(nx) > 0.9 || Math.abs(ny) > 0.82; }
    else { nx = cx / (Math.abs(cx) + Math.abs(cy) + 1e-6) * 1.6; ny = -1; edge = true; }   // behind the camera: on its side, low on the screen
    if (edge) { const m = Math.max(Math.abs(nx) / 0.88, Math.abs(ny) / 0.76) || 1; nx /= m; ny /= m; }
    const X = Math.round((nx * 0.5 + 0.5) * W), Y = Math.round((0.5 - ny * 0.5) * H);
    const a = edge ? Math.round(Math.atan2(nx * W, ny * H) * 57.3) : 180;   // (the arrow drawn pointing up; on the screen it points down at the car)
    if (!CH.tag) { CH.tag = true; E.tag.style.display = 'block'; }
    if (X !== CH.x || Y !== CH.y) { CH.x = X; CH.y = Y; E.tag.style.transform = 'translate(' + X + 'px,' + Y + 'px)'; }
    if (a !== CH.a) { CH.a = a; E.tagA.style.transform = 'rotate(' + a + 'deg)'; }
    if (edge !== CH.edge) { CH.edge = edge; E.tag.classList.toggle('edge', edge); }
    const px = player.on ? player.x : drive.on ? drive.veh.px : x, pz = player.on ? player.z : drive.on ? drive.veh.pz : z;
    const d = Math.round(Math.hypot(x - px, z - pz) / 5) * 5; if (d !== CH.d) { CH.d = d; E.tagD.textContent = d + ' m'; }
}
let TAXI_L = 'TAXI';
function texts(t, where) {
    TAXI_L = t.ry_taxi || 'TAXI';
    if (theme.ver !== shown.ver) applyOpts();
    const hp = Math.round(Math.max(0, player.hp)); if (hp !== shown.hp) { shown.hp = hp; E.hp.textContent = hp; E.hpBox.classList.toggle('low', hp < 30); E.hpBox.style.setProperty('--p', Math.min(100, hp / Math.max(1, CS.hp) * 100).toFixed(1) + '%'); }
    const ar = Math.round(player.armour || 0); if (ar !== shown.ar) { shown.ar = ar; E.ar.textContent = ar; E.arBox.style.setProperty('--p', Math.min(100, ar).toFixed(1) + '%'); }
    const arOn = hudOpt.armour && ar > 0; if (arOn !== shown.arOn) { shown.arOn = arOn; E.arBox.style.display = arOn ? '' : 'none'; }
    focusTexts(t);
    if (game.money !== shown.money) { shown.money = game.money; E.money.textContent = money(game.money) + ' DH'; }
    const cm = Math.floor(clock.min); if (cm !== shown.clk) { shown.clk = cm; E.clock.textContent = clockText(); }
    if (career.ver !== shown.cv || career.id !== shown.cid) {               // (0.40.0) the career: stars or the duty block
        if (career.id !== shown.cid) { shown.cid = career.id; applyOpts(); }
        shown.cv = career.ver; const pol = isPolice(); root.classList.toggle('cop', pol); mmSq = pol; if (root.parentNode) root.parentNode.classList.toggle('copHud', pol); if (pol !== shown.pol) { shown.pol = pol; playLayout(); }   /* (the map box changes size with the career: measured again for the GL draw) */   // (0.47.0: only when officer / not changes; career.ver also bumps on every XP gain and a layout was forced each time)
        if (t.cr_ranks) {
            const r = career.rank, nx = RANK_XP[r + 1], lo = RANK_XP[r];
            E.dutyR.textContent = t.cr_ranks[r]; E.dutyU.textContent = t.cr_insign;
            for (let k = 0; k < 5; k++) E.dutyI.children[k].className = k <= r ? 'on' : '';
            E.dutyX.style.width = (nx ? Math.min(100, (career.xp - lo) / (nx - lo) * 100) : 100).toFixed(1) + '%';
            E.dutyXt.textContent = nx ? t.cr_xpOf.replace('%x', career.xp).replace('%n', nx) : t.cr_hudXp.replace('%x', career.xp);
        }
        E.duty.classList.toggle('on', career.shift); E.duty.classList.toggle('rogue', !!career.rogue); shown.shm = -1;
    }
    if (isPolice()) {                                                          // the shift's clock and the call card (10 Hz; text only when it changes)
        const m = career.shift ? Math.floor(career.shiftMin) : -2;
        if (m !== shown.shm) { shown.shm = m; E.dutyS.textContent = career.shift ? t.cr_shiftT.replace('%h', Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0')) : t.cr_hudOff; }
        const C = cop.call, key = C ? C.st * 100000 + Math.round(C.dist / 10) + (C.kind.length << 20) + cop.ver * 7 + (C.st === 0 ? Math.ceil(C.t) * 7919 : 0) : -1;   // (0.46.4: the seconds left to take it)
        if (key !== shown.callK) {
            shown.callK = key; E.call.style.display = C ? 'block' : 'none'; root.classList.toggle('callOn', !!C); E.call.className = 'pcall' + (C ? ' s' + C.st + ' k_' + C.kind : '');
            if (C) { E.callK.textContent = C.kind === 'case' ? missionTitle(C.mate ? C.idx : story.idx) : t['ck_' + C.kind]; E.callS.textContent = (C.street || '') + (C.st === 0 ? '  ·  ' + Math.round(C.dist / 10) * 10 + ' m' : ''); E.callD.textContent = C.tr ? t.sb_toStation.replace('%n', callHeld(C)).replace('%d', Math.round(C.dist / 10) * 10) : C.st === 0 ? t.cl_take.replace('%b', glyph(btnOf(POLICE, PA.cmd))) + '  ·  ' + Math.max(0, Math.ceil(C.t)) + ' s' : C.st === 2 ? (C.kind !== 'case' && C.all > 1 && callBooked(C) ? t.cl_bk.replace('%n', callBooked(C)).replace('%m', C.all) + '  ·  ' : '') + (C.kind === 'case' && !C.phase ? t.cl_scene : t['cs_' + (C.phase || C.kind)] || t.cl_scene) : Math.round(C.dist / 10) * 10 + ' m'; }   // (0.46.4: a case's own title; the distance and the seconds left while offered; how many arrested of several)
        }
    } else if (shown.callK !== -1) { shown.callK = -1; E.call.style.display = 'none'; }
    const seen = heat.seen; if (heat.level !== shown.heat || seen !== shown.seen) {
        shown.heat = heat.level; shown.seen = seen;
        for (let k = 0; k < 5; k++) E.stars[k].className = k < heat.level ? (seen ? 'on seen' : 'on') : '';
        E.heat.classList.toggle('hot', heat.level > 0);                          // (dim stars when he is not wanted, as the picture)
    }
    if (mission.cine !== shown.cine) { shown.cine = mission.cine; root.classList.toggle('cine', mission.cine); root.parentNode.classList.toggle('cine', mission.cine); }   // (#hud too: the hints, the prompt)
    const W = WEAPONS[arms.cur], mag = W.melee ? -1 : arms.mag[arms.cur], am = W.melee ? -1 : arms.ammo[arms.cur];
    if (arms.cur !== shown.wpn) { shown.wpn = arms.cur; E.path.setAttribute('d', ICON[W.id]); E.wname.textContent = t.weapons[arms.cur]; E.wbox.classList.toggle('melee', !!W.melee); }
    if (mag !== shown.mag || am !== shown.ammo) { shown.mag = mag; shown.ammo = am; E.ammo.textContent = mag < 0 ? '' : W.thrown ? '× ' + am : mag + ' / ' + am; E.ammo.classList.toggle('low', mag >= 0 && (W.thrown ? am <= 1 : mag <= 3)); }   // (bottles: how many)
    const t10 = Math.floor(mission.timer * 10), tm = mission.timer >= 0 ? Math.floor(t10 / 600) + ':' + (t10 % 600 < 100 ? '0' : '') + (t10 % 600 / 10).toFixed(1) : '';   // (0.87.0: cut to a tenth first: 9.97 s read "0:010.0")
    if (tm !== shown.timer) { shown.timer = tm; E.timer.textContent = tm; E.timer.style.display = tm ? 'block' : 'none'; }
    const fo = mission.foe >= 0 ? Math.round(mission.foe * 100) : -1;          // the opponent in the ring: his name, his health
    if (fo !== shown.foe) { const was = shown.foe !== null && shown.foe >= 0; if ((fo >= 0) !== was) E.foe.style.display = fo >= 0 ? 'block' : 'none'; shown.foe = fo; if (fo >= 0) E.foeB.style.transform = 'scaleX(' + fo / 100 + ')'; }
    if (mission.foeName !== shown.foeName) { shown.foeName = mission.foeName; E.foeN.textContent = mission.foeName; }
    if (mission.obj !== shown.obj) { shown.obj = mission.obj; E.obj.textContent = mission.obj; E.obj.style.display = mission.obj ? 'block' : 'none'; }
    if (mission.subT > 0) mission.subT -= 0.1; else if (mission.sub) mission.sub = '';
    if (mission.sub !== shown.sub) { shown.sub = mission.sub; E.sub.textContent = mission.sub; E.sub.style.display = mission.sub ? 'block' : 'none'; }
    if (where !== shown.where) { shown.where = where; E.where.textContent = where; }
    // the mission banner: the title as it starts, passed (gold) or failed (red, with the reason)
    if (mission.bannerT > 0) mission.bannerT -= 0.1;
    const bk = mission.bannerT > 0 ? mission.bannerKind + mission.banner + mission.bannerSub : '';
    if (bk !== shown.banner) {
        const K = mission.bannerKind, job = K === 'jobpass' || K === 'jobfail';
        shown.banner = bk; E.ban.className = 'mban' + (bk ? ' on ' + (K === 'jobpass' ? 'pass' : K === 'jobfail' ? 'fail' : K) : '');
        const H = E.ban.closest('#hud'); if (H) H.classList.toggle('banOn', !!bk);   // a toast moves below a banner, never over it
        if (bk) {
            E.banK.textContent = K === 'start' ? (isPolice() ? t.mCase : t.mStory) : job ? mission.bannerHead : '';
            E.banT.textContent = job ? mission.banner : K === 'pass' ? (isPolice() ? t.mCaseOk : t.mPassed) : K === 'fail' ? (isPolice() ? t.mCaseBad : t.mFailed) : mission.banner;
            E.banS.textContent = job ? mission.bannerSub : K === 'fail' ? t['fail_' + mission.bannerSub] || '' : mission.bannerSub;
        }
    }
}

// ---------------------------------------------------------------- the minimap
// drawn inside the WebGL frame: the 2D canvas uploaded (with its mipmaps) after each redraw, a round quad with a soft edge
const MM_VS = `layout(location=0) in vec2 a_q; out vec2 v_uv; void main() { v_uv = a_q * 0.5 + 0.5; gl_Position = vec4(a_q, 0.0, 1.0); }`;
// (0.42.0) the police career: a square map with cut corners, a cold tactical tint, a faint grid (u_sq 1)
const MM_FS = `precision mediump float; uniform sampler2D u_t; uniform float u_px, u_sq; in vec2 v_uv; out vec4 ox;
void main() { vec2 d = v_uv - 0.5, ad = abs(d); float r = u_sq > 0.5 ? max(max(ad.x, ad.y), (ad.x + ad.y) * 0.565) : length(d); float a = clamp((1.0 - r * 2.0) / u_px, 0.0, 1.0);
    vec3 c = texture(u_t, vec2(v_uv.x, 1.0 - v_uv.y)).rgb;
    if (u_sq > 0.5) { vec2 g = abs(fract(v_uv * 8.0) - 0.5); float gl = 1.0 - smoothstep(0.0, 0.035, min(0.5 - g.x, 0.5 - g.y)); c = c * vec3(0.78, 0.92, 1.12) + vec3(0.05, 0.1, 0.2) * gl * 0.6; }
    ox = vec4(c * a, a); }`;
function initMinimapGL() {
    if (!gl) return;
    const p = program(MM_VS, MM_FS, []), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(MMPX)), gl.RGBA8, MMPX, MMPX);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    mmGL = { p, vao, tex };
}
// where the minimap's box is on the game canvas (when the HUD appears and when the window changes; never per frame)
export function playLayout() {
    if (!mmBox || !gl || !shown.show) return;
    const b = mmBox.getBoundingClientRect(), c = gl.canvas.getBoundingClientRect(); if (!c.width || !c.height) return;
    MMF[0] = (b.left - c.left) / c.width; MMF[1] = (c.bottom - b.bottom) / c.height; MMF[2] = b.width / c.width; MMF[3] = b.height / c.height;
}
// after the picture is drawn: the minimap over it (the HUD's ring is the page's, above)
export function minimapReset() { tiles.clear(); want.length = 0; }   // (0.58.0: another town: its streets drawn again)
export function drawMinimapGL() {
    if (!mmGL || !shown.show || mission.cine || !hudOpt.minimap || MMF[2] <= 0 || document.body.classList.contains('talkOn')) return;   // (not in a cutscene or a talk)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mmGL.tex);
    if (mmDirty) { mmDirty = false; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, mm); gl.generateMipmap(gl.TEXTURE_2D); }
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, w = Math.round(MMF[2] * W), h = Math.round(MMF[3] * H);
    gl.viewport(Math.round(MMF[0] * W), Math.round(MMF[1] * H), w, h);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(mmGL.p.p); gl.uniform1i(mmGL.p.u.u_t, 0); gl.uniform1f(mmGL.p.u.u_px, 2.4 / Math.max(8, w)); gl.uniform1f(mmGL.p.u.u_sq, mmSq ? 1 : 0);
    gl.bindVertexArray(mmGL.vao); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.viewport(0, 0, W, H);
}
function tileKey(i, j) { return i * 4096 + j; }
const NR = [];
// one map tile: land / sea from the terrain (8 m cells), then every street in it (the pavement edge, then the asphalt)
function makeTile() {
    const k = want.pop(), T = tiles.get(k); if (!T || T.ready) return;
    const i = Math.floor(k / 4096), j = k - i * 4096, x0 = (i - 2048) * TILE, z0 = (j - 2048) * TILE;
    const cv = document.createElement('canvas'); cv.width = cv.height = TILE; const c = cv.getContext('2d');
    c.fillStyle = '#0d2236'; c.fillRect(0, 0, TILE, TILE);
    c.fillStyle = '#1d2530'; const sea = world.I.seaY + 0.6;
    for (let z = 0; z < TILE; z += 8) for (let x = 0; x < TILE; x += 8) if (heightAt(x0 + x + 4, z0 + z + 4) > sea) c.fillRect(x, z, 8, 8);
    const near = roadsNear(x0 + TILE / 2, z0 + TILE / 2, NR);
    c.lineCap = c.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) for (let n = 0; n < near.length; n++) {
        const r = near[n], p = r.p;
        let inside = false; for (let q = 0; q < p.length && !inside; q += 3) if (p[q] > x0 - 40 && p[q] < x0 + TILE + 40 && p[q + 2] > z0 - 40 && p[q + 2] < z0 + TILE + 40) inside = true;
        if (!inside) continue;
        const w = r.lane ? Math.max(1.6, r.hw * 1.2) : Math.max(2.5, r.hw * 2);
        c.lineWidth = pass ? w : w + 3.5; c.strokeStyle = pass ? (r.lane ? '#4a5263' : r.cls <= 2 ? '#a59a82' : '#69748a') : '#121820';
        c.beginPath();
        for (let q = 0; q < p.length; q += 3) { const x = p[q] - x0, z = p[q + 2] - z0; if (q) c.lineTo(x, z); else c.moveTo(x, z); }
        c.stroke();
    }
    T.cv = cv; T.ready = true;
}
let oldK = -1, oldT = 0;
function oldest(T, k) { if (T.ready && T.used < oldT) { oldT = T.used; oldK = k; } }
function needTile(i, j) {
    const k = tileKey(i, j); let T = tiles.get(k);
    if (!T) { T = { cv: null, ready: false, used: 0, x0: (i - 2048) * TILE, z0: (j - 2048) * TILE }; tiles.set(k, T); want.push(k); }
    T.used = performance.now();
    return T;
}
// (0.15.4, owner: "inside, the minimap shows the place's map, only the place's space") the room's plan: its rooms, the
// furniture, what can be used (bar, safe, VIP, counter...) with a mark each, the way out; drawn in the room's own frame
const USE_COL = { bar: '#e9a23b', safe: '#3fbf62', vip: '#e04fa8', menu: '#e9a23b', till: '#3f7fe0', guns: '#e0483a', job: '#f3c14e', respray: '#3f7fe0', sleep: '#3fbf62', save: '#3fbf62', fight: '#b14fe0', drones: '#14b8a6' };
const ROOM_VIEW = 11;                                                 // metres from him to the minimap's rim, inside
function roomMap(c, k) {
    const T = club.T;
    c.save(); c.transform(club.ax, club.az, club.zx, club.zz, club.ox, club.oz);   // local (x across, z in from the door) -> the world
    const RS = T.rects;
    c.fillStyle = '#39404e'; c.strokeStyle = '#8b93a6'; c.lineWidth = 3 / k; c.lineJoin = 'round';
    for (let i = 0; i < RS.length; i++) { const R = RS[i]; c.strokeRect(R[0], R[2], R[1] - R[0], R[3] - R[2]); }
    for (let i = 0; i < RS.length; i++) { const R = RS[i]; c.fillRect(R[0], R[2], R[1] - R[0], R[3] - R[2]); }   // (the walls' lines hidden where rooms meet)
    c.fillStyle = '#1b2029'; const BL = T.block;
    for (let i = 0; i < BL.length; i++) { const q = BL[i]; c.fillRect(q[0], q[2], q[1] - q[0], q[3] - q[2]); }
    if (T.vipGap && !club.vipOpen) { const q = T.vipGap; c.fillStyle = '#c33a3a'; c.fillRect(q[0], q[2], q[1] - q[0], q[3] - q[2]); }
    const ex = T.exit || club.exit;                                   // the way out: a green threshold at the door
    c.fillStyle = '#2fd18f'; c.fillRect(ex[0] - 1.1, -0.35, 2.2, 0.7);
    c.restore();
    // the marks: a coloured disc for each thing to use, a green one at the door
    for (const u of T.uses) {
        const wx = club.ox + club.ax * u[0] + club.zx * u[1], wz = club.oz + club.az * u[0] + club.zz * u[1];
        c.beginPath(); c.arc(wx, wz, 8 / k, 0, 6.2832); c.fillStyle = USE_COL[u[2]] || '#cfd6e4'; c.fill(); c.lineWidth = 2 / k; c.strokeStyle = '#060a11'; c.stroke();
        c.beginPath(); c.arc(wx, wz, 2.6 / k, 0, 6.2832); c.fillStyle = '#ffffff'; c.fill();
    }
    const ex2 = T.exit || club.exit, dx = club.ox + club.ax * ex2[0], dz = club.oz + club.az * ex2[0];
    c.beginPath(); c.arc(dx, dz, 7 / k, 0, 6.2832); c.fillStyle = '#2fd18f'; c.fill(); c.lineWidth = 2 / k; c.strokeStyle = '#04160e'; c.stroke();
    const PL = crowd.extra;                                           // the people in the room: small grey dots
    for (let i = 0; i < PL.length; i++) { const P = PL[i]; if (!P.on || !P.inRoom) continue; c.beginPath(); c.arc(P.x, P.z, 3 / k, 0, 6.2832); c.fillStyle = '#aeb6c6'; c.fill(); }
}
function drawMinimap(eye, yaw) {
    const inRoom = room.on && !!club.T, c = mmc, cx = MMPX / 2, view = rc.on ? (mission.look ? 60 : 320) : VIEW, k = MMR / (inRoom ? ROOM_VIEW : view);   // (0.35.0: wider while he flies a drone, round the drone)
    const px = rc.on ? rc.o.x : player.on ? player.x : drive.on ? drive.veh.px : eye[0], pz = rc.on ? rc.o.z : player.on ? player.z : drive.on ? drive.veh.pz : eye[2];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = inRoom ? '#10141b' : '#0d2236'; c.fillRect(0, 0, MMPX, MMPX);
    c.save();
    c.beginPath(); if (mmSq) c.rect(0, 0, MMPX, MMPX); else c.arc(cx, cx, MMR - 1, 0, 6.2832); c.clip();
    c.translate(cx, cx); c.rotate(yaw - Math.PI); c.scale(k, k); c.translate(-px, -pz);   // the camera's way up
    if (inRoom) roomMap(c, k);
    else {
    const i0 = Math.floor((px - view) / TILE) + 2048, i1 = Math.floor((px + view) / TILE) + 2048, j0 = Math.floor((pz - view) / TILE) + 2048, j1 = Math.floor((pz + view) / TILE) + 2048;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const T = needTile(i, j); if (T.ready) c.drawImage(T.cv, T.x0, T.z0); }
    if (tiles.size > 24) { oldK = -1; oldT = performance.now() - 20000; tiles.forEach(oldest); if (oldK >= 0) tiles.delete(oldK); }   // the oldest unused goes
    if (rc.on) rangeRing(c, rc.hx, rc.hz, RANGE[rc.kind], 2.5 / k);
    // the search circle (wanted, out of sight): red and blue in turn
    if (heat.level > 0 && !heat.seen) {
        c.beginPath(); c.arc(heat.cx, heat.cz, heat.r, 0, 6.2832);
        c.fillStyle = heat.flash < 0.5 ? 'rgba(220,40,40,0.16)' : 'rgba(40,90,230,0.16)'; c.fill();
        c.lineWidth = 2 / k; c.strokeStyle = heat.flash < 0.5 ? 'rgba(255,80,80,0.7)' : 'rgba(90,140,255,0.7)'; c.stroke();
    }
    // the mission's route and its target
    const navShow = nav.on && !nav.hide;                            // (0.10.0 the phone's GPS: its route when no mission's is on)
    if (navShow && nav.rn > 1) strokeRoute(c, nav.route, nav.rn, null, null, 9 / k);   // (0.10.5, owner: wider)
    else if (mission.on && mission.rn > 1) {
        strokeRoute(c, mission.route, mission.rn, null, null, 9 / k);
    }
    if (ryde.st === 1 && ryde.N) taxiLine(c, ryde.N, 7 / k, null, null);   // (0.16.20: the inDrive taxi's way to him)
    }
    // police cars (flashing), officers (blue), enemies (red)
    const PC = policeCars();
    for (let i = 0; i < PC.length; i++) { const m = PC[i]; if (!m.mode) continue; c.fillStyle = m.unit === 2 ? '#9aa86a' : heat.flash < 0.5 ? '#ff4040' : '#4a7dff'; c.fillRect(m.x - 4 / k, m.z - 4 / k, 8 / k, 8 / k); }
    if (heli.on) { c.beginPath(); c.arc(heli.x, heli.z, 7 / k, 0, 6.2832); c.lineWidth = 2.5 / k; c.strokeStyle = heli.army ? '#b7c784' : '#7aa2ff'; c.stroke(); c.beginPath(); c.arc(heli.lx, heli.lz, 13, 0, 6.2832); c.fillStyle = 'rgba(255,250,220,0.18)'; c.fill(); }   // the helicopter and its light (0.8.4)
    for (let i = 0; i < WIT.length; i++) {                         // (0.16.11) a witness on the phone: a pulsing red-white ring
        const P = WIT[i].P; if (!P) continue;
        c.beginPath(); c.arc(P.rx, P.rz, (5 + 2.5 * heat.flash) / k, 0, 6.2832); c.fillStyle = heat.flash < 0.5 ? '#ff5a4a' : '#ffffff'; c.fill(); c.lineWidth = 2 / k; c.strokeStyle = '#060a11'; c.stroke();
    }
    const A = agents.list;
    for (let i = 0; i < A.length; i++) {
        const a = A[i]; if (a.on && a.sus && a.P.hp > 0 && !a.hostile) { c.beginPath(); c.arc(a.x, a.z, (a.inCar ? 6 : 4.5) / k, 0, 6.2832); c.fillStyle = '#ffb02e'; c.fill(); c.lineWidth = 1.5 / k; c.strokeStyle = '#060a11'; c.stroke(); continue; }   // (0.52.0: the call's suspects, a stolen car's driver)
        if (!a.on || a.inCar || a.P.hp <= 0 || (!a.hostile && a.role !== 0)) continue;
        c.beginPath(); c.arc(a.x, a.z, 4 / k, 0, 6.2832); c.fillStyle = a.role === 0 ? '#5d8cff' : '#ff4d4d'; c.fill();
    }
    for (let i = 0; i < GH.length; i++) { const G = GH[i]; if (G && G.id && G.P.on && !G.dead && G.sus > 0 && G.sus < 13 && G.sus !== 10) { c.beginPath(); c.arc(G.x, G.z, 4.5 / k, 0, 6.2832); c.fillStyle = '#ffb02e'; c.fill(); c.lineWidth = 1.5 / k; c.strokeStyle = '#060a11'; c.stroke(); } }   // (0.69.0: the suspects of his call)
    if (team.ping.t > 0) { const q = team.ping, r = (7 + 2 * Math.sin(q.t * 6)) / k; c.beginPath(); c.moveTo(q.x, q.z - r); c.lineTo(q.x + r, q.z); c.lineTo(q.x, q.z + r); c.lineTo(q.x - r, q.z); c.closePath(); c.fillStyle = '#3ee07a'; c.fill(); c.lineWidth = 2 / k; c.strokeStyle = '#ffffff'; c.stroke(); }   // (0.69.0: the spot he marked)
    if (mate.P && mate.P.on) { c.beginPath(); c.arc(mate.x, mate.z, 6 / k, 0, 6.2832); c.fillStyle = '#3ee07a'; c.fill(); c.lineWidth = 2 / k; c.strokeStyle = '#ffffff'; c.stroke(); }   // (0.66.0 Play together: the friend, green ringed white)
    const LK = mission.look;                                         // (0.37.0) a lookout he must keep out of: where he is looking
    if (LK && LK.on) {
        const a0 = 1.5708 - LK.h;
        c.beginPath(); c.moveTo(LK.x, LK.z); c.arc(LK.x, LK.z, 13, a0 - 0.6, a0 + 0.6); c.closePath(); c.fillStyle = 'rgba(255,77,77,0.35)'; c.fill();
        c.beginPath(); c.arc(LK.x, LK.z, 4 / k, 0, 6.2832); c.fillStyle = '#ff4d4d'; c.fill();
    }
    c.restore();
    // the target: on the map, or an arrow on the rim
    if (mission.on) for (let i = 0; i < mission.moreN; i++) {          // (0.87.0: the mission's other places, in any order)
        const dx = mission.more[i * 2] - px, dz = mission.more[i * 2 + 1] - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz), lim = MMR - 14, f = d > lim ? lim / d : 1;
        c.beginPath(); c.arc(cx + sx * f, cx + sz * f, 6, 0, 6.2832); c.fillStyle = '#1a1405'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#f3c14e'; c.stroke();
    }
    if (mission.on && mission.target) {
        const dx = mission.tx - px, dz = mission.tz - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 14, f = d > lim ? lim / d : 1;
        c.beginPath(); c.arc(cx + sx * f, cx + sz * f, d > lim ? 8 : 10, 0, 6.2832); c.fillStyle = '#f3c14e'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1a1405'; c.stroke();
    }
    // (0.16.22) the places: an upright badge each (src/ui/mapicons.js), the kinds chosen in Settings > HUD > Map icons; the next
    // story mission as a star (on the rim when out of view)
    if (shops.ready) for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i], ci = catOf(S); if (!mapShow(ci, 1) || ageHidden(S)) continue;
        const dx = S.px - px, dz = S.pz - pz; if (Math.abs(dx) > view * 1.5 || Math.abs(dz) > view * 1.5) continue;
        const a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k;
        if (sx * sx + sz * sz > (MMR - 16) * (MMR - 16)) continue;
        mapIcon(c, ci, cx + sx, cx + sz, 19, ownsPlace(S));
    }
    if (mapShow(13, 1) && !world.town) for (let i = 0; i < CIRCUITS.length; i++) {      // (0.39.3) the drone circuits, with the medal won
        const C = CIRCUITS[i], dx = C.mx - px, dz = C.mz - pz; if (Math.abs(dx) > view * 1.5 || Math.abs(dz) > view * 1.5) continue;
        const a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k;
        if (sx * sx + sz * sz > (MMR - 16) * (MMR - 16)) continue;
        mapIcon(c, 13, cx + sx, cx + sz, 19); medalTag(c, cx + sx, cx + sz, 19, jobs.best[C.id + '_m'] | 0);
    }
    if (!story.cur && story.data && mapShow(8, 1) && !world.town) {
        const M = story.data.missions[story.idx];
        if (M && Array.isArray(M.start)) {
            const dx = M.start[0] - px, dz = M.start[1] - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
            const lim = MMR - 18, f = d > lim ? lim / d : 1; mapIcon(c, 8, cx + sx * f, cx + sz * f, d > lim ? 16 : 19);
        }
    }
    // (0.30.0) his own vehicles standing in the city: a blue car tag, on the rim when far
    if (!room.on && world.cars) for (let i = 0; i < world.cars.left.length; i++) {
        const q = world.cars.left[i]; if (q.coop || !q.own && !(q.patrol && !q.wreck)) continue;   // (0.46.0: his patrol car too)
        const dx = q.x - px, dz = q.z - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 16, f = d > lim ? lim / d : 1; (q.patrol ? patrolTag : ownTag)(c, cx + sx * f, cx + sz * f, 1.8);
    }
    // (0.23.0) the boats waiting
    if (!room.on) for (let i = 0; i < boats.list.length; i++) {
        const q = boats.list[i]; if (q.npc || q === boats.drive) continue;
        const dx = q.x - px, dz = q.z - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k;
        if (sx * sx + sz * sz < (MMR - 16) * (MMR - 16)) boatTag(c, cx + sx, cx + sz, 1);
    }
    // (0.16.20) the inDrive taxi coming or waiting: a light-blue taxi tag on the map, or on the rim pointing at it
    if ((ryde.st === 1 || ryde.st === 2) && ryde.N) {
        const q = ryde.N.c, dx = q.x - px, dz = q.z - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 16, f = d > lim ? lim / d : 1; taxiTag(c, cx + sx * f, cx + sz * f, 1);
    }
    // (0.16.26) where to meet Salma until he has: a pink heart at her café (on the rim while she is there, 17:00-23:00)
    // (0.17.7) a date planned: the heart where she will be, on the rim when far
    if (rel.date && rel.date.st === 0 && !room.on) { const D = rel.date, dx = D.x - px, dz = D.z - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = Math.sqrt(sx * sx + sz * sz), lim = MMR - 18, f = d > lim ? lim / d : 1; heartTag(c, cx + sx * f, cx + sz * f, d > lim ? 0.8 : 1); }
    { const S = age.love && !rel.met && !room.on && cafeOf(); if (S && S.px !== undefined) {
        const dx = S.px - px, dz = S.pz - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = Math.sqrt(sx * sx + sz * sz);
        const lim = MMR - 18, ev = clock.min >= 1020 && clock.min < 1380;
        if (d <= lim || ev) { const f = d > lim ? lim / d : 1; heartTag(c, cx + sx * f, cx + sz * f, d > lim ? 0.8 : 1); } } }
    // the phone's destination: a green pin on the map, or on the rim pointing at it
    if (nav.on && !nav.hide) {
        const dx = nav.tx - px, dz = nav.tz - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 14, f = d > lim ? lim / d : 1, X = cx + sx * f, Z = cx + sz * f;
        c.beginPath(); c.arc(X, Z, d > lim ? 11 : 13, 0, 6.2832); c.fillStyle = '#2fd18f'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#04160e'; c.stroke();
        if (d > lim) { const u = sx / d, v = sz / d; c.beginPath(); c.moveTo(X + u * 19, Z + v * 19); c.lineTo(X + v * 9, Z - u * 9); c.lineTo(X - v * 9, Z + u * 9); c.closePath(); c.fillStyle = '#2fd18f'; c.fill(); }
    }
    // (0.55.0) the car of the call he chases: a red and white blip, on the rim pointing at it when far
    { const C = cop.call, N = C && C.st > 0 && C.N; if (N && N.c && !room.on) {
        const dx = N.c.x - px, dz = N.c.z - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 14, f = d > lim ? lim / d : 1, X = cx + sx * f, Z = cx + sz * f, on = (performance.now() % 700) < 380, col = on ? '#ff2a3d' : '#ffffff';
        c.beginPath(); c.arc(X, Z, on ? 19 : 15, 0, 6.2832); c.fillStyle = 'rgba(255,42,61,0.28)'; c.fill();
        c.beginPath(); c.arc(X, Z, d > lim ? 10 : 12, 0, 6.2832); c.fillStyle = col; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#1a0306'; c.stroke();
        if (d > lim) { const u = sx / d, v = sz / d; c.beginPath(); c.moveTo(X + u * 19, Z + v * 19); c.lineTo(X + v * 9, Z - u * 9); c.lineTo(X - v * 9, Z + u * 9); c.closePath(); c.fillStyle = '#ff2a3d'; c.fill(); }
    } }
    // him: a white arrow (the way he faces, against the camera's); flying a drone: the drone in the middle, "he" where he stands
    if (rc.on) {
        const dx = rc.hx - px, dz = rc.hz - pz, a = yaw - Math.PI, sx = (dx * Math.cos(a) - dz * Math.sin(a)) * k, sz = (dx * Math.sin(a) + dz * Math.cos(a)) * k, d = mmD(sx, sz);
        const lim = MMR - 14, f = d > lim ? lim / d : 1; meDot(c, cx + sx * f, cx + sz * f, 1);
        droneTag(c, cx, cx, yaw - rc.o.h, 1.1);
    } else {
        c.save(); c.translate(cx, cx); c.rotate(yaw - (player.on ? player.h : drive.on ? drive.veh.yaw() : yaw));
        c.beginPath(); c.moveTo(0, -26); c.lineTo(19, 20); c.lineTo(0, 9); c.lineTo(-19, 20); c.closePath();   // (0.10.3 / 0.10.5, owner: bigger)
        c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#0b0f18'; c.stroke(); c.restore();
    }
    // north on the rim
    const na = yaw - Math.PI, nx = cx + Math.sin(na) * (MMR - 16), nz = cx - Math.cos(na) * (MMR - 16);
    c.beginPath(); c.arc(nx, nz, 17, 0, 6.2832); c.fillStyle = 'rgba(6,10,18,0.88)'; c.fill();
    c.font = '800 24px "Barlow Condensed", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = theme.hex; c.fillText('N', nx, nz + 1);
}
// (0.16.20) the inDrive taxi on the maps: its remaining way (light blue, from the car to its end) and its tag. P: world -> map
// (null: the context is already in world units)
export function taxiLine(c, N, w, SX, SZ) {
    const R = N.R; if (N.n < 2) return;
    c.beginPath(); c.moveTo(SX ? SX(N.c.x) : N.c.x, SZ ? SZ(N.c.z) : N.c.z);
    for (let i = Math.min(N.i + 1, N.n - 1); i < N.n; i++) c.lineTo(SX ? SX(R[i * 2]) : R[i * 2], SZ ? SZ(R[i * 2 + 1]) : R[i * 2 + 1]);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = w * 1.6; c.strokeStyle = 'rgba(4,14,24,0.85)'; c.stroke();
    c.lineWidth = w; c.strokeStyle = '#5cc4f0'; c.stroke();
}
// (0.35.0) the drone on the maps (its nose the way it flies: rot, clockwise from up), the man flying it, the range
export function droneTag(c, x, y, rot, s) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.beginPath(); c.arc(0, 0, 21, 0, 6.2832); c.fillStyle = '#082436'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#5ed6ff'; c.stroke();
    c.beginPath(); c.moveTo(-10, -10); c.lineTo(10, 10); c.moveTo(10, -10); c.lineTo(-10, 10); c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.stroke();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(i & 1 ? 10 : -10, i & 2 ? 10 : -10, 4.6, 0, 6.2832); c.fillStyle = '#ffffff'; c.fill(); }
    c.beginPath(); c.moveTo(0, -31); c.lineTo(7, -21); c.lineTo(-7, -21); c.closePath(); c.fillStyle = '#5ed6ff'; c.fill();
    c.restore();
}
export function meDot(c, x, y, s) {
    c.beginPath(); c.arc(x, y, 11 * s, 0, 6.2832); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3.5 * s; c.strokeStyle = '#0b0f18'; c.stroke();
    c.beginPath(); c.arc(x, y, 5.5 * s, 0, 6.2832); c.fillStyle = '#2f7bff'; c.fill();
}
export function rangeRing(c, x, y, r, w) {
    c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = 'rgba(94,214,255,0.07)'; c.fill(); c.lineWidth = w * 2; c.strokeStyle = 'rgba(6,10,18,0.7)'; c.stroke(); c.lineWidth = w; c.strokeStyle = '#5ed6ff'; c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.8, 0, 6.2832); c.lineWidth = w * 0.7; c.strokeStyle = 'rgba(255,201,74,0.75)'; c.stroke();   // (the warning starts here)
}
export function heartTag(c, x, y, s) {                              // (0.16.26) Salma's café: a pink heart in a dark ring
    const r = 17 * s; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = 'rgba(20,6,14,0.9)'; c.fill(); c.lineWidth = 3 * s; c.strokeStyle = '#ff5c9a'; c.stroke();
    const u = r * 0.55; c.beginPath(); c.moveTo(x, y + u * 0.95); c.bezierCurveTo(x - u * 1.6, y - u * 0.2, x - u * 0.7, y - u * 1.3, x, y - u * 0.45);
    c.bezierCurveTo(x + u * 0.7, y - u * 1.3, x + u * 1.6, y - u * 0.2, x, y + u * 0.95); c.fillStyle = '#ff5c9a'; c.fill();
}
export function boatTag(c, x, y, s) {                               // (0.23.0) a boat waiting: a white boat in a sea-blue badge
    const r = 14 * s; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = '#1668a8'; c.fill(); c.lineWidth = 2.5 * s; c.strokeStyle = '#04121c'; c.stroke();
    const u = r * 0.62; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - u, y + u * 0.15); c.lineTo(x + u, y + u * 0.15); c.lineTo(x + u * 0.6, y + u * 0.72); c.lineTo(x - u * 0.7, y + u * 0.72); c.fill();
    c.beginPath(); c.moveTo(x + u * 0.05, y - u * 0.9); c.lineTo(x + u * 0.7, y - u * 0.1); c.lineTo(x + u * 0.05, y - u * 0.1); c.fill();
}
export function taxiTag(c, x, y, s) {
    const w = 46 * s, h = 24 * s;
    c.beginPath(); if (c.roundRect) c.roundRect(x - w / 2, y - h / 2, w, h, 7 * s); else c.rect(x - w / 2, y - h / 2, w, h);
    c.fillStyle = '#5cc4f0'; c.fill(); c.lineWidth = 3 * s; c.strokeStyle = '#04121c'; c.stroke();
    c.font = '800 ' + Math.round(17 * s) + 'px "Barlow Condensed", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#04121c'; c.fillText(TAXI_L, x, y + 1);
}
