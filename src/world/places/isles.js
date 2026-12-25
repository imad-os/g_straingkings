// (0.85.0) The roundabouts' islands. The builder lays each as one smooth lawn inside its kerb, with its trees and palms (tools/build-city.mjs ISLES); here the flower beds,
// planted in patterns inside a stone edge, and the fountains the open map knows: Place Oued El Makhazine (Ain Ktiouet: a round basin on a floor of zellige with
// benches in blue tiles), Place de France (a small round one) and the long one by the Avenue Mohammed V. What the map does not say (their bowls) is ours.
import { K, L } from '../materials.js';
import { rng } from '../../engine/math.js';
import { face, lathe, boxOn } from '../realfront.js';
import { tube, frond } from '../props.js';
import { line } from '../placekit.js';
import { BASINS } from './isles-line.js';
import { packLook, REAL } from '../real.js';

export const ISLES = [];                                         // x, z, radius inside the kerb, ... (index.json `isles`, set by world.js)
const STONE = [206, 198, 182], EARTH = [92, 74, 56], MARBLE = [236, 234, 228], WATER = [92, 138, 148], DROP = [206, 226, 232];
// the beds' plants: a border and two flowers for every island, by where it stands
const SETS = [[[196, 40, 44], [238, 196, 60]], [[232, 226, 214], [176, 52, 120]], [[222, 108, 44], [240, 212, 92]], [[150, 72, 158], [236, 232, 222]], [[208, 48, 74], [240, 240, 232]]], LEAF = [70, 108, 48];

// a flower bed between the circles r0 and r1 (0: a round one): the stone edge follows the ground, the plants rise a little in the middle; f(sector 0..n - 1, row 0 | 1) = the colour
function bed(b, bA, x, z, r0, r1, n, ground, f, seed) {
    const R = rng(seed), e = 0.2, H = 0.24, Y = (r, a) => ground(x + Math.cos(a) * r, z + Math.sin(a) * r), P = (r, a, h) => [x + Math.cos(a) * r, Y(r, a) + h, z + Math.sin(a) * r], rm = (r0 + r1) / 2;
    for (let i = 0; i < n; i++) {
        const a = i / n * 6.283185, c = (i + 1) / n * 6.283185, m = (a + c) / 2, X = Math.cos(m), Z = Math.sin(m);
        for (const [r, s] of r0 ? [[r1, 1], [r0, -1]] : [[r1, 1]]) {      // the edge: its outside and its top
            face(b, P(r, a, -0.25), P(r, c, -0.25), P(r, c, H), P(r, a, H), X * s, 0, Z * s, STONE, 200, L.curb, 0); face(b, P(r, a, H), P(r, c, H), P(r - e * s, c, H), P(r - e * s, a, H), 0, 1, 0, STONE, 240, L.curb, 0);
        }
        const o = r1 - e, q = r0 ? r0 + e : 0, C0 = f(i, 0), C1 = f(i, 1), k = 0.9 + R() * 0.16, T = (c) => [Math.min(255, c[0] * k) | 0, Math.min(255, c[1] * k) | 0, Math.min(255, c[2] * k) | 0], top = H + 0.1 + (o - q) * 0.07;
        face(b, P(o, a, H - 0.04), P(o, c, H - 0.04), P(rm, c, top), P(rm, a, top), X * 0.3, 1, Z * 0.3, T(C0), 225, L.grass, 0);
        face(b, P(rm, a, top), P(rm, c, top), P(q, c, r0 ? H - 0.04 : top + 0.1), P(q, a, r0 ? H - 0.04 : top + 0.1), -X * 0.3, 1, -Z * 0.3, T(C1), 230, L.grass, 0);
        if (bA) for (let j = 0; j < 2; j++) { const w = m + (R() - 0.5) * 0.2, r = j ? (rm + q) / 2 : (rm + o) / 2, p = P(r, w, H + 0.02), t = R() * 6.28; frond(bA, p[0], p[1], p[2], Math.cos(t), Math.sin(t), 0.9, 0.42, 0.4, T(j ? C1 : C0), 1); }
    }
}
// jets falling back from a circle of radius r at height h, k of them, down to the water dn lower
function jets(b, x, y, z, r, h, k, out, dn) {
    for (let i = 0; i < k; i++) { const a = i / k * 6.2832, c = Math.cos(a), s = Math.sin(a); let q = null; for (let t = 0; t <= 3; t++) { const u = t / 3, d = r + out * u, H = h + dn * (0.55 * u - 1.55 * u * u), p = [x + c * d, y + H, z + s * d]; if (q) tube(b, q[0], q[1], q[2], p[0], p[1], p[2], 0.03, 0.035, 4, DROP, 250, 250, K.paint); q = p; } }
}
const BLUE = [38, 84, 158], WHITE = [238, 236, 228], GREEN = [40, 118, 92], OCHRE = [208, 156, 66], NAVY = [26, 46, 92];
// Ain Ktiouet: the floor of zellige in rings round it (stars between bands), the tiled basin with its marble edge, three bowls, benches in blue tiles, lamps in the water's edge
function ktiouet(b, bA, B, ground, glow) {
    const x = B.x, z = B.z, y = ground(x, z), at = (r, a, h) => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], N = 48, step = 6.283185 / N;
    // two steps down into the lawn round it, then the floor
    lathe(b, x, y, z, [B.r + 0.02, -0.7, B.r + 0.02, 0.05, B.r - 0.5, 0.05], N, STONE, L.curb, 0);
    const ROWS = [[B.r - 0.5, 9.4, [WHITE, BLUE]], [9.4, 9.05, [NAVY, NAVY]], [9.05, 7.3, null], [7.3, 6.95, [OCHRE, OCHRE]], [6.95, 5.6, [GREEN, WHITE]]];
    for (const [r1, r0, C] of ROWS) for (let i = 0; i < N; i++) {
        const a = i * step, c = a + step, m = a + step / 2;
        if (C) { const g = C[i & 1]; face(b, at(r1, a, 0.052), at(r1, c, 0.052), at(r0, c, 0.052), at(r0, a, 0.052), 0, 1, 0, g, 240, L.plaster, 0, 1); continue; }
        // the stars: a lozenge in every sector, its four corners in the two other colours
        const p = (r1 + r0) / 2, S = [at(r1, m, 0.052), at(p, c, 0.052), at(r0, m, 0.052), at(p, a, 0.052)], Q = [at(r1, a, 0.052), at(r1, c, 0.052), at(r0, c, 0.052), at(r0, a, 0.052)];
        face(b, S[0], S[1], S[2], S[3], 0, 1, 0, i & 1 ? BLUE : OCHRE, 240, L.plaster, 0, 1);
        face(b, Q[0], S[0], S[3], S[3], 0, 1, 0, WHITE, 240, L.plaster, 0, 1); face(b, S[0], Q[1], S[1], S[1], 0, 1, 0, WHITE, 240, L.plaster, 0, 1); face(b, S[1], Q[2], S[2], S[2], 0, 1, 0, GREEN, 240, L.plaster, 0, 1); face(b, S[3], S[2], Q[3], Q[3], 0, 1, 0, GREEN, 240, L.plaster, 0, 1);
    }
    // the basin: its wall in panels of blue and white, the marble edge, the water
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283185, c = a + 0.2618, m = a + 0.1309, X = Math.cos(m), Z = Math.sin(m), q = (h0, h1, a0, a1, C, d) => face(b, at(5.5 + d, a0, h0), at(5.5 + d, a1, h0), at(5.5 + d, a1, h1), at(5.5 + d, a0, h1), X, 0, Z, C, 235, L.plaster, 0, 1); q(0, 0.62, a, c, i & 1 ? BLUE : WHITE, 0); q(0.14, 0.48, a + 0.07, c - 0.07, i & 1 ? WHITE : BLUE, 0.03); }
    lathe(b, x, y, z, [5.5, 0.6, 5.66, 0.62, 5.66, 0.74, 5.1, 0.74, 5.1, 0.3], 32, MARBLE, L.plaster, 0); lathe(b, x, y + 0.58, z, [5.12, 0, 0, 0.001], 32, WATER, 0, K.paint, 250);
    lathe(b, x, y + 0.2, z, [1.15, 0, 1.1, 0.75, 0.55, 0.9, 0.4, 1.5, 0.7, 1.72, 1.7, 2.05, 1.84, 2.22, 1.7, 2.2, 0.32, 2.1, 0.26, 2.8, 0.45, 2.95, 1.0, 3.18, 1.1, 3.32, 0.98, 3.3, 0.18, 3.22, 0.14, 3.7, 0.3, 3.85, 0, 4.1], 16, MARBLE, L.plaster, 0);
    jets(b, x, y, z, 1.82, 2.42, 12, 0.7, 1.8); jets(b, x, y, z, 1.08, 3.52, 8, 0.45, 1.05);
    // eight benches in blue tiles round the floor
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.2832, c = Math.cos(a), s = Math.sin(a), F = line(x + c * 9.2 + s * 1.15, z + s * 9.2 - c * 1.15, -s, c, 2.3, y); for (const [h0, h1, C, e] of [[0.05, 0.4, BLUE, 0], [0.4, 0.5, WHITE, 0.06]]) boxOn(b, F, -e, 2.3 + e, y + h0, y + h1, -0.27 - e, 0.27 + e, C, L.plaster); for (let k = 0; k < 5; k++) boxOn(b, F, 0.1 + k * 0.44, 0.38 + k * 0.44, y + 0.12, y + 0.34, -0.285, 0.285, k & 1 ? OCHRE : WHITE, L.plaster); }
    if (glow) { glow.push(x, y + 0.1, z, 9, 120, 190, 255, 90, 0, x, y + 1.0, z, 2.2, 150, 205, 255, 70, 1); for (let i = 0; i < 4; i++) { const a = (i + 0.25) / 4 * 6.2832; glow.push(x + Math.cos(a) * 7.8, y + 0.12, z + Math.sin(a) * 7.8, 5, 255, 206, 146, 70, 0, x + Math.cos(a) * 7.8, y + 0.3, z + Math.sin(a) * 7.8, 0.5, 255, 214, 160, 60, 1); } }
}
// the long one by the Avenue Mohammed V (739, 326): three basins one step lower than the other, down the square's slope
const SMALL = { x: -92.6, z: -29.8 };
const LONG = { x: 739.2, z: 325.6, ax: 0.9175, az: 0.3978, w: 22.4, d: 4.8 };
const longAt = (k) => { const l = LONG, s = l.w / 3, t = -l.w / 2 + s * (k + 0.5); return [l.x + l.ax * t, l.z + l.az * t, s / 2, l.d / 2]; };
const longY = (k, ground) => { const [x, z, hw, hd] = longAt(k); let y = -1e9; for (const i of [-1, 1]) for (const j of [-1, 1]) y = Math.max(y, ground(x + LONG.ax * hw * i - LONG.az * hd * j, z + LONG.az * hw * i + LONG.ax * hd * j)); return y + 0.45; };
function long(b, ground, glow) {
    for (let k = 0; k < 3; k++) {
        const [x, z, hw, hd] = longAt(k), y = longY(k, ground), ux = LONG.ax, uz = LONG.az, p = (s, d, h) => [x + ux * s - uz * d, y + h, z + uz * s + ux * d];
        for (const [s, d, l, nx, nz] of [[1, 0, hd, ux, uz], [-1, 0, hd, -ux, -uz], [0, 1, hw, -uz, ux], [0, -1, hw, uz, -ux]]) {      // four walls: tiles, a marble edge
            const a = s ? [s * hw, -l] : [-l, d * hd], c = s ? [s * hw, l] : [l, d * hd], n = Math.round(l * 1.6), i0 = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
            face(b, p(a[0], a[1], -2.4), p(c[0], c[1], -2.4), p(c[0], c[1], -0.34), p(a[0], a[1], -0.34), nx, 0, nz, STONE, 215, L.curb, 0);
            for (let i = 0; i < n; i++) { const u = i0(i / n), v = i0((i + 1) / n); face(b, p(u[0], u[1], -0.34), p(v[0], v[1], -0.34), p(v[0], v[1], 0), p(u[0], u[1], 0), nx, 0, nz, i & 1 ? BLUE : WHITE, 235, L.plaster, 0, 1); }
            const e = 0.34, I = (q) => [q[0] - (s ? s * e : Math.sign(q[0]) * e), q[1] - (d ? d * e : Math.sign(q[1]) * e)], ai = I(a), ci = I(c);
            face(b, p(a[0], a[1], 0), p(c[0], c[1], 0), p(ci[0], ci[1], 0), p(ai[0], ai[1], 0), 0, 1, 0, MARBLE, 242, L.plaster, 0); face(b, p(ai[0], ai[1], -0.2), p(ci[0], ci[1], -0.2), p(ci[0], ci[1], 0), p(ai[0], ai[1], 0), -nx, 0, -nz, MARBLE, 200, L.plaster, 0);
        }
        const w = hw - 0.34, d = hd - 0.34; face(b, p(-w, -d, -0.14), p(w, -d, -0.14), p(w, d, -0.14), p(-w, d, -0.14), 0, 1, 0, WATER, 250, 0, K.paint);
        for (const s of [-0.5, 0.5]) { const q = p(s * hw, 0, -0.14); lathe(b, q[0], q[1] - 0.1, q[2], [0.16, 0, 0.12, 0.3, 0.05, 0.36], 8, MARBLE, L.plaster, 0); jets(b, q[0], q[1], q[2], 0.05, 0.3, 6, 0.8, 0.9); if (glow) glow.push(q[0], q[1] + 0.05, q[2], 3.4, 120, 190, 255, 70, 0, q[0], q[1] + 0.6, q[2], 0.9, 150, 205, 255, 60, 1); }
    }
}
// Place de France: a round basin in the middle of the small ring, flowers round its foot
export function smallFountain(b, bA, x, y, z) {
    lathe(b, x, y - 0.1, z, [2.7, 0, 2.7, 0.32, 2.5, 0.32], 22, [198, 192, 180], L.plaster, 0);
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283185, c = a + 0.2856, m = a + 0.1428, C = [[196, 40, 44], [238, 226, 214], [70, 108, 48]][i % 3], p = (r, t, h) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r]; face(b, p(2.5, a, 0.2), p(2.5, c, 0.2), p(1.95, c, 0.34), p(1.95, a, 0.34), Math.cos(m) * 0.3, 1, Math.sin(m) * 0.3, C, 225, L.grass, 0); if (bA) { const q = p(2.2, m, 0.24); frond(bA, q[0], q[1], q[2], Math.cos(m), Math.sin(m), 0.9, 0.36, 0.34, C, 1); } }
    lathe(b, x, y, z, [1.98, 0, 1.98, 0.62, 2.08, 0.66, 2.08, 0.76, 1.74, 0.76, 1.74, 0.4], 22, MARBLE, L.plaster, 0); lathe(b, x, y + 0.6, z, [1.76, 0, 0, 0.001], 22, WATER, 0, K.paint, 250);
    lathe(b, x, y + 0.3, z, [0.42, 0, 0.36, 0.5, 0.2, 0.62, 0.17, 1.15, 0.35, 1.3, 0.92, 1.5, 1.0, 1.62, 0.9, 1.6, 0.14, 1.52, 0.1, 1.95, 0.2, 2.05, 0, 2.2], 12, MARBLE, L.plaster, 0);
    jets(b, x, y, z, 0.98, 1.92, 8, 0.42, 1.2); return 2.8;
}
// with a tile's ground (landmarks.js placeChunk): the islands and fountains whose middle lies in this chunk; busy(x, z, m) = something of the tile's own stands there
export function isleChunk(b, bA, ground, here, glow, posts, d) {
    const near = (x, z, m) => { for (const k of ['palms', 'trees', 'lamps']) for (const p of d[k]) if ((p[0] - x) * (p[0] - x) + (p[2] - z) * (p[2] - z) < m * m) return true; return false; };
    for (let i = 0; i < ISLES.length; i += 3) {
        const x = ISLES[i], z = ISLES[i + 1], r = ISLES[i + 2]; if (!here(x, z) || BASINS.some(q => Math.hypot(q.x - x, q.z - z) < r)) continue;
        const h = Math.abs(Math.round(x * 7 + z * 13)), S = SETS[h % SETS.length], n = r < 6 ? 16 : r < 12 ? 24 : 36, w = 2 + h % 3, f = (k, j) => j ? S[0] : ((k / w | 0) & 1 ? S[1] : LEAF);
        if (r < 9) { const q = Math.min(2.7, r - 1.2); if (q > 1.2) bed(b, bA, x, z, 0, q, n, ground, f, h); }
        else { bed(b, bA, x, z, 0, 3.4, n, ground, f, h); if (r > 13) { const m = r * 0.4; for (let k = 0; k < 6; k++) { const a = h + k * 1.0472, X = x + Math.cos(a) * m, Z = z + Math.sin(a) * m; if (!near(X, Z, 2)) bed(b, bA, X, Z, 0, 1.25, 10, ground, (q, j) => j ? S[k & 1] : LEAF, h + k); } } }
    }
    for (const B of BASINS) if (here(B.x, B.z)) {
        ktiouet(b, bA, B, ground, glow);
        for (let k = 0; k < 8; k++) { const a = k * 0.7854, X = B.x + Math.cos(a) * (B.r + 3.6), Z = B.z + Math.sin(a) * (B.r + 3.6), S = SETS[k & 1]; if (!near(X, Z, 2.6)) bed(b, bA, X, Z, 0, 1.7, 14, ground, (q, j) => j ? S[0] : (q & 1 ? S[1] : LEAF), 40 + k); }      // (flower beds in a ring on the lawn round it)
    }
    if (here(LONG.x, LONG.z)) long(b, ground, glow);
    for (const B of BASINS) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.2832; for (const s of [-0.75, 0, 0.75]) { const x = B.x + Math.cos(a) * 9.2 - Math.sin(a) * s, z = B.z + Math.sin(a) * 9.2 + Math.cos(a) * s; if (here(x, z)) posts.push(x, z, 0.36); } }
}
// their basins as solid lots that draw nothing themselves (v: 86): pushed when the tile is read, like the gate's piers (socco.js gateLots)
export function isleLots(lots, ux, uz, ground) {
    const add = (p, y, n) => { let x = 0, z = 0, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x += p[i] * 2 / p.length; z += p[i + 1] * 2 / p.length; x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
        if (x < ux || x >= ux + 64 || z < uz || z >= uz + 64 || lots.some(l => l.isle && Math.abs(l.x0 - x0) < 0.1 && Math.abs(l.z0 - z0) < 0.1)) return; lots.push({ p, f: [0], fy: [y], n: 0, y, s: 0, c: 7, d: REAL, k: packLook({ own: 1, v: 86 }), b: 0, x0, z0, x1, z1, isle: 1 }); };
    for (const B of BASINS) add(Array.from({ length: 32 }, (_, i) => { const a = (i >> 1) / 16 * 6.283185; return i & 1 ? B.z + Math.sin(a) * 5.7 : B.x + Math.cos(a) * 5.7; }), ground(B.x, B.z) - 0.35, 0);
    // the small one on Place de France (pasteur.js draws it): a post pushes the street's people only, not him
    add(Array.from({ length: 24 }, (_, i) => { const a = (i >> 1) / 12 * 6.283185; return i & 1 ? SMALL.z + Math.sin(a) * 2.6 : SMALL.x + Math.cos(a) * 2.6; }), ground(SMALL.x, SMALL.z) - 0.35, 0);
    for (let k = 0; k < 3; k++) { const [x, z, hw, hd] = longAt(k), p = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(x + LONG.ax * hw * i - LONG.az * hd * j, z + LONG.az * hw * i + LONG.ax * hd * j); add(p, longY(k, ground) - 1.1, 0); }
}
