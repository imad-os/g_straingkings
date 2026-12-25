// The speedboat (0.17.0, src/sim/boat.js) shaped in code like the cars and the helicopter (DESIGN.md 11b): an open centre-
// console runabout of an original design, no brand: a deep-V hull (painted, the instance's colour) with a dark boot-top stripe
// and a red antifouling bottom, a white deck with a rubbing strake, the console with its tinted windscreen and the wheel, a
// double seat, a stainless rail on the bow, the outboard on the transom. Parts as the cars (CAR_FS): 0 paint, 1 glass, 2 chrome,
// 3 plastic / metal (vertex colour), 4 a lamp (lit at night). Local frame: y up, z forward (the bow), the origin at the
// waterline in the middle. Near: ~2.4k triangles; far: ~500.
import { Builder } from '../engine/gl.js';
import { loft, tube } from './bike.js';

const WHITE = [255, 255, 255], DECK = [228, 226, 218], DARK = [30, 32, 36], RED = [150, 34, 30], SEAT = [196, 186, 166], STEEL = [200, 204, 210];
function box(b, cx, cy, cz, hx, hy, hz, col, pt) {
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    const F = [[1, 0, 0, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [-1, 0, 0, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
        [0, 1, 0, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, -1, 0, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
        [0, 0, 1, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, -1, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]];
    for (const f of F) { const I = [3, 4, 5, 6].map(k => b.v(f[k][0], f[k][1], f[k][2], f[0], f[1], f[2], 0, 0, col[0], col[1], col[2], 235, 0, pt, 0, 0)); b.quad(I[0], I[1], I[2], I[3]); }
}
// a V hull section at z: the keel at y0, the chine at half-beam w and height yc, the sheer at w * 1.02 and height ys
function hull(b, lod) {
    const S = lod ? [[3.6, 0.18, 0.02], [2.6, -0.12, 0.62], [0.8, -0.32, 1.08], [-1.4, -0.3, 1.18], [-3.5, -0.24, 1.12]]
        : [[3.62, 0.3, 0.02], [3.3, 0.05, 0.3], [2.8, -0.12, 0.58], [2.0, -0.26, 0.86], [1.0, -0.33, 1.05], [-0.2, -0.34, 1.15], [-1.6, -0.31, 1.18], [-2.8, -0.27, 1.16], [-3.55, -0.24, 1.12]];
    // each section: keel (0, y0), chine (w*0.85, -0.05), sheer (w, 0.62) both sides: rings of 5 points, triangles between them
    const ring = (s) => { const z = s[0], y0 = s[1], w = s[2]; return [[w, 0.62, z], [w * 0.88, -0.02, z], [0, y0, z], [-w * 0.88, -0.02, z], [-w, 0.62, z]]; };
    for (let i = 0; i + 1 < S.length; i++) {
        const A = ring(S[i]), B = ring(S[i + 1]);
        for (let k = 0; k < 4; k++) {
            const a0 = A[k], a1 = A[k + 1], b0 = B[k], b1 = B[k + 1];
            const ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = b0[0] - a0[0], vy = b0[1] - a0[1], vz = b0[2] - a0[2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
            if ((a0[0] + a1[0]) * nx < 0 && Math.abs(a0[0] + a1[0]) > 0.01) { nx = -nx; ny = -ny; nz = -nz; }
            const under = k === 1 || k === 2, col = under ? RED : WHITE, pt = under ? 3 : 0;
            const I = [a0, a1, b1, b0].map(p => b.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, col[0], col[1], col[2], 230, 0, pt, 0, 0));
            b.quad(I[0], I[1], I[2], I[3]);
            b.quad(I[0], I[3], I[2], I[1]);                           // (both faces: the hull seen from inside the cockpit too)
        }
    }
    if (!lod) for (const sg of [1, -1]) {                        // the boot-top stripe and the rubbing strake along each side
        tube(b, S.map(s => [sg * s[2] * 0.95, 0.12, s[0]]), 0.045, 4, DARK, 3, 220, false);
        tube(b, S.map(s => [sg * s[2] * 1.02, 0.6, s[0]]), 0.05, 5, DARK, 3, 220, false);
    }
    // the transom
    const t = S[S.length - 1], z = t[0], w = t[2];
    const T = [[w, 0.62], [w * 0.88, -0.02], [0, t[1]], [-w * 0.88, -0.02], [-w, 0.62]].map(p => b.v(p[0], p[1], z, 0, 0, -1, 0, 0, 240, 240, 238, 230, 0, 3, 0, 0));
    b.tri(T[0], T[1], T[2]); b.tri(T[0], T[2], T[4]); b.tri(T[2], T[3], T[4]);
}
// (0.32.0) one slat of a workshop's roller door, 5 m across (here for the vehicle vertex format)
export function buildSlat() {
    const b = new Builder(200);
    box(b, 0, 0, 0, 2.5, 0.113, 0.035, [150, 156, 164], 3);
    box(b, 0, -0.07, -0.045, 2.5, 0.016, 0.012, [92, 98, 108], 3); box(b, 0, -0.07, 0.045, 2.5, 0.016, 0.012, [92, 98, 108], 3);
    return b;
}
export function buildBoat(lod) {
    const b = new Builder(lod ? 2000 : 8000);
    hull(b, lod);
    // the deck: a flat sole inside, the gunwales' caps
    box(b, 0, 0.36, -0.3, 1.0, 0.02, 3.1, DECK, 3);
    if (!lod) {
        // the console with its tinted windscreen and the wheel
        box(b, 0.1, 0.78, 0.2, 0.42, 0.42, 0.42, WHITE, 0);
        loft(b, [[0.62, 1.26, 0.02, 0.44, 2.0], [0.48, 1.44, 0.02, 0.4, 2.0]], 8, [60, 70, 80], 1, 220, true);
        // (0.88.0: where his hands are when he sits at it, its top leaning away from him)
        tube(b, [[0.1, 1.1, -0.18], [0.1, 1.28, -0.35]], 0.035, 6, DARK, 3, 220, false);
        const rim = (a, r) => [0.1 + Math.cos(a) * r, 1.28 + Math.sin(a) * r * 0.8, -0.36 + Math.sin(a) * r * 0.6];
        tube(b, Array.from({ length: 17 }, (_, k) => rim(k / 16 * 6.2832, 0.2)), 0.018, 5, DARK, 3, 220, false);
        for (const a of [0, 3.1416, -1.5708]) tube(b, [rim(a, 0.02), rim(a, 0.19)], 0.014, 4, STEEL, 2, 230, false);
        // the double seat behind it and a bench at the stern
        box(b, 0.1, 0.62, -0.75, 0.44, 0.2, 0.24, SEAT, 3); box(b, 0.1, 0.95, -0.98, 0.44, 0.16, 0.04, SEAT, 3);
        box(b, 0, 0.6, -2.7, 0.95, 0.16, 0.3, SEAT, 3);
        // the bow rail
        for (const sg of [1, -1]) tube(b, [[sg * 0.95, 0.9, 0.4], [sg * 0.85, 0.92, 1.8], [sg * 0.45, 0.94, 3.0], [0, 0.95, 3.45]], 0.022, 4, STEEL, 2, 230, false);
        for (const p of [[0.95, 0.4], [0.85, 1.8], [-0.95, 0.4], [-0.85, 1.8], [0.45, 3.0], [-0.45, 3.0]]) tube(b, [[p[0], 0.62, p[1]], [p[0], 0.92, p[1]]], 0.018, 4, STEEL, 2, 230, false);
        // the navigation lights: green to starboard (its right: -x), red to port, white at the stern
        box(b, -0.9, 0.7, 2.2, 0.05, 0.04, 0.08, [60, 255, 120], 4); box(b, 0.9, 0.7, 2.2, 0.05, 0.04, 0.08, [255, 60, 50], 4);
        tube(b, [[0, 0.62, -3.3], [0, 1.6, -3.3]], 0.02, 4, STEEL, 2, 230, false); box(b, 0, 1.62, -3.3, 0.05, 0.04, 0.05, [255, 250, 230], 4);
    }
    // the outboard: its cowl, the leg down into the water, the propeller's hub
    box(b, 0, 0.95, -3.85, 0.32, 0.38, 0.34, DARK, 3);
    loft(b, [[-3.62, 1.36, 0.06, 0.3, 2.4], [-3.85, 1.42, 0.12, 0.33, 2.4], [-4.12, 1.36, 0.06, 0.28, 2.4]], lod ? 6 : 10, DARK, 3, 220, true);
    box(b, 0, 0.2, -3.82, 0.07, 0.45, 0.12, DARK, 3);
    return b;
}
