// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) Cap Spartel: the lighthouse (1864) on its low fort, the white house with the arcaded court and the green tiles, the ochre wall of the gate.
// Shaped from photos (Wikimedia Commons; looked at, nothing copied), on the real outlines (OpenStreetMap). The ground and the other houses: tools/lib/real-cape.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, ledge, roof } from '../facade.js';
import { face, at, boxOn, archPts, archBand, archFill, tileEave, lathe } from '../realfront.js';
import { tube } from '../props.js';
import { newSheet, txt, quadsOf, put } from '../sheets.js';
import { WHITE, middle, block, line } from '../placekit.js';

const LIME = [240, 230, 200], PALE = [226, 220, 204], BRICK = [156, 88, 62], BRICK_D = [116, 62, 44], ZINC = [206, 210, 210], PANE = [120, 140, 148], SLIT = [54, 58, 60];

// ---- 80 the fort at the lighthouse's foot: plain cream walls, a string along the top, narrow windows two by two
function fort(b, bA, lot, lod, g) {
    const H = g + 6.4; for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; wall(b, f, 0, f.w, lot.y - 0.5, H, 0, LIME, 238, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, H - 0.9, 0.2, 0.1, PALE, true, true); ledge(b, f, 0, f.w, H - 0.12, 0.16, 0.14, PALE, true, true); if (f.w < 5) continue;
        const n = Math.max(1, Math.round(f.w / 5.4)), q = f.w / n; for (let k = 0; k < n; k++) for (const s of [-0.62, 0.62]) { const m = (k + 0.5) * q + s; if (!lod) boxOn(b, f, m - 0.36, m + 0.36, g + 3.05, g + 4.75, 0, 0.05, PALE, L.plaster); wall(b, f, m - 0.2, m + 0.2, g + 3.2, g + 4.6, 0.065, SLIT, 220, L.plaster, 0, 0, 0); }
    }
    roof(b, lot, rng(80), lot.p, H + 0.05, H - 0.25, [222, 216, 200], 1, true);
}

// ---- 81 the tower: square, a little narrower at the top, pale corner stones, a crown of brick on brackets with a pierced parapet, the glass lantern
function tower(b, bA, lot, lod, g) {
    const c = middle(lot), f0 = frame(lot.p, 0, lot.y), w0 = f0.w / 2, w1 = w0 * 0.86, T = g + 18.2, y0 = lot.y - 0.5, S = [[1, 0], [0, 1], [-1, 0], [0, -1]], half = (h) => w0 + (w1 - w0) * Math.max(0, Math.min(1, (h - g) / (T - g)));
    // side k looks along (nx, nz); p(s, h, d): s from its middle, d out of it
    for (const [a, e] of S) {
        const nx = f0.nx * a + f0.tx * e, nz = f0.nz * a + f0.tz * e, tx = -nz, tz = nx, p = (s, h, d) => { const o = half(h) + (d || 0); return [c[0] + nx * o + tx * s, h, c[1] + nz * o + tz * s]; }, quad = (s0, s1, h0, h1, d, col, ao) => face(b, p(s0, h0, d), p(s1, h0, d), p(s1, h1, d), p(s0, h1, d), nx, 0, nz, col, ao || 238, L.plaster, 0);
        quad(-half(y0), half(y0), y0, T, 0, LIME); if (half(y0) - half(T) > 0) { /* (the faces taper: the corner stones below cover the seam) */ }
        const n = lod ? 6 : 24, st = (T - g) / n; for (let i = 0; i < n; i++) { const h0 = g + i * st, h1 = h0 + st * (lod ? 1 : 0.94), l = lod ? 0.62 : i & 1 ? 0.52 : 0.78; for (const m of [-1, 1]) { const u = half(h0) * m; face(b, p(u, h0, 0.03), p(u - m * l, h0, 0.03), p(half(h1) * m - m * l, h1, 0.03), p(half(h1) * m, h1, 0.03), nx, 0, nz, PALE, 240, L.plaster, 0); } }
        for (const t of [0.36, 0.72]) { const h = g + (T - g) * t; quad(-half(h) - 0.05, half(h) + 0.05, h, h + 0.2, 0.07, PALE, 244); }
        for (const t of [0.5, 0.84]) { const h = g + (T - g) * t; quad(-0.42, 0.42, h - 0.2, h + 1.65, 0.04, PALE); quad(-0.22, 0.22, h, h + 1.4, 0.07, SLIT, 220); }
    }
    const R = (h0, h1, o0, o1, col, ao) => { for (const [a, e] of S) { const nx = f0.nx * a + f0.tx * e, nz = f0.nz * a + f0.tz * e, tx = -nz, tz = nx, q = (s, o, h) => [c[0] + nx * o + tx * s, h, c[1] + nz * o + tz * s]; face(b, q(-o0, o0, h0), q(o0, o0, h0), q(o1, o1, h1), q(-o1, o1, h1), nx, 0, nz, col, ao || 236, L.plaster, 0); } };
    const P = (o, h, col) => { const q = (u, v) => [c[0] + f0.nx * u - f0.nz * v, h, c[1] + f0.nz * u + f0.nx * v]; face(b, q(-o, -o), q(o, -o), q(o, o), q(-o, o), 0, 1, 0, col, 240, L.plaster, 0); };
    const o = w1 + 0.62; R(T, T + 0.32, w1 + 0.06, w1 + 0.1, BRICK_D); R(T + 0.32, T + 1.45, w1 + 0.1, w1 + 0.16, LIME); R(T + 1.45, T + 1.8, o, o, BRICK); R(T + 1.45, T + 1.451, w1, o, BRICK_D, 150); P(o, T + 1.8, BRICK_D);
    // the brackets, the pierced parapet (its holes dark), a round-headed post at each corner
    for (const [a, e] of S) {
        const nx = f0.nx * a + f0.tx * e, nz = f0.nz * a + f0.tz * e, tx = -nz, tz = nx, F = { ax: c[0] + nx * (w1 + 0.12) - tx * o, az: c[1] + nz * (w1 + 0.12) - tz * o, tx, tz, nx, nz, w: o * 2, base: g }, D = o - w1 - 0.12;
        const n = lod ? 5 : 9; for (let i = 0; i < n; i++) { const s = 0.5 + (o * 2 - 1) * i / (n - 1); face(b, at(F, s - 0.15, T + 0.5, 0.02), at(F, s + 0.15, T + 0.5, 0.02), at(F, s + 0.15, T + 1.45, D), at(F, s - 0.15, T + 1.45, D), nx, -0.4, nz, BRICK, 224, L.plaster, 0); if (!lod) for (const m of [-0.15, 0.15]) face(b, at(F, s + m, T + 0.5, 0.02), at(F, s + m, T + 1.45, D), at(F, s + m, T + 1.45, 0), at(F, s + m, T + 0.5, 0), tx * m, 0, tz * m, BRICK_D, 205, L.plaster, 0); }
        boxOn(b, F, 0.02, o * 2 - 0.02, T + 1.8, T + 2.78, D - 0.2, D - 0.02, BRICK, L.plaster); wall(b, back(F, D - 0.2), 0, o * 2, T + 1.8, T + 2.78, 0, BRICK_D, 215, L.plaster, 0, 0, 0);
        if (!lod) for (let i = 0, m = Math.round((o * 2 - 1) / 0.42); i < m; i++) for (const h of [2.02, 2.36]) { const s = 0.62 + i * (o * 2 - 1.24) / (m - 1); face(b, at(F, s - 0.13, T + h + 0.13, D), at(F, s, T + h, D), at(F, s + 0.13, T + h + 0.13, D), at(F, s, T + h + 0.26, D), nx, 0, nz, [84, 48, 38], 210, L.plaster, 0); }
        const q = at(F, 0, 0, D); lathe(b, q[0] - nx * 0.16 + tx * 0.16, T + 1.8, q[2] - nz * 0.16 + tz * 0.16, [0.24, 0, 0.24, 1.25, 0.27, 1.27, 0.2, 1.5, 0.01, 1.62], lod ? 6 : 10, BRICK, L.plaster, 0, 236);
    }
    // the lantern: a drum, a cage of glass and thin ribs with its lens, a ribbed cap, the ball and the vane
    const y = T + 1.8, n = lod ? 8 : 16, kp = lod ? 0 : K.paint, kl = lod ? 0 : K.light, yl = lod ? L.plaster : 0; lathe(b, c[0], y, c[1], [1.75, 0, 1.75, 0.95, 1.9, 0.97, 1.9, 1.08, 1.55, 1.1], n, LIME, L.plaster, 0, 238); lathe(b, c[0], y, c[1], [1.5, 1.08, 1.5, 1.7], n, PANE, yl, kp, 235); lathe(b, c[0], y, c[1], [1.5, 1.7, 1.5, 2.9], n, [236, 238, 226], yl, kl, 255); lathe(b, c[0], y, c[1], [1.5, 2.9, 1.5, 3.55], n, PANE, yl, kp, 240);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832, X = c[0] + Math.cos(a) * 1.53, Z = c[1] + Math.sin(a) * 1.53; tube(b, X, y + 1.08, Z, X, y + 3.55, Z, 0.045, 0.045, 4, ZINC, 235, 240, kp); }
    for (const h of [1.7, 2.9]) lathe(b, c[0], y, c[1], [1.55, h - 0.03, 1.55, h + 0.03], n, ZINC, yl, kp, 238);
    lathe(b, c[0], y, c[1], [1.5, 3.5, 1.78, 3.52, 1.8, 3.7, 1.35, 4.2, 0.7, 4.52, 0.2, 4.62, 0.16, 4.85, 0.3, 5.0, 0.3, 5.15, 0.02, 5.36], n, ZINC, yl, kp, 242); tube(b, c[0], y + 5.3, c[1], c[0], y + 6.7, c[1], 0.035, 0.02, 4, [90, 92, 92], 230, 240, kp);
    if (!lod) { tube(b, c[0] - 0.5, y + 6.1, c[1], c[0] + 0.5, y + 6.1, c[1], 0.025, 0.025, 4, [90, 92, 92], 235, 235, kp); tube(b, c[0], y + 6.0, c[1] - 0.5, c[0], y + 6.0, c[1] + 0.5, 0.025, 0.025, 4, [90, 92, 92], 235, 235, kp); }
}
const back = (F, d) => ({ ax: F.ax + F.tx * F.w + F.nx * d, az: F.az + F.tz * F.w + F.nz * d, tx: -F.tx, tz: -F.tz, nx: -F.nx, nz: -F.nz, w: F.w, base: F.base });

// ---- 82 the white house by the gate: arches with red and white stones, an eave of green tiles, wooden doors
function court(b, bA, lot, lod, g) {
    const H = g + 5.2; for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; wall(b, f, 0, f.w, lot.y - 0.5, H + 0.7, 0, WHITE, 242, L.plaster, 0, 0, 0); if (f.w < 2.6) continue; tileEave(b, f, 0, f.w, H, 0.55, 0.05, 0.5, true, true);
        const n = Math.max(1, Math.round(f.w / 4.2)), q = f.w / n; for (let k = 0; k < n; k++) {
            const s = (k + 0.5) * q, r = Math.min(1.25, q * 0.34), A = archPts(s, r, g + 2.5, g + 2.75, 0.08, lod ? 4 : 9); archFill(b, f, A, g + 0.02, 0.03, k === n >> 1 ? [124, 76, 42] : [70, 78, 82], 0, 0);
            if (lod) { archBand(b, f, A, 0.3, 0.05, [206, 150, 132], L.plaster); continue; }
            // (the stones of the arch: red and white in turn)
            const m = 13; for (let j = 0; j < m; j++) { const a0 = Math.PI * (1.12 - 1.24 * j / m), a1 = Math.PI * (1.12 - 1.24 * (j + 1) / m), v = (a, R) => at(f, s + Math.cos(a) * R, g + 2.75 + Math.sin(a) * R, 0.06); face(b, v(a0, r), v(a1, r), v(a1, r + 0.4), v(a0, r + 0.4), f.nx, 0, f.nz, j & 1 ? [238, 234, 224] : [150, 62, 48], 238, L.plaster, 0); }
        }
    }
    roof(b, lot, rng(82), lot.p, H + 0.75, H + 0.45, [226, 222, 212], 1, true);
}

// the gate's ochre wall with the name of the cape (drawn by us: a lighthouse in a ring over a wave)
const WOOD = (big, small) => (c, W, h) => { c.fillStyle = '#7a5434'; c.fillRect(0, 0, W, h); c.strokeStyle = '#5c3d24'; c.lineWidth = 3; for (const y of [0.3, 0.68]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(W, h * (y + 0.04)); c.stroke(); } txt(c, big, W / 2, h * 0.32, 34, '#f4ead2', W - 20); txt(c, small, W / 2, h * 0.74, 30, '#f4ead2', W - 20, 700); };
const SH = newSheet({
    x: -10130, z: -1050, near: 420, box: [-10260, -1240, -10020, -900], shops: [[-10150, -1010, 'cape', 6, 2.6]],
    cells: [['cape', 480, 200, (c, W, h) => {
        c.fillStyle = '#dcb25c'; c.fillRect(0, 0, W, h); c.strokeStyle = '#f0df8c'; c.lineWidth = 9; c.beginPath(); c.arc(W * 0.3, h * 0.42, 62, 0.6, 5.2); c.stroke(); c.fillStyle = '#2f6d45'; c.fillRect(W * 0.3 - 11, h * 0.24, 22, h * 0.46); c.fillRect(W * 0.3 - 17, h * 0.2, 34, 9); c.fillRect(W * 0.3 - 8, h * 0.09, 16, 20);
        c.strokeStyle = '#2f8fc4'; c.lineWidth = 11; c.beginPath(); c.moveTo(W * 0.08, h * 0.84); c.quadraticCurveTo(W * 0.24, h * 0.66, W * 0.4, h * 0.8); c.quadraticCurveTo(W * 0.52, h * 0.9, W * 0.62, h * 0.76); c.stroke();
        txt(c, 'CAP', W * 0.63, h * 0.32, 46, '#2f8fc4', 150); txt(c, 'SPARTEL', W * 0.72, h * 0.55, 46, '#2f6d45', 230); txt(c, 'رأس سبارطيل', W * 0.74, h * 0.8, 30, '#4a3a1c', 220, 700);
    }], ['med', 330, 78, WOOD('Mer Méditerranée', 'البحر الأبيض المتوسط')], ['atl', 330, 78, WOOD('Océan Atlantique', 'المحيط الأطلسي')]]
});

const things = []; { const P = (k, x, z, a) => things.push([k, x, z, a || 0]);
    // the row of old palms along the fort, more by the way to the gate; benches looking out to sea; green scrub
    for (let i = 0; i < 6; i++) P('p', Math.round((-10117 + i * 6.6) * 10) / 10, Math.round((-1131.5 - i * 1.9) * 10) / 10); for (const [x, z] of [[-10104, -1096], [-10112, -1084], [-10096, -1110], [-10133, -1092], [-10142, -1078]]) P('p', x, z);
    for (const [x, z, a] of [[-10134, -1126, 1.3], [-10137, -1112, 1.3], [-10141, -1100, 1.2]]) P('b', x, z, a);
}
// the wooden post by the terraces: one arm to each sea, read from both sides
function post(b, bA, x, y, z, a) {
    tube(b, x, y - 0.2, z, x, y + 3.1, z, 0.09, 0.075, 8, [112, 78, 48], 180, 240, K.paint); const c = Math.cos(a), s = Math.sin(a), l = quadsOf(SH, 'post');
    for (const [k, h, t] of [[1, 2.5, 'med'], [-1, 2.0, 'atl']]) { const px = x + c * k * 0.85, pz = z + s * k * 0.85; block(b, px, pz, c, s, 0.8, 0.025, y + h, y + h + 0.38, [122, 84, 52], 0, K.paint); for (const q of [1, -1]) { const F = line(px - c * q * 0.8, pz - s * q * 0.8, c * q, s * q, 1.6, y); put(l, t, F, 0.02, 1.58, y + h + 0.01, y + h + 0.37, 0.04, 0.1); } }
    return 0.12;
}
things.push(['w', -10140, -1066, 0.5]);
export default { id: 'spartel', box: [-10260, -1240, -10020, -900], draw: { 80: fort, 81: tower, 82: court }, things, kit: { w: post } };
