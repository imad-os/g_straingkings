// (step 8 of docs/XBOX_TV_PLAN.md, group 4) Iberia: Place du Koweit with the Mohammed V mosque, its great minaret and its stone gate, and the cathedral, shaped from photos (Wikimedia
// Commons; looked at, nothing copied) on the real outlines (OpenStreetMap). Both are shown with respect: nothing of the story happens there. The other houses: tools/lib/real-marchan.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, roof } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand, archFill, hipRoof, lathe, merlons, TILE } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, carve, lozenge, arch } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, sideTo, line, block, around, middle, strips } from '../placekit.js';

const STONE = [214, 188, 142], STONE_D = [186, 156, 110], PALE = [243, 242, 237], CONC = [226, 220, 210];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 25, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
const SHOPS = [[-841, -98, 'iberia', 4.6, 3.15], [-857, -95, 'baraka', 4.6, 3.15], [-820, -116, 'bennys', 4.4, 3.15], [-780, -106, 'bmci', 5, 3.15], [-789, -103, 'cfg', 4.4, 3.15], [-763, 18, 'glasgow', 4.4, 3.15], [-709, 25, 'pollock', 4.4, 3.15], [-723, -221, 'carrefour', 6, 3.15], [-940, -315, 'lmp', 4, 3.15], [-836, -212, 'hiberia', 5, 6.4], [-833, 36, 'cervantes', 6, 5.4], [-759, 42, 'oasis', 4.8, 3.15]];
const CELLS = [
    // the minaret: a net of lozenges cut in brown stone, the three small arched windows one over the other, the frieze under its teeth
    ['net', 130, 560, (c, w, h) => { c.fillStyle = '#a58b69'; c.fillRect(0, 0, w, h); c.lineWidth = 3.4; for (const [o, k] of [[1.6, '#84694a'], [0, '#c6ad88']]) { c.strokeStyle = k; c.beginPath(); for (let i = -h; i < w; i += 18.5) { c.moveTo(i, o); c.lineTo(i + h, h + o); c.moveTo(i + h, o); c.lineTo(i, h + o); } c.stroke(); } for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) { const x = w / 2 + i * 14, y = 66 + j * 146; c.fillStyle = '#c9b18c'; arch(c, x, y + 2, 13, 27); c.fill(); c.fillStyle = '#2b2620'; arch(c, x, y, 9, 23); c.fill(); } }],
    ['frieze', 150, 60, (c, w, h) => { c.fillStyle = '#9b8160'; c.fillRect(0, 0, w, h); carve(c, 0, 0, w, h, 12, '#7f6546', '#bfa47d'); c.fillStyle = '#2b2620'; for (let i = -1; i < 2; i++) c.fillRect(w / 2 + i * 13 - 4, 22, 8, 16); }],
    // the stone gate: carving round the arch, the red-brown leaves
    ['spandrel', 300, 210, (c, w, h) => { c.fillStyle = '#d3b98c'; c.fillRect(0, 0, w, h); carve(c, 4, 4, w - 8, h - 8, 13, '#a98a5a', '#ead6ae'); c.strokeStyle = '#b89a68'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); }],
    ['leaves', 150, 210, (c, w, h) => { c.fillStyle = '#7a3233'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5f2527'; c.lineWidth = 2; for (let y = 12; y < h; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = '#531f21'; c.fillRect(w / 2 - 1.5, 0, 3, h); c.fillStyle = '#d2ae62'; c.fillRect(w / 2 - 12, h * 0.6, 6, 9); c.fillRect(w / 2 + 6, h * 0.6, 6, 9); }],
    ['stalac', 300, 60, (c, w, h) => { c.fillStyle = '#c4a878'; c.fillRect(0, 0, w, h); for (let j = 0; j < 3; j++) for (let i = 0; i < 26; i++) { const x = i * 12 + (j & 1 ? 6 : 0), y = 16 + j * 18; c.fillStyle = '#8b6d42'; arch(c, x, y + 4, 9, 15); c.fill(); c.fillStyle = '#e6d0a4'; c.fillRect(x + 4, y - 11, 3, 15); } }],
    // the cathedral: tall windows of coloured glass in lead, the round one, the lattice of its belfry
    ['glass', 46, 210, (c, w, h) => { const R = rng(12), C = ['#4a2f2a', '#5b3a22', '#2f3a52', '#6a4526', '#3a2a34', '#7a5a30']; c.fillStyle = '#241d1c'; c.fillRect(0, 0, w, h); for (let j = 0; j < 14; j++) for (let i = 0; i < 3; i++) { c.fillStyle = C[R() * 6 | 0]; c.fillRect(2 + i * 14.6, 2 + j * 14.8, 12.6, 12.8); } }],
    ['rose', 110, 110, (c, w, h) => { c.fillStyle = '#d8d2c6'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2430'; c.beginPath(); c.arc(w / 2, h / 2, 50, 0, 7); c.fill(); const C = ['#c25a86', '#7a4aa0', '#e0b04a', '#4a78b0']; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.fillStyle = C[i & 3]; c.beginPath(); c.arc(w / 2 + Math.cos(a) * 36, h / 2 + Math.sin(a) * 36, 6, 0, 7); c.fill(); lozenge(c, w / 2 + Math.cos(a) * 21, h / 2 + Math.sin(a) * 21, 4, 5); c.fill(); } c.fillStyle = '#e8d08a'; c.beginPath(); c.arc(w / 2, h / 2, 8, 0, 7); c.fill(); }],
    ['wood', 60, 90, (c, w, h) => { c.fillStyle = '#6a4326'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4b2d18'; c.lineWidth = 2; for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) c.strokeRect(4 + i * 28, 4 + j * 22, 24, 18); }],
    B('iberia', 230, '#26301f', '#f0dfb0', 'CAFÉ IBERIA', 'مقهى'), PH('baraka', 250, 'PHARMACIE AL BARAKA', 'صيدلية'), B('bennys', 220, '#8a1f22', '#fff1d2', "BENNY'S CAFÉ", 'مقهى'), B('bmci', 290, '#f5f8f4', '#0c7a4d', 'BMCI', 'بنك', '#0c7a4d'), B('cfg', 230, '#1d2a44', '#ffffff', 'CFG BANK', 'بنك'), B('glasgow', 220, '#1d3a5c', '#f2ead2', 'CAFÉ GLASGOW', 'مقهى'),
    B('pollock', 220, '#f3eee4', '#2a2a2c', 'CAFÉ POLLOCK', 'مقهى', '#b0442c'), B('carrefour', 300, '#f4f6f9', '#1b4a9a', 'CARREFOUR MARKET', 'سوبر ماركت', '#c8262c'), B('lmp', 210, '#2b1d18', '#e6c890', 'LMP CAFÉ', 'مقهى'), B('hiberia', 270, '#f4f2ec', '#8a5a1c', 'IBERIA', 'فندق', '#8a5a1c'), B('cervantes', 330, '#f7f5f1', '#b3202a', 'INSTITUTO CERVANTES', 'معهد', '#b3202a'), B('oasis', 250, '#1f7a46', '#ffffff', 'SUPERMARCHÉ OASIS', 'سوبر ماركت')
];
const SH = newSheet({ x: -740, z: -80, near: 470, cells: CELLS, shops: SHOPS, box: [-980, -340, -540, 80] });

// ---- 61 the mosque: white walls with blind arches and small windows, long green roofs in rows over the halls, the court open between them
function mosque(b, bA, lot, lod, g) {
    const H = g + 7.2, c = middle(lot), F = sideTo(lot, 0.16, -0.987);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, 0, PALE, 238, L.plaster, 7, 0); ledge(b, f, 0, f.w, H - 0.5, 0.3, 0.2, WHITE, true, true); const n = Math.max(1, Math.round(f.w / 5.2)), q = f.w / n;
        if (f.w > 6) for (let k = 0; k < n; k++) { const s = (k + 0.5) * q, P = archPts(s, 1.35, g + 3.3, g + 3.6, 0.2, lod ? 3 : 7); archFill(b, f, P, g + 1.1, 0.03, [206, 212, 206], 0, 0); if (!lod) { archBand(b, f, P, 0.24, 0.08, WHITE, L.plaster); boxOn(b, f, s - 1.5, s + 1.5, g + 0.95, g + 1.12, 0, 0.14, [58, 122, 86], L.plaster); wall(b, f, s - 0.5, s + 0.5, g + 1.7, g + 3.9, 0.05, [60, 72, 74], 225, L.plaster, 0, 0, 0); } }
        if (f.w > 6) { b.two = true; const a = at(f, 0, H, 0.55), e = at(f, f.w, H, 0.55), u = at(f, f.w, H + 1.5, -1.5), v = at(f, 0, H + 1.5, -1.5); face(b, a, e, u, v, f.nx, 1, f.nz, TILE, 236, L.rolling, 0, f.w * 0.5, true); b.two = false; } }
    roof(b, lot, rng(61), lot.p, H + 0.4, H, [222, 220, 212], 1, true);
    // (along the front, u to the west; v into the block)
    const M = (u, v) => [c[0] + F.tx * u - F.nx * v, c[1] + F.tz * u - F.nz * v]; for (let k = 0; k < 5; k++) { const p = M(24 - k * 11.4, -4); block(b, p[0], p[1], F.nx, F.nz, 19, 4.6, H, H + 1.7, PALE, L.plaster); hipRoof(b, p[0], p[1], F.nx, F.nz, 19, 4.6, 0.5, H + 1.75, 3.0, TILE, [150, 104, 56]); }
    { const p = M(-1, 0); block(b, p[0], p[1], F.tx, F.tz, 4.8, 4.8, H, H + 5.2, PALE, L.plaster); hipRoof(b, p[0], p[1], F.tx, F.tz, 4.8, 4.8, 0.6, H + 5.25, 4.0, TILE, [150, 104, 56]); tube(b, p[0], H + 9.1, p[1], p[0], H + 11, p[1], 0.06, 0.03, 5, [196, 160, 84], 230, 240, K.paint); }
}
// ---- 62 the great minaret: white edges, the brown net between them, the frieze and its white teeth, the lantern, three balls
function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), f0 = frame(lot.p, 0, lot.y), l = quadsOf(SH, 'minaret'), hw = f0.w / 2, T = g + 45, BR = [165, 139, 105];
    for (const f of around(c[0], c[1], f0.tx, f0.tz, hw, hw, g)) {
        const w = f.w; wall(b, f, 0, w, lot.y - 0.5, T, 0, PALE, 242, L.plaster, 0, 0, 0); wall(b, f, 1.35, w - 1.35, g + 5.2, T - 2.2, 0.02, BR, 236, L.plaster, 0, 0, 0); put(l, 'net', f, 1.35, w - 1.35, g + 5.2, T - 2.2, 0.05, 0.06); boxOn(b, f, -0.1, w + 0.1, T, T + 0.3, 0, 0.14, PALE, L.plaster);
        wall(b, f, 0, w, T, T + 3.6, 0.02, BR, 236, L.plaster, 0, 0, 0); put(l, 'frieze', f, 0, w, T + 0.3, T + 3.4, 0.05, 0.06); boxOn(b, f, -0.12, w + 0.12, T + 3.4, T + 3.8, 0, 0.16, PALE, L.plaster); merlons(b, f, 0, w, T + 3.8, 0.8, 0.45, 1.1, -0.35, 0.1, PALE, 1);
    }
    const t = T + 3.8, h = hw * 0.5; block(b, c[0], c[1], f0.tx, f0.tz, hw, hw, T + 3.4, t + 0.02, PALE, L.plaster); block(b, c[0], c[1], f0.tx, f0.tz, h, h, t, t + 7.4, PALE, L.plaster); for (const f of around(c[0], c[1], f0.tx, f0.tz, h, h, t)) { wall(b, f, 0.6, f.w - 0.6, t + 1, t + 6.2, 0.03, BR, 236, L.plaster, 0, 0, 0); put(l, 'frieze', f, 0.6, f.w - 0.6, t + 3.8, t + 6.2, 0.05, 0.06); merlons(b, f, 0, f.w, t + 7.4, 0.6, 0.35, 0.8, -0.3, 0.05, PALE, 1); }
    lathe(b, c[0], t + 7.4, c[1], [1.35, 0, 1.4, 0.5, 1.1, 1.3, 0.5, 1.9, 0.06, 2.1], lod ? 6 : 12, PALE, L.plaster, 0, 238); tube(b, c[0], t + 9.4, c[1], c[0], t + 13, c[1], 0.07, 0.03, 5, [70, 78, 72], 220, 235, K.paint); for (const [y, r] of [[9.6, 0.42], [10.6, 0.33], [11.45, 0.23]]) lathe(b, c[0], t + y, c[1], [0.02, 0, r, r, 0.02, r * 2], lod ? 5 : 9, [74, 86, 78], 0, K.paint, 235);
}
// ---- 63 the gate to the square: carved stone, a horseshoe arch, tall red-brown leaves, rows of small stone arches under a green roof
function gate(b, bA, lot, lod, g) {
    const F = sideTo(lot, -0.987, -0.159), w = F.w, m = w / 2, H = g + 8.6, l = quadsOf(SH, 'gate'), P = archPts(m, 1.95, g + 3.9, g + 4.5, 0.15, lod ? 4 : 11), c = middle(lot);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (i !== F.i) wall(b, f, 0, f.w, lot.y - 0.5, H, 0, STONE, 228, L.curb, 0, 0, 0); }
    if (lod) { wall(b, F, 0, w, lot.y - 0.5, H, 0, STONE, 238, L.curb, 0, 0, 0); archFill(b, F, P, g, 0.03, [122, 50, 51], 0, 0); }
    else { wall(b, F, 0, w, lot.y - 0.5, g + 0.02, 0, STONE, 215, L.curb, 0, 0, 0); archWall(b, F, 0, w, g, H, P, 0, 0.9, STONE, L.curb); archBand(b, F, P, 0.42, 0.1, STONE_D, L.curb); wall(b, F, m - 2.2, m + 2.2, g, g + 6.7, -0.9, [122, 50, 51], 225, L.plaster, 0, 0, 0); put(l, 'leaves', F, m - 2.0, m + 2.0, g + 0.05, g + 6.4, -0.86, 0.05);
        // (the carving stands round the arch, not over it: two sides and a top)
        put(l, 'spandrel', F, m - 3.1, m + 3.1, g + 6.75, g + 7.35, 0.05, 0.08); for (const s of [0.05, w - 0.85]) { boxOn(b, F, s, s + 0.8, g, H - 0.9, 0, 0.45, STONE, L.curb); for (let y = g + 0.9; y < H - 1.4; y += 0.85) boxOn(b, F, s + 0.12, s + 0.68, y, y + 0.6, 0.45, 0.5, STONE_D, L.curb); }
        boxOn(b, F, m - 3.3, m + 3.3, g + 7.35, g + 7.5, 0, 0.16, STONE_D, L.curb); }
    boxOn(b, F, -0.1, w + 0.1, H - 0.95, H, -0.5, 0.75, STONE, L.curb); put(l, 'stalac', F, 0, w, H - 0.95, H - 0.05, 0.79, 0.08); hipRoof(b, c[0], c[1], F.tx, F.tz, w / 2, F.w / 2 + 0.1, 0.95, H, 3.6, TILE, STONE_D);
    for (let k = 0; k < 4; k++) boxOn(b, F, -2.5 - k * 0.4, w + 2.5 + k * 0.4, g - 1.4, g + 0.02 - k * 0.16, 0, 2.2 + k * 0.4, [190, 176, 150], L.curb);
}
// ---- 60 the cathedral: a long pale hall, gables with a deep round arch, tall thin windows, the low dome, a fluted tower with an open belfry and a dark spire
function cathedral(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.888, -0.459), N = sideTo(lot, -0.41, -0.912), H = g + 12.4, l = quadsOf(SH, 'cathedral'), c = middle(lot), DK = [74, 66, 62], W = [236, 230, 220], R = rng(60), w = F.w;
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, 0, W, 240, L.plaster, 7, 0); ledge(b, f, 0, f.w, H - 0.15, 0.3, 0.14, W, true, true); if (f.w < 9 && f.w > 5) put(l, 'glass', f, f.w / 2 - 0.7, f.w / 2 + 0.7, g + 3.2, g + 10.4, 0.05, 0.3); }
    roof(b, lot, R, lot.p, H, H - 0.2, W, 1, true);
    // a gable on a side: from s0 to s1, its deep round arch at m with radius r
    const gable = (f, s0, s1, m, r, inside) => { const t = H + 2.0, P = archPts(m, r, g + 5.2 + (4 - r), g + 5.2 + (4 - r), 0, lod ? 6 : 12), V = line(f.ax + f.nx * 0.8, f.az + f.nz * 0.8, f.tx, f.tz, f.w, g); side(b, V, s0, g - 1, H, -0.8, 0, -1, W, 226, L.plaster, 0); side(b, V, s1, g - 1, H, -0.8, 0, 1, W, 226, L.plaster, 0);
        archWall(b, V, s0, s1, g - 1, H, P, 0, 1.4, W, L.plaster); wall(b, V, m - r - 0.2, m + r + 0.2, g - 1, g + 10.5, -1.4, [206, 196, 184], 190, L.plaster, 0, 0, 0); const k = (s0 + s1) / 2, A = at(V, s0, H, 0), B2 = at(V, s1, H, 0), C = at(V, k, t, 0); face(b, A, B2, C, C, f.nx, 0, f.nz, W, 240, L.plaster, 0); b.two = true; for (const [p, q] of [[A, C], [C, B2]]) face(b, p, q, [q[0] - f.nx * 9, q[1], q[2] - f.nz * 9], [p[0] - f.nx * 9, p[1], p[2] - f.nz * 9], 0, 1, 0, [150, 136, 124], 232, L.plaster, 0); b.two = false; inside(V, m); };
    gable(F, 0, 10, 5.4, 3.0, (V, m) => { wall(b, V, m - 1.2, m + 1.2, g, g + 5.4, -1.36, DK, 200, L.plaster, 0, 0, 0); }); gable(F, 28.2, 40.2, 36, 4, (V, m) => { put(l, 'glass', V, m - 0.7, m + 0.7, g + 2.4, g + 8, -1.36, 0.3); });
    for (const s of [19.6, 21.9, 24.2, 26.5, 41.4, 43.0]) if (s < w - 0.5) { boxOn(b, F, s - 0.85, s - 0.68, g + 2.2, g + 9.6, 0, 0.12, W, L.plaster); boxOn(b, F, s + 0.68, s + 0.85, g + 2.2, g + 9.6, 0, 0.12, W, L.plaster); wall(b, F, s - 0.68, s + 0.68, g + 2.3, g + 9.4, 0.02, DK, 220, L.plaster, 0, 0, 0); put(l, 'glass', F, s - 0.62, s + 0.62, g + 2.5, g + 9.2, 0.05, 0.35); }
    gable(N, N.w / 2 - 8.5, N.w / 2 + 8.5, N.w / 2, 4.4, (V, m) => { for (const k of [-2.7, 0, 2.7]) put(l, 'wood', V, m + k - 0.95, m + k + 0.95, g + 0.05, g + 3.2, -1.36, 0.1); put(l, 'rose', V, m - 1.8, m + 1.8, g + 4.6, g + 8.2, -1.36, 0.45); });
    // the dome on its ring of round-headed windows
    { const p = at(F, 27, 0, -11.5), y = H + 0.1; lathe(b, p[0], y, p[2], [8.6, 0, 8.6, 1.5], lod ? 12 : 24, W, L.plaster, 0, 236); lathe(b, p[0], y + 1.5, p[2], [8.8, 0, 8.5, 0.5, 6.9, 1.7, 4.4, 2.8, 1.6, 3.4, 0.02, 3.5], lod ? 12 : 24, [92, 84, 80], L.plaster, 0, 236); if (!lod) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, x = Math.cos(a), z = Math.sin(a), q = line(p[0] + x * 8.7 + z * 1.2, p[2] + z * 8.7 - x * 1.2, -z, x, 2.4, y); if (q.nx * x + q.nz * z < 0) continue; archFill(b, q, archPts(1.2, 1.05, y + 0.4, y + 0.4, 0, 5), y + 0.15, 0.03, [70, 72, 78], 0, 0); } }
    // the tower beside its long side
    const q = at(F, 14, 0, 1.6), S = around(q[0], q[2], F.tx, F.tz, 3.35, 3.35, g), T = g + 23.5; block(b, q[0], q[2], F.tx, F.tz, 3.2, 3.2, lot.y - 1, T, CONC, L.plaster);
    for (const f of S) { const n = 9, e = f.w / n; for (let k = 0; k < n; k++) boxOn(b, f, k * e + e * 0.22, k * e + e * 0.78, lot.y - 1, T - 0.3, -0.2, 0, WHITE, L.plaster); boxOn(b, f, 0, f.w, T - 0.3, T + 0.1, -0.3, 0.12, WHITE, L.plaster); boxOn(b, f, 0, 0.42, T, T + 6.2, -0.42, 0, WHITE, L.plaster); boxOn(b, f, 0, f.w, T + 5.7, T + 6.3, -0.42, 0.06, WHITE, L.plaster); }
    for (const f of around(q[0], q[2], F.tx, F.tz, 1.9, 1.9, T)) for (let k = 0; k <= 4; k++) { boxOn(b, f, k * 0.9 - 0.02, k * 0.9 + 0.22, T, T + 5.9, -0.12, 0.02, CONC, L.plaster); if (k < 4 && !lod) boxOn(b, f, 0, f.w, T + 1 + k * 1.25, T + 1.2 + k * 1.25, -0.1, 0.0, CONC, L.plaster); }
    { const y = T + 6.2, P = around(q[0], q[2], F.tx, F.tz, 2.5, 2.5, y), t = [q[0], y + 13.2, q[2]]; for (const f of P) { const a = at(f, 0, y, 0), e = at(f, f.w, y, 0); face(b, a, e, t, t, f.nx, 0.2, f.nz, [104, 82, 74], 234, L.plaster, 0); } block(b, q[0], q[2], F.tx, F.tz, 0.05, 0.05, y + 13, y + 16.4, [60, 58, 58], L.plaster); block(b, q[0], q[2], F.tx, F.tz, 0.75, 0.05, y + 15.1, y + 15.22, [60, 58, 58], L.plaster); }
    void c; void flat;
}

const things = [];
for (const [x, z] of [[-797, -68], [-790, -58], [-795, -46], [-788, -16], [-796, -30]]) things.push(['p', x, z, 0]); for (const [x, z] of [[-783, -66], [-781, -52], [-786, -44], [-783, -17], [-789, -20]]) things.push([x > -784 ? 'T' : 'P', x, z, 0]);
for (const [x, z, a] of [[-828.6, -83, 0.3], [-824.5, -78.6, 0.3], [-820.4, -83, 0.3], [-824.5, -87.6, 0.3]]) things.push(['f', x, z, a]); things.push(['P', -824.5, -83, 0]);
for (const [x, z] of [[-801, -56], [-797, -20], [-774.1, -78.4]]) things.push(['l', x, z, 0]); for (const [x, z] of [[-584, -160], [-572, -166], [-594, -154]]) things.push(['P', x, z, 0]); for (const [x, z] of [[-550.3, -128], [-546, -118], [-560, -146]]) things.push(['y', x, z, 0]);
export default {
    id: 'iberia', box: [-1000, -370, -500, 180], draw: { 60: cathedral, 61: mosque, 62: minaret, 63: gate }, things,
    chunk(b, bA, sb, ux, uz, ground, here) { strips(sb, [[-806, -74], [-774, -73], [-776, -38], [-784, -36], [-786, -26], [-777, -24], [-777, -13], [-793, -10], [-799, -40]], -790, -40, -0.987, -0.159, 5.2, 0.35, [150, 146, 138], L.paving, ground, here); }
};
