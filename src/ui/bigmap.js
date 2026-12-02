// The city map (Phase 2, DESIGN.md 6 and 7: − on a controller, Pause > City map on the remote). The whole of Tangier: land
// and sea, every street (the main ones brighter), the districts' names, him, the mission's target and its route, the next
// mission's marker, the police while he is wanted. Remote: the arrows move, OK zooms in (x1, x2, x4, x8, then the whole city
// again), Back closes; controller: the left stick moves, R / L zoom, Y back on him, − or B closes. The world waits while it
// is open. Drawn only when something changes (the land once; the streets again after a move or a zoom).
import { world, heightAt, onBuiltLand } from '../world/world.js';
import { mission, taxiLine, taxiTag } from './play.js';
import { ryde } from '../sim/ryde.js';
import { heat, policeCars } from '../sim/police.js';
import { story } from '../sim/missions.js';
import { SHOPS, shops } from '../sim/shops.js';
import { ageHidden } from '../sim/age.js';
import { strokeRoute } from './gps.js';
import { nav } from '../sim/nav.js';
import { setWaypoint } from './phone.js';

const W = 1600, H = 900;
export const bigmap = { open: false };
let pick = false, root = null, cv = null, c = null, land = null, E = null, zoom = 0, cx = 0, cz = 0, dirty = true, foot = null, title = null, scaleEl = null;
const ZOOMS = [1, 2, 4, 8], LB = new Float32Array(96);   // LB: the names drawn (x, z; half widths from 64)

function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
export function initBigmap(env) {
    E = env;
    root = el('div', 'bmap', null, document.body); root.style.display = 'none';
    cv = el('canvas', null, null, root); cv.width = W; cv.height = H; c = cv.getContext('2d');
    const top = el('div', 'bmap-top', null, root); title = el('b', null, '', top); scaleEl = el('span', null, '', top);
    foot = el('div', 'bmap-foot', null, root);
}
function extent() { return { x0: world.bx, z0: world.bz, w: world.NX * world.T, h: world.NZ * world.T }; }
// metres per pixel at this zoom (zoom 1: the whole city fits)
function mpp() { const X = extent(); return Math.max(X.w / W, X.h / H) / ZOOMS[zoom]; }
export function openBigmap(on, mode) {
    if (!root || on === bigmap.open) return;
    pick = on && mode === 'pick';                                   // (0.10.0: opened from the phone's Maps to pick a waypoint)
    bigmap.open = on; root.style.display = on ? 'block' : 'none';
    if (on) { const p = E.me(); zoom = 1; cx = p[0]; cz = p[1]; dirty = true; hints(); draw(); }
    E.onOpen(on);
}
function hints() {
    const t = E.t(), pad = E.pads();
    foot.textContent = pad ? t.bmPad : pick ? t.bmPick : t.bmRemote;
    title.textContent = t.bmTitle;
}
// the land once: a canvas of the whole city (sea / land in 20 m cells) used at every zoom. 0.10.3 (owner: "why is opening the
// map lagging?"): ~200,000 ground samples took seconds on the TV at the first opening; now built a few rows a frame in the
// background once the city is loaded (bigmapPrepare), and only what is left at an early opening
let landJob = null;
function landStart() {
    const X = extent(), k = Math.min(W / X.w, H / X.h);
    const cvL = document.createElement('canvas'); cvL.width = Math.ceil(X.w * k); cvL.height = Math.ceil(X.h * k);
    const g = cvL.getContext('2d'); g.fillStyle = '#0b2033'; g.fillRect(0, 0, cvL.width, cvL.height);
    landJob = { X, k, cv: cvL, g, z: 0, sea: world.I.seaY + 0.6 };
}
function landRows(ms) {                                      // fills rows of 20 m for about ms milliseconds; true when done
    if (land) return true; if (!landJob) landStart();
    const J = landJob, X = J.X, g = J.g, k = J.k, t0 = performance.now();
    while (J.z < X.h) {
        for (let x = 0; x < X.w; x += 20) if (heightAt(X.x0 + x + 10, X.z0 + J.z + 10) > J.sea) {
            g.fillStyle = onBuiltLand(X.x0 + x + 10, X.z0 + J.z + 10) ? '#1b2431' : '#131a25';      // (0.9.0: the countryside around the city darker)
            g.fillRect(x * k, J.z * k, 20 * k + 0.6, 20 * k + 0.6);
        }
        J.z += 20;
        if (performance.now() - t0 > ms) return false;
    }
    land = { cv: J.cv, k }; landJob = null; return true;
}
export function bigmapPrepare(ms) { if (land || !world.I || !world.area) return; landRows(ms); }
function makeLand() { landRows(1e9); }
function draw() {
    if (!land) makeLand();
    const X = extent(), m = mpp(), x0 = cx - W / 2 * m, z0 = cz - H / 2 * m;
    const SX = (x) => (x - x0) / m, SZ = (z) => (z - z0) / m;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b2033'; c.fillRect(0, 0, W, H);
    const lk = land.k * m;                                          // the land canvas scaled to this view
    c.imageSmoothingEnabled = true;
    c.drawImage(land.cv, SX(X.x0), SZ(X.z0), land.cv.width / lk, land.cv.height / lk);
    // the streets in view (all of them at x1: thin)
    const R = world.area.roads, minor = zoom >= 1, wv = W * m, hv = H * m;
    c.lineCap = c.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = pass ? '#cdb98e' : '#5b6578'; c.lineWidth = pass ? Math.max(1.6, 9 / m) : Math.max(1, 6 / m);
        c.beginPath();
        for (let i = 0; i < R.length; i++) {
            const r = R[i], main = r.cls <= 2;
            if (main !== !!pass) continue;
            if (!main && !minor && r.cls > 4) continue;
            if (r.x1 < x0 - 20 || r.x0 > x0 + wv + 20 || r.z1 < z0 - 20 || r.z0 > z0 + hv + 20) continue;   // (its box: 0.10.3, no point-by-point test)
            const p = r.p;
            for (let q = 0; q < p.length; q += 3) { const sx = SX(p[q]), sz = SZ(p[q + 2]); if (q) c.lineTo(sx, sz); else c.moveTo(sx, sz); }
        }
        c.stroke();
    }
    // the districts' names
    const P = world.I.places, t = E.t();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 ' + (zoom >= 2 ? 26 : 20) + 'px "Barlow Condensed", Arial';
    let nl = 0;
    for (let i = 1; i < P.length; i++) {
        const sx = SX(P[i][2]), sz = SZ(P[i][3]); if (sx < 40 || sx > W - 40 || sz < 40 || sz > H - 40) continue;
        const n = E.placeName(i).toUpperCase(), hw = c.measureText(n).width / 2 + 6, hh = zoom >= 2 ? 16 : 13;
        let hit = false; for (let q = 0; q < nl && !hit; q++) hit = Math.abs(LB[q * 2] - sx) < hw + LB[64 + q] && Math.abs(LB[q * 2 + 1] - sz) < hh * 2;   // one name per spot
        if (hit || nl >= 32) continue;
        LB[nl * 2] = sx; LB[nl * 2 + 1] = sz; LB[64 + nl] = hw; nl++;
        c.lineWidth = 4; c.strokeStyle = 'rgba(6,10,18,0.85)'; c.strokeText(n, sx, sz); c.fillStyle = 'rgba(236,230,214,0.85)'; c.fillText(n, sx, sz);
    }
    // the phone's destination (0.10.0): its route and a green pin, when no mission's route is on
    const navShow = nav.on && !nav.hide;
    if (navShow && nav.rn > 1) strokeRoute(c, nav.route, nav.rn, SX, SZ, Math.max(4, 7 / m));
    if (navShow) flag(SX(nav.tx), SZ(nav.tz), '#2fd18f');
    // the route, the target, the next mission, the police
    if (mission.target && mission.rn > 1 && !navShow) {
        strokeRoute(c, mission.route, mission.rn, SX, SZ, Math.max(4, 7 / m));
    }
    if (mission.target) flag(SX(mission.tx), SZ(mission.tz), story.cur ? '#f3c14e' : '#ffd86b');
    if ((ryde.st === 1 || ryde.st === 2) && ryde.N) { if (ryde.st === 1) taxiLine(c, ryde.N, Math.max(4, 6 / m), SX, SZ); taxiTag(c, SX(ryde.N.c.x), SZ(ryde.N.c.z), 1); }   // (0.16.20: the inDrive taxi)
    if (heat.level) {
        const PC = policeCars(); for (let i = 0; i < PC.length; i++) { const q = PC[i]; if (!q.mode) continue; c.fillStyle = '#ff4646'; c.fillRect(SX(q.x) - 6, SZ(q.z) - 6, 12, 12); }
        if (!heat.seen) { c.beginPath(); c.arc(SX(heat.cx), SZ(heat.cz), heat.r / m, 0, 6.2832); c.lineWidth = 3; c.strokeStyle = 'rgba(255,90,90,0.8)'; c.stroke(); }
    }
    // shops, safehouses, garages
    if (shops.ready) for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i], x = SX(S.px), z = SZ(S.pz); if (ageHidden(S) || x < -20 || x > W + 20 || z < -20 || z > H + 20) continue;
        c.beginPath(); c.arc(x, z, 11, 0, 6.2832); c.fillStyle = S.kind === 'safe' ? '#3fbf62' : S.kind === 'guns' ? '#e0483a' : S.kind === 'courier' ? '#f3c14e' : S.kind === 'race' ? '#e8e8e8' : S.kind === 'fight' ? '#b14fe0' : S.kind === 'club' ? '#e04fa8' : S.kind === 'biz' ? (shops.owned[S.id] ? '#1fc7a6' : '#2f6f66') : '#3f7fe0'; c.fill();
        c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke();
        c.font = '800 14px "Barlow Condensed", Arial'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = S.kind === 'race' || S.kind === 'courier' ? '#111' : '#fff'; c.fillText(S.kind === 'safe' ? 'H' : S.kind === 'guns' ? 'G' : S.kind === 'courier' ? 'C' : S.kind === 'race' ? 'F' : S.kind === 'fight' ? 'B' : S.kind === 'club' ? '♪' : S.kind === 'biz' ? '$' : 'R', x, z + 1);
    }
    // him: a white arrow
    const me = E.me(), mx = SX(me[0]), mz = SZ(me[1]);
    c.save(); c.translate(mx, mz); c.rotate(Math.PI - me[2]);
    c.beginPath(); c.moveTo(0, -30); c.lineTo(21, 22); c.lineTo(0, 11); c.lineTo(-21, 22); c.closePath();   // (0.10.3, owner: bigger)
    c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10; c.fill(); c.shadowBlur = 0; c.lineWidth = 4.5; c.strokeStyle = '#060a11'; c.stroke(); c.restore();
    // the licence and the scale
    const rtl = document.documentElement.dir === 'rtl';
    c.font = '500 18px Inter, Cairo, Arial'; c.fillStyle = 'rgba(220,226,238,0.7)'; c.textAlign = rtl ? 'left' : 'right'; c.direction = rtl ? 'rtl' : 'ltr'; c.textBaseline = 'alphabetic';
    c.fillText(t.osm, rtl ? 16 : W - 16, H - 16); c.direction = 'ltr';
    // the waypoint's crosshair in the middle (A / OK in pick mode puts the waypoint there)
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 18, H / 2); c.lineTo(W / 2 - 6, H / 2); c.moveTo(W / 2 + 6, H / 2); c.lineTo(W / 2 + 18, H / 2);
    c.moveTo(W / 2, H / 2 - 18); c.lineTo(W / 2, H / 2 - 6); c.moveTo(W / 2, H / 2 + 6); c.lineTo(W / 2, H / 2 + 18); c.stroke();
    scaleEl.textContent = 'x' + ZOOMS[zoom];
    dirty = false;
}
function flag(x, z, col) {
    c.beginPath(); c.moveTo(x, z); c.lineTo(x, z - 34); c.lineWidth = 3; c.strokeStyle = '#060a11'; c.stroke();
    c.beginPath(); c.moveTo(x, z - 34); c.lineTo(x + 22, z - 27); c.lineTo(x, z - 20); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(x, z, 5, 0, 6.2832); c.fillStyle = col; c.fill(); c.stroke();
}
// the remote: arrows move a third of the screen, OK zooms in (after x8 back to the whole city), Back closes
export function bigmapInput(action) {
    if (!bigmap.open) return false;
    const m = mpp();
    if (action === 'cancel' || action === 'menu') { openBigmap(false); return true; }
    if ((action === 'confirm' && pick) || action === 'playPause') { setWaypoint(cx, cz); openBigmap(false); return true; }   // (0.10.0: a waypoint for the GPS)
    if (action === 'pageUp' || action === 'pageDown') { zoom = Math.max(0, Math.min(ZOOMS.length - 1, zoom + (action === 'pageUp' ? 1 : -1))); clampView(); draw(); return true; }
    if (action === 'confirm') { zoom = (zoom + 1) % ZOOMS.length; if (!zoom) { const X = extent(); cx = X.x0 + X.w / 2; cz = X.z0 + X.h / 2; } }
    else if (action === 'left') cx -= W * m / 3; else if (action === 'right') cx += W * m / 3;
    else if (action === 'up') cz -= H * m / 3; else if (action === 'down') cz += H * m / 3;
    else return true;
    clampView(); draw(); return true;
}
// a controller: the stick moves (every frame while open), R / L zoom, Y back on him
let padT = 0;
export function bigmapPad(dt, ax, ay) {
    if (!bigmap.open || (!ax && !ay)) return;
    const m = mpp(); cx += ax * W * m * dt * 0.8; cz += ay * H * m * dt * 0.8; clampView();
    const now = performance.now(); if (now - padT > 66) { padT = now; draw(); }   // (0.10.3: at most 15 drawings a second while the stick moves it)
}
export function bigmapButton(i) {
    if (!bigmap.open) return false;
    if (i === 0) return true;                                        // (A zooms, as OK: it comes as 'confirm' too; 0.10.5, owner: "zoom is not working any more")
    if (i === 2) { setWaypoint(cx, cz); openBigmap(false); return true; }   // (X puts the GPS's waypoint under the crosshair)
    if (i === 5 || i === 4) { zoom = Math.max(0, Math.min(ZOOMS.length - 1, zoom + (i === 5 ? 1 : -1))); clampView(); draw(); }
    else if (i === 3) { const p = E.me(); cx = p[0]; cz = p[1]; draw(); }
    else if (i === 8 || i === 1) openBigmap(false);
    return true;
}
function clampView() {
    const X = extent();
    cx = Math.max(X.x0, Math.min(X.x0 + X.w, cx)); cz = Math.max(X.z0, Math.min(X.z0 + X.h, cz));
}
