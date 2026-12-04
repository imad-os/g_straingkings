// The big trucks (0.18.0, owner 2026-12-04: "add buses and big trucks and make them ridable like cars"): a rounded flat-nosed
// cab lofted through its cross-sections (windscreen, side windows, a roof deflector), a ladder chassis with its fuel tank and
// bumpers, mudguards, and behind it either a closed cargo box (ribbed sides, its rear doors) or a tipper's steel tray (sloped
// tail, stiffening posts, a headboard over the cab). Original designs, no brands. Cars' vertex format and shader (parts:
// src/world/car.js): 0 the instance's paint (the cab), 12 / 14 as there, 3 plastic in the vertex colour.
import { Builder } from '../engine/gl.js';

export const TRUCKS = {
    truck:  { L: 7.3, W: 2.44, H: 3.35, wb: 4.2, r: 0.5, cab: 2.15, cabH: 2.95, box: true },
    tipper: { L: 6.7, W: 2.44, H: 2.95, wb: 3.85, r: 0.52, cab: 2.1, cabH: 2.9, box: false }
};
// the numbers the rest of the game reads from a car's style (src/world/car.js STYLES)
export function truckStyle(T) {
    const half = T.L / 2;
    return { L: T.L, W: T.W, H: T.H, wb: T.wb, r: T.r, zh: half - 0.04, zf: half - 0.3, zr: -half + 0.1, zt: -half + 0.02,
        belt: 1.78, hood: 1.75, deck: T.H, flat: true, truck: true, cab: T.cab, cabH: T.cabH };
}

const DARK = [28, 28, 30], FRAME = [44, 45, 48], STEEL = [150, 152, 156], BOX = [214, 214, 208], BOXRIB = [170, 171, 168], TRAY = [196, 128, 36], TRAYD = [140, 90, 28], WHITE = [255, 255, 255];

function tri(b, P, n, col, ao, pt) {                       // a quad facing n (wound to suit)
    const e1x = P[1][0] - P[0][0], e1y = P[1][1] - P[0][1], e1z = P[1][2] - P[0][2], e2x = P[2][0] - P[0][0], e2y = P[2][1] - P[0][1], e2z = P[2][2] - P[0][2];
    const flip = (e1y * e2z - e1z * e2y) * n[0] + (e1z * e2x - e1x * e2z) * n[1] + (e1x * e2y - e1y * e2x) * n[2] < 0;
    const I = P.map(p => b.v(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0));
    if (flip) b.quad(I[0], I[3], I[2], I[1]); else b.quad(I[0], I[1], I[2], I[3]);
}
function box(b, x0, x1, y0, y1, z0, z1, col, pt, ao) {
    ao = ao || 225;
    tri(b, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], col, ao, pt);
    tri(b, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], col, ao, pt);
    tri(b, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], col, Math.min(255, ao + 20), pt);
    tri(b, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], col, ao - 80, pt);
    tri(b, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], col, ao, pt);
    tri(b, [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1], col, ao, pt);
}
// the cab: cross-sections from its back (z0) to its nose (z1), each a ring [x, y] from the bottom's side to the roof's middle
function cab(b, S, lod) {
    const half = S.L / 2, z1 = half, z0 = half - S.cab, W2 = S.W / 2, H = S.cabH, belt = S.belt, sill = 0.78;
    const zs = lod === 2 ? [z0, z1 - 0.35, z1] : lod ? [z0, z0 + 0.12, z0 + 0.55, z1 - 0.62, z1 - 0.34, z1 - 0.1, z1] : [z0, z0 + 0.05, z0 + 0.14, z0 + 0.34, z0 + 0.46, z0 + 1.0, z1 - 0.66, z1 - 0.52, z1 - 0.34, z1 - 0.2, z1 - 0.09, z1 - 0.02, z1];
    const ring = (z) => {
        const f = Math.max(0, (z - (z1 - 0.34)) / 0.34), bk = Math.max(0, (z0 + 0.14 - z) / 0.14);   // rounding into the nose and the back
        const w = W2 - 0.16 * f * f - 0.07 * bk * bk, top = H - 0.34 * f * f - 0.07 * bk * bk;
        const ws = Math.max(0, (z - (z1 - 0.66)) / 0.66);                                             // the windscreen's rake
        return [[w - 0.12, sill], [w, sill + 0.12], [w + 0.005, 1.35], [w, belt], [w - 0.05, belt + 0.05], [w - 0.1 - 0.02 * ws, top - 0.3], [w - 0.16, top - 0.1], [w * 0.62, top - 0.01], [0, top]];
    };
    const P = zs.map(ring), NS = zs.length, NR = P[0].length;
    const nrm = [];
    for (let i = 0; i < NS; i++) {
        nrm.push([]);
        for (let j = 0; j < NR; j++) {
            const a = P[Math.max(0, i - 1)][j], c = P[Math.min(NS - 1, i + 1)][j], dz = zs[Math.min(NS - 1, i + 1)] - zs[Math.max(0, i - 1)];
            const p = P[i][Math.max(0, j - 1)], q = P[i][Math.min(NR - 1, j + 1)];
            const tz0 = c[0] - a[0], tz1 = c[1] - a[1], r0 = q[0] - p[0], r1 = q[1] - p[1];
            let nx = r1 * dz, ny = -r0 * dz, nz = r0 * tz1 - r1 * tz0; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            nrm[i].push([nx / l, ny / l, nz / l]);
        }
    }
    const part = (i, j) => {
        const zm = (zs[i] + zs[i + 1]) / 2;
        if (j === 0) return 3;
        if (j === 4 && zm > z0 + 0.42 && zm < z1 - 0.2) return 1;                                      // the side windows
        if (j >= 5 && j <= 7 && zm > z1 - 0.34) return 0;
        return 0;
    };
    for (const sg of [1, -1]) for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR - 1; j++) {
        const pt = part(i, j), col = pt === 3 ? DARK : WHITE, ao = j < 1 ? 130 : j < 2 ? 200 : 245, I = [];
        for (const [ii, jj] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const p = P[ii][jj], n = nrm[ii][jj]; I.push(b.v(p[0] * sg, p[1], zs[ii], n[0] * sg, n[1], n[2], 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0)); }
        if (sg > 0) b.quad(I[0], I[3], I[2], I[1]); else b.quad(I[0], I[1], I[2], I[3]);
    }
    // the nose and the back, closed in bands between the two sides: the windscreen is the nose's band above the belt
    for (const [i, dir] of [[NS - 1, 1], [0, -1]]) for (let j = 0; j < NR - 1; j++) {
        const a = P[i][j], c = P[i][j + 1], z = zs[i], glass = dir > 0 && j >= 3 && j <= 5;
        const pt = j === 0 ? 3 : glass ? 1 : 0, col = pt === 3 ? DARK : WHITE;
        tri(b, [[-a[0], a[1], z], [a[0], a[1], z], [c[0], c[1], z], [-c[0], c[1], z]], [0, glass ? 0.12 : 0, dir], col, 235, pt);
    }
    tri(b, [[-W2 + 0.12, sill, z0], [W2 - 0.12, sill, z0], [W2 - 0.12, sill, z1 - 0.08], [-W2 + 0.12, sill, z1 - 0.08]], [0, -1, 0], DARK, 110, 3);
    return z0;
}

export function buildTruck(style, lod, noWheels, q, wheel) {
    const T = TRUCKS[style], S = truckStyle(T), b = new Builder(3000), half = S.L / 2, W2 = S.W / 2;
    const z0 = cab(b, S, lod), axF = S.wb / 2 - 0.05, axR = -S.wb / 2 - 0.05, r = S.r, fz = half + 0.012;
    // the face: a dark grille, lamps low beside it, a bumper, the plate
    tri(b, [[-W2 * 0.55, 1.12, fz], [W2 * 0.55, 1.12, fz], [W2 * 0.55, 1.62, fz], [-W2 * 0.55, 1.62, fz]], [0, 0, 1], DARK, 200, 3);
    if (lod < 2) for (let k = 0; k < 3; k++) box(b, -W2 * 0.5, W2 * 0.5, 1.2 + k * 0.14, 1.24 + k * 0.14, fz - 0.01, fz + 0.012, STEEL, 2);
    for (const sg of [1, -1]) tri(b, [[sg * W2 * 0.6, 0.92, fz], [sg * W2 * 0.84, 0.92, fz], [sg * W2 * 0.84, 1.1, fz], [sg * W2 * 0.6, 1.1, fz]], [0, 0, 1], WHITE, 240, 4);
    box(b, -W2 + 0.04, W2 - 0.04, 0.56, 0.84, half - 0.16, half + 0.07, DARK, 3);
    tri(b, [[-0.26, 0.64, half + 0.082], [0.26, 0.64, half + 0.082], [0.26, 0.76, half + 0.082], [-0.26, 0.76, half + 0.082]], [0, 0, 1], [235, 232, 220], 240, 7);
    // the chassis: two rails, the fuel tank, a battery box
    for (const sg of [1, -1]) box(b, sg * 0.5 - 0.07, sg * 0.5 + 0.07, 0.72, 0.94, -half + 0.12, z0 + 0.5, FRAME, 3, 160);
    if (lod < 2) { box(b, W2 - 0.52, W2 - 0.04, 0.45, 0.92, -0.35, 0.75, STEEL, 2, 190); box(b, -W2 + 0.06, -W2 + 0.5, 0.48, 0.9, -0.2, 0.55, DARK, 3, 190); }
    // mudguards over the rear wheels, flaps behind them, the tail: a bar, lamps, the plate
    for (const sg of [1, -1]) {
        const x0 = sg > 0 ? W2 - 0.48 : -W2, x1 = x0 + 0.48;
        box(b, x0, x1, r * 2 + 0.04, r * 2 + 0.1, axR - r - 0.08, axR + r + 0.08, DARK, 3);
        box(b, x0, x1, 0.34, r * 2 + 0.06, axR - r - 0.14, axR - r - 0.1, DARK, 3, 170);
        box(b, sg > 0 ? W2 - 0.5 : -W2, sg > 0 ? W2 : -W2 + 0.5, r * 2 + 0.02, r * 2 + 0.08, axF - r - 0.04, axF + r + 0.04, DARK, 3);
        tri(b, [[sg * (W2 - 0.34), 0.74, -half - 0.012], [sg * (W2 - 0.08), 0.74, -half - 0.012], [sg * (W2 - 0.08), 0.9, -half - 0.012], [sg * (W2 - 0.34), 0.9, -half - 0.012]], [0, 0, -1], WHITE, 240, 5);
        // mirrors on their arms
        box(b, sg > 0 ? W2 : -W2 - 0.2, sg > 0 ? W2 + 0.2 : -W2, 2.28, 2.32, half - 0.36, half - 0.32, DARK, 3);
        box(b, sg * (W2 + 0.22) - 0.05, sg * (W2 + 0.22) + 0.05, 1.86, 2.4, half - 0.42, half - 0.3, DARK, 3);
    }
    box(b, -W2 + 0.04, W2 - 0.04, 0.5, 0.72, -half, -half + 0.1, DARK, 3);
    tri(b, [[-0.26, 0.55, -half - 0.014], [0.26, 0.55, -half - 0.014], [0.26, 0.67, -half - 0.014], [-0.26, 0.67, -half - 0.014]], [0, 0, -1], [235, 232, 220], 240, 7);
    const bz1 = z0 - 0.14, bz0 = -half;
    if (T.box) {
        // the closed box: pale panels, a rail round its top and bottom, posts down its sides, two rear doors
        const y0 = 1.12, y1 = S.H, w = W2 + 0.02;
        box(b, -w, w, y0, y1, bz0, bz1, BOX, 3, 240);
        if (lod < 2) for (let k = 1; k < 7; k++) { const z = bz0 + (bz1 - bz0) * k / 7; box(b, -w + 0.04, w - 0.04, y1, y1 + 0.025, z - 0.03, z + 0.03, BOXRIB, 3); }   // (the roof's ribs)
        for (const y of [y0 - 0.02, y1 - 0.06]) box(b, -w - 0.015, w + 0.015, y, y + 0.08, bz0 - 0.015, bz1 + 0.015, STEEL, 2);
        if (lod < 2) {
            const n = lod ? 4 : 8;
            for (let k = 0; k <= n; k++) { const z = bz0 + 0.04 + (bz1 - bz0 - 0.08) * k / n; for (const sg of [1, -1]) box(b, sg * w - 0.02, sg * w + 0.02, y0 + 0.06, y1 - 0.06, z - 0.02, z + 0.02, BOXRIB, 3, 235); }
            for (const x of [-w + 0.03, -0.015, 0.015, w - 0.03]) box(b, x - 0.012, x + 0.012, y0 + 0.08, y1 - 0.08, bz0 - 0.03, bz0, BOXRIB, 3);
            for (const x of [-0.2, 0.2]) box(b, x - 0.02, x + 0.02, y0 + 0.2, y1 - 0.2, bz0 - 0.05, bz0 - 0.025, STEEL, 2);
        }
        box(b, -W2 * 0.75, W2 * 0.75, S.cabH - 0.02, S.cabH + 0.3, z0 + 0.1, z0 + 0.55, [196, 196, 190], 3);   // the roof's deflector
    } else {
        // the tipper's tray: steel in the works' orange, its floor, sides with posts, the tail sloped back, a headboard over the cab
        const y0 = 1.16, y1 = 2.25, w = W2, t = 0.09;
        box(b, -w, w, y0, y0 + 0.14, bz0, bz1, TRAYD, 3);
        for (const sg of [1, -1]) box(b, sg > 0 ? w - t : -w, sg > 0 ? w : -w + t, y0 + 0.14, y1, bz0 + 0.1, bz1, TRAY, 3, 240);
        box(b, -w, w, y0 + 0.14, y1 + 0.5, bz1 - t, bz1, TRAY, 3, 240);
        box(b, -w + 0.1, w - 0.1, y1 + 0.42, y1 + 0.5, bz1 - 0.02, bz1 + 0.4, TRAYD, 3);
        tri(b, [[-w + t, y0 + 0.14, bz0 + 0.34], [w - t, y0 + 0.14, bz0 + 0.34], [w - t, y1 - 0.06, bz0 + 0.06], [-w + t, y1 - 0.06, bz0 + 0.06]], [0, 0.3, 0.95], TRAYD, 170, 3);
        tri(b, [[-w + t, y0 + 0.14, bz0 + 0.24], [w - t, y0 + 0.14, bz0 + 0.24], [w - t, y1 - 0.06, bz0 - 0.04], [-w + t, y1 - 0.06, bz0 - 0.04]], [0, -0.3, -0.95], TRAY, 230, 3);
        box(b, -w, w, y1 - 0.08, y1 + 0.02, bz0 - 0.05, bz0 + 0.1, TRAYD, 3);
        if (lod < 2) for (let k = 0; k <= 4; k++) { const z = bz0 + 0.36 + (bz1 - bz0 - 0.46) * k / 4; for (const sg of [1, -1]) box(b, sg * w - 0.03, sg * w + 0.03, y0 + 0.1, y1 + 0.03, z - 0.05, z + 0.05, TRAYD, 3, 225); }
        // the load: a low heap of gravel
        tri(b, [[-w + t, y1 - 0.45, bz0 + 0.3], [-w + t, y1 - 0.45, bz1 - t], [0, y1 - 0.05, bz1 - 0.35], [0, y1 - 0.12, bz0 + 0.6]], [-0.35, 0.94, 0], [132, 120, 104], 210, 3);
        tri(b, [[w - t, y1 - 0.45, bz1 - t], [w - t, y1 - 0.45, bz0 + 0.3], [0, y1 - 0.12, bz0 + 0.6], [0, y1 - 0.05, bz1 - 0.35]], [0.35, 0.94, 0], [144, 132, 114], 220, 3);
    }
    if (lod < 2) {                                                  // the cabin's inside seen through the glass: seat backs, the floor
        box(b, -W2 + 0.2, W2 - 0.2, 1.45, 1.5, z0 + 0.15, half - 0.3, [40, 38, 36], 6, 190);
        for (const sg of [1, -1]) box(b, sg * 0.62 - 0.28, sg * 0.62 + 0.28, 1.5, 2.35, z0 + 0.22, z0 + 0.34, [52, 48, 44], 6, 200);
    }
    if (lod || !noWheels) for (const az of [axF, axR]) for (const sg of [1, -1]) {
        wheel(b, sg * (W2 - 0.17), r, az, r, sg, lod === 2 ? 7 : lod ? [9, 12, 16][q || 0] : [14, 22, 30][q || 0], lod, (q || 0) > 0);
        if (az === axR && lod < 2) wheel(b, sg * (W2 - 0.4), r, az, r, sg, lod ? 8 : 12, 1, false);          // (twin wheels at the back)
    }
    return b;
}
// the paints: the box truck's cab, the tipper's cab
export const TRUCK_PAINTS = [[0.92, 0.92, 0.9], [0.55, 0.08, 0.07], [0.12, 0.2, 0.36], [0.2, 0.3, 0.24], [0.92, 0.62, 0.06], [0.45, 0.46, 0.48]];
