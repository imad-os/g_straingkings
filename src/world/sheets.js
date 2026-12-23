// (step 8 of docs/XBOX_TV_PLAN.md) A popular place's painted sheet: the carved and tiled panels of its landmarks and the signs of its real shops, drawn
// by us on one canvas (names checked on OpenStreetMap or in photos; no logo copied), and one mesh of the quads that show them: one texture and one
// draw for each place, there only while he is near. Drawn a cell or two a call, so no frame waits for it (sheetStep, main.js).
// newSheet({ x, z: its middle, near: metres from there (it is given back 160 m further), cells: [[name, w, h, paint(c, w, h)]...], shops: [[x, z, cell, width, height]...],
// box: [x0, z0, x1, z1] where its shops are, nh: the canvas' height if not 1024 }): made by src/world/places/*.js. A cell's name is known in its own sheet only; a list's key too.
import { Builder, mesh, canvasTexture, gl, freeMesh } from '../engine/gl.js';
import { K } from './materials.js';

const N = 1024;
export const SHEETS = [];
// ---- drawing helpers
const FT = '"Barlow Condensed", Cairo, Arial, sans-serif';
export function txt(c, s, x, y, size, col, w, weight) { c.font = (weight || 800) + ' ' + size + 'px ' + FT; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, w); }
export function board(c, w, h, bg, ink, big, small, edge) { c.fillStyle = bg; c.fillRect(0, 0, w, h); if (edge) { c.strokeStyle = edge; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); } txt(c, big, w / 2, small ? h * 0.36 : h * 0.53, small ? h * 0.52 : h * 0.68, ink, w * 0.93); if (small) txt(c, small, w / 2, h * 0.79, h * 0.33, ink, w * 0.93, 700); }
export function lozenge(c, x, y, a, h) { c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + a, y); c.lineTo(x, y + h); c.lineTo(x - a, y); c.closePath(); }
export function arch(c, x, y, w, h) { const r = w / 2; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r, y - h + r * 1.2); c.quadraticCurveTo(x - r, y - h + r * 0.2, x, y - h); c.quadraticCurveTo(x + r, y - h + r * 0.2, x + r, y - h + r * 1.2); c.lineTo(x + r, y); c.closePath(); }
export function star(c, x, y, r, n) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i & 1 ? r * 0.62 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
// carved stone: a net of small lozenges, light and dark sides
export function carve(c, x, y, w, h, st, lo, hi) { for (let j = 0; j * st < h + st; j++) for (let i = 0; i * st < w + st; i++) { const px = x + i * st + (j & 1 ? st / 2 : 0), py = y + j * st * 0.8; if (px > x + w - 1 || py > y + h - 1) continue; lozenge(c, px, py, st * 0.42, st * 0.46); c.fillStyle = lo; c.fill(); lozenge(c, px, py + 1, st * 0.2, st * 0.22); c.fillStyle = hi; c.fill(); } }

export function newSheet(o) {
    const S = { x: o.x, z: o.z, r: o.near || 460, list: o.cells, shops: o.shops || [], box: o.box, cells: null, UV: {}, high: 0, Q: new Map(), cv: null, c: null, at: 0, tex: null, mesh: null, dirty: false, near: false, nh: o.nh || N };
    SHEETS.push(S); return S;
}
// where each cell lies on the canvas: rows filled from the tallest down
export function layout(S) {
    if (S.cells) return; S.cells = S.list.slice().sort((a, b) => b[2] - a[2]);
    const rows = []; let y = 0;
    for (const q of S.cells) {
        const w = q[1] + 4, h = q[2] + 4; let r = rows.find(e => e.x + w <= N && h <= e.h);
        if (!r) { r = { x: 0, y, h }; y += h; rows.push(r); }
        S.UV[q[0]] = [r.x + 2, r.y + 2, q[1], q[2]]; r.x += w;
    }
    S.high = y; if (y > S.nh) console.warn('sheet too full', y, S.x, S.z);
}
// the quads of a building or landmark (kept under its key: made again with its tile, the same)
export function quadsOf(S, key) { let l = S.Q.get(key); if (!l) S.Q.set(key, l = []); else l.length = 0; S.dirty = true; return l; }
// a cell on the wall F: from s0 to s1 along it, h0 to h1 up, d before it; glow 0..1 = how much it shines at night
export function put(list, cell, F, s0, s1, h0, h1, d, glow) { list.push({ cell, ax: F.ax + F.tx * s0 + F.nx * d, az: F.az + F.tz * s0 + F.nz * d, bx: F.ax + F.tx * s1 + F.nx * d, bz: F.az + F.tz * s1 + F.nz * d, h0, h1, nx: F.nx, nz: F.nz, glow: glow || 0 }); }
// the real shops of this side of a house (those near the house are looked up once a house)
const NEAR = []; let nearOf = null;
function shopsNear(lot) {
    nearOf = lot; NEAR.length = 0;
    for (const S of SHEETS) { const B = S.box; if (!B || lot.x0 > B[2] || lot.x1 < B[0] || lot.z0 > B[3] || lot.z1 < B[1]) continue; for (const q of S.shops) if (q[0] > lot.x0 - 9 && q[0] < lot.x1 + 9 && q[1] > lot.z0 - 9 && q[1] < lot.z1 + 9) NEAR.push(S, q); }
}
// (a house nobody has a photo of, with a real shop in it: its ground floor is shops)
export function hasShop(lot) { if (nearOf !== lot) shopsNear(lot); for (let i = 1; i < NEAR.length; i += 2) if (NEAR[i][5] && onSide(lot, NEAR[i])) return true; return false; }
function onSide(lot, q) {
    for (let k = 0, n = lot.p.length; k < lot.f.length; k++) { const i = lot.f[k] * 2, ax = lot.p[i], az = lot.p[i + 1], dx = lot.p[(i + 2) % n] - ax, dz = lot.p[(i + 3) % n] - az, l = Math.sqrt(dx * dx + dz * dz) || 1, s = ((q[0] - ax) * dx + (q[1] - az) * dz) / l; if (s > 0 && s < l && Math.abs((q[0] - ax) * dz - (q[1] - az) * dx) / l < 0.06) return true; }
    return false;
}
// (no awning over a real shop's sign; of the house asked last with hasShop)
export function signOver(F, s0, s1) {
    for (let i = 1; i < NEAR.length; i += 2) { const q = NEAR[i]; if (q[5] === undefined || Math.abs((q[0] - F.ax) * F.nx + (q[1] - F.az) * F.nz) > 0.06) continue; const s = (q[0] - F.ax) * F.tx + (q[1] - F.az) * F.tz; if (s + q[3] / 2 > s0 && s - q[3] / 2 < s1) return true; }
    return false;
}
export function signsOn(lot, F, y) {
    if (F.w < 2) return; if (nearOf !== lot) shopsNear(lot);
    for (let i = 0; i < NEAR.length; i += 2) {
        const S = NEAR[i], q = NEAR[i + 1], s = (q[0] - F.ax) * F.tx + (q[1] - F.az) * F.tz, d = (q[0] - F.ax) * F.nx + (q[1] - F.az) * F.nz; if (d > 1.5 || d < -9 || s < 0 || s > F.w) continue;
        const key = q[2] + '@' + q[0] + ',' + q[1], old = S.Q.get(key); if (old && old.length && Math.abs(old.d) <= Math.abs(d) - 0.01) continue;                 // (the nearest side wins)
        layout(S); const u = S.UV[q[2]]; if (!u) continue;
        const w = Math.min(q[3], F.w - 0.3), l = quadsOf(S, key), m = Math.max(w / 2 + 0.1, Math.min(F.w - w / 2 - 0.1, s)); l.d = d; const h = w * u[3] / u[2];
        put(l, q[2], F, m - w / 2, m + w / 2, y + q[4], y + q[4] + h, 0.2, 0.8);
    }
}

// a few times a second: near a place its sheet is painted (some cells a call), then sent to the chip, then its quads; far from it all is given back
export function sheetBusy() { for (const S of SHEETS) if (S.near && S.Q.size > 0 && (!S.tex || S.dirty)) return true; return false; }     // (under a loading screen: painted at once, before he sees the place)
export function sheetStep(ex, ez, ms) { for (const S of SHEETS) step(S, ex, ez, ms); }
function step(S, ex, ez, ms) {
    const d = Math.max(Math.abs(ex - S.x), Math.abs(ez - S.z));
    S.near = d < S.r; if (d > S.r + 160) { if (S.tex) { gl.deleteTexture(S.tex); S.tex = null; } if (S.mesh) { freeMesh(S.mesh); S.mesh = null; } S.cv = S.c = null; S.at = 0; S.dirty = true; return; }
    if (!S.near || !S.Q.size) return;
    layout(S);
    if (!S.tex) {
        if (!S.cv) { S.cv = document.createElement('canvas'); S.cv.width = N; S.cv.height = S.nh; S.c = S.cv.getContext('2d'); S.at = 0; return; }
        const t0 = performance.now();
        while (S.at < S.cells.length && performance.now() - t0 < (ms || 3)) { const q = S.cells[S.at++], u = S.UV[q[0]], c = S.c; c.save(); c.translate(u[0], u[1]); c.beginPath(); c.rect(-1, -1, u[2] + 2, u[3] + 2); c.clip(); q[3](c, u[2], u[3]); c.restore(); }
        if (S.at < S.cells.length) return;
        S.tex = canvasTexture(S.cv, false); S.cv = S.c = null; return;
    }
    if (!S.dirty) return; S.dirty = false;
    const b = new Builder(512);
    for (const l of S.Q.values()) for (const q of l) {
        const u = S.UV[q.cell]; if (!u) continue;
        const x0 = u[0] / N, x1 = (u[0] + u[2]) / N, y0 = u[1] / S.nh, y1 = (u[1] + u[3]) / S.nh, g = q.glow * 255 | 0;           // (seen from outside, +s runs to the left: the picture's left edge is at s1)
        const i0 = b.v(q.ax, q.h0, q.az, q.nx, 0, q.nz, x1, y1, g, 0, 0, 255, 0, K.paint, 0, 0), i1 = b.v(q.bx, q.h0, q.bz, q.nx, 0, q.nz, x0, y1, g, 0, 0, 255, 0, K.paint, 0, 0);
        const i2 = b.v(q.bx, q.h1, q.bz, q.nx, 0, q.nz, x0, y0, g, 0, 0, 255, 0, K.paint, 0, 0), i3 = b.v(q.ax, q.h1, q.az, q.nx, 0, q.nz, x1, y0, g, 0, 0, 255, 0, K.paint, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
    if (S.mesh) freeMesh(S.mesh); S.mesh = mesh(b);
}
