// Street lamps and palm trees, built into the chunks' meshes (no textures: shapes + shader patterns).
import { rng } from '../engine/math.js';
import { K, L } from './materials.js';

// a tube from (x0,y0,z0) to (x1,y1,z1), radius r0 -> r1, n sides
export function tube(b, x0, y0, z0, x1, y1, z1, r0, r1, n, col, ao0, ao1, kind, v0, v1) {
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    // two axes across the tube
    let ax = -dz, ay = 0, az = dx; if (Math.abs(dy) > 0.9) { ax = 1; ay = 0; az = 0; }
    let al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
    const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax;
    const base = b.n;
    for (let i = 0; i <= n; i++) {
        const t = i / n * 6.2832, c = Math.cos(t), s = Math.sin(t);
        const nx = ax * c + bx * s, ny = ay * c + by * s, nz = az * c + bz * s;
        b.v(x0 + nx * r0, y0 + ny * r0, z0 + nz * r0, nx, ny, nz, i / n, v0 || 0, col[0], col[1], col[2], ao0, 0, kind, 0, 0);
        b.v(x1 + nx * r1, y1 + ny * r1, z1 + nz * r1, nx, ny, nz, i / n, v1 || 0, col[0], col[1], col[2], ao1, 0, kind, 0, 0);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2; b.quad(a, a + 2, a + 3, a + 1); }
}

const IRON = [30, 42, 38];
export function lamp(b, x, y, z, dx, dz, glow) {
    tube(b, x, y, z, x, y + 0.55, z, 0.24, 0.2, 8, IRON, 150, 210, K.paint);           // base
    tube(b, x, y + 0.55, z, x, y + 6.6, z, 0.11, 0.065, 8, IRON, 210, 240, K.paint);    // pole
    // the arm curves out toward the street
    let px = x, py = y + 6.6, pz = z;
    const pts = [[0.25, 0.25], [0.6, 0.38], [1.0, 0.4], [1.3, 0.32]];
    for (const [o, up] of pts) { const nx = x + dx * o, ny = y + 6.6 + up, nz = z + dz * o; tube(b, px, py, pz, nx, ny, nz, 0.05, 0.045, 6, IRON, 230, 240, K.paint); px = nx; py = ny; pz = nz; }
    // the lantern: a cap, warm glass, a finial
    const lx = x + dx * 1.35, lz = z + dz * 1.35, ly = y + 6.85;
    tube(b, lx, ly + 0.05, lz, lx, ly - 0.12, lz, 0.05, 0.32, 6, IRON, 240, 230, K.paint);
    tube(b, lx, ly - 0.12, lz, lx, ly - 0.6, lz, 0.26, 0.16, 6, [255, 214, 150], 255, 255, K.light);
    tube(b, lx, ly - 0.6, lz, lx, ly - 0.7, lz, 0.16, 0.05, 6, IRON, 200, 200, K.paint);
    // at night (owner 2026-11-28 on the TV: "the streets are very dark, the lights very dim", then "wider, softer, a little
    // dimmer, natural"): a wide soft pool of light laid on the ground (world.js), and a halo round the lantern; x, y, z,
    // radius, colour, how strong (0..255), kind (0 pool, 1 halo)
    if (glow) glow.push(lx, y + 0.05, lz, 14, 255, 198, 132, 105, 0, lx, ly - 0.38, lz, 1.4, 255, 205, 150, 95, 1);
}

export function palm(b, bA, x, y, z, seed) {
    const R = rng(seed * 7919 + 13);
    const h = 8 + R() * 4, lean = (R() - 0.5) * 0.08, la = R() * 6.28;
    const lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
    const trunk = [124, 108, 88];
    const seg = 8;
    let px = x, py = y, pz = z;
    for (let i = 1; i <= seg; i++) {
        const t = i / seg, cx = x + lx * h * t * t, cz = z + lz * h * t * t, cy = y + h * t;
        const r0 = 0.36 - 0.13 * (i - 1) / seg, r1 = 0.36 - 0.13 * t;
        tube(b, px, py, pz, cx, cy, cz, r0, r1, 9, trunk, i === 1 ? 140 : 200, 225, K.trunk, (py - y) / 1, (cy - y) / 1);
        px = cx; py = cy; pz = cz;
    }
    // a dark knob of old leaf bases under the crown
    tube(b, px, py - 0.6, pz, px, py + 0.35, pz, 0.32, 0.18, 9, [96, 80, 58], 170, 200, K.trunk, 0, 2);
    if (!bA) return;
    const n = 16 + Math.floor(R() * 5);
    for (let f = 0; f < n; f++) {
        const az = f / n * 6.2832 + R() * 0.3, ca = Math.cos(az), sa = Math.sin(az);
        const rise = 0.65 - R() * 1.0, len = 3.0 + R() * 1.4, wid = 0.75 + R() * 0.35;
        const green = R() < 0.15 ? [120, 106, 62] : [62 + R() * 22 | 0, 88 + R() * 20 | 0, 46 + R() * 14 | 0];
        frond(bA, px, py + 0.25, pz, ca, sa, rise, len, wid, green);
    }
}
// one frond: a curved strip (u along it, v across) whose leaflets the cut-out shader draws
export function frond(b, x, y, z, ca, sa, rise, len, wid, col, segs) {
    const seg = segs || 7, px = -sa, pz = ca, base = b.n;
    for (let i = 0; i <= seg; i++) {
        const t = i / seg, d = len * t;
        const yy = y + d * rise - 1.4 * t * t * len * 0.35;                 // up, then drooping
        const cx = x + ca * d, cz = z + sa * d;
        const w = wid * (t < 0.15 ? t / 0.15 : 1) * 0.5;
        const sag = 0.18 * w;                                                  // the frond folds a little along its middle
        const ny = 0.9, nx = ca * 0.3, nz = sa * 0.3;
        b.v(cx - px * w, yy - sag, cz - pz * w, nx, ny, nz, t, 0, col[0], col[1], col[2], 170 + 80 * t | 0, 0, K.cut, 0, 2);
        b.v(cx + px * w, yy - sag, cz + pz * w, nx, ny, nz, t, 1, col[0], col[1], col[2], 170 + 80 * t | 0, 0, K.cut, 0, 2);
    }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; b.quad(a, a + 2, a + 3, a + 1); }
}

// (0.84.0) the scrub of the open country (mastic, broom, heather): a low dome of leaves without a trunk, 30 triangles and a few leaves
function shrub(b, bA, x, y, z, seed, r) {
    const R = rng(seed * 6151 + 5), h = r * (0.8 + R() * 0.5), k = R(), g = k < 0.55 ? [56 + R() * 12 | 0, 76 + R() * 12 | 0, 40] : k < 0.85 ? [82 + R() * 12 | 0, 92 + R() * 10 | 0, 52] : [122, 114, 70], dk = leaves.k ? 0.62 : 1, base = b.n, NS = 6;
    for (let j = 0; j < 3; j++) for (let i = 0; i <= NS; i++) { const q = i / NS * 6.2832 + seed, c = Math.cos(q), s = Math.sin(q), e = [0.86, 1, 0.52][j] * r * (1 + (i % NS === 0 ? 0 : 0.13 * Math.sin(i * 2.4 + seed))), n = [0.1, 0.45, 0.85][j], m = Math.sqrt(1 - n * n); b.v(x + c * e, y + [-0.25, 0.45, 0.88][j] * h, z + s * e, c * m, n, s * m, i * r * 0.5, j * h * 0.4, g[0] * 1.45 * dk | 0, g[1] * 1.4 * dk | 0, g[2] * 1.35 * dk | 0, 120 + 55 * j, L.grass, 0, 0, 0); }
    for (let j = 0; j < 2; j++) for (let i = 0; i < NS; i++) { const a = base + j * (NS + 1) + i; b.quad(a, a + 1, a + NS + 2, a + NS + 1); }
    { const t = b.v(x, y + h, z, 0, 1, 0, 0.5, 0.5, g[0] * 1.5 * dk | 0, g[1] * 1.45 * dk | 0, g[2] * 1.4 * dk | 0, 245, L.grass, 0, 0, 0), a = base + 2 * (NS + 1); for (let i = 0; i < NS; i++) b.tri(a + i, a + i + 1, t); }
    if (!bA) return; for (let i = 0; i < (leaves.k ? 8 : 4); i++) {
        const q = seed + i * 1.6 + R(), c = Math.cos(q), s = Math.sin(q), e = 0.35 + R() * 0.45, w = r * (0.55 + R() * 0.25), px = x + c * r * 0.72, py = y + h * e, pz = z + s * r * 0.72, V = (u, v) => bA.v(px - s * u * w, py + v * w * 0.8, pz + c * u * w, c * 0.6, 0.7, s * 0.6, u * 0.5 + 0.5, v * 0.5 + 0.5, g[0] * 1.08 | 0, g[1] * 1.08 | 0, g[2], 215, 0, K.cut, (seed + i * 37) & 255, 3), a0 = V(-1, -1), a1 = V(1, -1), a2 = V(1, 1), a3 = V(-1, 1); bA.quad(a0, a1, a2, a3);
    }
}
// (0.84.0) a tree of the woods at the cape: a stone pine's flat dark parasol on a bare trunk, or a eucalyptus's high pale crown; as cheap as a street tree
function pine(b, bA, x, y, z, seed, maxR) {
    const R = rng(seed * 7919 + 11), eu = R() > 0.7, cr = maxR * (eu ? 0.72 : 1), H = (eu ? 7.5 : 5) + R() * 3, ch = cr * (eu ? 1.05 : 0.4), la = R() * 6.28, ln = 0.3 + R() * 0.7, tx = x + Math.cos(la) * ln, tz = z + Math.sin(la) * ln, cy = y + H + ch * 0.5;
    const g = eu ? [72 + R() * 12 | 0, 100 + R() * 12 | 0, 68] : [50 + R() * 12 | 0, 78 + R() * 14 | 0, 40], T = eu ? [176, 160, 140] : [104, 74, 56];
    tube(b, x, y - 0.3, z, tx, y + H, tz, 0.26, 0.17, 6, T, 150, 200, K.paint);
    const NS = 9, NR = 4, base = b.n, dk = leaves.k ? 0.62 : 1; for (let j = 0; j <= NR; j++) { const v = j / NR, ph = (v - 0.5) * Math.PI, cp = Math.cos(ph), sp = Math.sin(ph); for (let i = 0; i <= NS; i++) { const q = i / NS * 6.2832, nx = Math.cos(q) * cp, nz = Math.sin(q) * cp, r = cr * 0.86 * (1 + (i % NS === 0 ? 0 : 0.1 * Math.sin(i * 2.4 + seed))); b.v(tx + nx * r, cy + sp * ch * (sp < 0 ? 0.55 : 0.85), tz + nz * r, nx, sp, nz, i * cr * 0.42, v * cr, g[0] * 1.5 * dk | 0, g[1] * 1.45 * dk | 0, g[2] * 1.35 * dk | 0, 90 + 150 * v | 0, L.grass, 0, 0, 0); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const a = base + j * (NS + 1) + i; b.quad(a, a + 1, a + NS + 2, a + NS + 1); }
    if (!bA) return; const n = leaves.k ? 44 : 22; for (let k = 0; k < n; k++) {
        const q = R() * 6.2832, e = k < n * 0.6 ? R() * 0.5 : 0.5 + R() * 0.5, d = Math.sqrt(1 - e * e), ox = Math.cos(q) * d, oz = Math.sin(q) * d, px = tx + ox * cr * 0.93, py = cy + e * ch * 0.85, pz = tz + oz * cr * 0.93, s = 1.3 + R() * 0.7, w = R() * 6.28, c = Math.cos(w), sn = Math.sin(w), C = [g[0] * (0.9 + R() * 0.3) | 0, g[1] * (0.9 + R() * 0.3) | 0, g[2]];
        const ux = -Math.sin(q) * c, uy = sn, uz = Math.cos(q) * c, vx = Math.sin(q) * sn * (1 - e) - ox * e * c, vy = c * (1 - e * 0.7), vz = -Math.cos(q) * sn * (1 - e) - oz * e * c, Q = (su, sv) => bA.v(px + (ux * su + vx * sv) * s, py + (uy * su + vy * sv) * s * 0.7, pz + (uz * su + vz * sv) * s, ox * 0.7, e * 0.7 + 0.4, oz * 0.7, su * 0.5 + 0.5, sv * 0.5 + 0.5, C[0], C[1], C[2], 170 + 70 * e | 0, 0, K.cut, (seed + k * 37) & 255, 3), a0 = Q(-1, -1), a1 = Q(1, -1), a2 = Q(1, 1), a3 = Q(-1, 1); bA.quad(a0, a1, a2, a3);
    }
}
// A street tree (ficus, plane, orange tree: Tangier's pavements): a trunk that forks into three branches, a solid crown
// (an ellipsoid, so nothing shows through it from afar) and leaf-cluster cards around it whose leaves the cut-out shader
// draws (extra 3). Far away (beyond the cut-out distance) only the trunk and the solid crown are drawn: a cheap LOD for free.
const BARK = [92, 80, 66];
// (0.78.0) leaves.k: 1 = the Console level: a crown full of leaves all round, its middle dark behind them
export const leaves = { k: 0 };
export function tree(b, bA, x, y, z, seed, maxR) {
    if (maxR > 4) return pine(b, bA, x, y, z, seed, maxR); if (maxR < 1.4) return shrub(b, bA, x, y, z, seed & 255, maxR);
    const R = rng(seed * 104729 + 7);
    const kind = R();                                                    // 0..0.55 ficus (dark, round), ..0.85 plane (lighter, taller), else orange tree (small)
    const small = kind > 0.85;
    const h0 = small ? 1.6 : 2.4 + R() * 0.6;                           // where the trunk forks
    const cr = Math.min(maxR || 3, small ? 1.5 + R() * 0.3 : 2.1 + R() * 0.7), cy = y + h0 + (small ? 1.2 : 1.8 + R() * 0.6), ch = cr * (small ? 0.85 : 0.8);
    const green = kind < 0.55 ? [52 + R() * 14 | 0, 84 + R() * 16 | 0, 44 + R() * 10 | 0] : kind < 0.85 ? [78 + R() * 16 | 0, 108 + R() * 16 | 0, 56 + R() * 12 | 0] : [46, 92, 44];
    const lean = (R() - 0.5) * 0.25, la = R() * 6.28, tx = x + Math.cos(la) * lean, tz = z + Math.sin(la) * lean;
    tube(b, x, y - 0.1, z, tx, y + h0, tz, small ? 0.11 : 0.17, small ? 0.08 : 0.12, 7, BARK, 150, 210, K.paint);
    for (let k = 0; k < 3; k++) {                                       // three branches up into the crown
        const a = la + k * 2.094 + R() * 0.5, d = cr * 0.45;
        tube(b, tx, y + h0 - 0.05, tz, tx + Math.cos(a) * d, cy - ch * 0.15, tz + Math.sin(a) * d, small ? 0.07 : 0.1, 0.05, 5, BARK, 180, 200, K.paint);
    }
    // the solid crown: an ellipsoid, darker underneath
    const NS = 9, NR = 5, base = b.n, dk = leaves.k ? 0.62 : 1, dark = [green[0] * 1.55 * dk | 0, green[1] * 1.5 * dk | 0, green[2] * 1.4 * dk | 0];
    for (let j = 0; j <= NR; j++) {
        const v = j / NR, ph = (v - 0.5) * Math.PI, cp = Math.cos(ph), sp = Math.sin(ph);
        for (let i = 0; i <= NS; i++) {
            const th = i / NS * 6.2832, nx = Math.cos(th) * cp, nz = Math.sin(th) * cp, ny = sp;
            const r = cr * 0.82 * (1 + (R() - 0.5) * 0.12);
            b.v(tx + nx * r, cy + ny * ch * 0.82, tz + nz * r, nx, ny, nz, i * cr * 0.42, v * cr * 1.3, dark[0], dark[1], dark[2], 120 + 120 * v | 0, L.grass, 0, 0, 0);          // (0.80.0: leaves' texture, matt: it shone like plastic)
        }
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const a = base + j * (NS + 1) + i; b.quad(a, a + 1, a + NS + 2, a + NS + 1); }
    if (!bA) return;
    // leaf clusters: cards on the crown's surface, facing out; their normals point out of the crown for a soft round light
    const n0 = small ? 10 : 15 + Math.floor(R() * 5), n = leaves.k ? n0 + (small ? 26 : 46) : n0;
    for (let k = 0; k < n; k++) {
        const th = R() * 6.2832, ph = k < n0 ? (R() * 1.3 - 0.45) * 1.2 : Math.asin(R() * 1.9 - 1), cp = Math.cos(ph);
        const ox = Math.cos(th) * cp, oy = Math.sin(ph), oz = Math.sin(th) * cp;
        const px = tx + ox * cr * 0.95, py = cy + oy * ch * 0.95, pz = tz + oz * cr * 0.95;
        const s = (small ? 0.9 : 1.25) + R() * 0.45;
        // two axes across the card (around the outward direction), turned at random
        let ax = -oz, az = ox, ay = 0; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        const bx = oy * az - oz * ay, by = oz * ax - ox * az, bz = ox * ay - oy * ax;
        const rot = R() * 6.28, c = Math.cos(rot), sn = Math.sin(rot);
        const ux = ax * c + bx * sn, uy = ay * c + by * sn, uz = az * c + bz * sn, vx = -ax * sn + bx * c, vy = -ay * sn + by * c, vz = -az * sn + bz * c;
        const col = [green[0] * (0.9 + R() * 0.25) | 0, green[1] * (0.9 + R() * 0.25) | 0, green[2] * (0.9 + R() * 0.2) | 0];
        const nx = ox * 0.8, ny = oy * 0.8 + 0.35, nz = oz * 0.8, ao = 150 + 90 * (oy * 0.5 + 0.5) | 0, seedC = (seed + k * 37) & 255;
        const q = (su, sv) => bA.v(px + (ux * su + vx * sv) * s, py + (uy * su + vy * sv) * s, pz + (uz * su + vz * sv) * s, nx, ny, nz, su * 0.5 + 0.5, sv * 0.5 + 0.5, col[0], col[1], col[2], ao, 0, K.cut, seedC, 3);
        const a0 = q(-1, -1), a1 = q(1, -1), a2 = q(1, 1), a3 = q(-1, 1);
        bA.quad(a0, a1, a2, a3);
    }
}
