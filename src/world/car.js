// Cars shaped in code (DESIGN.md 11b: no boxy shapes): a body lofted through cross-sections along its length, from a
// side profile and a plan, with wheel arches, glass (windscreen, side and rear windows, pillars), an interior seen
// through the glass, lights, plates, mirrors, and wheels with tyres and alloy rims. Original designs, no brands.
// Parts (a_mat.y, src/engine/shaders.js CAR_FS): 0 paint, 1 glass, 2 chrome, 3 rubber / plastic, 4 head, 5 tail,
// 6 interior, 7 plate. Local frame: x right, y up, z forward; the instance gives position + heading and the paint.
import { Builder } from '../engine/gl.js';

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
// the police saloon (fictional livery: white, a dark blue lower body, a light bar on the roof): the saloon's body
STYLES.police = Object.assign({}, STYLES.sedan, { bar: true });

function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

export function buildCar(style, lod, noWheels) {   // lod 0 near (~1.4k triangles), 1 middle (~0.4k), 2 far (~0.2k); noWheels: the driven car's body
    const S = STYLES[style], b = new Builder(4000);
    const L = S.L, half = L / 2, W2 = S.W / 2;
    // stations along z (rear -> front), denser near the ends and the glass edges
    const zs = [];
    const NST = S.bus ? (lod === 2 ? 6 : lod ? 16 : 72) : lod === 2 ? 5 : lod ? 9 : 26;
    for (let i = 0; i <= NST; i++) { const t = i / NST; zs.push(-half + L * (S.bus ? t : 0.5 - 0.5 * Math.cos(t * Math.PI))); }   // (the bus: even, for its pillars)
    const axF = S.wb / 2 - 0.05 + (style === 'van' ? 0.1 : 0), axR = -S.wb / 2 - 0.05;
    const top = (z) => {                         // the roof line / hood / deck height at z
        if (z > S.zh) return S.hood - 0.22 * smoothstep(S.zh, half, z) ** 1.6;           // bonnet, rounding down to the nose
        if (z > S.zf) return S.hood + (S.H - S.hood) * smoothstep(S.zh, S.zf, z);        // windscreen
        if (z > S.zr) return S.H - 0.02 * Math.abs((z - (S.zf + S.zr) / 2) / (S.zf - S.zr));
        if (S.bed) return z > S.zt ? S.H + (S.deck - S.H) * smoothstep(S.zr, S.zt, z) : S.deck;             // the cab's back, the bed
        if (z > S.zt) return S.H + (S.deck - S.H) * smoothstep(S.zr, S.zt, z);           // rear window
        return S.deck - 0.25 * smoothstep(S.zt, -half, z) ** 1.5;                        // boot, down to the tail
    };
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
    const NS = zs.length, NR = 9;
    const P = []; for (const z of zs) P.push(ring(z));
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
    const part = (i, j) => {                    // what a quad between stations i, i+1 and ring points j, j+1 is
        const zm = (zs[i] + zs[i + 1]) / 2;
        if (j <= 1) return 3;                    // the underside and the sills: dark
        if (S.bed && j >= 5 && zm < S.zt) return 3;                                          // the bed's cover (dark)
        if (S.bus && j === 5 && glassZone(zm)) {                                                // the bus: windows between pillars every 1.32 m
            if (lod === 2) return 1;
            return Math.floor((zs[i + 1] - S.zr) / 1.32) !== Math.floor((zs[i] - S.zr) / 1.32) || zm > S.zf - 0.45 ? 3 : 1;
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
    for (const sideSign of [1, -1]) {
        for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR - 1; j++) {
            const pt = part(i, j), col = pt === 3 ? DARK : PAINT, ao = j <= 1 ? 120 : j === 2 ? 200 : 245;
            const idx = [];
            for (const [ii, jj] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
                const p = P[ii][jj], n = nrm[ii][jj];
                idx.push(b.v(p[0] * sideSign, p[1], zs[ii], n[0] * sideSign, n[1], n[2], ii / NS, jj / NR, col[0], col[1], col[2], ao, 0, pt, 0, 0));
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
    // bumpers (dark plastic bands), lights, grille, plates
    const fz = half + 0.005, rz = -half - 0.005;
    const plate = (z, dir, y) => quadZ(b, -0.26, 0.26, y, y + 0.12, z + dir * 0.012, dir, [235, 232, 220], 7);
    quadZ(b, -W2 * 0.8, W2 * 0.8, 0.28, 0.42, fz + 0.01, 1, DARK, 3); quadZ(b, -W2 * 0.8, W2 * 0.8, 0.3, 0.44, rz - 0.01, -1, DARK, 3);
    const hy = S.hood - 0.2;
    quadZ(b, -W2 * 0.78, -W2 * 0.42, hy, hy + 0.13, fz - 0.02, 1, [255, 255, 255], 4); quadZ(b, W2 * 0.42, W2 * 0.78, hy, hy + 0.13, fz - 0.02, 1, [255, 255, 255], 4);
    quadZ(b, -W2 * 0.36, W2 * 0.36, hy - 0.05, hy + 0.1, fz - 0.015, 1, [26, 28, 30], 3);
    const ty = S.deck - 0.28;
    quadZ(b, -W2 * 0.86, -W2 * 0.5, ty, ty + 0.14, rz + 0.02, -1, [255, 255, 255], 5); quadZ(b, W2 * 0.5, W2 * 0.86, ty, ty + 0.14, rz + 0.02, -1, [255, 255, 255], 5);
    if (S.bed) for (const sg of [1, -1]) boxPart(b, sg * (W2 - 0.06), S.deck + 0.04, (S.zt - half) / 2, 0.035, 0.035, (half + S.zt) / 2 - 0.15, 2);   // the bed's rails
    if (S.bus && lod < 2) {                      // the bus: its route sign over the windscreen, a door on the right
        quadZ(b, -W2 * 0.7, W2 * 0.7, S.H - 0.42, S.H - 0.14, half + 0.012, 1, [30, 30, 32], 3);
        quadZ(b, -W2 * 0.55, W2 * 0.2, S.H - 0.36, S.H - 0.2, half + 0.016, 1, [255, 255, 255], 4);
        for (const dz of [half - 1.25, -0.6]) { const x = -W2 - 0.006; b.quad(b.v(x, 0.35, dz - 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, 0.35, dz + 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, S.H - 0.35, dz + 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0), b.v(x, S.H - 0.35, dz - 0.55, -1, 0, 0, 0, 0, 26, 28, 30, 220, 0, 1, 0, 0)); }
    }
    if (S.bar) {                                 // the light bar: a dark base, two lenses (part 8: red on the left, blue on the right)
        const bz = (S.zf + S.zr) / 2 + 0.1, by = S.H + 0.035;
        boxPart(b, 0, by, bz, 0.56, 0.035, 0.13, 3);
        if (lod < 2) for (const sg of [1, -1]) boxPart(b, sg * 0.29, by + 0.06, bz, 0.25, 0.035, 0.11, 8);
    }
    if (lod) { for (const az of [axF, axR]) for (const sg of [1, -1]) wheel(b, sg * (W2 - 0.12), S.r, az, S.r, sg, lod === 2 ? 6 : 8); return b; }
    plate(fz, 1, 0.3); plate(rz, -1, 0.46);
    // the interior: a dark cabin shape seen through the glass
    const iz0 = S.zr + 0.1, iz1 = S.zf - 0.05, iw = W2 - 0.18, iy0 = S.belt - 0.15, iy1 = S.belt + 0.45;
    quadY(b, -iw, iw, iz0, iz1, iy0 + 0.25, [40, 38, 36], 6);
    for (const zz of [iz1 - 0.45, (iz0 + iz1) / 2 - 0.2]) quadZ(b, -iw, iw, iy0, iy1, zz, -1, [52, 48, 44], 6);   // seat backs
    // mirrors
    for (const sg of [1, -1]) boxPart(b, sg * (W2 + 0.07), S.belt + 0.12, S.zf - 0.1, 0.09, 0.07, 0.12, 0);
    // wheels: a tyre and an alloy rim on each corner (the driven car's turn and steer: buildWheel)
    if (!noWheels) for (const az of [axF, axR]) for (const sg of [1, -1]) wheel(b, sg * (W2 - 0.12), S.r, az, S.r, sg, 16);
    return b;
}
// one wheel around its own axle (x), its outer side +x: the driven car's four wheels are drawn from it, each turned
export function buildWheel(style) { const S = STYLES[style], b = new Builder(512); wheel(b, 0, 0, 0, S.r, 1, 16); return b; }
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
function wheel(b, x, y, z, r, sg, n) {
    const tw = 0.2, rubber = [28, 28, 30], rim = [200, 200, 205];
    const xo = x + sg * tw / 2, xi = x - sg * tw / 2;
    for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        // tread
        const t0 = b.v(xo, y + s0 * r, z + c0 * r, 0, s0, c0, 0, 0, rubber[0], rubber[1], rubber[2], 200, 0, 3, 0, 0), t1 = b.v(xo, y + s1 * r, z + c1 * r, 0, s1, c1, 0, 0, rubber[0], rubber[1], rubber[2], 200, 0, 3, 0, 0);
        const t2 = b.v(xi, y + s1 * r, z + c1 * r, 0, s1, c1, 0, 0, rubber[0], rubber[1], rubber[2], 200, 0, 3, 0, 0), t3 = b.v(xi, y + s0 * r, z + c0 * r, 0, s0, c0, 0, 0, rubber[0], rubber[1], rubber[2], 200, 0, 3, 0, 0);
        b.quad(t0, t1, t2, t3);
        // sidewall ring and the rim (chrome-ish, with five spokes made by darker sectors)
        const ri = r * 0.68, spoke = (i % 3 === 0);
        const w0 = b.v(xo, y + s0 * r, z + c0 * r, sg, 0, 0, 0, 0, rubber[0], rubber[1], rubber[2], 210, 0, 3, 0, 0), w1 = b.v(xo, y + s1 * r, z + c1 * r, sg, 0, 0, 0, 0, rubber[0], rubber[1], rubber[2], 210, 0, 3, 0, 0);
        const w2 = b.v(xo + sg * 0.005, y + s1 * ri, z + c1 * ri, sg, 0, 0, 0, 0, rim[0], rim[1], rim[2], 230, 0, 2, 0, 0), w3 = b.v(xo + sg * 0.005, y + s0 * ri, z + c0 * ri, sg, 0, 0, 0, 0, rim[0], rim[1], rim[2], 230, 0, 2, 0, 0);
        b.quad(w0, w1, w2, w3);
        const hub = b.v(xo + sg * 0.03, y, z, sg, 0, 0, 0, 0, rim[0], rim[1], rim[2], 250, 0, spoke ? 2 : 3, 0, 0);
        const r0 = b.v(xo + sg * 0.005, y + s0 * ri, z + c0 * ri, sg, 0, 0, 0, 0, rim[0], rim[1], rim[2], 230, 0, spoke ? 2 : 3, 0, 0);
        const r1 = b.v(xo + sg * 0.005, y + s1 * ri, z + c1 * ri, sg, 0, 0, 0, 0, rim[0], rim[1], rim[2], 230, 0, spoke ? 2 : 3, 0, 0);
        b.tri(hub, r0, r1);
    }
}
// paint colours seen on Moroccan streets (screen gamma 0..1): white, silver, grey, black, dark blue, red, beige, green
export const PAINTS = [[0.92, 0.92, 0.9], [0.93, 0.93, 0.92], [0.7, 0.71, 0.72], [0.45, 0.46, 0.48], [0.06, 0.06, 0.07], [0.12, 0.2, 0.36],
    [0.55, 0.08, 0.07], [0.78, 0.72, 0.6], [0.2, 0.3, 0.24], [0.88, 0.88, 0.86]];
export const TAXI = [0.16, 0.55, 0.66];          // Tangier's petit taxis
export const BUS = [0.18, 0.44, 0.38];           // the city buses (a fictional green livery)
export const POLICE = [0.94, 0.94, 0.93];        // the police livery's white (the blue lower body is in CAR_FS)
