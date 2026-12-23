// (step 8 of docs/XBOX_TV_PLAN.md, group 2) The walls of the medina and the Kasbah on their real line (OpenStreetMap, the whole of it), with their gates and bastions,
// shaped from photos (Wikimedia Commons; looked at, nothing copied): ochre rubble, a sloping foot where they stand over a drop, toothed along the top.
// A stretch of wall is drawn with its chunk's streets (seen as far as they are); its teeth and cannons only near. What is solid of it are lots pushed when the tile is read.
import { L } from '../materials.js';
import { side, flat } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand } from '../realfront.js';
import { packLook, REAL } from '../real.js';
import { line, block, bronzeCannon } from '../placekit.js';
import { RUNS, GATES, RUB, T } from './ramparts-line.js';

const RUBD = [190, 164, 124], COP = [214, 194, 156], TOOTH = [198, 176, 138], BRICK = [170, 108, 78], GUN = 2.6;                        // (GUN: how far behind the wall's line a gun's platform has its middle)
// the pieces of a stretch, at most 6 m each: [x0, z0, x1, z1, tx, tz, first, last]
const PIECES = new Map();
function pieces(R) {
    let o = PIECES.get(R); if (o) return o; o = []; const p = R.p;
    for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1], [bx, bz] = p[i], w = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(w / 6)), tx = (bx - ax) / w, tz = (bz - az) / w;
        for (let k = 0; k < n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, ax + (bx - ax) * (k + 1) / n, az + (bz - az) * (k + 1) / n, tx, tz, i === 1 && k === 0, i === p.length - 1 && k === n - 1, k === 0, k === n - 1, i]);
    }
    PIECES.set(R, o); return o;
}
// the wall's top at a point of its line: over the higher of the two grounds
const topAt = (R, x, z, nx, nz, ground) => Math.max(ground(x + nx * 2.2, z + nz * 2.2), ground(x - nx * 2.2, z - nz * 2.2)) + R.h;
// the line's own sideways at a corner between two of its pieces (so that both meet there)
const side2 = (R, i) => { const p = R.p, a = p[i - 1], c = p[i], b = p[i + 1]; const n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }; const q = a ? n(a, c) : n(c, b), r = b ? n(c, b) : q, x = q[0] + r[0], z = q[1] + r[1], l = Math.max(0.6, (x * q[0] + z * q[1])); return [x / l, z / l]; };

export function wallChunk(b, bA, sb, ux, uz, ground, here) {
    for (const R of RUNS) {
        const t = (R.thin || T) / 2, o = R.left ? -1 : 1, col = R.col || RUB;
        for (const q of pieces(R)) {
            const [x0, z0, x1, z1, tx, tz] = q; if (!here((x0 + x1) / 2, (z0 + z1) / 2)) continue;
            const nx = -tz * o, nz = tx * o, A = q[8] ? side2(R, q[10] - 1).map(v => v * o) : [nx, nz], B = q[9] ? side2(R, q[10]).map(v => v * o) : [nx, nz];                    // (nx, nz): to the outside
            const h0 = topAt(R, x0, z0, nx, nz, ground), h1 = topAt(R, x1, z1, nx, nz, ground), g = (x, z, k) => ground(x + nx * k, z + nz * k), f0 = Math.min(g(x0, z0, 2.4), g(x0, z0, 1)) - 0.7, f1 = Math.min(g(x1, z1, 2.4), g(x1, z1, 1)) - 0.7, i0 = g(x0, z0, -1.4) - 0.6, i1 = g(x1, z1, -1.4) - 0.6;
            const P = (x, z, M, k, y) => [x + M[0] * k, y, z + M[1] * k], hi = Math.max(h0 - f0, h1 - f1), s = hi > 4 ? R.slope : 0, m0 = h0 - Math.max(2.6, (h0 - f0) * 0.42), m1 = h1 - Math.max(2.6, (h1 - f1) * 0.42), E = (a, c, e, d, r, cc, ao, ly) => face(sb, a, c, e, d, r[0], r[1], r[2], cc, ao, ly, 0, 0.36);
            if (s) { E(P(x0, z0, A, t + s, f0), P(x1, z1, B, t + s, f1), P(x1, z1, B, t, m1), P(x0, z0, A, t, m0), [nx, 0.2, nz], RUBD, 216, L.cobble); E(P(x0, z0, A, t, m0), P(x1, z1, B, t, m1), P(x1, z1, B, t, h1), P(x0, z0, A, t, h0), [nx, 0, nz], col, 238, L.cobble); }
            else E(P(x0, z0, A, t, f0), P(x1, z1, B, t, f1), P(x1, z1, B, t, h1), P(x0, z0, A, t, h0), [nx, 0, nz], col, 236, L.cobble);
            E(P(x0, z0, A, -t, i0), P(x1, z1, B, -t, i1), P(x1, z1, B, -t, h1), P(x0, z0, A, -t, h0), [-nx, 0, -nz], col, 226, L.cobble); E(P(x0, z0, A, t, h0), P(x1, z1, B, t, h1), P(x1, z1, B, -t, h1), P(x0, z0, A, -t, h0), [0, 1, 0], COP, 240, L.plaster);
            for (const [end, x, z, h, f, k] of [[q[6], x0, z0, h0, Math.min(f0, i0), -1], [q[7], x1, z1, h1, Math.min(f1, i1), 1]]) if (end) E(P(x, z, [nx, nz], t + s, f), P(x, z, [nx, nz], -t, f), P(x, z, [nx, nz], -t, h), P(x, z, [nx, nz], t, h), [tx * k, 0, tz * k], col, 214, L.cobble);
            // near: a rounded moulding under the parapet, the teeth
            const w = Math.hypot(x1 - x0, z1 - z0), y = (d) => h0 + (h1 - h0) * d / w, F = o > 0 ? line(x1, z1, -tx, -tz, w, 0) : line(x0, z0, tx, tz, w, 0), S = (d) => o > 0 ? w - d : d;
            if (R.teeth) { const n = Math.max(1, Math.round(w / 1.55)), u = w / n; for (let k = 0; k < n; k++) { const a = S((k + 0.18) * u), c = S((k + 0.82) * u), h = y((k + 0.5) * u); boxOn(b, F, Math.min(a, c), Math.max(a, c), h - 0.3, h + 0.72, t - 0.62, t, TOOTH, L.plaster2); face(b, at(F, Math.min(a, c), h - 0.3, t - 0.62), at(F, Math.max(a, c), h - 0.3, t - 0.62), at(F, Math.max(a, c), h + 0.72, t - 0.62), at(F, Math.min(a, c), h + 0.72, t - 0.62), -F.nx, 0, -F.nz, TOOTH, 200, L.plaster2, 0); } }
            if (hi > 5 && !R.thin) face(b, P(x0, z0, A, t + 0.12, h0 - 1.0), P(x1, z1, B, t + 0.12, h1 - 1.0), P(x1, z1, B, t, h1 - 0.8), P(x0, z0, A, t, h0 - 0.8), nx, 1, nz, COP, 236, L.plaster, 0);
        }
        if (R.guns) for (const [x, z] of R.guns) if (here(x, z)) {                                          // a gun on its platform of stone behind the wall
            const p = nearest(R, x, z), o1 = R.left ? -1 : 1, nx = -p[3] * o1, nz = p[2] * o1, y = topAt(R, p[0], p[1], nx, nz, ground) - 1.0, cx = p[0] - nx * GUN, cz = p[1] - nz * GUN;
            block(b, cx, cz, p[2], p[3], 2.1, GUN - T / 2, ground(cx, cz) - 1.5, y, RUBD, L.cobble); block(b, cx, cz, p[2], p[3], 2.16, GUN - T / 2 + 0.06, y - 0.16, y + 0.004, COP, L.plaster); bronzeCannon(b, cx - nx * 0.3, y, cz - nz * 0.3, Math.atan2(nz, nx));
        }
    }
}
function nearest(R, x, z) { let best = 1e9, o = null; for (let i = 1; i < R.p.length; i++) { const [ax, az] = R.p[i - 1], [bx, bz] = R.p[i], w = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / w, tz = (bz - az) / w, s = Math.max(0, Math.min(w, (x - ax) * tx + (z - az) * tz)), px = ax + tx * s, pz = az + tz * s, d = Math.hypot(px - x, pz - z); if (d < best) { best = d; o = [px, pz, tx, tz]; } } return o; }

// a solid box that is only solid (or, id > 0, that its place draws): along (tx, tz) from (x, z), w long, t thick; g = the ground it rises from, n floors (0: 2.7 m)
export function solid(lots, x0, z0, x1, z1, t, lo, hi, n, id) {
    const w = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / w * t / 2, nz = (x1 - x0) / w * t / 2, p = [x0 + nx, z0 + nz, x0 - nx, z0 - nz, x1 - nx, z1 - nz, x1 + nx, z1 + nz]; let a = 0; for (let i = 0; i < 8; i += 2) a += p[i] * p[(i + 3) % 8] - p[(i + 2) % 8] * p[i + 1]; if (a < 0) { const q = [p[0], p[1], p[6], p[7], p[4], p[5], p[2], p[3]]; for (let i = 0; i < 8; i++) p[i] = q[i]; }
    lots.push({ p, f: [0], fy: [hi], n, y: lo, s: 0, c: 7, d: REAL, k: packLook({ own: 1, v: id || 0, awn: n ? 0 : 1 }), b: 0, x0: Math.min(p[0], p[2], p[4], p[6]), z0: Math.min(p[1], p[3], p[5], p[7]), x1: Math.max(p[0], p[2], p[4], p[6]), z1: Math.max(p[1], p[3], p[5], p[7]), gate: 2 });
}
export function wallLots(lots, ux, uz, ground) {
    if (lots.some(l => l.gate === 2)) return; const here = (x, z) => x >= ux && x < ux + 64 && z >= uz && z < uz + 64;
    for (const R of RUNS) for (const q of pieces(R)) {
        const [x0, z0, x1, z1, tx, tz] = q; if (!here((x0 + x1) / 2, (z0 + z1) / 2)) continue; const nx = -tz, nz = tx;
        const g = [ground(x0 + nx * 1.5, z0 + nz * 1.5), ground(x1 + nx * 1.5, z1 + nz * 1.5), ground(x0 - nx * 1.5, z0 - nz * 1.5), ground(x1 - nx * 1.5, z1 - nz * 1.5)]; solid(lots, x0, z0, x1, z1, R.thin || T, Math.min(...g) - 0.8, Math.max(...g), R.h > 4 ? 1 : 0);
    }
    for (const R of RUNS) if (R.guns) for (const [x, z] of R.guns) if (here(x, z)) { const p = nearest(R, x, z), o = R.left ? -1 : 1, cx = p[0] + p[3] * o * GUN, cz = p[1] - p[2] * o * GUN, g = ground(cx, cz); solid(lots, cx - p[2] * 2.1, cz - p[3] * 2.1, cx + p[2] * 2.1, cz + p[3] * 2.1, GUN * 2 - T, g - 1.5, g, 1); }
    for (const G of GATES) if (here(G.x, G.z)) gateSolid(lots, G, ground);
}

// ---- the gates
const gateGround = (G, ground) => Math.max(ground(G.x + G.tz * G.d * 0.6, G.z - G.tx * G.d * 0.6), ground(G.x, G.z), ground(G.x - G.tz * G.d * 0.6, G.z + G.tx * G.d * 0.6));
function gateSolid(lots, G, ground) {
    const g = gateGround(G, ground); for (const k of [-1, 1]) solid(lots, G.x + G.tx * k * (G.o + 0.05), G.z + G.tz * k * (G.o + 0.05), G.x + G.tx * k * G.w / 2, G.z + G.tz * k * G.w / 2, G.d, g - 2.5, g, G.h > 8 ? 2 : 1);
}
export function gateChunk(b, sb, ground, here) {
    for (const G of GATES) {
        if (!here(G.x, G.z)) continue; const g = gateGround(G, ground), lo = g - 3, w = G.w, m = w / 2, col = G.col, r = G.o, H = g + G.h, top = g + G.arch;
        for (const s of [1, -1]) {                                                                         // both fronts
            const F = line(G.x - G.tx * s * m + G.tz * s * G.d / 2, G.z - G.tz * s * m - G.tx * s * G.d / 2, G.tx * s, G.tz * s, w, g), e = G.kind === 'point' ? r * 0.35 : 0, ys = top - r * 1.05 - (e ? 0.3 : 0), A = archPts(m, r, G.kind === 'horse' ? ys - r * 0.5 : ys, ys, e, 7);
            archWall(sb, F, 0, w, lo, H, A, 0, s > 0 ? G.d : 0, col, L.cobble, 236);
            if (G.kind === 'point') { archBand(b, F, A, 0.5, 0.06, BRICK, L.cobble); boxOn(b, F, m - r - 1.0, m + r + 1.0, top + 0.75, top + 0.95, 0, 0.14, COP, L.plaster); }
            if (G.kind === 'horse') { archBand(b, F, A, 0.32, 0.07, COP, L.plaster); for (const q of [-1, 1]) boxOn(b, F, m + q * (r + 0.75) - 0.16, m + q * (r + 0.75) + 0.16, g, top + 1.0, 0, 0.12, COP, L.plaster); boxOn(b, F, m - r - 0.91, m + r + 0.91, top + 0.72, top + 1.0, 0, 0.14, COP, L.plaster); }
            if (G.kind === 'plain') archBand(b, F, A, 0.26, 0.05, COP, L.plaster);
            const n = Math.max(2, Math.round(w / 1.5)), u = w / n; for (let k = 0; k < n; k++) { boxOn(b, F, (k + 0.18) * u, (k + 0.82) * u, H, H + 0.72, -0.5, 0, TOOTH, L.plaster2); face(b, at(F, (k + 0.18) * u, H, -0.5), at(F, (k + 0.82) * u, H, -0.5), at(F, (k + 0.82) * u, H + 0.72, -0.5), at(F, (k + 0.18) * u, H + 0.72, -0.5), -F.nx, 0, -F.nz, TOOTH, 200, L.plaster2, 0); }
            if (s > 0) { flat(sb, F, 0, w, -G.d, 0, H, true, COP, 240, L.plaster, 0); side(sb, F, 0, lo, H, 0, -G.d, -1, col, 222, L.cobble, 0); side(sb, F, w, lo, H, 0, -G.d, 1, col, 222, L.cobble, 0); }
        }
    }
}

export const ramparts = {
    id: 'ramparts', box: [-336, -996, 340, -300], things: [], draw: {}, gates: wallLots,
    chunk(b, bA, sb, ux, uz, ground, here) { wallChunk(b, bA, sb, ux, uz, ground, here); gateChunk(b, sb, ground, here); }
};
