// (step 8 of docs/XBOX_TV_PLAN.md, group 1) Boulevard Mohammed V down to Place des Nations, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real
// outlines (OpenStreetMap): the central bank with its stone portal, the court house, the French church at the end of Rue Omar Ibn Khattab; the real shops' signs.
// The other houses are described in tools/lib/real-places.mjs and drawn by realfront.js.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, wallWithOpenings, roof } from '../facade.js';
import { face, at, boxOn, archPts, archFill, archBand, lathe } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board } from '../sheets.js';
import { tube } from '../props.js';
import { sideTo, line, block, cloth, streetLantern, GOLD, RTILE } from '../placekit.js';

const SHOPS = [
    [338, 234, 'populaire', 5, 3.15], [366, 227, 'attijari', 5, 3.15], [333, 222, 'yosr', 3.6, 3.15], [348, 208, 'comedia', 4, 3.15], [424.5, 267, 'poste', 6, 6.4], [425, 320, 'bmci', 5, 3.15], [450, 304, 'paradis', 4.4, 3.15],
    [459, 338, 'populaire2', 5, 3.15], [509, 375, 'davinci', 4.6, 3.15], [604, 373, 'tarik', 4.4, 3.15], [569, 389, 'sevilla', 4, 3.15], [635, 463, 'dulcinea', 4, 3.15], [361, 332, 'rahmouni', 4, 3.15], [533, 577, 'acima', 5, 3.15],
    [374, 96, 'passion', 3.6, 3.15], [392, 81, 'terrasse', 4.6, 3.15], [327, 513, 'granada', 4, 3.15], [646, 335, 'alma', 4, 3.15], [662, 273, 'romeo', 3.4, 3.15], [772, 146, 'colors', 4, 3.15]
];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 25, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
const CELLS = [
    B('populaire', 290, '#f6f1ea', '#8a3a1c', 'BANQUE POPULAIRE', 'البنك الشعبي', '#d8742a'), B('populaire2', 290, '#f6f1ea', '#8a3a1c', 'BANQUE POPULAIRE', 'البنك الشعبي', '#d8742a'), B('attijari', 300, '#20201e', '#f0b32c', 'ATTIJARIWAFA BANK', 'التجاري وفا بنك'),
    B('bmci', 290, '#f5f8f4', '#0c7a4d', 'BMCI', 'البنك المغربي للتجارة والصناعة', '#0c7a4d'), PH('yosr', 230, 'PHARMACIE', 'صيدلية اليسر'), PH('tarik', 270, 'PHARMACIE TARIK BEN ZIAD', 'صيدلية طارق بن زياد'), PH('granada', 250, 'PHARMACIE GRANADA', 'صيدلية غرناطة'),
    B('comedia', 230, '#2a1a16', '#f2c468', 'COMEDIA', 'مطعم'), B('paradis', 250, '#17402f', '#f3e7c2', 'CAFÉ PARADIS', 'مقهى'), B('davinci', 260, '#3a221a', '#f0dcae', 'CAFÉ DAVINCI', 'مقهى'), B('sevilla', 230, '#8a1f24', '#f8e6b0', 'DELICE SEVILLA', 'مطعم'),
    B('dulcinea', 230, '#f4ecd8', '#6a3520', 'CAFÉ DULCINEA', 'مقهى', '#6a3520'), B('rahmouni', 230, '#f5f0e4', '#7d2b20', 'RAHMOUNI DÉLICE', 'مطعم', '#c08a3a'), B('acima', 280, '#c9262c', '#ffffff', 'ACIMA', 'سوبر ماركت'),
    B('passion', 210, '#1c1c20', '#e8c9a0', 'PASSION', 'مطعم'), B('terrasse', 260, '#1f3b52', '#f2e8cf', 'CAFÉ TERRASSE BOULEVARD', 'مقهى'), B('alma', 230, '#efe9dc', '#2e4a3a', 'ALMA KITCHEN & COFFEE', 'مقهى', '#2e4a3a'), B('romeo', 200, '#5e1a20', '#f4e0b8', 'ROMEO', 'مطعم'), B('colors', 230, '#f7f3ee', '#c23c74', 'GLACIERS COLORS', 'مثلجات', '#2f9db0'),
    ['poste', 330, 56, (c, w, h) => { c.fillStyle = '#f2c72c'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f3f86'; c.fillRect(0, h - 6, w, 6); txt(c, 'POSTE  -  بريد المغرب', w / 2, h * 0.46, 36, '#1f3f86', w * 0.92); }],
    ['bank', 420, 110, (c, w, h) => { c.fillStyle = '#efe9da'; c.fillRect(0, 0, w, h); txt(c, 'بنك المغرب', w / 2, h * 0.34, 58, '#6d5634', w * 0.8, 700); txt(c, 'BANK AL-MAGHRIB', w / 2, h * 0.8, 32, '#6d5634', w * 0.8, 700); }],
    ['court', 380, 70, (c, w, h) => { c.fillStyle = '#d9c6a4'; c.fillRect(0, 0, w, h); txt(c, 'قصر العدل', w / 2, h * 0.5, 50, '#4a3626', w * 0.8, 700); }]
];
const SH = newSheet({ x: 500, z: 380, near: 470, cells: CELLS, shops: SHOPS, box: [170, 55, 800, 640] });

// ---- the central bank: a white front under a wide flat roof; in it a tall stone frame, folded like an open book, round a deep porch and a row of windows
const BW = [240, 235, 220], SAND = [214, 197, 164], SAND_D = [186, 166, 132];
function bank(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.557, -0.83), w = F.w, H = g + 14.6, W = g + 12.6, m = w / 2, c0 = m - 7.4, c1 = m + 7.4, R = rng(20), dark = [52, 46, 42];
    for (let i = 0; i < lot.p.length / 2; i++) {                                                          // the long sides: tall stone piers with the windows between them, a white band over them
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3 || i === F.i) continue; const n = Math.max(3, Math.round(f.w / 3.6)), q = f.w / n;
        wall(b, f, 0, f.w, lot.y, g + 0.9, 0.02, [212, 197, 168], 215, L.plaster, 0, 0, 0); wall(b, f, 0, f.w, g + 9.4, W, 0, BW, 240, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, W - 0.22, 0.28, 0.5, SAND, true, true);
        // where the street falls away, the tall foot shows: courses of stone and barred cellar windows (where the ground is high they are under it, unseen)
        if (!lod) for (let y = g + 0.9, r = 0; y > lot.y + 1.2 && r < 4; y -= 2.7, r++) { ledge(b, f, 0, f.w, y - 0.16, 0.14, 0.1, SAND, false, false);
            for (let k = 0; k < n; k++) { const s = (k + 0.5) * q; if (y - 2.1 < lot.y + 0.4) break; boxOn(b, f, s - 0.75, s + 0.75, y - 1.95, y - 0.6, 0.02, 0.09, SAND, L.plaster); wall(b, f, s - 0.6, s + 0.6, y - 1.8, y - 0.75, 0.1, [58, 62, 66], 235, 0, K.glass, (R() * 255) | 0, 0, 1); for (let v = 0; v < 5; v++) boxOn(b, f, s - 0.52 + v * 0.26 - 0.015, s - 0.52 + v * 0.26 + 0.015, y - 1.8, y - 0.75, 0.1, 0.13, [40, 40, 42], 0, K.paint); } }
        if (lod) { wall(b, f, 0, f.w, g + 0.9, g + 9.4, -0.5, [128, 118, 104], 220, L.plaster, 0, 0, 0); for (let k = 0; k <= n; k++) boxOn(b, f, Math.max(0, k * q - 0.45), Math.min(f.w, k * q + 0.45), g + 0.9, g + 9.42, -0.5, 0, SAND, L.plaster); continue; }
        for (let k = 0; k <= n; k++) boxOn(b, f, Math.max(0, k * q - 0.45), Math.min(f.w, k * q + 0.45), g + 0.9, g + 9.42, -0.6, 0, SAND, L.plaster);
        for (let k = 0; k < n; k++) { const s0 = k * q + 0.4, s1 = (k + 1) * q - 0.4; wall(b, f, s0, s1, g + 0.9, g + 1.9, -0.55, BW, 215, L.plaster, 0, 0, 0); wall(b, f, s0, s1, g + 1.9, g + 5.2, -0.55, [70, 78, 84], 245, 0, K.glass, (R() * 255) | 0, 0, 1); wall(b, f, s0, s1, g + 5.2, g + 6.1, -0.5, SAND, 215, L.plaster, 0, 0, 0); wall(b, f, s0, s1, g + 6.1, g + 9.4, -0.55, [74, 82, 88], 245, 0, K.glass, (R() * 255) | 0, 0, 1); }
        flat(b, f, 0, f.w, -0.6, 0, g + 9.4, false, BW, 150, L.plaster, 0); flat(b, f, 0, f.w, -0.6, 0, g + 0.9, true, SAND_D, 215, L.plaster, 0);
    }
    wall(b, F, 0, w, lot.y, g + 0.05, 0, SAND_D, 200, L.plaster, 0, 0, 0);
    // the lower wings left and right of the portal, a tall recess in each
    for (const [s0, s1] of [[0, c0], [c1, w]]) { const s = (s0 + s1) / 2, d = Math.min(1.1, (s1 - s0) / 2 - 0.35); wallWithOpenings(b, F, s0, s1, g, W, [[s - d, s + d, g + 0.02, g + 4.6]], 0.6, BW, L.plaster); wall(b, F, s - d, s + d, g, g + 4.6, -0.58, dark, 220, 0, 0, 0, 0, 0); if (!lod) { boxOn(b, F, s - d, s + d, g + 6.0, g + 10.6, 0, 0.12, SAND, L.plaster); wall(b, F, s - d + 0.2, s + d - 0.2, g + 6.2, g + 10.4, 0.13, [78, 84, 90], 245, 0, K.glass, 120, 0, 1); } ledge(b, F, s0, s1, W - 0.22, 0.28, 0.5, SAND, false, false); }
    const e = 0.45, P0 = c0 + 1.5, P1 = c1 - 1.5, N0 = P0 + 1.3, N1 = P1 - 1.3;                                      // the middle stands out: its white wall, the frame in three folds, the opening
    const V = line(F.ax + F.nx * e, F.az + F.nz * e, F.tx, F.tz, w, g); side(b, F, c0, g, H, 0, e, -1, BW, 215, L.plaster, 0); side(b, F, c1, g, H, 0, e, 1, BW, 215, L.plaster, 0); side(b, V, c0, W, H, -8, 0, -1, BW, 220, L.plaster, 0); side(b, V, c1, W, H, -8, 0, 1, BW, 220, L.plaster, 0);
    wall(b, V, c0, P0, g, H, 0, BW, 242, L.plaster, 0, 0, 0); wall(b, V, P1, c1, g, H, 0, BW, 242, L.plaster, 0, 0, 0); wall(b, V, P0, P1, g + 10.4, H, 0, BW, 244, L.plaster, 0, 0, 0);
    for (let k = 0; k < 3; k++) { const s = 0.43 * k, d = -0.16 * k; boxOn(b, V, P0 + s, P0 + s + 0.43, g, g + 10.4 - s, d - 0.4, d + 0.14, k & 1 ? SAND_D : SAND, L.plaster); boxOn(b, V, P1 - s - 0.43, P1 - s, g, g + 10.4 - s, d - 0.4, d + 0.14, k & 1 ? SAND_D : SAND, L.plaster); boxOn(b, V, P0 + s, P1 - s, g + 10.4 - s - 0.43, g + 10.4 - s, d - 0.4, d + 0.14, k & 1 ? SAND_D : SAND, L.plaster); }
    const T = g + 9.1, U = g + 6.4, n = 4, q = (N1 - N0) / n; wall(b, V, N0, N1, U - 1.0, U, -0.35, BW, 236, L.plaster, 0, 0, 0);
    for (let k = 0; k < n; k++) { const s = N0 + k * q; boxOn(b, V, s, s + 0.28, U, T, -0.5, -0.3, SAND, L.plaster); boxOn(b, V, s + q - 0.28, s + q, U, T, -0.5, -0.3, SAND, L.plaster); wall(b, V, s + 0.28, s + q - 0.28, U + 0.5, T, -0.62, [226, 224, 216], 235, L.rolling, 0, 0, 0); wall(b, V, s + 0.28, s + q - 0.28, U, U + 0.5, -0.62, [70, 72, 74], 235, 0, 0, 0, 0, 0); }
    const D = -4.6; wall(b, V, N0, N1, g, U - 1.0, D, [200, 178, 138], 185, L.plaster, 0, 0, 0); side(b, V, N0, g, U - 1.0, D, -0.35, 1, [206, 188, 150], 195, L.plaster, 0); side(b, V, N1, g, U - 1.0, D, -0.35, -1, [206, 188, 150], 195, L.plaster, 0); flat(b, V, N0, N1, D, -0.35, U - 1.0, false, BW, 120, L.plaster, 0); flat(b, V, N0, N1, D, 0.1, g + 0.04, true, [176, 166, 150], 205, L.paving, 0);
    boxOn(b, V, m - 2.6, m + 2.6, g + 0.05, g + 4.1, D, D + 0.25, [30, 28, 28], 0, K.paint); for (let k = 0; k < 3; k++) { const s = m - 2.1 + k * 1.5; wall(b, V, s, s + 1.25, g + 0.1, g + 3.2, D + 0.27, [62, 52, 34], 240, 0, lod ? 0 : K.glass, 170, 0, 1); if (!lod) { boxOn(b, V, s - 0.05, s + 0.02, g + 0.1, g + 3.3, D + 0.26, D + 0.32, GOLD, 0, K.paint); boxOn(b, V, s + 1.23, s + 1.3, g + 0.1, g + 3.3, D + 0.26, D + 0.32, GOLD, 0, K.paint); } }
    // the flat roof standing far out over the middle
    { const C = at(V, m, 0, -4); block(b, C[0], C[2], F.tx, F.tz, 8.4, 5.6, H + 0.02, H + 0.42, SAND, L.plaster); const u = [at(V, m - 8.4, H + 0.02 - F.base, 1.6), at(V, m + 8.4, H + 0.02 - F.base, 1.6), at(V, m + 8.4, H + 0.02 - F.base, -9.6), at(V, m - 8.4, H + 0.02 - F.base, -9.6)]; for (const p of u) p[1] = H + 0.02; face(b, u[0], u[1], u[2], u[3], 0, -1, 0, SAND_D, 150, L.plaster, 0); wall(b, line(V.bx - F.nx * 8 - F.tx * (w - c1), V.bz - F.nz * 8 - F.tz * (w - c1), -F.tx, -F.tz, c1 - c0, g), 0, c1 - c0, W - 0.5, H + 0.05, 0, BW, 210, L.plaster, 0, 0, 0); }
    roof(b, lot, R, lot.p, W, W - 0.4, BW, 1, true);
    if (lod) put(quadsOf(SH, 'bank'), 'bank', V, m - 3.9, m + 3.9, g + 11.1, g + 13.14, 0.05, 0.12);
    else { const p = at(V, m + 0.8, 0, -1.4); tube(b, p[0], H + 0.4, p[2], p[0], H + 6.4, p[2], 0.06, 0.04, 6, [228, 228, 224], 230, 245, K.paint); cloth(b, p[0], H + 6.2, p[2], F.tx * 0.9 + F.nx * 0.3, F.tz * 0.9 + F.nz * 0.3, 2.5, 1.65, [193, 39, 45], [0, 98, 51]); }
}

// ---- the court house: sand-coloured, low; a long band of windows under its roof, tall grilled windows below, a brown cornice
const CT = [222, 206, 176], CB = [178, 132, 98];
function court(b, bA, lot, lod, g) {
    const E = sideTo(lot, 0.966, 0.258), S = sideTo(lot, -0.256, 0.967), H = g + 9.2, R = rng(21), BR = [112, 74, 54], GL = [66, 72, 78];
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; if (i !== E.i && i !== S.i) { winwall(b, f, H, g, f.w > 5 ? 2 : 0, CT, 226, L.plaster, 11 + 60, 0); ledge(b, f, 0, f.w, H - 0.5, 0.5, 0.4, CB, true, true); continue; }
        const n = Math.round(f.w / 6.6), q = f.w / n, door = i === E.i ? n >> 1 : -1; wall(b, f, 0, f.w, lot.y, g + 0.05, 0, CT, 190, L.plaster, 0, 0, 0);
        for (let k = 0; k < n; k++) {
            const s0 = k * q, s1 = s0 + q, m = (s0 + s1) / 2, D = k === door, o1 = D ? [m - 1.1, m + 1.1, g + 0.06, g + 3.6] : [m - 0.65, m + 0.65, g + 1.3, g + 4.2], o2 = [m - 2.2, m + 2.2, g + 5.9, g + 7.3];
            if (lod) { wall(b, f, s0, s1, g, H, 0, CT, 236, L.plaster, 0, 0, 0); wall(b, f, o1[0], o1[1], o1[2], o1[3], 0.03, BR, 215, 0, 0, 0, 0, 0); wall(b, f, o2[0], o2[1], o2[2], o2[3], 0.03, GL, 235, 0, 0, 0, 0, 0); continue; }
            wallWithOpenings(b, f, s0, s1, g, g + 5.2, [o1], 0.45, CT, L.plaster); wallWithOpenings(b, f, s0, s1, g + 5.2, H, [o2], 0.4, CT, L.plaster);
            wall(b, f, o1[0], o1[1], o1[2], o1[3], -0.43, D ? [96, 60, 40] : GL, 235, D ? L.shutter : 0, D ? 0 : K.glass, 90, 0, 1); boxOn(b, f, o1[0] - 0.22, o1[1] + 0.22, o1[3], o1[3] + 0.2, 0, 0.32, D ? BR : [200, 184, 152], L.plaster);
            if (!D) { for (let e = 0; e < 5; e++) { const s = o1[0] + 0.13 + e * 0.26; tube(b, ...at(f, s, o1[2], -0.12), ...at(f, s, o1[3], -0.12), 0.016, 0.016, 3, BR, 225, 235, K.paint); } for (let e = 1; e < 5; e++) boxOn(b, f, o1[0], o1[1], o1[2] + e * 0.58 - 0.02, o1[2] + e * 0.58 + 0.02, -0.14, -0.1, BR, 0, K.paint); }
            for (let e = 0; e < 3; e++) wall(b, f, o2[0] + e * 1.4667 + 0.12, o2[0] + (e + 1) * 1.4667 - 0.12, o2[2] + 0.1, o2[3] - 0.08, -0.36, GL, 245, 0, K.glass, (R() * 255) | 0, 0, 1); wall(b, f, o2[0], o2[1], o2[2], o2[3], -0.38, BR, 225, 0, 0, 0, 0, 0); boxOn(b, f, o2[0] - 0.3, o2[1] + 0.3, o2[3], o2[3] + 0.16, 0, 0.5, [206, 190, 158], L.plaster);
        }
        ledge(b, f, 0, f.w, H - 0.75, 0.28, 0.1, CB, true, true); ledge(b, f, 0, f.w, H - 0.3, 0.3, 0.55, CB, true, true);
        if (lod && door >= 0) { const m = (door + 0.5) * q; put(quadsOf(SH, 'court'), 'court', f, m - 2.1, m + 2.1, g + 4.5, g + 5.27, 0.05, 0.08); }
    }
    roof(b, lot, R, lot.p, H, H - 0.4, CT, 1, true);
}

// ---- the French church: white, a steep front with a niche, red tiles, and a slim square tower on its axis
function church(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.312, -0.95), w = F.w, m = w / 2, D = 46, E = g + 8.4, T = g + 15.2, W = [240, 238, 230], P = (s, h, d) => { const p = at(F, s, 0, d); p[1] = h; return p; };
    wall(b, F, 0, w, lot.y, g + 0.05, 0, W, 200, L.plaster, 0, 0, 0);
    const n0 = m - 4.6, n1 = m + 4.6;                                                                    // the nave's front, higher than the aisles beside it
    for (const [s0, s1, k] of [[0, n0, -1], [n1, w, 1]]) {
        const hi = g + 7.6, lo = g + 5.4, a = k < 0 ? lo : hi, c = k < 0 ? hi : lo; face(b, P(s0, g, 0), P(s1, g, 0), P(s1, c, 0), P(s0, a, 0), F.nx, 0, F.nz, W, 238, L.plaster, 0);
        const o0 = k < 0 ? s0 - 0.4 : s0, o1 = k < 0 ? s1 : s1 + 0.4; face(b, P(o0, a + 0.12 - (k < 0 ? 0.2 : 0), 0.35), P(o1, c + 0.12 - (k < 0 ? 0 : 0.2), 0.35), P(o1, c + 0.12 - (k < 0 ? 0 : 0.2), -D), P(o0, a + 0.12 - (k < 0 ? 0.2 : 0), -D), k * F.tx * 0.45, 1, k * F.tz * 0.45, RTILE, 235, L.rolling, 0, 0.6, true);
        const A = archPts((s0 + s1) / 2, 0.75, g + 3.0, g + 3.0, 0, lod ? 2 : 6); archFill(b, F, A, g + 1.0, 0.02, [96, 110, 128], 0, lod ? 0 : K.paint); if (!lod) archBand(b, F, A, 0.18, 0.05, [226, 222, 210], L.plaster);
    }
    face(b, P(n0, g, 0), P(n1, g, 0), P(n1, E, 0), P(n0, E, 0), F.nx, 0, F.nz, W, 244, L.plaster, 0); { const i = [P(n0, E, 0), P(n1, E, 0), P(m, T - 1.2, 0)].map(p => b.v(p[0], p[1], p[2], F.nx, 0, F.nz, (p[0] + p[2]) / 3, p[1] / 3, W[0], W[1], W[2], 246, L.plaster, 0, 0, 0)); b.tri(i[0], i[1], i[2]); }
    for (const k of [-1, 1]) {                                                                          // the nave's roof and its walls above the aisles, the raised edge of the gable
        const s = k < 0 ? n0 : n1; side(b, F, s, g + 7.0, E, -D, 0, k, W, 225, L.plaster, 0); face(b, P(s + k * 0.4, E - 0.35, 0), P(m, T - 1.0, 0), P(m, T - 1.0, -D), P(s + k * 0.4, E - 0.35, -D), k * F.tx, 0.8, k * F.tz, RTILE, 240, L.rolling, 0, 0.6, true);
        b.two = true; face(b, P(s + k * 0.35, E - 0.1, 0.16), P(m, T - 0.55, 0.16), P(m, T - 1.25, 0.16), P(s + k * 0.35, E - 0.8, 0.16), F.nx, 0, F.nz, [250, 248, 242], 246, L.plaster, 0); face(b, P(s + k * 0.35, E - 0.1, 0.16), P(m, T - 0.55, 0.16), P(m, T - 0.55, -0.5), P(s + k * 0.35, E - 0.1, -0.5), k * F.tx, 0.8, k * F.tz, [250, 248, 242], 240, L.plaster, 0); b.two = false;
    }
    const N = archPts(m, 0.75, g + 9.0, g + 9.0, 0, lod ? 3 : 7); archFill(b, F, N, g + 6.6, 0.02, [150, 160, 172], 0, 0); if (!lod) { archBand(b, F, N, 0.2, 0.08, [252, 250, 244], L.plaster); const p = at(F, m, 0, 0.2); lathe(b, p[0], g + 6.7, p[2], [0.34, 0, 0.3, 0.2, 0.26, 1.1, 0.2, 1.7, 0.1, 1.85, 0.15, 2.05, 0, 2.25], 7, [246, 244, 238], L.plaster, 0); boxOn(b, F, m - 0.7, m + 0.7, g + 6.4, g + 6.6, 0, 0.5, W, L.plaster); }
    for (const [s, r, h] of [[m, 1.15, 3.1], [m - 3.1, 0.8, 2.6], [m + 3.1, 0.8, 2.6]]) { const A = archPts(s, r, g + h, g + h, 0, lod ? 2 : 7); archFill(b, F, A, g + 0.05, 0.03, [104, 66, 44], lod ? 0 : L.shutter, 0); if (!lod) archBand(b, F, A, 0.22, 0.1, [232, 228, 216], L.plaster); }
    // the tower behind the front
    const c = at(F, m, 0, -4.0), y1 = g + 31, hw = 2.05; block(b, c[0], c[2], F.tx, F.tz, hw, hw, E, y1, W, L.plaster); block(b, c[0], c[2], F.tx, F.tz, hw + 0.25, hw + 0.25, g + 24.2, g + 24.5, [250, 248, 242], L.plaster); block(b, c[0], c[2], F.tx, F.tz, hw + 0.2, hw + 0.2, y1, y1 + 0.3, [250, 248, 242], L.plaster);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block(b, c[0] + (F.tx * u + F.nx * v) * (hw - 0.25), c[2] + (F.tz * u + F.nz * v) * (hw - 0.25), F.tx, F.tz, 0.35, 0.35, y1 + 0.3, y1 + 1.7, W, L.plaster); block(b, c[0], c[2], F.tx, F.tz, 1.1, 1.1, y1 + 0.3, y1 + 1.3, W, L.plaster);
    for (let k = 0; k < 4; k++) { const a = [F.tx, F.nx, -F.tx, -F.nx][k], e = [F.tz, F.nz, -F.tz, -F.nz][k], f = line(c[0] + e * hw - a * hw, c[2] - a * hw - e * hw, a, e, hw * 2, g); for (const s of [-0.85, 0, 0.85]) { wall(b, f, hw + s - 0.24, hw + s + 0.24, g + 25.0, g + 28.6, 0.02, [84, 92, 104], 225, 0, 0, 0, 0, 0); wall(b, f, hw + s * 0.8 - 0.16, hw + s * 0.8 + 0.16, g + 18.2, g + 21.4, 0.02, [112, 120, 130], 225, 0, 0, 0, 0, 0); } }
    block(b, c[0], c[2], F.tx, F.tz, 0.1, 0.1, y1 + 1.3, y1 + 4.6, [120, 116, 108], 0, K.paint); block(b, c[0], c[2], F.tx, F.tz, 0.85, 0.1, y1 + 3.3, y1 + 3.5, [120, 116, 108], 0, K.paint);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3 || i === F.i) continue; const back = f.w < 30; winwall(b, f, g + (back ? 7 : 5.45), g, 0, W, 228, L.plaster, 0, 0); if (!back) for (let k = 0; k < 7; k++) { const s = (k + 0.5) * f.w / 7, A = archPts(s, 0.55, g + 3.5, g + 3.5, 0, lod ? 2 : 5); archFill(b, f, A, g + 1.7, 0.02, [96, 112, 134], 0, lod ? 0 : K.paint); if (!lod) boxOn(b, f, s + f.w / 14 - 0.3, s + f.w / 14 + 0.3, g, g + 4.6, 0, 0.5, W, L.plaster); }
        else { face(b, [f.ax, g + 6.9, f.az], [f.bx, g + 6.9, f.bz], [f.bx - f.tx * (w / 2 - 4.6), E, f.bz - f.tz * (w / 2 - 4.6)], [f.ax + f.tx * (w / 2 - 4.6), E, f.az + f.tz * (w / 2 - 4.6)], f.nx, 0, f.nz, W, 226, L.plaster, 0); const i0 = [[f.ax + f.tx * (w / 2 - 4.6), E, f.az + f.tz * (w / 2 - 4.6)], [f.bx - f.tx * (w / 2 - 4.6), E, f.bz - f.tz * (w / 2 - 4.6)], [(f.ax + f.bx) / 2, T - 1.1, (f.az + f.bz) / 2]].map(p => b.v(p[0], p[1], p[2], f.nx, 0, f.nz, (p[0] + p[2]) / 3, p[1] / 3, W[0], W[1], W[2], 226, L.plaster, 0, 0, 0)); b.tri(i0[0], i0[1], i0[2]); } }
}

const THINGS = [];
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); };
    T('P', [[491.4, 356.4, 1], [478.9, 347.2, 2]]);                                                         // the bank's two palms
    T('P', [[676, 446, 3], [688, 452, 4], [699, 458, 5], [668, 462, 6], [690, 474, 7], [678, 483, 8], [684, 392, 9], [699, 397, 10], [713, 402, 11], [677, 409, 12], [692, 415, 13], [708, 420, 14]]);
    T('L', [[672, 440, 0.4], [696, 449, 0.4], [664, 474, 0.4], [690, 486, 0.4], [690, 404, 0.4], [720, 416, 0.4]]);
    T('b', [[680, 460, 0.4], [674, 472, 1.9], [692, 466, 0.4], [698, 408, 0.4]]); T('o', [[684, 443, 1], [702, 452, 2], [662, 446, 3], [706, 410, 4]]); T('f', [[682, 468, 0.6]]);
    T('T', [[431, 652, 3], [396, 652, 4], [431, 548, 5], [456, 556, 6], [427, 566, 7], [452, 574, 8], [421, 586, 9], [446, 594, 10], [412, 606, 11], [440, 612, 12]]); T('b', [[438, 562, 1.8], [432, 588, 1.8]]); T('g', [[438, 574, 1], [430, 604, 1], [444, 584, 0]]); T('y', [[424.5, 668, 1]]); T('g', [[410, 629.6, 0], [429.5, 634.8, 0], [404.4, 641, 0]]);        // before the church
}
export const mohammed5 = {
    id: 'mohammed5', box: [170, 55, 800, 712], things: THINGS, draw: { 20: bank, 21: court, 22: church },
    lamp: (x, z) => x > 285 && x < 800 && z > 130 && z < 500 && Math.abs((x - 300) * 0.606 - (z - 170) * 0.795) < 90 ? streetLantern : null
};
