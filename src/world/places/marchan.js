// (step 8 of docs/XBOX_TV_PLAN.md, group 4) The Marchan, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real outlines (OpenStreetMap): Cafe Hafa with its little
// door, its stairs and its white terraces down the cliff, the Mendoub's white palace under green tiles, the palace of pale stone in its garden. The other houses: tools/lib/real-marchan.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, flat, ledge, winwall, roof } from '../facade.js';
import { at, boxOn, archPts, archBand, archFill, tileEave, hipRoof, lathe } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, carve } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, sideTo, line, block, middle, wallRun, streetLantern } from '../placekit.js';
import { TOP, DEEP, N, X0, S0, S1, H0, floorY, zAt } from './hafa-line.js';

const SKY = [142, 196, 214], RED = [168, 84, 66], SAND = [214, 200, 172], PALE = [232, 226, 212];
const CELLS = [
    ['hafa', 250, 120, (c, w, h) => { c.fillStyle = '#eceff0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8c9296'; c.lineWidth = 5; c.strokeRect(2, 2, w - 4, h - 4); txt(c, 'مقهى الحافة', w / 2, 24, 30, '#2a2f86', w * 0.8, 700); txt(c, 'CAFE HAFA', w / 2, 72, 42, '#2a2f86', w * 0.9); txt(c, 'A été fondée 1921', w / 2, 104, 19, '#26282c', w * 0.8, 700); }],
    ['wall', 110, 150, (c, w, h) => { c.fillStyle = '#e9ecec'; c.fillRect(0, 0, w, h); const T = ['CAFE', 'HAFA', 'FONDÉ', '1921']; for (let i = 0; i < 4; i++) txt(c, T[i], w * 0.5 + (i & 1 ? 8 : -4), 22 + i * 35, 27, '#4c4a46', w * 0.86); }],
    ['net', 160, 200, (c, w, h) => { c.fillStyle = '#c9b48f'; c.fillRect(0, 0, w, h); carve(c, 4, 4, w - 8, h - 8, 14, '#b59c74', '#dccba8'); }],
    ['niche', 120, 230, (c, w, h) => { c.fillStyle = '#d9d2c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#a98f66'; c.beginPath(); c.moveTo(22, h); c.lineTo(22, 110); for (const [x, y] of [[30, 92], [22, 84], [38, 62], [44, 40], [60, 18], [76, 40], [82, 62], [98, 84], [90, 92]]) c.lineTo(x, y); c.lineTo(98, 110); c.lineTo(98, h); c.closePath(); c.fill(); carve(c, 34, 60, 52, 44, 11, '#93794f', '#c8b083'); c.fillStyle = '#3a342c'; c.fillRect(42, 112, 36, 38); c.strokeStyle = '#d2ae62'; c.lineWidth = 3; c.strokeRect(42, 112, 36, 38); c.fillStyle = '#e4dfd0'; c.fillRect(28, 160, 64, 70); c.fillStyle = '#7ab5a4'; c.fillRect(34, 168, 52, 62); c.fillStyle = '#5b9484'; c.fillRect(59, 168, 2, 62); }],
    ['mwin', 60, 110, (c, w, h) => { c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#4d6670'; c.beginPath(); c.moveTo(12, h - 8); c.lineTo(12, 36); c.arc(30, 36, 18, Math.PI, 0); c.lineTo(48, h - 8); c.closePath(); c.fill(); c.strokeStyle = '#f7f7f4'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(30, 18); c.lineTo(30, h - 8); c.moveTo(12, 54); c.lineTo(48, 54); c.moveTo(12, 76); c.lineTo(48, 76); c.stroke(); }],
    ['restaurant', 230, 50, (c, w, h) => board(c, w, h, '#1f5fa8', '#ffffff', 'HAFA MAR', 'مطعم')]
];
const SH = newSheet({ x: -1040, z: -1140, near: 420, cells: CELLS, shops: [], box: [-1360, -1260, -880, -1020] });

// ---- 64 the Mendoub's palace: white, a middle part with a high door under a green roof, windows in pairs under little green eaves, a white balustrade along the roof
function mendoub(b, bA, lot, lod, g) {
    const F = sideTo(lot, -0.36, 0.93), H = g + 8.6, w = F.w, m = w * 0.5, l = quadsOf(SH, 'mendoub'), R = rng(64);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, i === F.i ? 0 : f.w > 5 ? 3 : 0, WHITE, 240, L.plaster, 7, 0); wall(b, f, 0, f.w, H, H + 0.9, 0, WHITE, 240, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, H - 0.1, 0.22, 0.16, WHITE, true, true); if (!lod) for (let s = 0.5; s < f.w - 0.3; s += 0.62) wall(b, f, s, s + 0.26, H + 0.22, H + 0.72, 0.01, [196, 200, 200], 200, L.plaster, 0, 0, 0); }
    roof(b, lot, R, lot.p, H, H - 0.1, WHITE, 1, true);
    const c0 = m - 4.4, c1 = m + 4.4; boxOn(b, F, c0, c1, g - 0.5, H + 0.9, -1, 0.9, WHITE, L.plaster); const V = line(F.ax + F.nx * 0.9, F.az + F.nz * 0.9, F.tx, F.tz, w, g), q = at(F, m, 0, -2.6); block(b, q[0], q[2], F.tx, F.tz, 4.4, 3.5, H + 0.5, H + 2.9, WHITE, L.plaster); hipRoof(b, q[0], q[2], F.tx, F.tz, 4.4, 3.5, 0.5, H + 2.9, 2.0, [58, 128, 88], WHITE);
    const D = archPts(m, 1.15, g + 2.3, g + 2.3, 0, lod ? 3 : 7); archFill(b, V, D, g, 0.03, [92, 66, 44], 0, 0); archBand(b, V, D, 0.45, 0.08, [226, 226, 220], L.plaster); if (!lod) boxOn(b, V, m - 1.8, m + 1.8, g + 3.9, g + 4.1, 0, 0.3, WHITE, L.plaster);
    const eave = (f, s, h, r) => { if (lod) boxOn(b, f, s - r, s + r, h, h + 0.35, 0, 0.55, [58, 128, 88], L.plaster); else tileEave(b, f, s - r, s + r, h, 0.6, 0.02, 0.42, 0, 0); };
    for (const [y, u] of [[0.9, 1], [4.9, 0]]) for (const s of [2.4, 5.0, 8.2, w - 8.2, w - 5.0, w - 2.4]) { if (s > c0 - 1.4 && s < c1 + 1.4) continue; for (const k of [-0.62, 0.62]) put(l, 'mwin', F, s + k - 0.52, s + k + 0.52, g + y, g + y + 2.0, 0.04, 0.45); eave(F, s, g + y + 2.25, 1.35); void u; }
    for (const s of [m - 2.9, m, m + 2.9]) { put(l, 'mwin', V, s - 0.62, s + 0.62, g + 4.9, g + 7.2, 0.04, 0.45); eave(V, s, g + 7.45, 0.95); } for (const s of [m - 2.9, m + 2.9]) put(l, 'mwin', V, s - 0.5, s + 0.5, g + 0.9, g + 2.9, 0.04, 0.45);
}
// ---- 65 the palace in the garden: a broad house of pale stone, tall thin pillars before panels of carved stone, the royal door in a pointed niche, broad steps
function palace(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.95, 0.31), H = g + 12.4, w = F.w, m = w / 2, l = quadsOf(SH, 'palace'); for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3) { winwall(b, f, i === F.i ? H : g + 10, g, i === F.i ? 0 : f.w > 8 ? 2 : 0, i === F.i ? PALE : SAND, 235, L.plaster, 6, 0); } }
    roof(b, lot, rng(65), lot.p, g + 10, g + 9.6, SAND, 1, true); const e0 = m - Math.min(m, 17), e1 = m + Math.min(m, 17); boxOn(b, F, e0, e1, g + 9.6, H + 0.8, -9, 0.9, PALE, L.plaster); flat(b, F, e0, e1, 0, 0.9, g + 9.6, false, PALE, 150, L.plaster, 0); boxOn(b, F, e0 - 0.15, e1 + 0.15, H + 0.55, H + 0.9, -9.1, 1.05, SAND, L.plaster);
    const n = 6, q = (e1 - e0) / n; for (let k = 0; k <= n; k++) boxOn(b, F, e0 + k * q - 0.42, e0 + k * q + 0.42, g + 0.2, g + 9.62, 0, 0.85, PALE, L.plaster);
    for (let k = 0; k < n; k++) { const s = e0 + (k + 0.5) * q; if (k === 0 || k === n - 1) { wall(b, F, s - 0.8, s + 0.8, g + 1.4, g + 8.6, 0.05, [54, 74, 86], 225, L.plaster, 0, 0, 0); continue; } wall(b, F, s - q / 2 + 0.42, s + q / 2 - 0.42, g + 0.2, g + 9.6, 0.02, [201, 180, 143], 230, L.plaster, 0, 0, 0); put(l, 'net', F, s - q / 2 + 0.6, s + q / 2 - 0.6, g + 4.4, g + 9.3, 0.05, 0.12); if (k !== 2 && k !== 3) { boxOn(b, F, s - 1, s + 1, g + 1.2, g + 3.8, 0, 0.14, PALE, L.plaster); wall(b, F, s - 0.6, s + 0.6, g + 1.6, g + 3.4, 0.16, [70, 84, 92], 230, L.plaster, 0, 0, 0); } }
    boxOn(b, F, m - 2.7, m + 2.7, g + 0.2, g + 9.62, 0, 0.5, PALE, L.plaster); put(l, 'niche', F, m - 2.3, m + 2.3, g + 0.2, g + 9.2, 0.54, 0.16);
    for (let k = 0; k < 5; k++) boxOn(b, F, m - 7 - k * 0.5, m + 7 + k * 0.5, g - 1.5, g + 0.2 - k * 0.2, 0, 3.4 + k * 0.42, [206, 196, 176], L.curb); for (const s of [m - 10.4, m + 9.6]) boxOn(b, F, s, s + 0.8, g - 1.5, g + 1.1, 0, 5.2, PALE, L.plaster);
}
// ---- 66 the cafe's house: two galleries one over the other, open to the sea, blue pillars, white balusters
const BAL = [246, 246, 244];
const rail = (b, F, s0, s1, y, d, near) => { boxOn(b, F, s0, s1, y + 0.86, y + 1.0, d - 0.1, d + 0.1, BAL, L.plaster); boxOn(b, F, s0, s1, y, y + 0.12, d - 0.1, d + 0.1, BAL, L.plaster); if (near) for (let s = s0 + 0.14; s < s1 - 0.05; s += 0.3) { const p = at(F, s, y + 0.1, d); lathe(b, p[0], p[1], p[2], [0.05, 0, 0.09, 0.22, 0.05, 0.78], 4, BAL, L.plaster, 0, 232); } else wall(b, F, s0, s1, y + 0.12, y + 0.86, d, [214, 218, 220], 215, L.plaster, 0, 0, 0); };
function house(b, bA, lot, lod, g) {
    const y0 = floorY(0), H = y0 + 6.2, F = sideTo(lot, 0, -1), E = sideTo(lot, 1, 0); void g;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y), open = i === F.i || i === E.i; if (!open) { wall(b, f, 0, f.w, lot.y - 1, H, 0, WHITE, 236, L.plaster, 0, 0, 0); continue; }
        wall(b, f, 0, f.w, lot.y - 14, y0, 0, WHITE, 232, L.plaster, 0, 0, 0); wall(b, f, 0, f.w, y0, y0 + 2.7, -3.2, SKY, 170, L.plaster, 0, 0, 0); boxOn(b, f, 0, f.w, y0 + 2.7, y0 + 3.2, -3.4, 0.25, WHITE, L.plaster); flat(b, f, 0, f.w, -3.2, 0, y0 + 0.02, true, RED, 200, L.plaster, 0); wall(b, f, 0, f.w, y0 + 3.2, H, -3.2, WHITE, 236, L.plaster, 0, 0, 0);
        const n = 4; for (let k = 0; k <= n; k++) { const s = Math.max(0.16, Math.min(f.w - 0.16, k * f.w / n)), p = at(f, s, 0, -0.2); tube(b, p[0], y0, p[2], p[0], y0 + 2.75, p[2], 0.14, 0.14, 7, SKY, 215, 235, K.paint); } rail(b, f, 0, f.w, y0, -0.12, !lod); rail(b, f, 0, f.w, y0 + 3.2, 0.1, !lod);
        for (let k = 0; k < 3; k++) { const s = 2 + k * 4.2, p = at(f, s, 0, -1.6); boxOn(b, f, s - 0.4, s + 0.4, y0 + 3.9, y0 + 3.96, -2.0, -1.2, [226, 232, 236], L.plaster); tube(b, p[0], y0 + 3.2, p[2], p[0], y0 + 3.9, p[2], 0.05, 0.05, 5, BAL, 210, 230, K.paint); }
    }
    { const c = middle(lot); block(b, c[0], c[1], 1, 0, 5.0, 5.0, y0 + 3.2, y0 + 5.9, WHITE, L.plaster); boxOn(b, F, 0, F.w, y0 + 5.9, y0 + 6.05, -13, 0.1, WHITE, L.plaster); flat(b, F, 0, F.w, -13, 0.1, y0 + 5.9, false, [222, 226, 228], 170, L.plaster, 0); for (const s of [0.1, F.w - 0.1]) { const p = at(F, s, 0, 0); tube(b, p[0], y0 + 3.2, p[2], p[0], y0 + 5.9, p[2], 0.05, 0.05, 5, [60, 62, 66], 215, 230, K.paint); } }
    put(quadsOf(SH, 'mar'), 'restaurant', F, 4.6, 8.9, y0 + 5.0, y0 + 5.9, 0.14, 0.7);
}

// ---- the cafe's table: a slab of white, blue and red tiles on a stone foot, plastic chairs of every colour
const CHAIR = [[226, 112, 44], [70, 150, 70], [240, 240, 238], [54, 96, 168], [150, 46, 42]];
function hafaTable(b, bA, x, y, z, a, seed) {
    const R = rng(seed * 7 + 3), c = Math.cos(a), s = Math.sin(a); block(b, x, z, c, s, 0.62, 0.4, y + 0.66, y + 0.76, [222, 226, 230], L.plaster); block(b, x, z, c, s, 0.42, 0.22, y, y + 0.66, [196, 200, 204], L.plaster); block(b, x, z, c, s, 0.3, 0.2, y + 0.755, y + 0.768, [74, 104, 160], L.plaster);
    for (const [u, v] of [[-1.0, 0], [1.0, 0], [0, 0.85]]) { if (R() < 0.15) continue; const px = x + c * u - s * v, pz = z + s * u + c * v, l = Math.hypot(u, v), ox = (px - x) / l, oz = (pz - z) / l, C = CHAIR[R() * 5 | 0]; block(b, px, pz, ox, oz, 0.22, 0.23, y + 0.4, y + 0.45, C, L.plaster); block(b, px + ox * 0.22, pz + oz * 0.22, ox, oz, 0.025, 0.23, y + 0.45, y + 0.9, C, L.plaster); for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) block(b, px + ox * 0.18 * i - oz * 0.19 * j, pz + oz * 0.18 * i + ox * 0.19 * j, ox, oz, 0.022, 0.022, y, y + 0.4, C, L.plaster); }
    return 0.62;
}
const things = [];
{ const R = rng(1921); for (let k = 0; k < N; k++) { const z = zAt(k) - DEEP / 2 - 0.1; for (let x = X0 + (k ? 2.2 : 2.6); x < S0 - 2.4; x += 4.1 + R() * 0.7) things.push([R() < 0.12 ? 'g' : 't', Math.round(x * 10) / 10, Math.round((z + (R() - 0.5) * 0.7) * 10) / 10, (R() - 0.5) * 0.5]); }
    for (let i = 0; i < 30; i++) { const w = R() < 0.55, x = w ? S1 + 2 + R() * 14 : X0 - 3 - R() * 24, z = TOP - 4 - R() * 40; if (!w && z > -1220 && x > -968) continue; things.push([R() < 0.24 ? 'T' : 'g', Math.round(x * 10) / 10, Math.round(z * 10) / 10, 0]); } }
for (const [x, z] of [[-1201, -1177], [-1189, -1173]]) things.push(['p', x, z, 0]); for (let i = 0; i < 5; i++) things.push(['y', -1205.5 + i * 0.9, -1188 + i * 4.2, 0]);
for (let i = 0; i < 6; i++) { things.push(['p', -1276 + i * 11, -1094 + i * 3.6, 0]); things.push(['p', -1282 + i * 11, -1074 + i * 3.6, 0]); } things.push(['f', -1234, -1086, 0.4]); things.push(['f', -1242, -1052, 0.4]);
for (const [x, z] of [[-1206, -1100], [-1212, -1078], [-1219, -1056]]) things.push(['L', x, z, 0]);

export default {
    id: 'marchan', box: [-1400, -1270, -860, -900], draw: { 64: mendoub, 65: palace, 66: house }, things, kit: { t: hafaTable, L: (b, bA, x, y, z, a, i, glow) => { streetLantern(b, x, y, z, Math.cos(a), Math.sin(a), glow); return 0.16; } },
    chunk(b, bA, sb, ux, uz, ground, here) {
        // every terrace: its white wall to the one under it with a blue foot, the balusters along its edge
        for (let k = 0; k <= N; k++) { const y = k ? floorY(k - 1) : H0, z = zAt(k), F = line(S0 - 0.3, z, -1, 0, S0 - 0.3 - X0, y); for (let s = 0; s < F.w; s += 9.4) { const e = Math.min(F.w, s + 9.4), p = at(F, (s + e) / 2, 0, 0); if (!here(p[0], p[2])) continue; wall(sb, F, s, e, k === N ? y - 5 : floorY(k) - 0.05, y + 0.05, 0.02, WHITE, 236, L.plaster, 0, 0, 0); if (k < N) wall(sb, F, s, e, floorY(k), floorY(k) + 0.35, 0.04, SKY, 220, L.plaster, 0, 0, 0); rail(sb, F, s, e, y, -0.16, false); for (let v = s; v < e; v += 3.13) boxOn(sb, F, v, v + 0.24, y, y + 1.12, -0.3, 0.02, BAL, L.plaster); } }
        // the stairs: red steps between two white walls
        const Y = z => z > TOP ? -12.3 + (z + 1191.4) / (TOP + 1191.4) * (H0 - 1.3 + 12.3) : H0 - 1.3 - (TOP - z) / (DEEP * N) * (2.6 * N);
        for (let z = -1192.2; z > zAt(N); z -= 0.42) { const p = [(S0 + S1) / 2, z - 0.21]; if (!here(p[0], p[1])) continue; const y = Y(z - 0.02) + 0.03, F = line(S1, z - 0.42, -1, 0, S1 - S0, y); flat(b, F, 0, F.w, -0.42, 0, y, true, RED, 220, L.plaster, 0); wall(b, F, 0, F.w, y - 0.36, y, 0, [196, 116, 96], 200, L.plaster, 0, 0, 0); }
        wallRun(sb, [[S1 + 0.2, -1192.2], [S1 + 0.2, zAt(N)]], ground, here, { h: 1.1, side: -1, t: 0.3, col: WHITE }); wallRun(sb, [[S0 - 0.2, -1192.2], [S0 - 0.2, TOP]], ground, here, { h: 1.1, t: 0.3, col: WHITE }); wallRun(sb, [[X0 - 0.1, -1218], [X0 - 0.1, zAt(N)]], ground, here, { h: 1.1, t: 0.3, col: WHITE });
        // the wall in the street, its little door under green tiles, the name over it
        if (here(-912.6, -1192)) {
            const g = ground(-912.6, -1190), F = line(-905.6, -1191.6, -1, 0, 15.2, g), l = quadsOf(SH, 'gate'), s0 = 6.3, s1 = 7.7; for (const [a, e] of [[0, s0], [s1, 15.2]]) boxOn(sb, F, a, e, g - 1.4, g + 2.7, -0.4, 0, WHITE, L.plaster); boxOn(sb, F, s0 - 0.01, s1 + 0.01, g + 2.15, g + 3.0, -0.4, 0, WHITE, L.plaster); tileEave(b, F, s0 - 0.7, s1 + 0.7, g + 2.9, 0.55, 0.45, 0.5, 0, 0);
            put(l, 'hafa', F, s0 - 0.35, s1 + 0.35, g + 3.5, g + 4.5, -0.1, 0.35); boxOn(b, F, s0 - 0.38, s1 + 0.38, g + 3.46, g + 4.54, -0.16, -0.11, [96, 100, 104], 0, K.paint); const W = line(-911.4, -1200.2, -1, 0, 2.2, Y(-1199)); put(l, 'wall', W, 0.3, 1.5, Y(-1199) + 0.4, Y(-1199) + 2.0, 0.03, 0.2); boxOn(b, W, 0.2, 1.6, Y(-1199) - 0.2, Y(-1199) + 2.1, -0.2, 0.01, WHITE, L.plaster);
        }
        // the palace's fence: a low wall of stone, pillars, black iron
        const P = [[-1213, -1090], [-1229, -1042]], fw = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), tx = (P[0][0] - P[1][0]) / fw, tz = (P[0][1] - P[1][1]) / fw; for (let s = 0; s < fw - 0.1; s += 4.6) { const x = P[1][0] + tx * (s + 2.3), z = P[1][1] + tz * (s + 2.3); if (!here(x, z)) continue; const g = ground(x, z), F = line(P[1][0] + tx * s, P[1][1] + tz * s, tx, tz, 4.6, g); boxOn(sb, F, 0, 4.6, g - 0.6, g + 0.7, -0.2, 0.2, [186, 176, 158], L.curb); boxOn(sb, F, -0.28, 0.28, g - 0.6, g + 2.9, -0.28, 0.28, PALE, L.plaster); const q = at(F, 0, g + 2.9, 0); lathe(b, q[0], q[1], q[2], [0.1, 0, 0.24, 0.22, 0, 0.48], 8, PALE, L.plaster, 0, 238); for (let v = 0.45; v < 4.4; v += 0.2) boxOn(b, F, v, v + 0.035, g + 0.7, g + 2.5, -0.02, 0.015, [30, 32, 34], 0, K.paint); for (const h of [0.95, 2.3]) boxOn(b, F, 0.28, 4.32, g + h, g + h + 0.05, -0.025, 0.025, [30, 32, 34], 0, K.paint); }
    }
};
