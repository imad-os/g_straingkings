// (step 8 of docs/XBOX_TV_PLAN.md, group 3) The railway station Tanger Ville, its square, the Hilton and Tanger City Mall, shaped from photos (Wikimedia Commons;
// looked at, nothing copied) on the real outlines (OpenStreetMap): the old house with its two towers of carved stone and its curved porch, the new hall under a
// great white roof that rises to the corner, the hotel's hollow front of blue glass. Real names from OpenStreetMap, drawn by us.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, winwall, roof } from '../facade.js';
import { face, at, boxOn, hipRoof } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, carve, star } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, RTILE, line, block, disc, around, strut, panes, funnelLamp, bed, strips, cloth } from '../placekit.js';

const TX = 0.862, TZ = -0.507, NX = TZ, NZ = -TX, OX = 2278.6, OZ = 1002.4;          // the station's frame: s along its front (to the left of who stands before it), d out into the square
const Q = (s, d) => [OX + TX * s + NX * d, OZ + TZ * s + NZ * d];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const SHOPS = [[2571, 925, 'ibis', 7, 24.5], [2546, 830, 'tulip', 8, 5], [2560, 826, 'tulip', 8, 5], [2240, 806, 'garden', 13, 4.6], [2323, 1034, 'pharm', 5, 3.2]];
const stone = (c, w, h, bg, ink) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); carve(c, 3, 3, w - 6, h - 6, 11, ink, bg); };
const CELLS = [
    B('ibis', 200, '#c8252c', '#ffffff', 'ibis', ''), B('tulip', 240, '#1d2b4c', '#e9d9a8', 'royal tulip', ''), B('garden', 330, '#f2f1ec', '#2a5a3a', 'Hilton Garden Inn', ''), B('pharm', 230, '#1f7a46', '#ffffff', 'PHARMACIE DE LA GARE', 'صيدلية محطة القطار'),
    // the station: carved stone in the towers, their long strip down to the ground, the clock, its name
    ['lat', 150, 230, (c, w, h) => {
        c.fillStyle = '#8f8a78'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9d2bc'; c.lineWidth = 3; const st = 37;
        for (let j = 0; j * st < h + st; j++) for (let i = 0; i * st < w + st; i++) { star(c, i * st, j * st, 17, 8); c.stroke(); star(c, i * st, j * st, 7, 8); c.stroke(); c.beginPath(); c.moveTo(i * st + 17, j * st); c.lineTo(i * st + st - 17, j * st); c.moveTo(i * st, j * st + 17); c.lineTo(i * st, j * st + st - 17); c.stroke(); }
        c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    }],
    ['strip', 40, 330, (c, w, h) => { stone(c, w, h, '#7d7564', '#cfc6ac'); c.strokeStyle = '#d9d2bc'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); }],
    ['bands', 40, 90, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i & 1 ? '#c9a888' : '#6d3a2c'; c.fillRect(0, i * h / 6, w, h / 6 + 1); } }],
    ['clock', 100, 100, (c) => {
        c.clearRect(0, 0, 100, 100); c.beginPath(); c.arc(50, 50, 48, 0, 7); c.fillStyle = '#6e6a5e'; c.fill(); c.beginPath(); c.arc(50, 50, 44, 0, 7); c.fillStyle = '#f2efe4'; c.fill(); c.strokeStyle = '#4a4640'; c.lineWidth = 3;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34); c.lineTo(50 + Math.cos(a) * 41, 50 + Math.sin(a) * 41); c.stroke(); } star(c, 50, 50, 22, 8); c.fillStyle = '#b9b19a'; c.fill(); c.lineWidth = 4; c.beginPath(); c.moveTo(50, 50); c.lineTo(66, 34); c.moveTo(50, 50); c.lineTo(36, 26); c.stroke();
    }],
    ['name', 520, 40, (c, w, h) => { c.fillStyle = '#f1eee6'; c.fillRect(0, 0, w, h); txt(c, 'GARE TANGER VILLE', w * 0.26, h / 2 + 2, 27, '#4c463e', w * 0.47, 700); txt(c, 'محطة طنجة المدينة', w * 0.76, h / 2 + 1, 29, '#4c463e', w * 0.42, 700); }],
    ['name2', 330, 110, (c, w, h) => { c.fillStyle = '#c9a36a'; c.fillRect(0, 0, w, h); txt(c, 'محطة طنجة المدينة', w / 2, h * 0.3, 40, '#3a332b', w * 0.94, 700); txt(c, 'GARE TANGER VILLE', w / 2, h * 0.76, 34, '#3a332b', w * 0.94, 700); }],
    ['hilton', 240, 70, (c, w, h) => { c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h); c.font = '600 66px Georgia, serif'; c.fillStyle = '#7b8088'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Hilton', w / 2, h / 2 + 4, w - 10); }],
    ['mall', 400, 60, (c, w, h) => { c.fillStyle = '#efede7'; c.fillRect(0, 0, w, h); txt(c, 'TANGER CITY MALL', w / 2, h / 2 + 2, 40, '#b8283a', w * 0.95, 800); }]
];
const SH = newSheet({ x: 2330, z: 930, near: 420, cells: CELLS, shops: SHOPS, box: [2170, 700, 2620, 1100] });
const PALE = [240, 238, 232], GLASSY = [120, 168, 176], BLUE = [70, 124, 196], TAN = [201, 163, 106], STEEL = [226, 230, 232];
// the walls nobody looks at: windows drawn by the shader; skip(f) = this side is drawn otherwise
const rest = (b, lot, H, g, col, code, n, ex, skip) => { for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3 && !(skip && skip(f))) winwall(b, f, H, g, f.w > 5 ? n : 0, col, 230, L.plaster, code, ex || 0); } };

// ---- 50 the old station: two towers under flat eaves and little red roofs, between them glass behind carved stone with the clock, the curved porch
function station(b, bA, lot, lod, g) {
    const F = line(OX, OZ, TX, TZ, 36.5, g), H = g + 9.4, T = g + 15.4, l = quadsOf(SH, 'gare'), M = 15.3;
    rest(b, lot, H, g, PALE, 6, 2, 0, f => f.nx * NX + f.nz * NZ > 0.9); wall(b, F, 0, F.w, g - 1.5, H, 0, PALE, 242, L.plaster, 0, 0, 0); roof(b, lot, rng(50), lot.p, H, H - 0.1, PALE, 1, true);
    boxOn(b, F, -0.3, 36.8, H - 0.3, H + 0.05, 0, 0.9, WHITE, L.plaster); block(b, ...Q(M, -8), TX, TZ, 8.3, 7.9, H - 0.2, g + 12.2, PALE, L.plaster);      // (between the towers a floor higher)
    for (const c of [3.7, 26.9]) {
        const q = Q(c, -2.2), S = around(q[0], q[1], TX, TZ, 3.5, 3.5, g); block(b, q[0], q[1], TX, TZ, 3.5, 3.5, g - 1, T, WHITE, L.plaster); block(b, q[0], q[1], TX, TZ, 4.9, 4.9, T, T + 0.4, WHITE, L.plaster);
        face(b, ...[[-4.9, -4.9], [4.9, -4.9], [4.9, 4.9], [-4.9, 4.9]].map(p => [q[0] + TX * p[0] - TZ * p[1], T, q[1] + TZ * p[0] + TX * p[1]]), 0, -1, 0, [222, 218, 208], 170, L.plaster, 0); hipRoof(b, q[0], q[1], TX, TZ, 2.5, 2.5, 0.25, T + 0.42, 1.35, RTILE, WHITE);
        for (const i of [0, 1, 3]) { put(l, 'lat', S[i], 1.6, 5.4, T - 5.3, T - 0.5, 0.04, 0.16); if (i !== 1 || c > 20) put(l, 'strip', S[i], 3.05, 3.95, g + 2.6, T - 5.4, 0.04, 0.1); put(l, 'bands', S[i], 0, 7, g, g + 2.5, 0.03, 0); }
    }
    // the middle: glass, four pillars of carved stone before it, the clock, the name over it
    const N = line(OX + NX * 0.4, OZ + NZ * 0.4, TX, TZ, 36.5, g); wall(b, F, 7, 23.6, g + 10.5, g + 12.2, 0.75, WHITE, 240, L.plaster, 0, 0, 0); flat(b, F, 7, 23.6, 0, 0.75, g + 10.5, false, WHITE, 160, L.plaster, 0); flat(b, F, 7, 23.6, -0.2, 0.75, g + 12.2, true, WHITE, 240, L.plaster, 0);
    put(l, 'name', F, 8, 22.6, g + 10.8, g + 11.95, 0.79, 0.75); put(l, 'bands', F, 30.6, 36.4, g, g + 2.5, 0.03, 0); if (lod) { winwall(b, line(OX + TX * 7.2 + NX * 0.1, OZ + TZ * 7.2 + NZ * 0.1, TX, TZ, 16.2, g + 5.2), g + 10.5, g, 5, GLASSY, 235, L.plaster, 255, 0); return; }
    panes(b, F, 7.2, 23.4, g + 5.1, g + 10.5, g + 10.5, 0.08, GLASSY, 1.35, 1.8, 3); for (const s of [8.4, 12.2, 18.4, 22.2]) put(l, 'strip', N, s - 0.75, s + 0.75, g + 5.1, g + 10.45, 0, 0.2); disc(b, N, M, g + 8.2, 1.35, 0.02, [96, 92, 82], 18); put(l, 'clock', N, M - 1.15, M + 1.15, g + 7.05, g + 9.35, 0.05, 0.9);
    // the porch: a white slab that bows out into the square, dark doors under it
    const n = 12, P = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; P.push([M + u * 10.4, 1.3 + 5.6 * Math.sqrt(1 - u * u * 0.92) - 1.55]); }
    for (let i = 0; i < n; i++) {
        const [s0, d0] = P[i], [s1, d1] = P[i + 1], h0 = g + 4.0, h1 = g + 5.05, nx = TX * (d0 - d1) + NX * (s1 - s0), nz = TZ * (d0 - d1) + NZ * (s1 - s0);
        face(b, at(F, s0, h0, d0), at(F, s1, h0, d1), at(F, s1, h1, d1), at(F, s0, h1, d0), nx, 0, nz, WHITE, 242, L.plaster, 0); face(b, at(F, s0, h1 - 0.42, d0 + 0.03), at(F, s1, h1 - 0.42, d1 + 0.03), at(F, s1, h1 - 0.14, d1 + 0.03), at(F, s0, h1 - 0.14, d0 + 0.03), nx, 0, nz, [122, 100, 78], 235, L.plaster, 0);
        face(b, at(F, s0, h1, 0), at(F, s1, h1, 0), at(F, s1, h1, d1), at(F, s0, h1, d0), 0, 1, 0, WHITE, 240, L.plaster, 0); face(b, at(F, s0, h0, 0), at(F, s1, h0, 0), at(F, s1, h0, d1), at(F, s0, h0, d0), 0, -1, 0, [232, 228, 220], 150, L.plaster, 0);
    }
    for (const s of [P[0][0], P[n][0]]) side(b, F, s, g + 4.0, g + 5.05, 0, P[0][1], s < M ? -1 : 1, WHITE, 215, L.plaster, 0);
    wall(b, F, 7.2, 23.4, g + 0.05, g + 4.0, 0.03, [64, 60, 56], 200, L.plaster, 0, 0, 0); for (let k = 0; k < 5; k++) wall(b, F, 8 + k * 3, 10.7 + k * 3, g + 0.1, g + 3.4, 0.06, [60, 60, 62], 235, 0, K.glass, 150 + k * 9, 0.4, 1);
    // the wing to the left: a strip of windows upstairs, a plant or two on its terrace
    panes(b, F, 31.2, 36, g + 5.9, g + 8.2, g + 8.2, 0.05, [90, 104, 108], 1.6, 2.3, 9); boxOn(b, F, 30.5, 36.6, g + 4.1, g + 4.8, 0, 0.5, WHITE, L.plaster); wall(b, F, 31.4, 36, g + 0.4, g + 3.4, 0.06, [60, 62, 66], 235, 0, K.glass, 214, 0.4, 1);
    { const p = Q(M, -0.4); tube(b, p[0], g + 12.1, p[1], p[0], g + 16.8, p[1], 0.05, 0.035, 5, [226, 226, 222], 225, 245, K.paint); cloth(b, p[0], g + 16.7, p[1], TX, TZ, 2.4, 1.6, [193, 39, 45], [0, 98, 51]); }
}
// ---- 51 the new hall: glass behind a net of white bars, the block of tan stone with the name, over all of it the white roof on round columns, highest at its free corner
const S0 = -58.9;                                                                    // (its right end, in the old house's frame)
const roofAt = (s, d) => { const u = (s - S0 + 7) / 67, v = (8 - d) / 56, q = Math.min(1, Math.max(0, u)), e = Math.min(1, Math.max(0, v)); return 18.4 + (10.6 - 18.4) * q + ((13.4 - 18.4) * (1 - q) + (10.6 - 10.6) * q) * e; };
function hall(b, bA, lot, lod, g) {
    const F = line(OX, OZ, TX, TZ, 1, g), W = WHITE, U = [222, 224, 226], l = quadsOf(SH, 'hall'), a0 = S0 - 7, a1 = 1, A = 8, D = -48;
    rest(b, lot, g + 9.5, g, PALE, 6, 0, 0, f => f.nx * NX + f.nz * NZ > 0.9);
    // the roof: 6 x 4 pieces, its thick white edge
    const P = (s, d, k) => at(F, s, g + roofAt(s, d) + (k ? 1.15 : 0), d), ns = lod ? 4 : 8, nd = lod ? 3 : 5;
    for (let i = 0; i < ns; i++) for (let j = 0; j < nd; j++) { const s = a0 + (a1 - a0) * i / ns, e = a0 + (a1 - a0) * (i + 1) / ns, d = A + (D - A) * j / nd, f = A + (D - A) * (j + 1) / nd; face(b, P(s, d, 1), P(e, d, 1), P(e, f, 1), P(s, f, 1), 0, 1, 0, [236, 238, 238], 242, L.paving, 0, 0.12); face(b, P(s, d), P(e, d), P(e, f), P(s, f), 0, -1, 0, U, 200, L.plaster, 0); }
    for (let i = 0; i < ns; i++) { const s = a0 + (a1 - a0) * i / ns, e = a0 + (a1 - a0) * (i + 1) / ns; face(b, P(s, A), P(e, A), P(e, A, 1), P(s, A, 1), NX, 0, NZ, W, 245, L.plaster, 0); face(b, P(s, D), P(e, D), P(e, D, 1), P(s, D, 1), -NX, 0, -NZ, W, 225, L.plaster, 0); }
    for (let j = 0; j < nd; j++) { const d = A + (D - A) * j / nd, f = A + (D - A) * (j + 1) / nd; face(b, P(a0, d), P(a0, f), P(a0, f, 1), P(a0, d, 1), -TX, 0, -TZ, W, 235, L.plaster, 0); face(b, P(a1, d), P(a1, f), P(a1, f, 1), P(a1, d, 1), TX, 0, TZ, W, 235, L.plaster, 0); }
    // the block of tan stone at the corner, on round the side
    const X0 = S0 - 0.05, X1 = S0 + 17, h = g + 5.9; for (const [s, e] of [[X0, X1]]) { wall(b, F, s, e, g - 1, h, 3, TAN, 236, L.plaster, 0, 0, 0); flat(b, F, s, e, -6, 3, h, true, [190, 172, 140], 236, L.paving, 0); side(b, F, s, g - 1, h, 0, 3, -1, TAN, 215, L.plaster, 0); side(b, F, e, g - 1, h, 0, 3, 1, TAN, 215, L.plaster, 0); }
    put(l, 'name2', F, S0 + 4.2, S0 + 14.2, g + 2.7, g + 5.4, 3.05, 0.5); side(b, F, S0 - 0.12, g - 1, h, -44.4, 0, -1, TAN, 228, L.plaster, 0);
    const n = 8, w = (0 - X1) / n, C = [GLASSY[0], GLASSY[1], GLASSY[2]];
    if (lod) { for (let i = 0; i < 4; i++) { const s = S0 + 58.9 / 4 * i; winwall(b, line(...Q(s, 0.03), TX, TZ, 58.9 / 4, g + 1), g + roofAt(s + 14, 0) + 0.2, g, 9, GLASSY, 230, L.plaster, 255, 0); } return; }
    for (let i = 0; i < n; i++) { const s = X1 + w * i, e = s + w; panes(b, F, s, e, g + 3.3, g + roofAt(s, 0), g + roofAt(e, 0), 0.03, C, 1.5, 1.7, 40 + i * 5); wall(b, F, s + 0.12, e - 0.12, g + 0.05, g + 3.2, 0.04, [70, 74, 76], 240, 0, K.glass, 214 + i * 2, 0.4, 1); wall(b, F, s, e, g + 3.15, g + 3.4, 0.09, STEEL, 240, 0, K.paint, 0, 0, 0); }
    for (let i = 0; i < 4; i++) { const s = X0 + (X1 - X0) * i / 4, e = s + (X1 - X0) / 4; panes(b, F, s, e, h - 0.1, g + roofAt(s, 0), g + roofAt(e, 0), 0.03, C, 1.5, 1.7, 90 + i * 5); }
    // the net of bars, cut where the roof comes down
    const bar = (s, y, e, z) => { const top = (q) => g + roofAt(q, 0) - 0.1; if (y > top(s)) return; let k = 1; for (; k > 0.1 && y + (z - y) * k > top(s + (e - s) * k); k -= 0.05); strut(b, F, s, y, s + (e - s) * k, y + (z - y) * k, 0.15, 0.14, [240, 242, 242], 0, K.paint); };
    for (let i = 0; i < n * 2; i++) for (let r = 0; r < 3; r++) { const q = w / 2, s = X1 + q * i, y = g + 3.4 + r * 4.6; bar(s, y, s + q, y + 4.6); bar(s + q, y, s, y + 4.6); }
    // round columns, the lights let into the roof
    for (const c of COLS) { const p = Q(c[0], c[1]), T = g + roofAt(c[0], c[1]); tube(b, p[0], g - 0.3, p[1], p[0], T + 0.1, p[1], 0.42, 0.42, 12, W, 195, 240, K.tex); }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const s = a0 + 6 + i * 8.4 + j * 3.6, d = 5.2 - j * 4.4, r = 1.0, y = (a, c) => g + roofAt(a, c) - 0.04; if (d < 0.6) continue; face(b, at(F, s - r, y(s - r, d), d), at(F, s, y(s, d - r), d - r), at(F, s + r, y(s + r, d), d), at(F, s, y(s, d + r), d + r), 0, -1, 0, [226, 236, 246], 255, 0, K.light); }
}
const COLS = [[S0 - 3, 5.2], [S0 + 11, 5.2], [S0 + 25, 4.6], [S0 + 39, 4.6], [S0 + 52, 4.6], [S0 - 3.4, -8], [S0 - 3.4, -21], [S0 - 3.4, -34]];

// ---- 52 the Hilton: the hollow front of blue glass, white bands to its left, a white slab to its right, the white crown with the name
const HC = (() => { const P = [[2341.3, 888.8], [2314.3, 887.4], [2301.2, 874.3], [2281.6, 858.1], [2253.5, 848.8]], o = []; for (let i = 1; i < 3; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = i === 1 ? [2321, 900] : P[i - 1], p = P[i], q = P[i + 1], z = P[i + 2]; o.push([0, 1].map(j => 0.5 * (2 * p[j] + (q[j] - a[j]) * t + (2 * a[j] - 5 * p[j] + 4 * q[j] - z[j]) * t * t + (3 * p[j] - a[j] - 3 * q[j] + z[j]) * t * t * t))); } o.push(P[3]); return o; })();
function hilton(b, bA, lot, lod, g) {
    const y0 = g + 13.2, y1 = g + 53, top = g + 61, W = [240, 239, 234], n = 13, l = quadsOf(SH, 'hilton'), fr = []; for (let i = 0; i < HC.length - 1; i++) { const p = HC[i], q = HC[i + 1], w = Math.hypot(q[0] - p[0], q[1] - p[1]); fr.push(line(p[0], p[1], (q[0] - p[0]) / w, (q[1] - p[1]) / w, w, g)); }
    const hollow = f => f.nx * -0.7 + f.nz * 0.7 > 0.85 && f.w < 27 && f.az > 857.9 && f.bz > 857.9 && f.ax < 2315;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3 || hollow(f)) continue;
        if (f.ax < 2282 && f.bx < 2255 && f.nz > 0.5) {                               // the left part: blue bands of windows between white ones
            wall(b, f, 0, f.w, lot.y, y0, 0, W, 235, L.plaster, 0, 0, 0); winwall(b, line(f.ax, f.az, f.tx, f.tz, f.w, y0), y1, y0 - 4.3, 20, BLUE, 240, L.plaster, 255, 128); wall(b, f, 0, f.w, y1, y1 + 3.2, 0, W, 240, L.plaster, 0, 0, 0);
        } else if (f.nz > 0.9) wall(b, f, 0, f.w, lot.y, top + 3, 0, W, 240, L.plaster, 0, 0, 0);                                                  // the bare white slab to the right
        else winwall(b, f, y1 + 3.2, g, f.w > 5 ? 16 : 0, W, 232, L.plaster, 6, 0);
    }
    roof(b, lot, rng(52), lot.p, y1 + 3.2, y1 + 3.1, W, 1, true); { const p = [2327.8, 883], q = [2336, 877]; block(b, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.9987, 0.052, 13, 5.6, y1, top + 3, W, L.plaster); }
    const NRM = HC.map((p, i) => { const a = fr[Math.max(0, i - 1)], c = fr[Math.min(fr.length - 1, i)]; let x = a.nx + c.nx, z = a.nz + c.nz; const q = Math.hypot(x, z); return [x / q, z / q]; });
    let run = 0; for (let i = 0; i < fr.length; i++) {
        const f = fr[i], u0 = run, u1 = run += f.w; wall(b, f, 0, f.w, g - 1, y0 - 2.2, 0.02, W, 236, L.plaster, 0, 0, 0); wall(b, f, 0, f.w, y0 - 2.2, y0, -1.2, [58, 60, 64], 200, L.plaster, 0, 0, 0); flat(b, f, 0, f.w, -1.3, 0.1, y0 - 2.2, true, W, 235, L.plaster, 0); flat(b, f, 0, f.w, -1.3, 0.05, y0, false, W, 140, L.plaster, 0);
        if (lod) winwall(b, line(f.ax, f.az, f.tx, f.tz, f.w, y0), y1, y0 - 4.3, 20, BLUE, 240, L.plaster, 255, 0);
        else for (let k = 0; k < 5; k++) {                                              // (five pieces up: the sky in it changes with the height)
            const h0 = y0 + (y1 - y0) * k / 5, h1 = y0 + (y1 - y0) * (k + 1) / 5, V = (e, h) => { const p = HC[i + e], m = NRM[i + e]; return b.v(p[0], h, p[1], m[0], 0, m[1], (e ? u1 : u0) / 1.5, (h - y0) / 1.55, BLUE[0], BLUE[1], BLUE[2], 255, 0, K.glass, 7, 2); }; b.quad(V(0, h0), V(1, h0), V(1, h1), V(0, h1));
        }
        // over the glass an open terrace, then the crown: white, a strip of glass in it
        flat(b, f, 0, f.w, -2.6, 0.3, y1 + 0.02, true, W, 236, L.plaster, 0); wall(b, f, 0, f.w, y1, y1 + 3.4, -2.6, [96, 132, 168], 225, L.plaster, 0, 0, 0); if (bA && !lod) for (let s = 1; s < f.w; s += 4.6) boxOn(b, f, s, s + 0.4, y1, y1 + 3.4, -0.6, -0.2, W, L.plaster);
        boxOn(b, f, -0.05, f.w + 0.05, y1 + 3.4, y1 + 4.6, -2.8, 0.35, W, L.plaster); wall(b, f, -0.02, f.w + 0.02, y1 + 4.6, y1 + 5.9, 0.1, BLUE, 225, L.plaster, 0, 0, 0); boxOn(b, f, -0.05, f.w + 0.05, y1 + 5.9, top + 2.4, -2.8, 0.35, W, L.plaster);
    }
    { const f = line(2314.3, 887.4, -0.7075, -0.7067, 18.5, g); put(l, 'hilton', f, 1.2, 9.4, y1 + 6.4, y1 + 8.8 + 0.4, 0.75, 0.95); }
}
// ---- 53 the shopping centre round its foot: pale stone in big slabs, shop windows between white pillars, its name
function mall(b, bA, lot, lod, g) {
    const H = g + 11, W = [238, 236, 230], l = quadsOf(SH, 'mall'); let best = null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; const c = [(f.ax + f.bx) / 2, (f.az + f.bz) / 2], inner = c[0] < 2342 && c[1] > 829 && f.nz > 0; if (inner) { wall(b, f, 0, f.w, lot.y, H, 0, W, 225, L.plaster, 0, 0, 0); continue; }
        const y = g, south = f.nz > 0.95 && f.w > 60; if (south) best = f; if (lod || f.w < 8) { winwall(b, f, H, y, 0, W, 236, L.plaster, 6, f.w > 8 ? 96 : 0); continue; }
        const n = Math.max(1, Math.round(f.w / 6.5)), q = f.w / n; wall(b, f, 0, f.w, lot.y - 0.5, y + 0.15, 0, W, 205, L.plaster, 0, 0, 0); wall(b, f, 0, f.w, y + 4.6, H, 0, W, 242, L.plaster, 0, 0, 0); flat(b, f, 0, f.w, -0.5, 0, y + 4.6, false, W, 145, L.plaster, 0);
        for (let k = 0; k < n; k++) { wall(b, f, k * q + 0.35, k * q + q - 0.35, y + 0.15, y + 4.6, -0.5, [58, 60, 64], 240, 0, K.glass, (k * 67 + i * 31) % 230 + 20, 0.4, 1); boxOn(b, f, Math.max(0, k * q - 0.35), k * q + 0.35, y, y + 4.6, -0.5, 0.02, W, L.plaster); } boxOn(b, f, f.w - 0.35, f.w, y, y + 4.6, -0.5, 0.02, W, L.plaster);
        for (let k = 0; k <= n; k++) wall(b, f, Math.max(0, k * q - 0.03), Math.min(f.w, k * q + 0.03), y + 4.7, H, 0.012, [206, 202, 194], 235, L.plaster, 0, 0, 0); for (const h of [6.7, 8.8]) wall(b, f, 0, f.w, y + h, y + h + 0.06, 0.012, [206, 202, 194], 235, L.plaster, 0, 0, 0); boxOn(b, f, 0, f.w, H - 0.25, H, 0, 0.25, W, L.plaster);
    }
    roof(b, lot, rng(53), lot.p, H, H - 0.3, W, 1, true); if (best) put(l, 'mall', best, best.w - 24, best.w - 10, g + 7, g + 9.1, 0.06, 0.9);
}

// ---- the square: pale slabs in a net of dark lines, beds of flowers with palms, black lamps like funnels; the roundabout before it with the opening of the street under it
const SQUARE = [Q(33, 3), Q(-57, 3), Q(-70, 20), Q(-70, 40), Q(-46, 90), Q(-10, 92), Q(16, 90), Q(36, 45)];
const BEDS = [[31, 15], [30.5, 39], [-9, 15], [-17, 37], [-35, 17], [-45, 38]];
const LAMPS = [[20, 26], [2, 26], [-24, 24], [-52, 24], [20, 52], [-2, 52], [-28, 52], [-52, 52], [10.8, 77.4], [-16, 74], [-36, 74]];
const RND = [2248, 911];
const things = [];
for (const [s, d] of BEDS) for (const k of [-3.6, 0, 3.6]) things.push(['p', ...Q(s, d + k), 0]);
for (const [s, d] of LAMPS) things.push(['u', ...Q(s, d), 0]);
for (const [x, z] of [[2234, 902], [2240, 899.5], [2256, 899.5], [2262, 902], [2234, 920], [2240, 922.5], [2256, 922.5], [2262, 920]]) things.push(['p', x, z, 0]);
for (const [x, z, a] of [[2231, 911, 0.6], [2265, 911, 0.6]]) things.push(['f', x, z, a]);
for (let i = 1; i < 6; i++) things.push(['p', 2262 + i * 11.5, 889.5 + i * 0.95, 0]);
for (let i = 0; i < 4; i++) things.push(['u', 2356 + i * 19, 893.5, 0]);
export default {
    id: 'gare', box: [2160, 760, 2480, 1100], draw: { 50: station, 51: hall, 52: hilton, 53: mall }, things,
    kit: { u: (b, bA, x, y, z, a, i, glow) => { funnelLamp(b, x, y, z, glow); return 0.16; } },
    posts(here, posts) { for (const c of COLS) { const p = Q(c[0], c[1]); if (c[1] > 0 && here(p[0], p[1])) posts.push(p[0], p[1], 0.45); } for (const [s, d] of BEDS) for (const k of [-4.2, -1.4, 1.4, 4.2]) { const p = Q(s, d + k); if (here(p[0], p[1])) posts.push(p[0], p[1], 1.65); } for (let k = -2; k <= 2; k++) if (here(RND[0] + k * 4.4, RND[1])) posts.push(RND[0] + k * 4.4, RND[1], 4.2); },
    chunk(b, bA, sb, ux, uz, ground, here) {
        strips(sb, SQUARE, OX, OZ, TX, TZ, 6, 0.42, [120, 118, 114], L.paving, ground, here);
        for (const [s, d] of BEDS) { const p = Q(s, d); if (here(p[0], p[1])) bed(b, p[0], p[1], TX, TZ, 1.6, 5.6, ground(p[0], p[1]), 0.5, [196, 192, 182], [128, 108, 84]); }
        if (here(RND[0], RND[1])) {                                                    // the opening over the street that runs under the roundabout: a parapet round the dark
            const y = ground(RND[0], RND[1]), S = around(RND[0], RND[1], 1, 0, 11, 4.4, y); for (let i = 0; i < 4; i++) { const f = S[i]; boxOn(b, f, -0.2, f.w + 0.2, y - 0.3, y + 1.05, -0.25, 0.2, [206, 202, 192], L.curb); wall(b, { ...f, ax: f.bx, az: f.bz, bx: f.ax, bz: f.az, tx: -f.tx, tz: -f.tz, nx: -f.nx, nz: -f.nz }, 0, f.w, y, y + 1.05, 0.25, [120, 118, 112], 190, L.curb, 0, 0, 0); }
            face(b, [RND[0] - 10.8, y + 0.04, RND[1] - 4.2], [RND[0] + 10.8, y + 0.04, RND[1] - 4.2], [RND[0] + 10.8, y + 0.04, RND[1] + 4.2], [RND[0] - 10.8, y + 0.04, RND[1] + 4.2], 0, 1, 0, [46, 46, 50], 130, L.asphalt, 0);
        }
    }
};
