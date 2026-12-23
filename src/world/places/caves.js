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
import { CAVE } from './cave-line.js';

const OCHRE = [188, 136, 78], ROCK = [162, 145, 119], ROCK_D = [138, 122, 100], BRICK = [170, 112, 76], CLAY = [178, 100, 62], STRAW = [170, 148, 108], SKY = [196, 224, 236];
const noise = (i, j, k) => { const q = Math.sin(i * 127.1 + j * 311.7 + (k || 0) * 74.7) * 43758.5453; return q - Math.floor(q); };
// the cave's line in small steps: [x, z, half width, floor, ceiling, dx, dz]
const steps = (n) => { const o = []; for (let i = 0; i < CAVE.length - 1; i++) for (let k = 0; k < n; k++) o.push(mix(i, k / n)); o.push(mix(CAVE.length - 2, 1)); return o; };
function mix(i, t) { const a = CAVE[i], b = CAVE[i + 1], q = a.map((v, k) => v + (b[k] - v) * t), l = Math.hypot(b[0] - a[0], b[1] - a[1]); q.push((b[0] - a[0]) / l, (b[1] - a[1]) / l); return q; }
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
function cave(b, bA, lot, lod) {
    const ST = steps(lod ? 1 : 4), m = lod ? 6 : 14, R = rng(83), l = quadsOf(SH, 'cave');
    const P = (q, i, j, out) => {                                               // a point of the ring q: j from its left foot over the ceiling to its right foot
        const a = Math.PI * j / m, w = q[2] + (out ? 1.92 + noise(i, j, 5) * 1.1 : 0.1), H = q[4] - q[3] + (out ? 1.15 + noise(i, j, 6) * 0.8 : 1.15), n = out || j === 0 || j === m ? 0 : (noise(i, j) - 0.25) * 0.5, s = Math.sin(a);
        return [q[0] - q[6] * -Math.cos(a) * (w - n), (out ? q[3] - 3.2 : q[3] - 0.9) + (H - n + (out ? 2 : 0)) * Math.pow(s, 0.5) + (out ? 1.2 * (s > 0.01 ? 1 : 0) : 0), q[1] + q[5] * -Math.cos(a) * (w - n)];
    };
    const mid = (p, q, r, s) => [(p[0] + q[0] + r[0] + s[0]) / 4, (p[1] + q[1] + r[1] + s[1]) / 4, (p[2] + q[2] + r[2] + s[2]) / 4];
    for (let i = 0; i < ST.length - 1; i++) {
        const A = ST[i], B = ST[i + 1], ax = (A[0] + B[0]) / 2, ay = (A[3] + A[4]) / 2, az = (A[1] + B[1]) / 2, day = Math.max(0, 1 - Math.min(i, ST.length - 2 - i) / (lod ? 2 : 7));
        for (let j = 0; j < m; j++) {
            const p = P(A, i, j), q = P(B, i + 1, j), r = P(B, i + 1, j + 1), s = P(A, i, j + 1), c = mid(p, q, r, s), k = 0.74 + noise(i, j, 2) * 0.34, foot = Math.abs(j + 0.5 - m / 2) / (m / 2), warm = foot * foot;
            face(b, p, q, r, s, ax - c[0], ay - c[1], az - c[2], [Math.min(255, (OCHRE[0] * (0.7 + warm * 0.45)) * k) | 0, Math.min(255, (OCHRE[1] * (0.68 + warm * 0.4)) * k) | 0, (OCHRE[2] * (0.7 + warm * 0.2)) * k | 0], Math.min(238, 104 + warm * 100 + day * 60) | 0, L.curb, 0);
            // the scallops: a shallow lip in every second stone
            if (!lod && j > 0 && j < m - 1 && (i + j) % 2 === 0) { const e = 0.07, u = [c[0] + (ax - c[0]) * e * 0.4, c[1] - 0.05, c[2] + (az - c[2]) * e * 0.4]; face(b, p, q, u, u, ax - c[0], -0.6, az - c[2], [OCHRE[0] * 0.78 | 0, OCHRE[1] * 0.72 | 0, OCHRE[2] * 0.66 | 0], 112 + warm * 60 | 0, L.curb, 0); }
        }
        const mo = lod ? 5 : 8, Q = (S, ii, j) => { const jj = j * m / mo; return P(S, ii, jj, 1); };
        for (let j = 0; j < mo; j++) { const p = Q(A, i, j), q = Q(B, i + 1, j), r = Q(B, i + 1, j + 1), s = Q(A, i, j + 1), c = mid(p, q, r, s), k = 0.8 + noise(i, j, 9) * 0.35, C = noise(i, j, 11) > 0.7 ? ROCK_D : ROCK; face(b, p, q, r, s, c[0] - ax, Math.max(0.2, c[1] - ay), c[2] - az, [C[0] * k | 0, C[1] * k | 0, C[2] * k | 0], 226, L.plaster2, 0); }
    }
    // the two ends: the rock between the hall and the open air
    for (const e of [0, ST.length - 1]) { const q = ST[e], s = e ? 1 : -1; for (let j = 0; j < m; j++) { const a = P(q, e, j), c = P(q, e, j + 1), o = P(q, e, j, 1), u = P(q, e, j + 1, 1), k = 0.86 + noise(j, e, 3) * 0.2; face(b, a, c, u, o, q[5] * s, 0.05, q[6] * s, [ROCK[0] * k | 0, ROCK[1] * k | 0, ROCK[2] * k | 0], 220, L.plaster2, 0); } }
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
    for (let i = 6; i < ST.length - 5; i += 5) { const q = ST[i]; for (const s of [-1, 1]) { const x = q[0] + q[6] * s * (q[2] - 0.35), z = q[1] - q[5] * s * (q[2] - 0.35); boxOn(b, line(x - 0.14, z, 1, 0, 0.28, q[3]), 0, 0.28, q[3] - 0.05, q[3] + 0.1, -0.2, 0, [250, 226, 170], 0, K.light); } }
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
    for (let i = 0; i < 8; i++) P('u', -11519 - R() * 22, 2336 + R() * 26, i % 2 ? R() * 3 + 0.1 : 0); for (const [x, z] of [[-11480.6, 2260.6], [-11475.2, 2274.4], [-11491, 2263], [-11499, 2270]]) P('L', x, z); for (const [x, z, a] of [[-11494, 2278, 0.8], [-11488, 2284, 0.8]]) P('b', x, z, a);
}
export default { id: 'caves', box: [-11640, 2180, -11380, 2440], draw: { 83: cave, 86: () => {} }, things, kit: { u: parasol, k: sit } };
