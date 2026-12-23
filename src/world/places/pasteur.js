// (step 8 of docs/XBOX_TV_PLAN.md, group 1) Place de France and Boulevard Pasteur, shaped from photos (Wikimedia Commons; looked at, nothing copied) on their real
// outlines (OpenStreetMap): the terrace with the old cannons (Sour Al Maagazine) over the bay, the French consulate behind its wall, the glass house with the round tower,
// Dar Al Salaf, the Gran Teatro Cervantes, Bolsa; the real shops' signs. The other houses are described in tools/lib/real-places.mjs and drawn by realfront.js.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, wallWithOpenings, roof, windowIn, awning } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand, archFill, lathe, merlons, railing } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, lozenge, star, carve } from '../sheets.js';
import { tube } from '../props.js';
import { sideTo, line, block, windows, wallRun, strips, hoarding, WHITE, DARK, IRON, RTILE, RTILE_D, inPoly, streetLantern, twinLamp } from '../placekit.js';

// the shops: a point inside the house by its front (OpenStreetMap), cell, width on the wall, height of its foot over the pavement
const SHOPS = [
    [-79.5, -50.4, 'paris', 6, 3.15], [-64.5, -46, 'pasteur', 6, 3.15], [-66, -18, 'phparis', 4.6, 3.15], [-109, -4.5, 'france', 5, 3.15], [-22.5, -5.8, 'inwi', 4.2, 3.15], [-14, -2.4, 'madini', 3.6, 3.15],
    [33, 11.6, 'wafacash', 3.6, 3.15], [83, 13.6, 'africa', 5.2, 3.15], [105.5, 24.8, 'metropole', 4, 3.15], [139.5, 58.5, 'centrale', 5.2, 3.15], [150.5, 63, 'bmci', 5, 3.15], [206, 86.5, 'colonnes', 5, 3.15], [222, 94, 'avis', 3, 3.15],
    [238, 101, 'colombe', 4.2, 3.15], [257, 121.5, 'flandria', 5.4, 7.1], [271.5, 130, 'cdm', 5, 3.15], [271, 88, 'rembrandt', 6, 4.6], [292.3, 119, 'one', 4, 3.15], [-83.5, -96, 'minzah', 5, 4.2], [-91.8, -133, 'gibraltar', 3.6, 3.15],
    [33, 66, 'atlal', 3.4, 3.1], [25.5, 61.5, 'haceima', 3.4, 3.1], [-10, 72, 'astoria', 4, 3.15], [-56, 80, 'picasso', 4, 3.15], [-244, 11, 'cih', 4, 3.15], [-190, 6.4, 'agricole', 5, 3.15]
];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const CROSS = (c, w, h) => { c.fillStyle = '#1aa05f'; for (const x of [20, w - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } };
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 25, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); CROSS(c, W, h); }];
const STAR8 = (c, x, y, r, a, d) => { star(c, x, y, r, 8); c.fillStyle = a; c.fill(); star(c, x, y, r * 0.5, 8); c.fillStyle = d; c.fill(); };
const CELLS = [
    B('paris', 330, '#f2ead6', '#7a1f1c', 'GRAN CAFÉ DE PARIS', 'مقهى', '#7a1f1c'), PH('pasteur', 330, 'GRANDE PHARMACIE PASTEUR', 'الصيدلية الكبرى باستور'), PH('phparis', 260, 'PHARMACIE DE PARIS', 'صيدلية باريس'),
    B('france', 280, '#1f3550', '#f4ead2', 'CAFÉ PLACE DE FRANCE', 'مقهى'), ['inwi', 230, 50, (c, w, h) => { c.fillStyle = '#7b2a86'; c.fillRect(0, 0, w, h); txt(c, 'inwi', w * 0.5, h * 0.5, 40, '#ffffff'); }],
    B('madini', 210, '#2b1c14', '#e6c27a', 'MADINI', 'عطور'), B('wafacash', 210, '#f4c21c', '#20180a', 'WAFACASH', 'وفاكاش'), B('africa', 290, '#ffffff', '#1c3f8a', 'BANK OF AFRICA', 'بنك أفريقيا', '#1c3f8a'),
    B('metropole', 230, '#5a2320', '#f3e3bf', 'CAFÉ METROPOLE', 'مقهى'), PH('centrale', 290, 'PHARMACIE CENTRALE', 'الصيدلية المركزية'), B('bmci', 280, '#f5f8f4', '#0c7a4d', 'BMCI', 'البنك المغربي للتجارة والصناعة', '#0c7a4d'),
    B('colonnes', 280, '#20352b', '#efe6cf', 'LIBRAIRIE DES COLONNES', 'مكتبة'), B('avis', 170, '#c8202c', '#ffffff', 'AVIS', 'كراء السيارات'), B('colombe', 240, '#f6efe0', '#8a4a22', 'LA COLOMBE', 'مقهى', '#8a4a22'),
    B('flandria', 300, '#f5f3ec', '#23364a', 'HÔTEL FLANDRIA', 'فندق', '#b8a26a'), B('cdm', 280, '#ffffff', '#1d7a45', 'CRÉDIT DU MAROC', 'بنك', '#1d7a45'), B('rembrandt', 330, '#f4f1e8', '#3a2c20', 'HÔTEL REMBRANDT', 'فندق', '#a58a52'),
    B('one', 230, '#1c1c20', '#f0c060', 'NUMBER ONE', 'مطعم'), B('minzah', 280, '#f6f2e6', '#1f6b48', 'HÔTEL EL MINZAH', 'فندق', '#1f6b48'), B('gibraltar', 210, '#e9e4d6', '#2a4a7a', 'PENSION GIBRALTAR', 'نزل', '#2a4a7a'),
    B('atlal', 200, '#244a78', '#ffffff', 'HÔTEL ATLAL', 'فندق'), B('haceima', 200, '#efe8d6', '#7a3a1c', 'HÔTEL AL HACEIMA', 'فندق', '#7a3a1c'), B('astoria', 220, '#7a2230', '#f7ead0', 'HÔTEL ASTORIA', 'فندق'), B('picasso', 220, '#f3f0e8', '#1d5d8a', 'HÔTEL PICASSO', 'فندق', '#1d5d8a'),
    B('cih', 230, '#ffffff', '#e0641c', 'CIH BANK', 'القرض العقاري والسياحي', '#1b6fae'), B('agricole', 290, '#f4f7ee', '#2f7a34', 'CRÉDIT AGRICOLE', 'بنك', '#2f7a34'), B('salaf', 200, '#26313c', '#f0e6cc', 'DAR AL SALAF', ''),
    ['bolsa', 200, 40, (c, w, h) => { c.fillStyle = '#e6ddc6'; c.fillRect(0, 0, w, h); txt(c, 'B O L S A', w / 2, h * 0.55, 34, '#6d6250', w * 0.9, 600); }],
    ['alaoui', 300, 96, (c, w, h) => { c.fillStyle = '#141416'; c.fillRect(0, 0, w, h); txt(c, 'ALAOUI', w / 2, 36, 46, '#f2efe6', w * 0.7); c.fillStyle = '#26262a'; c.fillRect(0, 64, w, 32); txt(c, 'PARFUMERIE  -  عطور', w / 2, 81, 20, '#e8e4d8', w * 0.94, 700); }],
    ['hoard', 220, 110, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b6fa8'); g.addColorStop(1, '#8fd0e6'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#f4e3b8'; c.fillRect(0, h * 0.78, w, h * 0.22); txt(c, 'طنجة', w * 0.5, h * 0.3, 44, '#ffffff'); txt(c, 'TANGER, LA VILLE BLANCHE', w * 0.5, h * 0.62, 21, '#ffffff', w * 0.9, 700); }],
    // Dar Al Salaf's tower: a tall panel of small yellow and blue tiles in a blue frame round two windows
    ['salaftile', 150, 330, (c, w, h) => {
        c.fillStyle = '#e9e6da'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3f74ae'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8); c.strokeStyle = '#7ea6cc'; c.lineWidth = 2; c.strokeRect(11, 11, w - 22, h - 22);
        for (let y = 20; y < h - 14; y += 9) for (let x = 20; x < w - 14; x += 9) { const o = ((x + y) / 9 | 0) & 1; c.fillStyle = o ? '#cfa862' : '#ded0a8'; c.fillRect(x - 4, y - 4, 8, 8); c.fillStyle = o ? '#4d7fae' : '#b98f4c'; lozenge(c, x, y, 2.6, 2.6); c.fill(); }
        for (const [y, k] of [[70, 74], [226, 84]]) { c.fillStyle = '#f1eee4'; c.fillRect(w / 2 - 34, y - 8, 68, k + 16); c.fillStyle = '#4d7fae'; c.fillRect(w / 2 - 30, y - 4, 60, k + 8); c.fillStyle = '#2c3138'; c.fillRect(w / 2 - 25, y, 50, k); c.fillStyle = '#e4e1d6'; c.fillRect(w / 2 - 25, y, 50, k * 0.34); c.fillRect(w / 2 - 2, y, 4, k); }
        c.fillStyle = '#7a2a26'; for (let x = w / 2 - 28; x < w / 2 + 28; x += 8) c.fillRect(x, 290, 4, 22); c.fillRect(w / 2 - 30, 288, 60, 4); c.fillRect(w / 2 - 30, 310, 60, 4);
    }],
    // the middle of the Cervantes' front: the attic's three openings, the tiled name of 1913 between two oval windows, blue friezes, the grey carved band
    ['cervantes', 660, 300, (c, w, h) => {
        c.fillStyle = '#e3d6b4'; c.fillRect(0, 0, w, h); const tile = (x, y, W, H) => { c.fillStyle = '#2f5f9e'; c.fillRect(x, y, W, H); for (let i = 6; i < W; i += 12) { lozenge(c, x + i, y + H / 2, 5, H * 0.36); c.fillStyle = i / 12 & 1 ? '#f2e9cf' : '#e3b64a'; c.fill(); } };
        const win = (x, y, W, H, n) => { c.fillStyle = '#cbbd98'; c.fillRect(x - 4, y - 4, W + 8, H + 8); c.fillStyle = '#23262a'; c.fillRect(x, y, W, H); c.fillStyle = '#efe8d4'; for (let i = 1; i < n; i++) c.fillRect(x + W * i / n - 1.5, y, 3, H); c.fillRect(x, y + H * 0.45, W, 2.5); };
        c.fillStyle = '#d8c9a2'; for (const x of [0, 150, 500, w - 10]) c.fillRect(x, 0, 10, h);
        for (const x of [178, 282, 386]) win(x, 18, 92, 34, 4); tile(170, 62, 320, 9);
        for (const x of [40, 88, 540, 588]) { win(x, 14, 30, 42, 2); win(x, 96, 30, 60, 2); } for (const x of [28, 528]) { tile(x, 66, 108, 9); tile(x, 168, 108, 9); }
        for (const x of [196, 464]) { c.fillStyle = '#c9ba92'; c.beginPath(); c.ellipse(x, 132, 21, 29, 0, 0, 6.3); c.fill(); c.fillStyle = '#23262a'; c.beginPath(); c.ellipse(x, 132, 14, 21, 0, 0, 6.3); c.fill(); }
        const cart = (g) => { c.beginPath(); c.roundRect(330 - 48 - g, 78 - g, 96 + 2 * g, 122 + 2 * g, 16); c.roundRect(330 - 108 - g, 108 - g, 216 + 2 * g, 52 + 2 * g, 18); };
        cart(7); c.fillStyle = '#b98a2c'; c.fill(); cart(3); c.fillStyle = '#2f5f9e'; c.fill(); cart(-3); c.fillStyle = '#efc75e'; c.fill();
        for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832; STAR8(c, 330 + Math.cos(a) * 88, 134 + Math.sin(a) * 20, 5, '#2f5f9e', '#f7edd0'); }
        txt(c, 'GRAN', 330, 96, 27, '#1f3f78'); txt(c, 'TEATRO CERVANTES', 330, 134, 31, '#1f3f78', 190); txt(c, '1913', 330, 178, 30, '#1f3f78');
        c.fillStyle = '#8d8c88'; c.fillRect(150, 214, 360, 62); carve(c, 152, 218, 356, 54, 14, '#7a7975', '#a3a29d'); tile(160, 204, 340, 8); c.fillStyle = '#cdbf9c'; c.fillRect(0, 282, w, 18);
    }]
];
const SH = newSheet({ x: 40, z: -20, near: 430, cells: CELLS, shops: SHOPS, box: [-262, -299, 340, 200] });

// ---- the French consulate: a cream palace, on its first floor a gallery of seven arches before red walls
const CR = [240, 226, 188], CR2 = [226, 208, 164], OCHRE = [222, 180, 104], ROSE = [196, 88, 62];
function consulate(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.913, 0.408), w = F.w, a = w * 0.19, c = w * 0.81, T = g + 4.4, U = g + 8.9, H = g + 10.0, n = lod ? 3 : 7, R = rng(10);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3 || i === F.i) continue; winwall(b, f, H, g, f.w > 5 ? 2 : 0, CR, 230, L.plaster, 11 + 45, 0); ledge(b, f, 0, f.w, H - 0.3, 0.3, 0.25, CR2, true, true); }
    wall(b, F, 0, w, lot.y, g + 0.6, 0.04, CR2, 205, L.plaster, 0, 0, 0);
    for (const [s0, s1] of [[0, a], [c, w]]) {                                                       // the wings: a window on each floor
        const m = (s0 + s1) / 2, o1 = [m - 0.65, m + 0.65, g + 1.2, g + 3.1], o2 = [m - 0.65, m + 0.65, T + 1.1, T + 3.1];
        if (lod) wall(b, F, s0, s1, g + 0.59, H, 0, CR, 240, L.plaster, 0, 0, 0);
        else { wallWithOpenings(b, F, s0, s1, g + 0.59, T, [o1], 0.25, CR, L.plaster); wallWithOpenings(b, F, s0, s1, T, H, [o2], 0.25, CR, L.plaster); for (const o of [o1, o2]) windowIn(b, bA, F, o, 0.25, [96, 74, 60], [150, 122, 84], R, 1, false); }
    }
    const m = w / 2, q = (c - a) / 7;                                                                // the middle: a porch of three openings below, the arches above
    wall(b, F, a, m - 1.5 * q, g + 0.59, T, 0, CR, 238, L.plaster, 0, 0, 0); wall(b, F, m + 1.5 * q, c, g + 0.59, T, 0, CR, 238, L.plaster, 0, 0, 0);
    { const o = [-1, 0, 1].map(k => [m + k * q - q * 0.36, m + k * q + q * 0.36, g + 0.12, g + 3.3]); wallWithOpenings(b, F, m - 1.5 * q, m + 1.5 * q, g + 0.1, T, o, 0.9, OCHRE, L.plaster); for (const e of o) wall(b, F, e[0], e[1], e[2], e[3], -0.88, [66, 52, 40], 220, 0, lod ? 0 : K.glass, 190, 0, 1); }
    wall(b, F, a, c, T, T + 0.75, 0, CR, 242, L.plaster, 0, 0, 0); ledge(b, F, a, c, T - 0.1, 0.18, 0.14, CR2, false, false); ledge(b, F, a, c, T + 0.72, 0.1, 0.08, CR2, false, false);
    for (let k = 0; k < 7; k++) {
        const s = a + k * q, P = archPts(s + q / 2, q / 2 - 0.2, T + 2.55, T + 2.55, 0, n); archWall(b, F, s, s + q, T + 0.75, U, P, 0, 0.35, CR, L.plaster); if (!lod) archBand(b, F, P, 0.13, 0.04, CR2, L.plaster);
        if (!lod && k) { const p = at(F, s, 0, -0.16); lathe(b, p[0], T + 0.8, p[2], [0.17, 0, 0.13, 0.1, 0.12, 1.55, 0.2, 1.72], 8, [232, 214, 170], L.plaster, 0); }
        const O = archPts(s + q / 2, 0.55, T + 2.3, T + 2.3, 0, lod ? 2 : 5); archFill(b, F, O, T + 0.9, -2.55, [52, 48, 46], L.plaster, 0); if (!lod) archBand(b, F, O, 0.12, -2.53, [226, 198, 140], L.plaster);
    }
    wall(b, F, a, c, T, U, -2.6, ROSE, 215, L.plaster, 0, 0, 0); side(b, F, a, T, U, -2.6, 0, 1, ROSE, 200, L.plaster, 0); side(b, F, c, T, U, -2.6, 0, -1, ROSE, 200, L.plaster, 0); flat(b, F, a, c, -2.6, 0, T + 0.05, true, [190, 150, 116], 210, L.paving, 0); flat(b, F, a, c, -2.6, 0, U - 0.02, false, CR, 160, L.plaster, 0);
    wall(b, F, a, c, U, H, 0, CR, 244, L.plaster, 0, 0, 0); ledge(b, F, 0, w, H - 0.3, 0.3, 0.35, CR2, true, true); ledge(b, F, 0, w, U + 0.1, 0.12, 0.1, CR2, true, true);
    const e = at(F, m, 0, -4.2); block(b, e[0], e[2], F.tx, F.tz, w * 0.17, 3.2, H - 0.2, H + 1.5, CR, L.plaster); block(b, e[0], e[2], F.tx, F.tz, w * 0.17 + 0.25, 3.45, H + 1.5, H + 1.72, CR2, L.plaster);
    roof(b, lot, R, lot.p, H, H - 0.1, CR, 1, true);
    if (!lod) { const p = at(F, m + 2.4, 0, -3), y = H + 1.7; tube(b, p[0], y, p[2], p[0], y + 5, p[2], 0.05, 0.035, 6, [228, 228, 224], 230, 245, K.paint); for (let i = 0; i < 3; i++) stripe(b, p[0], y + 4.9, p[2], F.tx * 0.8 + 0.3, F.tz * 0.8, i, [[32, 62, 140], [240, 240, 238], [200, 38, 46]][i]); }
}
// one upright third of a flag of three colours
function stripe(b, x, y, z, dx, dz, i, col) { const l = Math.hypot(dx, dz); dx /= l; dz /= l; b.two = true; const V = (s, t) => { const o = Math.sin(s * 5) * 0.1 * s; return b.v(x + dx * s * 1.8 - dz * o, y - t * 1.2 - s * s * 0.15, z + dz * s * 1.8 + dx * o, -dz, 0.15, dx, 0, 0, col[0], col[1], col[2], 240, 0, K.paint, 0, 0); }; b.quad(V(i / 3, 0), V((i + 1) / 3, 0), V((i + 1) / 3, 1), V(i / 3, 1)); b.two = false; }

// ---- the glass house above Rue Anoual: white terraces, a face of blue glass, a round tower under a cone of red tiles
function glassHouse(b, bA, lot, lod, g) {
    const D = sideTo(lot, 0.92, 0.38), H = g + 17.4, R = rng(11);
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, f.w > 2 ? 5 : 0, WHITE, 236, L.plaster, 8 + 30, f.w > 4 ? 64 : 0); if (!lod && f.w > 1) for (let k = 1; k < 5; k++) ledge(b, f, 0, f.w, g + 4.3 + (k - 1) * 3.1 - 0.2, 0.22, 0.35, WHITE, true, true); }
    const s0 = D.w * 0.3, s1 = D.w * 0.82, n = 4;                                                       // the glass face, standing out
    boxOn(b, D, s0 - 0.2, s1 + 0.2, g + 3.9, g + 16.2, 0, 0.55, WHITE, L.plaster); for (let k = 0; k < n; k++) for (let h = 0; h < 4; h++) wall(b, D, s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n, g + 4.2 + h * 2.95, g + 7.1 + h * 2.95, 0.58, [70, 112, 150], 255, 0, lod ? K.tex : K.glass, 40 + k * 50 + h * 13, 0, 1);
    roof(b, lot, R, lot.p, H, H - 0.7, WHITE, lod);
    const x = -53.2, z = -56.8, r = 4.1, T = g + 16.6, m = lod ? 12 : 22;                                   // the round tower
    lathe(b, x, lot.y, z, [r, 0, r, T - lot.y], m, WHITE, L.plaster, 0); for (let k = 0; k < 4; k++) lathe(b, x, g + 4.6 + k * 3.1, z, [r + 0.04, 0, r + 0.04, 1.5], m, [58, 72, 84], 0, lod ? K.tex : K.paint, 250);
    lathe(b, x, T, z, [r + 0.75, 0, r + 0.75, 0.16, 0, 2.6], m, RTILE, L.rolling, 0); lathe(b, x, T - 0.02, z, [0, 0, r + 0.75, 0.02], m, RTILE_D, L.plaster, 0, 150);
    if (!lod) lathe(b, x, T + 2.5, z, [0.1, 0, 0.06, 0.5, 0, 0.9], 6, RTILE_D, 0, K.paint);
}

// ---- Dar Al Salaf: white, three floors, arched windows behind bars, small teeth along the top; at the corner a square tower with a tall panel of tiles
function salaf(b, bA, lot, lod, g) {
    const S = sideTo(lot, -0.284, 0.959), W = sideTo(lot, -0.96, -0.28), H = g + 11.2, R = rng(12), RB = [122, 42, 38];
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; const street = i === S.i || i === W.i;
        if (!street || lod) { winwall(b, f, street ? H - 0.35 : H, g, 3, WHITE, 238, L.plaster, 9 + 30, street ? 32 : 0); if (street) merlons(b, f, 0, f.w, H - 0.35, 0.5, 0.32, 0.6, -0.25, 0, WHITE, 1); continue; }
        const n = Math.round(f.w / 3.1), q = f.w / n; wall(b, f, 0, f.w, lot.y, g + 0.05, 0, [206, 204, 196], 195, L.plaster, 0, 0, 0); wall(b, f, 0, f.w, g, g + 0.7, 0.03, [198, 198, 194], 215, L.plaster, 0, 0, 0);
        for (let k = 0; k < n; k++) {
            const s = k * q, m = s + q / 2, P = archPts(m, 0.68, g + 2.45, g + 2.65, 0, 6), door = k === n - 2; archWall(b, f, s, s + q, g, g + 4.0, P, 0, 0.3, WHITE, L.plaster); if (!door) wall(b, f, m - 0.75, m + 0.75, g, g + 1.0, 0.0, WHITE, 235, L.plaster, 0, 0, 0);
            archFill(b, f, P, door ? g : g + 1.0, -0.28, door ? [92, 58, 38] : [44, 50, 56], door ? L.shutter : 0, door ? 0 : K.paint); archBand(b, f, P, 0.14, 0.03, [96, 138, 176], L.plaster); if (!door) for (let e = -2; e <= 2; e++) tube(b, ...at(f, m + e * 0.26, g + 1.0, 0.1), ...at(f, m + e * 0.26, g + 3.0 - Math.abs(e) * 0.12, 0.1), 0.018, 0.018, 3, IRON, 220, 235, K.paint);
        }
        const o = { ...f, base: f.base }; windows(b, bA, o, g + 4.0, 1, 3.5, 3.1, 1.15, 0.5, 2.7, WHITE, null, [236, 234, 226], R); windows(b, bA, o, g + 7.5, 1, H - 0.35 - g - 7.5, 3.1, 1.0, 0.75, 2.45, WHITE, null, [150, 142, 130], R);
        for (let k = 0; k < n; k++) { const m = (k + 0.5) * q; railing(bA, f, m - 0.72, m + 0.72, g + 4.45, g + 5.35, 0.12, RB); boxOn(b, f, m - 0.75, m + 0.75, g + 4.38, g + 4.46, 0, 0.16, [214, 210, 200], L.plaster); }
        ledge(b, f, 0, f.w, g + 3.95, 0.1, 0.06, [150, 176, 202], true, true); merlons(b, f, 0, f.w, H - 0.35, 0.42, 0.26, 0.55, -0.25, 0, WHITE, 0);
    }
    roof(b, lot, R, lot.p, H - 0.35, H - 0.75, WHITE, 1, true);
    const c0 = Math.abs((S.ax - W.ax) + (S.az - W.az)) < 0.5 || Math.hypot(S.ax - W.bx, S.az - W.bz) < 1 ? [S.ax, S.az, 1] : [S.bx, S.bz, -1], hw = 2.9, cx = c0[0] + S.tx * c0[2] * (hw - 0.3) - S.nx * (hw - 0.3), cz = c0[1] + S.tz * c0[2] * (hw - 0.3) - S.nz * (hw - 0.3), T = g + 14.2;
    block(b, cx, cz, S.tx, S.tz, hw, hw, lot.y, T, WHITE, L.plaster); block(b, cx, cz, S.tx, S.tz, hw * 0.62, hw * 0.62, T, T + 2.0, [236, 226, 200], L.plaster); block(b, cx, cz, S.tx, S.tz, hw * 0.68, hw * 0.68, T + 1.85, T + 2.15, WHITE, L.plaster);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block(b, cx + (S.tx * u + S.nx * v) * (hw - 0.3), cz + (S.tz * u + S.nz * v) * (hw - 0.3), S.tx, S.tz, 0.3, 0.3, T, T + 0.95, WHITE, L.plaster);
    if (lod) { const l = quadsOf(SH, 'salaf'); for (const f of [S, W]) { const o = Math.abs(f.nx * S.nx + f.nz * S.nz) > 0.5 ? S : W, X = line(cx + o.nx * hw - o.tx * hw, cz + o.nz * hw - o.tz * hw, o.tx, o.tz, hw * 2, g); put(l, 'salaftile', X, hw - 1.75, hw + 1.75, g + 4.9, g + 12.6, 0.04, 0.12); if (f === S) put(l, 'salaf', X, hw - 1.3, hw + 1.3, g + 3.9, g + 4.55, 0.06, 0.7); } }
}

// ---- Gran Teatro Cervantes, 1913
const TH = [228, 216, 182], TG = [206, 196, 172];
function cervantes(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.736, -0.677), w = F.w, H = g + 12.0, a = w * 0.145, c = w - a, R = rng(13);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3 || i === F.i) continue; winwall(b, f, H - 0.8, g, 3, [218, 208, 184], 228, L.plaster, 6 + 45, 0); }
    wall(b, F, 0, w, lot.y, g + 0.05, 0, TG, 190, L.plaster, 0, 0, 0);
    for (const [s0, s1] of [[0, a], [c, w]]) {                                                        // the corner towers
        const m = (s0 + s1) / 2, T = H + 0.9; boxOn(b, F, s0, s1, g, T, 0, 0.45, TG, L.plaster); ledge(b, line(F.ax + F.tx * s0 + F.nx * 0.45, F.az + F.tz * s0 + F.nz * 0.45, F.tx, F.tz, s1 - s0, g), 0, s1 - s0, T - 0.3, 0.3, 0.2, TH, true, true);
        const P = archPts(m, 1.15, g + 11.0, g + 11.0, 0, lod ? 2 : 6); archFill(b, F, P, g + 8.2, 0.47, [66, 72, 78], 0, lod ? 0 : K.paint); if (!lod) { archBand(b, F, P, 0.2, 0.5, TH, L.plaster); for (const e of [-0.4, 0.4]) boxOn(b, F, m + e - 0.05, m + e + 0.05, g + 8.2, g + 12.0, 0.47, 0.52, [238, 236, 228], L.plaster); for (const e of [9.2, 10.2, 11.1]) boxOn(b, F, m - 1.15, m + 1.15, g + e - 0.05, g + e + 0.05, 0.47, 0.52, [238, 236, 228], L.plaster); }
        for (const h of [4.6, 1.2]) wall(b, F, m - 1.0, m + 1.0, g + h, g + h + 1.9, 0.47, [64, 70, 76], 240, 0, lod ? 0 : K.glass, 120, 0, 1);
    }
    wall(b, F, a, c, g + 3.9, H, 0, TH, 242, L.plaster, 0, 0, 0);
    const n = 5, q = (c - a) / n, o = []; for (let k = 0; k < n; k++) o.push([a + (k + 0.5) * q - q * 0.36, a + (k + 0.5) * q + q * 0.36, g + 0.02, g + 2.9]);                // the doors under the canopy
    wallWithOpenings(b, F, a, c, g, g + 3.92, o, 0.4, [236, 232, 220], L.plaster); o.forEach((e, k) => wall(b, F, e[0], e[1], e[2], e[3], -0.38, k === 0 || k === 4 ? [120, 50, 44] : [70, 76, 82], 240, 0, lod ? 0 : K.glass, 150 + k * 20, 0, 1));
    boxOn(b, F, a + 0.2, c - 0.2, g + 3.5, g + 3.75, 0, 1.6, [150, 146, 138], L.plaster); ledge(b, F, a, c, H - 0.25, 0.25, 0.25, TG, false, false);
    if (lod) put(quadsOf(SH, 'theatre'), 'cervantes', F, a + 0.05, c - 0.05, g + 3.95, g + 3.95 + Math.min(7.7, (c - a - 0.1) * 0.4545), 0.05, 0.1);
    for (let k = 0; k < 9; k++) { const s = a + (k + 0.5) * (c - a) / 9, e = Math.abs(k - 4); if (e === 0) continue; boxOn(b, F, s - 0.75, s + 0.75, H, H + (e < 2 ? 1.25 : 0.9), -0.3, 0.05, TH, L.plaster); if (!lod) boxOn(b, F, s - 0.3, s + 0.3, H + (e < 2 ? 1.25 : 0.9), H + (e < 2 ? 1.6 : 1.15), -0.28, 0.02, TG, L.plaster); }
    const m = w / 2; boxOn(b, F, m - 1.9, m + 1.9, H, H + 0.8, -0.5, 0.25, TG, L.plaster);                                        // the group of figures over the middle: a mask between two muses
    if (!lod) for (const [s, h, r] of [[-1.35, 0.75, 0.34], [-0.75, 1.15, 0.36], [0, 1.5, 0.42], [0.75, 1.15, 0.36], [1.35, 0.75, 0.34]]) { const p = at(F, m + s, 0, -0.1); lathe(b, p[0], H + 0.75, p[2], [r, 0, r * 0.95, h * 0.4, r * 0.6, h * 0.8, r * 0.62, h, r * 0.4, h * 1.25, 0, h * 1.35], 7, [204, 198, 182], L.plaster, 0); }
    roof(b, lot, R, lot.p, H - 0.8, H - 1.2, TG, 1, true); wall(b, line(F.bx - F.nx * 0.3, F.bz - F.nz * 0.3, -F.tx, -F.tz, w, g), 0, w, H - 0.8, H, 0, TG, 215, L.plaster, 0, 0, 0);
    if (!lod) for (let k = 0; k < 6; k++) { const p = at(F, w * (0.06 + k * 0.176), 0, 6.5); lathe(b, p[0], g - 0.6, p[2], [0.62, 0, 0.62, 0.9, 0.48, 1.0, 0.44, 3.7, 0.6, 3.85, 0.6, 4.1, 0.75, 4.2, 0.75, 4.45, 0, 4.46], 12, [220, 212, 188], L.plaster, 0); }      // the thick columns of its forecourt
}

// ---- the Bolsa house: narrow windows in upright strips, its cut corner rising in steps over the name
function bolsa(b, bA, lot, lod, g) {
    const D = sideTo(lot, -0.276, -0.96), BC = [230, 221, 198], H = g + 17.2, T = g + 18.6, R = rng(14);
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; const street = i !== D.i && f.nz < 0.3 && f.w > 8 || (i !== D.i && f.nx < -0.3 && f.w > 8);
        if (i !== D.i && (lod || !street)) { winwall(b, f, H, g, 5, BC, 232, L.plaster, 11 + 60, street ? 96 : 0); if (lod && street) for (let k = 0, n = Math.round(f.w / 2.4); k <= n; k++) boxOn(b, f, Math.min(f.w - 0.2, k * f.w / n), Math.min(f.w, k * f.w / n + 0.2), g + 4.0, H - 2.6, 0, 0.16, BC, L.plaster); continue; }
        wall(b, f, 0, f.w, lot.y, g + 0.05, 0, DARK, 200, L.plaster, 0, 0, 0);
        if (i === D.i) {
            wall(b, f, 0, f.w, g, g + 3.9, 0, [30, 30, 34], 240, 0, K.paint, 0, 0, 0); wall(b, f, f.w / 2 - 1.5, f.w / 2 + 1.5, g + 0.05, g + 2.5, 0.03, [150, 154, 158], 225, L.rolling, 0, 0, 0); wall(b, f, 0, f.w, g + 3.89, T, 0, BC, 244, L.plaster, 0, 0, 0);
            const m = f.w / 2; for (let k = 0; k < 3; k++) wall(b, f, m - 0.75, m + 0.75, g + 4.7 + k * 3.1, g + 6.9 + k * 3.1, 0.02, k ? [92, 62, 48] : [58, 62, 66], 240, 0, lod ? 0 : K.glass, 60 + k * 70, 0, 1);
            for (const e of [-1.05, 0.9]) boxOn(b, f, m + e, m + e + 0.15, g + 4.2, g + 13.9, 0, 0.14, BC, L.plaster); for (let k = 0; k < 3; k++) wall(b, f, m - 1.5 + k * 1.05, m - 0.6 + k * 1.05, T - 2.4, T - 1.6, 0.02, [58, 62, 66], 240, 0, lod ? 0 : K.glass, 90 * k, 0, 1);
            ledge(b, f, 0, f.w, T - 1.35, 0.3, 0.4, BC, true, true); const p = at(f, m, 0, -1.6); block(b, p[0], p[2], f.tx, f.tz, 2.6, 1.9, H - 0.4, T + 0.1, BC, L.plaster); block(b, p[0], p[2], f.tx, f.tz, 1.9, 1.5, T, T + 1.7, BC, L.plaster); block(b, p[0], p[2], f.tx, f.tz, 1.1, 1.0, T + 1.7, T + 2.2, BC, L.plaster);
            if (lod) { const l = quadsOf(SH, 'bolsahouse'); put(l, 'bolsa', f, m - 1.7, m + 1.7, g + 14.6, g + 15.3, 0.04, 0.05); put(l, 'alaoui', f, m - 2.6, m + 2.6, g + 2.55, g + 4.2, 0.12, 0.8); } continue;
        }
        const n = Math.round(f.w / 4.8); for (let k = 0; k < n; k++) { const s0 = k * f.w / n, s1 = s0 + f.w / n; wall(b, f, s0, s0 + 0.3, g, g + 3.9, 0, [30, 30, 34], 235, 0, K.paint, 0, 0, 0); wall(b, f, s1 - 0.3, s1, g, g + 3.9, 0, [30, 30, 34], 235, 0, K.paint, 0, 0, 0); wall(b, f, s0 + 0.3, s1 - 0.3, g, g + 3.0, -0.1, k & 1 ? [150, 154, 158] : [60, 62, 64], 230, k & 1 ? L.rolling : 0, k & 1 ? 0 : K.glass, 200, k & 1 ? 0 : 1, k & 1 ? 0 : 1); wall(b, f, s0 + 0.3, s1 - 0.3, g + 3.0, g + 3.9, 0, [36, 36, 40], 235, 0, K.paint, 0, 0, 0); awning(b, f, s0 + 0.2, s1 - 0.2, g + 3.5, [40, 40, 46]); }
        const nb = windows(b, bA, f, g + 3.9, 3, 3.3, 2.4, 1.15, 0.55, 2.75, BC, null, [214, 212, 204], R); windows(b, bA, f, g + 13.8, 1, H - g - 13.8, 2.4, 1.6, 0.5, 1.4, BC, null, [96, 66, 50], R); for (let k = 0; k <= nb; k++) boxOn(b, f, Math.max(0, k * f.w / nb - 0.1), Math.min(f.w, k * f.w / nb + 0.1), g + 4.2, g + 13.7, 0, 0.16, BC, L.plaster);
        ledge(b, f, 0, f.w, H - 0.9, 0.2, 0.3, BC, true, true);
    }
    roof(b, lot, R, lot.p, H, H - 0.8, BC, lod);
}

// ---- what stands there (placekit.js, landmarks.js KIT)
const THINGS = [], U = [0.932, 0.3625];                    // (U: the way the boulevard runs, west to east)
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); };
    T('C', [[-30.6, -37.6, -1.35], [-21.4, -34.0, -1.0], [-10, -29.6, -1.35], [0.2, -25.8, -1.05], [15.5, -19.2, -1.25]]);
    T('l', [[-37, -40.6, 0.37], [-15.8, -32.4, 0.37], [5.4, -24.2, 0.37], [21.5, -17.2, 0.37]]);
    T('b', [[-26, -32.5, 0.37], [-5, -24.4, 0.37], [11, -18.2, 0.37]]);
    for (let i = 0; i < 9; i++) T('o', [[-38 + i * 8.4 * U[0] + 2, -31.8 + i * 8.4 * U[1] + 0.9, i]]);
    T('y', [[6.5, -33, 0], [-38, -52.5, 0], [69, -44.2, 0]]);
    T('P', [[-13, -62, 0], [24, -56, 0], [36, -50, 0]]); T('T', [[-24, -52, 1], [-30, -58, 2], [16, -46, 3], [30, -34, 4], [44, -62, 5], [58, -74, 6], [-8, -48, 7], [34, -66, 8]]);
    T('g', [[-22, -61, 1], [-26, -63, 1], [-18, -63.5, 1], [-29.5, -48, 0], [-14, -43, 0], [-9, -40, 0], [14, -36, 0], [20, -31, 0], [28, -26, 0], [12, -62, 0], [40, -38, 0], [47, -45, 0]]);
    // the consulate's garden: big trees by the wall, palms before the palace
    T('T', [[-104, -82, 11], [-112, -92, 12], [-118, -46, 13], [-126, -40, 14], [-138, -33, 15], [-152, -30, 16], [-165.4, -24.2, 17], [-182, -30, 18], [-198.6, -25.8, 19], [-214, -26, 20], [-232, -28, 21], [-150, -48, 22], [-196, -60, 23], [-214, -84, 24], [-190, -104, 25], [-168, -108, 26]]);
    T('P', [[-116, -74, 1], [-120.5, -56, 2]]); T('g', [[-111, -70, 0], [-114, -67, 0], [-116, -56.8, 0], [-119.5, -78, 0], [-124, -53.5, 0]]);
    // Place de France: the clipped ficus trees, the bed in the middle of the ring
    T('F', [[-78.5, -44.2, 1], [-70.5, -42.6, 2], [-99.5, -72, 3], [-107.6, -53, 4], [-111.8, -43.5, 5], [-118, -34.2, 6], [-127, -27.5, 7]]); T('i', [[-92.6, -29.8, 0]]);
    T('f', [[-59.1, -40.4, 0.4]]);
}
const kit = { i: (b, bA, x, y, z) => { lathe(b, x, y - 0.1, z, [2.7, 0, 2.7, 0.35, 2.45, 0.35, 2.3, 0.45, 1.2, 0.75, 0, 0.85], 18, [198, 192, 180], L.plaster, 0); lathe(b, x, y + 0.27, z, [2.42, 0, 1.2, 0.36, 0, 0.42], 16, [74, 108, 52], L.grass, 0, 225); return 2.8; } };
const TERRACE = [[-45, -47.3], [-33.5, -42.3], [3.5, -28], [9, -27], [8, -25.4], [25.5, -18.2], [33, -8], [35, 1.4], [13.5, -7.7], [-28, -24], [-51, -34], [-53, -43]];
const WALLT = [[-45, -47.3], [-33.5, -42.3], [3.5, -28], [9, -27], [8, -25.4], [25.5, -18.2]], CONSUL = [[-97.6, -94.2], [-103.6, -69.9], [-106.3, -63.4]], CONSUL2 = [[-108.6, -57.8], [-114.5, -43.3], [-140, -22.5], [-168, -14.5], [-199, -13], [-246, -13]], RUB = [216, 200, 170], CW = [238, 226, 194];
// the walls and the paving, on the ground as it is drawn
function chunk(b, bA, sb, ux, uz, ground, here) {
    if (ux < 40 && ux + 64 > -60 && uz < 8 && uz + 64 > -56) {
        wallRun(sb, WALLT, ground, here, { h: 0.78, t: 0.55, col: RUB, layer: L.curb, top: [226, 216, 194], side: 1 });
        strips(b, TERRACE, 13.6, -5.5, U[0], U[1], 2.5, 0.34, [168, 104, 80], L.cobble, ground, here);
    }
    if (ux < -90 && ux + 64 > -250 && uz < 0 && uz + 64 > -100) {
        const tall = { h: 2.45, t: 0.4, col: CW, coping: [52, 112, 78], side: -1 }, low = { h: 1.55, t: 0.4, col: CW, rail: 1.0, bA, side: -1 }, l1 = Math.hypot(6, 24.3), l2 = Math.hypot(2.7, 6.5);
        wallRun(sb, CONSUL, ground, here, { ...low, from: 0, to: l1 }); wallRun(sb, CONSUL, ground, here, { ...tall, from: l1, to: l1 + l2 }); wallRun(sb, CONSUL2, ground, here, { ...tall, from: 0, to: 6.26 }); wallRun(sb, CONSUL2, ground, here, { ...low, from: 6.26, to: 999 });
        if (here(-107.4, -60.6)) {                                                                       // the gate: two pillars, two leaves of iron
            const F = line(-108.6, -57.8, 0.3797, -0.9251, 6.05, 0), y = ground(-106.2, -60.1); for (const s of [0.1, 5.95]) { const p = at(F, s, 0, 0); block(b, p[0], p[2], F.tx, F.tz, 0.32, 0.32, y - 0.4, y + 2.9, CW, L.plaster); block(b, p[0], p[2], F.tx, F.tz, 0.42, 0.42, y + 2.9, y + 3.05, [226, 210, 172], L.plaster); }
            railing(bA, F, 0.4, 5.65, y + 0.08, y + 2.7, 0, IRON); railing(bA, F, 0.4, 5.65, y + 0.08, y + 1.0, 0.02, IRON); boxOn(b, F, 2.98, 3.08, y, y + 2.75, -0.04, 0.04, IRON, 0, K.paint);
        }
    }
    if (here(-78, -56)) {                                                                                // the hoardings on the roof of the Gran Cafe de Paris
        const y = ground(-78, -44) + 11.0; for (const [x, z, a] of [[-82.5, -55, 0.95], [-76.8, -52.6, 1.25], [-85.5, -61, 0.2]]) { const F = hoarding(b, x, y, z, Math.cos(a) * 0.4 + 0.1, Math.sin(a) + 0.2, 5.4, 2.7, [226, 228, 230]); const l = quadsOf(SH, 'h' + x); F.base = y; put(l, 'hoard', F, 0.05, F.w - 0.05, y + 1.25, y + 3.85, 0.03, 0.35); }
    }
}

export const pasteur = {
    id: 'pasteur', box: [-262, -299, 340, 200], things: THINGS, kit, chunk,
    draw: { 10: consulate, 11: glassHouse, 12: salaf, 13: cervantes, 14: bolsa },
    lamp: (x, z) => x > 255 && x < 345 && z > 60 && z < 210 ? streetLantern : inPoly([[-120, -80], [40, -30], [170, 30], [262, 70], [262, 130], [165, 90], [-10, 20], [-120, 10]], x, z) ? twinLamp : null
};

