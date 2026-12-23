// (step 8 of docs/XBOX_TV_PLAN.md) A popular place's painted sheet: the carved and tiled panels of its landmarks and the signs of its real shops, drawn
// by us on one canvas (names checked on OpenStreetMap or in photos; no logo copied), and one mesh of the quads that show them: one texture and one
// draw for the whole place, there only while he is near. Drawn a cell or two a call, so no frame waits for it (sheetStep, main.js, twice a second).
import { Builder, mesh, canvasTexture, gl, freeMesh } from '../engine/gl.js';
import { K } from './materials.js';

// the signs round the Grand Socco: a point inside the shop's house by its front (from OpenStreetMap), cell, width on the wall, height of its foot over the pavement
const SHOPS = [
    [-161, -355, 'caferif', 4.4, 3.2], [-96.5, -380, 'moderne', 4.6, 3.2], [-88, -392, 'saham', 3.6, 3.2], [-80, -441.5, 'gourmet', 5.2, 3.25], [-69, -416, 'mustafa', 4.4, 3.25], [-110, -465, 'charaf', 3.6, 3.2],
    [-94, -458, 'hariri', 3.4, 3.2], [-114, -474, 'dahab', 3.2, 2.95], [-150, -441.5, 'jawda', 3.6, 3.0], [-181, -313.6, 'darna', 2.6, 2.9], [-24, -402, 'epices', 5, 3.1], [-228, -330, 'bouabid', 5.4, 3.1], [-245, -345, 'miloud', 3.4, 3.0]
];
const S = { cells: null, x: -150, z: -420, cv: null, c: null, at: 0, tex: null, mesh: null, dirty: false, vis: false };
export const sheet = S;
const Q = new Map();                                    // key -> its quads, kept from when the building was made

// ---- drawing helpers
const FT = '"Barlow Condensed", Cairo, Arial, sans-serif';
function txt(c, s, x, y, size, col, w, weight) { c.font = (weight || 800) + ' ' + size + 'px ' + FT; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, w); }
function board(c, w, h, bg, ink, big, small, edge) { c.fillStyle = bg; c.fillRect(0, 0, w, h); if (edge) { c.strokeStyle = edge; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); } txt(c, big, w / 2, small ? h * 0.36 : h * 0.53, small ? h * 0.52 : h * 0.68, ink, w * 0.93); if (small) txt(c, small, w / 2, h * 0.79, h * 0.33, ink, w * 0.93, 700); }
function lozenge(c, x, y, a, h) { c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + a, y); c.lineTo(x, y + h); c.lineTo(x - a, y); c.closePath(); }
function arch(c, x, y, w, h) { const r = w / 2; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r, y - h + r * 1.2); c.quadraticCurveTo(x - r, y - h + r * 0.2, x, y - h); c.quadraticCurveTo(x + r, y - h + r * 0.2, x + r, y - h + r * 1.2); c.lineTo(x + r, y); c.closePath(); }
function star(c, x, y, r, n) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i & 1 ? r * 0.62 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
// carved stone: a net of small lozenges, light and dark sides
function carve(c, x, y, w, h, st, lo, hi) { for (let j = 0; j * st < h + st; j++) for (let i = 0; i * st < w + st; i++) { const px = x + i * st + (j & 1 ? st / 2 : 0), py = y + j * st * 0.8; if (px > x + w - 1 || py > y + h - 1) continue; lozenge(c, px, py, st * 0.42, st * 0.46); c.fillStyle = lo; c.fill(); lozenge(c, px, py + 1, st * 0.2, st * 0.22); c.fillStyle = hi; c.fill(); } }

const CELLS = [
    // the minaret's four sides: a red frame, bands of small arches, two great lozenges filled with grey and white tiles
    ['minaret', 192, 496, (c, w, h) => {
        c.fillStyle = '#b4544c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8d3a36'; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14);
        const band = (y) => { c.fillStyle = '#e6ddd0'; c.fillRect(18, y, w - 36, 52); for (let i = 0; i < 5; i++) { arch(c, 34 + i * 31, y + 48, 21, 40); c.fillStyle = i & 1 ? '#8d3a36' : '#5b6d70'; c.fill(); } };
        band(18); band(h - 74);
        for (const y0 of [84, 254]) {
            c.fillStyle = '#d9cfc2'; c.fillRect(18, y0, w - 36, 158); c.save(); c.beginPath(); c.rect(18, y0, w - 36, 158); c.clip();
            for (let j = 0; j < 14; j++) for (let i = 0; i < 13; i++) { lozenge(c, 18 + i * 13 + (j & 1 ? 6.5 : 0), y0 + j * 12.2, 5.4, 5.6); c.fillStyle = (i + j) % 3 ? '#77807f' : '#a34a44'; c.fill(); }
            lozenge(c, w / 2, y0 + 79, 66, 76); c.fillStyle = '#b4544c'; c.fill(); lozenge(c, w / 2, y0 + 79, 54, 62); c.fillStyle = '#efe8dc'; c.fill(); lozenge(c, w / 2, y0 + 79, 42, 48); c.fillStyle = '#3f4d50'; c.fill();
            lozenge(c, w / 2, y0 + 79, 28, 32); c.fillStyle = '#efe8dc'; c.fill(); lozenge(c, w / 2, y0 + 79, 14, 17); c.fillStyle = '#b4544c'; c.fill(); c.restore();
        }
    }],
    // the clock tower's front over its door: carved stone, a gallery of little columns, the round dial in gold
    ['clock', 288, 296, (c, w, h) => {
        c.fillStyle = '#c39c66'; c.fillRect(0, 0, w, h); carve(c, 0, 0, w, h, 15, '#9a7443', '#d8b684'); c.fillStyle = '#c9a36d'; c.fillRect(34, 0, w - 68, h); carve(c, 40, 88, w - 80, h - 92, 12, '#a47d4b', '#dcbc8c');
        c.fillStyle = '#7a5630'; c.fillRect(44, 8, w - 88, 74); for (let i = 0; i < 6; i++) { arch(c, 66 + i * 31.4, 80, 23, 66); c.fillStyle = '#4c3520'; c.fill(); c.strokeStyle = '#e0c090'; c.lineWidth = 3; c.stroke(); }
        const x = w / 2, y = 186; c.fillStyle = '#c9a36d'; c.beginPath(); c.arc(x, y, 74, 0, 7); c.fill(); c.strokeStyle = '#e8c65a'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, 64, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 50, 0, 7); c.stroke();
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.save(); c.translate(x + Math.sin(a) * 56, y - Math.cos(a) * 56); c.rotate(a); c.fillStyle = '#e8c65a'; c.fillRect(-2, -6, 4, 12); c.restore(); }
        c.strokeStyle = '#33261a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 22, y - 22); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y + 34); c.stroke();
    }],
    ['frieze', 384, 56, (c, w, h) => { c.fillStyle = '#efeadf'; c.fillRect(0, 0, w, h); c.fillStyle = '#d3cab8'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); for (let i = 0; i < 16; i++) { star(c, 12 + i * 24, h / 2, 15, 8); c.fillStyle = i & 1 ? '#cfc4ae' : '#bfb298'; c.fill(); star(c, 12 + i * 24, h / 2, 7, 8); c.fillStyle = '#f7f4ec'; c.fill(); } }],
    ['rose', 88, 88, (c, w, h) => { c.fillStyle = '#f2efe8'; c.fillRect(0, 0, w, h); for (const [r, n, k] of [[42, 16, '#cdc3b0'], [32, 12, '#efe9dc'], [25, 10, '#bcae94'], [14, 8, '#f6f2ea'], [7, 6, '#b3a384']]) { star(c, 44, 44, r, n); c.fillStyle = k; c.fill(); } }],
    // Cinema Rif: the big panel's front (red frames, the pierced screen, the name in both languages) and what hangs below
    ['cinema', 296, 372, (c, w, h) => {
        c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3332f'; for (const x of [8, 22, w - 28, w - 14]) c.fillRect(x, 24, 7, h - 40);
        c.fillStyle = '#b3332f'; c.fillRect(50, 34, w - 100, h - 56); c.fillStyle = '#e9e6dc'; c.fillRect(58, 42, w - 116, h - 72); c.fillStyle = '#7d8f8a'; c.fillRect(66, 50, w - 132, h - 88);
        c.fillStyle = '#eceae2'; for (let x = 66; x <= w - 66; x += 16) c.fillRect(x - 2, 50, 5, h - 88); for (let y = 50; y <= h - 38; y += 16) c.fillRect(66, y - 2, w - 132, 5); for (let y = 58; y < h - 46; y += 16) for (let x = 74; x < w - 70; x += 16) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
        c.fillStyle = '#b3332f'; c.fillRect(34, 26, w - 68, 58); c.fillStyle = '#ffd98a'; c.fillRect(39, 31, w - 78, 48); txt(c, 'CINEMA RIF', w / 2, 57, 47, '#a92a26', w - 90);
        c.fillStyle = '#b3332f'; c.fillRect(34, 172, w - 68, 74); c.fillStyle = '#ffd98a'; c.fillRect(39, 177, w - 78, 64); txt(c, 'سينما الريف', w / 2, 208, 50, '#a92a26', w - 96);
    }],
    ['marquee', 400, 44, (c, w, h) => { c.fillStyle = '#fdfaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9c5b8'; for (const y of [14, 29]) c.fillRect(0, y, w, 1); txt(c, 'CINEMATHEQUE DE TANGER   ·   سينما الريف', w / 2, h / 2 + 1, 25, '#1d1c1a', w - 14, 700); }],
    ['poster1', 72, 104, (c, w, h) => { c.fillStyle = '#e8a33c'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3362c'; c.beginPath(); c.arc(36, 44, 24, 0, 7); c.fill(); c.fillStyle = '#1f2b3a'; c.beginPath(); c.moveTo(0, 76); c.lineTo(20, 52); c.lineTo(38, 70); c.lineTo(56, 48); c.lineTo(72, 68); c.lineTo(72, 104); c.lineTo(0, 104); c.fill(); c.fillStyle = '#f6ead0'; c.fillRect(10, 86, 52, 6); c.fillRect(20, 95, 32, 3); }],
    ['poster2', 72, 104, (c, w, h) => { c.fillStyle = '#173a52'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9dcc0'; for (let i = 0; i < 6; i++) c.fillRect(8 + i * 10, 14 + i * 7, 5, 62 - i * 8); c.fillStyle = '#d9563a'; c.beginPath(); c.arc(52, 26, 11, 0, 7); c.fill(); c.fillStyle = '#e9dcc0'; c.fillRect(8, 86, 56, 7); c.fillRect(8, 97, 30, 3); }],
    // the Mendoubia's windows: a pointed arch behind an iron grille, a frame of blue and green tiles
    ['grille', 96, 144, (c, w, h) => {
        c.fillStyle = '#e9ece8'; c.fillRect(0, 0, w, h); for (let y = 3; y < h; y += 9) for (let x = 3; x < w; x += 9) { c.fillStyle = ['#3e7f86', '#8fb0ac', '#2f5e74', '#6f9a94'][(x * 7 + y * 3) % 4]; c.fillRect(x, y, 7, 7); }
        c.fillStyle = '#f7f6f1'; c.fillRect(13, 13, w - 26, h - 22); arch(c, w / 2, h - 12, 62, 112); c.fillStyle = '#58191c'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#8d6a66'; c.lineWidth = 1.3; for (let i = -12; i < 20; i++) { c.beginPath(); c.moveTo(i * 10, 0); c.lineTo(i * 10 + h, h); c.moveTo(i * 10 + h, 0); c.lineTo(i * 10, h); c.stroke(); } c.restore();
    }],
    ['sebka', 96, 128, (c, w, h) => { c.fillStyle = '#ecebe5'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f9088'; for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) { lozenge(c, 6 + i * 13 + (j & 1 ? 6.5 : 0), 8 + j * 11.4, 4.2, 5); c.fill(); } c.strokeStyle = '#f7f6f2'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); }],
    ['lancets', 128, 72, (c, w, h) => { c.fillStyle = '#f1f0ea'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { arch(c, 20 + i * 29.3, h - 8, 22, 56); c.fillStyle = '#d6d4cb'; c.fill(); arch(c, 20 + i * 29.3, h - 8, 11, 34); c.fillStyle = '#5c5d58'; c.fill(); } }],
    ['zellige', 128, 128, (c, w, h) => { c.fillStyle = '#e8ebe4'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { star(c, 16 + i * 32, 16 + j * 32, 15, 8); c.fillStyle = (i + j) & 1 ? '#2f6f8c' : '#2f7d5c'; c.fill(); star(c, 16 + i * 32, 16 + j * 32, 7, 8); c.fillStyle = '#efe9d6'; c.fill(); lozenge(c, i * 32, j * 32, 6, 6); c.fillStyle = '#b9793a'; c.fill(); } }],
    // the shops' signs
    ['caferif', 288, 56, (c, w, h) => board(c, w, h, '#f4efe2', '#a92a26', 'CAFÉ RIF', 'مقهى الريف', '#a92a26')],
    ['moderne', 304, 56, (c, w, h) => { board(c, w, h, '#f7faf7', '#12714a', 'PHARMACIE MODERNE', 'صيدلية العصرية', '#12714a'); c.fillStyle = '#1aa05f'; for (const x of [22, w - 22]) { c.fillRect(x - 4, h / 2 - 13, 8, 26); c.fillRect(x - 13, h / 2 - 4, 26, 8); } }],
    ['saham', 232, 56, (c, w, h) => board(c, w, h, '#24463c', '#f2f5ee', 'SAHAM BANK', 'سهام بنك')], ['gourmet', 304, 52, (c, w, h) => board(c, w, h, '#26231f', '#efe2c4', 'ART & GOURMET', 'مطعم - مقهى')],
    ['mustafa', 272, 52, (c, w, h) => board(c, w, h, '#1f5a86', '#ffffff', 'CHEZ MUSTAFA', 'عند مصطفى')], ['charaf', 232, 52, (c, w, h) => board(c, w, h, '#6e2424', '#f5e7c9', 'CAFÉ CHARAF', 'مقهى الشرف')],
    ['hariri', 232, 52, (c, w, h) => board(c, w, h, '#efe7d6', '#5a3a22', 'HARIRI PERFUMES', 'عطور الحريري', '#b08b4f')], ['dahab', 208, 52, (c, w, h) => board(c, w, h, '#3b2a1c', '#e9c46a', 'CAFÉ DAHAB', 'مقهى الذهب')],
    ['jawda', 232, 52, (c, w, h) => board(c, w, h, '#f3f7e8', '#3c7a2a', 'JAWDA FRUITS', 'فواكه الجودة', '#d9822b')], ['darna', 168, 52, (c, w, h) => board(c, w, h, '#f5f1e6', '#1f5f7a', 'DARNA', 'دارنا', '#1f5f7a')],
    ['epices', 304, 52, (c, w, h) => board(c, w, h, '#8c4a1e', '#fbe7bd', 'MARCHÉ AUX ÉPICES', 'سوق التوابل')], ['bouabid', 320, 52, (c, w, h) => board(c, w, h, '#1d6b49', '#ffffff', 'MARCHÉ SIDI BOUABID', 'سوق سيدي بوعبيد')],
    ['miloud', 216, 52, (c, w, h) => board(c, w, h, '#e9e2cf', '#7a2d22', '3AND MILOUD', 'عند ميلود - بيصارة', '#7a2d22')]
];
const N = 1024, UV = {};
// where each cell lies on the canvas: rows filled from the tallest down
function layout() {
    if (S.cells) return; S.cells = CELLS.slice().sort((a, b) => b[2] - a[2]);
    const rows = []; let y = 0;
    for (const q of S.cells) {
        const w = q[1] + 4, h = q[2] + 4; let r = rows.find(e => e.x + w <= N && h <= e.h);
        if (!r) { r = { x: 0, y, h, sub: 0 }; y += h; rows.push(r); }
        UV[q[0]] = [r.x + 2, r.y + 2, q[1], q[2]]; r.x += w;
    }
    S.high = y;
}
// the quads of a building or landmark (kept under its key: made again with its tile, the same)
export function quadsOf(key) { let l = Q.get(key); if (!l) Q.set(key, l = []); else l.length = 0; S.dirty = true; return l; }
// a cell on the wall F: from s0 to s1 along it, h0 to h1 up, d before it; glow 0..1 = how much it shines at night
export function put(list, cell, F, s0, s1, h0, h1, d, glow) { list.push({ cell, ax: F.ax + F.tx * s0 + F.nx * d, az: F.az + F.tz * s0 + F.nz * d, bx: F.ax + F.tx * s1 + F.nx * d, bz: F.az + F.tz * s1 + F.nz * d, h0, h1, nx: F.nx, nz: F.nz, glow: glow || 0 }); }
// the real shops of this side of a house
export function signsOn(lot, F, y) {
    if (lot.x0 > 10 || lot.x1 < -320 || lot.z0 > -290 || lot.z1 < -600) return;
    for (const q of SHOPS) {
        const s = (q[0] - F.ax) * F.tx + (q[1] - F.az) * F.tz, d = (q[0] - F.ax) * F.nx + (q[1] - F.az) * F.nz; if (d > 1.5 || d < -9 || s < 0 || s > F.w || F.w < 2) continue;
        const old = Q.get(q[2]); if (old && old.length && Math.abs(old.d) <= Math.abs(d) - 0.01) continue;                 // (the nearest side wins)
        const w = Math.min(q[3], F.w - 0.3), l = quadsOf(q[2]), m = Math.max(w / 2 + 0.1, Math.min(F.w - w / 2 - 0.1, s)); l.d = d; const h = w * UVH(q[2]);
        put(l, q[2], F, m - w / 2, m + w / 2, y + q[4], y + q[4] + h, 0.2, 0.8);
    }
}
const UVH = (id) => { layout(); return UV[id][3] / UV[id][2]; };

// twice a second: near the place its sheet is painted (two cells a call), then sent to the chip, then its quads; far from it all is given back
export const sheetBusy = () => Q.size > 0 && S.near && (!S.tex || S.dirty);           // (under a loading screen: painted at once, before he sees the place)
export function sheetStep(ex, ez, ms) {
    const d = Math.max(Math.abs(ex - S.x), Math.abs(ez - S.z));
    S.near = d < 460; if (d > 620) { if (S.tex) { gl.deleteTexture(S.tex); S.tex = null; } if (S.mesh) { freeMesh(S.mesh); S.mesh = null; } S.cv = S.c = null; S.at = 0; S.dirty = true; return; }
    if (d > 460 || !Q.size) return;
    layout();
    if (!S.tex) {
        if (!S.cv) { S.cv = document.createElement('canvas'); S.cv.width = N; S.cv.height = N; S.c = S.cv.getContext('2d'); S.at = 0; return; }
        const t0 = performance.now();
        while (S.at < S.cells.length && performance.now() - t0 < (ms || 3)) { const q = S.cells[S.at++], u = UV[q[0]], c = S.c; c.save(); c.translate(u[0], u[1]); c.beginPath(); c.rect(-1, -1, u[2] + 2, u[3] + 2); c.clip(); q[3](c, u[2], u[3]); c.restore(); }
        if (S.at < S.cells.length) return;
        S.tex = canvasTexture(S.cv, false); S.cv = S.c = null; return;
    }
    if (!S.dirty) return; S.dirty = false;
    const b = new Builder(512);
    for (const l of Q.values()) for (const q of l) {
        const u = UV[q.cell]; if (!u) continue;
        const x0 = u[0] / N, x1 = (u[0] + u[2]) / N, y0 = u[1] / N, y1 = (u[1] + u[3]) / N, g = q.glow * 255 | 0;           // (seen from outside, +s runs to the left: the picture's left edge is at s1)
        const i0 = b.v(q.ax, q.h0, q.az, q.nx, 0, q.nz, x1, y1, g, 0, 0, 255, 0, K.paint, 0, 0), i1 = b.v(q.bx, q.h0, q.bz, q.nx, 0, q.nz, x0, y1, g, 0, 0, 255, 0, K.paint, 0, 0);
        const i2 = b.v(q.bx, q.h1, q.bz, q.nx, 0, q.nz, x0, y0, g, 0, 0, 255, 0, K.paint, 0, 0), i3 = b.v(q.ax, q.h1, q.az, q.nx, 0, q.nz, x1, y0, g, 0, 0, 255, 0, K.paint, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
    if (S.mesh) freeMesh(S.mesh); S.mesh = mesh(b);
}
