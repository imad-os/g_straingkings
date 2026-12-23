// (0.82.0, step 8 of docs/XBOX_TV_PLAN.md) Boats that lie at their moorings (the marina, the fishing port): shapes of ~40-90 triangles, white hulls with what makes each kind known from
// afar. They are scenery: his own boats are src/world/boat.js. kind 0 a sailing yacht, 1 a motor yacht, 2 a small open motor boat, 3 a catamaran, 4 a fishing boat.
import { L, K } from './materials.js';
import { rng } from '../engine/math.js';
import { face } from './realfront.js';
import { tube } from './props.js';

export const BOAT_L = [11, 10.5, 6.4, 12.5, 11], BOAT_W = [3.4, 3.5, 2.3, 7, 3.8];
const WHITE = [244, 244, 242], GLASS = [44, 58, 72], TEAK = [176, 140, 98], COVER = [[36, 62, 104], [36, 62, 104], [150, 38, 40], [206, 200, 186], [60, 92, 96]], HULLS = [[48, 98, 160], [36, 74, 128], [168, 48, 42], [226, 226, 220], [48, 126, 108]];
let X = 0, Y = 0, Z = 0, C = 1, S = 0, B = null;
const P = (a, c, y) => [X + C * a - S * c, Y + y, Z + S * a + C * c];
// a face whose outside is where (a, c, y) points, in the boat's own axes: a to the bow, c to the right, y up
const F = (p, q, r, s, a, c, y, col, ao) => face(B, p, q, r, s, C * a - S * c, y, S * a + C * c, col, ao || 236, L.plaster, 0);
const box = (a0, a1, w, y0, y1, col, top, slope) => { const k = slope || 0; for (const s of [-1, 1]) F(P(a0, w * s, y0), P(a1, w * s, y0), P(a1 - k, w * s * 0.92, y1), P(a0, w * s * 0.92, y1), 0, s, 0, col); F(P(a1, -w, y0), P(a1, w, y0), P(a1 - k, w * 0.92, y1), P(a1 - k, -w * 0.92, y1), 1, 0, 0.2, col); F(P(a0, -w, y0), P(a0, w, y0), P(a0, w * 0.92, y1), P(a0, -w * 0.92, y1), -1, 0, 0, col, 222); F(P(a0, -w * 0.92, y1), P(a1 - k, -w * 0.92, y1), P(a1 - k, w * 0.92, y1), P(a0, w * 0.92, y1), 0, 0, 1, top || col, 242); };
// a hull: flat stern, full to the middle, sharp bow a little higher; off = its middle beside the boat's (a catamaran has two)
function hull(l, w, h, col, deck, off) {
    const a = [-l / 2, -l * 0.1, l * 0.22, l * 0.5], k = [0.86, 1, 0.8, 0.02], o = off || 0;
    for (let i = 0; i < 3; i++) { const h0 = h * (1 + i * 0.07), h1 = h * (1 + (i + 1) * 0.07), r = w / 2 * k[i], q = w / 2 * k[i + 1], e = i === 2 ? l * 0.07 : 0; for (const s of [-1, 1]) F(P(a[i], o + r * s * 0.72, -0.25), P(a[i + 1] - e, o + q * s * 0.72, -0.25), P(a[i + 1], o + q * s, h1), P(a[i], o + r * s, h0), i === 2 ? 0.4 : 0, s, 0, col); F(P(a[i], o - r, h0), P(a[i + 1], o - q, h1), P(a[i + 1], o + q, h1), P(a[i], o + r, h0), 0, 0, 1, deck, 238); }
    F(P(a[0], o - w * 0.31, -0.25), P(a[0], o + w * 0.31, -0.25), P(a[0], o + w * 0.43, h), P(a[0], o - w * 0.43, h), -1, 0, 0, col, 220);
}
const rod = (sb, a0, c0, y0, a1, c1, y1, r, col) => { const p = P(a0, c0, y0), q = P(a1, c1, y1); tube(sb, p[0], p[1], p[2], q[0], q[1], q[2], r, r, 3, col, 220, 235, K.tex); };
// sb: seen from afar too; b: only near; the bow looks along the angle h (0 = +x, on towards +z)
export function boatAt(sb, b, x, y, z, h, kind, seed) {
    const R = rng(seed + 31); X = x; Y = y; Z = z; C = Math.cos(h); S = Math.sin(h); B = sb; const l = BOAT_L[kind], w = BOAT_W[kind], cv = COVER[R() * 5 | 0], NAVY = [38, 52, 84];
    if (kind === 0) {
        hull(l, w, 1.05, R() < 0.2 ? NAVY : WHITE, TEAK); box(-1.4, 2.4, 1.05, 1.1, 1.55, WHITE, WHITE, 0.9); const m = 12.5 + R() * 3; rod(sb, 0.8, 0, 1.1, 0.8, 0, m, 0.075, [226, 228, 230]); rod(sb, 0.8, 0, 2.3, -3.9, 0, 2.2, 0.17, cv); B = b;
        rod(b, 0.8, 0, m, 5.3, 0, 1.3, 0.02, [150, 152, 156]); rod(b, 0.8, 0, m, -5.3, 0, 1.2, 0.02, [150, 152, 156]); rod(b, 0.8, -1.1, m * 0.62, 0.8, 1.1, m * 0.62, 0.03, [214, 216, 218]); for (const s of [-1, 1]) F(P(-1.2, 1.0 * s, 1.2), P(1.6, 1.0 * s, 1.2), P(1.4, 0.97 * s, 1.42), P(-1.2, 0.97 * s, 1.42), 0, s, 0, GLASS);
    } else if (kind === 1) {
        hull(l, w, 1.35, WHITE, [232, 230, 224]); box(-2.2, 2.6, 1.35, 1.4, 2.5, WHITE, WHITE, 1.3); for (const s of [-1, 1]) F(P(-1.9, 1.33 * s, 1.75), P(1.9, 1.33 * s, 1.75), P(1.2, 1.27 * s, 2.35), P(-1.9, 1.27 * s, 2.35), 0, s, 0, GLASS); F(P(2.42, -1.2, 1.7), P(2.42, 1.2, 1.7), P(1.62, 1.16, 2.4), P(1.62, -1.16, 2.4), 1, 0, 0.7, GLASS);
        if (R() < 0.6) { rod(b, -2, -1.2, 2.5, -2, -1.2, 3.7, 0.04, WHITE); rod(b, -2, 1.2, 2.5, -2, 1.2, 3.7, 0.04, WHITE); B = sb; F(P(-2.6, -1.4, 3.7), P(0.6, -1.4, 3.7), P(0.6, 1.4, 3.7), P(-2.6, 1.4, 3.7), 0, 0, 1, cv, 240); }
    } else if (kind === 2) {
        hull(l, w, 0.75, R() < 0.25 ? cv : WHITE, [226, 222, 214]); B = b; box(-0.3, 0.8, 0.6, 0.78, 1.45, WHITE, WHITE, 0.3); F(P(0.78, -0.62, 1.4), P(0.78, 0.62, 1.4), P(0.4, 0.55, 1.95), P(0.4, -0.55, 1.95), 1, 0, 0.6, GLASS); box(-3.7, -3.2, 0.24, 0.2, 1.3, [40, 42, 46]);
        if (R() < 0.35) { B = sb; F(P(-2.6, -0.95, 1.0), P(0.6, -0.95, 1.3), P(0.6, 0, 1.55), P(-2.6, 0, 1.2), 0, -0.4, 1, cv); F(P(-2.6, 0.95, 1.0), P(0.6, 0.95, 1.3), P(0.6, 0, 1.55), P(-2.6, 0, 1.2), 0, 0.4, 1, cv); }
    } else if (kind === 3) {
        hull(l, 1.9, 1.5, WHITE, WHITE, -2.55); hull(l, 1.9, 1.5, WHITE, WHITE, 2.55); box(-3.8, 2.0, 2.9, 1.3, 1.7, WHITE); box(-3.0, 1.6, 2.4, 1.7, 2.9, WHITE, WHITE, 1.2); for (const s of [-1, 1]) F(P(-2.6, 2.38 * s, 2.0), P(1.0, 2.38 * s, 2.0), P(0.4, 2.27 * s, 2.7), P(-2.6, 2.27 * s, 2.7), 0, s, 0, GLASS); F(P(1.36, -2.1, 2.0), P(1.36, 2.1, 2.0), P(0.6, 2.05, 2.75), P(0.6, -2.05, 2.75), 1, 0, 0.7, GLASS); rod(sb, 0.6, 0, 2.9, 0.6, 0, 17, 0.09, [226, 228, 230]); rod(sb, 0.6, 0, 3.9, -4.4, 0, 3.8, 0.2, cv);
        rod(b, 0.6, 0, 17, 5.6, 0, 1.6, 0.02, [150, 152, 156]); rod(b, 0.6, 0, 16, -4.6, -2.4, 1.6, 0.02, [150, 152, 156]); rod(b, 0.6, 0, 16, -4.6, 2.4, 1.6, 0.02, [150, 152, 156]);
    } else {
        const H = HULLS[R() * 5 | 0], T = HULLS[R() * 5 | 0]; hull(l, w, 1.7, H, [150, 128, 96]); box(-3.9, -1.2, 1.05, 1.5, 3.9, WHITE, T, 0.15); B = b; F(P(-1.18, -0.85, 2.7), P(-1.18, 0.85, 2.7), P(-1.28, 0.82, 3.5), P(-1.28, -0.82, 3.5), 1, 0, 0, GLASS); for (const s of [-1, 1]) F(P(-3.4, 1.04 * s, 2.7), P(-1.7, 1.04 * s, 2.7), P(-1.7, 1.0 * s, 3.5), P(-3.4, 1.0 * s, 3.5), 0, s, 0, GLASS);
        for (const s of [-1, 1]) { B = sb; F(P(-5.4, 1.75 * s, 1.42), P(3, 1.72 * s, 1.62), P(3, 1.74 * s, 1.86), P(-5.4, 1.77 * s, 1.68), 0, s, 0, T); } rod(sb, 0.6, 0, 1.6, 0.6, 0, 7.2, 0.08, [196, 170, 120]); rod(b, 0.6, 0, 6.8, 4.9, 0, 2, 0.02, [80, 80, 84]); rod(b, 0.6, 0, 3, -1.2, 0, 6.2, 0.05, [196, 170, 120]); const N = [[190, 96, 44], [60, 120, 110], [196, 178, 120]][R() * 3 | 0]; B = b; box(0.9, 2.6, 0.8, 1.55, 2.1, N, N, 0.5);
    }
}
