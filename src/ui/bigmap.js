// The city map (Phase 2, DESIGN.md 6 and 7: − on a controller, Pause > City map on the remote). The whole of Tangier: land
// and sea, every street (the main ones brighter), the districts' names, him, the mission's target and its route, the next
// mission's marker, the places (src/ui/mapicons.js), the police while he is wanted. The world waits while it is open.
// 0.16.22 (owner: "the full map is laggy, zooming in and out is not easy, the button presses are weird"):
//  - the streets are drawn into a cached picture (Path2D per 512 m cell, culled), only again when the view settles at a new
//    zoom or leaves the picture; moving and zooming only move / scale that picture over the land (no stroke per frame)
//  - the view glides to where it is sent (eased), zoom in fine steps (x1 .. x12, a step = x1.41)
//  - remote: ▲ ▼ ◀ ▶ move (held: keeps moving), OK / CH + zoom in, CH − zoom out, ▶❚❚ the GPS waypoint, Back closes;
//    controller: left stick moves, right stick zooms, A / R zoom in, L zoom out, X waypoint, Y the icons panel, L3 / R3 back
//    on him, B or − closes. A legend of the icons shown; the icons panel (Y) chooses which kinds the city map shows
import { world, heightAt, onBuiltLand } from '../world/world.js';
import { BASES } from '../world/bases.js';
import { mission, taxiLine, taxiTag, heartTag, boatTag, droneTag, meDot, rangeRing } from './play.js';
import { rc, RANGE } from '../sim/rc.js';
import { boats } from '../sim/boat.js';
import { rel, cafeOf } from '../sim/romance.js';
import { ryde } from '../sim/ryde.js';
import { heat, policeCars } from '../sim/police.js';
import { story } from '../sim/missions.js';
import { SHOPS, shops, ownsPlace } from '../sim/shops.js';
import { age, ageHidden } from '../sim/age.js';
import { strokeRoute } from './gps.js';
import { nav } from '../sim/nav.js';
import { setWaypoint } from './phone.js';
import { gig } from '../sim/gigs.js';
import { MAP_CATS, CAT_N, catOf, mapShow, mapIcon, toggleMap, foodIcon, ownTag, patrolTag, medalTag } from './mapicons.js';
import { CIRCUITS } from '../sim/circuits.js';
import { jobs } from '../sim/jobs.js';
import { saveHud } from './theme.js';
import { btnText } from '../controls.js';
import { region, regionOf, llOf } from '../sim/region.js';

const W = 1280, H = 720, SC = W / 1600;                         // (the canvas; SC: sizes were made for 1600 wide)
const CW = 2048, CH = 1152;                                     // the streets' cached picture (1.6 screens)
export const bigmap = { open: false };
let pick = false, root = null, cv = null, c = null, land = null, E = null, foot = null, title = null, scaleEl = null;
let cx = 0, cz = 0, zl = 1, tx = 0, tz = 0, tzl = 1;              // the view now and where it glides to (zl: log2 of the zoom)
let dirty = true, panel = false, sel = 0, panelEl = null;
let rgv = false, rgAcc = 0;                                       // (0.58.0) the region view: zoomed out past the whole town, the towns and the roads between
const ZMAX = 3.6, LB = new Float32Array(96);
const cache = { cv: null, g: null, x: 0, z: 0, zl: -9, ok: false };

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
export function initBigmap(env) {
    E = env;
    root = el('div', 'bmap', null, document.body); root.style.display = 'none';
    cv = el('canvas', null, null, root); cv.width = W; cv.height = H; c = cv.getContext('2d');
    const top = el('div', 'bmap-top', null, root); title = el('b', null, '', top); scaleEl = el('span', null, '', top);
    foot = el('div', 'bmap-foot', null, root);
    panelEl = el('div', 'bmap-panel', null, root); panelEl.style.display = 'none';
}
function extent() { return { x0: world.bx, z0: world.bz, w: world.NX * world.T, h: world.NZ * world.T }; }
// metres per pixel at a zoom (zl 0: the whole city fits)
function mppAt(z) { const X = extent(); return Math.max(X.w / W, X.h / H) / Math.pow(2, z); }
export function openBigmap(on, mode) {
    if (!root || on === bigmap.open) return;
    pick = on && mode === 'pick';                                   // (0.10.0: opened from the phone's Maps to pick a waypoint)
    bigmap.open = on; root.style.display = on ? 'block' : 'none';
    rgv = false; rgAcc = 0;
    if (on) { const p = rc.on ? [rc.o.x, rc.o.z] : E.me(); zl = tzl = rc.on ? 2.4 : 1; cx = tx = p[0]; cz = tz = p[1]; panel = false; panelEl.style.display = 'none'; cache.ok = false; hints(); frame(); }
    E.onOpen(on);
}
function hints() {
    const t = E.t(), pad = E.pads();
    foot.textContent = panel ? t.bmFilterHint : rgv ? t.bmRegionHint : pad ? btnText(t.bmPad) : pick ? t.bmPick : t.bmRemote;
    title.textContent = panel ? t.bmFilter : rgv ? t.bmRegion : world.town && region.data ? nameNow(region.id) : t.bmTitle;
}
// the land once: a canvas of the whole city (sea / land in 20 m cells) used at every zoom. 0.10.3 (owner: "why is opening the
// map lagging?"): built a few rows a frame in the background once the city is loaded (bigmapPrepare)
let landJob = null;
function landStart() {
    const X = extent(), k = Math.min(1600 / X.w, 900 / X.h);
    const cvL = document.createElement('canvas'); cvL.width = Math.ceil(X.w * k); cvL.height = Math.ceil(X.h * k);
    const g = cvL.getContext('2d'); g.fillStyle = '#0b2033'; g.fillRect(0, 0, cvL.width, cvL.height);
    landJob = { X, k, cv: cvL, g, z: 0, x: 0, sea: world.I.seaY + 0.6 };
}
// (0.75.0: the clock was looked at once a row: a row of 700 heights is 20-50 ms on a TV, a missed frame for each in the first minute.
// Now every 8 cells, and cells of one colour side by side are filled together)
function landRows(ms) {                                      // fills rows of 20 m for about ms milliseconds; true when done
    if (land) return true; if (!landJob) landStart();
    const J = landJob, X = J.X, g = J.g, k = J.k, t0 = performance.now();
    while (J.z < X.h) {
        let from = J.x, kind = 0, x = J.x, late = false;       // (kind: 0 sea, 1 the countryside, 2 the city)
        for (let n = 1; x < X.w && !late; x += 20, n++) {
            const wx = X.x0 + x + 10, wz = X.z0 + J.z + 10, q = heightAt(wx, wz) > J.sea ? (onBuiltLand(wx, wz) ? 2 : 1) : 0;
            if (q !== kind) { landRun(J, from, x, kind); from = x; kind = q; }
            if ((n & 7) === 0) late = performance.now() - t0 > ms;
        }
        landRun(J, from, x, kind);
        if (x < X.w) J.x = x; else { J.x = 0; J.z += 20; }
        if (late) return false;
    }
    land = { cv: J.cv, k }; landJob = null; return true;
}
function landRun(J, x0, x1, kind) {
    if (!kind || x1 <= x0) return;
    const c = kind === 2 ? '#1b2431' : '#131a25'; if (J.c !== c) { J.c = c; J.g.fillStyle = c; }      // (0.9.0: the countryside around the city darker)
    J.g.fillRect(x0 * J.k, J.z * J.k, (x1 - x0) * J.k + 0.6, 20 * J.k + 0.6);
}
export function bigmapPrepare(ms) { if (!world.I || !world.area || (land && CELLS && CI < 0)) return; if (landRows(ms)) cells(ms); }
// the streets as paths in world units, per 512 m cell and kind (0 the small ones, 1 the others, 2 the main ones): made once
let CELLS = null, CN = 0, CX0 = 0, CZ0 = 0, CI = 0;           // (CI: the next street to put in, -1: all done)
const CELL = 512;
function cells(ms) {                                          // (0.75.0: for about ms milliseconds, then on with it at the next call)
    if ((CELLS && CI < 0) || !world.area) return;
    const X = extent(), R = world.area.roads, t0 = performance.now(); CX0 = X.x0; CZ0 = X.z0; CN = Math.ceil(Math.max(X.w, X.h) / CELL);
    if (!CELLS) { CELLS = new Array(CN * CN); CI = 0; }
    for (let i = CI; i < R.length; i++) {
        if ((i & 7) === 7 && performance.now() - t0 > ms) { CI = i; return; }
        const r = R[i], p = r.p, kind = r.cls <= 2 ? 2 : r.cls > 4 || r.dirt ? 0 : 1;   // (0.62.0: a douar's dirt lanes as small streets)
        const ci = Math.max(0, Math.min(CN - 1, Math.floor(((r.x0 + r.x1) / 2 - CX0) / CELL))), cj = Math.max(0, Math.min(CN - 1, Math.floor(((r.z0 + r.z1) / 2 - CZ0) / CELL)));
        const k = cj * CN + ci; let C = CELLS[k]; if (!C) C = CELLS[k] = { P: [new Path2D(), new Path2D(), new Path2D()], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
        const P = C.P[kind];
        for (let q = 0; q < p.length; q += 3) { if (q) P.lineTo(p[q], p[q + 2]); else P.moveTo(p[q], p[q + 2]); }
        C.x0 = Math.min(C.x0, r.x0); C.z0 = Math.min(C.z0, r.z0); C.x1 = Math.max(C.x1, r.x1); C.z1 = Math.max(C.z1, r.z1);
    }
    CI = -1;
}
// the cached picture of the streets and the districts' names around (x, z) at zoom z
function build(x, z, zz) {
    if (!land) landRows(1e9);
    cells(1e9);
    if (!cache.cv) { cache.cv = document.createElement('canvas'); cache.cv.width = CW; cache.cv.height = CH; cache.g = cache.cv.getContext('2d'); }
    const g = cache.g, m = mppAt(zz), x0 = x - CW / 2 * m, z0 = z - CH / 2 * m, x1 = x0 + CW * m, z1 = z0 + CH * m;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH);
    g.setTransform(1 / m, 0, 0, 1 / m, -x0 / m, -z0 / m);
    g.lineCap = g.lineJoin = 'round';
    for (let kind = 0; kind < 3; kind++) {
        if (kind === 0 && zz < 0.8) continue;                       // (the smallest streets from x1.7)
        g.strokeStyle = kind === 2 ? '#cdb98e' : '#5b6578'; g.lineWidth = kind === 2 ? Math.max(1.6 * SC * m, 9) : Math.max(SC * m, 6);   // (in metres: 9 / 6 m wide, at least 1.6 / 1 px)
        for (let k = 0; k < CELLS.length; k++) { const C = CELLS[k]; if (!C || C.x1 < x0 || C.x0 > x1 || C.z1 < z0 || C.z0 > z1) continue; g.stroke(C.P[kind]); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // the districts' names (one per spot)
    const P = world.I.places; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + Math.round((zz >= 2 ? 26 : 20) * SC) + 'px "Barlow Condensed", Arial';
    let nl = 0;
    for (let i = 1; i < P.length; i++) {
        const sx = (P[i][2] - x0) / m, sz = (P[i][3] - z0) / m; if (sx < 40 || sx > CW - 40 || sz < 40 || sz > CH - 40) continue;
        const n = E.placeName(i).toUpperCase(), hw = g.measureText(n).width / 2 + 6, hh = (zz >= 2 ? 16 : 13) * SC;
        let hit = false; for (let q = 0; q < nl && !hit; q++) hit = Math.abs(LB[q * 2] - sx) < hw + LB[64 + q] && Math.abs(LB[q * 2 + 1] - sz) < hh * 2;
        if (hit || nl >= 32) continue;
        LB[nl * 2] = sx; LB[nl * 2 + 1] = sz; LB[64 + nl] = hw; nl++;
        g.lineWidth = 4; g.strokeStyle = 'rgba(6,10,18,0.85)'; g.strokeText(n, sx, sz); g.fillStyle = 'rgba(236,230,214,0.85)'; g.fillText(n, sx, sz);
    }
    cache.x = x; cache.z = z; cache.zl = zz; cache.ok = true;
}
// one picture of the map: the land, the cached streets (moved / scaled), then everything that moves or is chosen
function frame() {
    if (rgv) { frameRegion(); dirty = false; return; }
    if (!land) landRows(1e9);
    const X = extent(), m = mppAt(zl), x0 = cx - W / 2 * m, z0 = cz - H / 2 * m;
    const SX = (x) => (x - x0) / m, SZ = (z) => (z - z0) / m, t = E.t();
    // the cache again when the view settled at another zoom, or when it is about to leave the picture
    const settled = Math.abs(zl - tzl) < 0.002;
    if (!cache.ok) build(cx, cz, zl);
    else {
        const mb = mppAt(cache.zl), half = (W / 2) * m, halfz = (H / 2) * m;
        const out = cx - half < cache.x - CW / 2 * mb || cx + half > cache.x + CW / 2 * mb || cz - halfz < cache.z - CH / 2 * mb || cz + halfz > cache.z + CH / 2 * mb;
        if ((settled && Math.abs(cache.zl - zl) > 0.01) || (out && settled)) build(cx, cz, zl);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b2033'; c.fillRect(0, 0, W, H);
    const lk = land.k * m; c.imageSmoothingEnabled = true;
    c.drawImage(land.cv, SX(X.x0), SZ(X.z0), land.cv.width / lk, land.cv.height / lk);
    { const mb = mppAt(cache.zl), s = mb / m; c.drawImage(cache.cv, SX(cache.x - CW / 2 * mb), SZ(cache.z - CH / 2 * mb), CW * s, CH * s); }
    // the phone's destination (0.10.0): its route and a green pin, when no mission's route is on
    const navShow = nav.on && !nav.hide, rw = Math.max(4 * SC, 7 / m);
    if (navShow && nav.rn > 1) strokeRoute(c, nav.route, nav.rn, SX, SZ, rw);
    if (navShow) flag(SX(nav.tx), SZ(nav.tz), '#2fd18f');
    // the route, the target, the next mission, the police
    if (mission.target && mission.rn > 1 && !navShow) strokeRoute(c, mission.route, mission.rn, SX, SZ, rw);
    for (let i = 0; i < mission.moreN; i++) flag(SX(mission.more[i * 2]), SZ(mission.more[i * 2 + 1]), '#a98a3c');   // (0.87.0: its other places, in any order)
    if (mission.target) {
        flag(SX(mission.tx), SZ(mission.tz), story.cur ? '#f3c14e' : '#ffd86b');
        const G = gig.cur; if (G && G.O.app === 'yummo' && G.s < 2) foodIcon(c, SX(mission.tx) + 26 * SC, SZ(mission.tz) - 30 * SC, 15 * SC, G.O.kind === 'shop');   // (0.16.22: the Glovo pick-up)
    }
    { const S = age.love && !rel.met && cafeOf(); if (S && S.px !== undefined) heartTag(c, SX(S.px), SZ(S.pz), SC * 1.3); }   // (0.16.26: where to meet Salma)
    for (const q of boats.list) if (!q.npc && q !== boats.drive) boatTag(c, SX(q.x), SZ(q.z), SC);      // (0.23.0 the boats waiting)
    if ((ryde.st === 1 || ryde.st === 2) && ryde.N) { if (ryde.st === 1) taxiLine(c, ryde.N, Math.max(4, 6 * SC), SX, SZ); taxiTag(c, SX(ryde.N.c.x), SZ(ryde.N.c.z), SC * 1.1); }   // (0.16.20: the inDrive taxi)
    if (heat.level) {
        const PC = policeCars(); for (let i = 0; i < PC.length; i++) { const q = PC[i]; if (!q.mode) continue; c.fillStyle = '#ff4646'; c.fillRect(SX(q.x) - 6, SZ(q.z) - 6, 12, 12); }
        if (!heat.seen) { c.beginPath(); c.arc(SX(heat.cx), SZ(heat.cz), heat.r / m, 0, 6.2832); c.lineWidth = 3; c.strokeStyle = 'rgba(255,90,90,0.8)'; c.stroke(); }
    }
    // (0.26.0) the military bases: their ground and name; (0.28.0) the airport's runway
    if (!world.town) for (let i = 0; i < BASES.length; i++) { const B = BASES[i]; if (B.run) { c.fillStyle = 'rgba(180,184,190,0.7)'; c.fillRect(SX(B.run), SZ(B.z - 15), SX(B.x - B.hw) - SX(B.run), SZ(B.z + 15) - SZ(B.z - 15)); } }
    if (!world.town) for (let i = 0; i < BASES.length; i++) {
        const B = BASES[i], x0 = SX(B.x - B.hw), z0 = SZ(B.z - B.hd), w = SX(B.x + B.hw) - x0, h = SZ(B.z + B.hd) - z0;
        c.fillStyle = 'rgba(122,140,72,0.45)'; c.fillRect(x0, z0, w, h); c.lineWidth = 2 * SC; c.strokeStyle = '#b9c77a'; c.strokeRect(x0, z0, w, h);
        if (zl > 0.6) { const n = E.t()['mil_' + B.id] || ''; c.font = '600 ' + Math.round(15 * SC) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#060a11'; c.strokeText(n, x0 + w / 2, z0 - 6 * SC); c.fillStyle = '#e3ecb8'; c.fillText(n, x0 + w / 2, z0 - 6 * SC); c.textAlign = 'start'; }
    }
    // the places (the kinds chosen for the city map), bigger as one zooms in; the next story mission: a star
    const ir = (12 + 4 * Math.min(3, zl)) * SC;
    if (shops.ready) for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i], ci = catOf(S); if (!mapShow(ci, 2) || ageHidden(S)) continue;
        const x = SX(S.px), z = SZ(S.pz); if (x < -30 || x > W + 30 || z < -30 || z > H + 30) continue;
        mapIcon(c, ci, x, z, ir, ownsPlace(S));
    }
    if (mapShow(13, 2) && !world.town) for (let i = 0; i < CIRCUITS.length; i++) {      // (0.39.3) the drone circuits: a park's outline / an avenue's course,
        const C = CIRCUITS[i], x = SX(C.mx), z = SZ(C.mz);                 // its badge, the medal won and, near, its name
        c.lineWidth = 3 * SC; c.strokeStyle = 'rgba(249,115,22,0.85)'; c.setLineDash([8 * SC, 6 * SC]); c.beginPath();
        if (C.w) { c.moveTo(SX(C.w[0][0]), SZ(C.w[0][1])); for (let j = 1; j < C.w.length; j++) c.lineTo(SX(C.w[j][0]), SZ(C.w[j][1])); }
        else c.rect(SX(C.x - C.sx), SZ(C.z - C.sz), SX(C.x + C.sx) - SX(C.x - C.sx), SZ(C.z + C.sz) - SZ(C.z - C.sz));
        c.stroke(); c.setLineDash([]);
        if (x < -30 || x > W + 30 || z < -30 || z > H + 30) continue;
        mapIcon(c, 13, x, z, ir); medalTag(c, x, z, ir, jobs.best[C.id + '_m'] | 0);
        if (zl > 1.4) { const n = document.documentElement.lang === 'ar' ? C.ar : C.name; c.font = '600 ' + Math.round(14 * SC) + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#060a11'; c.strokeText(n, x, z + ir + 16 * SC); c.fillStyle = '#ffd6b8'; c.fillText(n, x, z + ir + 16 * SC); }
    }
    if (!story.cur && story.data && mapShow(8, 2) && !world.town) { const M = story.data.missions[story.idx]; if (M && Array.isArray(M.start)) mapIcon(c, 8, SX(M.start[0]), SZ(M.start[1]), ir * 1.15); }
    if (world.cars) for (let i = 0; i < world.cars.left.length; i++) { const q = world.cars.left[i]; if (q.own) ownTag(c, SX(q.x), SZ(q.z), 1.7 * SC); else if (q.patrol && !q.wreck) patrolTag(c, SX(q.x), SZ(q.z), 2 * SC); }   // (0.46.0 his patrol car)   // (0.30.0 his vehicles)
    // him: a white arrow (flying a drone: its range round where he stands, a dot for him, the drone where it is)
    if (rc.on) {
        rangeRing(c, SX(rc.hx), SZ(rc.hz), RANGE[rc.kind] / m, 3 * SC);
        meDot(c, SX(rc.hx), SZ(rc.hz), SC * 1.2); droneTag(c, SX(rc.o.x), SZ(rc.o.z), Math.PI - rc.o.h, SC * 1.1);
    } else {
        const me = E.me(), mx = SX(me[0]), mz = SZ(me[1]);
        c.save(); c.translate(mx, mz); c.rotate(Math.PI - me[2]); c.scale(SC, SC);
        c.beginPath(); c.moveTo(0, -30); c.lineTo(21, 22); c.lineTo(0, 11); c.lineTo(-21, 22); c.closePath();   // (0.10.3, owner: bigger)
        c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10; c.fill(); c.shadowBlur = 0; c.lineWidth = 4.5; c.strokeStyle = '#060a11'; c.stroke(); c.restore();
    }
    // the legend: the kinds shown, bottom left
    if (!panel) {
        c.font = '600 ' + Math.round(16 * SC * 1.25) + 'px Inter, Cairo, Arial'; c.textBaseline = 'middle';
        const rtl = document.documentElement.dir === 'rtl'; c.textAlign = rtl ? 'right' : 'left'; c.direction = rtl ? 'rtl' : 'ltr';
        let nShown = 0, wMax = 0; for (let k = 0; k < CAT_N; k++) if (mapShow(k, 2)) { nShown++; wMax = Math.max(wMax, c.measureText(t[MAP_CATS[k][2]] || '').width); }
        if (nShown) { const bh = nShown * 30 * SC + 16 * SC, bw = wMax + 62 * SC, bx = rtl ? W - 16 * SC - bw : 16 * SC, by = H - 104 * SC - bh + 22 * SC; c.fillStyle = 'rgba(6,10,18,0.72)'; c.beginPath(); c.rect(bx, by, bw, bh); c.fill(); }
        let y = H - 104 * SC;
        for (let k = CAT_N - 1; k >= 0; k--) {
            if (!mapShow(k, 2)) continue;
            const lx = rtl ? W - 34 * SC : 34 * SC;
            mapIcon(c, k, lx, y, 12 * SC); c.lineWidth = 4; c.strokeStyle = 'rgba(6,10,18,0.9)';
            const n = t[MAP_CATS[k][2]] || ''; c.strokeText(n, lx + (rtl ? -22 : 22) * SC, y + 1); c.fillStyle = '#eef2fb'; c.fillText(n, lx + (rtl ? -22 : 22) * SC, y + 1);
            y -= 30 * SC;
        }
        c.direction = 'ltr';
    }
    // the licence
    const rtl = document.documentElement.dir === 'rtl';
    c.font = '500 ' + Math.round(18 * SC) + 'px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.7)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr'; c.textBaseline = 'alphabetic';
    c.fillText(t.osm, rtl ? 16 : W - 16, H - 16); c.direction = 'ltr';
    // the waypoint's crosshair in the middle
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 18, H / 2); c.lineTo(W / 2 - 6, H / 2); c.moveTo(W / 2 + 6, H / 2); c.lineTo(W / 2 + 18, H / 2);
    c.moveTo(W / 2, H / 2 - 18); c.lineTo(W / 2, H / 2 - 6); c.moveTo(W / 2, H / 2 + 6); c.lineTo(W / 2, H / 2 + 18); c.stroke();
    scaleEl.textContent = 'x' + (Math.round(Math.pow(2, zl) * 10) / 10);
    dirty = false;
}
function flag(x, z, col) {
    c.save(); c.translate(x, z); c.scale(SC * 1.1, SC * 1.1);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -34); c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke();
    c.beginPath(); c.moveTo(0, -34); c.lineTo(22, -27); c.lineTo(0, -20); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(0, 0, 5, 0, 6.2832); c.fillStyle = col; c.fill(); c.stroke(); c.restore();
}
function zoomBy(d) {
    if (rgv) { if (d > 0 && (rgAcc += d) >= 0.3) { rgv = false; rgAcc = 0; tzl = zl = 0; cache.ok = false; hints(); } dirty = true; return; }   // (0.58.0: in again: the town's map)
    if (d < 0 && tzl <= 0.001 && region.data) { if ((rgAcc += d) <= -0.3) { rgv = true; rgAcc = 0; hints(); } dirty = true; return; }   // (out past the whole town: the region)
    rgAcc = 0;
    tzl = Math.max(0, Math.min(ZMAX, tzl + d)); dirty = true;
}
// ---------------------------------------------------------------- the region view (0.58.0, owner 2026-12-14: "the on screen full map
// showing the existing map with the roads between them"): from Tangier to Sidi Kacem, the main roads (OpenStreetMap's), the
// highway's rest areas, every town with a bus station (assets/towns/regions.json); him in the town he is in
function nameNow(id) { const R = regionOf(id), l = document.documentElement.lang || 'en'; return R && R.n ? R.n[l] || R.n.en : id; }
function frameRegion() {
    const D = region.data, t = E.t(); if (!D) return;
    const b = D.bbox, k0 = Math.cos((b[0] + b[2]) / 2 * Math.PI / 180), pad = 70 * SC;
    const k = Math.min((W - pad * 2) / ((b[3] - b[1]) * k0), (H - pad * 2 - 40 * SC) / (b[2] - b[0]));
    const ox = (W - (b[3] - b[1]) * k0 * k) / 2, oy = (H - (b[2] - b[0]) * k) / 2 + 10 * SC;
    const PX = (lon) => ox + (lon - b[1]) * k0 * k, PY = (lat) => oy + (b[2] - lat) * k;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#131a25'; c.fillRect(0, 0, W, H);
    if (D.sea) { c.fillStyle = '#0b2033'; for (const P of D.sea) { c.beginPath(); for (let i = 0; i < P.length; i += 2) { if (i) c.lineTo(PX(P[i + 1]), PY(P[i])); else c.moveTo(PX(P[i + 1]), PY(P[i])); } c.closePath(); c.fill(); } }
    c.lineCap = c.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {                           // the main roads: a dark edge, then the road
        c.strokeStyle = pass ? '#cdb98e' : '#060a11'; c.lineWidth = (pass ? 3 : 6) * SC;
        for (const r of D.roads || []) { c.beginPath(); for (let i = 0; i < r.length; i += 2) { if (i) c.lineTo(PX(r[i + 1]), PY(r[i])); else c.moveTo(PX(r[i + 1]), PY(r[i])); } c.stroke(); }
    }
    if (mapShow(15, 2)) for (const q of D.rest || []) mapIcon(c, 15, PX(q[1]), PY(q[0]), 9 * SC);   // (the highway's rest areas: fuel, a restaurant)
    const rtl = document.documentElement.dir === 'rtl', all = [D.tanger].concat(D.towns);
    c.textBaseline = 'middle'; c.direction = rtl ? 'rtl' : 'ltr';
    for (const R of all) {
        const x = PX(R.ll[1]), y = PY(R.ll[0]), here = R.id === region.id;
        c.beginPath(); c.arc(x, y, (here ? 11 : 8) * SC, 0, 6.2832); c.fillStyle = here ? '#ffffff' : '#2bb3ea'; c.fill(); c.lineWidth = 3 * SC; c.strokeStyle = '#060a11'; c.stroke();
        const n = nameNow(R.id); c.font = (here ? '800 ' : '700 ') + Math.round((here ? 26 : 22) * SC) + 'px "Barlow Condensed", Cairo, Arial'; c.textAlign = 'left';
        c.lineWidth = 5; c.strokeStyle = 'rgba(6,10,18,0.9)'; c.strokeText(n, x + 16 * SC, y); c.fillStyle = here ? '#ffffff' : '#e3ecf6'; c.fillText(n, x + 16 * SC, y);
    }
    { const R = regionOf(region.id), me = E.me(); if (R) { const p = llOf(R, me[0], me[1]); meDot(c, PX(p[1]), PY(p[0]), SC * 1.2); } }
    c.direction = 'ltr'; c.font = '500 ' + Math.round(18 * SC) + 'px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.7)'; c.textAlign = rtl ? 'left' : 'right'; c.textBaseline = 'alphabetic';
    c.fillText(t.osm, rtl ? 16 : W - 16, H - 16);
    scaleEl.textContent = '';
}
// (0.58.0) another town loaded: its land, streets and names made again when the map is next opened
export function bigmapReset() { land = null; landJob = null; CELLS = null; cache.ok = false; rgv = false; rgAcc = 0; }

function moveBy(fx, fz) { const m = mppAt(tzl); tx += fx * W * m; tz += fz * H * m; clampTarget(); dirty = true; }
// ---------------------------------------------------------------- the icons panel (Y on a controller)
function paintPanel() {
    const t = E.t(); panelEl.textContent = '';
    for (let k = 0; k < CAT_N; k++) {
        const r = el('div', 'bp-row' + (k === sel ? ' f' : '') + (mapShow(k, 2) ? ' on' : ''), null, panelEl);
        const ic = el('canvas', null, null, r); ic.width = ic.height = 64; mapIcon(ic.getContext('2d'), k, 32, 32, 26);
        el('span', 'bp-n', t[MAP_CATS[k][2]] || '', r); el('b', 'bp-v', mapShow(k, 2) ? '✓' : '—', r);
    }
}
function setPanel(on) { panel = on; panelEl.style.display = on ? 'block' : 'none'; if (on) paintPanel(); hints(); frame(); }
// the remote (and a controller's actions): see the top of the file
export function bigmapInput(action) {
    if (!bigmap.open) return false;
    if (panel) {
        if (action === 'cancel' || action === 'menu') setPanel(false);
        else if (action === 'up' || action === 'down') { sel = (sel + (action === 'down' ? 1 : CAT_N - 1)) % CAT_N; paintPanel(); }
        else if (action === 'confirm') { toggleMap(sel, 2); saveHud(); paintPanel(); frame(); }
        return true;
    }
    if (rgv) { if (action === 'cancel' || action === 'menu') openBigmap(false); else if (action === 'pageUp' || action === 'confirm') { zoomBy(0.5); frame(); } return true; }   // (0.58.0 the region view)
    if (action === 'cancel' || action === 'menu') { openBigmap(false); return true; }
    if ((action === 'confirm' && pick) || action === 'playPause') { setWaypoint(cx, cz); openBigmap(false); return true; }   // (0.10.0: a waypoint for the GPS)
    if (action === 'pageUp' || action === 'confirm') zoomBy(0.5);
    else if (action === 'pageDown') { zoomBy(-0.5); if (rgv) frame(); }
    else if (action === 'left') moveBy(-0.2, 0); else if (action === 'right') moveBy(0.2, 0);
    else if (action === 'up') moveBy(0, -0.2); else if (action === 'down') moveBy(0, 0.2);
    return true;
}
// every frame while open: the left stick moves, the right stick zooms; the view glides to where it was sent
export function bigmapPad(dt, ax, ay, ry) {
    if (!bigmap.open) return;
    if (rgv) { if (!panel && ry) zoomBy(-ry * dt * 1.6); if (dirty) frame(); return; }   // (0.58.0 the region view: still, only the zoom)
    if (!panel) {
        if (ax || ay) { const m = mppAt(zl); cx += ax * W * m * dt * 0.9; cz += ay * H * m * dt * 0.9; tx = cx; tz = cz; clampTarget(); }
        if (ry) zoomBy(-ry * dt * 1.6);
    }
    const k = Math.min(1, dt * 9);
    const moving = Math.abs(tx - cx) > 0.05 * mppAt(zl) || Math.abs(tz - cz) > 0.05 * mppAt(zl) || Math.abs(tzl - zl) > 0.002;
    if (moving) { cx += (tx - cx) * k; cz += (tz - cz) * k; zl += (tzl - zl) * k; if (Math.abs(tzl - zl) < 0.002) zl = tzl; dirty = true; }
    else if (ax || ay) dirty = true;
    if (dirty || (cache.ok && Math.abs(cache.zl - zl) > 0.01)) frame();
}
export function bigmapButton(i) {
    if (!bigmap.open) return false;
    if (i === 0 || i === 1) return true;                             // (A comes as 'confirm' too: zoom in / a panel row) (0.47.0: B comes as 'cancel' too, so it closed the panel and then the whole map: bigmapInput alone handles it)
    if (i === 3) { setPanel(!panel); return true; }                  // (Y: the icons panel)
    if (panel) return true;
    if (rgv && i !== 4 && i !== 5 && i !== 8) return true;           // (0.58.0 the region view: no waypoint, no moving)
    if (i === 2) { setWaypoint(cx, cz); openBigmap(false); return true; }   // (X puts the GPS's waypoint under the crosshair)
    if (i === 5) zoomBy(0.5); else if (i === 4) zoomBy(-0.5);
    else if (i === 10 || i === 11) { const p = E.me(); tx = p[0]; tz = p[1]; dirty = true; }
    else if (i === 8) openBigmap(false);
    return true;
}
function clampTarget() {
    const X = extent();
    tx = Math.max(X.x0, Math.min(X.x0 + X.w, tx)); tz = Math.max(X.z0, Math.min(X.z0 + X.h, tz));
    cx = Math.max(X.x0, Math.min(X.x0 + X.w, cx)); cz = Math.max(X.z0, Math.min(X.z0 + X.h, cz));
}
