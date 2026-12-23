// (step 8 of docs/XBOX_TV_PLAN.md) Tangier's landmarks, shaped from photos (Wikimedia Commons; looked at, nothing copied) on their real outlines
// (OpenStreetMap). The Grand Socco (Place du Grand 9 Avril 1947): the mosque of Sidi Bou Abib with its clock tower, arcade and minaret, the gate Bab Al
// Fahs, Cinema Rif, the fountain, the Mendoubia, St Andrew's church; and what stands on the square: palms, araucarias, lanterns, flags, benches, planters.
// A landmark is a lot of its tile (tools/lib/real-places.mjs `own`: its number is drawn here), so it is solid, streamed and lit like any house: near with
// every detail, far (lod 1) in photo materials only. Its painted panels are on the place's sheet (src/world/sheets.js).
// The places of worship are shown with respect, as they are; nothing of the game ever happens in them.
import { L, K } from './materials.js';
import { rng } from '../engine/math.js';
import { packLook, REAL } from './real.js';
import { frame, wall, side, flat, ledge, winwall, wallWithOpenings, roof, windowIn, balcony } from './facade.js';
import { face, at, boxOn, archPts, archWall, archIn, archBand, archFill, tileEave, hipRoof, lathe, merlons, TILE, TILE_D, WOOD } from './realfront.js';
import { quadsOf, put } from './sheets.js';
import { tube, frond } from './props.js';
import { box as boxAt, table, chair } from './terrace.js';
import { PARKS, parkClear } from './parkings.js';

const WHITE = [244, 243, 238], STONE = [214, 170, 108], CREAM = [238, 220, 170], DARK = [44, 42, 40], RED = [176, 46, 42], GOLD = [214, 176, 84], BROWN = [96, 66, 46], MARBLE = [212, 204, 190];

// the side of a landmark that looks towards (nx, nz): the longest of those that do
function sideTo(lot, nx, nz) { let F = null, best = -1; for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y), q = (f.nx * nx + f.nz * nz) * Math.min(1, f.w / 4); if (q > best) { best = q; F = f; F.i = i; } } return F; }
function middle(lot) { let x = 0, z = 0; const n = lot.p.length; for (let i = 0; i < n; i += 2) { x += lot.p[i]; z += lot.p[i + 1]; } return [x * 2 / n, z * 2 / n]; }
// a frame of our own: from (ax, az), w along (tx, tz), looking to (tz, -tx)
const line = (ax, az, tx, tz, w, base) => ({ ax, az, bx: ax + tx * w, bz: az + tz * w, tx, tz, nx: tz, nz: -tx, w, base });
const back = (F, d) => line(F.bx + F.nx * d, F.bz + F.nz * d, -F.tx, -F.tz, F.w, F.base);
// four walls and a top round (x, z), its axes (ux, uz) along hw
function block(b, x, z, ux, uz, hw, hd, y0, y1, col, layer, kind) {
    const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(q => [x + ux * q[0] - uz * q[1], z + uz * q[0] + ux * q[1]]);
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; face(b, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], (p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z, col, 232, layer, kind || 0); }
    face(b, [c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], 0, 1, 0, col, 240, layer, kind || 0);
    return c;
}
function disc(b, F, s, h, r, d, col, n) { const c = at(F, s, h, d), i0 = b.v(c[0], c[1], c[2], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 250, 0, K.paint, 0, 0); let p = -1; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = at(F, s + Math.cos(a) * r, h + Math.sin(a) * r, d), j = b.v(q[0], q[1], q[2], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 250, 0, K.paint, 0, 0); if (p >= 0) b.tri(i0, p, j); p = j; } }

// ---- the mosque of Sidi Bou Abib
function clockTower(b, bA, lot, lod, g) {
    const H = g + 8.7, D = sideTo(lot, 0.9656, -0.26), n = lot.p.length / 2, m = middle(lot);
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 0.3) continue;
        if (i !== D.i) { wall(b, F, 0, F.w, lot.y, H, 0, STONE, 235, L.plaster, 0, 0, 0); continue; }
        const P = archPts(F.w / 2, 0.98, g + 1.95, g + 2.3, 0.3, lod ? 3 : 6);
        wall(b, F, 0, F.w, lot.y, g + 0.006, 0, STONE, 190, L.plaster, 0, 0, 0); archWall(b, F, 0, F.w, g, H, P, 0, 0.5, STONE, L.plaster);
        archFill(b, F, P, g, -0.48, [66, 48, 36], L.shutter, 0); archBand(b, F, P, 0.22, 0.05, [224, 194, 146], L.plaster);
        boxOn(b, F, 0, 0.42, g, H - 0.3, 0, 0.1, [216, 182, 130], L.plaster); boxOn(b, F, F.w - 0.42, F.w, g, H - 0.3, 0, 0.1, [216, 182, 130], L.plaster);
        if (lod) put(quadsOf('clock'), 'clock', F, F.w / 2 - 2.32, F.w / 2 + 2.32, g + 3.66, g + 8.42, 0.06, 0.06);
    }
    if (!lod) for (let i = 0; i < n; i++) { const F = frame(lot.p, i, lot.y), k = Math.round(F.w / 0.8); for (let j = 0; j < k; j++) boxOn(b, F, (j + 0.5) * F.w / k - 0.09, (j + 0.5) * F.w / k + 0.09, H - 0.42, H - 0.14, 0, 0.55, WOOD, L.plaster); }
    hipRoof(b, m[0], m[1], D.tx, D.tz, 3.5, 3.5, 0.8, H, 1.35);
}
const ARC = line(-191.1, -395.13, 0.26, 0.9656, 14.6, 0), BAY = 14.6 / 7;         // the arcade: seven arches from its north end to the tower
function mosqueHall(b, bA, lot, lod, g) {
    const H = g + 5.25, n = lot.p.length / 2, N = sideTo(lot, -0.5, -0.86);
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 0.3) continue;
        const inner = F.nx > 0.9;                                                     // (its wall under the arcade)
        wall(b, F, 0, F.w, lot.y, g + 1.2, 0, [52, 176, 134], 225, L.plaster, 0, 0, 0);
        if (i === N.i) {
            const P = archPts(F.w / 2, 0.85, g + 1.9, g + 2.2, 0.2, lod ? 3 : 6); wall(b, F, 0, F.w, g + 1.19, H, 0, WHITE, 240, L.plaster, 0, 0, 0);
            boxOn(b, F, F.w / 2 - 1.5, F.w / 2 + 1.5, g - 0.3, g + 3.9, 0, 0.18, WHITE, L.plaster); archFill(b, F, P, g, 0.2, [38, 116, 84], L.shutter, 0); if (!lod) archBand(b, F, P, 0.2, 0.22, [70, 150, 116], L.plaster);
            tileEave(b, F, F.w / 2 - 1.7, F.w / 2 + 1.7, g + 3.95, 0.8, 0, 0.5, false, false);
        } else wall(b, F, 0, F.w, g + 1.19, H, 0, WHITE, 240, L.plaster, 0, 0, 0);
        const k = Math.floor(F.w / 3.9); for (let j = 0; j < k; j++) { const s = (j + 0.5) * F.w / k; if (i === N.i && Math.abs(s - F.w / 2) < 2.3) continue; wall(b, F, s - 0.42, s + 0.42, g + 2.7, g + 3.6, 0.012, inner ? [70, 66, 60] : [52, 92, 78], 225, L.shutter, 0, 0, 0); }
        if (!inner) tileEave(b, F, 0, F.w, H - 0.35, 0.55, 0.9, 0.75, true, true);
    }
    roof(b, lot, rng(5), lot.p, H, H - 0.5, WHITE, lod, true);
    const F = { ...ARC, base: g }, f0 = g - 0.7, top = g + 4.35, A = back(F, -0.45);
    for (let k = 0; k < 7; k++) {
        const s = k * BAY, P = archPts(s + BAY / 2, 0.8, g + 1.95, g + 2.3, 0.22, lod ? 3 : 6);
        archWall(b, F, s, s + BAY, f0, top, P, 0, 0.45, STONE, L.plaster);
        if (!lod) { archBand(b, F, P, 0.13, 0.04, [226, 198, 150], L.plaster); archWall(b, A, s, s + BAY, f0, top, P, 0, 0, [218, 200, 168], L.plaster); boxOn(b, F, s - 0.1, s + 0.1, g + 3.2, top - 0.05, 0, 0.5, WOOD, L.plaster); }
    }
    side(b, F, 0, f0, top, -0.45, 0, -1, STONE, 215, L.plaster, 0);
    flat(b, F, 0, 14.6, -3.05, -0.45, top - 0.02, false, [224, 216, 200], 150, L.plaster, 0);
    face(b, at(F, -0.4, top, 0.85), at(F, 14.6, top, 0.85), at(F, 14.6, g + 5.4, -3.1), at(F, -0.4, g + 5.4, -3.1), F.nx, 2, F.nz, TILE, 240, L.rolling, 0, 0.5, true);
    wall(b, F, -0.4, 14.6, top - 0.16, top, 0.85, TILE_D, 230, L.plaster, 0, 0, 0); flat(b, F, -0.4, 14.6, 0, 0.85, top - 0.16, false, WOOD, 150, L.plaster, 0);
}
function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), F0 = sideTo(lot, 1, 0), H = g + 16.3, PINK = [190, 92, 84], l = lod ? quadsOf('minaret') : null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 1) continue; wall(b, F, 0, F.w, lot.y, H, 0, PINK, 240, L.plaster, 0, 0, 0);
        if (l) put(l, 'minaret', F, 0.16, F.w - 0.16, g + 5.9, g + 15.95, 0.05, 0.05);
        ledge(b, F, 0, F.w, H, 0.25, 0.16, TILE_D, true, true);
        if (!lod) merlons(b, F, 0, F.w, H + 0.25, 0.42, 0.18, 0.7, -0.22, 0, [222, 214, 202], 1); else wall(b, F, 0, F.w, H, H + 0.7, 0, [214, 200, 188], 240, L.plaster, 0, 0, 0);
    }
    face(b, [lot.p[0], H + 0.2, lot.p[1]], [lot.p[2], H + 0.2, lot.p[3]], [lot.p[4], H + 0.2, lot.p[5]], [lot.p[6] || lot.p[4], H + 0.2, lot.p[7] || lot.p[5]], 0, 1, 0, [206, 200, 190], 235, L.roof, 0);
    block(b, c[0], c[1], F0.tx, F0.tz, 0.82, 0.82, H, H + 3.7, PINK, L.plaster);
    for (let k = 0; k < 4; k++) { const a = k & 1 ? F0.tx : F0.nx, d = k & 1 ? F0.tz : F0.nz, q = k & 2 ? -1 : 1, W = line(c[0] + a * q * 0.83 + d * q * 0.35, c[1] + d * q * 0.83 - a * q * 0.35, -d * q, a * q, 0.7, g); wall(b, W, 0, 0.7, H + 0.9, H + 2.9, 0, [78, 74, 70], 230, L.plaster, 0, 0, 0); }
    hipRoof(b, c[0], c[1], F0.tx, F0.tz, 0.82, 0.82, 0.22, H + 3.75, 0.9);
    if (!lod) { lathe(b, c[0], H + 4.6, c[1], [0.05, 0, 0.05, 1.7, 0, 1.8], 6, GOLD, 0, K.paint); for (let k = 0; k < 3; k++) { const r = 0.26 - k * 0.06; lathe(b, c[0], H + 4.75 + k * 0.5, c[1], [0, -r, r * 0.8, -r * 0.6, r, 0, r * 0.8, r * 0.6, 0, r], 8, GOLD, 0, K.paint); } }
}

// ---- Cinema Rif (Cinémathèque de Tanger)
function cinema(b, bA, lot, lod, g) {
    const D = sideTo(lot, 0.133, -0.991), H = g + 14.2, R = rng(31);
    for (let i = 0; i < lot.p.length / 2; i++) { const F = frame(lot.p, i, lot.y); if (F.w < 0.3 || i === D.i) continue; winwall(b, F, H, g, 0, [226, 223, 214], 228, L.plaster, 6, 0); ledge(b, F, 0, F.w, H - 0.3, 0.3, 0.12, WHITE, false, false); }
    const F = D, w = F.w, m = Math.min(9.3, w - 3.5), cr = [240, 218, 160];
    wall(b, F, 0, w, lot.y, g + 0.05, 0, [150, 140, 126], 190, L.plaster, 0, 0, 0);
    if (lod) { wall(b, F, 0, m, g, g + 4.2, 0, cr, 235, L.plaster, 0, 0, 0); wall(b, F, 0, w, g + 4.19, H, 0, WHITE, 245, L.plaster, 0, 0, 0); wall(b, F, m, w, g, g + 4.2, 0, WHITE, 235, L.plaster, 0, 0, 0); }
    else {
        const a = m / 2 - 1.7, c = m / 2 + 1.7;                                                     // the doors: three pairs of glass leaves in red
        wallWithOpenings(b, F, 0, m, g, g + 4.2, [[a, c, g + 0.02, g + 2.6]], 0.4, cr, L.plaster); wall(b, F, a, c, g + 0.02, g + 2.6, -0.38, RED, 255, 0, K.glass, 210, 0, 1);
        for (let k = 0; k <= 3; k++) { const s = a + (c - a) * k / 3; boxOn(b, F, s - 0.05, s + 0.05, g, g + 2.6, -0.38, -0.3, RED, 0, K.paint); }
        for (const s of [0.55, a - 0.55, c + 0.55, m - 0.55]) { disc(b, F, s, g + 3.1, 0.34, 0.02, RED, 14); disc(b, F, s, g + 3.1, 0.25, 0.035, [40, 48, 54], 14); }
        wall(b, F, 0, m, g, g + 0.5, 0.02, RED, 220, L.plaster, 0, 0, 0);
        for (const s of [(0.2 + a) / 2, (c + m - 0.2) / 2]) boxOn(b, F, s - 0.75, s + 0.75, g + 0.75, g + 2.65, 0, 0.06, [70, 40, 34], 0, K.paint);
        // the narrow wing at its left: three small windows up it, a door below
        const wm = (m + w) / 2; wallWithOpenings(b, F, m, w, g, g + 4.2, [[wm - 0.9, wm + 0.9, g + 0.02, g + 2.7]], 0.25, WHITE, L.plaster); wall(b, F, wm - 0.9, wm + 0.9, g + 0.02, g + 2.7, -0.23, [60, 60, 62], 255, 0, K.glass, 170, 1, 1);
        for (let f = 0; f < 3; f++) { const h = g + 4.19 + f * 3.3, h1 = f === 2 ? H : h + 3.3, op = [wm - 0.55, wm + 0.55, h + 1.0, h + 2.4]; wallWithOpenings(b, F, m, w, h, h1, [op], 0.2, WHITE, L.plaster); windowIn(b, bA, F, op, 0.2, [96, 74, 60], [122, 72, 50], R, f + 1, false); balcony(b, bA, F, op[0] - 0.3, op[1] + 0.3, h + 0.05, WHITE); }
        wall(b, F, 0, m, g + 4.19, H, 0, WHITE, 245, L.plaster, 0, 0, 0);
        for (let k = 0; k < 16; k++) flat(b, F, 0.5 + k * (m - 0.8) / 15 - 0.09, 0.5 + k * (m - 0.8) / 15 + 0.09, 1.55, 1.73, g + 4.19, false, [255, 224, 168], 255, 0, K.light);
    }
    ledge(b, F, m, w, H - 0.3, 0.3, 0.14, WHITE, false, false);
    boxOn(b, F, 0.25, m - 0.2, g + 5.1, g + 15.75, 0, 0.36, WHITE); boxOn(b, F, 0.9, m - 0.85, g + 15.74, g + 16.3, 0, 0.28, WHITE); wall(b, back(F, 0), w - m + 0.2, w - 0.25, H - 0.1, g + 15.75, 0, WHITE, 225, L.plaster, 0, 0, 0);
    boxOn(b, F, -0.05, m + 0.35, g + 4.2, g + 5.15, 0, 2.0, [232, 226, 210]);
    if (lod) {
        const l = quadsOf('cinema'); put(l, 'cinema', F, 0.45, m - 0.4, g + 5.2, g + 5.2 + (m - 0.85) * 1.2567, 0.41, 0.75); put(l, 'marquee', F, 0.15, m + 0.15, g + 4.22, g + 5.12, 2.05, 0.95);
        const a = m / 2 - 1.7, c = m / 2 + 1.7, p = (0.2 + a) / 2, q = (c + m - 0.2) / 2; put(l, 'poster1', F, p - 0.62, p + 0.62, g + 0.82, g + 2.58, 0.1, 0.6); put(l, 'poster2', F, q - 0.62, q + 0.62, g + 0.82, g + 2.58, 0.1, 0.6);
    }
    roof(b, lot, R, lot.p, H, H - 0.8, WHITE, lod);
}

// ---- the fountain: marble steps, the round basin, three bowls one over the other, water running down between them
function fountain(b, bA, lot, lod, g) {
    const c = middle(lot), n = lod ? 14 : 28, y = g - 0.05, WATER = [92, 138, 148];
    lathe(b, c[0], y - 0.6, c[1], [9.0, 0, 9.0, 0.78, 8.15, 0.78, 8.15, 0.98, 7.3, 0.98, 7.3, 1.32, 7.42, 1.42, 7.42, 1.52, 6.6, 1.52, 6.6, 1.3], n, MARBLE, L.plaster, 0);
    lathe(b, c[0], y + 0.74, c[1], [6.62, 0, 0, 0.001], n, WATER, lod ? L.plaster : 0, lod ? 0 : K.paint, 250);
    lathe(b, c[0], y + 0.3, c[1], [1.0, 0, 0.95, 0.6, 0.5, 0.8, 0.42, 1.7, 0.75, 1.95, 1.95, 2.35, 2.1, 2.55, 1.95, 2.52, 0.35, 2.4, 0.3, 3.3, 0.5, 3.45, 1.25, 3.75, 1.36, 3.92, 1.22, 3.9, 0.22, 3.8, 0.2, 4.5, 0.62, 4.75, 0.7, 4.88, 0.55, 4.88, 0.12, 4.9, 0.1, 5.2, 0, 5.4], lod ? 8 : 16, MARBLE, L.plaster, 0);
    if (lod) return;
    const w = [206, 226, 232]; for (const [r, h, k, dn] of [[2.08, 2.84, 14, 2.05], [1.33, 4.2, 10, 1.35]]) for (let i = 0; i < k; i++) { const a = i / k * 6.2832, x = Math.cos(a), z = Math.sin(a), q = r + 0.22; tube(b, c[0] + x * r, y + h, c[1] + z * r, c[0] + x * q, y + h - 0.35, c[1] + z * q, 0.03, 0.028, 4, w, 250, 250, K.paint); tube(b, c[0] + x * q, y + h - 0.35, c[1] + z * q, c[0] + x * (q + 0.1), y + h - dn, c[1] + z * (q + 0.1), 0.028, 0.02, 4, w, 250, 250, K.paint); }
}

// ---- Bab Al Fahs, the white gate between the square and Rue d'Italie; its arch a little wider than the real one: the game's street passes through
const GATE = { x: -115.5, z: -457.2, tx: 0.925, tz: 0.38, hd: 1.2 };
function gate(b, bA, lot, lod, g) {
    const w = 9.2, h = w / 2, T = g + 9.0, G = GATE, n = lod ? 4 : 8, l = lod ? quadsOf('gate') : null, y = g - 1.2;
    const S = line(G.x + G.tx * h - G.tz * G.hd, G.z + G.tz * h + G.tx * G.hd, -G.tx, -G.tz, w, g), N = line(G.x - G.tx * h + G.tz * G.hd, G.z - G.tz * h - G.tx * G.hd, G.tx, G.tz, w, g);
    const P = archPts(h, 3.95, g + 2.6, g + 3.0, 0.5, n);
    for (const F of [S, N]) {
        archWall(b, F, 0, w, y, T, P, 0, 0, WHITE, L.plaster); archBand(b, F, P, 0.5, 0.06, [250, 249, 245], L.plaster); if (!lod) archBand(b, F, archPts(h, 4.5, g + 2.55, g + 3.0, 0.5, n), 0.1, 0.1, [214, 206, 190], L.plaster);
        wall(b, F, 0, 0.6, y, g + 1.0, 0.03, [214, 210, 200], 215, L.plaster, 0, 0, 0); wall(b, F, w - 0.6, w, y, g + 1.0, 0.03, [214, 210, 200], 215, L.plaster, 0, 0, 0);
        ledge(b, F, 0, w, T - 0.2, 0.2, 0.14, WHITE, true, true);
        if (l) { put(l, 'frieze', F, 0.7, 4.5, g + 8.05, g + 8.62, 0.03, 0.1); put(l, 'frieze', F, 4.7, 8.5, g + 8.05, g + 8.62, 0.03, 0.1); put(l, 'rose', F, 0.5, 1.55, g + 6.7, g + 7.75, 0.03, 0.05); put(l, 'rose', F, w - 1.55, w - 0.5, g + 6.7, g + 7.75, 0.03, 0.05); }
        else for (const s of [0.3, w - 0.3]) { boxOn(b, F, s - 0.05, s + 0.05, g + 3.65, g + 3.72, 0, 0.5, BROWN, 0, K.paint); const q = at(F, s, 0, 0.45); lathe(b, q[0], g + 2.95, q[2], [0.03, 0, 0.14, 0.12, 0.17, 0.5], 6, [255, 206, 140], 0, K.light); lathe(b, q[0], g + 3.45, q[2], [0.2, 0, 0.03, 0.25], 6, BROWN, 0, K.paint); }
    }
    archIn(b, S, P, y, 0, -2 * G.hd, [236, 234, 228], L.plaster);
    side(b, S, 0, y, T, -2 * G.hd, 0, -1, WHITE, 230, L.plaster, 0); side(b, S, w, y, T, -2 * G.hd, 0, 1, WHITE, 230, L.plaster, 0);
    hipRoof(b, G.x, G.z, G.tx, G.tz, h, G.hd, 0.5, T + 0.02, 1.25);
    // the low walls at its sides, toothed along the top, a small arch in each for the pavement
    for (const [k, e] of [[-1, 2.9], [1, 2.6]]) for (const F of [S, N]) {
        const q = (F === S ? 1 : -1) * k > 0 ? 1 : -1, A = q > 0 ? line(F.ax - F.tx * e, F.az - F.tz * e, F.tx, F.tz, e, g) : line(F.bx, F.bz, F.tx, F.tz, e, g), c = q > 0 ? e - 1.0 : 1.0, O = archPts(c, 0.82, g + 1.9, g + 2.15, 0.2, lod ? 3 : 5);
        for (const v of ['ax', 'bx']) A[v] -= F.nx * 0.85; for (const v of ['az', 'bz']) A[v] -= F.nz * 0.85;
        archWall(b, A, 0, e, y, g + 4.1, O, 0, F === S ? 0.7 : 0, WHITE, L.plaster); if (!lod) archBand(b, A, O, 0.14, 0.03, [226, 220, 206], L.plaster);
        if (F === S) { flat(b, A, 0, e, -0.7, 0, g + 4.1, true, WHITE, 235, L.plaster, 0); merlons(b, A, 0.1, e - 0.1, g + 4.1, 0.5, 0.28, 0.7, -0.45, -0.12, WHITE, lod); }
    }
}

// ---- the Mendoubia: a white palace, two wings and between them a terrace behind small arches, over the horseshoe door with its porch of tiles
function palace(b, bA, lot, lod, g) {
    const D = sideTo(lot, 0.304, 0.953), H = g + 8.0, U = g + 9.4, w = D.w, l = lod ? quadsOf('palace') : null;
    for (let i = 0; i < lot.p.length / 2; i++) { const F = frame(lot.p, i, lot.y); if (F.w < 0.3 || i === D.i) continue; winwall(b, F, H, g, 2, WHITE, 236, L.plaster, 11 + 45, 0); ledge(b, F, 0, F.w, H - 0.25, 0.25, 0.12, WHITE, true, true); }
    const F = D, a = w * 0.31, c = w * 0.69, m = w / 2, T = g + 5.1;                      // (seen from the garden: s runs from the right wing to the left one)
    wall(b, F, 0, w, lot.y, g + 0.5, 0.03, [214, 212, 204], 200, L.plaster, 0, 0, 0);
    wall(b, F, 0, a, g + 0.49, U, 0, WHITE, 245, L.plaster, 0, 0, 0);
    side(b, F, 0, H, U, -9, 0, -1, WHITE, 225, L.plaster, 0); side(b, F, a, H, U, -9, 0, 1, WHITE, 225, L.plaster, 0); wall(b, back(F, -9), w - a, w, H, U, 0, WHITE, 225, L.plaster, 0, 0, 0); flat(b, F, 0, a, -9, 0, U, true, [204, 200, 190], 235, L.roof, 0);   // (the right wing is the taller one)
    wall(b, F, c, w, g + 0.49, H, 0, WHITE, 245, L.plaster, 0, 0, 0);
    const P = archPts(m, 0.95, g + 2.0, g + 2.35, 0.25, lod ? 3 : 7); archWall(b, F, a, c, g + 0.4, T, P, 0, 0.45, WHITE, L.plaster); archFill(b, F, P, g, -0.43, [78, 46, 34], L.shutter, 0); if (!lod) archBand(b, F, P, 0.26, 0.05, [222, 218, 204], L.plaster);
    tileEave(b, F, m - 2.1, m + 2.1, g + 4.15, 1.0, 0, 0.55, false, false); ledge(b, F, a, c, T - 0.12, 0.18, 0.1, WHITE, false, false);
    const k = 6, q = (c - a) / k, B = back(F, -0.3); for (let i = 0; i < k; i++) { const O = archPts(a + (i + 0.5) * q, q / 2 - 0.22, g + 6.1, g + 6.25, 0.12, lod ? 3 : 5); archWall(b, F, a + i * q, a + (i + 1) * q, T, g + 7.5, O, 0, 0.3, WHITE, L.plaster); if (!lod) archWall(b, B, w - a - (i + 1) * q, w - a - i * q, T, g + 7.5, archPts(w - a - (i + 0.5) * q, q / 2 - 0.22, g + 6.1, g + 6.25, 0.12, 5), 0, 0, WHITE, L.plaster); }
    flat(b, F, a, c, -5, 0, T + 0.02, true, [206, 196, 178], 230, L.paving, 0); flat(b, F, a, c, -0.3, 0, g + 7.5, true, WHITE, 240, L.plaster, 0); wall(b, F, a, c, T, H, -5, [236, 234, 226], 232, L.plaster, 0, 0, 0);
    side(b, F, a, T, H, -5, 0, 1, WHITE, 222, L.plaster, 0); side(b, F, c, T, H, -5, 0, -1, WHITE, 222, L.plaster, 0); ledge(b, F, 0, a, U - 0.25, 0.25, 0.12, WHITE, true, true); ledge(b, F, c, w, H - 0.25, 0.25, 0.12, WHITE, false, true);
    if (l) { const put2 = (s, h) => put(l, 'grille', F, s - 0.68, s + 0.68, h, h + 2.04, 0.04, 0.25); for (const s of [a * 0.28, a * 0.72, c + (w - c) * 0.28, c + (w - c) * 0.72]) { put2(s, g + 1.1); put2(s, s < a ? g + 6.1 : g + 5.1); } put2((a + m) / 2 - 0.3, g + 1.1); put2((c + m) / 2 + 0.3, g + 1.1); }
    // its roof: everywhere but over the terrace
    const p = (s, d) => at(F, s, H - 0.05, d); let deep = 0; for (let i = 0; i < lot.p.length; i += 2) deep = Math.min(deep, (lot.p[i] - F.ax) * F.nx + (lot.p[i + 1] - F.az) * F.nz);
    face(b, p(0, -5), p(w, -5), p(w, deep), p(0, deep), 0, 1, 0, [204, 200, 190], 232, L.roof, 0); face(b, p(c, 0), p(w, 0), p(w, -5), p(c, -5), 0, 1, 0, [204, 200, 190], 232, L.roof, 0);
}

// ---- St Andrew's church: white walls, roofs of green tiles in two steps, a row of small round-headed windows between them; its square tower apart
function church(b, bA, lot, lod, g) {
    let F = null; for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (!F || f.w > F.w) F = f; wall(b, f, 0, f.w, lot.y, g + 3.9, 0, WHITE, 240, L.plaster, 0, 0, 0); if (!lod && f.w > 6) for (let k = 0, n = Math.floor(f.w / 3); k < n; k++) { const s = (k + 0.5) * f.w / n; archFill(b, f, archPts(s, 0.3, g + 2.2, g + 2.2, 0, 4), g + 1.3, 0.02, [58, 62, 66], L.plaster, 0); } }
    const c = middle(lot), hw = F.w / 2 - 0.2; let hd = 0; for (let i = 0; i < lot.p.length; i += 2) hd = Math.max(hd, Math.abs((lot.p[i] - c[0]) * F.nx + (lot.p[i + 1] - c[1]) * F.nz)); hd -= 0.3;
    const iw = hw - 2.6, id = hd - 3.6, P = (s, d, h) => [c[0] + F.tx * s + F.nx * d, h, c[1] + F.tz * s + F.nz * d], e = 0.6, o = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let k = 0; k < 4; k++) {
        const p = o[k], q = o[(k + 1) % 4], rx = F.tx * (p[0] + q[0]) + F.nx * (p[1] + q[1]), rz = F.tz * (p[0] + q[0]) + F.nz * (p[1] + q[1]), O = (v, h) => P(v[0] * (hw + e), v[1] * (hd + e), h), I = (v, h) => P(v[0] * iw, v[1] * id, h);
        face(b, O(p, g + 3.8), O(q, g + 3.8), I(q, g + 5.7), I(p, g + 5.7), rx, 3, rz, TILE, 240, L.rolling, 0, 0.5, true); face(b, O(p, g + 3.64), O(q, g + 3.64), O(q, g + 3.8), O(p, g + 3.8), rx, 0, rz, TILE_D, 225, L.plaster, 0);
        face(b, I(p, g + 5.6), I(q, g + 5.6), I(q, g + 8.0), I(p, g + 8.0), rx, 0, rz, WHITE, 242, L.plaster, 0);
        const a = I(p, 0), z = I(q, 0), lw = Math.hypot(z[0] - a[0], z[2] - a[2]), W = line(a[0], a[2], (z[0] - a[0]) / lw, (z[2] - a[2]) / lw, lw, g); if (W.nx * rx + W.nz * rz < 0) { W.ax = z[0]; W.az = z[2]; W.tx *= -1; W.tz *= -1; W.nx *= -1; W.nz *= -1; }
        for (let j = 0, n = Math.floor(lw / 1.9); j < n; j++) archFill(b, W, archPts((j + 0.5) * lw / n, 0.24, g + 7.0, g + 7.0, 0, lod ? 2 : 4), g + 6.2, 0.02, [66, 68, 70], L.plaster, 0);
    }
    hipRoof(b, c[0], c[1], F.tx, F.tz, iw, id, 0.7, g + 8.05, 2.6, TILE, WHITE);
    const D = sideTo(lot, 0.336, 0.942), O = archPts(D.w / 2, 0.95, g + 2.0, g + 2.3, 0.25, lod ? 3 : 6);                         // its door, under a small porch of tiles
    archFill(b, D, O, g, 0.04, [74, 50, 36], L.shutter, 0); if (!lod) archBand(b, D, O, 0.24, 0.08, [226, 222, 210], L.plaster); tileEave(b, D, D.w / 2 - 1.8, D.w / 2 + 1.8, g + 3.45, 0.9, 0, 0.5, false, false);
}
function churchTower(b, bA, lot, lod, g) {
    const c = middle(lot), H = g + 14.6, l = lod ? quadsOf('ctower') : null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 1.5) continue; wall(b, F, 0, F.w, lot.y, H, 0, WHITE, 244, L.plaster, 0, 0, 0); ledge(b, F, 0, F.w, g + 10.4, 0.18, 0.12, WHITE, true, true); ledge(b, F, 0, F.w, H - 0.2, 0.2, 0.12, WHITE, true, true);
        merlons(b, F, 0, F.w, H, 0.55, 0.22, 0.8, -0.3, 0, WHITE, lod); const m = F.w / 2;
        if (l) { put(l, 'sebka', F, m - 1.45, m + 1.45, g + 6.1, g + 9.95, 0.04, 0.03); put(l, 'lancets', F, m - 1.8, m + 1.8, g + 11.2, g + 13.3, 0.04, 0.03); }
    }
    roof(b, lot, rng(3), lot.p, H + 0.02, H - 0.2, WHITE, 1, true);
    if (!lod) { tube(b, c[0], H, c[1], c[0], H + 4.2, c[1], 0.05, 0.035, 6, [226, 226, 222], 230, 240, K.paint); cloth(b, c[0], H + 4.1, c[1], 0.8, 0.6, 1.5, 0.95, [238, 238, 234], RED); }
}
const DRAW = [null, clockTower, cinema, fountain, gate, palace, church, mosqueHall, minaret, churchTower];
export function landmark(b, bA, lot, lod, id) { const f = DRAW[id]; if (f) f(b, bA, lot, lod, lot.fy && lot.fy.length ? lot.fy[0] : lot.y + 0.75); }

// ---- what stands on the square
// a flag: cloth in four waves from its pole at (x, y top, z) along (dx, dz); star: Morocco's green one, else a cross of that colour
function cloth(b, x, y, z, dx, dz, w, h, col, mark) {
    const l = Math.sqrt(dx * dx + dz * dz); dx /= l; dz /= l; const n = 5, V = (i, t, k, e) => { const s = i / n, o = Math.sin(s * 5.2) * 0.14 * s + (e || 0); return b.v(x + dx * s * w - dz * o, y - t * h - s * s * 0.22, z + dz * s * w + dx * o, -dz, 0.15, dx, 0, 0, k[0], k[1], k[2], 205 + (i & 1) * 40, 0, K.paint, 0, 0); };
    b.two = true; for (let i = 0; i < n; i++) b.quad(V(i, 0, col), V(i + 1, 0, col), V(i + 1, 1, col), V(i, 1, col));
    if (mark === RED) for (const e of [0.02, -0.02]) { for (let i = 0; i < n; i++) b.quad(V(i, 0.4, mark, e), V(i + 1, 0.4, mark, e), V(i + 1, 0.6, mark, e), V(i, 0.6, mark, e)); b.quad(V(2.1, 0, mark, e), V(2.8, 0, mark, e), V(2.8, 1, mark, e), V(2.1, 1, mark, e)); }
    else for (const e of [0.03, -0.03]) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708, c = a + 2.5133, q = h * 0.24, p = (t, r) => V(2.5 + Math.cos(t) * r * n / w, 0.5 + Math.sin(t) * r / h, mark, e); b.quad(p(a, q), p(a + 0.25, q * 0.82), p(c, q), p(c - 0.25, q * 0.82)); }
    b.two = false;
}
function flagPole(b, x, y, z, d) { tube(b, x, y - 0.1, z, x, y + 9.5, z, 0.07, 0.045, 6, [228, 228, 224], 200, 245, K.paint); cloth(b, x, y + 9.3, z, Math.cos(d), Math.sin(d), 2.5, 1.65, [193, 39, 45], [0, 98, 51]); }
// the slim fan palms of the square: a tall thin trunk, dead leaves hanging under a small round crown
function tallPalm(b, bA, x, y, z, seed) {
    const R = rng(seed * 611 + 5), h = 10.5 + R() * 5, la = R() * 6.28, le = R() * 0.6; let px = x, py = y - 0.1, pz = z;
    for (let i = 1; i <= 4; i++) { const t = i / 4, cx = x + Math.cos(la) * le * t * t, cz = z + Math.sin(la) * le * t * t, cy = y + h * t; tube(b, px, py, pz, cx, cy, cz, i === 1 ? 0.27 : 0.2 - i * 0.012, 0.19 - i * 0.012, 7, [138, 120, 98], i === 1 ? 150 : 205, 225, K.trunk, py - y, cy - y); px = cx; py = cy; pz = cz; }
    tube(b, px, py - 1.3, pz, px, py + 0.1, pz, 0.34, 0.5, 8, [132, 108, 70], 150, 190, K.trunk, 0, 3);
    if (!bA) return;
    for (let f = 0; f < 20; f++) { const a = f * 2.4 + R() * 0.4, up = 1.1 - f / 20 * 1.7, dead = f > 17; frond(bA, px, py + 0.1, pz, Math.cos(a), Math.sin(a), up, 1.75 + R() * 0.45, 1.25, dead ? [140, 118, 74] : [66 + R() * 20 | 0, 96 + R() * 20 | 0, 50 + R() * 12 | 0], 4); }
}
// an araucaria: a straight trunk, rings of level branches, shorter to the top
function araucaria(b, bA, x, y, z, seed) {
    const R = rng(seed * 419 + 3), h = 8.5 + R() * 5.5, n = Math.round(h * 1.15), g = [34, 62, 42];
    tube(b, x, y - 0.1, z, x, y + h * 0.55, z, 0.2, 0.12, 7, [92, 76, 62], 140, 190, K.trunk, 0, h * 0.55); tube(b, x, y + h * 0.55, z, x, y + h, z, 0.12, 0.03, 5, [70, 78, 54], 190, 240, K.trunk, 0, h * 0.45);
    if (!bA) return;
    for (let k = 0; k < n; k++) { const t = k / n, hy = y + 1.5 + (h - 1.7) * t, len = (1 - t) * h * 0.27 + 0.35, m = k > n - 3 ? 5 : 8, a0 = R() * 6.28; for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.2832; frond(bA, x, hy, z, Math.cos(a), Math.sin(a), 0.42, len, 0.7 + len * 0.42, [g[0] + R() * 16 | 0, g[1] + R() * 18 | 0, g[2] + R() * 10 | 0], 3); } }
}
// the square's lanterns: a brown pole, four curled arms, a lamp under each
export function lantern(b, x, y, z, dx, dz, glow) {
    tube(b, x, y, z, x, y + 0.9, z, 0.2, 0.13, 8, BROWN, 160, 215, K.paint); tube(b, x, y + 0.9, z, x, y + 5.1, z, 0.075, 0.06, 6, BROWN, 215, 235, K.paint); tube(b, x, y + 5.1, z, x, y + 5.9, z, 0.05, 0.01, 5, BROWN, 235, 240, K.paint);
    const a0 = Math.atan2(dz, dx);
    for (let k = 0; k < 4; k++) {
        const a = a0 + k * 1.5708, c = Math.cos(a), s = Math.sin(a), X = x + c * 0.75, Z = z + s * 0.75;
        tube(b, x, y + 4.5, z, x + c * 0.45, y + 5.15, z + s * 0.45, 0.035, 0.03, 4, BROWN, 225, 235, K.paint); tube(b, x + c * 0.45, y + 5.15, z + s * 0.45, X, y + 4.95, Z, 0.03, 0.025, 4, BROWN, 235, 235, K.paint);
        tube(b, X, y + 4.98, Z, X, y + 4.82, Z, 0.04, 0.2, 6, BROWN, 230, 225, K.paint); tube(b, X, y + 4.82, Z, X, y + 4.46, Z, 0.17, 0.09, 6, [255, 212, 150], 255, 255, K.light);
    }
    if (glow) glow.push(x, y + 0.05, z, 13, 255, 194, 128, 100, 0, x, y + 4.65, z, 1.7, 255, 200, 140, 90, 1);
}
function bench(b, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); boxAt(b, x, y + 0.42, z, c, s, 1.0, 0.07, 0.26, [214, 208, 194], K.paint); for (const k of [-0.7, 0.7]) boxAt(b, x + c * k, y + 0.18, z + s * k, c, s, 0.12, 0.2, 0.2, [196, 190, 176], K.paint); }
function planter(b, bA, x, y, z, a, seed) { const c = Math.cos(a), s = Math.sin(a), R = rng(seed + 9); boxAt(b, x, y + 0.42, z, c, s, 0.62, 0.42, 0.62, [44, 46, 50], K.paint); lathe(b, x, y + 0.8, z, [0.55, 0, 0.66, 0.3, 0.45, 0.62, 0, 0.72], 8, [58, 92, 50], 0, K.paint, 200); if (bA) for (let i = 0; i < 7; i++) { const t = i * 0.9 + R(); frond(bA, x, y + 1.15, z, Math.cos(t), Math.sin(t), 0.8, 0.95, 0.4, [70, 110, 54], 3); } }
// an old cannon on its carriage, as before the Mendoubia's door
const cap = (b, x, y, z, nx, nz, r, col, n) => disc(b, line(x, z, -nz, nx, 1, y), 0, y, r, 0, col, n);     // the closed end of a level tube, looking to (nx, nz)
function cannon(b, x, y, z, a) {
    const c = Math.cos(a), s = Math.sin(a), I = [52, 58, 54]; boxAt(b, x, y + 0.42, z, c, s, 0.75, 0.14, 0.3, [70, 54, 42], K.paint); tube(b, x - c * 0.95, y + 0.72, z - s * 0.95, x + c * 1.35, y + 1.08, z + s * 1.35, 0.23, 0.14, 10, I, 210, 235, K.paint);
    cap(b, x - c * 0.95, y + 0.72, z - s * 0.95, -c, -s, 0.23, I, 10); cap(b, x + c * 1.35, y + 1.08, z + s * 1.35, c, s, 0.17, I, 10); cap(b, x + c * 1.36, y + 1.08, z + s * 1.36, c, s, 0.08, [16, 18, 18], 8);
    for (const [e, f] of [[-0.45, -0.38], [-0.45, 0.38], [0.45, -0.38], [0.45, 0.38]]) { const X = x + c * e - s * f, Z = z + s * e + c * f; tube(b, X + s * 0.07, y + 0.24, Z - c * 0.07, X - s * 0.07, y + 0.24, Z + c * 0.07, 0.24, 0.24, 10, [60, 46, 36], 200, 200, K.paint); const k = f > 0 ? 1 : -1; cap(b, X - s * 0.07 * k, y + 0.24, Z + c * 0.07 * k, -s * k, c * k, 0.24, [70, 54, 42], 10); }
}
// [what, x, z, turn]: p palm, c cannon, a araucaria, l lantern, f flag, b bench, j planter, t a cafe table
export const THINGS = [];
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); }, C = [-124.7, -413];
    T('p', [[-164, -416], [-157, -427], [-141, -428.5], [-137, -422], [-165.5, -404], [-160, -392.5], [-151, -386.5], [-142, -385.5], [-131, -388], [-118, -391.5], [-107.5, -396], [-100.5, -403.5], [-98.5, -412.5], [-105.5, -418], [-111, -427], [-118.5, -430.5], [-146.5, -397], [-134, -397.5]]);
    T('a', [[-153, -420.5], [-155, -412.5], [-150, -392], [-138.5, -391.8], [-103.5, -408], [-104, -400.5], [-163.5, -398.5]]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + 0.2; T('b', [[C[0] + Math.cos(a) * 11.6, C[1] + Math.sin(a) * 11.6, a + 1.5708]]); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.9; T('l', [[C[0] + Math.cos(a) * 14.2, C[1] + Math.sin(a) * 14.2, a]]); }
    T('l', [[-157, -409, 0], [-171.5, -399, 0], [-128, -363, 0], [-150, -364.5, 0], [-177, -401, 0], [-172, -436, 0]]);
    T('c', [[-196.4, -457.6, 1.26], [-186.6, -460.8, 1.26]]);
    T('f', [[-151, -403.5, 0.5], [-133, -384.5, 0.5], [-168.5, -409, 0.5], [-108, -390.5, 0.5]]);
    for (let i = 0; i < 6; i++) T('j', [[-118 - i * 5.4, -366.5 + i * 0.35, 0.1]]);
    T('t', [[-129.2, -359.2, 0], [-132.6, -359.7, 0], [-139.5, -360.3, 0], [-143, -360.6, 0], [-146.5, -360.9, 0], [-150, -361.2, 0]]);
}
// the streets to, round and from the square: small ones on the map, full of cars in real life. The traffic drives there too (world.js `busy`)
const LIVELY = new Set(['Place du 9 Avril', 'Rue de la liberté', 'Rue de la Liberté', "Rue d'Angleterre", "Rue d'Italie", 'Rue de la Plage', 'Rue San Francisco', 'Avenue Msallah', 'Avenue Ibn Al Abbar', 'Rue Chakib Arsalane', 'Rue Salah Eddine Al Ayoubi']);
export const lively = (r) => r.cls === 5 && r.hw >= 2.9 && !r.lane && !r.steps && r.x0 > -900 && r.x1 < 420 && r.z0 > -760 && r.z1 < 60 && LIVELY.has(r.name);
const inRing = (x, z) => x > -190 && x < -78 && z > -452 && z < -352;
export const placeLamp = (x, z) => inRing(x, z) || (Math.abs(x + 116) < 16 && Math.abs(z + 466) < 24);
// the streets of the square carry no paint (they are cobbled)
export const settsAt = (x, z) => x > -222 && x < -60 && z > -487 && z < -346 && (inRing(x, z) || (x > -124 && x < -96 && z < -452) || (x < -186 && z < -384) || (x > -84 && z > -418));
// with a tile's ground (world.js): what stands on the square in this chunk (its corner ux, uz; 64 m)
export function placeChunk(b, bA, d, ux, uz, ground, glow, posts) {
    if (ux > 0 || ux < -384 || uz > -256 || uz < -640) return;
    const here = (x, z) => x >= ux && x < ux + 64 && z >= uz && z < uz + 64;
    for (let i = 0; i < THINGS.length; i++) {
        const [k, x, z, a] = THINGS[i]; if (!here(x, z) || PARKS.some(P => parkClear(P, x, z))) continue; const y = ground(x, z); let r = 0.3;
        if (k === 'p') tallPalm(b, bA, x, y, z, i + 1); else if (k === 'a') araucaria(b, bA, x, y, z, i + 1); else if (k === 'l') lantern(b, x, y, z, Math.cos(a), Math.sin(a), glow); else if (k === 'f') { flagPole(b, x, y, z, a); r = 0.15; }
        else if (k === 'b') { bench(b, x, y, z, a); r = 0.6; } else if (k === 'c') { cannon(b, x, y, z, a); r = 1.0; } else if (k === 'j') { planter(b, bA, x, y, z, a, i); r = 0.75; }
        else { table(b, x, y, z, 1, 0, 0, 1, [196, 44, 40], K.paint); for (const s of [-1, 1]) { chair(b, x + 0.72 * s, y, z, -s, 0, [150, 40, 36], K.paint); if (d.seats) d.seats.push(x + 0.72 * s, y, z, Math.atan2(-s, 0), 0); } r = 0.4; }
        posts.push(x, z, r);
    }
    for (let k = 0; k <= 7; k++) { const x = ARC.ax + ARC.tx * k * BAY - ARC.nx * 0.22, z = ARC.az + ARC.tz * k * BAY - ARC.nz * 0.22; if (here(x, z)) posts.push(x, z, 0.3); }   // the arcade's piers
}
// the gate's own lots: two piers and the ends of its side walls, solid; the first one draws it all
export function gateLots(lots, ux, uz, ground) {
    const G = GATE; if (G.x < ux || G.x >= ux + 64 || G.z < uz || G.z >= uz + 64 || lots.some(l => l.gate)) return;
    const gy = Math.max(ground(G.x - G.tx * 4.2, G.z - G.tz * 4.2), ground(G.x + G.tx * 4.2, G.z + G.tz * 4.2)), nx = -G.tz, nz = G.tx;
    for (const [a, c, n, id] of [[-4.6, -3.86, 2, 4], [3.86, 4.6, 2, 0], [-7.5, -6.4, 0, 0], [6.4, 7.2, 0, 0]]) {
        const p = []; for (const [s, d] of [[a, -1.2], [c, -1.2], [c, 1.2], [a, 1.2]]) p.push(G.x + G.tx * s + nx * d, G.z + G.tz * s + nz * d);
        lots.push({ p, f: [0], fy: [gy], n, y: gy - (n ? 0.75 : -1.9), s: 0, c: 7, d: REAL, k: packLook({ own: 1, v: id }), b: 0, x0: Math.min(p[0], p[2], p[4], p[6]), z0: Math.min(p[1], p[3], p[5], p[7]), x1: Math.max(p[0], p[2], p[4], p[6]), z1: Math.max(p[1], p[3], p[5], p[7]), gate: 1 });
    }
}
