// (0.84.0) The camels of Achakar beach: they wait by the road above the sand, a striped rug over the hump, one lying down, for a ride along the sea. Shaped here in code.
import { K, L } from './materials.js';
import { tube } from './props.js';
const FUR = [[186, 148, 100], [166, 124, 80], [204, 172, 128]], RUG = [[172, 40, 44], [236, 226, 204], [34, 40, 88], [226, 146, 44], [172, 40, 44], [40, 104, 74]];
// a body part: an egg; col = a colour or col(j) by its ring
function egg(b, O, x, y, z, rx, ry, rz, tilt, col, NS, NR, from) {
    const [ox, oy, oz, c, s] = O, ct = Math.cos(tilt), st = Math.sin(tilt), base = b.n, v0 = from || 0;
    for (let j = 0; j <= NR; j++) {
        const t = v0 + (1 - v0) * j / NR, ph = (t - 0.5) * Math.PI, cp = Math.cos(ph), sp = Math.sin(ph), C = typeof col === 'function' ? col(j) : col;
        for (let i = 0; i <= NS; i++) {
            const a = i / NS * 6.2832, px = Math.cos(a) * cp * rx, pz = Math.sin(a) * cp * rz, py = sp * ry; let nx = Math.cos(a) * cp / rx, ny = sp / ry, nz = Math.sin(a) * cp / rz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            const qx = x + px * ct - py * st, qy = y + px * st + py * ct, qz = z + pz, mx = nx * ct - ny * st, my = nx * st + ny * ct;
            b.v(ox + qx * c - qz * s, oy + qy, oz + qx * s + qz * c, mx * c - nz * s, my, mx * s + nz * c, i * 0.12, t * 0.8, C[0], C[1], C[2], 130 + 110 * t | 0, L.plaster, 0, 0, 0);
        }
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const a = base + j * (NS + 1) + i; b.quad(a, a + 1, a + NS + 2, a + NS + 1); }
}
// a: where it looks (0 = east); lying: folded legs, the body on the ground
export function camel(b, x, y, z, a, seed, lying) {
    const O = [x, y, z, Math.cos(a), Math.sin(a)], F = FUR[seed % 3], D = F.map(v => v * 0.72 | 0), h = lying ? -0.88 : 0, k = (seed * 0.37) % 1;
    const at = (u, v, w) => [x + u * O[3] - w * O[4], y + v, z + u * O[4] + w * O[3]], leg = (p, q, r0, r1, C) => { const A = at(...p), B = at(...q); tube(b, ...A, ...B, r0, r1, 6, C || F, 170, 220, K.paint); };
    egg(b, O, 0, 1.42 + h, 0, 0.98, 0.42, 0.36, 0.04, F, 12, 7); egg(b, O, -0.08, 1.72 + h, 0, 0.5, 0.42, 0.27, 0, F, 10, 5);                                                        // the body, the hump
    leg([0.78, 1.42 + h, 0], [1.2, 1.36 + h, 0], 0.22, 0.15); leg([1.18, 1.34 + h, 0], [1.42, 1.72 + h, 0.02], 0.16, 0.115); leg([1.41, 1.7 + h, 0.02], [1.46 - k * 0.1, 2.2 + h, 0.04], 0.12, 0.1);   // the neck
    const hx = 1.5 - k * 0.1; egg(b, O, hx + 0.12, 2.24 + h, 0.04, 0.27, 0.13, 0.105, -0.16, F, 8, 5); egg(b, O, hx + 0.34, 2.18 + h, 0.04, 0.12, 0.08, 0.075, -0.2, D, 7, 4);                     // the head, the muzzle
    for (const s of [-1, 1]) { leg([hx - 0.02, 2.32 + h, 0.04 + s * 0.08], [hx - 0.07, 2.42 + h, 0.04 + s * 0.13], 0.035, 0.012, D); egg(b, O, hx + 0.14, 2.29 + h, 0.04 + s * 0.09, 0.028, 0.028, 0.02, 0, [26, 20, 16], 5, 3); }
    if (lying) for (const s of [-1, 1]) { leg([0.62, 0.42, s * 0.26], [0.98, 0.1, s * 0.3], 0.13, 0.085); leg([0.98, 0.09, s * 0.3], [0.42, 0.06, s * 0.33], 0.075, 0.06, D); leg([-0.66, 0.44, s * 0.26], [-0.3, 0.12, s * 0.38], 0.16, 0.09); leg([-0.3, 0.1, s * 0.38], [-0.92, 0.06, s * 0.36], 0.08, 0.06, D); }
    else for (const s of [-1, 1]) for (const [u, w] of [[0.6, 0.2], [-0.66, 0.22]]) { const st = ((seed + (u > 0 ? 1 : 0) + (s > 0 ? 1 : 0)) & 1) * 0.1 - 0.05; leg([u, 1.3, s * w], [u + st, 0.68, s * (w - 0.02)], u > 0 ? 0.12 : 0.17, 0.075); leg([u + st, 0.7, s * (w - 0.02)], [u + st * 0.4, 0.06, s * (w - 0.02)], 0.068, 0.05, D); egg(b, O, u + st * 0.4 + 0.03, 0.05, s * (w - 0.02), 0.13, 0.06, 0.1, 0, D, 7, 3); }
    leg([-0.95, 1.5 + h, 0], [-1.08, 1.0 + h * 0.8, 0.03], 0.035, 0.02, D);                                                                                                              // the tail
    egg(b, O, -0.08, 1.66 + h, 0, 0.62, 0.52, 0.43, 0, j => RUG[(j + seed) % RUG.length], 12, 9, 0.42);                                                                                    // the rug in its stripes
    const P = at(hx + 0.3, 2.14 + h, 0.05), Q = at(0.75, 1.5 + h, 0.3), M = [(P[0] + Q[0]) / 2, Math.min(P[1], Q[1]) - 0.12, (P[2] + Q[2]) / 2]; tube(b, ...P, ...M, 0.012, 0.012, 4, RUG[seed % 2 ? 0 : 3], 200, 230, K.paint); tube(b, ...M, ...Q, 0.012, 0.012, 4, RUG[seed % 2 ? 0 : 3], 200, 230, K.paint);   // the rope
}
