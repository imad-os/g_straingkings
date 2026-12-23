// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) The Grand Stade as it is since its reopening in 2025, from the news' descriptions and photos (looked at, nothing copied): a white roof on a white
// ring of steel, folded white panels round it that are lit in colours at night, two tiers of white, blue and grey seats, no running track. Its plan: stade-line.js; its ground: tools/lib/real-cape.mjs.
import { L, K } from '../materials.js';
import { face, boxOn } from '../realfront.js';
import { tube } from '../props.js';
import { line } from '../placekit.js';
import { STADE, PITCH } from './stade-line.js';

const SNOW = [240, 242, 244], SHADE = [214, 220, 226], CONC = [186, 184, 178], STEEL = [226, 230, 234], GLASS = [70, 92, 108], SEAT = [[236, 238, 240], [40, 84, 158], [40, 84, 158], [150, 158, 168], [236, 238, 240], [24, 58, 118]], LIT = [[60, 190, 110], [226, 60, 56], [70, 130, 240]];
const rnd = (i, j) => { const q = Math.sin(i * 91.7 + j * 47.3) * 9871.13; return q - Math.floor(q); };
function stade(b, bA, lot, lod, g) {
    const n = lod ? 48 : 72, R = (k) => STADE(k, n), at3 = (r, i, h) => [r[i % n][0], g + h, r[i % n][1]], cx = PITCH.x, cz = PITCH.z;
    const PL = L.plaster, kd = lod ? 0 : K.paint, kl = lod ? 0 : K.light, y0 = lod ? PL : 0;
    const ring = (k0, h0, k1, h1, col, up, ao, layer, kind) => { const a = R(k0), c = R(k1); for (let i = 0; i < n; i++) { const p = at3(a, i, h0), q = at3(a, i + 1, h0), r = at3(c, i + 1, h1), s = at3(c, i, h1), ox = (p[0] + q[0]) / 2 - cx, oz = (p[2] + q[2]) / 2 - cz, l = Math.hypot(ox, oz); face(b, p, q, r, s, ox / l * up[0], up[1], oz / l * up[0], typeof col === 'function' ? col(i) : col, ao || 236, layer === undefined ? L.plaster : layer, kind || 0); } };
    // the foot: concrete with its gates (shut) and a band of glass
    ring(1, -4, 1, 1.2, CONC, [1, 0], 215); ring(1, 1.2, 1, 5.4, (i) => i % 4 === 1 ? [92, 98, 104] : CONC, [1, 0], 226); ring(1, 5.4, 1, 9.2, GLASS, [1, 0], 235, y0, kd); ring(1, 9.2, 1.035, 9.4, SHADE, [0, -1], 150);
    // the folded white panels: every second edge stands out, the light between them
    { const lo = R(1.01), hi = R(1.03), lo2 = R(1.035), hi2 = R(1.065); for (let i = 0; i < n; i++) { const e = i & 1, a = e ? lo2 : lo, c = e ? lo : lo2, u = e ? hi2 : hi, v = e ? hi : hi2, p = at3(a, i, 9.4), q = at3(c, i + 1, 9.4), r = at3(v, i + 1, 31), s = at3(u, i, 31), ox = (p[0] + q[0]) / 2 - cx, oz = (p[2] + q[2]) / 2 - cz, l = Math.hypot(ox, oz); face(b, p, q, r, s, ox / l, 0, oz / l, e ? SNOW : SHADE, 242, L.plaster, 0);
        if (e) continue; const w = 0.018, m = (A, B) => [A[0] + (B[0] - A[0]) * w, A[1], A[2] + (B[2] - A[2]) * w], d = [ox / l * 0.12, oz / l * 0.12], P = [p, m(p, q), m(s, r), s].map(t => [t[0] + d[0], t[1], t[2] + d[1]]); face(b, P[0], P[1], P[2], P[3], ox / l, 0, oz / l, lod ? SNOW : LIT[(i >> 1) % 3], 255, y0, kl); } }
    // the roof: a white skin over the stands, its edge and its underside
    ring(1.065, 31, 1, 31, [206, 212, 218], [0, -1], 178); ring(1.065, 31, 1.05, 33, SNOW, [1, 0.3], 240); ring(1.05, 33, 0.68, 36.4, SNOW, [0, 1], 246); ring(1.03, 31, 0.68, 35, [204, 210, 216], [0, -1], 170); ring(0.68, 35, 0.68, 36.4, STEEL, [-1, 0], 235);
    // the stands: a low tier, the boxes' glass, a high tier; the seats in blocks of white, blue and grey
    const seat = (j) => (i) => SEAT[Math.floor(rnd(i >> (lod ? 0 : 1), j) * SEAT.length)]; const bands = lod ? 1 : 3; for (let j = 0; j < bands; j++) { const t0 = j / bands, t1 = (j + 1) / bands; ring(0.5 + 0.18 * t0, 1.2 + 8 * t0, 0.5 + 0.18 * t1, 1.2 + 8 * t1, seat(j), [-0.5, 1], 236, L.curb); ring(0.72 + 0.24 * t0, 13 + 15 * t0, 0.72 + 0.24 * t1, 13 + 15 * t1, seat(j + 5), [-0.6, 1], 232, L.curb); }
    ring(0.5, -1, 0.5, 1.2, [36, 62, 120], [-1, 0], 225); ring(0.68, 9.2, 0.7, 9.2, CONC, [0, 1], 220); ring(0.7, 9.2, 0.7, 12.4, GLASS, [-1, 0], 225, y0, kd); ring(0.7, 12.4, 0.72, 13, SNOW, [-1, 0.4], 230); ring(0.96, 28, 0.96, 31, CONC, [-1, 0], 190);
    // the grass, its stripes and lines, the two goals
    const ux = PITCH.ux, uz = PITCH.uz, hl = PITCH.l / 2, hw = PITCH.w / 2, P = (a, c, h) => [cx + ux * a - uz * c, g + h, cz + uz * a + ux * c], patch = (a0, a1, c0, c1, h, col) => face(b, P(a0, c0, h), P(a1, c0, h), P(a1, c1, h), P(a0, c1, h), 0, 1, 0, col, 245, L.grass, 0);
    { const a = R(0.5); for (let i = 0; i < n; i++) face(b, [cx, g + 0.12, cz], at3(a, i, 0.12), at3(a, i + 1, 0.12), at3(a, i + 1, 0.12), 0, 1, 0, [84, 140, 70], 235, L.grass, 0); }
    const st = lod ? 1 : 12; for (let i = 0; i < st; i++) patch(-hl + PITCH.l * i / st, -hl + PITCH.l * (i + 1) / st, -hw, hw, 0.2, i & 1 ? [104, 172, 84] : [88, 156, 72]); if (lod) return;
    const mark = (a0, a1, c0, c1) => face(b, P(a0, c0, 0.26), P(a1, c0, 0.26), P(a1, c1, 0.26), P(a0, c1, 0.26), 0, 1, 0, [246, 248, 244], 255, 0, K.paint), w = 0.09; for (const s of [-1, 1]) { mark(-hl, hl, s * hw - w, s * hw + w); mark(s * hl - w, s * hl + w, -hw, hw); mark(s * (hl - 16.5) - w, s * (hl - 16.5) + w, -20.15, 20.15); for (const c of [-1, 1]) mark(Math.min(s * hl, s * (hl - 16.5)), Math.max(s * hl, s * (hl - 16.5)), c * 20.15 - w, c * 20.15 + w); }
    mark(-w, w, -hw, hw); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, c = (i + 1) / 28 * 6.2832, q = (t, r) => P(Math.cos(t) * r, Math.sin(t) * r, 0.26); face(b, q(a, 9.06), q(c, 9.06), q(c, 9.24), q(a, 9.24), 0, 1, 0, [246, 248, 244], 255, 0, K.paint); }
    for (const s of [-1, 1]) { const A = P(s * hl, -3.66, 0.1), B = P(s * hl, 3.66, 0.1); for (const q of [A, B]) tube(b, q[0], q[1], q[2], q[0], g + 2.6, q[2], 0.07, 0.07, 6, SNOW, 240, 240, K.paint); tube(b, A[0], g + 2.6, A[2], B[0], g + 2.6, B[2], 0.07, 0.07, 6, SNOW, 240, 240, K.paint); }
    // the white lattice under the roof's edge: struts from rib to rib, seen from inside and from the air
    { const a = R(0.7), c = R(0.99); for (let i = 0; i < n; i += 2) { const p = at3(a, i, 34.4), q = at3(c, i, 31.4), r = at3(c, i + 2, 31.4); tube(b, p[0], p[1], p[2], q[0], q[1], q[2], 0.22, 0.22, 4, STEEL, 200, 220, K.paint); tube(b, p[0], p[1], p[2], r[0], r[1], r[2], 0.16, 0.16, 4, STEEL, 200, 220, K.paint); } }
    // the two big screens
    for (const s of [-1, 1]) { const q = P(s * 104, 0, 0), t = [-uz, ux], F = line(q[0] - t[0] * 9 * s, q[2] - t[1] * 9 * s, t[0] * s, t[1] * s, 18, g); boxOn(b, F, 0, 18, g + 23, g + 30, -0.5, 0, [30, 34, 40], 0, K.paint); boxOn(b, F, 0.4, 17.6, g + 23.4, g + 29.6, 0, 0.06, [46, 96, 190], 0, K.light); }
    void bA; void lot;
}
export default { id: 'stade', box: [-4345, 4205, -4010, 4560], draw: { 85: stade }, things: [] };
