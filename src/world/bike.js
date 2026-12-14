// Two-wheelers shaped in code (DESIGN.md 11b, Phase 3): a step-through scooter (the one every street in Tangier has: a leg
// shield, a floorboard, the engine under a rounded rear body, 12-inch wheels) and a naked motorbike (a 125-250: a tank, an
// engine with fins, a tubular frame, telescopic forks, a round headlight, 17-inch cast wheels). Original designs, no brands.
// Smooth surfaces: bodies lofted through rounded sections (superellipses), frames and bars swept as tubes, tyres as tori.
// Same parts as the cars (src/engine/shaders.js CAR_FS): 0 paint, 2 chrome, 3 rubber / plastic / metal (vertex colour),
// 4 headlight, 5 tail light, 7 plate. Local frame as the cars: y up, z forward, the origin on the ground between the axles.
// Three meshes per style for the bike he rides: the body (no front, no wheels), the front (forks, bars, lamp, mudguard: its
// origin on the steering head, it turns with the bars) and a wheel (its axle on x, it spins); parked bikes are one mesh
// (three levels of detail).
import { Builder } from '../engine/gl.js';

//              length  wheelbase wheel  tyre   seat   head (steering, y z)  rake   cg     collision: radius, circle spacing
export const BIKES = {
    scooter: { L: 1.84, W: 0.7, H: 1.18, wb: 1.28, r: 0.27, tr: 0.062, seat: 0.8, hy: 0.98, hz: 0.5, rake: 0.42, cg: 0.5, cr: 0.42, cs: 0.5 },
    moto:    { L: 2.04, W: 0.78, H: 1.14, wb: 1.36, r: 0.31, tr: 0.058, seat: 0.82, hy: 0.98, hz: 0.55, rake: 0.45, cg: 0.55, cr: 0.44, cs: 0.55 },
    pmoto:   { L: 2.24, W: 0.98, H: 1.46, wb: 1.49, r: 0.33, tr: 0.064, seat: 0.84, hy: 1.0, hz: 0.58, rake: 0.47, cg: 0.6, cr: 0.48, cs: 0.6 }   // (0.57.0: the police's big touring bike)
};
const PAINT = [255, 255, 255], DARK = [32, 32, 34], METAL = [96, 98, 104], ENGINE = [58, 60, 64], SEAT = [22, 20, 19], RUBBER = [24, 24, 25], RIM = [150, 152, 158];

// ---------------------------------------------------------------- shapes
// a body lofted along z through rounded sections S = [[z, centre y, half height, half width, roundness 2..4, centre x], ...]
export function loft(b, S, n, col, pt, ao, caps) {
    const P = [];
    for (const s of S) {
        const ring = [], e = 2 / (s[4] || 2.6), cx = s[5] || 0;
        for (let k = 0; k < n; k++) {
            const a = k / n * 6.2832, c = Math.cos(a), sn = Math.sin(a);
            ring.push([cx + s[3] * Math.sign(c) * Math.pow(Math.abs(c), e), s[1] + s[2] * Math.sign(sn) * Math.pow(Math.abs(sn), e), s[0]]);
        }
        P.push(ring);
    }
    grid(b, P, n, col, pt, ao, true, caps);
}
// a tube along a path: pts [[x, y, z], ...], radius (a number or one per point); frames carried along (no twist)
export function tube(b, pts, rad, n, col, pt, ao, caps) {
    const P = []; let ux = 0, uy = 1, uz = 0;
    for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
        let tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d;
        let ul = Math.hypot(ux, uy, uz);
        if (ul < 1e-3) { ux = 1; uy = 0; uz = 0; d = tx; ux -= tx * d; uy -= ty * d; uz -= tz * d; ul = Math.hypot(ux, uy, uz); }
        ux /= ul; uy /= ul; uz /= ul;
        const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, r = Array.isArray(rad) ? rad[i] : rad, ring = [];
        for (let k = 0; k < n; k++) { const an = k / n * 6.2832, co = Math.cos(an), si = Math.sin(an); ring.push([pts[i][0] + (ux * co + vx * si) * r, pts[i][1] + (uy * co + vy * si) * r, pts[i][2] + (uz * co + vz * si) * r]); }
        P.push(ring);
    }
    grid(b, P, n, col, pt, ao, true, caps);
}
// a closed grid of rings: smooth normals (pointing away from each ring's middle), quads between rings, optional end fans
export function grid(b, P, n, col, pt, ao, closed, caps) {
    const NS = P.length, I = [];
    for (let i = 0; i < NS; i++) {
        let mx = 0, my = 0, mz = 0; for (let k = 0; k < n; k++) { mx += P[i][k][0]; my += P[i][k][1]; mz += P[i][k][2]; } mx /= n; my /= n; mz /= n;
        const row = [];
        for (let k = 0; k < n; k++) {
            const a = P[i][(k + n - 1) % n], c = P[i][(k + 1) % n], f = P[Math.min(NS - 1, i + 1)][k], r = P[Math.max(0, i - 1)][k];
            const ax = c[0] - a[0], ay = c[1] - a[1], az = c[2] - a[2], fx = f[0] - r[0], fy = f[1] - r[1], fz = f[2] - r[2];
            let nx = ay * fz - az * fy, ny = az * fx - ax * fz, nz = ax * fy - ay * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            const p = P[i][k]; if (nx * (p[0] - mx) + ny * (p[1] - my) + nz * (p[2] - mz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
            row.push(b.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0));
        }
        I.push(row);
    }
    for (let i = 0; i < NS - 1; i++) for (let k = 0; k < (closed ? n : n - 1); k++) b.quad(I[i][k], I[i + 1][k], I[i + 1][(k + 1) % n], I[i][(k + 1) % n]);
    if (caps) for (const [i, s] of [[0, -1], [NS - 1, 1]]) {
        let mx = 0, my = 0, mz = 0; for (let k = 0; k < n; k++) { mx += P[i][k][0]; my += P[i][k][1]; mz += P[i][k][2]; } mx /= n; my /= n; mz /= n;
        const o = P[Math.max(0, Math.min(NS - 1, i - s))], dx = mx - (o[0][0] + o[(n / 2) | 0][0]) / 2, dy = my - (o[0][1] + o[(n / 2) | 0][1]) / 2, dz = mz - (o[0][2] + o[(n / 2) | 0][2]) / 2, dl = Math.hypot(dx, dy, dz) || 1;
        const ci = b.v(mx, my, mz, dx / dl, dy / dl, dz / dl, 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0), R = [];
        for (let k = 0; k < n; k++) R.push(b.v(P[i][k][0], P[i][k][1], P[i][k][2], dx / dl, dy / dl, dz / dl, 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0));
        for (let k = 0; k < n; k++) b.tri(ci, R[k], R[(k + 1) % n]);
    }
}
// a flat disc (a lens, a brake disc) facing (nx, ny, nz) around (x, y, z)
export function disc(b, x, y, z, r, nx, ny, nz, n, col, pt) {
    let ux = Math.abs(ny) < 0.9 ? 0 : 1, uy = Math.abs(ny) < 0.9 ? 1 : 0, uz = 0;
    let vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
    ux = vy * nz - vz * ny; uy = vz * nx - vx * nz; uz = vx * ny - vy * nx;
    const c = b.v(x, y, z, nx, ny, nz, 0, 0, col[0], col[1], col[2], 245, 0, pt, 0, 0), R = [];
    for (let k = 0; k < n; k++) { const a = k / n * 6.2832, co = Math.cos(a) * r, si = Math.sin(a) * r; R.push(b.v(x + ux * co + vx * si, y + uy * co + vy * si, z + uz * co + vz * si, nx, ny, nz, 0, 0, col[0], col[1], col[2], 235, 0, pt, 0, 0)); }
    for (let k = 0; k < n; k++) b.tri(c, R[k], R[(k + 1) % n]);
}
// an arc of a mudguard over a wheel at (y, z) of radius r: a thin curved strip of half width w from angle a0 to a1 (0 = ahead)
function guard(b, y, z, r, w, a0, a1, n, col, pt) {
    const S = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; S.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const P = S.map(([dz, dy]) => { const R = []; for (const [x, k] of [[-w, 0.004], [-w * 0.9, 0.012], [0, 0.016], [w * 0.9, 0.012], [w, 0.004]]) { const l = Math.hypot(dz, dy); R.push([x, y + dy + dy / l * k, z + dz + dz / l * k]); } return R; });
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
        const q = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]].map(p => { const dz = p[2] - z, dy = p[1] - y, l = Math.hypot(dz, dy) || 1; return b.v(p[0], p[1], p[2], (k - 1.5) * 0.25, dy / l, dz / l, 0, 0, col[0], col[1], col[2], 225, 0, pt, 0, 0); });
        b.quad(q[0], q[1], q[2], q[3]);
    }
}
// a wheel around its axle (x) at (x, y, z): the tyre a torus, the rim, cast spokes, the hub and the brake disc
function wheel(b, x, y, z, B, lod, moto) {
    const r = B.r, tr = B.tr, n = lod === 2 ? 8 : lod ? 12 : 20, m = lod === 2 ? 4 : lod ? 5 : 8, R0 = r - tr;
    const P = [];
    for (let i = 0; i <= n; i++) {
        const a = i / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), ring = [];
        for (let k = 0; k < m; k++) { const t = k / m * 6.2832, ct = Math.cos(t), st = Math.sin(t); ring.push([x + st * tr * 0.92, y + sa * (R0 + ct * tr), z + ca * (R0 + ct * tr)]); }
        P.push(ring);
    }
    const I = P.map((ring, i) => ring.map((p, k) => { const a = i / n * 6.2832, t = k / m * 6.2832; return b.v(p[0], p[1], p[2], Math.sin(t), Math.sin(a) * Math.cos(t), Math.cos(a) * Math.cos(t), 0, 0, RUBBER[0], RUBBER[1], RUBBER[2], 205, 0, 3, 0, 0); }));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) b.quad(I[i][k], I[i + 1][k], I[i + 1][(k + 1) % m], I[i][(k + 1) % m]);
    if (lod === 2) { disc(b, x + 0.01, y, z, R0 - tr * 0.6, 1, 0, 0, 6, RIM, 3); disc(b, x - 0.01, y, z, R0 - tr * 0.6, -1, 0, 0, 6, RIM, 3); return; }
    const rr = R0 - tr * 0.85, hub = 0.05;
    // the rim's ring (both faces), the spokes (5 on the scooter, 6 in pairs on the motorbike), the hub
    for (const s of [1, -1]) {
        for (let i = 0; i < n; i++) {
            const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832;
            const p = [[rr, a0], [rr, a1], [rr - 0.025, a1], [rr - 0.025, a0]].map(([q, a]) => b.v(x + s * 0.028, y + Math.sin(a) * q, z + Math.cos(a) * q, s, 0, 0, 0, 0, RIM[0], RIM[1], RIM[2], 230, 0, moto ? 3 : 2, 0, 0));
            b.quad(p[0], p[1], p[2], p[3]);
        }
        const ns = moto ? 6 : 5;
        for (let k = 0; k < ns; k++) {
            const a = k / ns * 6.2832 + (moto && k % 2 ? 0.22 : 0), w = moto ? 0.016 : 0.026, ca = Math.cos(a), sa = Math.sin(a);
            const q = [[hub, -w], [rr - 0.02, -w * 0.7], [rr - 0.02, w * 0.7], [hub, w]].map(([d, o]) => b.v(x + s * 0.022, y + sa * d + ca * o, z + ca * d - sa * o, s, 0, 0, 0, 0, RIM[0], RIM[1], RIM[2], 225, 0, moto ? 3 : 2, 0, 0));
            b.quad(q[0], q[1], q[2], q[3]);
        }
        disc(b, x + s * 0.03, y, z, hub, s, 0, 0, 8, RIM, 2);
    }
    disc(b, x + 0.045, y, z, moto ? 0.12 : 0.1, 1, 0, 0, 12, [175, 175, 178], 2);              // the brake disc
}

// ---------------------------------------------------------------- the bikes
// part: 0 the whole bike (parked), 1 the body he rides (no front, no wheels), 2 the front (origin on the steering head)
export function buildBike(style, lod, part) {
    const B = BIKES[style], b = new Builder(6000), n = lod === 2 ? 5 : lod ? 7 : 12, tn = lod === 2 ? 3 : lod ? 5 : 7;
    const pol = style === 'pmoto', moto = style === 'moto' || pol, fa = B.wb / 2, ra = -B.wb / 2;
    if (part !== 2) (pol ? polBody : moto ? motoBody : scooterBody)(b, B, n, tn, lod);
    if (part === 0 || part === 2) {
        const ox = part === 2 ? 0 : 0, oy = part === 2 ? -B.hy : 0, oz = part === 2 ? -B.hz : 0;    // (the front: its own origin)
        (pol ? polFront : moto ? motoFront : scooterFront)(b, B, n, tn, lod, ox, oy, oz, part === 0);
    }
    if (part === 0) { wheel(b, 0, B.r, fa, B, lod, moto); wheel(b, 0, B.r, ra, B, lod, moto); }
    return b;
}
export function buildBikeWheel(style) { const b = new Builder(1200); wheel(b, 0, 0, 0, BIKES[style], 0, style !== 'scooter'); return b; }

function scooterBody(b, B, n, tn, lod) {
    const ra = -B.wb / 2;
    // the rear body: rounded side panels over the engine, rising to the tail light
    loft(b, [[-0.97, 0.74, 0.03, 0.05, 2.4], [-0.92, 0.71, 0.12, 0.11, 2.6], [-0.74, 0.62, 0.2, 0.17, 3], [-0.45, 0.58, 0.21, 0.18, 3.2], [-0.18, 0.57, 0.2, 0.17, 3], [-0.02, 0.6, 0.16, 0.14, 2.6], [0.04, 0.66, 0.08, 0.09, 2.2]], n, PAINT, 0, 235, true);
    // the seat: a long padded saddle
    loft(b, [[-0.84, 0.8, 0.025, 0.08, 2.4], [-0.78, 0.82, 0.045, 0.14, 2.8], [-0.4, 0.83, 0.05, 0.15, 3], [-0.08, 0.82, 0.05, 0.14, 3], [0.03, 0.79, 0.03, 0.09, 2.4]], n, SEAT, 3, 230, true);
    // the floorboard and the tunnel between the feet
    loft(b, [[-0.06, 0.34, 0.045, 0.17, 3.5], [0.2, 0.33, 0.04, 0.18, 3.5], [0.43, 0.34, 0.045, 0.17, 3.5]], Math.max(4, n - 2), DARK, 3, 210, true);
    // the leg shield: from the floor up to the bars, its sides wrapping forward
    loft(b, [[0.4, 0.62, 0.27, 0.2, 3.4], [0.46, 0.66, 0.32, 0.21, 3.6], [0.53, 0.68, 0.3, 0.18, 3.2], [0.58, 0.7, 0.2, 0.12, 2.6], [0.6, 0.72, 0.08, 0.05, 2.2]], n, PAINT, 0, 235, true);
    if (lod === 2) return;
    // the engine and the drive case on the left, the exhaust under the right
    loft(b, [[ra + 0.02, 0.27, 0.06, 0.05, 2.4, 0.1], [ra + 0.12, 0.29, 0.09, 0.065, 3, 0.1], [-0.3, 0.33, 0.1, 0.07, 3, 0.1], [-0.12, 0.36, 0.08, 0.06, 2.6, 0.1]], tn + 1, ENGINE, 3, 200, true);
    tube(b, [[-0.04, 0.24, -0.12], [-0.12, 0.22, -0.28], [-0.16, 0.26, -0.48], [-0.17, 0.32, -0.78]], [0.03, 0.035, 0.05, 0.05], tn, DARK, 3, 200, true);
    tube(b, [[-0.17, 0.32, -0.78], [-0.17, 0.33, -0.84]], 0.03, tn, METAL, 2, 220, true);                         // the tail pipe
    // the tail light and the plate under it
    disc(b, 0, 0.73, -0.975, 0.045, 0, 0.15, -1, 8, [255, 255, 255], 5);
    plate(b, 0, 0.58, -0.94, 0.09, 0.06);
    // the rear mudguard
    guard(b, B.r, ra, B.r + 0.05, 0.07, 1.9, 3.0, lod ? 3 : 5, DARK, 3);
    // the side stand, folded
    if (!lod) tube(b, [[0.12, 0.3, -0.08], [0.16, 0.18, -0.32]], 0.012, 4, METAL, 3, 200);
}
function scooterFront(b, B, n, tn, lod, ox, oy, oz, whole) {
    const fa = B.wb / 2, hy = B.hy + oy, hz = B.hz + oz;
    // the steering column behind the shield, the fork down to the axle
    tube(b, [[0, hy - 0.02, hz], [0, B.r + 0.2 + oy, fa - 0.06 + oz], [0, B.r + 0.05 + oy, fa + oz]], [0.035, 0.04, 0.03], tn, DARK, 3, 200);
    // the cowl around the bars with the headlight in its nose
    loft(b, [[hz - 0.12, hy + 0.04, 0.05, 0.14, 2.6], [hz - 0.04, hy + 0.05, 0.07, 0.25, 3], [hz + 0.06, hy + 0.04, 0.07, 0.2, 3], [hz + 0.13, hy + 0.02, 0.05, 0.1, 2.4]], n, PAINT, 0, 235, true);
    disc(b, 0, hy + 0.03, hz + 0.135, 0.06, 0, 0, 1, lod ? 8 : 12, [255, 255, 255], 4);
    // the grips, the levers and the mirrors
    for (const s of [1, -1]) {
        tube(b, [[s * 0.24, hy + 0.05, hz - 0.03], [s * 0.36, hy + 0.06, hz - 0.06]], 0.018, tn, RUBBER, 3, 215, true);
        if (lod) continue;
        tube(b, [[s * 0.22, hy + 0.07, hz - 0.02], [s * 0.27, hy + 0.17, hz - 0.035], [s * 0.3, hy + 0.21, hz - 0.045]], 0.007, 4, METAL, 3, 220);
        loft(b, [[hz - 0.06, hy + 0.22, 0.03, 0.05, 2.4, s * 0.31], [hz - 0.04, hy + 0.22, 0.035, 0.055, 2.4, s * 0.31]], 8, DARK, 3, 220, true);
    }
    // the front mudguard
    guard(b, B.r + oy, fa + oz, B.r + 0.045, 0.06, 0.25, 1.95, lod ? 3 : 6, PAINT, 0);
}
function motoBody(b, B, n, tn, lod) {
    const ra = -B.wb / 2;
    // the tank, the seat, the side covers and the tail
    loft(b, [[-0.03, 0.88, 0.06, 0.12, 2.4], [0.06, 0.92, 0.11, 0.17, 2.8], [0.22, 0.95, 0.12, 0.19, 3], [0.36, 0.97, 0.1, 0.15, 2.8], [0.44, 0.97, 0.05, 0.08, 2.4]], n, PAINT, 0, 240, true);
    loft(b, [[-0.66, 0.86, 0.025, 0.08, 2.4], [-0.6, 0.86, 0.045, 0.13, 2.8], [-0.25, 0.85, 0.05, 0.15, 3], [-0.03, 0.87, 0.05, 0.12, 2.8], [0.01, 0.89, 0.03, 0.08, 2.4]], n, SEAT, 3, 230, true);
    loft(b, [[-0.56, 0.7, 0.07, 0.1, 2.6], [-0.4, 0.71, 0.09, 0.13, 3], [-0.14, 0.72, 0.08, 0.12, 3], [-0.06, 0.72, 0.05, 0.08, 2.4]], n, PAINT, 0, 225, true);
    loft(b, [[-0.97, 0.86, 0.02, 0.04, 2.4], [-0.9, 0.85, 0.05, 0.08, 2.6], [-0.72, 0.82, 0.07, 0.12, 2.8], [-0.58, 0.8, 0.06, 0.12, 2.6]], n, PAINT, 0, 235, true);
    // the engine: the crankcase, the cylinder leaning forward with its fins, the head
    loft(b, [[-0.2, 0.42, 0.11, 0.12, 2.6], [-0.1, 0.43, 0.15, 0.15, 3.2], [0.12, 0.42, 0.16, 0.15, 3.2], [0.26, 0.4, 0.12, 0.13, 2.8]], n, ENGINE, 3, 190, true);
    if (lod !== 2) {
        const fins = lod ? 3 : 6;
        for (let i = 0; i < fins; i++) { const t = i / (fins - 1), y = 0.56 + t * 0.16, z = 0.2 + t * 0.06; loft(b, [[z - 0.07, y, 0.011, 0.11, 3.5], [z + 0.07, y, 0.011, 0.11, 3.5]], Math.max(4, tn), METAL, 3, 210, false); }
        loft(b, [[0.18, 0.76, 0.04, 0.09, 3], [0.34, 0.78, 0.04, 0.09, 3]], tn + 1, ENGINE, 3, 200, true);
    }
    if (lod === 2) return;
    // the frame: the backbone under the tank to the swingarm's pivot, the down tube in front of the engine
    tube(b, [[0, B.hy - 0.04, B.hz - 0.02], [0, 0.86, 0.3], [0, 0.8, 0.02], [0, 0.66, -0.12], [0, 0.48, -0.16]], 0.026, tn, DARK, 3, 200);
    tube(b, [[0, B.hy - 0.06, B.hz - 0.02], [0, 0.62, 0.44], [0, 0.3, 0.33], [0, 0.24, 0.05], [0, 0.3, -0.15]], 0.024, tn, DARK, 3, 200);
    for (const s of [1, -1]) {
        tube(b, [[s * 0.085, 0.45, -0.15], [s * 0.1, B.r + 0.02, ra + 0.04]], [0.028, 0.022], tn, METAL, 3, 210);           // the swingarm
        tube(b, [[s * 0.1, 0.42, ra + 0.14], [s * 0.1, 0.8, -0.42]], 0.022, tn, s > 0 ? METAL : METAL, 2, 220);            // the shocks
        tube(b, [[s * 0.12, 0.78, -0.62], [s * 0.12, 0.84, -0.78]], 0.012, 4, METAL, 3, 210);                             // the grab rail
    }
    // the exhaust: from the head down round the engine and back along the right to the silencer
    tube(b, [[-0.04, 0.62, 0.32], [-0.08, 0.36, 0.4], [-0.12, 0.2, 0.22], [-0.16, 0.22, -0.2], [-0.17, 0.34, -0.48]], 0.022, tn, METAL, 2, 225);
    tube(b, [[-0.17, 0.34, -0.48], [-0.18, 0.39, -0.66], [-0.18, 0.43, -0.82]], [0.045, 0.055, 0.045], tn + 1, METAL, 2, 225, true);
    // the chain guard, the rear hugger, the tail light, the plate on its bracket
    tube(b, [[0.11, 0.42, -0.12], [0.12, B.r + 0.05, ra + 0.12]], 0.02, 4, DARK, 3, 200);
    guard(b, B.r, ra, B.r + 0.04, 0.065, 1.6, 2.6, lod ? 3 : 5, DARK, 3);
    disc(b, 0, 0.84, -0.975, 0.04, 0, 0.1, -1, 8, [255, 255, 255], 5);
    tube(b, [[0, 0.8, -0.9], [0, 0.66, -1.0]], 0.01, 4, DARK, 3, 200);
    plate(b, 0, 0.62, -1.0, 0.09, 0.06);
}
function motoFront(b, B, n, tn, lod, ox, oy, oz, whole) {
    const fa = B.wb / 2, hy = B.hy + oy, hz = B.hz + oz, ay = B.r + oy, az = fa + oz;
    // the forks: chrome stanchions into dark sliders down to the axle; the yokes
    for (const s of [1, -1]) {
        tube(b, [[s * 0.085, hy + 0.06, hz - 0.03], [s * 0.085, (hy + ay) / 2 + 0.05, (hz + az) / 2 - 0.01]], 0.02, tn, METAL, 2, 230);
        tube(b, [[s * 0.085, (hy + ay) / 2 + 0.06, (hz + az) / 2 - 0.012], [s * 0.085, ay + 0.02, az - 0.005]], 0.026, tn, DARK, 3, 205, true);
    }
    loft(b, [[hz - 0.06, hy + 0.06, 0.018, 0.12, 3], [hz + 0.03, hy + 0.06, 0.018, 0.12, 3]], Math.max(4, tn), DARK, 3, 200, true);
    // the round headlight in its shell, the bars, the grips, the mirrors
    loft(b, [[hz + 0.02, hy - 0.02, 0.05, 0.05, 2], [hz + 0.07, hy - 0.02, 0.085, 0.085, 2], [hz + 0.12, hy - 0.02, 0.09, 0.09, 2]], n, DARK, 3, 210, false);
    disc(b, 0, hy - 0.02, hz + 0.121, 0.085, 0, 0, 1, lod ? 8 : 14, [255, 255, 255], 4);
    tube(b, [[-0.37, hy + 0.13, hz - 0.12], [-0.2, hy + 0.1, hz - 0.05], [0.2, hy + 0.1, hz - 0.05], [0.37, hy + 0.13, hz - 0.12]], 0.012, tn, METAL, 2, 225);
    for (const s of [1, -1]) {
        tube(b, [[s * 0.28, hy + 0.115, hz - 0.085], [s * 0.4, hy + 0.135, hz - 0.13]], 0.019, tn, RUBBER, 3, 210, true);
        if (lod) continue;
        tube(b, [[s * 0.24, hy + 0.12, hz - 0.07], [s * 0.29, hy + 0.25, hz - 0.08]], 0.007, 4, METAL, 3, 220);
        loft(b, [[hz - 0.1, hy + 0.27, 0.035, 0.05, 2.2, s * 0.3], [hz - 0.075, hy + 0.27, 0.04, 0.055, 2.2, s * 0.3]], 8, DARK, 3, 220, true);
    }
    // the front mudguard
    guard(b, ay, az, B.r + 0.04, 0.06, 0.2, 1.75, lod ? 3 : 6, PAINT, 0);
}
// (0.57.0, owner: "a motorcycle for the police, with the police siren and lights, bigger like the real ones") a big touring
// police bike, an original design in the way of the ones police forces ride: a full fairing that holds the twin headlights and a
// tall screen, a flat-twin engine whose cylinders stand out on both sides behind crash bars, a two-level seat, hard panniers and
// a top box on a light mast; white, the Sûreté's red and green stripes (part 14), blue and red flashers (part 8, lit with the
// siren) in the fairing and on the mast. The fairing is fixed to the frame (the body); the forks, bars and mudguard turn.
const LRED = [196, 22, 30], LGRN = [0, 112, 58], LENS = [200, 200, 210];
function lens(b, x, y, z, w, h, d) { loft(b, [[z - d, y, h, w, 2.4, x], [z + d, y, h, w, 2.4, x]], 6, LENS, 8, 250, true); }
function polBody(b, B, n, tn, lod) {
    const ra = -B.wb / 2;
    // the fairing round the front (above the wheel), its nose, the tank behind it, the knee panels down the sides
    loft(b, [[0.12, 0.72, 0.26, 0.3, 2.8], [0.34, 0.8, 0.24, 0.35, 3], [0.56, 0.88, 0.2, 0.33, 2.8], [0.74, 0.94, 0.15, 0.27, 2.6], [0.88, 0.97, 0.09, 0.18, 2.4], [0.95, 0.97, 0.035, 0.09, 2.2]], n, PAINT, 0, 240, true);
    loft(b, [[-0.06, 0.92, 0.07, 0.16, 2.6], [0.06, 0.96, 0.1, 0.2, 2.8], [0.16, 0.98, 0.09, 0.22, 2.8], [0.24, 0.97, 0.06, 0.2, 2.6]], n, PAINT, 0, 235, true);
    // the stripes: red over green along each side of the fairing and the tail
    for (const s of [1, -1]) {
        loft(b, [[0.16, 0.7, 0.028, 0.012, 2.2, s * 0.302], [0.36, 0.76, 0.028, 0.012, 2.2, s * 0.352], [0.58, 0.84, 0.026, 0.012, 2.2, s * 0.322], [0.74, 0.9, 0.022, 0.012, 2.2, s * 0.262]], Math.max(4, tn), LRED, 14, 235, true);
        loft(b, [[0.16, 0.65, 0.014, 0.011, 2.2, s * 0.3], [0.36, 0.71, 0.014, 0.011, 2.2, s * 0.35], [0.58, 0.79, 0.013, 0.011, 2.2, s * 0.32], [0.74, 0.85, 0.012, 0.011, 2.2, s * 0.258]], Math.max(4, tn), LGRN, 14, 235, true);
    }
    // the twin headlights in the nose, the screen above it, the mirrors on the fairing's shoulders
    for (const s of [1, -1]) disc(b, s * 0.085, 0.95, 0.952, 0.052, s * 0.15, 0.1, 1, lod ? 8 : 12, [255, 255, 255], 4);
    loft(b, [[0.84, 1.04, 0.012, 0.19, 2.2], [0.76, 1.18, 0.012, 0.22, 2.4], [0.68, 1.33, 0.012, 0.21, 2.4], [0.63, 1.43, 0.01, 0.16, 2.2]], lod === 2 ? 4 : 8, [60, 64, 70], 1, 240, true);
    if (lod !== 2) for (const s of [1, -1]) loft(b, [[0.52, 1.03, 0.04, 0.06, 2.4, s * 0.42], [0.58, 1.04, 0.045, 0.07, 2.4, s * 0.43]], 6, PAINT, 0, 230, true);
    // the seat (the rider's, the pillion's a step higher), the side panels and the tail
    loft(b, [[-0.5, 0.86, 0.03, 0.1, 2.4], [-0.44, 0.86, 0.05, 0.16, 2.8], [-0.14, 0.84, 0.055, 0.19, 3], [0.02, 0.87, 0.05, 0.15, 2.8], [0.06, 0.9, 0.03, 0.1, 2.4]], n, SEAT, 3, 230, true);
    loft(b, [[-0.84, 0.93, 0.025, 0.08, 2.4], [-0.78, 0.93, 0.045, 0.13, 2.8], [-0.56, 0.92, 0.05, 0.15, 2.8], [-0.48, 0.9, 0.03, 0.1, 2.4]], n, SEAT, 3, 230, true);
    loft(b, [[-1.0, 0.86, 0.03, 0.06, 2.4], [-0.9, 0.84, 0.07, 0.12, 2.6], [-0.6, 0.79, 0.09, 0.17, 2.8], [-0.3, 0.75, 0.1, 0.18, 2.8], [-0.12, 0.74, 0.08, 0.14, 2.6]], n, PAINT, 0, 235, true);
    // the flat-twin engine: the crankcase, a cylinder out to each side with its head, the gearbox behind
    loft(b, [[-0.22, 0.42, 0.12, 0.13, 2.6], [-0.08, 0.44, 0.16, 0.16, 3.2], [0.14, 0.44, 0.16, 0.15, 3.2], [0.26, 0.42, 0.12, 0.12, 2.8]], n, ENGINE, 3, 190, true);
    for (const s of [1, -1]) {
        tube(b, [[s * 0.12, 0.47, 0.2], [s * 0.3, 0.49, 0.22]], 0.075, tn + 1, METAL, 3, 210, false);
        loft(b, [[0.13, 0.5, 0.085, 0.06, 2.6, s * 0.34], [0.31, 0.51, 0.09, 0.065, 2.8, s * 0.35]], tn + 2, DARK, 3, 205, true);
    }
    if (lod === 2) { loft(b, [[-0.85, 0.55, 0.17, 0.46, 3.2], [-0.35, 0.55, 0.17, 0.46, 3.2]], 6, PAINT, 0, 220, true); loft(b, [[-1.1, 1.08, 0.14, 0.2, 3], [-0.8, 1.08, 0.14, 0.2, 3]], 6, PAINT, 0, 225, true); return; }
    // the panniers (white, the stripes along them) and the top box; the flashers' mast on it
    for (const s of [1, -1]) {
        loft(b, [[-0.9, 0.56, 0.15, 0.07, 3, s * 0.4], [-0.84, 0.56, 0.17, 0.085, 3.4, s * 0.405], [-0.4, 0.56, 0.17, 0.085, 3.4, s * 0.405], [-0.34, 0.56, 0.15, 0.07, 3, s * 0.4]], tn + 3, PAINT, 0, 225, true);
        loft(b, [[-0.86, 0.6, 0.026, 0.006, 2.2, s * 0.488], [-0.38, 0.6, 0.026, 0.006, 2.2, s * 0.488]], 4, LRED, 14, 230, true);
        loft(b, [[-0.86, 0.555, 0.012, 0.006, 2.2, s * 0.488], [-0.38, 0.555, 0.012, 0.006, 2.2, s * 0.488]], 4, LGRN, 14, 230, true);
        tube(b, [[s * 0.1, 1.18, -0.98], [s * 0.1, 1.38, -0.99]], 0.012, 4, DARK, 3, 210);
        lens(b, s * 0.1, 1.42, -0.99, 0.04, 0.04, 0.035);                        // the mast's flashers
        lens(b, s * 0.15, 1.13, -1.11, 0.045, 0.025, 0.01);                      // two more in the top box's back
        lens(b, s * 0.285, 1.0, 0.62, 0.03, 0.022, 0.03);                        // and two in the fairing, under the mirrors
        lens(b, s * 0.2, 0.76, 0.79, 0.035, 0.02, 0.02);                         // low in the nose
    }
    loft(b, [[-1.11, 1.08, 0.12, 0.18, 2.8], [-1.07, 1.08, 0.14, 0.2, 3.2], [-0.84, 1.08, 0.14, 0.2, 3.2], [-0.8, 1.08, 0.11, 0.17, 2.8]], tn + 3, PAINT, 0, 230, true);
    tube(b, [[-0.21, 1.15, -0.97], [0.21, 1.15, -0.97]], 0.01, 4, DARK, 3, 210);
    // the frame and the single-sided swingarm, the shock; the crash bars round the cylinders
    tube(b, [[0, B.hy - 0.04, B.hz - 0.02], [0, 0.9, 0.3], [0, 0.82, 0.02], [0, 0.66, -0.14], [0, 0.48, -0.2]], 0.028, tn, DARK, 3, 200);
    tube(b, [[0.12, 0.44, -0.2], [0.13, B.r + 0.02, ra + 0.04]], [0.05, 0.04], tn, METAL, 3, 210);
    tube(b, [[-0.08, 0.42, ra + 0.2], [-0.08, 0.8, -0.38]], 0.024, tn, METAL, 2, 220);
    for (const s of [1, -1]) tube(b, [[s * 0.18, 0.72, 0.34], [s * 0.42, 0.62, 0.32], [s * 0.44, 0.38, 0.24], [s * 0.36, 0.26, 0.06], [s * 0.18, 0.28, -0.08]], 0.016, tn, METAL, 2, 225);
    // the exhaust under the right pannier, the rear hugger, the tail light, the plate
    tube(b, [[-0.16, 0.36, 0.26], [-0.2, 0.24, 0.1], [-0.24, 0.26, -0.24], [-0.27, 0.34, -0.42]], 0.024, tn, METAL, 2, 225);
    tube(b, [[-0.27, 0.34, -0.42], [-0.28, 0.37, -0.6], [-0.28, 0.4, -0.76]], [0.05, 0.06, 0.05], tn + 1, METAL, 2, 225, true);
    guard(b, B.r, ra, B.r + 0.045, 0.07, 1.6, 2.6, lod ? 3 : 5, DARK, 3);
    disc(b, 0, 0.84, -1.002, 0.045, 0, 0.1, -1, 8, [255, 255, 255], 5);
    plate(b, 0, 0.62, -1.02, 0.09, 0.06);
}
function polFront(b, B, n, tn, lod, ox, oy, oz, whole) {
    const fa = B.wb / 2, hy = B.hy + oy, hz = B.hz + oz, ay = B.r + oy, az = fa + oz;
    for (const s of [1, -1]) {                                                    // the forks: chrome tubes into dark sliders
        tube(b, [[s * 0.1, hy - 0.02, hz + 0.02], [s * 0.1, (hy + ay) / 2 + 0.02, (hz + az) / 2 + 0.01]], 0.024, tn, METAL, 2, 230);
        tube(b, [[s * 0.1, (hy + ay) / 2 + 0.03, (hz + az) / 2 + 0.005], [s * 0.1, ay + 0.02, az - 0.005]], 0.03, tn, DARK, 3, 205, true);
    }
    loft(b, [[hz - 0.04, hy - 0.02, 0.02, 0.14, 3], [hz + 0.06, hy - 0.02, 0.02, 0.14, 3]], Math.max(4, tn), DARK, 3, 200, true);
    // the bars (high and wide, a tourer's), the grips
    tube(b, [[-0.36, hy + 0.12, hz - 0.18], [-0.18, hy + 0.09, hz - 0.1], [0.18, hy + 0.09, hz - 0.1], [0.36, hy + 0.12, hz - 0.18]], 0.013, tn, METAL, 2, 225);
    for (const s of [1, -1]) tube(b, [[s * 0.27, hy + 0.105, hz - 0.14], [s * 0.39, hy + 0.125, hz - 0.19]], 0.02, tn, RUBBER, 3, 210, true);
    // the front mudguard, white
    guard(b, ay, az, B.r + 0.045, 0.075, 0.2, 1.8, lod ? 3 : 6, PAINT, 0);
}
function plate(b, x, y, z, hw, hh) {
    const c = [235, 232, 220], i0 = b.v(x - hw, y - hh, z, 0, 0, -1, 0, 0, c[0], c[1], c[2], 240, 0, 7, 0, 0), i1 = b.v(x + hw, y - hh, z, 0, 0, -1, 0, 0, c[0], c[1], c[2], 240, 0, 7, 0, 0);
    const i2 = b.v(x + hw, y + hh, z, 0, 0, -1, 0, 0, c[0], c[1], c[2], 240, 0, 7, 0, 0), i3 = b.v(x - hw, y + hh, z, 0, 0, -1, 0, 0, c[0], c[1], c[2], 240, 0, 7, 0, 0);
    b.quad(i0, i1, i2, i3);
}
