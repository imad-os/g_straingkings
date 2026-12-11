// The view from the driver's seat (0.16.33, owner: "a first-person view in the car: the steering wheel and his hands on it, the
// gauge cluster, part of the interior, the body and the roof around, the glass clear; turn the head with the right stick").
// Built in the cars' vertex format and drawn with the cars' shader, one instance each, in the car's own frame (x left, y up, z
// forward, the ground at 0), placed from the driver's seat (src/sim/enter.js seatLocal: the same seat his body sits in):
//  - the dashboard per car style: a moulded top under the windscreen, the instrument binnacle in front of him with its two dials
//    (CAR_FS part 16: dial faces drawn per pixel, ticks lit, a red zone on the rev counter) and a lit centre display, the centre
//    stack with its screen and vents, the steering column;
//  - the steering wheel (rim, three spokes, the hub) turned with the front wheels' steer;
//  - his hands on it at ten to two, in his skin's colour, with his sleeves' cuffs (they follow the wheel to a quarter turn);
//  - the two needles, turned by his speed and the engine's revs.
// The car's body around him is the same body as outside, drawn with u_fpv: its glass not drawn (clear, as real glass is from
// inside), and every surface seen from behind (the inside of the doors, the pillars, the roof) drawn as trim and headliner.
import { Builder } from '../engine/gl.js';
import { tube, disc, grid } from './bike.js';
import { pod } from './car.js';

export const EYE_UP = 1.24;                             // the eyes above the seated body's origin (its feet)
const DARK = [22, 22, 24], SOFT = [34, 33, 34], TRIM = [52, 52, 54], CHROME = [200, 200, 205], SCREEN = [40, 70, 110];
function quadV(b, P, n, col, pt) { const I = P.map(p => b.v(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, col[0], col[1], col[2], 230, 0, pt, 0, 0)); b.quad(I[0], I[1], I[2], I[3]); }
function box(b, x0, x1, y0, y1, z0, z1, col, pt) {
    quadV(b, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], col, pt);
    quadV(b, [[x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y0, z0]], [0, -1, 0], col, pt);
    quadV(b, [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1], col, pt);
    quadV(b, [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]], [0, 0, 1], col, pt);
    quadV(b, [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [-1, 0, 0], col, pt);
    quadV(b, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], col, pt);
}
// a dial face facing the driver (-z, leaning back by tilt), uv -1..1 for CAR_FS part 16; red: the rev counter's red zone
function dial(b, cx, cy, cz, r, tilt, red) {
    const ct = Math.cos(tilt), st = Math.sin(tilt), n = [0, st, -ct], N = 24;
    const up = [0, ct, st], c = b.v(cx, cy, cz, n[0], n[1], n[2], 0, 0, red ? 255 : 0, 0, 0, 255, 0, 16, 0, 0), R = [];
    for (let k = 0; k <= N; k++) {
        const a = k / N * 6.2832, x = Math.cos(a), y = Math.sin(a);
        R.push(b.v(cx + x * r, cy + up[1] * y * r, cz + up[2] * y * r, n[0], n[1], n[2], -x, y, red ? 255 : 0, 0, 0, 255, 0, 16, 0, 0));
    }
    for (let k = 0; k < N; k++) b.tri(c, R[k + 1], R[k]);
    return n;
}
// The cabin round him (0.19.0, owner: "in camera inside car mode i need the visibility to be nice and well made, not the current
// cuts"): the car's own body is not drawn behind the windscreen's foot from inside (CAR_FS); this model is what he sits in, made
// for each style from its numbers: a curved dashboard, slim pillars, windows with rounded corners and black seals, a headliner,
// door panels with armrests and speakers, the seats, the mirrors inside and out, the rear window, the wipers and the cowl.
const DASHTOP = [30, 30, 33], LIP = [46, 45, 48], DASH = [40, 39, 42], SATIN = [150, 150, 156], LINER = [176, 170, 160], PILLAR = [150, 145, 137];
const DOOR = [52, 50, 53], INSERT = [98, 88, 78], CLOTH = [62, 60, 65], CLOTH2 = [90, 80, 72], FLOOR = [26, 25, 26], SEAL = [14, 14, 15];
// where the body ends and the cabin begins: the windscreen's foot
export function cabinCut(S) { return S.c3 ? 0.94 : S.zh - 0.04; }
function dims(seat, S) {
    const ex = seat[0], ey = seat[1] + EYE_UP, ez = seat[2], big = !!(S.bus || S.truck), cut = cabinCut(S), zf0 = cut - 0.03;
    const sill = Math.min(S.belt, ey - 0.24), roof = Math.max((S.cabH || S.H) - 0.07, ey + 0.26), Wi = S.W / 2 - 0.07, Wr = Wi - (big ? 0.05 : 0.14);
    const zHdr = Math.max(big ? zf0 - 0.1 : S.zf, ez + 0.62), zBack = S.bus ? S.zr + 0.1 : S.truck ? S.L / 2 - S.cab + 0.1 : S.zt + 0.12;
    const floor = Math.max(0.27, seat[1] + 0.1), zr = ez + 0.62;
    return { ex, ey, ez, big, cut, zf0, sill, roof, Wi, Wr, zHdr, zBack, floor, zr, top: Math.min(sill + 0.015, ey - 0.22) };
}
function q4(b, P, n, col, ao, pt) { const I = P.map(p => b.v(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, col[0], col[1], col[2], ao, 0, pt, 0, 0)); b.quad(I[0], I[1], I[2], I[3]); }
// a window's opening inside [a, b] along one axis: lo..hi with its corners rounded
function rounded(u, a, b, lo, hi) { const R = 0.095, d = Math.min(u - a, b - u), k = d < R ? R - Math.sqrt(Math.max(0, R * R - (R - Math.max(0, d)) ** 2)) : 0; return [lo + k, Math.max(lo + k, hi - k)]; }
function samples(a, b, n) { const o = [a, b]; for (const k of [0.006, 0.018, 0.036, 0.062, 0.095]) { if (a + k < b) o.push(a + k, b - k); } for (let i = 1; i < n; i++) o.push(a + (b - a) * i / n); return o.sort((p, q) => p - q).filter((v, i, s) => v >= a && v <= b && (!i || v - s[i - 1] > 0.003)); }
function sideWalls(b, D) {
    const { sill, roof, Wi, Wr, zHdr, zf0, zBack, ez, floor } = D;
    const xAt = (y) => Wi + (Wr - Wi) * Math.max(0, Math.min(1, (y - sill) / (roof - sill)));
    const wallTop = (z) => Math.max(sill, Math.min(roof, roof - (z - zHdr) / (zf0 - zHdr) * (roof - sill), sill + (z - zBack) / 0.18 * (roof - sill)));
    const posts = [ez - 0.34]; if (D.bus) for (let z = ez - 1.66; z > zBack + 0.6; z -= 1.32) posts.push(z); else if (zBack < ez - 1.7) posts.push(ez - 1.32);
    const zWin = zBack + (D.truck ? 0.34 : 0.2);
    const panes = []; let b1 = zf0; for (const p of posts) { if (p - 0.04 > zWin) { panes.push([p + 0.036, b1]); b1 = p - 0.036; } } if (b1 - zWin > 0.16) panes.push([zWin, b1]);
    const win = (P, z) => { const [lo, hi] = rounded(z, P[0], P[1] + (P[1] === zf0 ? 0.2 : 0), sill + 0.038, Math.min(roof - 0.082, wallTop(z) - 0.048)); return [lo, Math.max(lo, hi)]; };
    const cuts = new Set([zBack, zBack + 0.18, zHdr, zf0, zWin]); for (const P of panes) for (const z of samples(P[0], P[1], D.bus ? 5 : 7)) cuts.add(z);
    for (let i = 1; i < 8; i++) cuts.add(zHdr + (zf0 - zHdr) * i / 8);
    const zs = [...cuts].filter(z => z >= zBack && z <= zf0).sort((p, q) => p - q);
    for (const s of [1, -1]) {
        const n = [-s, 0, 0];
        const band = (z0, z1, a0, a1, c0, c1, col, ao, pt, in_) => { if (c0 - a0 < 0.001 && c1 - a1 < 0.001) return; const e = in_ || 0; q4(b, [[s * (xAt(a0) - e), a0, z0], [s * (xAt(a1) - e), a1, z1], [s * (xAt(c1) - e), c1, z1], [s * (xAt(c0) - e), c0, z0]], n, col, ao, pt); };
        for (let i = 0; i < zs.length - 1; i++) {
            const z0 = zs[i], z1 = zs[i + 1], zm = (z0 + z1) / 2, P = panes.find(p => zm > p[0] && zm < p[1]), t0 = wallTop(z0), t1 = wallTop(z1);
            if (!P) { band(z0, z1, sill, sill, t0, t1, PILLAR, 225, 17); continue; }
            const A = win(P, z0), B = win(P, z1);
            if (A[1] - A[0] < 0.003 && B[1] - B[0] < 0.003) { band(z0, z1, sill, sill, t0, t1, PILLAR, 225, 17); continue; }
            band(z0, z1, sill, sill, A[0], B[0], DOOR, 225, 17); band(z0, z1, A[1], B[1], t0, t1, PILLAR, 235, 17);
            band(z0, z1, A[0] - 0.016, B[0] - 0.016, A[0] + 0.003, B[0] + 0.003, SEAL, 230, 3, 0.004);
            band(z0, z1, A[1] - 0.003, B[1] - 0.003, Math.min(t0, A[1] + 0.016), Math.min(t1, B[1] + 0.016), SEAL, 230, 3, 0.004);
        }
        for (const P of panes) for (const [z, dir] of [[P[0], -1], [P[1], 1]]) {      // the panes' upright edges: their seals
            if (z === zf0) continue; const A = win(P, z); if (A[1] - A[0] < 0.01) continue;
            band(z, z + dir * 0.016, A[0] - 0.012, A[0] - 0.012, A[1] + 0.012, A[1] + 0.012, SEAL, 230, 3, 0.0045);
        }
        // the lower side: the door's panel, its insert, the sill, the armrest, the handle, a speaker
        q4(b, [[s * Wi, floor, zBack], [s * Wi, floor, zf0], [s * Wi, sill, zf0], [s * Wi, sill, zBack]], n, DOOR, 200, 17);
        q4(b, [[s * (Wi - 0.012), sill - 0.2, ez - 0.28], [s * (Wi - 0.012), sill - 0.2, D.zr - 0.02], [s * (Wi - 0.012), sill - 0.062, D.zr - 0.02], [s * (Wi - 0.012), sill - 0.062, ez - 0.28]], n, INSERT, 220, 17);
        tube(b, [[s * (Wi - 0.008), sill + 0.004, zBack + 0.02], [s * (Wi - 0.008), sill + 0.004, ez], [s * (Wi - 0.008), sill + 0.004, zf0 - 0.02]], 0.017, 8, LIP, 17, 235);
        pod(b, s * (Wi - 0.035), sill - 0.235, ez + 0.1, 0.045, 0.026, 0.27, LIP, 17, 10, 230);
        pod(b, s * (Wi - 0.022), sill - 0.115, D.zr - 0.17, 0.011, 0.014, 0.065, [205, 207, 212], 2, 8);
        pod(b, s * (Wi - 0.02), sill - 0.215, ez + 0.2, 0.014, 0.012, 0.055, SEAL, 3, 8);
        const sy = Math.max(floor + 0.14, sill - 0.43), sz = D.zr - 0.06, ring = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * 6.2832; ring.push([s * (Wi - 0.014), sy + Math.sin(a) * 0.088, sz + Math.cos(a) * 0.088]); }
        disc(b, s * (Wi - 0.006), sy, sz, 0.088, -s, 0, 0, 16, SEAL, 3); tube(b, ring, 0.005, 6, SATIN, 17, 225);
        // the A pillar, slim, up to the header
        tube(b, [[s * (Wi - 0.004), sill - 0.012, zf0], [s * (Wi + (Wr - Wi) * 0.5), (sill + roof) / 2, (zf0 + zHdr) / 2], [s * Wr, roof - 0.012, zHdr]], 0.031, 10, PILLAR, 17, 235);
    }
}
// the headliner, the header over the windscreen, the rear wall with its window, the floor
function shell(b, D) {
    const { roof, sill, Wi, Wr, zHdr, zBack, zf0, floor } = D, N = 12, dome = (x) => roof + 0.034 * Math.cos(Math.min(1, Math.abs(x) / Wr) * 1.5708), zt = zBack + 0.18;
    const front = [];
    for (let i = 0; i < N; i++) {
        const x0 = -Wr + 2 * Wr * i / N, x1 = -Wr + 2 * Wr * (i + 1) / N;
        q4(b, [[x0, dome(x0), zt], [x1, dome(x1), zt], [x1, dome(x1), zHdr], [x0, dome(x0), zHdr]], [0, -1, 0], LINER, 205, 17);
        q4(b, [[x0, dome(x0), zHdr], [x1, dome(x1), zHdr], [x1, dome(x1) - 0.04, zHdr - 0.004], [x0, dome(x0) - 0.04, zHdr - 0.004]], [0, -0.3, -1], LINER, 190, 17);
    }
    for (let i = 0; i <= N; i++) { const x = -Wr + 2 * Wr * i / N; front.push([x, dome(x) - 0.04, zHdr]); }
    tube(b, front, 0.016, 8, PILLAR, 17, 215);
    // the rear: slanting from the shelf up to the headliner, the window in it
    const y0 = sill + 0.075, y1 = roof - 0.095, hw = Wr - 0.08, zAt = (y) => zBack + 0.18 * Math.max(0, Math.min(1, (y - sill) / (roof - sill)));
    const xs = [...new Set([-Wr, Wr, ...samples(-hw, hw, 10)])].sort((p, q) => p - q);
    const wq = (x0, x1, a0, a1, c0, c1, col, ao, pt, e) => { if (c0 - a0 < 0.001 && c1 - a1 < 0.001) return; q4(b, [[x0, a0, zAt(a0) + e], [x1, a1, zAt(a1) + e], [x1, c1, zAt(c1) + e], [x0, c0, zAt(c0) + e]], [0, 0, 1], col, ao, pt); };
    for (let i = 0; i < xs.length - 1; i++) {
        const x0 = xs[i], x1 = xs[i + 1], t0 = dome(x0), t1 = dome(x1);
        if (Math.abs((x0 + x1) / 2) > hw) { wq(x0, x1, sill, sill, t0, t1, PILLAR, 215, 17, 0); continue; }
        const A = rounded(x0, -hw, hw, y0, y1), B = rounded(x1, -hw, hw, y0, y1);
        wq(x0, x1, sill, sill, A[0], B[0], DOOR, 215, 17, 0); wq(x0, x1, A[1], B[1], t0, t1, PILLAR, 220, 17, 0);
        wq(x0, x1, A[0] - 0.018, B[0] - 0.018, A[0] + 0.003, B[0] + 0.003, SEAL, 230, 3, 0.004); wq(x0, x1, A[1] - 0.003, B[1] - 0.003, A[1] + 0.018, B[1] + 0.018, SEAL, 230, 3, 0.004);
    }
    for (const x of [-hw, hw]) { const A = rounded(x, -hw, hw, y0, y1); wq(x, x - Math.sign(x) * 0.018, A[0], A[0], A[1], A[1], SEAL, 230, 3, 0.0045); }
    q4(b, [[-Wi, floor, zBack], [Wi, floor, zBack], [Wi, sill, zBack], [-Wi, sill, zBack]], [0, 0, 1], DOOR, 180, 17);
    q4(b, [[-Wi, floor, zBack], [Wi, floor, zBack], [Wi, floor, zf0], [-Wi, floor, zf0]], [0, 1, 0], FLOOR, 170, 17);
    if (!D.big) q4(b, [[-Wi, sill - 0.03, zBack], [Wi, sill - 0.03, zBack], [Wi, sill - 0.045, zBack + 0.3], [-Wi, sill - 0.045, zBack + 0.3]], [0, 1, 0], LIP, 210, 17);   // the rear shelf
}
// one seat: the cushion, a leaning backrest with raised sides, a headrest if asked
function seatModel(b, x, z, floor, backTop, head, w) {
    pod(b, x, floor + 0.19, z + 0.06, w, 0.07, 0.25, CLOTH, 17, 12, 220);
    for (const s of [-1, 1]) pod(b, x + s * (w - 0.04), floor + 0.235, z + 0.07, 0.045, 0.05, 0.23, CLOTH2, 17, 8, 225);
    const y0 = floor + 0.2, N = 6, P = [], z0 = z - 0.17, lean = 0.16;
    for (let i = 0; i <= N; i++) {
        const t = i / N, y = y0 + (backTop - y0) * t, hw = w * (1 - 0.16 * t * t) * (i === N ? 0.86 : 1), hd = i === N ? 0.035 : 0.062, ring = [];
        for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832, c = Math.cos(a), s = Math.sin(a); ring.push([x + Math.sign(c) * Math.abs(c) ** 0.55 * hw, y + (i === N ? 0.012 : 0), z0 - lean * t + Math.sign(s) * Math.abs(s) ** 0.7 * hd]); }
        P.push(ring);
    }
    grid(b, P, 14, CLOTH, 17, 220, true, true);
    for (const s of [-1, 1]) tube(b, [[x + s * (w - 0.045), y0 + 0.05, z0 + 0.045], [x + s * (w - 0.075), backTop - 0.05, z0 - lean + 0.05]], [0.043, 0.03], 8, CLOTH2, 17, 225);
    if (head) { for (const s of [-1, 1]) tube(b, [[x + s * 0.05, backTop - 0.02, z0 - lean], [x + s * 0.05, head - 0.05, z0 - lean - 0.005]], 0.007, 6, SATIN, 2, 225); pod(b, x, head, z0 - lean - 0.01, 0.105, 0.072, 0.048, CLOTH, 17, 12, 225); }
}
function seats(b, D) {
    const { ex, ey, ez, sill, floor, zBack, Wi } = D, w = Math.min(0.235, Wi - Math.abs(ex) + 0.02);
    seatModel(b, ex, ez - 0.03, floor, sill - 0.06, 0, w);                 // his own (no headrest: it would stand right behind his eyes)
    if (D.bus) { for (let z = ez - 1.15; z > zBack + 0.7; z -= 0.92) for (const x of [Wi - 0.3, -Wi + 0.3]) seatModel(b, x, z, floor, sill + 0.06, 0, 0.27); return; }
    seatModel(b, -ex, ez - 0.03, floor, sill + 0.03, Math.min(ey - 0.09, sill + 0.19), w);
    const zc = Math.max(zBack + 0.5, ez - 1.02);
    if (zc < ez - 0.7) for (const x of [Wi - 0.42, -Wi + 0.42]) seatModel(b, x, zc, floor, sill - 0.025, sill + 0.075, 0.28);
}
function vent(b, x, y, z, r) {
    const ring = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * 6.2832; ring.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); }
    disc(b, x, y, z + 0.004, r, 0, 0, -1, 16, SEAL, 3); tube(b, ring, 0.0045, 6, SATIN, 17, 235);
    for (const k of [-0.4, 0, 0.4]) box(b, x - r * 0.85 * Math.cos(k), x + r * 0.85 * Math.cos(k), y + k * r - 0.002, y + k * r + 0.002, z - 0.003, z + 0.002, LIP, 17);
}
// the dashboard: one moulded surface swept across the car, the binnacle, the screen, vents, knobs, the console, the lever
function dashboard(b, D) {
    const { ex, zr, zf0, top, floor, Wi, ez } = D, deep = zf0 - zr;
    const P = [[zf0, top - 0.02], [zr + deep * 0.6, top + 0.016], [zr + 0.14, top + 0.022], [zr + 0.04, top + 0.01], [zr - 0.01, top - 0.014], [zr - 0.014, top - 0.04],
        [zr + 0.012, top - 0.058], [zr + 0.014, top - 0.078], [zr - 0.002, top - 0.15], [zr + 0.07, top - 0.26], [zr + 0.2, floor + 0.04]];
    const C = [DASHTOP, DASHTOP, DASHTOP, LIP, LIP, DASH, SATIN, DASH, DASH, FLOOR], A = [225, 235, 240, 245, 225, 210, 240, 215, 190, 150], N = 16;
    for (let j = 0; j < P.length - 1; j++) {
        const dz = P[j + 1][0] - P[j][0], dy = P[j + 1][1] - P[j][1]; let ny = -dz, nz = dy; const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; if (nz > 0.3 && ny < 0.3) { ny = -ny; nz = -nz; }
        for (let i = 0; i < N; i++) {
            const x0 = -Wi + 2 * Wi * i / N, x1 = -Wi + 2 * Wi * (i + 1) / N, d = (x, y) => y - (j < 5 ? 0.014 * (x / Wi) ** 6 : 0);
            q4(b, [[x0, d(x0, P[j][1]), P[j][0]], [x1, d(x1, P[j][1]), P[j][0]], [x1, d(x1, P[j + 1][1]), P[j + 1][0]], [x0, d(x0, P[j + 1][1]), P[j + 1][0]]], [0, ny, nz], C[j], A[j], 17);
        }
    }
    // the binnacle in front of him: a rounded hood over two dials and the display between them
    const by = top + 0.005, bz = zr - 0.05, hood = [];
    for (let k = 0; k <= 14; k++) { const a = Math.PI * (k / 14), x = ex + Math.cos(a) * 0.205, y = by + 0.005 + Math.sin(a) ** 0.7 * 0.093; hood.push([[x, y, bz - 0.04], [x, y + 0.012, bz + 0.09]]); }
    for (let k = 0; k < 14; k++) { const [A0, B0] = hood[k], [D0, C0] = hood[k + 1]; q4(b, [A0, B0, C0, D0], [0, 1, 0], DASHTOP, 240, 17); }
    tube(b, hood.map(h => h[0]), 0.0085, 6, LIP, 17, 235);
    box(b, ex - 0.2, ex + 0.2, by - 0.095, by + 0.05, bz + 0.004, bz + 0.05, SEAL, 3);          // the cluster's back panel
    dial(b, ex + 0.095, by - 0.02, bz - 0.01, 0.062, 0.25, false);                             // the speedometer (left)
    dial(b, ex - 0.095, by - 0.02, bz - 0.01, 0.062, 0.25, true);                              // the rev counter (right)
    quadV(b, [[ex + 0.03, by - 0.055, bz - 0.012], [ex + 0.03, by + 0.01, bz - 0.012], [ex - 0.03, by + 0.01, bz - 0.012], [ex - 0.03, by - 0.055, bz - 0.012]], [0, 0.25, -1], SCREEN, 11);
    // the centre screen in its bezel, vents, knobs, the glovebox's line
    pod(b, 0, top + 0.052, zr + 0.075, 0.125, 0.062, 0.016, SEAL, 3, 14);
    quadV(b, [[0.11, top + 0.004, zr + 0.052], [0.11, top + 0.1, zr + 0.062], [-0.11, top + 0.1, zr + 0.062], [-0.11, top + 0.004, zr + 0.052]], [0, 0.1, -1], SCREEN, 11);
    for (const [x0, x1, y0, y1, c] of [[0.02, 0.095, 0.062, 0.088, [90, 150, 200]], [0.02, 0.095, 0.018, 0.052, [70, 120, 90]], [-0.095, -0.004, 0.018, 0.026, [225, 170, 60]], [-0.055, -0.046, 0.026, 0.088, [225, 170, 60]]])
        quadV(b, [[x1, top + y0, zr + 0.0525 + y0 * 0.1], [x1, top + y1, zr + 0.0525 + y1 * 0.1], [x0, top + y1, zr + 0.0525 + y1 * 0.1], [x0, top + y0, zr + 0.0525 + y0 * 0.1]].map(p => [p[0], p[1], p[2] - 0.002]), [0, 0.1, -1], c, 11);
    for (const s of [1, -1]) { vent(b, s * (Wi - 0.095), top - 0.105, zr - 0.018, 0.043); vent(b, s * 0.052, top - 0.11, zr - 0.022, 0.034); }
    for (const x of [-0.07, 0, 0.07]) { pod(b, x, top - 0.185, zr - 0.012, 0.017, 0.017, 0.015, SATIN, 17, 10); }
    const gx = -ex, gy = top - 0.15; tube(b, [[gx - 0.17, gy, zr - 0.006], [gx + 0.17, gy, zr - 0.006]], 0.0035, 5, SEAL, 3, 200); pod(b, gx, gy - 0.028, zr + 0.004, 0.03, 0.008, 0.008, SATIN, 2, 8);
    pod(b, 0, floor + 0.12, zr - 0.2, 0.11, 0.15, 0.34, LIP, 17, 12, 215);                                  // the console between the seats
    tube(b, [[0.01, floor + 0.25, zr - 0.2], [0.012, floor + 0.37, zr - 0.23]], 0.011, 8, SATIN, 2, 230);      // the gear lever
    pod(b, 0.012, floor + 0.39, zr - 0.235, 0.029, 0.032, 0.029, SEAL, 3, 12);
    tube(b, [[-0.05, floor + 0.27, zr - 0.5], [-0.05, floor + 0.33, zr - 0.36]], 0.016, 8, SEAL, 3, 225);      // the handbrake
    // the steering column, from the dash to the wheel's hub
    const hub = wheelHub([ex, ey0(D), ez]);
    tube(b, [[hub[0], hub[1] - 0.02, hub[2] + 0.04], [hub[0], hub[1] + 0.02, zr + 0.06]], 0.035, 10, DARK, 3, 225);
}
function ey0(D) { return D.ey - EYE_UP; }
// under and outside the glass: the cowl to the bonnet, the wipers, the door mirrors; inside: the rear view mirror, the visors, a lamp
function fittings(b, S, D) {
    const { ex, ey, ez, zf0, cut, top, sill, roof, Wi, Wr, zHdr } = D;
    if (!D.big) { const hy = S.c3 ? 0.93 : S.hood - 0.015; q4(b, [[-Wi - 0.03, top - 0.022, zf0], [Wi + 0.03, top - 0.022, zf0], [Wi + 0.03, hy, cut + 0.07], [-Wi - 0.03, hy, cut + 0.07]], [0, 1, 0], SEAL, 230, 3); }
    for (const [x0, x1] of [[Wi * 0.62, -0.04], [-0.1, -Wi * 0.76]]) tube(b, [[x0, top - 0.022, zf0 + 0.02], [(x0 + x1) / 2, top - 0.012, zf0 + 0.004], [x1, top - 0.006, zf0 - 0.02]], 0.0065, 6, SEAL, 3, 230);
    const big = D.big, mw = big ? 0.085 : 0.098, mh = big ? 0.19 : 0.063;
    for (const s of [1, -1]) {
        const x = s * (Wi + (big ? 0.24 : 0.19)), y = sill + (big ? 0.28 : 0.088), z = zf0 - (big ? 0.1 : 0.22);
        pod(b, x, y, z, mw, mh, 0.055, [255, 255, 255], 0, 14);
        const R = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * 6.2832, c = Math.cos(a), n = Math.sin(a); R.push([x + Math.sign(c) * Math.abs(c) ** 0.5 * mw * 0.8, y + Math.sign(n) * Math.abs(n) ** 0.5 * mh * 0.76, z - 0.058]); }
        for (const [lo, hi, col] of [[-1, 0.08, [48, 50, 54]], [0.08, 1, [112, 132, 152]]]) {      // a dim picture in it: the road below, the sky above
            const Q = R.slice(0, 20).map(p => [p[0], Math.max(y + lo * mh, Math.min(y + hi * mh, p[1])), p[2]]), c = b.v(x, y + (Math.max(lo, -0.7) + Math.min(hi, 0.7)) / 2 * mh, z - 0.058, 0, 0, -1, 0, 0, col[0], col[1], col[2], 245, 0, 17, 0, 0);
            const I = Q.map(p => b.v(p[0], p[1], p[2], 0, 0, -1, 0, 0, col[0], col[1], col[2], 245, 0, 17, 0, 0)); for (let k = 0; k < 20; k++) b.tri(c, I[k], I[(k + 1) % 20]);
        }
        tube(b, [[s * (Wi - 0.01), sill + 0.025, z + 0.03], [x - s * mw * 0.7, y - mh * 0.7, z]], 0.019, 8, SEAL, 3, 220);
    }
    const my = roof - 0.092, mz = zHdr - 0.012;
    pod(b, -0.02, my, mz, 0.09, 0.029, 0.018, SEAL, 3, 14);
    for (const [y0, y1, c] of [[-0.019, -0.004, [46, 48, 52]], [-0.004, 0.019, [104, 124, 146]]])
        quadV(b, [[0.063, my + y0, mz - 0.02], [0.063, my + y1, mz - 0.02], [-0.103, my + y1, mz - 0.02], [-0.103, my + y0, mz - 0.02]], [0.2, 0.15, -1], c, 17);
    tube(b, [[-0.02, my + 0.022, mz], [-0.02, roof - 0.01, mz + 0.01]], 0.006, 6, SEAL, 3, 220);
    for (const s of [1, -1]) pod(b, s * Math.abs(ex), roof + 0.012, zHdr - 0.12, 0.17, 0.012, 0.075, LINER, 17, 10, 190);   // the sun visors, folded up
    pod(b, 0, roof + 0.03, ez - 0.12, 0.075, 0.01, 0.05, [232, 228, 214], 17, 8, 255);                                       // the roof lamp
    tube(b, [[-Wr + 0.015, roof - 0.045, ez + 0.2], [-Wr + 0.05, roof - 0.075, ez + 0.13], [-Wr + 0.05, roof - 0.075, ez - 0.01], [-Wr + 0.015, roof - 0.045, ez - 0.08]], 0.01, 6, LIP, 17, 220);   // the grab handle
}
// the cabin of a style: S its STYLES numbers, seat the driver's seat (x, y of the feet, z)
export function buildDash(S, seat) {
    const b = new Builder(12000), D = dims(seat, S); D.bus = !!S.bus; D.truck = !!S.truck;
    dashboard(b, D); sideWalls(b, D); shell(b, D); seats(b, D); fittings(b, S, D);
    return b;
}
const HUBO = [0, 0, 0], DIALO = [0, 0, 0];           // (0.47.0: wheelHub's and dialAt's answers, written in place each call (per frame in the cockpit): read them before the next call, or pass out)
export function wheelHub(seat, out) { const o = out || HUBO; o[0] = seat[0]; o[1] = seat[1] + EYE_UP - 0.43; o[2] = seat[2] + 0.47; return o; }   // (x, y, z in the car)
export const WHEEL_TILT = 0.38;                       // its plane leaning back from upright (rad)
// the steering wheel in its own frame: the hub at 0, its plane x / y, the driver toward -z
export function buildSteeringWheel() {
    const b = new Builder(3000), R = 0.185, rim = [];
    for (let k = 0; k <= 40; k++) { const a = k / 40 * 6.2832; rim.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
    tube(b, rim, 0.019, 10, [26, 26, 28], 3, 230);                                            // the leather rim
    for (const a of [0, Math.PI, -Math.PI / 2]) {                                              // three spokes: left, right, down
        const c = Math.cos(a), s = Math.sin(a);
        tube(b, [[c * 0.05, s * 0.05, 0.012], [c * (R - 0.012), s * (R - 0.012), 0]], 0.016, 8, [30, 30, 32], 3, 230);
    }
    box(b, -0.065, 0.065, -0.055, 0.045, 0.0, 0.05, [28, 28, 30], 3);                         // the hub (the airbag)
    disc(b, 0, -0.005, -0.002, 0.022, 0, 0, -1, 12, CHROME, 2);                               // the badge
    box(b, -0.15, -0.11, -0.012, 0.012, -0.012, 0.01, [44, 44, 48], 3);                       // the buttons on the spokes
    box(b, 0.11, 0.15, -0.012, 0.012, -0.012, 0.01, [44, 44, 48], 3);
    return b;
}
// his hands on the rim at ten to two (same frame as the wheel), in the instance's colour (his skin, CAR_FS part 12), with a cuff
export function buildHands() {
    const b = new Builder(2000), R = 0.185;
    for (const sg of [1, -1]) {
        const a = Math.PI / 2 + sg * 1.0, cx = Math.cos(a) * R, cy = Math.sin(a) * R;           // (at 10 and 2 o'clock)
        const tx = -Math.sin(a), ty = Math.cos(a);                                               // along the rim
        // the fist round the rim: a short fat tube along it, the thumb over the top
        tube(b, [[cx - tx * 0.045, cy - ty * 0.045, -0.006], [cx, cy, -0.012], [cx + tx * 0.045, cy + ty * 0.045, -0.006]], 0.031, 10, [255, 255, 255], 12, 230);
        tube(b, [[cx + tx * 0.03 * sg, cy + ty * 0.03 * sg, -0.03], [cx - Math.cos(a) * 0.03, cy - Math.sin(a) * 0.03, -0.045]], 0.012, 6, [255, 255, 255], 12, 230);
        // the wrist going back toward him
        tube(b, [[cx * 0.97, cy * 0.97, -0.02], [cx * 1.1, cy - 0.05, -0.09]], 0.024, 8, [255, 255, 255], 12, 230);
    }
    return b;
}
export function buildCuffs() {                       // his sleeves' cuffs and forearms (the instance's colour: his top)
    const b = new Builder(1000), R = 0.185;
    for (const sg of [1, -1]) {
        const a = Math.PI / 2 + sg * 1.0, cx = Math.cos(a) * R, cy = Math.sin(a) * R;
        tube(b, [[cx * 1.1, cy - 0.05, -0.085], [cx * 1.45, cy - 0.3, -0.2]], 0.032, 8, [255, 255, 255], 12, 225);
    }
    return b;
}
// a dial's needle in its own frame: its pivot at 0, pointing up (+y), the dial's face at z 0 (toward -z: the driver)
export function buildNeedle() {
    const b = new Builder(64), col = [255, 90, 30];
    const I = [[-0.003, -0.01, -0.004], [0.003, -0.01, -0.004], [0.0012, 0.054, -0.004], [-0.0012, 0.054, -0.004]].map(p => b.v(p[0], p[1], p[2], 0, 0, -1, 0, 0.05, col[0], col[1], col[2], 255, 0, 11, 0, 0));
    b.quad(I[0], I[1], I[2], I[3]); b.quad(I[3], I[2], I[1], I[0]);
    disc(b, 0, 0, -0.005, 0.008, 0, 0, -1, 10, [30, 30, 32], 3);
    return b;
}
function dashTop(seat, S) { const ey = seat[1] + EYE_UP; return Math.min(Math.min(S.belt, ey - 0.24) + 0.015, ey - 0.22); }   // (0.47.0: dims(seat, S).top without building all of dims each frame)
function clusterY(seat, S) { return dashTop(seat, S) + 0.005; }     // (the dials just above the dash's lip, over the wheel's rim)
export function dialAt(seat, S, which, out) {         // a dial's centre in the car (0 speed, 1 revs)
    const by = clusterY(seat, S), bz = seat[2] + 0.62 - 0.05, o = out || DIALO;   // (0.47.0: written in place, no array a frame)
    o[0] = seat[0] + (which ? -0.095 : 0.095); o[1] = by - 0.02; o[2] = bz - 0.013; return o;
}
