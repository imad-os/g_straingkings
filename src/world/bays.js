// (0.32.0, owner 2026-12-07: "repair garages that stay open, and when I get inside it closes so I do the changes: upgrades
// and painting to lose the police") Drive-in workshops standing beside their streets. Our own design. Built with the city's
// tiles into the ground mesh; the walls are solid (collision-only lots, as in src/world/bases.js). The roller door is not
// here: it moves (src/sim/bay.js, drawn as slats by main.js).
// (0.39.0, owner 2026-12-09: "make sure the garages are in buildings, like the real world") each garage is the ground floor
// of an apartment building, as in Tangier: two or three storeys over it (windows with shutters, balconies, air conditioners,
// a parapet, a water tank and a dish on the roof), and beside the door, where there is room, the building's other half (the
// stairs' door, a barred window). The same frame makes his own garages (own: true: a private roller door, src/sim/garage.js).
import { K, L } from './materials.js';

// x, z: the floor's middle; d: which way one drives in (0: +z, 1: +x, 2: -z, 3: -x), or hd: that heading in radians (0.39.0); fl: storeys over it; side: the building's
// other half on this side of the door (1 / -1 across, 0 none); own: one of his garages (src/sim/garage.js GARS)
export const BAYS = [
    { id: 'mourad', x: 325, z: -471, d: 3 },
    { id: 'atlas', x: -429, z: 2964, d: 1 },
    { id: 'iberia', x: -704, z: -240, d: 0 },
    { id: 'marchan', x: -1445, z: -530, d: 1 },
    { id: 'souani', x: 369, z: 708, d: 0 },
    { id: 'benimakada', x: -238, z: 1470, d: 2 },
    { id: 'malabata', x: 2332, z: 544, d: 3 }
];
// (0.39.0) his garages, to buy: each its own building (the spots checked against the city's lots: tests/parkings.mjs)
export const OWN_BAYS = [];
export function addOwnBay(o) { const B = Object.assign({ own: true, fl: 3, side: 0 }, o); prep(B); BAYS.push(B); OWN_BAYS.push(B); return B; }
export const BAY_W = 2.5, BAY_D = 4.2, BAY_H = 3.1;          // half width inside, half depth, the door's height
function prep(B) { if (B.d === undefined) B.d = 0; B.h = B.hd !== undefined ? B.hd : B.d * Math.PI / 2; B.fx = Math.sin(B.h); B.fz = Math.cos(B.h); if (Math.abs(B.fx) < 1e-9) B.fx = 0; if (Math.abs(B.fz) < 1e-9) B.fz = 0; B.y = null; if (B.fl === undefined) B.fl = 2 + (B.id.length % 2); if (B.side === undefined) B.side = 0; }
for (const B of BAYS) prep(B);
export function bayAt(id) { return BAYS.find(B => B.id === id) || null; }
// local (lx across, lz inwards) to the world, and back
export function bayX(B, lx, lz) { return B.x + B.fz * lx + B.fx * lz; }
export function bayZ(B, lx, lz) { return B.z - B.fx * lx + B.fz * lz; }
export function bayLx(B, x, z) { return (x - B.x) * B.fz - (z - B.z) * B.fx; }
export function bayLz(B, x, z) { return (x - B.x) * B.fx + (z - B.z) * B.fz; }
// where no tree, lamp or palm may stand: the building and its way in
export function bayClear(B, x, z) { const lx = bayLx(B, x, z), lz = bayLz(B, x, z), s = B.side || 0; return lx > -BAY_W - 2 - (s < 0 ? SIDE : 0) && lx < BAY_W + 2 + (s > 0 ? SIDE : 0) && lz > -BAY_D - 9 && lz < BAY_D + 2; }
export const SIDE = 3.4;                                       // (0.39.0) the building's other half beside the door

const WALL = [214, 208, 194], TRIM = [188, 40, 34], TRIM2 = [40, 82, 150], ROOF = [92, 94, 98], DARK = [46, 48, 52], STEEL = [150, 156, 162], YELLOW = [232, 188, 46], LAMP = [255, 244, 214];
// a box given in the garage's own frame
function part(b, B, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer, ao) { obox(b, B.x, B.z, B.fx, B.fz, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer, ao); }
// (0.39.0) a box turned to any heading: (ox, oz) the origin, (fx, fz) the local +z (lx across = (fz, -fx)); five faces as box()
export function obox(b, ox, oz, fx, fz, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer, ao) {
    if (lx0 > lx1) { const t = lx0; lx0 = lx1; lx1 = t; } if (lz0 > lz1) { const t = lz0; lz0 = lz1; lz1 = t; }
    const T = kind === K.tex, A = ao || 235, lo = A - 45, ly = layer || 0;
    const X = (lx, lz) => ox + fz * lx + fx * lz, Z = (lx, lz) => oz - fx * lx + fz * lz;
    const face = (a0, c0, a1, c1, ya, yb, nx, ny, nz, w, h) => {      // (a, c) = (lx, lz) of the two bottom corners
        const u = T ? w / 3 : 0, v = T ? h / 3 : 0;
        const i0 = b.v(X(a0, c0), ya, Z(a0, c0), nx, ny, nz, 0, 0, col[0], col[1], col[2], lo, ly, kind, 0, 0), i1 = b.v(X(a1, c1), ya, Z(a1, c1), nx, ny, nz, u, 0, col[0], col[1], col[2], lo, ly, kind, 0, 0);
        const i2 = b.v(X(a1, c1), yb, Z(a1, c1), nx, ny, nz, u, v, col[0], col[1], col[2], A, ly, kind, 0, 0), i3 = b.v(X(a0, c0), yb, Z(a0, c0), nx, ny, nz, 0, v, col[0], col[1], col[2], A, ly, kind, 0, 0);
        b.quad(i0, i1, i2, i3);
    };
    const w = lx1 - lx0, h = y1 - y0, d = lz1 - lz0;
    face(lx0, lz0, lx1, lz0, y0, y1, -fx, 0, -fz, w, h);                    // front (-lz)
    face(lx1, lz1, lx0, lz1, y0, y1, fx, 0, fz, w, h);                      // back (+lz)
    face(lx0, lz1, lx0, lz0, y0, y1, -fz, 0, fx, d, h);                     // -lx side
    face(lx1, lz0, lx1, lz1, y0, y1, fz, 0, -fx, d, h);                     // +lx side
    const i0 = b.v(X(lx0, lz0), y1, Z(lx0, lz0), 0, 1, 0, 0, 0, col[0], col[1], col[2], A, ly, kind, 0, 0), i1 = b.v(X(lx1, lz0), y1, Z(lx1, lz0), 0, 1, 0, T ? w / 3 : 0, 0, col[0], col[1], col[2], A, ly, kind, 0, 0);
    const i2 = b.v(X(lx1, lz1), y1, Z(lx1, lz1), 0, 1, 0, T ? w / 3 : 0, T ? d / 3 : 0, col[0], col[1], col[2], A, ly, kind, 0, 0), i3 = b.v(X(lx0, lz1), y1, Z(lx0, lz1), 0, 1, 0, 0, T ? d / 3 : 0, col[0], col[1], col[2], A, ly, kind, 0, 0);
    b.quad(i0, i1, i2, i3);
}
// (0.39.0) a solid wall (a collision-only lot) turned to any heading: the lot's outline and its box
export function oLot(ox, oz, fx, fz, lx0, lx1, lz0, lz1, y) {
    const X = (lx, lz) => ox + fz * lx + fx * lz, Z = (lx, lz) => oz - fx * lx + fz * lz;
    const p = [X(lx0, lz0), Z(lx0, lz0), X(lx1, lz0), Z(lx1, lz0), X(lx1, lz1), Z(lx1, lz1), X(lx0, lz1), Z(lx0, lz1)];
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < 8; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
    return { p, f: [], fy: [], n: 0, y, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 };
}
function draw(b, B, y) {
    const trim = B.own ? OWNT : B.d & 1 ? TRIM2 : TRIM, W = BAY_W, D = BAY_D, H = BAY_H;
    building(b, B, y, trim);
    part(b, B, -W - 0.3, W + 0.3, y - 0.5, y + 0.05, -D - 0.6, D + 0.3, [170, 166, 156], K.tex, L.curb);            // the floor
    for (const s of [-1, 1]) {
        part(b, B, s > 0 ? W : -W - 0.3, s > 0 ? W + 0.3 : -W, y, y + H + 0.5, -D, D + 0.3, WALL, K.tex, L.plaster);   // side walls
        part(b, B, s > 0 ? W + 0.3 : -W - 0.34, s > 0 ? W + 0.34 : -W - 0.3, y + 0.9, y + 1.15, -D, D + 0.3, trim, K.paint);
        part(b, B, s * W - 0.12, s * W + 0.12, y, y + H + 0.5, -D - 0.14, -D, YELLOW, K.paint);                        // the door's guides
        part(b, B, s * (W - 0.06) - 0.03, s * (W - 0.06) + 0.03, y + 2.7, y + 2.82, -1.6, 1.8, LAMP, K.light);         // strip lights
    }
    part(b, B, -W, W, y, y + H + 0.5, D, D + 0.3, WALL, K.tex, L.plaster);                                            // the back wall
    part(b, B, -W - 0.5, W + 0.5, y + H + 0.5, y + H + 0.72, -D - 0.3, D + 0.5, ROOF, K.paint);                       // the roof
    part(b, B, -W - 0.3, W + 0.3, y + H, y + H + 0.5, -D - 0.16, -D + 0.14, trim, K.paint);                           // over the door: the sign's band
    // inside: a tool board, a bench, a tyre rack, drums
    part(b, B, -1.9, 0.2, y + 1.3, y + 2.3, D - 0.06, D, DARK, K.paint);
    for (let i = 0; i < 7; i++) part(b, B, -1.75 + i * 0.28, -1.66 + i * 0.28, y + 1.5, y + 2.1 - (i % 3) * 0.12, D - 0.1, D - 0.06, STEEL, K.paint);
    part(b, B, -2.2, 0.4, y + 0.82, y + 0.9, D - 0.55, D, [120, 84, 52], K.paint); part(b, B, -2.15, -2.05, y, y + 0.82, D - 0.5, D - 0.4, DARK, K.paint); part(b, B, 0.25, 0.35, y, y + 0.82, D - 0.5, D - 0.4, DARK, K.paint);
    for (let i = 0; i < 3; i++) part(b, B, 1.7, 2.35, y + 0.06 + i * 0.27, y + 0.3 + i * 0.27, D - 0.75, D - 0.1, [30, 30, 32], K.paint);
    part(b, B, 0.8, 1.35, y, y + 0.9, D - 0.65, D - 0.1, trim, K.paint);
    // the way in: yellow lines
    for (const s of [-1.9, 1.78]) part(b, B, s, s + 0.12, y + 0.05, y + 0.062, -D - 0.6, 1.5, YELLOW, K.paint);
}
// (0.39.0) the building the garage is the ground floor of
const OWNT = [34, 96, 74], PLAST = [[236, 232, 222], [230, 214, 184], [240, 236, 226], [226, 206, 170], [232, 226, 212]], SHUT = [[46, 104, 150], [52, 120, 84], [150, 70, 44], [70, 82, 96]];
const WOOD = [92, 58, 34], FRAME = [242, 240, 234], IRON = [36, 38, 40], GLASS = [40, 56, 70], TANK = [228, 228, 224], ACU = [196, 198, 196];
function building(b, B, y, trim) {
    const W = BAY_W, D = BAY_D, H = BAY_H, s = B.side || 0, k = (B.x * 7 + B.z * 13) >>> 0;
    const col = PLAST[k % PLAST.length], sh = SHUT[(k >>> 3) % SHUT.length];
    const xl = -W - 0.3 - (s < 0 ? SIDE : 0), xr = W + 0.3 + (s > 0 ? SIDE : 0), z0 = -D - 0.16, z1 = D + 0.3;
    const base = y + H + 0.72, FH = 3.05, fl = B.fl, top = base + fl * FH;
    if (s) {                                                                                             // the other half at street level
        const a = s > 0 ? W + 0.3 : xl, c = s > 0 ? xr : -W - 0.3, m = (a + c) / 2;
        part(b, B, a, c, y - 0.5, base, z0, z1, col, K.tex, L.plaster);
        part(b, B, m - 0.62, m + 0.62, y, y + 2.35, z0 - 0.06, z0, WOOD, K.paint);                       // the stairs' door
        part(b, B, m - 0.75, m + 0.75, y + 2.35, y + 2.5, z0 - 0.1, z0, FRAME, K.paint);
        part(b, B, m - 0.08, m + 0.08, y + 1.0, y + 1.12, z0 - 0.09, z0 - 0.06, [196, 160, 70], K.paint);   // (its brass handle)
        part(b, B, a + 0.25, a + 0.25 + 0.5, y + 0.3, y + 0.5, z0 - 0.3, z0, [160, 156, 148], K.tex, L.stone);   // a step
    }
    part(b, B, xl, xr, base - 0.02, top, z0, z1, col, K.tex, L.plaster);                                  // the storeys
    part(b, B, xl - 0.05, xr + 0.05, base - 0.02, base + 0.14, z0 - 0.06, z1 + 0.05, FRAME, K.paint);     // a cornice over the shop floor
    const n = Math.max(2, Math.floor((xr - xl) / 2.7)), step = (xr - xl) / n;
    for (let f = 0; f < fl; f++) {
        const fy = base + f * FH;
        for (let i = 0; i < n; i++) {
            const cx = xl + step * (i + 0.5), bal = (f + i) % 3 === 0;
            part(b, B, cx - 0.55, cx + 0.55, fy + (bal ? 0.15 : 0.85), fy + 2.3, z0 - 0.04, z0 + 0.02, GLASS, K.glass);          // the window (a french window on a balcony)
            part(b, B, cx - 0.66, cx + 0.66, fy + 2.3, fy + 2.42, z0 - 0.08, z0, FRAME, K.paint);
            if (!bal) part(b, B, cx - 0.68, cx + 0.68, fy + 0.74, fy + 0.85, z0 - 0.14, z0, FRAME, K.paint);                    // its sill
            for (const q of [-1, 1]) part(b, B, cx + q * 0.6 + (q > 0 ? 0 : -0.42), cx + q * 0.6 + (q > 0 ? 0.42 : 0), fy + (bal ? 0.15 : 0.85), fy + 2.3, z0 - 0.07, z0 - 0.02, sh, K.paint);   // the shutters, open
            if (bal) {                                                                                   // a balcony with a railing
                part(b, B, cx - 0.95, cx + 0.95, fy + 0.02, fy + 0.15, z0 - 0.9, z0, [210, 206, 198], K.tex, L.stone);
                part(b, B, cx - 0.95, cx + 0.95, fy + 1.0, fy + 1.05, z0 - 0.9, z0 - 0.85, IRON, K.paint);
                for (let r = 0; r <= 8; r++) part(b, B, cx - 0.95 + r * 0.2375 - 0.015, cx - 0.95 + r * 0.2375 + 0.015, fy + 0.15, fy + 1.0, z0 - 0.9, z0 - 0.87, IRON, K.paint);
                for (const q of [-1, 1]) part(b, B, cx + q * 0.95 - 0.015, cx + q * 0.95 + 0.015, fy + 0.15, fy + 1.05, z0 - 0.9, z0, IRON, K.paint);
            } else if ((i + f + k) % 4 === 1) part(b, B, cx + 0.75, cx + 1.25, fy + 1.4, fy + 1.85, z0 - 0.32, z0, ACU, K.paint);   // an air conditioner
        }
        for (const q of [-1, 1]) {                                                                         // a window on each side
            const lx = q < 0 ? xl : xr, zc = (z0 + z1) / 2;
            part(b, B, lx + (q < 0 ? -0.04 : -0.02), lx + (q < 0 ? 0.02 : 0.04), fy + 0.85, fy + 2.2, zc - 0.5, zc + 0.5, GLASS, K.glass);
            part(b, B, lx + (q < 0 ? -0.08 : 0), lx + (q < 0 ? 0 : 0.08), fy + 2.2, fy + 2.32, zc - 0.6, zc + 0.6, FRAME, K.paint);
        }
        if (f) part(b, B, xl - 0.03, xr + 0.03, fy - 0.08, fy + 0.04, z0 - 0.05, z1 + 0.03, col.map(v => v - 14), K.paint);   // the floors' band
    }
    // the roof: a parapet, a water tank, a dish, the stairs' box
    for (const q of [-1, 1]) part(b, B, q < 0 ? xl : xr - 0.2, q < 0 ? xl + 0.2 : xr, top, top + 0.9, z0, z1, col, K.tex, L.plaster);
    part(b, B, xl, xr, top, top + 0.9, z0, z0 + 0.2, col, K.tex, L.plaster); part(b, B, xl, xr, top, top + 0.9, z1 - 0.2, z1, col, K.tex, L.plaster);
    part(b, B, xl + 0.2, xr - 0.2, top, top + 0.05, z0 + 0.2, z1 - 0.2, [196, 186, 170], K.tex, L.roof);
    part(b, B, xr - 1.6, xr - 0.4, top, top + 2.4, z1 - 2.4, z1 - 0.3, col, K.tex, L.plaster);
    part(b, B, xl + 0.6, xl + 1.6, top + 0.4, top + 1.5, z1 - 1.6, z1 - 0.6, TANK, K.paint); part(b, B, xl + 0.7, xl + 1.5, top, top + 0.4, z1 - 1.5, z1 - 0.7, IRON, K.paint);
    part(b, B, xl + 2.1, xl + 2.16, top + 0.4, top + 1.3, z1 - 1.2, z1 - 0.5, [214, 214, 212], K.paint); part(b, B, xl + 2.05, xl + 2.25, top, top + 0.4, z1 - 0.95, z1 - 0.75, IRON, K.paint);
    if (B.own) part(b, B, -W + 0.2, W - 0.2, y + H + 0.08, y + H + 0.42, -D - 0.2, -D - 0.16, [240, 240, 236], K.paint);   // his door's plate (no workshop's sign)
}
// with a tile's ground (world.js): draws the ones standing in this chunk and gives them their solid walls
export function bayChunk(sb, lots, ux, uz, ground) {
    for (let i = 0; i < BAYS.length; i++) {
        const B = BAYS[i]; if (B.x < ux || B.x >= ux + 64 || B.z < uz || B.z >= uz + 64) continue;
        const y = B.y = ground(B.x, B.z);
        draw(sb, B, y);
        const solid = (lx0, lx1, lz0, lz1, top) => {
            const l = oLot(B.x, B.z, B.fx, B.fz, lx0, lx1, lz0, lz1, (top || y + BAY_H + 0.5) - 2.2);
            if (!lots.some(q => q.mil && q.x0 === l.x0 && q.z0 === l.z0)) lots.push(l);
        };
        solid(-BAY_W - 0.3, -BAY_W, -BAY_D, BAY_D + 0.3); solid(BAY_W, BAY_W + 0.3, -BAY_D, BAY_D + 0.3); solid(-BAY_W, BAY_W, BAY_D, BAY_D + 0.3);
        const top = y + BAY_H + 0.72 + B.fl * 3.05;
        if (B.side > 0) solid(BAY_W + 0.3, BAY_W + 0.3 + SIDE, -BAY_D - 0.16, BAY_D + 0.3, top); else if (B.side < 0) solid(-BAY_W - 0.3 - SIDE, -BAY_W - 0.3, -BAY_D - 0.16, BAY_D + 0.3, top);
    }
}
