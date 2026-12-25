// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) The Caves of Hercules, shaped from photos (Wikimedia Commons; looked at, nothing copied): the way in past the brick pier with its clay jars, the
// hall whose ochre walls are scalloped where millstones were cut out of them, lamps along its foot, the opening on the Atlantic in the shape of Africa with the small hole beside it; outside the
// straw parasols and the cafe's plastic chairs on the rocks. The line of the cave: cave-line.js; the ground, the terraces and the solid walls: tools/lib/real-cape.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { face, at, boxOn, lathe } from '../realfront.js';
import { tube } from '../props.js';
import { table, chair } from '../terrace.js';
import { newSheet, quadsOf, put, txt, board } from '../sheets.js';
import { line } from '../placekit.js';
import { CAVE, HALL } from './cave-line.js';

const OCHRE = [188, 136, 78], ROCK = [162, 145, 119], ROCK_D = [138, 122, 100], BRICK = [170, 112, 76], CLAY = [178, 100, 62], STRAW = [170, 148, 108], SKY = [196, 224, 236];
const noise = (i, j, k) => { const q = Math.sin(i * 127.1 + j * 311.7 + (k || 0) * 74.7) * 43758.5453; return q - Math.floor(q); };
// the cave's line in small steps: [x, z, half width, floor, ceiling, dx, dz]
const steps = (LINE, n) => { const o = []; for (let i = 0; i < LINE.length - 1; i++) for (let k = 0; k < n; k++) o.push(mix(LINE, i, k / n)); o.push(mix(LINE, LINE.length - 2, 1)); return o; };
function mix(LINE, i, t) { const a = LINE[i], b = LINE[i + 1], q = a.map((v, k) => v + (b[k] - v) * t), l = Math.hypot(b[0] - a[0], b[1] - a[1]); q.push((b[0] - a[0]) / l, (b[1] - a[1]) / l); return q; }
// Africa as it is seen from inside (mirrored): the outline of the opening, x to the right, y up, both 0..1 of its half width and height
const AFRICA = [[-0.05, 1], [0.25, 0.98], [0.52, 0.91], [0.64, 0.82], [0.84, 0.74], [0.9, 0.67], [0.7, 0.63], [0.4, 0.615], [0.24, 0.57], [0.2, 0.48], [0.14, 0.4], [0.2, 0.33], [0.3, 0.24], [0.28, 0.12], [0.1, 0.02], [-0.22, 0], [-0.5, 0.05], [-0.58, 0.14], [-0.42, 0.24], [-0.4, 0.36], [-0.5, 0.46], [-0.72, 0.56], [-0.6, 0.64], [-0.74, 0.73], [-0.52, 0.82], [-0.38, 0.93]];
// how far that outline is from its middle in the direction a
const CX = -0.1, CY = 0.44;
function reach(a) {
    const c = Math.cos(a), s = Math.sin(a); let best = 9;
    for (let i = 0; i < AFRICA.length; i++) { const p = AFRICA[i], q = AFRICA[(i + 1) % AFRICA.length], x0 = p[0] - CX, y0 = (p[1] - CY) * 2, ex = q[0] - p[0], ey = (q[1] - p[1]) * 2, d = c * ey - s * ex; if (Math.abs(d) < 1e-9) continue; const t = (x0 * ey - y0 * ex) / d, u = (x0 * s - y0 * c) / d; if (t > 0 && u >= 0 && u <= 1 && t < best) best = t; }
    return best === 9 ? 0.3 : best;
}

// a standing rock: rings that draw in toward a blunt head, every corner pushed in or out; (ux, uz) = the way its ru runs
function rock(b, x, y, z, ux, uz, ru, rd, h, m, n, seed) {
    const V = (i, j) => { const t = i / n, e = 1 + (noise(i, j % m, seed) - 0.5) * 0.3, r = Math.pow(1 - Math.pow(t, 3), 0.55) * (1.12 - t * 0.12) * e, a = j / m * 6.283185, c = Math.cos(a) * r * ru, s = Math.sin(a) * r * rd; return [x + ux * c - uz * s, y + h * (t + (t > 0 && t < 1 ? (noise(i, j % m, seed + 3) - 0.5) * 0.5 / n : 0)), z + uz * c + ux * s]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = V(i, j), q = V(i, j + 1), r = V(i + 1, j + 1), s = V(i + 1, j), k = 0.82 + noise(i, j, seed + 5) * 0.3, C = noise(i, j, seed + 7) > 0.75 ? ROCK_D : ROCK; face(b, p, q, r, s, (p[0] + q[0]) / 2 - x, (i + 1 === n ? 1.5 : 0.35) * ru, (p[2] + q[2]) / 2 - z, [C[0] * k | 0, C[1] * k | 0, C[2] * k | 0], 226, L.plaster2, 0); }
}
// (0.85.0) the terrace over the halls lies at TERR: seen from it the rock must stand out of the ground, or each hall is a walled pit with stones at its bottom. lift = how much higher the first hall's
// outer rock is (not at the way in nor at the mouth over the sea, which are seen from below)
const TERR = -45.6, ramp = (v) => Math.max(0, Math.min(1, v)), lift = (q) => ramp((-11510 - q[0]) / 6) * ramp((q[0] + 11557) / 7);
// a hall along its line ST (small steps): the ochre rock inside, the grey rock outside; i0 = where its noise starts; no face where hole(c, out) says so
const P3 = (q, i, j, m, out) => {                                               // a point of the ring q: j from its left foot over the ceiling to its right foot
    const a = Math.PI * j / m, w = q[2] + (out ? 1.92 + noise(i, j, 5) * 1.1 : -0.2),      // (0.85.0: -0.2, was 0.1: the edge of the pit the floor lies in came through the rock)
         H = q[4] - q[3] + (out ? 1.15 + noise(i, j, 6) * 0.8 : 1.15), n = out || j === 0 || j === m ? 0 : (noise(i, j) - 0.25) * 0.5, s = Math.sin(a), up = out && i < 100 ? lift(q) : 0;      // (from 100 on: the second hall's stones)
    return [q[0] - q[6] * -Math.cos(a) * (w - n), (out ? q[3] - 3.2 : q[3] - 0.9) + (H - n + (out ? 2 + up * 1.5 : 0)) * Math.pow(s, 0.5 - up * 0.3) + (out ? 1.2 * (s > 0.01 ? 1 : 0) : 0), q[1] + q[5] * -Math.cos(a) * (w - n)];
};
function bore(b, ST, i0, lod, hole, shut) {
    const m = lod ? 6 : 14, P = (q, i, j, out) => P3(q, i + i0, j, m, out), mid = (p, q, r, s) => [(p[0] + q[0] + r[0] + s[0]) / 4, (p[1] + q[1] + r[1] + s[1]) / 4, (p[2] + q[2] + r[2] + s[2]) / 4];
    for (let i = 0; i < ST.length - 1; i++) {
        const A = ST[i], B = ST[i + 1], ax = (A[0] + B[0]) / 2, ay = (A[3] + A[4]) / 2, az = (A[1] + B[1]) / 2, day = shut ? 0 : Math.max(0, 1 - Math.min(i, ST.length - 2 - i) / (lod ? 2 : 7));
        for (let j = 0; j < m; j++) {
            const p = P(A, i, j), q = P(B, i + 1, j), r = P(B, i + 1, j + 1), s = P(A, i, j + 1), c = mid(p, q, r, s), k = 0.74 + noise(i + i0, j, 2) * 0.34, foot = Math.abs(j + 0.5 - m / 2) / (m / 2), warm = foot * foot; if (hole(c, false)) continue;
            face(b, p, q, r, s, ax - c[0], ay - c[1], az - c[2], [Math.min(255, (OCHRE[0] * (0.7 + warm * 0.45)) * k) | 0, Math.min(255, (OCHRE[1] * (0.68 + warm * 0.4)) * k) | 0, (OCHRE[2] * (0.7 + warm * 0.2)) * k | 0], Math.min(238, 104 + warm * 100 + day * 60) | 0, L.curb, 0);
            // the scallops: a shallow lip in every second stone
            if (!lod && j > 0 && j < m - 1 && (i + j) % 2 === 0) { const e = 0.07, u = [c[0] + (ax - c[0]) * e * 0.4, c[1] - 0.05, c[2] + (az - c[2]) * e * 0.4]; face(b, p, q, u, u, ax - c[0], -0.6, az - c[2], [OCHRE[0] * 0.78 | 0, OCHRE[1] * 0.72 | 0, OCHRE[2] * 0.66 | 0], 112 + warm * 60 | 0, L.curb, 0); }
        }
        // the foot: a drift of sand against the wall (over the floor's pale edge)
        for (const s of [-1, 1]) { const f = (q, w, h) => [q[0] - q[6] * s * w, q[3] + h, q[1] + q[5] * s * w], v = (i) => noise(i, s, 21) * 0.35, p = f(A, A[2] + 0.1, 0.24), q = f(B, B[2] + 0.1, 0.24), r = f(B, B[2] - 0.55 - v(i + i0 + 1), 0.01), u = f(A, A[2] - 0.55 - v(i + i0), 0.01); if (!hole(mid(p, q, r, u), false)) face(b, p, q, r, u, -(p[0] - u[0]) * 0.3, 1, -(p[2] - u[2]) * 0.3, [150, 118, 80], 138, L.curb, 0); }
        const mo = lod ? 5 : 8, Q = (S, ii, j) => { const jj = j * m / mo; return P(S, ii, jj, 1); };
        for (let j = 0; j < mo; j++) { const p = Q(A, i, j), q = Q(B, i + 1, j), r = Q(B, i + 1, j + 1), s = Q(A, i, j + 1), c = mid(p, q, r, s), k = 0.8 + noise(i + i0, j, 9) * 0.35, C = noise(i + i0, j, 11) > 0.7 ? ROCK_D : ROCK; if (hole(c, true)) continue; face(b, p, q, r, s, c[0] - ax, Math.max(0.2, c[1] - ay), c[2] - az, [C[0] * k | 0, C[1] * k | 0, C[2] * k | 0], 226, L.plaster2, 0); }
    }
    // the second hall's far end: one wall of broken rock across it, a metre before the pit's own end, wider and higher than the hall (the vault's stones close it on every side)
    if (shut) {
        const q = ST[ST.length - 1], W = q[2] + 3.4, nx = lod ? 3 : 8, ny = lod ? 2 : 4, y0 = q[3] - 0.15, H = q[4] + 1.6 - y0, V = (i, j) => { const w = (i / nx * 2 - 1) * W + (i % nx ? (noise(i, j, 33) - 0.5) * 0.9 : 0), d = 1.15 + noise(i, j, 31) * 0.55; return [q[0] - q[6] * w - q[5] * d, y0 + H * j / ny + (j % ny ? (noise(i, j, 35) - 0.5) * 0.5 : 0), q[1] + q[5] * w - q[6] * d]; };
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const p = V(i, j), r = V(i + 1, j), t = V(i + 1, j + 1), u = V(i, j + 1), k = 0.72 + noise(i, j, 37) * 0.34, warm = 1 - j / ny, g = (noise(i, j, 39) - 0.5) * 0.8, e = [Math.min(255, OCHRE[0] * (0.7 + warm * 0.4) * k) | 0, Math.min(255, OCHRE[1] * (0.68 + warm * 0.36) * k) | 0, OCHRE[2] * (0.7 + warm * 0.2) * k | 0], l = 112 + warm * 84 | 0;
            face(b, p, r, t, t, -q[5] - q[6] * g, 0.1, -q[6] + q[5] * g, e, l, L.curb, 0); face(b, p, t, u, u, -q[5] + q[6] * g, -0.1, -q[6] - q[5] * g, e, l, L.curb, 0); }
    }
    // the two ends: the rock between the hall and the open air (shut: the doorway's rock seen from the first hall, and a wall of rock at the far end, both ochre)
    for (const e of [0, ST.length - 1]) { const q = ST[e], s = e ? 1 : -1; for (let j = 0; j < m; j++) {
        const a = P(q, e, j), c = P(q, e, j + 1), k = 0.86 + noise(j, e + i0, 3) * 0.2;
        const o = P(q, e, j, 1), u = P(q, e, j + 1, 1), C = shut && !e ? OCHRE : ROCK; face(b, a, c, u, o, q[5] * s, 0.05, q[6] * s, [C[0] * k | 0, C[1] * k | 0, C[2] * k | 0], shut && !e ? 190 : 220, shut && !e ? L.curb : L.plaster2, 0);
        // the doorway's rock goes on behind the first hall's wall: the stones left out there are larger than the passage
        if (shut && !e) { const f = (v) => [v[0] + (v[0] - q[0]) * 0.55, v[1] + Math.max(0, v[1] - q[3]) * 0.25, v[2] + (v[2] - q[1]) * 0.55]; face(b, o, u, f(u), f(o), -q[5], 0.05, -q[6], [OCHRE[0] * 0.92 * k | 0, OCHRE[1] * 0.88 * k | 0, OCHRE[2] * 0.84 * k | 0], 178, L.curb, 0); } } }
}
// the rock over the second hall as the terrace shows it: a low outcrop, a little wider than the pit the hall lies in, going into the ground on every side
function mound(b, ST, i0, lod) {
    const mo = lod ? 5 : 8, at = (q, d, w, h) => ({ x: q[0] + q[5] * d, z: q[1] + q[6] * d, w, h, dx: q[5], dz: q[6] }), Z = ST[ST.length - 1], A0 = ST[0];
    const G = [at(A0, -0.8, A0[2] * 0.8, 0), ...ST.map(q => at(q, 0, q[2] + 1.1, 1)), at(Z, 0.9, Z[2] + 1.1, 0.9), at(Z, 2, Z[2] * 0.75, 0)];
    const V = (i, j) => { const g = G[i], a = Math.PI * j / mo, w = g.w + noise(i + i0, j, 41) * 0.5, u = Math.cos(a) * w; return [g.x + g.dz * u, TERR - 0.9 + g.h * (2.4 + noise(i + i0, j, 43) * 0.6) * Math.pow(Math.sin(a), 0.5), g.z - g.dx * u]; };
    for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < mo; j++) {
        const p = V(i, j), q = V(i + 1, j), r = V(i + 1, j + 1), s = V(i, j + 1), k = 0.8 + noise(i + i0, j, 9) * 0.35, C = noise(i + i0, j, 11) > 0.7 ? ROCK_D : ROCK, e = i === 0 ? -1 : i > G.length - 4 ? 1 : 0, g = G[i];
        face(b, p, q, r, s, (p[0] + r[0]) / 2 - g.x + g.dx * e * 2, 1.2, (p[2] + r[2]) / 2 - g.z + g.dz * e * 2, [C[0] * k | 0, C[1] * k | 0, C[2] * k | 0], 226, L.plaster2, 0);
    }
}
// is the point c (wider by g) inside a hall's line, from its piece i0 to its piece i1?
function within(LINE, c, g, i0, i1) {
    for (let i = i0; i < i1; i++) { const A = LINE[i], B = LINE[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], t = ((c[0] - A[0]) * dx + (c[2] - A[1]) * dz) / (dx * dx + dz * dz); if (t < -0.15 || t > 1.05) continue;
        const u = Math.max(0, Math.min(1, t)), w = A[2] + (B[2] - A[2]) * u, top = A[4] + (B[4] - A[4]) * u; if (Math.hypot(A[0] + dx * u - c[0], A[1] + dz * u - c[2]) < w + g && c[1] < top + g + 0.2) return true; }
    return false;
}
function cave(b, bA, lot, lod) {
    const ST = steps(CAVE, lod ? 1 : 4), S2 = steps(HALL, lod ? 1 : 4), R = rng(83), l = quadsOf(SH, 'cave');
    bore(b, ST, 0, lod, (c, out) => within(HALL, c, out ? 0.5 : 0.25, 0, 2), false);
    bore(b, S2, 100, lod, (c, out) => out && within(CAVE, c, 0.9, 1, 8), true); mound(b, steps(HALL, lod ? 1 : 2), 100, lod);      // (the stones round it stay: the ground casts no shadow, without them the sun shone into the hall)
    // the opening: a wall of rock with Africa in it, 1.6 m thick; the small hole to its left
    const E = ST[ST.length - 1], n = lod ? 20 : 48, hw = E[2] * 0.86, hh = (E[4] - E[3]) * 0.92, y0 = E[3] + 0.12, rx = -E[6], rz = E[5];              // (rx, rz: to the right for somebody looking out to sea)
    const O = (u, v, d) => [E[0] + rx * u * hw + E[5] * d, y0 + v * hh, E[1] + rz * u * hw + E[6] * d];
    for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.283185, a1 = (i + 1) / n * 6.283185, r0 = reach(a0), r1 = reach(a1), h = (a, r, d) => O(CX + Math.cos(a) * r, CY + Math.sin(a) * r / 2, d), w = (a, d) => { const c = Math.cos(a), s = Math.sin(a), t = Math.min(1.25 / Math.max(0.001, Math.abs(c)), (s > 0 ? 1.4 : 1.1) / Math.max(0.001, Math.abs(s))); return h(a, t, d); };
        face(b, h(a0, r0, -1.6), h(a1, r1, -1.6), w(a1, -1.6), w(a0, -1.6), -E[5], 0, -E[6], [74, 60, 46], 80, L.curb, 0); face(b, h(a0, r0, 0), h(a1, r1, 0), w(a1, 0), w(a0, 0), E[5], 0, E[6], ROCK, 222, L.plaster2, 0);
        const p = h(a0, r0, -1.6), q = h(a1, r1, -1.6), c = O(CX, CY, -0.8); face(b, p, q, h(a1, r1, 0), h(a0, r0, 0), c[0] - p[0], c[1] - p[1], c[2] - p[2], [112, 92, 70], 150, L.curb, 0);
    }
    { const F = line(...((q) => [q[0], q[2]])(O(-0.92, 0, -1.63)), rx, rz, 1, y0); void F; const c = O(-0.82, 0.24, -1.64), N = 9; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, e = (i + 1) / N * 6.2832, v = (t) => [c[0] + rx * Math.cos(t) * 0.2, c[1] + Math.sin(t) * 0.42, c[2] + rz * Math.cos(t) * 0.2]; face(b, c, v(a), v(e), v(e), -E[5], 0, -E[6], SKY, 255, lod ? L.plaster : 0, lod ? 0 : K.paint); } }
    // a rock on the north side of the mouth, up from the water: between the cliff's end and the cave's own rock the lawn and a bare wall showed; and a brow over the mouth
    for (const [u, d, ru, rd, y, top] of [[6.7, -1.9, 2.5, 2.7, -3.4, 14.1], [1.6, -2.4, 4.7, 2.3, 7.7, 3.6]]) rock(b, E[0] + rx * u + E[5] * d, E[3] + y, E[1] + rz * u + E[6] * d, rx, rz, ru, rd, top, lod ? 7 : 12, lod ? 3 : 6, u);
    if (lod) return;
    // lamps along the foot of the walls, a low railing of rope before the opening
    for (const [S, i0, i1, d] of [[ST, 6, ST.length - 5, 5], [S2, 9, S2.length - 2, 4]]) for (let i = i0; i < i1; i += d) { const q = S[i]; for (const s of [-1, 1]) { if (S === ST && within(HALL, [q[0] + q[6] * s * q[2], q[3] + 1, q[1] - q[5] * s * q[2]], 0.6, 0, 2)) continue; const x = q[0] + q[6] * s * (q[2] - 0.72), z = q[1] - q[5] * s * (q[2] - 0.72); boxOn(b, line(x - 0.14, z, 1, 0, 0.28, q[3]), 0, 0.28, q[3] - 0.05, q[3] + 0.1, -0.2, 0, [250, 226, 170], 0, K.light); } }
    { const q = ST[ST.length - 5], N = 5; let px = 0, pz = 0; for (let i = 0; i <= N; i++) { const s = -1 + 2 * i / N, x = q[0] - q[6] * s * (q[2] - 0.5), z = q[1] + q[5] * s * (q[2] - 0.5); tube(b, x, q[3] - 0.1, z, x, q[3] + 0.95, z, 0.05, 0.05, 6, [96, 72, 48], 180, 210, K.paint); if (i) tube(b, px, q[3] + 0.88, pz, x, q[3] + 0.88, z, 0.03, 0.03, 4, [196, 176, 134], 210, 210, K.paint); px = x; pz = z; } }
    // the way in: a pier of thin bricks with a rounded head on each side, three clay jars on the wall, the name over it
    const q = ST[0], u = [q[6], -q[5]]; for (const s of [-1, 1]) {
        const x = q[0] + u[0] * s * 2.3 - q[5] * 0.4, z = q[1] + u[1] * s * 2.3 - q[6] * 0.4, F = line(x - u[0] * 0.55, z - u[1] * 0.55, u[0], u[1], 1.1, q[3]); for (let k = 0; k < 11; k++) boxOn(b, F, k & 1 ? 0.03 : 0, k & 1 ? 1.07 : 1.1, q[3] - 0.4 + k * 0.33, q[3] - 0.08 + k * 0.33, -1.1, k & 1 ? -0.03 : 0, k & 1 ? BRICK : [186, 128, 88], L.plaster);
        lathe(b, x + F.nx * -0.55, q[3] + 3.2, z + F.nz * -0.55, [0.62, 0, 0.6, 0.3, 0.42, 0.62, 0.02, 0.74], 10, BRICK, L.plaster, 0, 232);
    }
    for (let i = 0; i < 3; i++) { const x = q[0] - u[0] * (3.6 + i * 1.15) - q[5] * 0.6, z = q[1] - u[1] * (3.6 + i * 1.15) - q[6] * 0.6; boxOn(b, line(x - 0.6, z, 1, 0, 1.2, q[3]), 0, 1.2, q[3] - 0.5, q[3] + 0.9, -0.5, 0.5, [206, 182, 142], L.curb); lathe(b, x, q[3] + 0.9, z, [0.26, 0, 0.42, 0.28, 0.46, 0.55, 0.36, 0.84, 0.3, 0.9, 0.36, 1.0, 0.3, 1.0, 0.24, 0.86], 12, CLAY, L.plaster, 0, 236); }
    { const F = line(q[0] + u[0] * 1.9 - q[5] * 0.7, q[1] + u[1] * 1.9 - q[6] * 0.7, -u[0], -u[1], 3.8, q[3]), G = F.nx * -q[5] + F.nz * -q[6] > 0 ? F : line(q[0] - u[0] * 1.9 - q[5] * 0.7, q[1] - u[1] * 1.9 - q[6] * 0.7, u[0], u[1], 3.8, q[3]); boxOn(b, G, 0, 3.8, q[4] + 0.5, q[4] + 1.5, -0.2, 0, [92, 66, 44], L.plaster); put(l, 'grotte', G, 0.1, 3.7, q[4] + 0.55, q[4] + 1.45, 0.03, 0.8); }
    void R; void at;
}

// a millstone as they were cut out of the walls for centuries: round, thick, a hole in its middle; a (true) = three on a pile
function stone(b, x, y, z, a, i) {
    const R = rng(i * 13 + 5), n = a ? 3 : 1, r = 0.52 + R() * 0.12; for (let k = 0; k < n; k++) { const c = 0.86 + R() * 0.24, ox = k ? (R() - 0.5) * 0.12 : 0, oz = k ? (R() - 0.5) * 0.12 : 0; lathe(b, x + ox, y - 0.03 + k * 0.2, z + oz, [0.1, 0, r, 0, r, 0.18, r - 0.04, 0.2, 0.1, 0.2, 0.1, 0.02], 14, [178 * c | 0, 142 * c | 0, 96 * c | 0], L.curb, 0, 190); }
    return r;
}
// a low shelf of stone with clay jars
function jars(b, x, y, z, a, i) {
    const c = Math.cos(a), s = Math.sin(a), R = rng(i + 71); boxOn(b, line(x - c * 1.1, z - s * 1.1, c, s, 2.2, y), 0, 2.2, y - 0.2, y + 0.5, -0.32, 0.32, [186, 146, 94], L.curb);
    for (let k = 0; k < 6; k++) { const t = -0.9 + k * 0.36, q = 0.55 + R() * 0.35; lathe(b, x + c * t, y + 0.5, z + s * t, [0.1 * q, 0, 0.2 * q, 0.14 * q, 0.22 * q, 0.3 * q, 0.13 * q, 0.5 * q, 0.16 * q, 0.56 * q, 0.1 * q, 0.5 * q], 9, k % 3 === 1 ? [150, 84, 54] : CLAY, L.plaster, 0, 210); }
    return 0.9;
}

const CHAIR = [[214, 48, 44], [54, 132, 74], [44, 86, 170], [240, 240, 236], [230, 176, 48]];
// a straw parasol on its pole; with a, a table and chairs of coloured plastic under it
function parasol(b, bA, x, y, z, a, i, glow, d) {
    const R = rng(i * 31 + 7), t = (R() - 0.5) * 0.12; tube(b, x, y - 0.3, z, x + t, y + 2.35, z, 0.05, 0.04, 6, [120, 92, 62], 190, 225, K.paint); lathe(b, x + t, y + 1.75, z, [1.32, 0, 1.36, 0.06, 0.8, 0.42, 0.3, 0.68, 0.06, 0.86, 0.01, 0.98], 10, STRAW, L.curb, 0, 232);
    lathe(b, x + t, y + 1.75, z, [0.04, 0.5, 1.3, 0], 10, [108, 90, 62], L.curb, 0, 130); if (!a) return 0.2; return sit(b, bA, x + 0.55, y, z, a, i, glow, d);
}
function sit(b, bA, x, y, z, a, i, glow, d) {
    const col = CHAIR[i % 5]; table(b, x, y, z, 1, 0, 0, 1, CHAIR[(i + 3) % 5], K.paint); for (let k = 0; k < 3; k++) { const e = a + k * 2.1, c = Math.cos(e), s = Math.sin(e); chair(b, x + c * 0.78, y, z + s * 0.78, -c, -s, k === 1 ? CHAIR[(i + 1) % 5] : col, K.paint); if (d.seats && k < 2) d.seats.push(x + c * 0.78, y, z + s * 0.78, Math.atan2(-c, -s), 0); } return 0.45;
}

const SH = newSheet({
    x: -11500, z: 2300, near: 420, box: [-11640, 2180, -11380, 2440], shops: [[-11481.6, 2269.1, 'marina', 4.4, 3.1], [-11475.2, 2304.9, 'sunset', 3.6, 3.1], [-11467.3, 2294.5, 'massira', 3.8, 3.1], [-11473, 2277, 'hercule', 3.6, 3.1]],
    cells: [
        ['grotte', 360, 90, (c, w, h) => board(c, w, h, '#4a3220', '#f1ddb0', 'GROTTES D’HERCULE', 'مغارة هرقل', '#c9a466')], ['marina', 300, 64, (c, w, h) => { c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h); txt(c, 'MARINA HERCULE', w / 2, h * 0.36, 30, '#1f5f96', w * 0.92); txt(c, 'RESTAURANT', w / 2, h * 0.78, 18, '#8a5a2a', w * 0.6, 700); }],
        ['sunset', 220, 60, (c, w, h) => board(c, w, h, '#d9672b', '#fff4dc', 'SUNSET', 'مطعم')], ['massira', 240, 60, (c, w, h) => board(c, w, h, '#f4f2ec', '#1f6f56', 'AL MASSIRA', 'المسيرة', '#1f6f56')], ['hercule', 230, 60, (c, w, h) => board(c, w, h, '#1d4f86', '#ffffff', 'CAFÉ HERCULE', 'مقهى هرقل')]
    ]
});
const things = []; {
    const R = rng(2317), P = (k, x, z, a) => things.push([k, Math.round(x * 10) / 10, Math.round(z * 10) / 10, a || 0]);
    // the terrace of the cafes, then the parasols on the rocks down to the water
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i > 0 || j < 1) P('k', -11500.5 + i * 4.2 + j * 1.2, 2293 + j * 4.2 - i * 0.6 + R() * 0.6, R() * 3); else R(); for (let i = 0; i < 13; i++) { const x = -11519 - R() * 24, z = 2284 + R() * 22; P('u', x > -11530.5 ? x - 13 : x, z, i % 3 ? R() * 3 + 0.1 : 0); }
    for (const [x, z, a] of [[-11512.6, 2365.6, 0], [-11515.6, 2367.4, 2.2], [-11508.2, 2366, 0], [-11509, 2373.2, 2.2], [-11498.9, 2372.6, 0], [-11495.5, 2374, 2.5]]) P('u', x, z, a);      // (0.85.0: past the second hall's rock, on dry ground)
    for (const [x, z, a] of [[-11516.6, 2336.9, 0], [-11511, 2347.8, 1], [-11509.6, 2347.9, 0], [-11506, 2341, 1], [-11503.6, 2348.6, 0], [-11518.3, 2343.6, 0]]) P('q', x, z, a); P('J', -11510.6, 2338.6, 0.35); for (const [x, z] of [[-11480.6, 2260.6], [-11475.2, 2274.4], [-11491, 2263], [-11499, 2270]]) P('L', x, z); for (const [x, z, a] of [[-11494, 2278, 0.8], [-11488, 2284, 0.8]]) P('b', x, z, a);
}
export default { id: 'caves', box: [-11640, 2180, -11380, 2440], draw: { 83: cave, 86: () => {} }, things, kit: { u: parasol, k: sit, q: (b, bA, x, y, z, a, i) => stone(b, x, y, z, a, i), J: (b, bA, x, y, z, a, i) => jars(b, x, y, z, a, i) } };
