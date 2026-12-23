// Café terraces (Phase 2, smart NPCs keep routines: DESIGN.md 16b): in front of some shops of the centre, the medina and
// the corniche, where the pavement is wide enough (no asphalt and no building within the terrace), a table or two with two
// chairs each and a parasol. The chairs are seats for the crowd (src/world/people.js): people sit there and talk. Built
// into the chunk's mesh when the chunk is built (no allocation per frame).
import { rng } from '../engine/math.js';

const CHAIRS = [[236, 236, 232], [44, 92, 148], [200, 60, 50], [40, 120, 90]], PARASOL = [[230, 226, 214], [170, 40, 36], [36, 96, 60], [32, 70, 130]];
// lots of the chunk -> terraces (into b) and seats [x, y, z, heading toward the table, ...] (into seats); onStreet(x, z, m),
// inLot(x, z): is that point in a building
export function terraces(b, lots, seats, onStreet, inLot, kindPaint, posts) {
    let made = 0;
    for (let l = 0; l < lots.length && made < 3; l++) {
        const L = lots[l]; if (!L.s || L.d > 2 || !L.f.length) continue;       // a shop in the medina, the centre or on the corniche
        const R = rng(L.k + 911); if (R() > 0.4) continue;
        const q = L.p, n = q.length / 2, i = L.f[0], j = (i + 1) % n;
        const ax = q[i * 2], az = q[i * 2 + 1], bx = q[j * 2], bz = q[j * 2 + 1], len = Math.hypot(bx - ax, bz - az); if (len < 5) continue;
        const tx = (bx - ax) / len, tz = (bz - az) / len;
        let nx = tz, nz = -tx;                                                  // out of the building
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (inLot(mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
        const y = L.fy && L.fy.length ? L.fy[0] : L.y + 0.75;
        // two tables along the front, 1.7 m out (the terrace 2.7 m deep must be free of asphalt and buildings)
        for (let k = 0; k < (len > 9 ? 2 : 1); k++) {
            const s = len > 9 ? (k ? 0.68 : 0.32) : 0.5, cx = ax + tx * len * s + nx * 1.7, cz = az + tz * len * s + nz * 1.7;
            if (onStreet(cx + nx * 1.2, cz + nz * 1.2, 0.6) || onStreet(cx, cz, 0.6) || inLot(cx + nx * 1.2, cz + nz * 1.2) || inLot(cx + nx * 2.7, cz + nz * 2.7) || inLot(cx + nx * 4.2, cz + nz * 4.2)) continue;      // (0.81.0: none in a lane, where it left no room to pass)
            const ch = CHAIRS[Math.floor(R() * CHAIRS.length)], pa = PARASOL[Math.floor(R() * PARASOL.length)];
            table(b, cx, y, cz, tx, tz, nx, nz, pa, kindPaint);
            if (posts) posts.push(cx, cz, 0.4);
            for (let side = -1; side <= 1; side += 2) {                       // a chair each side, facing the table
                const sx = cx + tx * 0.72 * side, sz = cz + tz * 0.72 * side;
                chair(b, sx, y, sz, -tx * side, -tz * side, ch, kindPaint);
                seats.push(sx, y, sz, Math.atan2(-tx * side, -tz * side), 0);
            }
            made++;
        }
    }
}
export function box(b, cx, cy, cz, ux, uz, hw, hh, hd, col, kind) {                // a box: hw along (ux, uz), hd across it, hh up
    const vx = -uz, vz = ux, AX = [[ux, 0, uz, hw], [0, 1, 0, hh], [vx, 0, vz, hd]];
    for (let i = 0; i < 3; i++) {
        const A = AX[i], B = AX[(i + 1) % 3], C = AX[(i + 2) % 3];
        for (let sg = -1; sg <= 1; sg += 2) {
            const ox = cx + A[0] * A[3] * sg, oy = cy + A[1] * A[3] * sg, oz = cz + A[2] * A[3] * sg;
            const v = (p, q) => b.v(ox + B[0] * B[3] * p + C[0] * C[3] * q, oy + B[1] * B[3] * p + C[1] * C[3] * q, oz + B[2] * B[3] * p + C[2] * C[3] * q,
                A[0] * sg, A[1] * sg, A[2] * sg, 0, 0, col[0], col[1], col[2], 230, 0, kind, 0, 0);
            const i0 = v(-1, -1), i1 = v(1, -1), i2 = v(1, 1), i3 = v(-1, 1);
            b.quad(i0, i1, i2, i3);                                         // (no culling: one side is enough)
        }
    }
}
export function table(b, x, y, z, tx, tz, nx, nz, pa, kind) {
    const M = [120, 122, 126];
    box(b, x, y + 0.37, z, tx, tz, 0.035, 0.37, 0.035, M, kind);              // the leg
    box(b, x, y + 0.75, z, tx, tz, 0.36, 0.018, 0.36, [214, 212, 206], kind);   // the top
    box(b, x, y + 1.3, z, tx, tz, 0.025, 0.55, 0.025, [210, 206, 196], kind);   // the parasol's pole
    // the parasol: a square tent of 4 sloped panels
    const r = 1.15, top = y + 2.25, rim = y + 1.95;
    const c = [[tx + nx, tz + nz], [tx - nx, tz - nz], [-tx - nx, -tz - nz], [-tx + nx, -tz + nz]];
    const ap = b.v(x, top, z, 0, 1, 0, 0, 0, pa[0], pa[1], pa[2], 255, 0, 4, 0, 0);
    for (let k = 0; k < 4; k++) {
        const a = c[k], d = c[(k + 1) % 4], ex = (a[0] + d[0]) / 2, ez = (a[1] + d[1]) / 2;
        const i1 = b.v(x + a[0] * r * 0.7071, rim, z + a[1] * r * 0.7071, ex * 0.5, 0.85, ez * 0.5, 0, 1, pa[0], pa[1], pa[2], 255, 0, 4, 0, 0);
        const i2 = b.v(x + d[0] * r * 0.7071, rim, z + d[1] * r * 0.7071, ex * 0.5, 0.85, ez * 0.5, 1, 1, pa[0], pa[1], pa[2], 255, 0, 4, 0, 0);
        b.tri(ap, i1, i2);
    }
}
export function chair(b, x, y, z, fx, fz, col, kind) {                              // facing (fx, fz): toward the table
    box(b, x, y + 0.44, z, fx, fz, 0.21, 0.025, 0.21, col, kind);            // the seat
    box(b, x - fx * 0.2, y + 0.68, z - fz * 0.2, fx, fz, 0.02, 0.22, 0.21, col, kind);   // the back
    for (let a = -1; a <= 1; a += 2) box(b, x + fx * 0.17 * a, y + 0.21, z + fz * 0.17 * a, fx, fz, 0.015, 0.21, 0.19, col, kind);   // two leg frames
}
