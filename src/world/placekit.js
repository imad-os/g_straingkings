// (step 8 of docs/XBOX_TV_PLAN.md) What the popular places are built with: small shapes, and what stands on a square (palms, araucarias, lanterns, flags,
// benches, planters, cannons). The places themselves: src/world/places/*.js; their registry: src/world/landmarks.js.
import { L, K } from './materials.js';
import { rng } from '../engine/math.js';
import { frame, wall, wallWithOpenings, windowIn } from './facade.js';
import { face, at, lathe } from './realfront.js';
import { tube, frond } from './props.js';
import { box as boxAt } from './terrace.js';

export const WHITE = [244, 243, 238], STONE = [214, 170, 108], CREAM = [238, 220, 170], DARK = [44, 42, 40], RED = [176, 46, 42], GOLD = [214, 176, 84], BROWN = [96, 66, 46], MARBLE = [212, 204, 190];

// the side of a landmark that looks towards (nx, nz): the longest of those that do
export function sideTo(lot, nx, nz) { let F = null, best = -1; for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y), q = (f.nx * nx + f.nz * nz) * Math.min(1, f.w / 4); if (q > best) { best = q; F = f; F.i = i; } } return F; }
export function middle(lot) { let x = 0, z = 0; const n = lot.p.length; for (let i = 0; i < n; i += 2) { x += lot.p[i]; z += lot.p[i + 1]; } return [x * 2 / n, z * 2 / n]; }
// a frame of our own: from (ax, az), w along (tx, tz), looking to (tz, -tx)
export const line = (ax, az, tx, tz, w, base) => ({ ax, az, bx: ax + tx * w, bz: az + tz * w, tx, tz, nx: tz, nz: -tx, w, base });
export const back = (F, d) => line(F.bx + F.nx * d, F.bz + F.nz * d, -F.tx, -F.tz, F.w, F.base);
// four walls and a top round (x, z), its axes (ux, uz) along hw
export function block(b, x, z, ux, uz, hw, hd, y0, y1, col, layer, kind) {
    const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(q => [x + ux * q[0] - uz * q[1], z + uz * q[0] + ux * q[1]]);
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; face(b, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], (p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z, col, 232, layer, kind || 0); }
    face(b, [c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], 0, 1, 0, col, 240, layer, kind || 0);
    return c;
}
export function disc(b, F, s, h, r, d, col, n) { const c = at(F, s, h, d), i0 = b.v(c[0], c[1], c[2], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 250, 0, K.paint, 0, 0); let p = -1; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = at(F, s + Math.cos(a) * r, h + Math.sin(a) * r, d), j = b.v(q[0], q[1], q[2], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 250, 0, K.paint, 0, 0); if (p >= 0) b.tri(i0, p, j); p = j; } }

// ---- what stands on the square
// a flag: cloth in four waves from its pole at (x, y top, z) along (dx, dz); star: Morocco's green one, else a cross of that colour
export function cloth(b, x, y, z, dx, dz, w, h, col, mark) {
    const l = Math.sqrt(dx * dx + dz * dz); dx /= l; dz /= l; const n = 5, V = (i, t, k, e) => { const s = i / n, o = Math.sin(s * 5.2) * 0.14 * s + (e || 0); return b.v(x + dx * s * w - dz * o, y - t * h - s * s * 0.22, z + dz * s * w + dx * o, -dz, 0.15, dx, 0, 0, k[0], k[1], k[2], 205 + (i & 1) * 40, 0, K.paint, 0, 0); };
    b.two = true; for (let i = 0; i < n; i++) b.quad(V(i, 0, col), V(i + 1, 0, col), V(i + 1, 1, col), V(i, 1, col));
    if (mark === RED) for (const e of [0.02, -0.02]) { for (let i = 0; i < n; i++) b.quad(V(i, 0.4, mark, e), V(i + 1, 0.4, mark, e), V(i + 1, 0.6, mark, e), V(i, 0.6, mark, e)); b.quad(V(2.1, 0, mark, e), V(2.8, 0, mark, e), V(2.8, 1, mark, e), V(2.1, 1, mark, e)); }
    else for (const e of [0.03, -0.03]) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708, c = a + 2.5133, q = h * 0.24, p = (t, r) => V(2.5 + Math.cos(t) * r * n / w, 0.5 + Math.sin(t) * r / h, mark, e); b.quad(p(a, q), p(a + 0.25, q * 0.82), p(c, q), p(c - 0.25, q * 0.82)); }
    b.two = false;
}
export function flagPole(b, x, y, z, d) { tube(b, x, y - 0.1, z, x, y + 9.5, z, 0.07, 0.045, 6, [228, 228, 224], 200, 245, K.paint); cloth(b, x, y + 9.3, z, Math.cos(d), Math.sin(d), 2.5, 1.65, [193, 39, 45], [0, 98, 51]); }
// the slim fan palms of the square: a tall thin trunk, dead leaves hanging under a small round crown
export function tallPalm(b, bA, x, y, z, seed) {
    const R = rng(seed * 611 + 5), h = 10.5 + R() * 5, la = R() * 6.28, le = R() * 0.6; let px = x, py = y - 0.1, pz = z;
    for (let i = 1; i <= 4; i++) { const t = i / 4, cx = x + Math.cos(la) * le * t * t, cz = z + Math.sin(la) * le * t * t, cy = y + h * t; tube(b, px, py, pz, cx, cy, cz, i === 1 ? 0.27 : 0.2 - i * 0.012, 0.19 - i * 0.012, 7, [138, 120, 98], i === 1 ? 150 : 205, 225, K.trunk, py - y, cy - y); px = cx; py = cy; pz = cz; }
    tube(b, px, py - 1.3, pz, px, py + 0.1, pz, 0.34, 0.5, 8, [132, 108, 70], 150, 190, K.trunk, 0, 3);
    if (!bA) return;
    for (let f = 0; f < 20; f++) { const a = f * 2.4 + R() * 0.4, up = 1.1 - f / 20 * 1.7, dead = f > 17; frond(bA, px, py + 0.1, pz, Math.cos(a), Math.sin(a), up, 1.75 + R() * 0.45, 1.25, dead ? [140, 118, 74] : [66 + R() * 20 | 0, 96 + R() * 20 | 0, 50 + R() * 12 | 0], 4); }
}
// an araucaria: a straight trunk, rings of level branches, shorter to the top
export function araucaria(b, bA, x, y, z, seed) {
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
export function bench(b, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); boxAt(b, x, y + 0.42, z, c, s, 1.0, 0.07, 0.26, [214, 208, 194], K.paint); for (const k of [-0.7, 0.7]) boxAt(b, x + c * k, y + 0.18, z + s * k, c, s, 0.12, 0.2, 0.2, [196, 190, 176], K.paint); }
export function planter(b, bA, x, y, z, a, seed) { const c = Math.cos(a), s = Math.sin(a), R = rng(seed + 9); boxAt(b, x, y + 0.42, z, c, s, 0.62, 0.42, 0.62, [44, 46, 50], K.paint); lathe(b, x, y + 0.8, z, [0.55, 0, 0.66, 0.3, 0.45, 0.62, 0, 0.72], 8, [58, 92, 50], 0, K.paint, 200); if (bA) for (let i = 0; i < 7; i++) { const t = i * 0.9 + R(); frond(bA, x, y + 1.15, z, Math.cos(t), Math.sin(t), 0.8, 0.95, 0.4, [70, 110, 54], 3); } }
// an old cannon on its carriage, as before the Mendoubia's door
export const cap = (b, x, y, z, nx, nz, r, col, n) => disc(b, line(x, z, -nz, nx, 1, y), 0, y, r, 0, col, n);     // the closed end of a level tube, looking to (nx, nz)
export function cannon(b, x, y, z, a) {
    const c = Math.cos(a), s = Math.sin(a), I = [52, 58, 54]; boxAt(b, x, y + 0.42, z, c, s, 0.75, 0.14, 0.3, [70, 54, 42], K.paint); tube(b, x - c * 0.95, y + 0.72, z - s * 0.95, x + c * 1.35, y + 1.08, z + s * 1.35, 0.23, 0.14, 10, I, 210, 235, K.paint);
    cap(b, x - c * 0.95, y + 0.72, z - s * 0.95, -c, -s, 0.23, I, 10); cap(b, x + c * 1.35, y + 1.08, z + s * 1.35, c, s, 0.17, I, 10); cap(b, x + c * 1.36, y + 1.08, z + s * 1.36, c, s, 0.08, [16, 18, 18], 8);
    for (const [e, f] of [[-0.45, -0.38], [-0.45, 0.38], [0.45, -0.38], [0.45, 0.38]]) { const X = x + c * e - s * f, Z = z + s * e + c * f; tube(b, X + s * 0.07, y + 0.24, Z - c * 0.07, X - s * 0.07, y + 0.24, Z + c * 0.07, 0.24, 0.24, 10, [60, 46, 36], 200, 200, K.paint); const k = f > 0 ? 1 : -1; cap(b, X - s * 0.07 * k, y + 0.24, Z + c * 0.07 * k, -s * k, c * k, 0.24, [70, 54, 42], 10); }
}

// ---- (group 1, the centre)
export const IRON = [34, 36, 38], BRONZE = [88, 78, 60], RTILE = [178, 86, 58], RTILE_D = [132, 62, 44];
// a long bronze cannon on an iron carriage with spoked wheels, its mouth up over the wall: those of Sour Al Maagazine
export function bronzeCannon(b, x, y, z, a) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, h, w) => [x + c * u - s * (w || 0), y + h, z + s * u + c * (w || 0)], T = (p, q, r0, r1, n, col, k) => tube(b, p[0], p[1], p[2], q[0], q[1], q[2], r0, r1, n, col, 205, 240, k === undefined ? K.paint : k);
    const B = (t) => P(-1.05 + t * 3.55, 1.0 + t * 1.32);                                              // along the barrel: 0 its foot, 1 its mouth
    T(B(-0.07), B(0), 0.07, 0.27, 9, BRONZE); T(B(0), B(0.36), 0.27, 0.235, 12, BRONZE); T(B(0.36), B(0.95), 0.215, 0.15, 12, BRONZE); T(B(0.95), B(1), 0.2, 0.2, 12, BRONZE);
    for (const t of [0.02, 0.2, 0.37, 0.62]) T(B(t), B(t + 0.018), 0.295 - t * 0.12, 0.295 - t * 0.12, 12, [104, 94, 72]);
    const m = B(1.003), nx = 0.937; { const V = (r, k, col) => { const w = Math.cos(k) * r, h = Math.sin(k) * r; return b.v(m[0] - s * w - c * h * 0.35, m[1] + h * nx, m[2] + c * w - s * h * 0.35, c * nx, 0.35, s * nx, 0, 0, col[0], col[1], col[2], 240, 0, K.paint, 0, 0); }; for (const [r, col] of [[0.2, BRONZE], [0.12, [14, 14, 14]]]) { const o = b.v(m[0] + c * 0.004 * (r < 0.15 ? 1 : 0), m[1], m[2] + s * 0.004 * (r < 0.15 ? 1 : 0), c * nx, 0.35, s * nx, 0, 0, col[0], col[1], col[2], 240, 0, K.paint, 0, 0); let p = -1; for (let i = 0; i <= 12; i++) { const j = V(r, i / 12 * 6.2832, col); if (p >= 0) b.tri(o, p, j); p = j; } } }
    for (const w of [-0.34, 0.34]) {                                                                   // the two cheeks: posts and rails, the wheels outside them
        T(P(-1.0, 0.36, w), P(0.62, 0.36, w), 0.05, 0.05, 5, IRON); T(P(0.62, 0.36, w), P(0.2, 1.32, w), 0.055, 0.05, 5, IRON); T(P(0.02, 0.36, w), P(0.2, 1.32, w), 0.055, 0.05, 5, IRON); T(P(-1.0, 0.36, w), P(-0.95, 0.72, w), 0.05, 0.05, 5, IRON); T(P(-0.95, 0.72, w), P(0.2, 1.2, w), 0.045, 0.045, 5, IRON);
        for (const u of [-0.82, 0.5]) { const k = w > 0 ? 1 : -1, C = P(u, 0.3, w + 0.09 * k), D = P(u, 0.3, w + 0.17 * k); T(C, D, 0.3, 0.3, 12, IRON); cap(b, D[0], D[1], D[2], -s * k, c * k, 0.3, IRON, 12); cap(b, D[0] - s * k * 0.006, D[1], D[2] + c * k * 0.006, -s * k, c * k, 0.22, [92, 90, 84], 12); for (let i = 0; i < 3; i++) { const e = i * 1.0472; T([D[0] - s * k * 0.02 + c * Math.cos(e) * 0.24, D[1] + Math.sin(e) * 0.24, D[2] + c * k * 0.02 + s * Math.cos(e) * 0.24], [D[0] - s * k * 0.02 - c * Math.cos(e) * 0.24, D[1] - Math.sin(e) * 0.24, D[2] + c * k * 0.02 - s * Math.cos(e) * 0.24], 0.028, 0.028, 4, IRON); } }
    }
    T(P(0.2, 1.24, -0.42), P(0.2, 1.24, 0.42), 0.075, 0.075, 8, IRON);
}
// a ficus clipped flat like a table, as they stand on Place de France
export function ficus(b, bA, x, y, z, seed) {
    const R = rng(seed * 733 + 11), h = 2.9 + R() * 0.3, r = 2.7 + R() * 0.7, la = R() * 6.28, G = [62 + R() * 14 | 0, 96 + R() * 14 | 0, 44];
    tube(b, x, y - 0.1, z, x + Math.cos(la) * 0.12, y + 1.7, z + Math.sin(la) * 0.12, 0.24, 0.17, 7, [122, 110, 94], 150, 215, K.trunk, 0, 1.7);
    for (let i = 0; i < 4; i++) { const a = la + i * 1.5708 + R() * 0.5; tube(b, x + Math.cos(la) * 0.12, y + 1.65, z + Math.sin(la) * 0.12, x + Math.cos(a) * r * 0.55, y + h + 0.2, z + Math.sin(a) * r * 0.55, 0.12, 0.05, 5, [122, 110, 94], 205, 150, K.trunk, 0, 1.5); }
    lathe(b, x, y + h, z, [0, 0.16, r * 0.6, 0.02, r * 0.93, 0.1, r, 0.34, r * 0.97, 0.78, r * 0.86, 0.98, r * 0.4, 1.12, 0, 1.14], 14, G, L.grass, 0, 190);
    if (bA) for (let i = 0; i < 22; i++) { const a = i * 2.4 + R(), q = r * (i < 13 ? 0.9 : 0.3 + R() * 0.5); frond(bA, x + Math.cos(a) * q, y + h + (i < 13 ? 0.35 + R() * 0.4 : 1.02), z + Math.sin(a) * q, Math.cos(a), Math.sin(a), 0.35 + R() * 0.3, 0.55, 0.5, [G[0] + 12, G[1] + 16, G[2] + 6], 1); }
}
// a tall dark cypress
export function cypress(b, bA, x, y, z, seed) {
    const R = rng(seed * 197 + 3), h = 10 + R() * 4, r = 1.5 + R() * 0.5, G = [36, 58, 38], p = [0.25, 0]; tube(b, x, y - 0.1, z, x, y + 1.2, z, 0.22, 0.2, 6, [92, 78, 62], 140, 170, K.trunk);
    for (let i = 0; i < 8; i++) { const t = i / 8; p.push(r * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) * (0.92 + R() * 0.16) + 0.05, 0.4 + t * (h - 1)); } p.push(0, h - 0.6);
    lathe(b, x, y + 0.7, z, p, 9, G, L.grass, 0, 200);
    if (bA) for (let i = 0; i < 30; i++) { const t = i / 30, a = i * 2.4, q = r * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) * 0.85; frond(bA, x + Math.cos(a) * q, y + 1.2 + t * (h - 1), z + Math.sin(a) * q, Math.cos(a), Math.sin(a), 1.3, 0.9, 0.5, [G[0] + 10, G[1] + 14, G[2] + 6], 1); }
}
// a bush in flower: bougainvillea (magenta) or a green one
export function bush(b, bA, x, y, z, seed, col) {
    const R = rng(seed * 91 + 7), r = 0.8 + R() * 0.7; lathe(b, x, y - 0.1, z, [r * 0.8, 0, r, r * 0.45, r * 0.8, r * 0.95, 0, r * 1.15], 8, [58, 88, 46], L.grass, 0, 185);
    if (bA) for (let i = 0; i < 14; i++) { const a = i * 2.4, q = r * (0.5 + R() * 0.5); frond(bA, x + Math.cos(a) * q, y + r * (0.3 + R() * 0.8), z + Math.sin(a) * q, Math.cos(a), Math.sin(a), 0.7, 0.6, 0.55, col || [76, 112, 52], 1); }
}
// a low black bowl with plants, as they stand along the boulevards
export function bowl(b, bA, x, y, z, a, seed) { const R = rng(seed + 9); lathe(b, x, y, z, [0.45, 0, 0.5, 0.1, 0.95, 0.42, 1.0, 0.5, 0.88, 0.48, 0.8, 0.42], 12, [40, 42, 44], 0, K.paint, 225); lathe(b, x, y + 0.4, z, [0.84, 0, 0.5, 0.2, 0, 0.3], 10, [70, 92, 50], L.grass, 0, 215); if (bA) for (let i = 0; i < 9; i++) { const t = i * 0.7 + R() * 0.4; frond(bA, x + Math.cos(t) * 0.3, y + 0.5, z + Math.sin(t) * 0.3, Math.cos(t), Math.sin(t), 0.9, 0.7, 0.35, [74, 112, 52], 1); } }
// a hoarding on a roof: its board on a lattice, looking to (nx, nz)
export function hoarding(b, x, y, z, nx, nz, w, h, col) {
    const F = line(x + nz * w / 2, z - nx * w / 2, -nz, nx, w, y);
    if (F.nx * nx + F.nz * nz < 0) { const q = F.ax; F.ax = F.bx; F.bx = q; const r = F.az; F.az = F.bz; F.bz = r; F.tx = -F.tx; F.tz = -F.tz; F.nx = -F.nx; F.nz = -F.nz; }
    const p = (s, u, d) => at(F, s, y + u, d); b.two = true; face(b, p(0, 1.2, 0), p(w, 1.2, 0), p(w, 1.2 + h, 0), p(0, 1.2 + h, 0), nx, 0, nz, col, 240, 0, K.paint); b.two = false;
    for (let i = 0; i <= 3; i++) { const s = w * (0.06 + i * 0.293), A = p(s, 0, -0.1), B = p(s, 1.2 + h, -0.1), C = p(s, 0, -1.7); tube(b, A[0], A[1], A[2], B[0], B[1], B[2], 0.05, 0.05, 4, IRON, 215, 230, K.paint); tube(b, C[0], C[1], C[2], B[0], B[1] - h * 0.3, B[2], 0.04, 0.04, 4, IRON, 215, 230, K.paint); }
    return F;
}
// a wall along a line of points on the ground as it is drawn, in short pieces, those of this chunk only (here): o = { h, t, col, layer, side: which side's ground its foot stands on (+1 the
// right of the way it runs), coping: a colour for a small roof of tiles, from, to: only this stretch of it in metres }
export function wallRun(b, pts, ground, here, o) {
    let run = 0; const t = (o.t || 0.4) / 2, L0 = o.layer === undefined ? L.plaster : o.layer;
    for (let i = 1; i < pts.length; i++) {
        const A = pts[i - 1], B = pts[i], w = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(w / 3)), tx = (B[0] - A[0]) / w, tz = (B[1] - A[1]) / w, nx = -tz, nz = tx;                  // (nx, nz): the right of the way it runs
        for (let k = 0; k < n; k++) {
            const s0 = w * k / n, s1 = w * (k + 1) / n, r0 = run + s0, r1 = run + s1; if (o.from !== undefined && (r1 <= o.from + 0.01 || r0 >= o.to - 0.01)) continue;
            const x0 = A[0] + tx * s0, z0 = A[1] + tz * s0, x1 = A[0] + tx * s1, z1 = A[1] + tz * s1; if (!here((x0 + x1) / 2, (z0 + z1) / 2)) continue;
            const e = (o.side || 1) * (t + 0.35), y0 = ground(x0 + nx * e, z0 + nz * e), y1 = ground(x1 + nx * e, z1 + nz * e), f = (q) => Math.min(ground((x0 + x1) / 2 + nx * q * (t + 0.5), (z0 + z1) / 2 + nz * q * (t + 0.5)), y0, y1) - 0.5, V = (x, z, q, y) => [x + nx * t * q, y, z + nz * t * q];
            for (const q of [1, -1]) face(b, V(x0, z0, q, f(q)), V(x1, z1, q, f(q)), V(x1, z1, q, y1 + o.h), V(x0, z0, q, y0 + o.h), nx * q, 0, nz * q, o.col, 232, L0, 0);
            if (!o.coping) face(b, V(x0, z0, 1, y0 + o.h), V(x1, z1, 1, y1 + o.h), V(x1, z1, -1, y1 + o.h), V(x0, z0, -1, y0 + o.h), 0, 1, 0, o.top || o.col, 242, L0, 0);
            else for (const q of [1, -1]) face(b, V(x0, z0, q * 1.7, y0 + o.h - 0.06), V(x1, z1, q * 1.7, y1 + o.h - 0.06), V(x1, z1, 0, y1 + o.h + 0.2), V(x0, z0, 0, y0 + o.h + 0.2), nx * q, 2, nz * q, o.coping, 238, L.rolling, 0, 0.5, true);
            if (o.rail && o.bA) { const F = line(x0, z0, tx, tz, w / n, y0), W = (a, h, u, v) => o.bA.v(a[0], h, a[2], F.nx, 0, F.nz, u, v, IRON[0], IRON[1], IRON[2], 255, 0, K.cut, 0, 1), p = V(x0, z0, 0, 0), q = V(x1, z1, 0, 0); o.bA.quad(W(p, y0 + o.h, r0 / 2, 0), W(q, y1 + o.h, r1 / 2, 0), W(q, y1 + o.h + o.rail, r1 / 2, 1), W(p, y0 + o.h + o.rail, r0 / 2, 1)); }
            if ((i === 1 && k === 0) || (o.from !== undefined && r0 <= o.from + 0.02)) face(b, V(x0, z0, 1, f(1)), V(x0, z0, -1, f(-1)), V(x0, z0, -1, y0 + o.h), V(x0, z0, 1, y0 + o.h), -tx, 0, -tz, o.col, 220, L0, 0);
            if ((i === pts.length - 1 && k === n - 1) || (o.from !== undefined && r1 >= o.to - 0.02)) face(b, V(x1, z1, 1, f(1)), V(x1, z1, -1, f(-1)), V(x1, z1, -1, y1 + o.h), V(x1, z1, 1, y1 + o.h), tx, 0, tz, o.col, 220, L0, 0);
        }
        run += w;
    }
}
export const inPoly = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
// strips of another stone across a paving: a net of lines every `gap` metres along (ux, uz) from (ox, oz), inside the polygon, laid on the ground as drawn
export function strips(b, poly, ox, oz, ux, uz, gap, w, col, layer, ground, here) {
    let a0 = 1e9, a1 = -1e9, d0 = 1e9, d1 = -1e9; for (const p of poly) { const a = (p[0] - ox) * ux + (p[1] - oz) * uz, d = (p[0] - ox) * -uz + (p[1] - oz) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
    const st = gap, Q = (a, d) => [ox + ux * a - uz * d, oz + uz * a + ux * d];
    const lay = (a, d, e, f) => { const c = Q((a + e) / 2, (d + f) / 2); if (!here(c[0], c[1])) return; const p = [Q(a, d), Q(e, d), Q(e, f), Q(a, f)]; for (const q of p) if (!inPoly(poly, q[0], q[1])) return; const v = p.map(q => [q[0], ground(q[0], q[1]) + 0.018, q[1]]); face(b, v[0], v[1], v[2], v[3], 0, 1, 0, col, 238, layer, 0, 0.9); };
    for (let d = Math.ceil(d0 / gap) * gap; d < d1; d += gap) for (let a = Math.floor(a0 / st) * st; a < a1; a += st) lay(a + w / 2, d - w / 2, a + st - w / 2, d + w / 2);
    for (let a = Math.ceil(a0 / gap) * gap; a < a1; a += gap) for (let d = Math.floor(d0 / st) * st; d < d1; d += st) lay(a - w / 2, d - w / 2, a + w / 2, d + st - w / 2);
}
// floors of windows on a landmark's side: n floors fh high from y0, bays bw wide, each window ww wide from lo to hi over its floor
export function windows(b, bA, F, y0, n, fh, bw, ww, lo, hi, col, sh, fr, R, french) {
    const nb = Math.max(1, Math.round(F.w / bw)), q = F.w / nb;
    for (let f = 0; f < n; f++) { const h = y0 + f * fh, ops = []; for (let k = 0; k < nb; k++) ops.push([(k + 0.5) * q - ww / 2, (k + 0.5) * q + ww / 2, h + lo, h + hi]); wallWithOpenings(b, F, 0, F.w, h, h + fh, ops, 0.24, col, L.plaster); for (const op of ops) { if (sh) windowIn(b, bA, F, op, 0.24, fr, sh, R, f, french); else { wall(b, F, op[0], op[1], op[2], op[3], -0.22, fr, 255, 0, K.glass, (R() * 255) | 0, 0, 1); if (R() < 0.45) wall(b, F, op[0], op[1], op[3] - (op[3] - op[2]) * (0.25 + R() * 0.7), op[3], -0.17, [226, 225, 219], 235, L.rolling, 0, 0, 0); } } }
    return nb;
}
// the black street lamp of Boulevard Mohammed V: a slim ornate pole, two lanterns hanging from curled arms at two heights
export function streetLantern(b, x, y, z, dx, dz, glow) {
    const N = [30, 32, 34], T = (r0, r1, h0, h1, n) => tube(b, x, y + h0, z, x, y + h1, z, r0, r1, n || 8, N, 215, 235, K.paint);
    T(0.24, 0.2, 0, 0.35); T(0.2, 0.1, 0.35, 0.9); T(0.13, 0.13, 0.9, 1.0); T(0.08, 0.06, 1.0, 6.9); T(0.1, 0.1, 3.2, 3.3); T(0.04, 0.005, 6.9, 7.5, 5);
    for (const [k, h] of [[1, 6.5], [-1, 5.0]]) {
        const c = dx * k, s = dz * k, X = x + c * 0.95, Z = z + s * 0.95, P = [[0, -0.55], [0.35, -0.1], [0.7, 0.12], [0.95, 0.02]];
        for (let i = 1; i < 4; i++) tube(b, x + c * P[i - 1][0], y + h + P[i - 1][1], z + s * P[i - 1][0], x + c * P[i][0], y + h + P[i][1], z + s * P[i][0], 0.035, 0.03, 5, N, 225, 235, K.paint);
        tube(b, X, y + h + 0.02, Z, X, y + h - 0.16, Z, 0.04, 0.24, 6, N, 235, 225, K.paint); tube(b, X, y + h - 0.16, Z, X, y + h - 0.62, Z, 0.21, 0.12, 6, [255, 214, 150], 255, 255, K.light); tube(b, X, y + h - 0.62, Z, X, y + h - 0.7, Z, 0.12, 0.03, 6, N, 200, 200, K.paint);
        if (glow) glow.push(X, y + h - 0.4, Z, 1.3, 255, 205, 150, 90, 1);
    }
    if (glow) glow.push(x + dx, y + 0.05, z + dz, 14, 255, 198, 132, 105, 0);
}
// the tall steel lamp of Boulevard Pasteur: two curved arms, the higher one over the road
export function twinLamp(b, x, y, z, dx, dz, glow) {
    const N = [150, 154, 158]; tube(b, x, y, z, x, y + 0.4, z, 0.16, 0.15, 8, N, 170, 215, K.paint); tube(b, x, y + 0.4, z, x, y + 9.2, z, 0.1, 0.055, 8, N, 215, 240, K.paint);
    for (const [k, h, l] of [[1, 9.0, 1.7], [-1, 7.2, 1.2]]) {
        const c = dx * k, s = dz * k, P = [[0, -0.7], [l * 0.35, -0.12], [l * 0.7, 0.1], [l, 0.06]], X = x + c * (l + 0.25), Z = z + s * (l + 0.25);
        for (let i = 1; i < 4; i++) tube(b, x + c * P[i - 1][0], y + h + P[i - 1][1], z + s * P[i - 1][0], x + c * P[i][0], y + h + P[i][1], z + s * P[i][0], 0.04, 0.035, 5, N, 225, 235, K.paint);
        block(b, X, Z, c, s, 0.36, 0.13, y + h + 0.02, y + h + 0.13, N, 0, K.paint); block(b, X, Z, c, s, 0.3, 0.1, y + h - 0.04, y + h + 0.02, [255, 222, 168], 0, K.light);
        if (glow) glow.push(X, y + h - 0.05, Z, 1.3, 255, 208, 150, 90, 1);
    }
    if (glow) glow.push(x + dx * 1.9, y + 0.05, z + dz * 1.9, 15, 255, 200, 136, 105, 0);
}
// (group 3, the seafront) the four sides of a box round (x, z), its axes (tx, tz) along hw: [the one looking to (tz, -tx), then on round to its left]
export function around(x, z, tx, tz, hw, hd, base) {
    const nx = tz, nz = -tx, L = (a, c, dx, dz, w) => line(x + tx * a + nx * c, z + tz * a + nz * c, dx, dz, w, base);
    return [L(-hw, hd, tx, tz, hw * 2), L(hw, hd, -nx, -nz, hd * 2), L(hw, -hd, -tx, -tz, hw * 2), L(-hw, -hd, nx, nz, hd * 2)];
}
// a flat bar on a wall from (s0, h0) to (s1, h1), w wide, d out of it
export function strut(b, F, s0, h0, s1, h1, w, d, col, layer, kind) {
    const l = Math.hypot(s1 - s0, h1 - h0) || 1, a = -(h1 - h0) / l * w / 2, c = (s1 - s0) / l * w / 2;
    face(b, at(F, s0 + a, h0 + c, d), at(F, s0 - a, h0 - c, d), at(F, s1 - a, h1 - c, d), at(F, s1 + a, h1 + c, d), F.nx, 0, F.nz, col, 235, layer || 0, kind || 0);
}
// panes of a curtain wall (shaders.js GLASS_FS): s0..s1, the heights at both ends, each pane pw x ph metres
export function panes(b, F, s0, s1, h0, t0, t1, d, col, pw, ph, seed) {
    const V = (s, h) => { const p = at(F, s, h, d); return b.v(p[0], h, p[2], F.nx, 0, F.nz, s / pw, (h - h0) / ph + 0.02, col[0], col[1], col[2], 255, 0, K.glass, seed || 0, 2); };
    b.quad(V(s0, h0), V(s1, h0), V(s1, t1), V(s0, t0));
}
// the lamp of the new squares by the sea: a black pole with a funnel of light on its head
export function funnelLamp(b, x, y, z, glow, h) {
    const N = [34, 36, 40], H = h || 5.6; tube(b, x, y, z, x, y + 0.5, z, 0.13, 0.12, 6, N, 170, 215, K.paint); tube(b, x, y + 0.5, z, x, y + H, z, 0.075, 0.055, 6, N, 215, 240, K.paint);
    lathe(b, x, y + H - 0.05, z, [0.06, 0, 0.5, 0.52, 0.5, 0.6, 0.02, 0.66], 8, N, 0, K.paint, 235); lathe(b, x, y + H + 0.02, z, [0.09, 0.02, 0.44, 0.44], 8, [255, 226, 176], 0, K.light, 255);
    if (glow) glow.push(x, y + 0.05, z, 13, 255, 206, 146, 100, 0, x, y + H + 0.3, z, 1.5, 255, 212, 156, 90, 1);
}
// a stone bed on a square: a low wall round earth and flowers
export function bed(b, x, z, ux, uz, hw, hd, y, h, stone, earth) {
    block(b, x, z, ux, uz, hw, hd, y - 0.4, y + h, stone, L.curb); const P = (a, c) => [x + ux * a - uz * c, y + h + 0.03, z + uz * a + ux * c], e = 0.28;
    face(b, P(-hw + e, -hd + e), P(hw - e, -hd + e), P(hw - e, hd - e), P(-hw + e, hd - e), 0, 1, 0, earth, 235, L.grass, 0);
}
