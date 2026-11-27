// Street lamps and palm trees, built into the chunks' meshes (no textures: shapes + shader patterns).
import { rng } from '../engine/math.js';
import { K } from './materials.js';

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
    if (glow) glow.push(lx, y + 0.05, lz, 7.5, 255, 190, 120);                               // the pool of light at night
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
function frond(b, x, y, z, ca, sa, rise, len, wid, col) {
    const seg = 7, px = -sa, pz = ca, base = b.n;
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
