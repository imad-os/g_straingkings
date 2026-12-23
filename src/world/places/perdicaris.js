// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) The white house of the Perdicaris park, shaped from photos (Wikimedia Commons; looked at, nothing copied): the round tower with its merlons beside
// the porch of square pillars under ivy, the square tower behind, red-tiled gables, green shutters; a forecourt of flat stones, a low wall over the Strait, old trees. Its ground: tools/lib/real-cape.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, winwall, flat } from '../facade.js';
import { face, at, boxOn, lathe, archPts, archFill } from '../realfront.js';
import { tube } from '../props.js';
import { WHITE, sideTo, bush, RTILE, RTILE_D, tallPalm } from '../placekit.js';

const LIME = [242, 240, 232], GREEN = [58, 104, 84], DARK = [46, 52, 56], WOOD = [78, 54, 38];
const N = 14;      // the merlons of the round tower
function villa(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0, 1), W = F.w, X = (u) => W - u;                                  // (u: from the left as one stands before it; a frame runs from right to left)
    const box = (u0, u1, h0, h1, d0, d1, col, layer) => boxOn(b, F, X(u1), X(u0), g + h0, g + h1, d0, d1, col, layer === undefined ? L.plaster : layer);
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3) winwall(b, f, g + 6.4, g, i === F.i ? 0 : 2, LIME, 238, L.plaster, 7, 0); }
    flat(b, F, 0, W, -16, 0, g + 6.3, true, [206, 200, 188], 220, L.plaster, 0);
    // a wing under a roof of red tiles, its gable to the front: u0..u1, eave and ridge
    const wing = (u0, u1, he, hr, d, dep) => {
        const m = (u0 + u1) / 2, o = 0.55, q = (u, h, e) => at(F, X(u), g + h, e), k = (hr - he) / ((u1 - u0) / 2); wall(b, F, X(u1), X(u0), g - 0.6, g + he, d, LIME, 240, L.plaster, 0, 0, 0); for (const [u, s] of [[u0, 1], [u1, -1]]) face(b, q(u, 0, d), q(u, 0, -dep), q(u, he, -dep), q(u, he, d), F.tx * s, 0, F.tz * s, LIME, 230, L.plaster, 0);
        for (const [e, s] of [[d, 1], [-dep, -1]]) face(b, q(u0, he, e), q(u1, he, e), q(m, hr, e), q(m, hr, e), F.nx * s, 0, F.nz * s, LIME, 240, L.plaster, 0);
        for (const [u, s] of [[u0, -1], [u1, 1]]) { const v = u + s * o, h = he - k * o; face(b, q(v, h, d + o), q(v, h, -dep - o), q(m, hr + 0.06, -dep - o), q(m, hr + 0.06, d + o), -F.tx * s, 1.5, -F.tz * s, RTILE, 240, L.rolling, 0, 0.5, true); face(b, q(v, h - 0.14, d + o), q(v, h - 0.14, -dep - o), q(m, hr - 0.08, -dep - o), q(m, hr - 0.08, d + o), F.tx * s, -1.5, F.tz * s, WOOD, 140, L.plaster, 0); face(b, q(v, h - 0.14, d + o), q(m, hr - 0.08, d + o), q(m, hr + 0.06, d + o), q(v, h, d + o), F.nx, 0, F.nz, WOOD, 210, L.plaster, 0); face(b, q(v, h - 0.14, d + o), q(v, h - 0.14, -dep - o), q(v, h, -dep - o), q(v, h, d + o), -F.tx * s, 0, -F.tz * s, RTILE_D, 220, L.plaster, 0); }
    };
    // a window with its green shutters (open: folded back beside it)
    const win = (u, h, w, H, d, sh) => { wall(b, F, X(u + w / 2), X(u - w / 2), g + h, g + h + H, d + 0.02, DARK, 235, lod ? L.plaster : 0, lod ? 0 : K.glass, lod ? 0 : 90, lod ? 0 : 1, lod ? 0 : 1); if (lod) return; box(u - w / 2 - 0.12, u + w / 2 + 0.12, h - 0.14, h, d, d + 0.14, WHITE); box(u - 0.035, u + 0.035, h, h + H, d, d + 0.05, WHITE); if (sh) for (const s of [-1, 1]) { const c = u + s * w * 1.02; wall(b, F, X(c + w / 2), X(c - w / 2), g + h, g + h + H, d + 0.07, GREEN, 238, L.shutter, 0, 0, 0); } };
    wing(0.4, 9, 6.6, 9.6, 1.2, 15.6); wing(19.2, 27.8, 7.4, 11.2, 0.9, 15.8);
    for (const h of [0.9, 4.1]) for (const u of [2.9, 6.5]) win(u, h, 1.1, 1.9, 1.2, true); win(4.7, 7.2, 0.7, 1.0, 1.2, false);
    for (let k = 0; k < 5; k++) win(21.0 + k * 0.92, 1.2, 0.72, 1.7, 0.9, false); win(22.0, 4.6, 1.0, 1.7, 0.9, true); win(25.4, 4.6, 1.0, 1.7, 0.9, true); win(23.5, 8.4, 0.8, 1.1, 0.9, false);
    // the middle, the porch before it: four square pillars, a balustrade, the ivy that has grown over its roof
    box(9, 19.2, 0, 7.0, -8, 0.2, LIME); wall(b, F, X(19.2), X(9), g + 6.96, g + 7.3, 0.28, WHITE, 240, L.plaster, 0, 0, 0); for (const u of [10.8, 13.0]) win(u, 4.4, 0.9, 1.6, 0.2, true);
    archFill(b, F, archPts(X(12.4), 1.0, g + 2.2, g + 2.4, 0, lod ? 3 : 7), g + 0.1, 0.26, WOOD, L.plaster, 0); box(9.4, 15.6, -0.6, 0.14, 0.2, 4.2, [214, 206, 190], L.curb); box(9.2, 15.8, 3.15, 3.75, 0.2, 4.4, WHITE); box(9.1, 15.9, 3.75, 3.92, 0.2, 4.55, LIME);
    for (const u of [9.7, 11.5, 13.4, 15.3]) { box(u - 0.2, u + 0.2, 0.14, 3.15, 3.7, 4.1, WHITE); if (!lod) { box(u - 0.27, u + 0.27, 2.92, 3.15, 3.63, 4.17, WHITE); box(u - 0.27, u + 0.27, 0.14, 0.4, 3.63, 4.17, WHITE); } }
    if (!lod) for (const [a, c] of [[9.9, 11.3], [13.6, 15.1]]) { box(a, c, 0.9, 1.02, 3.78, 4.02, WHITE); for (let u = a + 0.15; u < c; u += 0.27) { const p = at(F, X(u), g + 0.14, 3.9); lathe(b, p[0], p[1], p[2], [0.05, 0, 0.1, 0.24, 0.045, 0.52, 0.07, 0.76], 6, WHITE, L.plaster, 0, 235); } }
    if (bA && !lod) for (let i = 0; i < 9; i++) { const p = at(F, X(9.6 + i * 0.76), 0, 3.4 - (i % 3) * 1.1); bush(b, bA, p[0], g + 3.75, p[2], 300 + i, [74, 98, 48]); }
    // the round tower: three floors marked by rings, narrow windows two by two, merlons
    { const c = at(F, X(17.4), 0, 0.7), y = g - 0.6, r = 2.15, n = lod ? 12 : 24; lathe(b, c[0], y, c[2], [r + 0.5, 0, r + 0.12, 1.1, r, 1.5, r, 5.2, r + 0.14, 5.24, r + 0.14, 5.5, r, 5.54, r, 9.4, r + 0.14, 9.44, r + 0.14, 9.7, r, 9.74, r, 13.2, r + 0.26, 13.5, r + 0.26, 14.1], n, LIME, L.plaster, 0, 240); lathe(b, c[0], y, c[2], [r + 0.26, 14.1, r - 0.1, 14.12, r - 0.1, 13.5, 0.01, 13.48], n, [210, 206, 196], L.plaster, 0, 215);
        const ring = (a, w, h0, h1, d0, d1, col, kind) => { const ca = Math.cos(a), sa = Math.sin(a), f = { ax: c[0] + ca * (r + d0) + sa * w / 2, az: c[2] + sa * (r + d0) - ca * w / 2, tx: -sa, tz: ca, nx: ca, nz: sa, w, base: g }; boxOn(b, f, 0, w, y + h0, y + h1, 0, d1 - d0, col, kind && !lod ? 0 : L.plaster, lod ? 0 : kind || 0); };
        for (let i = 0; i < N; i++) ring(i / N * 6.2832, 0.56, 14.1, 14.8, -0.12, 0.26, LIME); const f = Math.atan2(F.nz, F.nx); for (const [h, t, two] of [[2.6, 1.5, 0], [6.6, 1.6, 1], [10.4, 1.8, 1]]) for (const a of [-1.35, 0, 1.35]) for (const s of two ? [-0.17, 0.17] : [0]) ring(f + a + s, 0.42, h, h + t, -0.05, 0.03, DARK, K.paint); }
    // the square tower behind
    { const c = at(F, X(9.3), 0, -8.6), f = { ax: c[0] - F.tx * 2.1 + F.nx * 2.1, az: c[2] - F.tz * 2.1 + F.nz * 2.1, tx: F.tx, tz: F.tz, nx: F.nx, nz: F.nz, w: 4.2, base: g }; for (let s = 0; s < 4; s++) { const a = s * 1.5708, C = Math.round(Math.cos(a)), S = Math.round(Math.sin(a)), nx = F.nx * C - F.nz * S, nz = F.nz * C + F.nx * S, tx = F.tx * C - F.tz * S, tz = F.tz * C + F.tx * S, q = { ax: c[0] - tx * 2.1 + nx * 2.1, az: c[2] - tz * 2.1 + nz * 2.1, tx, tz, nx, nz, w: 4.2, base: g };
        wall(b, q, 0, 4.2, g + 6, g + 13.6, 0, LIME, 238, L.plaster, 0, 0, 0); boxOn(b, q, -0.12, 4.32, g + 13.1, g + 13.35, 0, 0.14, WHITE, L.plaster); for (let k = 0; k < 5; k++) boxOn(b, q, k * 0.91, k * 0.91 + 0.56, g + 13.6, g + 14.25, -0.4, 0, LIME, L.plaster); boxOn(b, q, 1.85, 2.35, g + 10, g + 11.7, 0, 0.03, DARK, lod ? L.plaster : 0, lod ? 0 : K.paint); }
        flat(b, f, 0, 4.2, -4.2, 0, g + 13.5, true, [206, 200, 188], 220, L.plaster, 0); }
}
void tube; void tallPalm;
const things = []; {
    const R = rng(1872), P = (k, x, z, a) => things.push([k, x, z, a || 0]);
    // the old trees round the forecourt, a dragon tree's bushes, benches along the wall over the sea
    for (const [k, x, z] of [['a', -6012, -1257], ['F', -6013.5, -1240], ['F', -5964, -1259], ['a', -5966, -1246], ['F', -5970, -1232], ['a', -6008, -1289], ['y', -5968, -1288], ['y', -5971, -1291]]) P(k, x, z); for (const [x, z, a] of [[-6014.8, -1250, 1.5708], [-6014.8, -1246, 1.5708], [-5996, -1231, 3.1416]]) P('b', x, z, a);
    for (let i = 0; i < 10; i++) P('g', Math.round((-6002 + (i % 5) * 5.6 + R()) * 10) / 10, i < 5 ? -1264.6 : -1284 - Math.round(R() * 20) / 10);
}
export default { id: 'perdicaris', box: [-6040, -1330, -5930, -1210], draw: { 84: villa }, things };
