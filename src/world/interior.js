// Interiors behind a fade (Phase 4, DESIGN.md 14; 0.8.1: the first, Le Phare). An interior is a small scene of its own, built
// under the city (its floor 40 m below the street at the door, the same x / z), so the streets around stay loaded and coming
// back out is instant; while he is inside only the room, its people and the effects are drawn (src/main.js renderRoom), lit by
// the room's own light (dark, warm, neon), and he walks with the room's walls (src/sim/player.js room) instead of the city's.
// The club: a hall 18 x 18 m (the bar along the left wall with its lit back bar and stools, the dance floor of lit tiles in the
// middle under moving coloured lights, the DJ's booth and speakers at the back under the club's neon sign, velvet booths on the
// right with low tables and candles, four columns, neon along the ceiling), and the office behind a door at the back right (a
// desk with a lamp, the safe: the takings). By night: the DJ, the barman, a bouncer, dancers, people in the booths, Ilyas in the
// office; by day: the barman stocking up and Ilyas. Built once (one mesh, its sign quad); nothing allocated per frame.
import { Builder, mesh } from '../engine/gl.js';
import { K, L as TL } from './materials.js';

export const DEPTH = 40;                                          // how far under the street the room's floor is
// the room in its own frame: x across (+x to the right going in), z in from the door, y up from the floor
const HALL = [-9, 9, 0, 18], OFFICE = [5, 9, 18.2, 23], DOORWAY = [6.5, 7.7, 17.6, 18.6], H = 4.2, HO = 3.0;
// what he cannot walk through: [x0, x1, z0, z1]
const BLOCK = [[-9, -6.65, 3.8, 14.2], [-2.1, 3.1, 15.5, 18], [-3.7, -2.7, 15.8, 17.2], [3.6, 4.6, 15.8, 17.2],
    [7.05, 9, 2.8, 6.7], [7.05, 9, 7.3, 11.2], [7.05, 9, 11.8, 15.2], [6.05, 6.95, 3.9, 5.6], [6.05, 6.95, 8.4, 10.1], [6.05, 6.95, 12.6, 14.3],
    [-4.8, -4.2, 4.7, 5.3], [-4.8, -4.2, 11.7, 12.3], [4.9, 5.5, 4.7, 5.3], [4.9, 5.5, 11.7, 12.3],
    [5.5, 7.5, 20.4, 21.5], [8.1, 9, 22.1, 23]];
export const club = {
    built: false, on: false, m: null, sign: null, ox: 0, oy: 0, oz: 0, ax: 0, az: 0, zx: 0, zz: 0, h: 0, S: null,
    exit: [0, 0.9], safe: [8, 21.5], people: [], t: 0, night: false
};
// local (x, z) -> world, into out[0..1]
export function toWorld(x, z, out) { out[0] = club.ox + club.ax * x + club.zx * z; out[1] = club.oz + club.az * x + club.zz * z; return out; }
export function toLocal(wx, wz, out) { const dx = wx - club.ox, dz = wz - club.oz; out[0] = dx * club.ax + dz * club.az; out[1] = dx * club.zx + dz * club.zz; return out; }

// ---------------------------------------------------------------- building it (local, then turned and moved into place)
function quad(b, p0, p1, p2, p3, n, col, kind, layer, ao, uvs) {
    const v = (p, u, w) => b.v(p[0], p[1], p[2], n[0], n[1], n[2], u, w, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const s = uvs || 0.5;                                          // (textured: metres x s)
    const U = (p) => (Math.abs(n[0]) > 0.5 ? p[2] : p[0]) * s, W = (p) => (Math.abs(n[1]) > 0.5 ? p[2] : p[1]) * s;
    const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const i0 = v(p0, U(p0), W(p0)), i1 = v(p1, U(p1), W(p1)), i2 = v(p2, U(p2), W(p2)), i3 = v(p3, U(p3), W(p3));
    if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0) b.quad(i0, i3, i2, i1); else b.quad(i0, i1, i2, i3);
}
// a box: its five visible faces (no bottom), plain material unless layer >= 0
function box(b, x0, x1, y0, y1, z0, z1, col, kind, layer, ao) {
    kind = kind === undefined ? K.paint : kind; layer = layer === undefined ? 0 : layer; ao = ao || 235;
    quad(b, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], col, kind, layer, ao);
    quad(b, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], col, kind, layer, ao * 0.9);
    quad(b, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, kind, layer, ao * 0.9);
    quad(b, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, kind, layer, ao * 0.85);
    quad(b, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], col, kind, layer, ao * 0.85);
}
// a room's shell, seen from inside: floor, ceiling, four walls (a gap in a wall: gaps [[side, a0, a1, top]])
function shell(b, R, h, floorCol, floorLayer, wallCol, ceilCol, gaps) {
    const [x0, x1, z0, z1] = R;
    quad(b, [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0], floorCol, floorLayer >= 0 ? K.tex : K.paint, Math.max(0, floorLayer), 200, 0.5);
    quad(b, [x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0], ceilCol, K.paint, 0, 150);
    const wall = (ax, az, bx, bz, n, side) => {                    // a wall from a to b, split round its gaps
        const L = Math.hypot(bx - ax, bz - az), g = (gaps || []).filter(q => q[0] === side).sort((p, q) => p[1] - q[1]);
        let s = 0;
        const seg = (s0, s1, y0, y1) => {
            if (s1 - s0 < 0.01) return;
            const p = (s, y) => [ax + (bx - ax) * s / L, y, az + (bz - az) * s / L];
            quad(b, p(s0, y0), p(s1, y0), p(s1, y1), p(s0, y1), n, wallCol, K.tex, TL.plaster, 185, 0.5);
        };
        for (const q of g) { seg(s, q[1], 0, h); seg(q[1], q[2], q[3], h); s = q[2]; }
        seg(s, L, 0, h);
    };
    wall(x0, z0, x1, z0, [0, 0, 1], 'n'); wall(x0, z1, x1, z1, [0, 0, -1], 's');
    wall(x0, z0, x0, z1, [1, 0, 0], 'w'); wall(x1, z0, x1, z1, [-1, 0, 0], 'e');
}
function buildClub() {
    const b = new Builder(16384), sg = new Builder(64);
    let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const NAVY = [44, 46, 66], WOOD = [92, 56, 34], DWOOD = [52, 32, 20], BLACK = [20, 20, 23], METAL = [70, 72, 78], VELVET = [118, 18, 34], CHROME = [190, 190, 196];
    // the hall and the office
    shell(b, HALL, H, [70, 62, 70], TL.paving, NAVY, [16, 16, 20], [['n', 8, 10, 2.6], ['s', 15.5, 16.7, 2.4]]);
    shell(b, OFFICE, HO, [110, 76, 50], -1, [118, 104, 88], [40, 36, 34], [['n', 1.5, 2.7, 2.4]]);
    // the hall's lower walls panelled in dark wood, a cyan neon line round the ceiling, magenta along the bar
    for (const [ax, az, bx, bz, nx, nz] of [[-8.96, 0.05, 8.96, 0.05, 0, 1], [-8.96, 17.95, 8.96, 17.95, 0, -1], [-8.95, 0, -8.95, 18, 1, 0], [8.95, 0, 8.95, 18, -1, 0]]) {
        quad(b, [ax, 0, az], [bx, 0, bz], [bx, 1.1, bz], [ax, 1.1, az], [nx, 0, nz], DWOOD, K.paint, 0, 200);
        quad(b, [ax + nx * 0.01, 1.1, az + nz * 0.01], [bx + nx * 0.01, 1.1, bz + nz * 0.01], [bx + nx * 0.01, 1.14, bz + nz * 0.01], [ax + nx * 0.01, 1.14, az + nz * 0.01], [nx, 0, nz], CHROME, K.paint, 0, 240);
        quad(b, [ax + nx * 0.02, 3.92, az + nz * 0.02], [bx + nx * 0.02, 3.92, bz + nz * 0.02], [bx + nx * 0.02, 3.98, bz + nz * 0.02], [ax + nx * 0.02, 3.98, az + nz * 0.02], [nx, 0, nz], [70, 230, 220], K.light, 0, 255);
    }
    // the way in: a dark doorway, a door frame
    quad(b, [-1, 0, 0.06], [1, 0, 0.06], [1, 2.6, 0.06], [-1, 2.6, 0.06], [0, 0, 1], [8, 8, 10], K.paint, 0, 80);
    box(b, -1.15, -1, 0, 2.75, 0, 0.2, CHROME); box(b, 1, 1.15, 0, 2.75, 0, 0.2, CHROME); box(b, -1.15, 1.15, 2.6, 2.75, 0, 0.2, CHROME);
    // the bar: the counter (wood top, a dark front with a magenta line), the back bar with lit bottles, stools
    box(b, -8.4, -6.8, 0, 1.06, 4, 14, BLACK); box(b, -8.45, -6.7, 1.06, 1.12, 3.95, 14.05, WOOD);
    quad(b, [-6.79, 0.12, 4], [-6.79, 0.12, 14], [-6.79, 0.16, 14], [-6.79, 0.16, 4], [1, 0, 0], [210, 40, 170], K.light, 0, 255);
    box(b, -9, -8.75, 0.9, 3.2, 3.6, 14.4, DWOOD);
    for (const y of [1.4, 1.95, 2.5]) {
        box(b, -8.75, -8.45, y - 0.04, y, 3.7, 14.3, [40, 40, 44]);
        for (let z = 3.85; z < 14.2; z += 0.17 + R() * 0.09) {
            const hgt = 0.2 + R() * 0.14, c = R() < 0.4 ? [230, 150, 50] : R() < 0.5 ? [80, 190, 90] : R() < 0.5 ? [220, 210, 190] : [150, 40, 30];
            box(b, -8.7, -8.62, y, y + hgt, z, z + 0.07, c, K.light);
        }
    }
    quad(b, [-8.74, 1.05, 3.7], [-8.74, 1.05, 14.3], [-8.74, 1.09, 14.3], [-8.74, 1.09, 3.7], [1, 0, 0], [240, 170, 80], K.light, 0, 255);   // a warm light under the shelves
    for (let z = 4.6; z < 13.8; z += 1.15) { box(b, -6.4, -6.3, 0, 0.72, z - 0.05, z + 0.05, CHROME); box(b, -6.6, -6.1, 0.72, 0.8, z - 0.25, z + 0.25, VELVET); box(b, -6.62, -6.08, 0.02, 0.05, z - 0.27, z + 0.27, CHROME); }
    // the dance floor: lit tiles in a slow pattern of colours
    const TC = [[150, 30, 140], [40, 160, 170], [190, 120, 40], [70, 40, 160]];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        const x = -3 + i, z = 7 + j, c = TC[(i * 3 + j * 5 + (i * j) % 3) % 4];
        quad(b, [x + 0.04, 0.012, z + 0.04], [x + 0.96, 0.012, z + 0.04], [x + 0.96, 0.012, z + 0.96], [x + 0.04, 0.012, z + 0.96], [0, 1, 0], c, K.light, 0, 255);
    }
    box(b, -3.08, 4.08, 0, 0.01, 6.92, 14.08, [10, 10, 12]);
    // the DJ's booth on its riser, the console's lights, two tall speakers, the sign over it
    box(b, -2.1, 3.1, 0, 0.4, 15.5, 18, [26, 26, 30]);
    quad(b, [-2.1, 0.36, 15.49], [3.1, 0.36, 15.49], [3.1, 0.4, 15.49], [-2.1, 0.4, 15.49], [0, 0, -1], [70, 230, 220], K.light, 0, 255);
    box(b, -1, 2, 0.4, 1.4, 16, 16.75, BLACK); box(b, -1.05, 2.05, 1.4, 1.46, 15.95, 16.8, METAL);
    for (let k = 0; k < 14; k++) box(b, -0.85 + k * 0.2, -0.75 + k * 0.2, 1.46, 1.48, 16.1, 16.2, k % 3 ? [80, 220, 120] : [230, 60, 60], K.light);
    for (const x of [-3.7, 3.6]) { box(b, x, x + 1, 0, 2.6, 15.8, 17.2, BLACK); for (const y of [0.6, 1.5, 2.2]) box(b, x + 0.2, x + 0.8, y - 0.25, y + 0.25, 15.78, 15.8, [36, 36, 40]); }
    {                                                              // the sign: the club's own board (src/world/shopfront.js atlas row 4)
        const y0 = 2.55, y1 = 3.55, x0 = -1.5, x1 = 2.5, z = 17.9, v0 = 5 / 8 - 0.002, v1 = 4 / 8 + 0.002;
        box(b, x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, 17.82, 17.95, BLACK);
        const i0 = sg.v(x0, y0, z - 0.14, 0, 0, -1, 0.996, v0, 255, 255, 255, 255, 0, K.paint, 0, 0), i1 = sg.v(x1, y0, z - 0.14, 0, 0, -1, 0.004, v0, 255, 255, 255, 255, 0, K.paint, 0, 0);
        const i2 = sg.v(x1, y1, z - 0.14, 0, 0, -1, 0.004, v1, 255, 255, 255, 255, 0, K.paint, 0, 0), i3 = sg.v(x0, y1, z - 0.14, 0, 0, -1, 0.996, v1, 255, 255, 255, 255, 0, K.paint, 0, 0);
        sg.quad(i0, i3, i2, i1);
    }
    // the booths on the right: velvet seats and backs, low tables with a candle each
    for (const [z0, z1, tz] of [[2.8, 6.7, 4.75], [7.3, 11.2, 9.25], [11.8, 15.2, 13.45]]) {
        box(b, 7.1, 8.95, 0, 0.45, z0, z1, VELVET, K.paint, 0, 210); box(b, 8.55, 8.95, 0.45, 1.25, z0, z1, VELVET, K.paint, 0, 190);
        box(b, 7.1, 8.95, 0, 0.62, z0 - 0.12, z0, DWOOD); box(b, 7.1, 8.95, 0, 0.62, z1, z1 + 0.12, DWOOD);
        box(b, 6.1, 6.9, 0, 0.42, tz - 0.8, tz + 0.8, BLACK); box(b, 6.08, 6.92, 0.42, 0.46, tz - 0.82, tz + 0.82, CHROME);
        box(b, 6.45, 6.55, 0.46, 0.56, tz - 0.05, tz + 0.05, [255, 190, 90], K.light);
    }
    // four columns, mirrored, and a chrome band
    for (const [x, z] of [[-4.5, 5], [-4.5, 12], [5.2, 5], [5.2, 12]]) { box(b, x - 0.3, x + 0.3, 0, H, z - 0.3, z + 0.3, [34, 34, 40]); box(b, x - 0.32, x + 0.32, 2.2, 2.26, z - 0.32, z + 0.32, [80, 220, 210], K.light); }
    // the office: a desk with a lamp, a chair, the safe (a dial), a cabinet
    box(b, 5.5, 7.5, 0, 0.74, 20.4, 21.5, DWOOD); box(b, 5.48, 7.52, 0.74, 0.79, 20.38, 21.52, WOOD);
    box(b, 7.0, 7.12, 0.79, 1.15, 21.0, 21.12, METAL); box(b, 6.9, 7.25, 1.15, 1.3, 20.9, 21.25, [255, 200, 120], K.light);
    box(b, 6.2, 6.8, 0, 0.48, 21.7, 22.3, BLACK); box(b, 6.2, 6.8, 0.48, 1.1, 22.2, 22.3, BLACK);
    box(b, 8.1, 9, 0, 1.15, 22.1, 23, [74, 76, 82]); box(b, 8.08, 8.1, 0.5, 0.75, 22.4, 22.65, CHROME); box(b, 8.08, 8.1, 0.25, 0.3, 22.2, 22.9, CHROME);
    box(b, 5, 5.5, 0, 1.9, 18.4, 20, [60, 48, 38]);
    box(b, 6.4, 7.6, HO - 0.05, HO, 20.4, 21.6, [255, 214, 160], K.light);       // its ceiling light
    // a few lamps: warm pools over the bar, the booths (bulbs in the ceiling)
    for (let z = 5; z < 14; z += 2.2) box(b, -7.8, -7.5, H - 0.08, H, z, z + 0.3, [255, 200, 130], K.light);
    return { b, sg };
}
// built at the club's door the first time he goes in: S: the club (src/sim/shops.js, its front: where the door is)
export function buildRoom(S, groundY) {
    const { b, sg } = buildClub();
    const dx = Math.cos(S.h), dz = -Math.sin(S.h);                 // from the street into the building
    club.zx = dx; club.zz = dz; club.ax = dz; club.az = -dx; club.h = Math.atan2(dx, dz);
    const fx = S.front ? S.front.x : S.px + dx * 2, fz = S.front ? S.front.z : S.pz + dz * 2;
    club.ox = fx; club.oz = fz; club.oy = groundY - DEPTH; club.S = S;
    for (const B of [b, sg]) place(B);
    club.m = mesh(b); club.sign = mesh(sg); club.built = true;
}
function place(B) {                                                   // the local vertices turned and moved into the world
    const f = B.f, i8 = B.i8;
    for (let k = 0; k < B.n; k++) {
        const o = k * 8, x = f[o], z = f[o + 2];
        f[o] = club.ox + club.ax * x + club.zx * z; f[o + 1] += club.oy; f[o + 2] = club.oz + club.az * x + club.zz * z;
        const nx = i8[o * 4 + 12], nz = i8[o * 4 + 14];
        i8[o * 4 + 12] = Math.round(club.ax * nx + club.zx * nz); i8[o * 4 + 14] = Math.round(club.az * nx + club.zz * nz);
    }
}

// ---------------------------------------------------------------- walking in it
const LP = new Float32Array(2);
function inRect(x, z, r, m) { return x >= r[0] + m && x <= r[1] - m && z >= r[2] + m && z <= r[3] - m; }
// p (x, z in the world) kept in the rooms and out of the furniture, radius rad
export function roomCollide(p, rad) {
    toLocal(p.x, p.z, LP); let x = LP[0], z = LP[1];
    for (let i = 0; i < BLOCK.length; i++) {                          // out of the furniture
        const q = BLOCK[i];
        if (x > q[0] - rad && x < q[1] + rad && z > q[2] - rad && z < q[3] + rad) {
            const l = x - (q[0] - rad), r = q[1] + rad - x, n = z - (q[2] - rad), s = q[3] + rad - z, m = Math.min(l, r, n, s);
            if (m === l) x = q[0] - rad; else if (m === r) x = q[1] + rad; else if (m === n) z = q[2] - rad; else z = q[3] + rad;
        }
    }
    if (!inRect(x, z, HALL, rad) && !inRect(x, z, OFFICE, rad) && !inRect(x, z, DOORWAY, 0)) {   // back into the nearest room
        let bx = x, bz = z, bd = 1e9;
        for (const R of [HALL, OFFICE, DOORWAY]) {
            const m = R === DOORWAY ? 0 : rad, cx = Math.max(R[0] + m, Math.min(R[1] - m, x)), cz = Math.max(R[2] + m, Math.min(R[3] - m, z)), d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
            if (d < bd) { bd = d; bx = cx; bz = cz; }
        }
        x = bx; z = bz;
    }
    p.x = club.ox + club.ax * x + club.zx * z; p.z = club.oz + club.az * x + club.zz * z;
}
// the camera kept inside the room it is in (and under its ceiling)
export function roomCamera(E, tx, tz) {
    toLocal(E[0], E[2], LP); let x = LP[0], z = LP[1];
    toLocal(tx, tz, CT);
    const R = inRect(CT[0], CT[1], OFFICE, 0) || CT[1] > 18 ? OFFICE : HALL, m = 0.25;
    x = Math.max(R[0] + m, Math.min(R[1] - m, x)); z = Math.max(R[2] + m, Math.min(R[3] - m, z));
    E[0] = club.ox + club.ax * x + club.zx * z; E[2] = club.oz + club.az * x + club.zz * z;
    const top = club.oy + (R === OFFICE ? HO : H) - 0.25; if (E[1] > top) E[1] = top; if (E[1] < club.oy + 0.4) E[1] = club.oy + 0.4;
}
const CT = new Float32Array(2);
// how far (m) he stands from a local point
export function distTo(px, pz, lx, lz) { toLocal(px, pz, LP); const dx = LP[0] - lx, dz = LP[1] - lz; return Math.sqrt(dx * dx + dz * dz); }
