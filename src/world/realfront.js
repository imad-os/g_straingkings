// (step 8 of docs/XBOX_TV_PLAN.md) The fronts of real houses (district 15, src/world/real.js): their floors, colours, windows, ground floor and top as
// photos show them, on their real outlines. Shapes shared with the landmarks (src/world/landmarks.js): arches, slopes of green tiles, bowls, merlons.
// A house's far level is its walls with the shader's windows, like every other house (facade.js). Only photo materials (K.tex, K.winwall) are drawn far away.
import { rng } from '../engine/math.js';
import { L } from './materials.js';
import { readLook, R_WALLS, R_SHUT } from './real.js';
import { shutLayer, frame, wall, side, flat, ledge, winwall, wallWithOpenings, windowIn, balcony, awning, frontDoor, rolling, roof, cornerStrip } from './facade.js';
import { landmark } from './landmarks.js';
import { signsOn, hasShop, signOver } from './sheets.js';
import { rural } from './world.js';

export const TILE = [54, 122, 84], TILE_D = [38, 92, 64], WOOD = [92, 58, 38];
const GF = 4.0, FL = 3.2, TOP_H = [0.95, 0.75, 0.45, 1.1];
// (called for shots, the camera and collisions: no look unpacked, the bits read where they lie)
export function realHeight(lot) { return (lot.k >>> 18) & 1 ? (lot.n ? 4.3 + (lot.n - 1) * 3.1 + 1 : (lot.k >>> 19) & 3 ? 2.7 : 1.1) : GF + (lot.n - 1) * FL + (TOP_H[(lot.k >>> 15) & 7] || 0.75); }

// ---- shapes
// a quad through four points (each [x, y, z]) with its own normal, turned to look along (rx, ry, rz); us = photo repeats a metre; ribs = tile rows run from p0 to p3
export function face(b, p0, p1, p2, p3, rx, ry, rz, col, ao, layer, kind, us, ribs) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (nx * rx + ny * ry + nz * rz < 0 ? -1 : 1) * (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx /= l; ny /= l; nz /= l;
    const w = Math.sqrt(ux * ux + uy * uy + uz * uz) * (us || 0.5), h = Math.sqrt(vx * vx + vy * vy + vz * vz) * (us || 0.5);
    const i0 = b.v(p0[0], p0[1], p0[2], nx, ny, nz, 0, 0, col[0], col[1], col[2], ao, layer, kind, 0, 0), i1 = b.v(p1[0], p1[1], p1[2], nx, ny, nz, ribs ? 0 : w, ribs ? w : 0, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i2 = b.v(p2[0], p2[1], p2[2], nx, ny, nz, ribs ? h : w, ribs ? w : h, col[0], col[1], col[2], ao, layer, kind, 0, 0), i3 = b.v(p3[0], p3[1], p3[2], nx, ny, nz, ribs ? h : 0, ribs ? 0 : h, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    b.quad(i0, i1, i2, i3);
}
export const at = (F, s, h, d) => [F.ax + F.tx * s + F.nx * d, h, F.az + F.tz * s + F.nz * d];
// a box standing on a wall: s0..s1 along it, h0..h1 up, d0..d1 out of it (no back)
export function boxOn(b, F, s0, s1, h0, h1, d0, d1, col, layer, kind) {
    const k = kind || 0, y = layer === undefined ? L.plaster : layer;
    wall(b, F, s0, s1, h0, h1, d1, col, 235, y, k, 0, 0); side(b, F, s0, h0, h1, d0, d1, -1, col, 205, y, k); side(b, F, s1, h0, h1, d0, d1, 1, col, 205, y, k);
    flat(b, F, s0, s1, d0, d1, h1, true, col, 240, y, k); flat(b, F, s0, s1, d0, d1, h0, false, col, 140, y, k);
}
// the outline of an arch, from its left foot over the top to its right foot: [s, h, ...]. c = its middle, r = half its width at yc (the widest), ys = where it springs
// (under yc: a horseshoe), e = how pointed
export function archPts(c, r, ys, yc, e, n) {
    const R = r + e, a0 = Math.asin(Math.max(-1, (ys - yc) / R)), a1 = Math.acos(e / R), o = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(c + e - Math.cos(a) * R, yc + Math.sin(a) * R); }
    for (let i = n - 1; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push(c - e + Math.cos(a) * R, yc + Math.sin(a) * R); }
    return o;
}
// a wall s0..s1, h0..h1 with that arch open in it, `rec` deep; the opening reaches h0
export function archWall(b, F, s0, s1, h0, h1, P, d, rec, col, layer, ao) {
    const n = P.length / 2, m = (n - 1) / 2, A = ao || 245, top = P[m * 2 + 1];
    if (P[1] > h0) { wall(b, F, s0, P[0], h0, P[1] + 0.006, d, col, A, layer, 0, 0, 0); wall(b, F, P[(n - 1) * 2], s1, h0, P[1] + 0.006, d, col, A, layer, 0, 0, 0); }
    for (let i = 0; i < n - 1; i++) {                       // each side of it in slices up to the point
        const a = P[i * 2], h = P[i * 2 + 1], c = P[i * 2 + 2], g = P[i * 2 + 3], e = i < m ? s0 : s1;
        const V = (s, y) => { const q = at(F, s, y, d); return b.v(q[0], y, q[2], F.nx, 0, F.nz, s / 2, (y - F.base) / 2, col[0], col[1], col[2], A, layer, 0, 0, 0); };
        b.quad(V(e, h), V(a, h), V(c, g), V(e, g));
    }
    if (h1 > top) wall(b, F, s0, s1, top - 0.006, h1, d, col, A, layer, 0, 0, 0);
    if (rec > 0) archIn(b, F, P, h0, d, d - rec, col, layer);
}
// the inside of an arch: from depth d0 to d1, down to h0
export function archIn(b, F, P, h0, d0, d1, col, layer) {
    const n = P.length / 2;
    if (P[1] > h0) { side(b, F, P[0], h0, P[1], d0, d1, 1, col, 175, layer, 0); side(b, F, P[(n - 1) * 2], h0, P[1], d0, d1, -1, col, 175, layer, 0); }
    const m = P[((n - 1) / 2) * 2], hm = P[1] + (P[n] - P[1]) * 0.3;
    for (let i = 0; i < n - 1; i++) {
        const cs = m - (P[i * 2] + P[i * 2 + 2]) / 2, ch = hm - (P[i * 2 + 1] + P[i * 2 + 3]) / 2;
        face(b, at(F, P[i * 2], P[i * 2 + 1], d0), at(F, P[i * 2 + 2], P[i * 2 + 3], d0), at(F, P[i * 2 + 2], P[i * 2 + 3], d1), at(F, P[i * 2], P[i * 2 + 1], d1), F.tx * cs, ch, F.tz * cs, col, 165, layer, 0);
    }
}
// a raised band round an arch, w wide, standing at depth d
export function archBand(b, F, P, w, d, col, layer) {
    const n = P.length / 2, q = [];
    for (let i = 0; i < n; i++) {
        const j = Math.max(0, i - 1), k = Math.min(n - 1, i + 1), ds = P[k * 2] - P[j * 2], dh = P[k * 2 + 1] - P[j * 2 + 1], l = Math.sqrt(ds * ds + dh * dh) || 1;
        q.push(P[i * 2] - dh / l * w, P[i * 2 + 1] + ds / l * w);
    }
    for (let i = 0; i < n - 1; i++) face(b, at(F, P[i * 2], P[i * 2 + 1], d), at(F, P[i * 2 + 2], P[i * 2 + 3], d), at(F, q[i * 2 + 2], q[i * 2 + 3], d), at(F, q[i * 2], q[i * 2 + 1], d), F.nx, 0, F.nz, col, 250, layer, 0);
}
// an arch filled (a door, glass, a tiled panel): the whole opening from h0 at depth d
export function archFill(b, F, P, h0, d, col, layer, kind, rnd) {
    const n = P.length / 2, m = P[((n - 1) / 2) * 2], V = (s, h) => { const q = at(F, s, h, d); return b.v(q[0], h, q[2], F.nx, 0, F.nz, s / 2, (h - F.base) / 2, col[0], col[1], col[2], 215, layer, kind, rnd || 0, 0); };
    const c = V(m, h0);
    b.tri(V(P[0], h0), V(P[0], P[1]), c); for (let i = 0; i < n - 1; i++) b.tri(V(P[i * 2], P[i * 2 + 1]), V(P[i * 2 + 2], P[i * 2 + 3]), c); b.tri(V(P[(n - 1) * 2], P[1]), V(P[(n - 1) * 2], h0), c);
}
// an eave of green tiles over a wall: from `out` before it at h up to `back` behind it, h + rise; its underside of dark wood
export function tileEave(b, F, s0, s1, h, out, back, rise, ca, cb) {
    const a = ca ? out : 0, c = cb ? out : 0;
    face(b, at(F, s0 - a, h, out), at(F, s1 + c, h, out), at(F, s1, h + rise, -back), at(F, s0, h + rise, -back), F.nx, 2, F.nz, TILE, 240, L.rolling, 0, 0.5, true);
    wall(b, F, s0 - a, s1 + c, h - 0.12, h, out, TILE_D, 230, L.plaster, 0, 0, 0);
    flat(b, F, s0 - a, s1 + c, 0, out, h - 0.12, false, WOOD, 150, L.plaster, 0);
}
// a roof of four slopes of tiles over a rectangle (centre x, z; its axes ux, uz along hw and across hd), `over` past it; ridge along hw
export function hipRoof(b, x, z, ux, uz, hw, hd, over, y, rise, col, under) {
    const W = hw + over, D = hd + over, r = Math.max(0, W - D), P = (a, c, h) => [x + ux * a - uz * c, h, z + uz * a + ux * c], C = col || TILE, T = y + rise;
    const e = [P(-W, -D, y), P(W, -D, y), P(W, D, y), P(-W, D, y)], g = [P(-r, 0, T), P(r, 0, T)];
    face(b, e[0], e[1], g[1], g[0], uz, 1.5, -ux, C, 240, L.rolling, 0, 0.5, true); face(b, e[2], e[3], g[0], g[1], -uz, 1.5, ux, C, 240, L.rolling, 0, 0.5, true);
    face(b, e[1], e[2], g[1], g[1], ux, 1.5, uz, C, 235, L.rolling, 0, 0.5, true); face(b, e[3], e[0], g[0], g[0], -ux, 1.5, -uz, C, 235, L.rolling, 0, 0.5, true);
    for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4], ox = (p[0] + q[0]) / 2 - x, oz = (p[2] + q[2]) / 2 - z; face(b, [p[0], y - 0.16, p[2]], [q[0], y - 0.16, q[2]], q, p, ox, 0, oz, TILE_D, 225, L.plaster, 0); }
    face(b, [e[0][0], y - 0.16, e[0][2]], [e[1][0], y - 0.16, e[1][2]], [e[2][0], y - 0.16, e[2][2]], [e[3][0], y - 0.16, e[3][2]], 0, -1, 0, under || WOOD, 150, L.plaster, 0);
}
// a turned shape (a bowl, a basin, a ball): prof = [radius, height, ...] from the bottom up
export function lathe(b, x, y, z, prof, n, col, layer, kind, ao) {
    const m = prof.length / 2, A = ao || 235;
    for (let j = 0; j < m - 1; j++) {
        const r0 = prof[j * 2], h0 = prof[j * 2 + 1], r1 = prof[j * 2 + 2], h1 = prof[j * 2 + 3], l = Math.sqrt((r1 - r0) * (r1 - r0) + (h1 - h0) * (h1 - h0)) || 1, nr = (h1 - h0) / l, ny = (r0 - r1) / l, base = b.n;
        for (let i = 0; i <= n; i++) {
            const a = i / n * 6.283185, c = Math.cos(a), s = Math.sin(a), u = i / n * Math.max(1, Math.round(Math.max(r0, r1) * 3));
            b.v(x + c * r0, y + h0, z + s * r0, c * nr, ny, s * nr, u, h0 / 2 + r0 / 2, col[0], col[1], col[2], A, layer || 0, kind || 0, 0, 0); b.v(x + c * r1, y + h1, z + s * r1, c * nr, ny, s * nr, u, h1 / 2 + r1 / 2, col[0], col[1], col[2], A, layer || 0, kind || 0, 0, 0);
        }
        for (let i = 0; i < n; i++) { const a = base + i * 2; if (r0 < 1e-3) b.tri(a, a + 3, a + 1); else if (r1 < 1e-3) b.tri(a, a + 2, a + 1); else b.quad(a, a + 2, a + 3, a + 1); }
    }
}
// merlons along the top of a wall: stepped teeth
export function merlons(b, F, s0, s1, h, w, gap, hgt, d0, d1, col, lod) {
    const n = Math.max(1, Math.round((s1 - s0 + gap) / (w + gap))), p = (s1 - s0 + gap) / n;
    for (let i = 0; i < n; i++) {
        const a = s0 + i * p, c = a + p - gap;
        boxOn(b, F, a, c, h, h + hgt * (lod ? 1 : 0.6), d0, d1, col, L.plaster); wall(b, F, a, c, h, h + hgt * 0.6, d0, col, 200, L.plaster, 0, 0, 0);
        if (!lod) boxOn(b, F, a + w * 0.22, c - w * 0.22, h + hgt * 0.6, h + hgt, d0, d1, col, L.plaster);
    }
}

// how far a ledge d deep runs on round the corner from the wall A to the next one B (times d): both meet in the corner's middle, on a curve too
export const miter = (A, B) => Math.max(-0.9, Math.min(1.6, (A.tx * B.tz - A.tz * B.tx) / Math.max(0.2, 1 + A.tx * B.tx + A.tz * B.tz)));
// a shelf along a wall, h .. h + t high, d deep, with its ends cut for the corners (ea, eb: miter, or null: the end is closed)
export function shelf(b, F, s0, s1, h, t, d, ea, eb, col) {
    const a = s0 - (ea || 0) * d, c = s1 + (eb || 0) * d;
    wall(b, F, a, c, h, h + t, d, col, 238, L.plaster, 0, 0, 0);
    face(b, at(F, s0, h + t, 0), at(F, s1, h + t, 0), at(F, c, h + t, d), at(F, a, h + t, d), 0, 1, 0, col, 240, L.plaster, 0); face(b, at(F, s0, h, 0), at(F, s1, h, 0), at(F, c, h, d), at(F, a, h, d), 0, -1, 0, col, 150, L.plaster, 0);
    if (ea === null) side(b, F, s0, h, h + t, 0, d, -1, col, 212, L.plaster, 0); if (eb === null) side(b, F, s1, h, h + t, 0, d, 1, col, 212, L.plaster, 0);
}

// ---- a real house
const LK = {}, SI = [3, 4, 1, 2, 3, 2, 0, 3], AWN = [[178, 44, 38], [204, 196, 178], [40, 104, 70], [40, 78, 138], [150, 36, 34], [196, 128, 46]];
export function realLot(b, bA, lot, lod) {
    readLook(lot.k, LK);
    if (LK.own) { if (LK.v) landmark(b, bA, lot, lod, LK.v); return; }
    const look = { wall: LK.wall, shut: LK.shut, ground: LK.ground, win: LK.win, top: LK.top, awn: LK.awn, v: LK.v };
    if (hasShop(lot) && (look.ground === 1 || look.ground === 3) && look.v < 1024) look.ground = 0;          // (step 9: a real shop is known here)
    const poly = lot.p, nv = poly.length / 2, top = lot.fy && lot.fy.length ? Math.max.apply(null, lot.fy) : lot.y + 0.75, H = top + realHeight(lot), wc = R_WALLS[look.wall] || R_WALLS[0], sh = R_SHUT[look.shut] || R_SHUT[0];
    const fronts = {}; for (let k = 0; k < lot.f.length; k++) fronts[lot.f[k]] = lot.fy[k];
    const code = SI[look.shut] * 3 + (look.win === 1 ? 1 : 0) + 15 * (look.v % 17);
    for (let i = 0; i < nv; i++) {
        const F = frame(poly, i, lot.y); if (F.w < 0.3) continue;
        const front = fronts[i] !== undefined, more = Math.max(0, Math.floor((top - (front ? fronts[i] : lot.y + 0.75) + 0.4) / FL)), n = lot.n + more, foot = top - more * FL;      // (on a slope: whole floors more under the ground floor of the higher street)
        if (!front) { winwall(b, F, H, foot, F.w > 4.5 && (n > 2 || rural(lot.x0, lot.z0)) && look.win !== 4 ? n : 0, [wc[0] * 0.95 | 0, wc[1] * 0.945 | 0, wc[2] * 0.93 | 0], 225, L.plaster, code, 0); continue; }
        if (lod > 0 || F.w < 0.9) {
            const shops = look.ground === 0 || look.ground === 2 || look.ground === 4, wide = look.win === 1 || look.win === 6;
            winwall(b, F, H, foot, look.win === 4 || F.w < 2 ? 0 : n, wc, 235, L.plaster, code, wide ? 64 + (shops ? 128 : 0) : 32 + (shops ? 64 : 0));     // (shaders.js wallWindows: 64 without 32 = a front with wide windows)
            if (lod > 0 && look.win === 5 && look.v > 1023 && F.w > 1.2) for (let f = 1; f < n; f++) {              // (the long balconies of the houses he knows show from afar)
                const h = foot + GF + (f - 1) * FL, q = fronts[(i + 1) % nv] !== undefined, p = fronts[(i + nv - 1) % nv] !== undefined, B = p ? miter(frame(poly, (i + nv - 1) % nv, lot.y), F) * 0.95 : 0, E = q ? miter(F, frame(poly, (i + 1) % nv, lot.y)) * 0.95 : 0;
                wall(b, F, -B, F.w + E, h - 0.14, h + (look.v % 3 ? 0.3 : 0.92), 0.95, wc, 240, L.plaster, 0, 0, 0); face(b, at(F, 0, h - 0.14, 0), at(F, F.w, h - 0.14, 0), at(F, F.w + E, h - 0.14, 0.95), at(F, -B, h - 0.14, 0.95), 0, -1, 0, wc, 140, L.plaster, 0);
            }
        }
        else houseFront(b, bA, F, n, lot.y, look, rng(lot.k % 1000003 + i * 131), foot, H, wc, sh, fronts[i], fronts[(i + nv - 1) % nv] !== undefined, fronts[(i + 1) % nv] !== undefined, frame(poly, (i + nv - 1) % nv, lot.y), frame(poly, (i + 1) % nv, lot.y));
        if (look.top === 2) tileEave(b, F, 0, F.w, H - 0.45, 0.65, 0.5, 0.5, fronts[(i + nv - 1) % nv] !== undefined, fronts[(i + 1) % nv] !== undefined);
        if (lod > 0) signsOn(lot, F, top);                       // (its real shops' signs: once, with the tile)
    }
    roof(b, lot, rng(look.v + 7), poly, H, H - Math.min(TOP_H[look.top], 0.9), wc, lod, look.top === 2 || lot.n < 2);
}
function houseFront(b, bA, F, nf, g0, o, R, top, H, wc, sh, y, ca, cb, Fa, Fb) {
    const ea = ca ? miter(Fa, F) : null, eb = cb ? miter(F, Fb) : null, nb = Math.max(1, Math.round(F.w / 3.4)), bw = F.w / nb, g1 = top + GF, foot = [wc[0] * 0.9 | 0, wc[1] * 0.89 | 0, wc[2] * 0.86 | 0], fr = o.win === 1 ? [70, 66, 62] : [232, 230, 224];
    cornerStrip(b, Fa, F, g0, g1, H, wc, L.plaster, wc); if (!cb) cornerStrip(b, F, Fb, g0, g1, H, wc, L.plaster, wc);
    wall(b, F, 0, F.w, g0, y + 0.05, 0, foot, 190, L.plaster, 0, 0, 0);
    const door = Math.floor(R() * nb), one = AWN[o.v % AWN.length];
    for (let k = 0; k < nb; k++) {
        const s0 = k * bw, s1 = s0 + bw, m = (s0 + s1) / 2, shopK = o.ground === 4 ? (R() < 0.45 ? 1 : 0) : R() < 0.2 ? 1 : 0, seed = o.v + k * 7;
        if (o.ground === 3) { wall(b, F, s0, s1, y, g1, 0, wc, 240, L.plaster, 0, 0, 0); continue; }
        if (o.ground === 1 || (o.ground === 0 && nb > 2 && k === door && nf > 1)) {                   // the house's door, or windows
            if (k === door) { frontDoor(b, F, m - 0.7, m + 0.7, y + 0.02, seed, false); wallWithOpenings(b, F, s0, s1, y, g1, [[m - 0.7, m + 0.7, y + 0.02, y + 2.7]], 0.3, wc, L.plaster); }
            else { const w = Math.min(1.2, bw - 0.7) / 2, op = [m - w, m + w, y + 1.1, y + 2.7]; wallWithOpenings(b, F, s0, s1, y, g1, [op], 0.22, wc, L.plaster); windowIn(b, bA, F, op, 0.22, fr, sh, R, 0, false); if (bA) wall(bA, F, op[0], op[1], op[2], op[3], 0.02, [34, 36, 38], 255, 0, 6, 0, 1, 1); }
            continue;
        }
        const arch = o.ground === 2, p = 0.24, a = s0 + p, c = s1 - p, gt = Math.min(g1 - 0.75, y + 3.1);
        if (arch) {                                                                                 // a round arch, the shop behind it
            const r = Math.min((c - a) / 2, 1.5), P = archPts(m, r, y + 1.85, y + 1.85, 0, 6);
            archWall(b, F, s0, s1, y, g1, P, 0, 0.35, wc, L.plaster); archBand(b, F, P, 0.16, 0.03, foot, L.plaster);
            wall(b, F, m - r, m + r, y, P[P.length / 2] + 0.02, -0.35, shopK ? [120, 124, 128] : [58, 60, 64], 235, shopK ? L.rolling : 0, shopK ? 0 : 1, (90 + R() * 160) | 0, shopK ? 0 : 1, shopK ? 0 : 1);
        } else {
            wall(b, F, s0, a, y, g1, 0, wc, 240, L.plaster, 0, 0, 0); wall(b, F, c, s1, y, g1, 0, wc, 240, L.plaster, 0, 0, 0); wall(b, F, a - 0.006, c + 0.006, gt, g1, 0, wc, 240, L.plaster, 0, 0, 0);
            side(b, F, a, y, gt, 0, -0.25, 1, wc, 165, L.plaster, 0); side(b, F, c, y, gt, 0, -0.25, -1, wc, 165, L.plaster, 0); flat(b, F, a, c, -0.25, 0, gt, false, wc, 135, L.plaster, 0);
            if (shopK) rolling(b, F, a, c, y, gt, seed); else { wall(b, F, a, c, y + 0.35, gt, -0.2, [62, 60, 58], 255, 0, 1, (80 + R() * 175) | 0, 1, 1); wall(b, F, a, c, y, y + 0.36, -0.19, foot, 215, L.stone, 0, 0, 0); }
        }
        if (o.awn && !shopK && R() < o.awn / 3 + 0.05 && !signOver(F, a, c)) awning(b, F, a - 0.12, c + 0.12, gt + 0.12, o.ground === 4 ? AWN[(o.v + k) % AWN.length] : one);
    }
    if (nf > 1) shelf(b, F, 0, F.w, g1 - 0.08, 0.16, o.win === 1 ? 0.3 : 0.12, ea, eb, wc);
    for (let f = 1; f < nf; f++) {
        const h0 = g1 + (f - 1) * FL, h1 = h0 + FL, ops = [];
        if (o.win === 4) { wall(b, F, 0, F.w, h0, h1, 0, wc, 245, L.plaster, 0, 0, 0); continue; }
        if (o.win === 6) { offices(b, F, nb, h0, h1, wc, R, f === 1 ? g1 + (nf - 1) * FL : 0); continue; }
        for (let k = 0; k < nb; k++) {
            const m = (k + 0.5) * bw;
            if (o.win === 3 && (k + f + o.v) % 3 === 0 && nb > 1) continue;
            const w = (o.win === 1 ? bw - 0.55 : o.win === 5 ? Math.min(2.0, bw - 0.7) : o.win === 2 ? Math.min(1.2, bw - 0.9) : o.win === 3 ? Math.min(0.95, bw - 0.8) : Math.min(1.25, bw - 1.1)) / 2; if (w < 0.25) continue;
            ops.push([m - w, m + w, h0 + (o.win === 2 || o.win === 5 ? 0.06 : o.win === 1 ? 1.0 : 0.95), h0 + (o.win === 1 ? 2.55 : 2.45)]);
        }
        wallWithOpenings(b, F, 0, F.w, h0, h1, ops, 0.24, wc, L.plaster);
        for (const op of ops) {
            if (o.win === 1) {                                                              // wide windows of the 1940s: brown blinds rolled down as each one likes
                wall(b, F, op[0], op[1], op[2], op[3], -0.22, fr, 255, 0, 1, (R() * 255) | 0, 0, 1);
                const q = (op[1] - op[0]) / 2; for (let e = 0; e < 2; e++) { const z = R(), dn = z < 0.35 ? 1 : z < 0.75 ? 0.2 + R() * 0.5 : 0; if (dn) wall(b, F, op[0] + q * e + 0.03, op[0] + q * (e + 1) - 0.03, op[3] - (op[3] - op[2]) * dn, op[3], -0.17, sh, 230, shutLayer(sh), 0, 0, 0); }
            } else windowIn(b, bA, F, op, 0.24, fr, sh, R, f, o.win === 2 || o.win === 5);
            if (o.win === 2) balcony(b, bA, F, op[0] - 0.3, op[1] + 0.3, h0, wc);
        }
        if (o.win === 1) { shelf(b, F, 0, F.w, h0 + 0.86, 0.12, 0.18, ea, eb, wc); shelf(b, F, 0, F.w, h0 + 2.6, 0.14, 0.42, ea, eb, wc); }
        else if (o.win === 5) {                                                                     // long balconies: right round a curve; on a long straight front two or three bays each
            if (nb < 5) longBalcony(b, bA, F, 0, F.w, h0, ea, eb, wc, o.v);
            else for (let k = o.v % 2; k < nb; k += 4) longBalcony(b, bA, F, k * bw + 0.2, Math.min(nb, k + 3) * bw - 0.2, h0, null, null, wc, o.v);
        }
        else if (f === nf - 1 && o.top === 0) ledge(b, F, 0, F.w, h1 - 0.14, 0.12, 0.08, wc, ca, cb);
    }
    const ht = g1 + (nf - 1) * FL;
    if (o.top === 0) shelf(b, F, 0, F.w, ht, 0.3, 0.28, ea, eb, wc); else if (o.top === 1) shelf(b, F, 0, F.w, H - 0.14, 0.14, 0.1, ea, eb, wc);
    wall(b, F, 0, F.w, ht, o.top === 3 ? H - 0.55 : H, 0, wc, 245, L.plaster, 0, 0, 0);
    if (o.top === 3) merlons(b, F, 0, F.w, H - 0.55, 0.5, 0.3, 0.55, -0.25, 0, wc, 0);
}
// a balcony as long as s0..s1, its ends cut for the corners: the slab, then a white parapet (v % 3 = 0) or iron railings
function longBalcony(b, bA, F, s0, s1, h, ea, eb, wc, v) {
    const d = 0.95, a = s0 - (ea || 0) * d, c = s1 + (eb || 0) * d, solid = v % 3 === 0, T = solid ? 0.92 : 0.02;
    wall(b, F, a, c, h - 0.14, h + T, d, wc, 240, L.plaster, 0, 0, 0);
    face(b, at(F, s0, h - 0.14, 0), at(F, s1, h - 0.14, 0), at(F, c, h - 0.14, d), at(F, a, h - 0.14, d), 0, -1, 0, wc, 140, L.plaster, 0); face(b, at(F, s0, h + 0.02, 0), at(F, s1, h + 0.02, 0), at(F, c, h + 0.02, d), at(F, a, h + 0.02, d), 0, 1, 0, [206, 200, 190], 225, L.curb, 0);
    if (ea === null) side(b, F, s0, h - 0.14, h + T, 0, d, -1, wc, 212, L.plaster, 0); if (eb === null) side(b, F, s1, h - 0.14, h + T, 0, d, 1, wc, 212, L.plaster, 0);
    if (solid) { const e = d - 0.1, a1 = s0 - (ea || 0) * e, c1 = s1 + (eb || 0) * e; face(b, at(F, a1, h, e), at(F, c1, h, e), at(F, c1, h + T, e), at(F, a1, h + T, e), -F.nx, 0, -F.nz, wc, 190, L.plaster, 0); face(b, at(F, a, h + T, d), at(F, c, h + T, d), at(F, c1, h + T, e), at(F, a1, h + T, e), 0, 1, 0, wc, 240, L.plaster, 0); return; }
    if (!bA) return;
    railing(bA, F, a, c, h + 0.02, h + 1.05, d - 0.03);
    for (const [s, e, k] of [[s0, ea, -1], [s1, eb, 1]]) if (e === null) railing(bA, { ax: F.ax + F.tx * s, az: F.az + F.tz * s, tx: F.nx, tz: F.nz, nx: F.tx * k, nz: F.tz * k, w: d, base: F.base }, 0, d - 0.03, h + 0.02, h + 1.05, 0.02);
}
// one floor of an office house: a strip of glass set in between white bands; with the first floor (top > 0) its fins up to the roof
function offices(b, F, nb, h0, h1, wc, R, top) {
    const a = h0 + 0.85, c = h1 - 0.5, n = nb * 2, w = F.w / n;
    wall(b, F, 0, F.w, h0, a, 0, wc, 242, L.plaster, 0, 0, 0); wall(b, F, 0, F.w, c, h1, 0, wc, 242, L.plaster, 0, 0, 0); flat(b, F, 0, F.w, -0.22, 0, a, true, wc, 225, L.plaster, 0); flat(b, F, 0, F.w, -0.22, 0, c, false, wc, 140, L.plaster, 0);
    for (let k = 0; k < n; k++) wall(b, F, k * w, (k + 1) * w, a, c, -0.22, [86, 90, 94], 255, 0, 1, (R() * 255) | 0, 0, 1);
    if (top) for (let k = 0; k <= n; k++) { const s = Math.max(0.07, Math.min(F.w - 0.07, k * w)); boxOn(b, F, s - 0.07, s + 0.07, h0, top, -0.22, 0.16, wc, L.plaster); }
}
// iron railings of any length: bars every 20 cm between two rails (shaders.js CUT_FS type 1)
export function railing(bA, F, s0, s1, h0, h1, d, col) {
    const V = (s, h, v) => { const p = at(F, s, h, d), c = col || [34, 36, 38]; return bA.v(p[0], h, p[2], F.nx, 0, F.nz, s / 1.8, v, c[0], c[1], c[2], 255, 0, 6, 0, 1); };
    bA.quad(V(s0, h0, 0), V(s1, h0, 0), V(s1, h1, 1), V(s0, h1, 1));
}
