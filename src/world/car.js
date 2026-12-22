// Cars shaped in code (DESIGN.md 11b: no boxy shapes): a body lofted through cross-sections along its length, from a
// side profile and a plan, with wheel arches, glass (windscreen, side and rear windows, pillars), an interior seen
// through the glass, lights, plates, mirrors, and wheels with tyres and alloy rims. Original designs, no brands.
// Parts (a_mat.y, src/engine/shaders.js CAR_FS): 0 paint, 1 glass, 2 chrome, 3 rubber / plastic, 4 head, 5 tail,
// 6 interior, 7 plate. Local frame: x right, y up, z forward; the instance gives position + heading and the paint.
import { Builder } from '../engine/gl.js';

import { C3, buildC3 } from './c3.js';
import { PCARS, buildPolice, TCAR, buildTesla } from './polcars.js';
import { TRUCKS, truckStyle, buildTruck } from './truck.js';
export const STYLES = {
    //            length width height wheelbase wheel  hood  roofF roofR rear  belt  hoodH deckH
    hatch: { L: 3.95, W: 1.72, H: 1.47, wb: 2.48, r: 0.3, zh: 0.95, zf: 0.22, zr: -1.35, zt: -1.78, belt: 0.88, hood: 0.86, deck: 0.98 },
    sedan: { L: 4.55, W: 1.78, H: 1.44, wb: 2.70, r: 0.31, zh: 1.05, zf: 0.38, zr: -0.95, zt: -1.62, belt: 0.86, hood: 0.84, deck: 0.98 },
    van:   { L: 4.38, W: 1.81, H: 1.82, wb: 2.75, r: 0.31, zh: 1.35, zf: 0.82, zr: -1.98, zt: -2.12, belt: 0.98, hood: 1.0, deck: 1.75 },
    // 0.4.9: a double-cab pickup (its bed under a dark cover, rails along it), an SUV, a city bus (traffic only: a flat front,
    // a long band of windows cut by pillars, big wheels)
    pickup: { L: 5.15, W: 1.86, H: 1.8, wb: 3.08, r: 0.37, zh: 1.45, zf: 0.92, zr: -0.42, zt: -0.5, belt: 1.08, hood: 1.1, deck: 1.06, bed: true },
    suv:   { L: 4.62, W: 1.86, H: 1.72, wb: 2.72, r: 0.36, zh: 1.22, zf: 0.62, zr: -1.62, zt: -2.05, belt: 1.04, hood: 1.02, deck: 1.52 },
    bus:   { L: 11.2, W: 2.5, H: 3.05, wb: 5.9, r: 0.5, zh: 5.52, zf: 5.28, zr: -5.38, zt: -5.52, belt: 1.32, hood: 1.05, deck: 2.85, bus: true }
};
// (0.18.0) the big trucks (src/world/truck.js): the box truck, the tipper
for (const k in TRUCKS) STYLES[k] = truckStyle(TRUCKS[k]);
// the police saloon (0.44.0: drawn from the owner's model, src/world/polcars.js, in the Sûreté Nationale's livery; this saloon body only before it loads)
STYLES.police = Object.assign({}, STYLES.sedan, { bar: true });
// Tangier's petit taxi (0.8.2): the small hatch in the city's light blue with a yellow band (src/engine/shaders.js CAR_FS, flag 8),
// the sign on its roof lit at night
STYLES.taxi = Object.assign({}, STYLES.hatch, { sign: true });
// his own Citroën C3 (0.16.28): a cleaned scan + a cabin built by the game (src/world/c3.js); these numbers for the door, the lights, the physics
// (0.39.0) the Tesla Model 3 (owner's request): a low nose without a grille, a long raked windscreen, a glass roof, a fastback
// (0.49.0: the owner's roadster model, tools/tesla-car.mjs: 4.40 x 1.93 x 1.17 m, the wheelbase kept; W = the wheels' track + 0.24 for drive.js)
STYLES.tesla = { L: 4.40, W: 1.98, H: 1.17, wb: 2.875, r: 0.336, zh: 1.32, zf: 0.7, zr: -0.2, zt: -1.88, belt: 0.8, hood: 0.74, deck: 0.92, ev: true };
STYLES.c3 = Object.assign({}, STYLES.hatch, { L: 4.0, W: 1.72, H: 1.47, wb: 2.55, r: 0.31, belt: 1.03, hood: 0.8, deck: 1.1, c3: true });

function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// (0.19.0, owner: "the glasses appear nice shapes") the car's windows as smooth outlines: the roof line, and from it the side
// glass's top (following the windscreen's slope, so it comes to a rounded point at the front), its bottom (kicked up toward the
// back), the pillar between the doors and where the glass ends. The body carries the distances to these edges in its vertices and
// CAR_FS rounds the corners and draws the black seal per pixel (parts 18: the sides, 19: windscreen and rear window)
export function roofLine(S, z) {
    const half = S.L / 2;
    if (z > S.zh) return S.hood - 0.22 * smoothstep(S.zh, half, z) ** 1.6;           // bonnet, rounding down to the nose
    if (z > S.zf) return S.hood + (S.H - S.hood) * smoothstep(S.zh, S.zf, z);        // windscreen
    if (z > S.zr) return S.H - 0.02 * Math.abs((z - (S.zf + S.zr) / 2) / (S.zf - S.zr));
    if (S.bed) return z > S.zt ? S.H + (S.deck - S.H) * smoothstep(S.zr, S.zt, z) : S.deck;             // the cab's back, the bed
    if (z > S.zt) return S.H + (S.deck - S.H) * smoothstep(S.zr, S.zt, z);           // rear window
    return S.deck - 0.25 * smoothstep(S.zt, -half, z) ** 1.5;                        // boot, down to the tail
}
export function sideGlass(S) {
    const van = S.H - S.belt > 0.8 && !S.bed;
    return { zb: S.bed ? S.zr + 0.09 : S.zf - S.zr < 1.5 ? S.zr - 0.1 : S.zr + (van ? 0.2 : 0.1), pillar: (S.zf + S.zr) / 2 + (van ? 0.25 : 0) };
}
export function glassTop(S, z) { return Math.min(roofLine(S, z) - 0.115, S.H - 0.12); }
export function glassBot(S, z) { return S.belt + 0.047 + (S.bed ? 0 : 0.085 * smoothstep(sideGlass(S).zb + 0.55, sideGlass(S).zb, z)); }

// q: the models' quality (0.8.0, Settings > Graphics > Vehicle models: 0 standard, 1 high, 2 ultra): more stations along the
// body, each cross-section smoothed through more points, rounder wheels
export function buildCar(style, lod, noWheels, q) {   // lod 0 near (~1.4k triangles), 1 middle (~0.4k), 2 far (~0.2k); noWheels: the driven car's body
    q = q || 0;
    if (style === 'c3' && C3.ready) return buildC3(lod, noWheels, q);
    if (style === 'tesla' && TCAR.ready) return buildTesla(lod, noWheels, q);   // (0.49.0: the owner's roadster model)
    if (style === 'police' && PCARS.ready) return buildPolice(0, lod, noWheels, q);   // (0.44.0: the owner's police saloon)
    if (TRUCKS[style]) return buildTruck(style, lod, noWheels, q, wheel);
    const S = STYLES[style], b = new Builder(4000);
    const L = S.L, half = L / 2, W2 = S.W / 2;
    // stations along z (rear -> front), denser near the ends and the glass edges
    const zs = [];
    const NST = Math.round((S.bus ? (lod === 2 ? 6 : lod ? 16 : 72) : lod === 2 ? 5 : lod ? 9 : 26) * (lod === 2 ? 1 : [1, 1.6, 2.4][q]));
    for (let i = 0; i <= NST; i++) { const t = i / NST; zs.push(-half + L * (S.bus ? t : 0.5 - 0.5 * Math.cos(t * Math.PI))); }   // (the bus: even, for its pillars)
    const axF = S.wb / 2 - 0.05 + (style === 'van' ? 0.1 : 0), axR = -S.wb / 2 - 0.05;
    // stations on the wheel arches (0.8.0, owner: "some have half a wheel"): the sill is cut round each wheel only where a
    // station falls, so the arch gets its own, at every level of detail (far ones 3 a side, near ones 9)
    {
        const R = S.r + 0.09, K = lod === 2 ? [-0.8, 0, 0.8] : lod ? (q ? [-0.95, -0.55, 0, 0.55, 0.95] : [-0.9, 0, 0.9]) : q ? [-1.02, -0.97, -0.9, -0.8, -0.65, -0.45, -0.22, 0, 0.22, 0.45, 0.65, 0.8, 0.9, 0.97, 1.02] : [-1.02, -0.8, -0.45, 0, 0.45, 0.8, 1.02];
        for (const a of [axF, axR]) for (const k of K) zs.push(a + k * R);
        if (!S.bus && lod < 2) {                 // (0.19.0) and on the glass's edges, so their distances are exact
            const G = sideGlass(S);
            zs.push(G.zb, G.pillar, S.zf + 0.03, S.zh - 0.055);                 // (the middle level: the fewest)
            if (!lod) zs.push(G.zb + 0.1, G.pillar - 0.12, G.pillar - 0.032, G.pillar + 0.032, G.pillar + 0.12, S.zf + 0.15, S.zh - 0.17);
            if (!lod && !S.bed) zs.push(S.zr - 0.045, S.zr - 0.16, S.zt + 0.055, S.zt + 0.17);
        }
        zs.sort((p, q) => p - q);
        for (let i = zs.length - 1; i > 0; i--) if (zs[i] - zs[i - 1] < 0.025) zs.splice(zs[i] === half || zs[i] === -half ? i - 1 : i, 1);
    }
    const top = (z) => roofLine(S, z);           // the roof line / hood / deck height at z
    const bottom = (z) => {                      // the sill line with the wheel arches cut in
        let y = 0.24 + 0.12 * smoothstep(half - 0.35, half, z) + 0.14 * smoothstep(-half + 0.35, -half, z);
        for (const a of [axF, axR]) { const d = Math.abs(z - a), R = S.r + 0.09; if (d < R) y = Math.max(y, S.r + Math.sqrt(R * R - d * d) * 0.92); }
        return y;
    };
    const halfW = (z) => {                       // plan: rounded at both ends
        const e = Math.min(1, (half - Math.abs(z)) / 0.45);
        return W2 * (0.82 + 0.18 * Math.sqrt(Math.max(0, e)));
    };
    const glassZone = (z) => z < S.zf - 0.03 && z > S.zr + 0.03;
    // ring points for one side, bottom centre -> roof centre: [x, y]
    const ring = (z) => {
        const yb = bottom(z), yt = top(z), w = halfW(z), belt = Math.min(S.belt, yt - 0.02);
        const inCab = z <= S.zf + 0.02 && z >= S.zr - 0.02;
        const roofW = w - 0.13 - (style === 'van' ? -0.05 : 0);
        const out = [[0, yb + 0.03], [w - 0.1, yb], [w, yb + 0.12], [w + 0.01, (yb + belt) / 2], [w - 0.015, belt]];
        if (inCab || yt > belt + 0.12) {
            const shoulder = belt + 0.04, wt = Math.max(shoulder + 0.05, yt - 0.07);
            const k = inCab ? 1 : smoothstep(belt + 0.05, belt + 0.25, yt);
            out.push([w - 0.05 - 0.04 * k, shoulder], [roofW + (w - 0.05 - roofW) * (1 - k), wt], [roofW * 0.82 + (w * 0.6) * (1 - k) * 0.2, yt - 0.01], [0, yt]);
        } else {
            out.push([w - 0.09, belt + 0.035], [w * 0.72, yt - 0.015], [w * 0.4, yt], [0, yt + 0.005]);
        }
        return out;
    };
    // each cross-section through its 9 points, and SUB more between each two (Catmull-Rom) at the higher qualities; seg: the
    // original segment of each point (what part of the car it is)
    const SUB = lod === 2 ? 0 : lod ? (q > 1 ? 1 : 0) : q, seg = [];
    const fine = (r) => {
        if (!SUB) return r;
        const o = [], n = r.length;
        for (let j = 0; j < n - 1; j++) {
            const a = r[Math.max(0, j - 1)], b0 = r[j], c = r[j + 1], d = r[Math.min(n - 1, j + 2)];
            o.push(b0);
            for (let k = 1; k <= SUB; k++) {
                const t = k / (SUB + 1), t2 = t * t, t3 = t2 * t;
                const f = (i) => 0.5 * (2 * b0[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b0[i] + 4 * c[i] - d[i]) * t2 + (3 * b0[i] - a[i] - 3 * c[i] + d[i]) * t3);
                o.push([Math.max(0, f(0)), f(1)]);
            }
        }
        o.push(r[n - 1]);
        return o;
    };
    const P = []; for (const z of zs) P.push(fine(ring(z)));
    const NS = zs.length, NR = P[0].length;
    for (let j = 0; j < NR; j++) seg.push(Math.min(7, Math.floor(j / (SUB + 1))));
    // smooth normals on the grid (both sides mirrored)
    const nrm = [];
    for (let i = 0; i < NS; i++) {
        nrm.push([]);
        for (let j = 0; j < NR; j++) {
            const a = P[Math.max(0, i - 1)][j], c = P[Math.min(NS - 1, i + 1)][j], dz = zs[Math.min(NS - 1, i + 1)] - zs[Math.max(0, i - 1)];
            const p = P[i][Math.max(0, j - 1)], q = P[i][Math.min(NR - 1, j + 1)];
            const tz = [c[0] - a[0], c[1] - a[1], dz], tr = [q[0] - p[0], q[1] - p[1], 0];
            let nx = tr[1] * tz[2] - tr[2] * tz[1], ny = tr[2] * tz[0] - tr[0] * tz[2], nz = tr[0] * tz[1] - tr[1] * tz[0];
            const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            if (nx < -0.2 && j > 0 && j < NR - 1) { nx = -nx; ny = -ny; nz = -nz; }
            if (j === 0) { nx = 0; ny = -1; nz = 0; }
            nrm[i].push([nx, ny, nz]);
        }
    }
    const part = (i, jf) => {                   // what a quad between stations i, i+1 and ring points j, j+1 is
        const zm = (zs[i] + zs[i + 1]) / 2, j = seg[jf];
        if (j <= 1) return 3;                    // the underside and the sills: dark
        if (S.bed && j >= 5 && zm < S.zt) return 3;                                          // the bed's cover (dark)
        if (S.bus && j === 5 && glassZone(zm)) {                                                // the bus: windows between pillars every 1.32 m
            if (lod === 2) return 1;
            return Math.floor((zs[i + 1] - S.zr) / 1.32) !== Math.floor((zs[i] - S.zr) / 1.32) || zm > S.zf - 0.45 ? 3 : 1;
        }
        if (!S.bus && lod < 2) {                // (0.19.0) the shaped glass: found per pixel
            if (j === 5 && zm < S.zh && zm > sideGlass(S).zb - 0.06) return 18;
            if (j >= 6 && ((zm < S.zh && zm > S.zf) || (!S.bed && zm < S.zr && zm > S.zt))) return 19;
        }
        if (j === 5 && glassZone(zm)) {         // side windows, cut by the pillars
            const bpil = (S.zf + S.zr) / 2 + (style === 'van' ? 0.25 : 0);
            if (Math.abs(zm - bpil) < 0.07) return 3;
            if (zm > S.zf - 0.16 || zm < S.zr + 0.16) return 0;
            return 1;
        }
        if (j >= 6 && zm < S.zh - 0.04 && zm > S.zf + 0.02) return 1;        // windscreen
        if (j >= 6 && zm < S.zr - 0.03 && zm > S.zt + 0.04) return 1;        // rear window
        return 0;
    };
    const PAINT = [255, 255, 255], DARK = [34, 34, 36];
    // the higher qualities' details (q 1-2, near level): black arch lips round the wheels, the doors' shut lines, chrome handles,
    // a black trim under the side windows
    const details = () => {
        const side = (z) => halfW(z) + 0.004, TRIM = [18, 18, 20], CHR = [210, 210, 214];
        for (const sg of [1, -1]) {
            const n = [sg, 0, 0];
            for (const a of [axF, axR]) {                       // the arch lips
                const R = S.r + 0.09, N = q > 1 ? 14 : 9;
                for (let i = 0; i < N; i++) {
                    const t0 = -0.08 + (i / N) * 3.3, t1 = -0.08 + ((i + 1) / N) * 3.3;
                    const P = (t, r) => { const z = a + Math.cos(t) * r; return [sg * (side(z) + 0.006), S.r + Math.sin(t) * r * 0.92, z]; };
                    face3(b, [P(t0, R), P(t1, R), P(t1, R + 0.05), P(t0, R + 0.05)], n, TRIM, 200, 3);
                }
            }
            if (S.bus) continue;
            const bpil = (S.zf + S.zr) / 2 + (style === 'van' ? 0.25 : 0);
            const seams = style === 'van' ? [S.zf + 0.04, bpil] : S.bed ? [S.zf + 0.04, bpil, S.zr + 0.04] : [S.zf + 0.04, bpil, S.zr - 0.02];
            for (const z of seams) {                            // shut lines, sill to belt
                const x = sg * (side(z) + 0.007), y0 = bottom(z) + 0.05, y1 = S.belt - 0.01;
                face3(b, [[x, y0, z - 0.006], [x, y0, z + 0.006], [x, y1, z + 0.006], [x, y1, z - 0.006]], n, TRIM, 170, 3);
            }
            for (let k = 0; k < seams.length - 1; k++) {        // a handle near each door's back edge
                const z = seams[k + 1] - 0.2, x = sg * (side(z) + 0.012), y = S.belt - 0.09;
                face3(b, [[x, y - 0.015, z - 0.07], [x, y - 0.015, z + 0.07], [x, y + 0.015, z + 0.07], [x, y + 0.015, z - 0.07]], n, CHR, 240, 2);
            }
            const z0 = S.zr + 0.02, z1 = S.zf - 0.02, M = 8;    // the window line's trim
            for (let i = 0; i < M; i++) {
                const za = z0 + (z1 - z0) * i / M, zb = z0 + (z1 - z0) * (i + 1) / M;
                face3(b, [[sg * (side(za) + 0.003), S.belt - 0.005, za], [sg * (side(zb) + 0.003), S.belt - 0.005, zb], [sg * (side(zb) - 0.012), S.belt + 0.035, zb], [sg * (side(za) - 0.012), S.belt + 0.035, za]], [sg, 0.5, 0], TRIM, 210, 3);
            }
        }
    };
    for (const sideSign of [1, -1]) {
        for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR - 1; j++) {
            const pt = part(i, j), col = pt === 3 ? DARK : PAINT, ao = seg[j] <= 1 ? 120 : seg[j] === 2 ? 200 : 245;
            const idx = [];
            for (const [ii, jj] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
                const p = P[ii][jj], n = nrm[ii][jj];
                let u = ii / NS, w = jj / NR, r = col[0]; const z = zs[ii];
                if (pt === 18) {                 // up from the glass's bottom, down from its top; along: to the back edge and the pillar
                    const G = sideGlass(S), dz = Math.min(z - G.zb, Math.abs(z - G.pillar) - 0.032);
                    u = p[1] - glassBot(S, z); w = glassTop(S, z) - p[1]; r = Math.round(Math.max(0, Math.min(1, dz * 2 + 0.5)) * 255);
                } else if (pt === 19) {          // along: to the nearer end; across: from the roof's edge
                    const front = (zs[i] + zs[i + 1]) / 2 > S.zf;
                    u = front ? Math.min(S.zh - 0.055 - z, z - S.zf - 0.03) : Math.min(S.zr - 0.045 - z, z - S.zt - 0.055);
                    w = P[ii][6 * (SUB + 1)][0] - 0.056 - p[0];
                }
                idx.push(b.v(p[0] * sideSign, p[1], z, n[0] * sideSign, n[1], n[2], u, w, r, col[1], col[2], ao, 0, pt, 0, 0));
            }
            if (sideSign > 0) b.quad(idx[0], idx[3], idx[2], idx[1]); else b.quad(idx[0], idx[1], idx[2], idx[3]);
        }
    }
    // closing the nose and the tail: a fan from each end ring
    for (const [i, dir] of [[NS - 1, 1], [0, -1]]) {
        const c = P[i], z = zs[i] + dir * 0.02;
        const cy = (c[0][1] + c[NR - 1][1]) / 2;
        const ci = b.v(0, cy, z, 0, 0, dir, 0, 0, 255, 255, 255, 230, 0, 0, 0, 0);
        for (const sg of [1, -1]) for (let j = 0; j < NR - 1; j++) {
            const a = b.v(c[j][0] * sg, c[j][1], zs[i], 0, 0, dir, 0, 0, 255, 255, 255, 230, 0, 0, 0, 0);
            const d = b.v(c[j + 1][0] * sg, c[j + 1][1], zs[i], 0, 0, dir, 0, 0, 255, 255, 255, 230, 0, 0, 0, 0);
            b.tri(ci, a, d);
        }
    }
    // bumpers (dark plastic bands), lights, grille, plates: just in front of the end caps
    const fz = half + 0.022, rz = -half - 0.022;
    const plate = (z, dir, y) => quadZ(b, -0.26, 0.26, y, y + 0.12, z + dir * 0.012, dir, [235, 232, 220], 7);
    shapeZ(b, [[-W2 * 0.8, 0.29], [W2 * 0.8, 0.29], [W2 * 0.76, 0.43], [-W2 * 0.76, 0.43]], fz, 1, DARK, 3);
    shapeZ(b, [[-W2 * 0.8, 0.3], [W2 * 0.8, 0.3], [W2 * 0.77, 0.45], [-W2 * 0.77, 0.45]], rz, -1, DARK, 3);
    const hy = Math.max(0.42, top(half) - 0.19), ty = Math.max(0.46, top(-half) - 0.19), bright = [185, 188, 194];   // (below the end caps' top edge)
    for (const s of [1, -1]) {                   // (0.19.0) shaped lamps: swept back head lamps in a bright surround, rounded tail lamps
        const H = (S.ev ? [[W2 * 0.5, hy + 0.06], [W2 * 0.74, hy + 0.04], [W2 * 0.86, hy + 0.08], [W2 * 0.84, hy + 0.12], [W2 * 0.7, hy + 0.125], [W2 * 0.52, hy + 0.1]] : [[W2 * 0.4, hy + 0.01], [W2 * 0.7, hy - 0.005], [W2 * 0.8, hy + 0.045], [W2 * 0.785, hy + 0.115], [W2 * 0.68, hy + 0.14], [W2 * 0.43, hy + 0.105]]).map((p) => [p[0] * s * 0.95, p[1]]);   // (0.39.0: the Tesla's slim swept lamps)
        shapeZ(b, grow(H, 1.14), fz + 0.002, 1, bright, 2); shapeZ(b, H, fz + 0.006, 1, [255, 255, 255], 4);
        const T = [[W2 * 0.52, ty + 0.015], [W2 * 0.8, ty], [W2 * 0.85, ty + 0.055], [W2 * 0.82, ty + 0.15], [W2 * 0.66, ty + 0.145], [W2 * 0.5, ty + 0.09]].map((p) => [p[0] * s * 0.93, p[1]]);
        shapeZ(b, grow(T, 1.12), rz - 0.002, -1, DARK, 3); shapeZ(b, T, rz - 0.006, -1, [255, 255, 255], 5);
    }
    const GR = [[-W2 * 0.34, hy + 0.1], [-W2 * 0.27, hy - 0.04], [W2 * 0.27, hy - 0.04], [W2 * 0.34, hy + 0.1]];
    if (S.ev) {                                  // (0.39.0) the Tesla: no grille, a slim intake low down; a dark glass roof
        const IN = [[-W2 * 0.42, 0.33], [W2 * 0.42, 0.33], [W2 * 0.38, 0.4], [-W2 * 0.38, 0.4]];
        shapeZ(b, IN, fz + 0.005, 1, [18, 19, 21], 3);
        if (lod < 2) for (let k = 0; k < 4; k++) { const z0 = S.zr + 0.18 + (S.zf - S.zr - 0.36) * k / 4, z1 = S.zr + 0.18 + (S.zf - S.zr - 0.36) * (k + 1) / 4; quadY(b, -W2 * 0.58, W2 * 0.58, z0, z1, roofLine(S, (z0 + z1) / 2) + 0.008, [14, 16, 20], 1); }
    } else { shapeZ(b, grow(GR, 1.08), fz + 0.001, 1, bright, 2); shapeZ(b, GR, fz + 0.005, 1, [20, 22, 24], 3); }
    if (lod < 2 && !S.ev) for (let k = 0; k < 3; k++) quadZ(b, -W2 * 0.27, W2 * 0.27, hy - 0.01 + k * 0.035, hy - 0.002 + k * 0.035, fz + 0.009, 1, [110, 112, 118], 2);
    if (S.H - S.belt > 0.8 && !S.bus && !S.bed && lod < 2) for (const s of [1, -1]) {          // (the van: its two rear doors' windows)
        const y0 = S.belt + 0.09, y1 = roofLine(S, -half) - 0.07, P = [[0.05, y0 + 0.03], [0.08, y0], [W2 * 0.64, y0], [W2 * 0.68, y0 + 0.04], [W2 * 0.64, y1 - 0.03], [W2 * 0.59, y1], [0.08, y1], [0.05, y1 - 0.03]].map((p) => [p[0] * s, p[1]]);
        shapeZ(b, grow(P, 1.08), rz - 0.003, -1, [16, 16, 18], 3); shapeZ(b, P, rz - 0.007, -1, [34, 34, 36], 1);
    }
    if (S.bed) for (const sg of [1, -1]) boxPart(b, sg * (W2 - 0.06), S.deck + 0.04, (S.zt - half) / 2, 0.035, 0.035, (half + S.zt) / 2 - 0.15, 2);   // the bed's rails
    if (S.bus && lod < 2) {                      // the bus: its route sign over the windscreen, a door on the right
        quadZ(b, -W2 * 0.7, W2 * 0.7, S.H - 0.42, S.H - 0.14, half + 0.025, 1, [30, 30, 32], 3);
        quadZ(b, -W2 * 0.55, W2 * 0.2, S.H - 0.36, S.H - 0.2, half + 0.03, 1, [255, 255, 255], 4);
        for (const dz of [half - 1.25, -0.6]) { const x = -W2 - 0.006; b.quad(b.v(x, 0.35, dz - 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, 0.35, dz + 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, S.H - 0.35, dz + 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, S.H - 0.35, dz - 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0)); }
    }
    if (S.bus) {                                 // (0.18.0, seen from behind as he drives it) the roof: the air conditioning, hatches, rails
        quadY(b, -W2 * 0.62, W2 * 0.62, -2.9, -0.5, S.H + 0.2, [205, 207, 210], 3);
        boxPart(b, 0, S.H + 0.08, -1.7, W2 * 0.62, 0.11, 1.2, 3);
        if (lod < 2) { for (const z of [1.2, 3.4, -4.3]) boxPart(b, 0, S.H + 0.015, z, 0.36, 0.025, 0.36, 3); for (const sg of [1, -1]) boxPart(b, sg * (W2 - 0.42), S.H + 0.015, 0, 0.02, 0.02, 4.9, 2); }
    }
    if (S.sign) {                                // the taxi's roof sign: a dark rack, a white box across the roof
        const bz = (S.zf + S.zr) / 2 + 0.12, by = S.H + 0.02;
        boxPart(b, 0, by, bz, 0.5, 0.02, 0.16, 3);
        boxPart(b, 0, by + 0.11, bz, 0.42, 0.09, 0.07, 4);
    }
    if (S.bar) {                                 // the light bar: a dark base, two lenses (part 8: red on the left, blue on the right)
        const bz = (S.zf + S.zr) / 2 + 0.1, by = S.H + 0.035;
        boxPart(b, 0, by, bz, 0.56, 0.035, 0.13, 3);
        if (lod < 2) for (const sg of [1, -1]) boxPart(b, sg * 0.29, by + 0.06, bz, 0.25, 0.035, 0.11, 8);
    }
    if (lod) { for (const az of [axF, axR]) for (const sg of [1, -1]) wheel(b, sg * (W2 - 0.12), S.r, az, S.r, sg, lod === 2 ? 6 : [8, 12, 16][q], lod, q > 0); return b; }
    if (q) details();
    plate(fz, 1, 0.3); plate(rz, -1, 0.46);
    // the interior: a dark cabin shape seen through the glass
    const iz0 = S.zr + 0.1, iz1 = S.zf - 0.05, iw = W2 - 0.18, iy0 = S.belt - 0.15, iy1 = S.belt + 0.45;
    quadY(b, -iw, iw, iz0, iz1, iy0 + 0.25, [40, 38, 36], 6);
    for (const zz of [iz1 - 0.45, (iz0 + iz1) / 2 - 0.2]) quadZ(b, -iw, iw, iy0, iy1, zz, -1, [52, 48, 44], 6);   // seat backs
    // mirrors
    for (const sg of [1, -1]) {                  // (0.19.0) rounded mirrors on stalks, their glass facing back
        const x = sg * (W2 + 0.085), y = S.belt + 0.13, z = S.zh - 0.34;
        pod(b, x, y, z, 0.095, 0.068, 0.062, [255, 255, 255], 0, 10);
        shapeZ(b, [[x - 0.075, y - 0.042], [x + 0.075, y - 0.042], [x + 0.08, y + 0.038], [x - 0.08, y + 0.042]], z - 0.063, -1, [200, 205, 212], 2);
        boxPart(b, sg * (W2 - 0.005), y - 0.055, z + 0.01, 0.05, 0.016, 0.026, 3);
    }
    // wheels: a tyre and an alloy rim on each corner (the driven car's turn and steer: buildWheel)
    if (!noWheels) for (const az of [axF, axR]) for (const sg of [1, -1]) wheel(b, sg * (W2 - 0.12), S.r, az, S.r, sg, [12, 24, 32][q], 0, q > 0);
    return b;
}
// a flat polygon [x, y] at z facing dir (a fan from its middle)
function shapeZ(b, P, z, dir, col, pt) {
    let mx = 0, my = 0; for (const p of P) { mx += p[0] / P.length; my += p[1] / P.length; }
    const c = b.v(mx, my, z, 0, 0, dir, 0.5, 0.5, col[0], col[1], col[2], 245, 0, pt, 0, 0);
    const I = P.map((p) => b.v(p[0], p[1], z, 0, 0, dir, 0, 0, col[0], col[1], col[2], 235, 0, pt, 0, 0));
    for (let i = 0; i < P.length; i++) b.tri(c, I[i], I[(i + 1) % P.length]);
}
function grow(P, k) { let mx = 0, my = 0; for (const p of P) { mx += p[0] / P.length; my += p[1] / P.length; } return P.map((p) => [mx + (p[0] - mx) * k, my + (p[1] - my) * (1 + (k - 1) * 1.8)]); }
// a rounded block (a superellipsoid) with half sizes a, b, c round (x, y, z)
export function pod(b, x, y, z, a, h, c, col, pt, n, ao) {
    const M = Math.max(4, n >> 1), e = 0.6, pw = (v) => Math.sign(v) * Math.abs(v) ** e, I = [];
    for (let j = 0; j <= M; j++) {
        const t = -Math.PI / 2 + Math.PI * j / M, ct = Math.cos(t), st = Math.sin(t), row = [];
        for (let k = 0; k <= n; k++) {
            const p = k / n * 6.2832, cp = Math.cos(p), sp = Math.sin(p);
            const px = pw(ct) * pw(cp), py = pw(st), pz = pw(ct) * pw(sp), nx = Math.sign(px) * Math.abs(px) ** 2 / a, ny = Math.sign(py) * Math.abs(py) ** 2 / h, nz = Math.sign(pz) * Math.abs(pz) ** 2 / c, l = Math.hypot(nx, ny, nz) || 1;
            row.push(b.v(x + px * a, y + py * h, z + pz * c, nx / l, ny / l, nz / l, 0, 0, col[0], col[1], col[2], ao || 235, 0, pt, 0, 0));
        }
        I.push(row);
    }
    for (let j = 0; j < M; j++) for (let k = 0; k < n; k++) b.quad(I[j][k], I[j + 1][k], I[j + 1][k + 1], I[j][k + 1]);
}
// one wheel around its own axle (x), its outer side +x: the driven car's four wheels are drawn from it, each turned
export function buildWheel(style, q) { const S = STYLES[style], b = new Builder(2048); wheel(b, 0, 0, 0, S.r, 1, [12, 24, 32][q || 0], 0, q > 0); return b; }
function quadZ(b, x0, x1, y0, y1, z, dir, col, pt) {        // a quad facing +z (dir 1) or -z
    const i0 = b.v(x0, y0, z, 0, 0, dir, 0, 0, col[0], col[1], col[2], 240, 0, pt, 0, 0), i1 = b.v(x1, y0, z, 0, 0, dir, 1, 0, col[0], col[1], col[2], 240, 0, pt, 0, 0);
    const i2 = b.v(x1, y1, z, 0, 0, dir, 1, 1, col[0], col[1], col[2], 240, 0, pt, 0, 0), i3 = b.v(x0, y1, z, 0, 0, dir, 0, 1, col[0], col[1], col[2], 240, 0, pt, 0, 0);
    if (dir > 0) b.quad(i0, i1, i2, i3); else b.quad(i0, i3, i2, i1);
}
function quadY(b, x0, x1, z0, z1, y, col, pt) {
    const i0 = b.v(x0, y, z0, 0, 1, 0, 0, 0, col[0], col[1], col[2], 200, 0, pt, 0, 0), i1 = b.v(x1, y, z0, 0, 1, 0, 1, 0, col[0], col[1], col[2], 200, 0, pt, 0, 0);
    const i2 = b.v(x1, y, z1, 0, 1, 0, 1, 1, col[0], col[1], col[2], 200, 0, pt, 0, 0), i3 = b.v(x0, y, z1, 0, 1, 0, 0, 1, col[0], col[1], col[2], 200, 0, pt, 0, 0);
    b.quad(i0, i3, i2, i1);
}
function boxPart(b, cx, cy, cz, hx, hy, hz, pt) {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of F) {
        const ux = ny !== 0 ? 1 : nz !== 0 ? 1 : 0, uy = 0, uz = nx !== 0 ? 1 : 0;
        const vx = 0, vy = ny === 0 ? 1 : 0, vz = ny !== 0 ? 1 : 0;
        const c = [cx + nx * hx, cy + ny * hy, cz + nz * hz], su = ux * hx + uz * hz, sv = vy * hy + vz * hz;
        const p = (a, d) => b.v(c[0] + ux * a * su, c[1] + vy * d * sv, c[2] + uz * a * su + vz * d * sv, nx, ny, nz, 0, 0, 255, 255, 255, 230, 0, pt, 0, 0);
        const i0 = p(-1, -1), i1 = p(1, -1), i2 = p(1, 1), i3 = p(-1, 1);
        b.quad(i0, i1, i2, i3);
    }
}
// a wheel (0.8.0): a rounded rubber tyre (tread, shoulders, a sidewall that bulges a little), a recessed alloy rim with a
// polished lip, five spokes over a dark barrel, a centre cap; the inner side a dark disc. sg: the side its face is on (+1: +x).
// Every face is wound from its intended normal, so both sides show. lod 1-2: tread, sidewall, a flat rim.
function face3(b, P, n, col, ao, pt) {               // a triangle or a quad (P: 3 or 4 points) facing n
    const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
    const flip = cx * n[0] + cy * n[1] + cz * n[2] < 0;
    const id = P.map((p, k) => b.v(p[0], p[1], p[2], (p[3] !== undefined ? p[3] : n[0]), (p[4] !== undefined ? p[4] : n[1]), (p[5] !== undefined ? p[5] : n[2]), 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0));
    if (P.length === 3) { if (flip) b.tri(id[0], id[2], id[1]); else b.tri(id[0], id[1], id[2]); }
    else if (flip) b.quad(id[0], id[3], id[2], id[1]); else b.quad(id[0], id[1], id[2], id[3]);
}
export function carWheel(b, x, y, z, r, sg, n, lod, WQ) { wheel(b, x, y, z, r, sg, n, lod, WQ); }
function wheel(b, x, y, z, r, sg, n, lod, WQ) {             // WQ: the higher qualities (shoulders, the rim's barrel)
    const tw = 0.2, RUB = [24, 24, 26], DARKR = [14, 14, 15], RIM = [205, 206, 210], BARREL = [40, 40, 44];
    const xo = x + sg * tw / 2, xi = x - sg * tw / 2, rr = r * 0.66, sh = !lod && WQ ? 0.025 : 0;   // (0.75.0: no shoulder drawn = the tread goes right to the sidewall: there was a slot round every tyre)
    const C = new Array(n + 1), S = new Array(n + 1);
    for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; C[i] = Math.cos(a); S[i] = Math.sin(a); }
    const at = (rad, xx, i) => [xx, y + S[i] * rad, z + C[i] * rad];
    for (let i = 0; i < n; i++) {
        const j = i + 1;
        // the tread (between the shoulders), with its round normals
        const T = (xx, i2) => { const p = at(r, xx, i2); p.push(0, S[i2], C[i2]); return p; };
        face3(b, [T(xo - sg * sh, i), T(xo - sg * sh, j), T(xi + sg * sh, j), T(xi + sg * sh, i)], [0, S[i] + S[j], C[i] + C[j]], RUB, 200, 3);
        // the shoulders: from the tread round onto the sidewalls (the higher qualities, near)
        if (!lod && WQ) for (const [x0, x1, s0] of [[xo - sg * sh, xo, sg], [xi + sg * sh, xi, -sg]]) {
            const A = (xx, rad, i2, k) => { const p = at(rad, xx, i2); p.push(s0 * 0.7 * k, S[i2] * (1 - 0.3 * k), C[i2] * (1 - 0.3 * k)); return p; };
            face3(b, [A(x0, r, i, 0), A(x0, r, j, 0), A(x1, r - sh, j, 1), A(x1, r - sh, i, 1)], [s0, S[i], C[i]], RUB, 200, 3);
        }
        // the outer sidewall: a slight bulge between the shoulder and the rim
        const rm = (r - sh + rr) / 2, bx = xo + sg * 0.01;
        if (lod) face3(b, [at(r, xo, i), at(r, xo, j), at(rr, xo, j), at(rr, xo, i)], [sg, 0, 0], RUB, 205, 3);
        else {
            face3(b, [at(r - sh, xo, i), at(r - sh, xo, j), at(rm, bx, j), at(rm, bx, i)], [sg, 0, 0], RUB, 205, 3);
            face3(b, [at(rm, bx, i), at(rm, bx, j), at(rr, xo, j), at(rr, xo, i)], [sg, 0, 0], RUB, 205, 3);
        }
        // the inner side: a dark disc (near only)
        if (!lod) face3(b, [[xi, y, z], at(r - sh, xi, i), at(r - sh, xi, j)], [-sg, 0, 0], DARKR, 150, 3);
        if (lod) { face3(b, [[xo, y, z], at(rr, xo, i), at(rr, xo, j)], [sg, 0, 0], RIM, 230, i % 3 === 0 ? 2 : 3); continue; }
        // the rim: a polished lip, then recessed (the barrel dark behind the spokes), the spokes and a cap in front
        const lip = rr * 0.9, back = xo - sg * 0.045, front = xo - sg * 0.012;
        face3(b, [at(rr, xo, i), at(rr, xo, j), at(lip, front, j), at(lip, front, i)], [sg, 0, 0], RIM, 240, 2);
        if (WQ) face3(b, [at(lip, front, i), at(lip, front, j), at(lip, back, j), at(lip, back, i)], [0, -S[i], -C[i]], BARREL, 140, 3);
        face3(b, [[back, y, z], at(lip, back, i), at(lip, back, j)], [sg, 0, 0], BARREL, 120, 3);
    }
    if (lod) return;
    // five spokes: a tapered bar from the hub to the lip each, raised to the front; the cap
    for (let k = 0; k < 5; k++) {
        const a = k / 5 * 6.2832 + 0.3, ca = Math.cos(a), sa = Math.sin(a), pa = -sa, pc = ca;     // along (sa, ca) in (y, z); across (pa, pc)
        const r0 = rr * 0.18, r1 = rr * 0.9, w0 = rr * 0.13, w1 = rr * 0.075, fx = xo - sg * 0.008, bx = xo - sg * 0.04;
        const Q = (rad, w, xx) => [xx, y + sa * rad + pa * w, z + ca * rad + pc * w];
        face3(b, [Q(r0, -w0, fx), Q(r0, w0, fx), Q(r1, w1, fx), Q(r1, -w1, fx)], [sg, 0, 0], RIM, 245, 2);
        face3(b, [Q(r0, w0, fx), Q(r0, w0, bx), Q(r1, w1, bx), Q(r1, w1, fx)], [0, pa, pc], RIM, 190, 2);
        face3(b, [Q(r0, -w0, fx), Q(r1, -w1, fx), Q(r1, -w1, bx), Q(r0, -w0, bx)], [0, -pa, -pc], RIM, 190, 2);
    }
    const cr = rr * 0.22, cn = 10, cx0 = xo - sg * 0.002;
    for (let i = 0; i < cn; i++) {
        const a0 = i / cn * 6.2832, a1 = (i + 1) / cn * 6.2832;
        face3(b, [[cx0 + sg * 0.01, y, z], [cx0, y + Math.sin(a0) * cr, z + Math.cos(a0) * cr], [cx0, y + Math.sin(a1) * cr, z + Math.cos(a1) * cr]], [sg, 0, 0], RIM, 250, 2);
    }
}
// paint colours seen on Moroccan streets (screen gamma 0..1): white, silver, grey, black, dark blue, red, beige, green
export const PAINTS = [[0.92, 0.92, 0.9], [0.93, 0.93, 0.92], [0.7, 0.71, 0.72], [0.45, 0.46, 0.48], [0.06, 0.06, 0.07], [0.12, 0.2, 0.36],
    [0.55, 0.08, 0.07], [0.78, 0.72, 0.6], [0.2, 0.3, 0.24], [0.88, 0.88, 0.86]];
// (0.16.30, owner) the Citroën C3s in the city: a body colour and an accent (the 4th number: roof, mirrors, fog lamps' rings;
// CAR_FS accents 0 red, 1 black, 2 cyan, 3 white, 4 orange, 5 yellow, 6 blue, 7 grey): white + red, white + black, white + cyan,
// grey + black, all black, black + white
export const C3_VARS = [[0.93, 0.93, 0.92, 0], [0.93, 0.93, 0.92, 1], [0.93, 0.93, 0.92, 2], [0.42, 0.43, 0.45, 1], [0.07, 0.07, 0.08, 1], [0.07, 0.07, 0.08, 3]];
export const ACCENTS = 8;
export const TAXI = [0.4, 0.71, 0.83];           // Tangier's petit taxis: light blue (a yellow band: the taxi style)
export const BUS = [0.18, 0.44, 0.38];           // the city buses (a fictional green livery)
export const POLICE = [0.94, 0.94, 0.93];        // the police livery's white (the blue lower body is in CAR_FS)

// ---------------------------------------------------------------- the driver's door (0.8.0, owner: "he sits outside; he should
// open the door, get inside and then sit"). The body keeps its door shut; while he gets in or out a door leaf swings open on
// its hinge and the doorway behind it is drawn dark. Both on the driver's side (+x). The leaf in its hinge's frame: the hinge
// at the origin, the leaf back along -z, its outer face +x; the doorway in the car's frame.
// side: +1 the driver's own door on the left; -1 (the bus, 0.18.0) the front door on the right, the driver's seat across from it.
// sx, sz: the driver's seat
const DOORD = Object.create(null);                   // (0.47.0: doorDims per style, made once: it was a new object several times a frame while getting in / out)
export function doorDims(style) { const c = DOORD[style]; if (c !== undefined) return c; const d = doorDims0(style); if (d) DOORD[style] = d; return d; }   // (0.47.0: the same object every call: read only)
function doorDims0(style) {
    const S = STYLES[style]; if (!S) return null;
    const half = S.L / 2, W2 = S.W / 2;
    if (S.bus) return { side: -1, hz: half - 0.7, bz: half - 1.8, hx: W2 + 0.01, belt: S.belt, top: S.H - 0.37, bot: 0.35, W2, sx: W2 - 0.55, sz: half - 1.05 };
    if (S.truck) return { side: 1, hz: half - 0.24, bz: half - S.cab + 0.44, hx: W2 + 0.012, belt: S.belt, top: S.cabH - 0.36, bot: 0.92, W2, sx: W2 - 0.58, sz: half - 1.12 };
    const bz = (S.zf + S.zr) / 2 + (style === 'van' ? 0.25 : 0), hz = S.zf + 0.04;
    return { side: 1, hz, bz, hx: W2 + 0.004, belt: S.belt, top: S.H - 0.09 - (style === 'van' ? 0.05 : 0), bot: 0.33, W2, sx: W2 - 0.5, sz: bz + 0.05 };
}
export function buildDoor(style, DO) {   // (0.65.0 DO: another of its doors, src/sim/seats.js)
    const b = new Builder(256), D = DO || doorDims(style); if (!D) return b;
    const L = D.hz - D.bz, y0 = D.bot, y1 = D.belt, y2 = D.top, t = 0.06, PAINT = [255, 255, 255], TRIM = [44, 40, 38], DARK = [20, 20, 22];
    const sg = D.side, out = [sg, 0, 0], inn = [-sg, 0, 0];
    const face = (bb, P, n, col, ao, pt) => face3(bb, sg > 0 ? P : P.map(p => [-p[0], p[1], p[2]]), n, col, ao, pt);   // (a door on the right: mirrored)
    face(b, [[0, y0, -L], [0, y0, 0], [0, y1, 0], [0, y1, -L]], out, PAINT, 240, 0);                       // the outer skin
    face(b, [[-t, y0, -L], [-t, y0, 0], [-t, y1, 0], [-t, y1, -L]], inn, TRIM, 170, 3);                    // the trim inside
    face(b, [[0, y1, -L], [0, y1, 0], [-t, y1, 0], [-t, y1, -L]], [0, 1, 0], PAINT, 220, 0);              // its top
    face(b, [[0, y0, -L], [0, y1, -L], [-t, y1, -L], [-t, y0, -L]], [0, 0, -1], PAINT, 200, 0);            // its back edge
    face(b, [[0, y0, -L], [0, y0, 0], [-t, y0, 0], [-t, y0, -L]], [0, -1, 0], DARK, 120, 3);               // its bottom
    const S = STYLES[style];
    if (!S.bus && !S.truck && !S.c3) {           // (0.19.0) the glass in the body's own outline, a seal along its top
        const N = 8, top = (k) => Math.max(y1 + 0.03, glassTop(S, D.hz - L + L * k / N));
        for (let k = 0; k < N; k++) {
            const za = -L + 0.025 + (L - 0.03) * k / N, zb = -L + 0.025 + (L - 0.03) * (k + 1) / N, ta = top(k), tb = top(k + 1);
            face(b, [[-0.015, y1, za], [-0.015, y1, zb], [-0.015, tb, zb], [-0.015, ta, za]], out, DARK, 230, 1);
            face(b, [[-0.016, y1, za], [-0.016, y1, zb], [-0.016, tb, zb], [-0.016, ta, za]], inn, DARK, 230, 1);
            face(b, [[-0.006, ta, za], [-0.006, tb, zb], [-0.006, tb + 0.03, zb], [-0.006, ta + 0.03, za]], out, [18, 18, 20], 220, 3);
        }
        face(b, [[-0.006, y1, -L], [-0.006, y1, -L + 0.03], [-0.006, top(0) + 0.03, -L + 0.03], [-0.006, top(0) + 0.03, -L]], out, [18, 18, 20], 220, 3);
        face(b, [[0.012, y1 - 0.1, -L + 0.12], [0.012, y1 - 0.1, -L + 0.27], [0.012, y1 - 0.07, -L + 0.27], [0.012, y1 - 0.07, -L + 0.12]], out, [210, 210, 214], 240, 2);   // the handle
        return b;
    }
    face(b, [[-0.015, y1, -L], [-0.015, y1, 0], [-0.015, y2, -0.06], [-0.015, y2, -L + 0.03]], out, DARK, 230, 1);   // the glass
    face(b, [[-0.016, y1, -L], [-0.016, y1, 0], [-0.016, y2, -0.06], [-0.016, y2, -L + 0.03]], inn, DARK, 230, 1);
    face(b, [[0, y1, -L], [0, y2, -L + 0.03], [-0.035, y2, -L + 0.03], [-0.035, y1, -L]], [0, 0, -1], TRIM, 200, 3);   // the frame
    face(b, [[0, y2, -L + 0.03], [0, y2, -0.06], [-0.035, y2, -0.06], [-0.035, y2, -L + 0.03]], [0, 1, 0], TRIM, 200, 3);
    face(b, [[0.012, y1 - 0.1, -L + 0.12], [0.012, y1 - 0.1, -L + 0.27], [0.012, y1 - 0.07, -L + 0.27], [0.012, y1 - 0.07, -L + 0.12]], out, [210, 210, 214], 240, 2);   // the handle
    return b;
}
export function buildDoorway(style, DO) {
    const b = new Builder(64), D = DO || doorDims(style); if (!D) return b;
    const x = (D.hx + 0.006) * D.side, z0 = D.bz + 0.02, z1 = D.hz - 0.01, c = [30, 26, 24];   // (the cabin's dim inside)
    face3(b, [[x, D.bot + 0.02, z0], [x, D.bot + 0.02, z1], [x, D.belt - 0.005, z1], [x, D.belt - 0.005, z0]], [D.side, 0, 0], c, 90, 3);
    return b;
}
