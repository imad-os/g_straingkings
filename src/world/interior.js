// Interiors behind a fade (Phase 4, DESIGN.md 14; 0.8.1 the first, Le Phare; 0.11.0 every place, owner 2026-12-01: "all of them
// must have an interior; each type the same model, each place its own settings"). An interior is a small scene of its own,
// built under the city (its floor 40 m below the street at the door, the same x / z), so the streets around stay loaded and
// coming back out is instant; while he is inside only the room, its people and the effects are drawn (src/main.js renderRoom),
// in the room's own light, and he walks with the room's walls (src/sim/player.js room) instead of the city's.
// One template per kind of place (TPL below: the night club, the café, the gun dealer's, the courier office, the safehouse flat,
// the respray garage), each built from a palette (src/sim/places.js: every place its own colours) so no two look the same.
// One room is built at a time (the last one freed); nothing allocated per frame.
import { Builder, mesh, freeMesh } from '../engine/gl.js';
import { K, L as TL } from './materials.js';

export const DEPTH = 40;                                          // how far under the street the room's floor is
// the room now: its template, its frame in the world (local x across going in, z in from the door, y up), its rects
export const club = {
    built: false, on: false, m: null, sign: null, ox: 0, oy: 0, oz: 0, ax: 0, az: 0, zx: 0, zz: 0, h: 0, S: null, T: null,
    exit: [0, 0.9], safe: [8, 21.5], people: [], t: 0, night: false, cars: [], light: null, vipOpen: false
};
// local (x, z) -> world, into out[0..1]
export function toWorld(x, z, out) { out[0] = club.ox + club.ax * x + club.zx * z; out[1] = club.oz + club.az * x + club.zz * z; return out; }
export function toLocal(wx, wz, out) { const dx = wx - club.ox, dz = wz - club.oz; out[0] = dx * club.ax + dz * club.az; out[1] = dx * club.zx + dz * club.zz; return out; }

// ---------------------------------------------------------------- building blocks (local)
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
// an upright cylinder (n sides): a column, a table, a stool, a tyre on its side
function cyl(b, x, z, r, y0, y1, col, n, kind) {
    n = n || 10; kind = kind === undefined ? K.paint : kind;
    for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, am = (a0 + a1) / 2;
        quad(b, [x + Math.sin(a0) * r, y0, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y0, z + Math.cos(a1) * r], [x + Math.sin(a1) * r, y1, z + Math.cos(a1) * r], [x + Math.sin(a0) * r, y1, z + Math.cos(a0) * r], [Math.sin(am), 0, Math.cos(am)], col, kind, 0, 215);
        const c0 = b.v(x, y1, z, 0, 1, 0, 0, 0, col[0], col[1], col[2], 240, 0, kind, 0, 0);
        const c1 = b.v(x + Math.sin(a0) * r, y1, z + Math.cos(a0) * r, 0, 1, 0, 0, 0, col[0], col[1], col[2], 240, 0, kind, 0, 0), c2 = b.v(x + Math.sin(a1) * r, y1, z + Math.cos(a1) * r, 0, 1, 0, 0, 0, col[0], col[1], col[2], 240, 0, kind, 0, 0);
        b.tri(c0, c2, c1);
    }
}
// a room's shell, seen from inside: floor, ceiling, four walls (a gap in a wall: gaps [[side, a0, a1, top]])
function shell(b, R, h, floorCol, floorLayer, wallCol, ceilCol, gaps, wallLayer) {
    const [x0, x1, z0, z1] = R;
    quad(b, [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0], floorCol, floorLayer >= 0 ? K.tex : K.paint, Math.max(0, floorLayer), 200, 0.5);
    quad(b, [x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0], ceilCol, K.paint, 0, 150);
    const wl = wallLayer === undefined ? TL.plaster : wallLayer;
    const wall = (ax, az, bx, bz, n, side) => {                    // a wall from a to b, split round its gaps
        const L = Math.hypot(bx - ax, bz - az), g = (gaps || []).filter(q => q[0] === side).sort((p, q) => p[1] - q[1]);
        let s = 0;
        const seg = (s0, s1, y0, y1) => {
            if (s1 - s0 < 0.01) return;
            const p = (s, y) => [ax + (bx - ax) * s / L, y, az + (bz - az) * s / L];
            quad(b, p(s0, y0), p(s1, y0), p(s1, y1), p(s0, y1), n, wallCol, wl >= 0 ? K.tex : K.paint, Math.max(0, wl), 185, 0.5);
        };
        for (const q of g) { seg(s, q[1], 0, h); seg(q[1], q[2], q[3], h); s = q[2]; }
        seg(s, L, 0, h);
    };
    wall(x0, z0, x1, z0, [0, 0, 1], 'n'); wall(x0, z1, x1, z1, [0, 0, -1], 's');
    wall(x0, z0, x0, z1, [1, 0, 0], 'w'); wall(x1, z0, x1, z1, [-1, 0, 0], 'e');
}
// a band along the inside of a rect's walls (a dado, a neon line, a skirting), y0..y1, out from the wall by d
function band(b, R, y0, y1, d, col, kind) {
    const [x0, x1, z0, z1] = R;
    for (const [ax, az, bx, bz, nx, nz] of [[x0, z0 + d, x1, z0 + d, 0, 1], [x0, z1 - d, x1, z1 - d, 0, -1], [x0 + d, z0, x0 + d, z1, 1, 0], [x1 - d, z0, x1 - d, z1, -1, 0]])
        quad(b, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [nx, 0, nz], col, kind || K.paint, 0, 215);
}
// a zellige floor or wall band: tiles of the palette's colours in a star-like repeat (painted quads; a thin grout between)
function zellige(b, x0, x1, z0, z1, y, cols, t) {
    t = t || 0.5;
    for (let x = x0; x < x1 - 0.01; x += t) for (let z = z0; z < z1 - 0.01; z += t) {
        const i = Math.round((x - x0) / t), j = Math.round((z - z0) / t), d = ((i + j) % 4 + 4) % 4 === 0 || ((i - j) % 4 + 4) % 4 === 0;
        const c = cols.length < 3 ? cols[(i + j) % cols.length] : i % 4 === 0 && j % 4 === 0 ? cols[2] : d ? cols[0] : cols[1];   // (a lattice of diamonds on cream, a star where they cross)
        quad(b, [x + 0.02, y, z + 0.02], [Math.min(x1, x + t) - 0.02, y, z + 0.02], [Math.min(x1, x + t) - 0.02, y, Math.min(z1, z + t) - 0.02], [x + 0.02, y, Math.min(z1, z + t) - 0.02], [0, 1, 0], c, K.paint, 0, 225);
    }
}
function doorFrame(b, col, dark) {                                  // the way out: a dark doorway in a frame at z = 0
    quad(b, [-1, 0, 0.06], [1, 0, 0.06], [1, 2.6, 0.06], [-1, 2.6, 0.06], [0, 0, 1], dark || [8, 8, 10], K.paint, 0, 80);
    box(b, -1.15, -1, 0, 2.75, 0, 0.2, col); box(b, 1, 1.15, 0, 2.75, 0, 0.2, col); box(b, -1.15, 1.15, 2.6, 2.75, 0, 0.2, col);
}
// a hanging lamp: the rod, a shade (brass or dark metal, open below), the bulb glowing under it
function lamp(b, x, y, z, col, shade) {
    const S = shade || [150, 118, 60];
    box(b, x - 0.01, x + 0.01, y + 0.22, y + 0.95, z - 0.01, z + 0.01, [30, 30, 30]);
    for (let i = 0; i < 8; i++) {                                    // the shade: a cone of eight panels
        const a0 = i / 8 * 6.2832, a1 = (i + 1) / 8 * 6.2832, r0 = 0.07, r1 = 0.22;
        quad(b, [x + Math.sin(a0) * r1, y, z + Math.cos(a0) * r1], [x + Math.sin(a1) * r1, y, z + Math.cos(a1) * r1], [x + Math.sin(a1) * r0, y + 0.22, z + Math.cos(a1) * r0], [x + Math.sin(a0) * r0, y + 0.22, z + Math.cos(a0) * r0], [Math.sin((a0 + a1) / 2), 0.55, Math.cos((a0 + a1) / 2)], S, K.paint, 0, 225);
    }
    cyl(b, x, z, 0.075, y - 0.02, y + 0.1, col || [255, 210, 150], 8, K.light);
}
// the place's sign over the back wall / counter: the lettered face (its own texture: src/world/shopfront.js signTexture)
function signFace(sg, x0, x1, y0, y1, z, nz) {
    const zz = z + 0.02 * nz;
    const i0 = sg.v(x0, y0, zz, 0, 0, nz, nz < 0 ? 0.996 : 0.004, 0.996, 255, 255, 255, 255, 0, K.paint, 0, 0), i1 = sg.v(x1, y0, zz, 0, 0, nz, nz < 0 ? 0.004 : 0.996, 0.996, 255, 255, 255, 255, 0, K.paint, 0, 0);
    const i2 = sg.v(x1, y1, zz, 0, 0, nz, nz < 0 ? 0.004 : 0.996, 0.004, 255, 255, 255, 255, 0, K.paint, 0, 0), i3 = sg.v(x0, y1, zz, 0, 0, nz, nz < 0 ? 0.996 : 0.004, 0.004, 255, 255, 255, 255, 0, K.paint, 0, 0);
    if (nz < 0) sg.quad(i0, i3, i2, i1); else sg.quad(i0, i1, i2, i3);
}
function rnd(seed) { let s = seed | 0 || 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

// ---------------------------------------------------------------- the templates
// each: rects (where he can be; the last ones the doorways), h (ceiling per rect), block (furniture he walks round), exit,
// uses ([x, z, what A / OK does there]), light (the room's light: src/main.js swapLight), build(b, sg, P, R)
const NIGHT_L = { sun: [0.2, 0.95, 0.24], sunCol: [0.7, 0.52, 0.5], sky: [0.4, 0.3, 0.48], gnd: [0.18, 0.13, 0.2], hor: [0.02, 0.02, 0.03], zen: [0.01, 0.01, 0.02], fog: [0.015, 0.012, 0.02] };
const WARM_L = { sun: [0.25, 0.9, 0.3], sunCol: [0.95, 0.8, 0.62], sky: [0.62, 0.55, 0.46], gnd: [0.3, 0.24, 0.18], hor: [0.05, 0.04, 0.035], zen: [0.03, 0.025, 0.02], fog: [0.03, 0.025, 0.02] };
const SHOP_L = { sun: [0.2, 0.95, 0.24], sunCol: [0.85, 0.74, 0.6], sky: [0.5, 0.46, 0.42], gnd: [0.22, 0.19, 0.16], hor: [0.04, 0.035, 0.03], zen: [0.02, 0.02, 0.02], fog: [0.025, 0.022, 0.02] };
const WORK_L = { sun: [0.1, 0.98, 0.1], sunCol: [1.05, 1.08, 1.1], sky: [0.75, 0.78, 0.82], gnd: [0.3, 0.3, 0.32], hor: [0.04, 0.04, 0.045], zen: [0.02, 0.02, 0.025], fog: [0.02, 0.02, 0.025] };
const FIGHT_L = { sun: [0.15, 0.97, 0.18], sunCol: [0.95, 0.78, 0.55], sky: [0.34, 0.3, 0.28], gnd: [0.16, 0.13, 0.11], hor: [0.02, 0.018, 0.016], zen: [0.01, 0.01, 0.01], fog: [0.02, 0.017, 0.015] };
export const RING_C = [0, 13];                                      // (0.12.1) the fight hall's ring: its centre (local), src/sim/club.js
export const TPL = {
    // the night club (0.8.1's Le Phare, its colours from the palette): bar, dance floor, DJ, booths, the owner's office
    club: {
        rects: [[-9, 9, 0, 18], [5, 9, 18.2, 23], [6.5, 7.7, 17.6, 18.6]], h: [4.2, 3.0, 4.2],
        block: [[-9, -6.65, 3.8, 14.2], [-2.1, 3.1, 15.5, 18], [-3.7, -2.7, 15.8, 17.2], [3.6, 4.6, 15.8, 17.2],
            [7.05, 9, 2.8, 6.7], [7.05, 9, 7.3, 11.2], [7.05, 9, 11.8, 15.2], [6.05, 6.95, 3.9, 5.6], [6.05, 6.95, 8.4, 10.1], [6.05, 6.95, 12.6, 14.3],
            [-4.8, -4.2, 4.7, 5.3], [-4.8, -4.2, 11.7, 12.3], [4.9, 5.5, 4.7, 5.3], [4.9, 5.5, 11.7, 12.3], [5.5, 7.5, 20.4, 21.5], [8.1, 9, 22.1, 23],
            [-2.9, -1.7, 12.7, 13.9], [2.7, 3.9, 12.7, 13.9],                                   // (0.15.0) the two go-go podiums
            [4.52, 4.68, 11.55, 13.0], [4.52, 4.68, 14.0, 15.45], [4.6, 7.1, 11.52, 11.68], [4.6, 9, 15.32, 15.48]],   // the VIP's rope
        vipGap: [4.4, 4.8, 13.0, 14.0],                                                         // (the rope's opening: closed until he pays)
        exit: [0, 0.9], uses: [[-6.2, 9, 'bar'], [8, 21.5, 'safe'], [4.25, 14.45, 'vip']], light: NIGHT_L, build: buildClub
    },
    // the café (0.11.0): zellige floor and dado, tables, the counter with its pastry display and espresso machine, a TV
    cafe: {
        rects: [[-6, 6, 0, 14]], h: [3.6],
        block: [[-4.2, 4.2, 11.2, 12.4], [-6, 6, 12.9, 14], [-5.95, -5.2, 2.5, 9.5], [5.2, 5.95, 2.5, 9.5]].concat(
            [[-3, 3.4], [0, 3.4], [3, 3.4], [-3, 7], [0, 7], [3, 7]].map(([x, z]) => [x - 0.55, x + 0.55, z - 0.55, z + 0.55])),
        exit: [0, 0.9], uses: [[0, 10.6, 'menu'], [3.4, 10.6, 'till']], light: WARM_L, build: buildCafe
    },
    // the gun dealer's (0.11.0): a hardware shop in front (shelves of tins and tools, the clerk's counter), the back room
    // behind its door (the pegboard of guns, crates, the dealer's table under one lamp)
    guns: {
        rects: [[-4.5, 4.5, 0, 7.5], [-4.5, 4.5, 8.1, 13.5], [-0.6, 0.6, 7.3, 8.3]], h: [3.2, 2.9, 2.6],
        block: [[-4.5, -3.7, 1, 7.4], [3.7, 4.5, 1, 7.4], [-2.6, 2.6, 5.2, 5.9], [-4.5, -3.8, 8.1, 13.5], [-1.6, 1.6, 10.6, 11.6], [2.6, 4.5, 11.5, 13.5]],
        exit: [0, 0.9], uses: [[0, 9.9, 'guns']], light: SHOP_L, build: buildGuns
    },
    // the courier office (0.11.0): the dispatch desk, parcels to the ceiling, the route board, the loading gate
    office: {
        rects: [[-5, 5, 0, 10]], h: [3.4],
        block: [[-2.4, 2.4, 4.6, 5.4], [-5, -3.6, 1.5, 9.8], [3.6, 5, 6, 9.8], [-1.5, 1.5, 8.6, 10]],
        exit: [0, 0.9], uses: [[0, 4.0, 'job']], light: SHOP_L, build: buildOffice
    },
    // the safehouse (0.11.0): a living room (sofa, a table with the laptop, the TV, a rug) and a bedroom through its door
    flat: {
        rects: [[-5, 5, 0, 8], [-5, 1.5, 8.6, 13], [-1.4, -0.2, 7.9, 8.7]], h: [2.9, 2.8, 2.4],
        block: [[2.4, 5, 0.5, 2.6], [-5, -2.2, 1.6, 3.2], [-3.6, -1.6, 3.6, 4.8], [3.0, 5, 4.4, 6.0], [-5, -4.4, 5, 7.9], [-4.8, -1.2, 10.4, 13], [0.3, 1.5, 11.6, 13]],
        exit: [0, 0.9], uses: [[2.5, 5.2, 'save'], [-0.6, 11.2, 'sleep']], light: WARM_L, build: buildFlat
    },
    // the respray garage (0.11.0): a workshop (tool walls, tyres, a lift, the paint booth with his car in it)
    garage: {
        rects: [[-7, 7, 0, 16]], h: [5],
        block: [[-7, -5.6, 2, 15], [5.6, 7, 2, 15], [-2.2, 2.2, 6.6, 12.4]],
        exit: [0, 0.9], uses: [[0, 3.2, 'respray']], light: WORK_L, build: buildGarage, bay: [0, 9.5, 0]
    },
    // the fight hall (0.12.1, owner: "the fight clubs x20, indoors"): an old warehouse, the pit in the middle marked out on the
    // concrete and ringed with tyres, the light rig over it, the promoter's table by the door, pallets and drums round the walls
    fight: {
        rects: [[-10, 10, 0, 24]], h: [7],
        block: [[-7.3, -4.7, 2.5, 3.3], [-10, -8.6, 5, 9], [8.6, 10, 15, 19], [-10, -8.4, 20.5, 24], [7.6, 10, 21.6, 24], [-2.5, 2.5, 22.8, 24]],
        exit: [0, 0.9], uses: [[-6, 1.8, 'fight']], light: FIGHT_L, build: buildFight
    },
    // (0.16.27) the clothes shop: rails of hanging clothes down the left, shelves of folded ones and shoes down the right, two
    // display tables, mannequins by the door, the fitting rooms and a long mirror at the back, the till on its counter
    boutique: {
        rects: [[-5.5, 5.5, 0, 13]], h: [3.6],
        block: [[-5.5, -4.55, 1.6, 10.4], [4.6, 5.5, 1.6, 10.4], [-1.1, 1.1, 3.4, 4.6], [-1.1, 1.1, 6.6, 7.8], [2.4, 5.5, 11.1, 12.0], [-5.5, -3.0, 11.4, 13],
            [-3.3, -2.7, 1.4, 2.0], [2.7, 3.3, 1.4, 2.0]],
        exit: [0, 0.9], uses: [[-1.4, 9.7, 'wardrobe'], [3.6, 10.5, 'wardrobe']], light: SHOP_L, build: buildBoutique, mirror: [-1.4, 9.7]
    },
    // (0.36.0) the drone shop: the three he can buy on lit tables (their real models, src/main.js renderRoom), boxed kits on the
    // shelves, the counter at the back
    hobby: {
        rects: [[-5, 5, 0, 10]], h: [3.4],
        block: [[-3.5, -2.1, 4.3, 5.5], [-0.7, 0.7, 4.3, 5.5], [2.1, 3.5, 4.3, 5.5], [-2.4, 2.4, 7.4, 8.2], [-5, -4.2, 1.5, 9.8], [4.2, 5, 1.5, 9.8]],
        exit: [0, 0.9], uses: [[0, 3.4, 'drones']], light: WORK_L, build: buildHobby, show: [[-2.8, 4.9], [0, 4.9], [2.8, 4.9]]
    }
};

function buildClub(b, sg, P, R) {
    const H = 4.2, HO = 3.0, BLACK = [20, 20, 23], METAL = [70, 72, 78], CHROME = [190, 190, 196];
    const WOOD = P.wood, DWOOD = P.dwood, VELVET = P.seat;
    shell(b, [-9, 9, 0, 18], H, P.floor, TL.paving, P.wall, [16, 16, 20], [['n', 8, 10, 2.6], ['s', 15.5, 16.7, 2.4]]);
    shell(b, [5, 9, 18.2, 23], HO, [110, 76, 50], -1, [118, 104, 88], [40, 36, 34], [['n', 1.5, 2.7, 2.4]]);
    for (const [ax, az, bx, bz, nx, nz] of [[-8.96, 0.05, 8.96, 0.05, 0, 1], [-8.96, 17.95, 8.96, 17.95, 0, -1], [-8.95, 0, -8.95, 18, 1, 0], [8.95, 0, 8.95, 18, -1, 0]]) {
        quad(b, [ax, 0, az], [bx, 0, bz], [bx, 1.1, bz], [ax, 1.1, az], [nx, 0, nz], DWOOD, K.paint, 0, 200);
        quad(b, [ax + nx * 0.01, 1.1, az + nz * 0.01], [bx + nx * 0.01, 1.1, bz + nz * 0.01], [bx + nx * 0.01, 1.14, bz + nz * 0.01], [ax + nx * 0.01, 1.14, az + nz * 0.01], [nx, 0, nz], CHROME, K.paint, 0, 240);
        quad(b, [ax + nx * 0.02, 3.92, az + nz * 0.02], [bx + nx * 0.02, 3.92, bz + nz * 0.02], [bx + nx * 0.02, 3.98, bz + nz * 0.02], [ax + nx * 0.02, 3.98, az + nz * 0.02], [nx, 0, nz], P.n1, K.light, 0, 255);
    }
    doorFrame(b, CHROME);
    box(b, -8.4, -6.8, 0, 1.06, 4, 14, BLACK); box(b, -8.45, -6.7, 1.06, 1.12, 3.95, 14.05, WOOD);
    quad(b, [-6.79, 0.12, 4], [-6.79, 0.12, 14], [-6.79, 0.16, 14], [-6.79, 0.16, 4], [1, 0, 0], P.n2, K.light, 0, 255);
    box(b, -9, -8.75, 0.9, 3.2, 3.6, 14.4, DWOOD);
    for (const y of [1.4, 1.95, 2.5]) {
        box(b, -8.75, -8.45, y - 0.04, y, 3.7, 14.3, [40, 40, 44]);
        for (let z = 3.85; z < 14.2; z += 0.17 + R() * 0.09) {
            const hgt = 0.2 + R() * 0.14, c = R() < 0.4 ? [230, 150, 50] : R() < 0.5 ? [80, 190, 90] : R() < 0.5 ? [220, 210, 190] : [150, 40, 30];
            box(b, -8.7, -8.62, y, y + hgt, z, z + 0.07, c, K.light);
        }
    }
    quad(b, [-8.74, 1.05, 3.7], [-8.74, 1.05, 14.3], [-8.74, 1.09, 14.3], [-8.74, 1.09, 3.7], [1, 0, 0], [240, 170, 80], K.light, 0, 255);
    for (let z = 4.6; z < 13.8; z += 1.15) { box(b, -6.4, -6.3, 0, 0.72, z - 0.05, z + 0.05, CHROME); box(b, -6.6, -6.1, 0.72, 0.8, z - 0.25, z + 0.25, VELVET); box(b, -6.62, -6.08, 0.02, 0.05, z - 0.27, z + 0.27, CHROME); }
    const TC = P.tiles;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        const x = -3 + i, z = 7 + j, c = TC[(i * 3 + j * 5 + (i * j) % 3) % 4];
        quad(b, [x + 0.04, 0.012, z + 0.04], [x + 0.96, 0.012, z + 0.04], [x + 0.96, 0.012, z + 0.96], [x + 0.04, 0.012, z + 0.96], [0, 1, 0], c, K.light, 0, 255);
    }
    box(b, -3.08, 4.08, 0, 0.01, 6.92, 14.08, [10, 10, 12]);
    box(b, -2.1, 3.1, 0, 0.4, 15.5, 18, [26, 26, 30]);
    quad(b, [-2.1, 0.36, 15.49], [3.1, 0.36, 15.49], [3.1, 0.4, 15.49], [-2.1, 0.4, 15.49], [0, 0, -1], P.n1, K.light, 0, 255);
    box(b, -1, 2, 0.4, 1.4, 16, 16.75, BLACK); box(b, -1.05, 2.05, 1.4, 1.46, 15.95, 16.8, METAL);
    for (let k = 0; k < 14; k++) box(b, -0.85 + k * 0.2, -0.75 + k * 0.2, 1.46, 1.48, 16.1, 16.2, k % 3 ? [80, 220, 120] : [230, 60, 60], K.light);
    for (const x of [-3.7, 3.6]) { box(b, x, x + 1, 0, 2.6, 15.8, 17.2, BLACK); for (const y of [0.6, 1.5, 2.2]) cyl(b, x + 0.5, 15.78, 0.22, y - 0.01, y, [36, 36, 40], 10); for (const y of [0.6, 1.5, 2.2]) box(b, x + 0.2, x + 0.8, y - 0.25, y + 0.25, 15.78, 15.8, [36, 36, 40]); }
    box(b, -1.56, 2.56, 2.49, 3.61, 17.82, 17.95, BLACK); signFace(sg, -1.5, 2.5, 2.55, 3.55, 17.8, -1);
    for (const [z0, z1, tz] of [[2.8, 6.7, 4.75], [7.3, 11.2, 9.25], [11.8, 15.2, 13.45]]) {
        box(b, 7.1, 8.95, 0, 0.45, z0, z1, VELVET, K.paint, 0, 210); box(b, 8.55, 8.95, 0.45, 1.25, z0, z1, VELVET, K.paint, 0, 190);
        box(b, 7.1, 8.95, 0, 0.62, z0 - 0.12, z0, DWOOD); box(b, 7.1, 8.95, 0, 0.62, z1, z1 + 0.12, DWOOD);
        box(b, 6.1, 6.9, 0, 0.42, tz - 0.8, tz + 0.8, BLACK); box(b, 6.08, 6.92, 0.42, 0.46, tz - 0.82, tz + 0.82, CHROME);
        box(b, 6.45, 6.55, 0.46, 0.56, tz - 0.05, tz + 0.05, [255, 190, 90], K.light);
    }
    for (const [x, z] of [[-4.5, 5], [-4.5, 12], [5.2, 5], [5.2, 12]]) { cyl(b, x, z, 0.3, 0, H, [34, 34, 40], 12); cyl(b, x, z, 0.32, 2.2, 2.26, P.n1, 12, K.light); }
    // (0.15.0) two go-go podiums at the back corners of the dance floor (a lit ring round each), and the VIP booth behind a velvet
    // rope on chrome posts, its opening kept by a doorman (src/sim/club.js)
    for (const x of [-2.3, 3.3]) { cyl(b, x, 13.3, 0.58, 0, 0.55, BLACK, 16); cyl(b, x, 13.3, 0.6, 0.5, 0.55, P.n1, 16, K.light); cyl(b, x, 13.3, 0.6, 0.0, 0.04, P.n2, 16, K.light); }
    const ROPE = [150, 16, 30], post = (x, z) => { cyl(b, x, z, 0.05, 0, 0.95, CHROME, 8); cyl(b, x, z, 0.09, 0, 0.04, CHROME, 8); cyl(b, x, z, 0.07, 0.95, 1.0, [220, 180, 90], 8); };
    for (const [x, z] of [[4.6, 11.6], [4.6, 13.0], [4.6, 14.0], [4.6, 15.4], [7.05, 11.6], [9, 15.4]]) post(x, z);
    box(b, 4.57, 4.63, 0.8, 0.86, 11.6, 13.0, ROPE); box(b, 4.57, 4.63, 0.8, 0.86, 14.0, 15.4, ROPE);
    box(b, 4.6, 7.05, 0.8, 0.86, 11.57, 11.63, ROPE); box(b, 4.6, 9, 0.8, 0.86, 15.37, 15.43, ROPE);
    box(b, 5.5, 7.5, 0, 0.74, 20.4, 21.5, DWOOD); box(b, 5.48, 7.52, 0.74, 0.79, 20.38, 21.52, WOOD);
    box(b, 7.0, 7.12, 0.79, 1.15, 21.0, 21.12, METAL); box(b, 6.9, 7.25, 1.15, 1.3, 20.9, 21.25, [255, 200, 120], K.light);
    box(b, 6.2, 6.8, 0, 0.48, 21.7, 22.3, BLACK); box(b, 6.2, 6.8, 0.48, 1.1, 22.2, 22.3, BLACK);
    box(b, 8.1, 9, 0, 1.15, 22.1, 23, [74, 76, 82]); box(b, 8.08, 8.1, 0.5, 0.75, 22.4, 22.65, CHROME); box(b, 8.08, 8.1, 0.25, 0.3, 22.2, 22.9, CHROME);
    box(b, 5, 5.5, 0, 1.9, 18.4, 20, [60, 48, 38]);
    box(b, 6.4, 7.6, HO - 0.05, HO, 20.4, 21.6, [255, 214, 160], K.light);
    for (let z = 5; z < 14; z += 2.2) box(b, -7.8, -7.5, H - 0.08, H, z, z + 0.3, [255, 200, 130], K.light);
    // a mirror ball over the floor, a truss of spot lights
    cyl(b, 0.5, 10.5, 0.3, H - 1.25, H - 0.75, [176, 180, 190], 14); cyl(b, 0.5, 10.5, 0.22, H - 1.32, H - 1.25, [150, 154, 164], 12); cyl(b, 0.5, 10.5, 0.22, H - 0.75, H - 0.68, [150, 154, 164], 12); box(b, 0.49, 0.51, H - 0.7, H, 10.49, 10.51, [40, 40, 44]);
    box(b, -3.2, 4.2, H - 0.45, H - 0.38, 7.9, 8.0, [50, 50, 56]); box(b, -3.2, 4.2, H - 0.45, H - 0.38, 13.0, 13.1, [50, 50, 56]);
    for (let k = 0; k < 6; k++) { const c = P.tiles[k % 4]; box(b, -2.6 + k * 1.2, -2.35 + k * 1.2, H - 0.7, H - 0.45, 7.85, 8.05, c, K.light); box(b, -2.6 + k * 1.2, -2.35 + k * 1.2, H - 0.7, H - 0.45, 12.95, 13.15, c, K.light); }
}
function buildCafe(b, sg, P, R) {
    const H = 3.6, WOOD = P.wood, DWOOD = P.dwood, BRASS = [196, 160, 80], STEEL = [170, 172, 178];
    shell(b, [-6, 6, 0, 14], H, P.floor, -1, P.wall, [210, 200, 186], [['n', 5, 7, 2.6]]);
    zellige(b, -6, 6, 0, 14, 0.004, P.tiles, 0.5);
    // the dado: zellige up to 1.2 m round the walls, a carved plaster frieze above, wooden beams across the ceiling
    for (const [ax, az, bx, bz, nx, nz] of [[-5.98, 0.02, 5.98, 0.02, 0, 1], [-5.98, 13.98, 5.98, 13.98, 0, -1], [-5.98, 0, -5.98, 14, 1, 0], [5.98, 0, 5.98, 14, -1, 0]]) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.3);
        for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
            const s0 = i / n, s1 = (i + 1) / n, c = j === 3 ? P.tiles[0] : (i + j) % 2 ? P.tiles[1] : (i % 4 === 0 ? P.tiles[2] : P.tiles[0]);
            quad(b, [ax + (bx - ax) * s0, 0.02 + j * 0.3, az + (bz - az) * s0], [ax + (bx - ax) * s1, 0.02 + j * 0.3, az + (bz - az) * s1], [ax + (bx - ax) * s1, 0.3 + j * 0.3, az + (bz - az) * s1], [ax + (bx - ax) * s0, 0.3 + j * 0.3, az + (bz - az) * s0], [nx, 0, nz], c, K.paint, 0, 220);
        }
        quad(b, [ax + nx * 0.02, 1.22, az + nz * 0.02], [bx + nx * 0.02, 1.22, bz + nz * 0.02], [bx + nx * 0.02, 1.3, bz + nz * 0.02], [ax + nx * 0.02, 1.3, az + nz * 0.02], [nx, 0, nz], DWOOD, K.paint, 0, 230);
        quad(b, [ax + nx * 0.02, 2.9, az + nz * 0.02], [bx + nx * 0.02, 2.9, bz + nz * 0.02], [bx + nx * 0.02, 3.25, bz + nz * 0.02], [ax + nx * 0.02, 3.25, az + nz * 0.02], [nx, 0, nz], P.accent, K.paint, 0, 205);
    }
    for (let z = 1.5; z < 14; z += 2.2) box(b, -6, 6, H - 0.22, H, z, z + 0.22, DWOOD, K.paint, 0, 170);
    doorFrame(b, DWOOD, [190, 210, 220]);                                   // (the door's glass: the street's light)
    // pointed arches painted along the side walls, a lantern in each
    for (const x of [-5.96, 5.96]) for (let z = 3; z <= 9; z += 3) {
        const nx = x < 0 ? 1 : -1;
        for (let k = 0; k < 12; k++) {
            const a0 = k / 12 * Math.PI, a1 = (k + 1) / 12 * Math.PI, r = 0.7;
            quad(b, [x + nx * 0.01, 2.2 + Math.sin(a0) * r * 0.9, z + Math.cos(a0) * r], [x + nx * 0.01, 2.2 + Math.sin(a1) * r * 0.9, z + Math.cos(a1) * r], [x + nx * 0.01, 2.2 + Math.sin(a1) * (r - 0.1) * 0.9, z + Math.cos(a1) * (r - 0.1)], [x + nx * 0.01, 2.2 + Math.sin(a0) * (r - 0.1) * 0.9, z + Math.cos(a0) * (r - 0.1)], [nx, 0, 0], P.accent, K.paint, 0, 230);
        }
        quad(b, [x + nx * 0.01, 1.3, z - 0.7], [x + nx * 0.01, 1.3, z + 0.7], [x + nx * 0.01, 2.2, z + 0.7], [x + nx * 0.01, 2.2, z - 0.7], [nx, 0, 0], P.accent, K.paint, 0, 120);
        box(b, x + nx * 0.06 - 0.09, x + nx * 0.06 + 0.09, 1.75, 2.05, z - 0.09, z + 0.09, [255, 196, 120], K.light);
    }
    // the banquettes along the side walls (their cushions in the palette's seat colour)
    for (const x of [-5.6, 5.6]) { box(b, x - 0.38, x + 0.38, 0, 0.44, 2.5, 9.5, DWOOD); box(b, x - 0.36, x + 0.36, 0.44, 0.52, 2.55, 9.45, P.seat); }
    // the tables (round, a brass rim, the tea glasses on a tray) and their chairs
    for (const [x, z] of [[-3, 3.4], [0, 3.4], [3, 3.4], [-3, 7], [0, 7], [3, 7]]) {
        cyl(b, x, z, 0.06, 0, 0.72, [40, 40, 44], 8); cyl(b, x, z, 0.52, 0.72, 0.76, BRASS, 14); cyl(b, x, z, 0.48, 0.76, 0.77, WOOD, 14);
        cyl(b, x + 0.12, z, 0.16, 0.77, 0.79, STEEL, 10);
        for (let k = 0; k < 3; k++) cyl(b, x + 0.08 + k * 0.08, z + (k - 1) * 0.06, 0.03, 0.79, 0.88, [170, 110, 40], 6, K.light);
        for (const [cx, cz] of [[x - 0.85, z], [x + 0.85, z], [x, z + 0.85]]) { cyl(b, cx, cz, 0.2, 0.44, 0.48, P.seat, 10); for (const [lx, lz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) box(b, cx + lx - 0.02, cx + lx + 0.02, 0, 0.44, cz + lz - 0.02, cz + lz + 0.02, [40, 40, 44]); }
    }
    // the counter: carved wood, a marble top, the glass pastry case lit inside, the espresso machine, the tea pots
    box(b, -4.2, 4.2, 0, 1.05, 11.2, 12.2, DWOOD); box(b, -4.25, 4.25, 1.05, 1.12, 11.15, 12.25, [225, 222, 214]);
    for (let x = -4; x < 4; x += 0.8) box(b, x + 0.08, x + 0.72, 0.15, 0.9, 11.18, 11.2, WOOD);
    box(b, -3.8, -1.2, 1.12, 1.55, 11.3, 11.9, [200, 225, 235], K.paint, 0, 250); box(b, -3.75, -1.25, 1.14, 1.16, 11.35, 11.85, [255, 236, 200], K.light);
    for (let k = 0; k < 10; k++) box(b, -3.6 + k * 0.24, -3.45 + k * 0.24, 1.16, 1.22, 11.45 + (k % 2) * 0.2, 11.6 + (k % 2) * 0.2, k % 3 ? [214, 170, 100] : [240, 225, 190]);
    box(b, 0.6, 1.5, 1.12, 1.6, 11.5, 12.0, STEEL); box(b, 0.65, 1.45, 1.6, 1.66, 11.55, 11.95, [60, 60, 64]); box(b, 0.85, 0.95, 1.25, 1.35, 11.45, 11.5, [255, 90, 60], K.light);
    for (let k = 0; k < 3; k++) { cyl(b, 2.2 + k * 0.45, 11.7, 0.12, 1.12, 1.34, [205, 205, 210], 10); }
    // the back wall: shelves of jars and tea tins lit from under, a big mirror, the till at the end of the counter
    box(b, -5.8, 5.8, 0, 2.6, 13.4, 14, DWOOD);
    for (const y of [1.3, 1.8, 2.3]) { box(b, -5.7, 5.7, y - 0.04, y, 13.1, 13.4, WOOD); for (let x = -5.5; x < 5.5; x += 0.22 + R() * 0.12) box(b, x, x + 0.12, y, y + 0.14 + R() * 0.12, 13.15, 13.3, R() < 0.3 ? P.accent : R() < 0.5 ? [200, 170, 90] : [120, 160, 110]); quad(b, [-5.7, y - 0.05, 13.39], [5.7, y - 0.05, 13.39], [5.7, y - 0.02, 13.39], [-5.7, y - 0.02, 13.39], [0, 0, -1], [255, 214, 160], K.light, 0, 255); }
    box(b, 3.1, 3.7, 1.12, 1.4, 11.4, 11.8, [50, 50, 54]); box(b, 3.15, 3.65, 1.4, 1.55, 11.45, 11.6, [90, 200, 120], K.light);
    box(b, -1.66, 1.66, 2.59, 3.21, 13.35, 13.42, [20, 20, 22]); signFace(sg, -1.6, 1.6, 2.65, 3.15, 13.33, -1);
    // the TV high on the wall (a match on), brass lamps over the tables
    box(b, 5.86, 5.98, 2.0, 2.75, 10.2, 11.5, [16, 16, 18]); quad(b, [5.85, 2.05, 10.25], [5.85, 2.05, 11.45], [5.85, 2.7, 11.45], [5.85, 2.7, 10.25], [-1, 0, 0], [70, 150, 90], K.light, 0, 255);
    for (const [x, z] of [[-3, 3.4], [0, 3.4], [3, 3.4], [-3, 7], [0, 7], [3, 7]]) lamp(b, x, H - 1.15, z, [255, 200, 130]);
}
function buildGuns(b, sg, P, R) {
    const DWOOD = P.dwood, WOOD = P.wood, GREY = [70, 72, 76], DARK = [26, 26, 28];
    shell(b, [-4.5, 4.5, 0, 7.5], 3.2, P.floor, TL.paving, P.wall, [190, 186, 176], [['s', 3.9, 5.1, 2.3], ['n', 3.5, 5.5, 2.6]]);
    shell(b, [-4.5, 4.5, 8.1, 13.5], 2.9, [70, 66, 60], TL.paving, [96, 90, 82], [40, 38, 36], [['n', 3.9, 5.1, 2.3]], TL.stone);
    doorFrame(b, DWOOD, [180, 200, 210]);
    // the hardware shop: shelves of paint tins, boxes of nails, tools hung on boards, a rope coil, the clerk's counter
    for (const x of [-4.45, 4.05]) for (const y of [0.4, 1.0, 1.6, 2.2]) {
        box(b, x, x + 0.4, y - 0.04, y, 1, 7.4, WOOD);
        for (let z = 1.1; z < 7.3; z += 0.28 + R() * 0.1) { const c = R() < 0.3 ? P.accent : R() < 0.5 ? [180, 60, 40] : R() < 0.5 ? [60, 90, 150] : [200, 190, 160]; if (R() < 0.6) cyl(b, x + 0.2, z + 0.1, 0.1, y, y + 0.22, c, 8); else box(b, x + 0.05, x + 0.35, y, y + 0.16 + R() * 0.12, z, z + 0.22, [170, 130, 80]); }
    }
    box(b, -2.6, 2.6, 0, 1.0, 5.2, 5.9, DWOOD); box(b, -2.65, 2.65, 1.0, 1.06, 5.15, 5.95, WOOD);
    box(b, -2.2, -1.6, 1.06, 1.3, 5.4, 5.75, [60, 60, 64]); box(b, 1.4, 2.2, 1.06, 1.12, 5.3, 5.8, [200, 196, 180]);
    for (let k = 0; k < 9; k++) box(b, -3.6 + k * 0.8, -3.1 + k * 0.8, 1.4, 2.6 - R() * 0.6, 7.42, 7.48, [150, 150, 154]);   // (tools on the board by the back door)
    box(b, -1.66, 1.66, 2.59, 3.11, 7.42, 7.5, DARK); signFace(sg, -1.6, 1.6, 2.65, 3.05, 7.4, -1);
    for (const z of [2, 5]) lamp(b, 0, 2.3, z, [255, 226, 170], [40, 44, 40]);
    // the back room: the pegboard of guns under a lamp, ammo crates, the dealer's table with a pistol laid out, a safe
    box(b, -4.45, -4.0, 0.9, 2.5, 8.6, 13.2, [120, 100, 70]);
    for (let k = 0; k < 6; k++) {
        const z = 9.0 + k * 0.7, y = 1.2 + (k % 2) * 0.6, long = k % 3 !== 2;
        box(b, -3.98, -3.92, y, y + 0.07, z - (long ? 0.45 : 0.12), z + (long ? 0.45 : 0.12), DARK); box(b, -3.98, -3.92, y - 0.18, y, z + (long ? 0.15 : 0.02), z + (long ? 0.25 : 0.1), DARK);
    }
    for (const [x, z, h] of [[3.2, 12.3, 0.5], [3.2, 12.3 - 0.75, 0.5], [3.9, 12.6, 1.0]]) { box(b, x - 0.35, x + 0.35, 0, h, z - 0.3, z + 0.3, [96, 104, 70]); box(b, x - 0.36, x + 0.36, h - 0.04, h, z - 0.31, z + 0.31, [60, 66, 44]); }
    box(b, -1.6, 1.6, 0, 0.76, 10.6, 11.6, WOOD); box(b, -1.65, 1.65, 0.76, 0.8, 10.55, 11.65, DWOOD);
    box(b, -0.3, 0.3, 0.8, 0.86, 10.9, 11.1, DARK); box(b, 0.5, 0.9, 0.8, 0.9, 10.8, 11.0, [190, 160, 70]);
    box(b, 2.7, 3.6, 0, 1.2, 8.3, 9.0, GREY); box(b, 2.68, 2.7, 0.7, 0.9, 8.5, 8.7, [200, 200, 206]);
    lamp(b, 0, 1.9, 11.1, [255, 196, 120], [36, 50, 40]);
}
function buildOffice(b, sg, P, R) {
    const DARK = [30, 32, 36], CARD = [176, 136, 88], CARD2 = [150, 112, 70];
    shell(b, [-5, 5, 0, 10], 3.4, P.floor, TL.paving, P.wall, [200, 200, 204], [['n', 4, 6, 2.6]]);
    doorFrame(b, [80, 84, 90], [180, 200, 210]);
    band(b, [-5, 5, 0, 10], 0, 0.12, 0.01, P.accent);
    // the dispatch desk in the company's colour, two screens, a scanner, the bell
    box(b, -2.4, 2.4, 0, 1.0, 4.6, 5.4, P.accent); box(b, -2.45, 2.45, 1.0, 1.05, 4.55, 5.45, [230, 230, 232]);
    for (const x of [-1.2, 0.6]) { box(b, x, x + 0.6, 1.05, 1.45, 5.1, 5.16, DARK); quad(b, [x + 0.03, 1.08, 5.09], [x + 0.57, 1.08, 5.09], [x + 0.57, 1.42, 5.09], [x + 0.03, 1.42, 5.09], [0, 0, -1], [90, 160, 230], K.light, 0, 255); }
    box(b, 1.6, 1.9, 1.05, 1.15, 4.8, 5.0, [60, 60, 64]);
    // parcels: shelves up to the ceiling on the left, stacks by the gate
    for (let y = 0.05; y < 3.0; y += 0.62) { box(b, -5, -3.6, y, y + 0.04, 1.5, 9.8, [120, 124, 130]); for (let z = 1.6; z < 9.6; z += 0.5 + R() * 0.3) { const w = 0.35 + R() * 0.25, h = 0.2 + R() * 0.3; box(b, -4.9, -4.9 + 0.5 + R() * 0.6, y + 0.04, y + 0.04 + h, z, z + w, R() < 0.5 ? CARD : CARD2); } }
    for (let k = 0; k < 9; k++) { const x = 3.7 + (k % 3) * 0.45, z = 6.2 + Math.floor(k / 3) * 1.1; for (let j = 0; j <= k % 3; j++) box(b, x, x + 0.42, j * 0.4, j * 0.4 + 0.38, z, z + 0.5, j % 2 ? CARD2 : CARD); }
    // the route board: the city's map lit, pins
    box(b, -1.6, 1.6, 1.3, 2.9, 9.9, 9.98, [20, 20, 22]); quad(b, [-1.5, 1.4, 9.89], [1.5, 1.4, 9.89], [1.5, 2.8, 9.89], [-1.5, 2.8, 9.89], [0, 0, -1], [70, 110, 90], K.light, 0, 255);
    for (let k = 0; k < 14; k++) { const px = -1.4 + R() * 2.7, py = 1.5 + R() * 1.2; box(b, px, px + 0.05, py, py + 0.05, 9.86, 9.88, k % 4 ? [255, 80, 60] : [255, 220, 60], K.light); }
    box(b, -1.5, 1.5, 0, 2.6, 9.95, 10, [140, 146, 152]); for (let y = 0.2; y < 2.6; y += 0.16) box(b, -1.48, 1.48, y, y + 0.03, 9.92, 9.95, [170, 176, 182]);
    box(b, -1.66, 1.66, 2.79, 3.31, 0.05, 0.12, DARK); signFace(sg, -1.6, 1.6, 2.85, 3.25, 0.14, 1);
    for (const z of [2.5, 6.5]) box(b, -2, 2, 3.34, 3.4, z, z + 0.25, [240, 244, 255], K.light);
}
function buildFlat(b, sg, P, R) {
    const WOOD = P.wood, DWOOD = P.dwood, FAB = P.seat, DARK = [26, 26, 28];
    shell(b, [-5, 5, 0, 8], 2.9, P.floor, -1, P.wall, [232, 228, 220], [['s', 3.6, 4.8, 2.1]]);
    shell(b, [-5, 1.5, 8.6, 13], 2.8, P.floor, -1, P.wall2, [232, 228, 220], [['n', 3.6, 4.8, 2.1]]);
    for (let x = -5; x < 5; x += 0.25) quad(b, [x + 0.01, 0.003, 0], [x + 0.24, 0.003, 0], [x + 0.24, 0.003, 8], [x + 0.01, 0.003, 8], [0, 1, 0], ((x * 4) | 0) % 2 ? P.floor : [P.floor[0] - 12, P.floor[1] - 12, P.floor[2] - 12], K.paint, 0, 215);
    doorFrame(b, DWOOD, [40, 30, 24]);
    band(b, [-5, 5, 0, 8], 0, 0.1, 0.01, DWOOD); band(b, [-5, 1.5, 8.6, 13], 0, 0.1, 0.01, DWOOD);
    // a rug in the palette's pattern, the sofa with cushions, a low table, the TV on its cabinet, a bookcase
    zellige(b, -3.8, -1.2, 2.2, 5.6, 0.008, [P.accent, P.seat, [220, 200, 160]], 0.4);
    box(b, -5, -2.2, 0, 0.42, 1.6, 2.5, FAB); box(b, -5, -2.2, 0.42, 0.95, 1.6, 1.85, FAB); box(b, -5, -4.6, 0.42, 0.7, 1.6, 2.5, FAB); box(b, -2.6, -2.2, 0.42, 0.7, 1.6, 2.5, FAB);
    for (const x of [-4.2, -3.2]) box(b, x, x + 0.5, 0.45, 0.85, 1.9, 2.05, P.accent);
    box(b, -3.6, -1.6, 0, 0.4, 3.6, 4.8, WOOD); box(b, -3.0, -2.6, 0.4, 0.52, 4.0, 4.2, [200, 200, 205]);
    box(b, -5, -4.4, 0, 1.9, 5, 7.9, DWOOD); for (const y of [0.45, 0.9, 1.35]) for (let z = 5.1; z < 7.8; z += 0.12 + R() * 0.06) box(b, -4.95, -4.65, y, y + 0.28 + R() * 0.08, z, z + 0.08, R() < 0.5 ? [140, 40, 36] : R() < 0.5 ? [40, 70, 110] : [200, 180, 140]);
    box(b, 3.0, 5, 0, 0.55, 4.4, 6.0, DWOOD); box(b, 4.86, 4.95, 0.8, 1.75, 4.5, 5.9, DARK); quad(b, [4.85, 0.84, 4.55], [4.85, 0.84, 5.85], [4.85, 1.71, 5.85], [4.85, 1.71, 4.55], [-1, 0, 0], [80, 120, 170], K.light, 0, 255);
    // the table with the laptop (save), two chairs; a window lit by the street (its curtains in the palette)
    box(b, 2.4, 5, 0, 0.74, 0.5, 2.6, WOOD); box(b, 2.35, 5.05, 0.74, 0.78, 0.45, 2.65, DWOOD);
    box(b, 3.1, 3.6, 0.78, 0.8, 1.3, 1.7, [60, 60, 64]); box(b, 3.1, 3.12, 0.8, 1.1, 1.3, 1.7, DARK); quad(b, [3.13, 0.82, 1.33], [3.13, 0.82, 1.67], [3.13, 1.08, 1.67], [3.13, 1.08, 1.33], [1, 0, 0], [120, 190, 255], K.light, 0, 255);
    quad(b, [4.97, 1.0, 2.9], [4.97, 1.0, 4.1], [4.97, 2.3, 4.1], [4.97, 2.3, 2.9], [-1, 0, 0], [150, 170, 200], K.light, 0, 255);
    box(b, 4.86, 4.95, 0.9, 2.45, 2.6, 2.9, P.accent); box(b, 4.86, 4.95, 0.9, 2.45, 4.1, 4.4, P.accent);
    // the bedroom: the bed (sleep), a bedside lamp, the wardrobe
    box(b, -4.8, -1.2, 0, 0.45, 10.4, 13, DWOOD); box(b, -4.7, -1.3, 0.45, 0.62, 10.5, 12.95, [236, 232, 224]); box(b, -4.7, -1.3, 0.62, 0.66, 10.5, 12.0, FAB);
    box(b, -4.6, -3.2, 0.62, 0.78, 12.3, 12.8, [245, 242, 236]); box(b, -2.9, -1.5, 0.62, 0.78, 12.3, 12.8, [245, 242, 236]); box(b, -4.8, -1.2, 0.45, 1.2, 12.9, 13, DWOOD);
    box(b, -1.1, -0.6, 0, 0.5, 12.4, 12.9, WOOD); box(b, -0.95, -0.75, 0.5, 0.82, 12.55, 12.75, [255, 208, 150], K.light);
    box(b, 0.3, 1.5, 0, 2.1, 11.6, 13, DWOOD); box(b, 0.88, 0.92, 0.9, 1.2, 11.58, 11.6, [200, 170, 90]);
    box(b, -1.66, 1.66, 2.1, 2.6, 7.9, 7.98, DARK); signFace(sg, -1.6, 1.6, 2.15, 2.55, 7.88, -1);
    for (const [x, z] of [[0, 3], [-2, 10.8]]) { cyl(b, x, z, 0.3, 2.8, 2.86, [236, 232, 224], 14); cyl(b, x, z, 0.24, 2.76, 2.8, [255, 236, 204], 14, K.light); }
}
function buildGarage(b, sg, P, R) {
    const H = 5, RED = P.accent, STEEL = [150, 154, 160], DARK = [30, 30, 32], YEL = [230, 190, 30];
    shell(b, [-7, 7, 0, 16], H, [96, 96, 100], TL.asphalt, P.wall, [90, 92, 96], [['n', 3.5, 10.5, 4.2]], TL.stone);
    // the roller door behind him (up), yellow and black lines round the bay, oil stains
    box(b, -3.6, 3.6, 4.0, 4.4, 0, 0.3, STEEL); for (let x = -3.5; x < 3.5; x += 0.5) box(b, x, x + 0.25, 0.01, 0.02, 1.5, 1.62, YEL);
    for (const [x0, x1, z0, z1] of [[-2.6, 2.6, 6.2, 6.35], [-2.6, 2.6, 12.65, 12.8], [-2.6, -2.45, 6.2, 12.8], [2.45, 2.6, 6.2, 12.8]]) quad(b, [x0, 0.012, z0], [x1, 0.012, z0], [x1, 0.012, z1], [x0, 0.012, z1], [0, 1, 0], YEL, K.paint, 0, 240);
    for (let k = 0; k < 7; k++) { const x = -4 + R() * 8, z = 2 + R() * 12, r = 0.3 + R() * 0.5; quad(b, [x - r, 0.008, z - r], [x + r, 0.008, z - r], [x + r, 0.008, z + r], [x - r, 0.008, z + r], [0, 1, 0], [40, 40, 42], K.paint, 0, 120); }
    // the paint booth: a frame of lights over the bay, plastic curtains either side, the extractor at the back
    for (const x of [-2.4, 2.4]) { box(b, x - 0.08, x + 0.08, 0, 3.6, 6.3, 6.46, STEEL); box(b, x - 0.08, x + 0.08, 0, 3.6, 12.54, 12.7, STEEL); }
    box(b, -2.5, 2.5, 3.5, 3.66, 6.3, 12.7, STEEL); for (let z = 6.8; z < 12.4; z += 1.1) box(b, -2.2, 2.2, 3.44, 3.5, z, z + 0.2, [235, 242, 255], K.light);
    for (const x of [-2.42, 2.42]) quad(b, [x, 0.1, 6.5], [x, 0.1, 12.5], [x, 3.4, 12.5], [x, 3.4, 6.5], [x < 0 ? 1 : -1, 0, 0], [196, 206, 210], K.paint, 0, 140);
    box(b, -1.2, 1.2, 0.4, 2.2, 15.7, 16, DARK); for (let y = 0.5; y < 2.2; y += 0.2) box(b, -1.1, 1.1, y, y + 0.05, 15.65, 15.7, [80, 80, 84]);
    // tool walls: red cabinets with drawers, a pegboard of spanners, the compressor, tyres stacked
    for (const x of [-6.9, 6.0]) for (let z = 2.2; z < 14.5; z += 2.1) {
        box(b, x, x + 0.9, 0, 1.0, z, z + 1.8, RED); for (let y = 0.15; y < 0.95; y += 0.2) box(b, x + (x < 0 ? 0.9 : -0.01), x + (x < 0 ? 0.91 : 0), y, y + 0.03, z + 0.1, z + 1.7, STEEL);
        box(b, x, x + 0.9, 1.0, 1.05, z - 0.02, z + 1.82, STEEL);
    }
    box(b, -6.98, -6.9, 1.4, 3.0, 3, 9, [180, 170, 150]); for (let k = 0; k < 18; k++) box(b, -6.9, -6.86, 1.6 + (k % 3) * 0.45, 1.9 + (k % 3) * 0.45, 3.3 + Math.floor(k / 3) * 0.95, 3.38 + Math.floor(k / 3) * 0.95, STEEL);
    for (let k = 0; k < 4; k++) cyl(b, 6.2, 14.6, 0.34, k * 0.24, k * 0.24 + 0.22, DARK, 12);
    cyl(b, -6.2, 14.6, 0.35, 0, 1.2, [200, 40, 30], 12);
    for (let z = 2; z < 15; z += 3.2) box(b, -4, 4, H - 0.12, H - 0.05, z, z + 0.16, [236, 244, 255], K.light);
    box(b, -1.66, 1.66, 3.9, 4.42, 15.9, 15.98, DARK); signFace(sg, -1.6, 1.6, 3.95, 4.37, 15.88, -1);
}

function buildBoutique(b, sg, P, R) {
    const H = 3.6, WOOD = P.wood, DWOOD = P.dwood, STEEL = [190, 192, 198], DARK = [30, 30, 34], WHITE = [236, 234, 230];
    const CLOTH = [[236, 234, 228], [30, 30, 34], [40, 52, 86], [150, 30, 34], [120, 124, 130], [196, 176, 140], [80, 92, 56], [70, 110, 170], [200, 150, 160], [96, 62, 40], [230, 190, 60], [60, 120, 90]];
    shell(b, [-5.5, 5.5, 0, 13], H, P.floor, TL.paving, P.wall, [244, 242, 238], [['n', 4.5, 6.5, 2.6]]);
    doorFrame(b, DWOOD, [200, 214, 222]);
    band(b, [-5.5, 5.5, 0, 13], 0, 0.1, 0.01, DWOOD);                                    // (the skirting)
    band(b, [-5.5, 5.5, 0, 13], 3.0, 3.06, 0.012, P.accent);                            // (a line in the chain's colour round the walls)
    // the ceiling: two long light strips, spots over the tables
    for (const x of [-2.4, 2.4]) box(b, x - 0.12, x + 0.12, H - 0.05, H, 1.2, 11.8, [255, 250, 238], K.light);
    // the left wall: a long rail at two heights, clothes on hangers facing the aisle (shirts above, coats and trousers below)
    for (const y of [1.15, 2.2]) {
        box(b, -5.2, -5.17, y + 0.02, y + 0.05, 1.7, 10.3, STEEL);
        for (const z of [1.75, 6.0, 10.25]) box(b, -5.5, -5.17, y + 0.02, y + 0.05, z - 0.02, z + 0.02, STEEL);
        let z = 1.9;
        while (z < 10.1) {
            const c = CLOTH[Math.floor(R() * CLOTH.length)], long = y < 2 ? 0.75 + R() * 0.25 : 0.62 + R() * 0.1, d = 0.035 + R() * 0.02;
            box(b, -5.36, -4.98, y - long, y, z, z + d, c, K.paint, 0, 225);                 // (a garment, its shoulders a little wider than its hem)
            box(b, -5.39, -4.95, y - 0.08, y - 0.01, z - 0.005, z + d + 0.005, c, K.paint, 0, 235);
            box(b, -5.2, -5.18, y - 0.01, y + 0.06, z + d * 0.5 - 0.004, z + d * 0.5 + 0.004, STEEL);   // (its hook)
            z += d + 0.02 + R() * 0.05;
        }
    }
    // the right wall: wooden shelves, folded stacks in their colours, shoes on the lowest
    box(b, 5.1, 5.5, 0, 2.9, 1.6, 10.4, P.wall.map(v => v * 0.92));
    for (const y of [0.35, 0.95, 1.55, 2.15]) {
        box(b, 4.65, 5.12, y - 0.03, y, 1.6, 10.4, WOOD);
        for (let z = 1.75; z < 10.2; z += 0.42 + R() * 0.12) {
            const c = CLOTH[Math.floor(R() * CLOTH.length)];
            if (y < 0.5) { for (const dz of [0, 0.15]) { box(b, 4.72, 5.0, y, y + 0.07, z + dz, z + dz + 0.1, c, K.paint, 0, 225); box(b, 4.72, 4.82, y + 0.07, y + 0.1, z + dz, z + dz + 0.1, c, K.paint, 0, 215); } }
            else { const n = 2 + Math.floor(R() * 4); for (let k = 0; k < n; k++) box(b, 4.7, 5.06, y + k * 0.06, y + k * 0.06 + 0.055, z, z + 0.3, k % 2 ? c : c.map(v => v * 0.92), K.paint, 0, 222); }
        }
    }
    // the display tables: light wood, folded piles, a stand of caps and sunglasses on the second
    for (const z of [3.4, 6.6]) {
        box(b, -1.1, 1.1, 0.72, 0.78, z, z + 1.2, WOOD); for (const [x, zz] of [[-1.0, z + 0.1], [0.95, z + 0.1], [-1.0, z + 1.05], [0.95, z + 1.05]]) box(b, x, x + 0.05, 0, 0.72, zz, zz + 0.05, DWOOD);
        for (let k = 0; k < 6; k++) { const c = CLOTH[Math.floor(R() * CLOTH.length)], x = -0.95 + (k % 3) * 0.65, zz = z + 0.15 + Math.floor(k / 3) * 0.5, n = 2 + Math.floor(R() * 3); for (let j = 0; j < n; j++) box(b, x, x + 0.5, 0.78 + j * 0.05, 0.825 + j * 0.05, zz, zz + 0.38, j % 2 ? c : c.map(v => v * 0.9), K.paint, 0, 225); }
    }
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; cyl(b, Math.sin(a) * 0.3, 7.2 + Math.cos(a) * 0.3, 0.09, 0.95, 1.0, CLOTH[k * 2 % CLOTH.length], 10); }
    // two mannequins' plinths by the door (the mannequins themselves are people standing still: src/sim/club.js)
    for (const x of [-3.0, 3.0]) cyl(b, x, 1.7, 0.32, 0, 0.12, DARK, 16);
    // the fitting rooms at the back left: two cubicles, their curtains in the chain's colour
    box(b, -5.5, -3.0, 2.3, 2.36, 11.4, 13, WHITE); box(b, -4.27, -4.23, 0, 2.3, 11.4, 13, WHITE);
    for (const x0 of [-5.45, -4.2]) for (let k = 0; k < 7; k++) { const x = x0 + k * 0.17; box(b, x, x + 0.16, 0.12, 2.26, 11.38 - (k % 2) * 0.03, 11.42 - (k % 2) * 0.03, P.accent.map(v => v * (k % 2 ? 0.86 : 1)), K.paint, 0, 210); }
    // the long mirror on the back wall: a bright frame, the glass catching the shop's light, a round rug before it
    box(b, -2.62, -0.18, 0.08, 2.42, 12.93, 13, DARK); quad(b, [-2.52, 0.18, 12.92], [-0.28, 0.18, 12.92], [-0.28, 2.32, 12.92], [-2.52, 2.32, 12.92], [0, 0, -1], [170, 186, 200], K.light, 0, 255);
    for (let k = 0; k < 4; k++) quad(b, [-2.3 + k * 0.5, 0.4, 12.915], [-2.1 + k * 0.5, 0.4, 12.915], [-1.8 + k * 0.5, 2.1, 12.915], [-2.0 + k * 0.5, 2.1, 12.915], [0, 0, -1], [224, 232, 238], K.light, 0, 255);   // (streaks of light on the glass)
    cyl(b, -1.4, 9.7, 0.75, 0.005, 0.02, P.accent.map(v => v * 0.7), 20);
    // the till: the counter in dark wood with the chain's colour in front, the till, bags, a little display of watches
    box(b, 2.4, 5.5, 0, 1.0, 11.1, 12.0, DWOOD); box(b, 2.38, 5.52, 1.0, 1.05, 11.05, 12.05, [232, 228, 220]);
    quad(b, [2.42, 0.15, 11.09], [5.48, 0.15, 11.09], [5.48, 0.85, 11.09], [2.42, 0.85, 11.09], [0, 0, -1], P.accent, K.paint, 0, 230);
    box(b, 3.0, 3.45, 1.05, 1.3, 11.4, 11.75, DARK); box(b, 4.2, 4.7, 1.05, 1.08, 11.3, 11.8, [40, 40, 44]);
    for (let k = 0; k < 4; k++) box(b, 4.25 + k * 0.11, 4.31 + k * 0.11, 1.08, 1.1, 11.45, 11.6, k % 2 ? [220, 190, 90] : STEEL);
    for (const x of [5.0, 5.25]) { box(b, x, x + 0.2, 1.05, 1.4, 11.3, 11.42, [236, 232, 224]); box(b, x + 0.03, x + 0.17, 1.4, 1.44, 11.34, 11.38, P.accent); }   // (bags in the chain's colour)
    box(b, 2.6, 5.4, 2.4, 2.92, 12.93, 13, DARK); signFace(sg, 2.66, 5.34, 2.46, 2.86, 12.92, -1);
    // posters of the season on the left wall's top band
    for (const z of [3.0, 7.0]) { box(b, -5.5, -5.46, 2.45, 3.0, z, z + 1.6, DARK); quad(b, [-5.455, 2.5, z + 0.05], [-5.455, 2.5, z + 1.55], [-5.455, 2.95, z + 1.55], [-5.455, 2.95, z + 0.05], [1, 0, 0], P.accent.map(v => Math.min(255, v + 60)), K.light, 0, 230); }
}
function buildFight(b, sg, P, R) {
    const H = 7, DARK = [24, 24, 26], STEEL = [96, 98, 104], RUST = [120, 70, 40], TYRE = [22, 22, 24], [cx, cz] = RING_C;
    shell(b, [-10, 10, 0, 24], H, P.floor, TL.paving, P.wall, [34, 34, 38], [['n', 9, 11, 2.6]], TL.stone);
    // corrugated walls: ribs up to 4.5 m, a rust band at the foot, a high strip of dirty windows
    for (const [ax, az, bx, bz, nx, nz] of [[-9.98, 0.02, 9.98, 0.02, 0, 1], [-9.98, 23.98, 9.98, 23.98, 0, -1], [-9.98, 0, -9.98, 24, 1, 0], [9.98, 0, 9.98, 24, -1, 0]]) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.45);
        for (let i = 0; i < n; i++) { const s0 = (i + 0.15) / n, s1 = (i + 0.5) / n; quad(b, [ax + (bx - ax) * s0 + nx * 0.03, 0.6, az + (bz - az) * s0 + nz * 0.03], [ax + (bx - ax) * s1 + nx * 0.03, 0.6, az + (bz - az) * s1 + nz * 0.03], [ax + (bx - ax) * s1 + nx * 0.03, 4.5, az + (bz - az) * s1 + nz * 0.03], [ax + (bx - ax) * s0 + nx * 0.03, 4.5, az + (bz - az) * s0 + nz * 0.03], [nx, 0, nz], P.wall2, K.paint, 0, 200); }
        quad(b, [ax + nx * 0.04, 0, az + nz * 0.04], [bx + nx * 0.04, 0, bz + nz * 0.04], [bx + nx * 0.04, 0.6, bz + nz * 0.04], [ax + nx * 0.04, 0.6, az + nz * 0.04], [nx, 0, nz], RUST, K.paint, 0, 160);
        quad(b, [ax + nx * 0.04, 5.2, az + nz * 0.04], [bx + nx * 0.04, 5.2, bz + nz * 0.04], [bx + nx * 0.04, 6.1, bz + nz * 0.04], [ax + nx * 0.04, 6.1, az + nz * 0.04], [nx, 0, nz], [70, 78, 84], K.light, 0, 120);
        for (let i = 1; i < 8; i++) { const s0 = i / 8; quad(b, [ax + (bx - ax) * s0 + nx * 0.05 - 0.05 * nz, 5.2, az + (bz - az) * s0 + nz * 0.05 + 0.05 * nx], [ax + (bx - ax) * s0 + nx * 0.05 + 0.05 * nz, 5.2, az + (bz - az) * s0 + nz * 0.05 - 0.05 * nx], [ax + (bx - ax) * s0 + nx * 0.05 + 0.05 * nz, 6.1, az + (bz - az) * s0 + nz * 0.05 - 0.05 * nx], [ax + (bx - ax) * s0 + nx * 0.05 - 0.05 * nz, 6.1, az + (bz - az) * s0 + nz * 0.05 + 0.05 * nx], [nx, 0, nz], DARK, K.paint, 0, 200); }
    }
    // graffiti: big strokes of the hall's colours on the long walls
    for (const x of [-9.94, 9.94]) { const nx = x < 0 ? 1 : -1; for (let k = 0; k < 6; k++) { const z = 3 + k * 3.4 + R() * 1.2, y = 1 + R() * 1.6, w = 1.2 + R() * 1.6, c = k % 2 ? P.n1 : P.accent; quad(b, [x, y, z], [x, y + 0.25 + R() * 0.5, z + w], [x, y + 0.6 + R() * 0.6, z + w], [x, y + 0.45, z], [nx, 0, 0], c, K.paint, 0, 230); } }
    // steel columns and roof trusses
    for (const x of [-9.6, 9.6]) for (let z = 4; z < 24; z += 6) { box(b, x - 0.15, x + 0.15, 0, H, z - 0.15, z + 0.15, STEEL); }
    for (let z = 4; z < 24; z += 6) { box(b, -10, 10, H - 0.7, H - 0.55, z - 0.08, z + 0.08, STEEL); for (let x = -9; x < 9; x += 1.5) box(b, x, x + 0.06, H - 1.2, H - 0.7, z - 0.04, z + 0.04, STEEL); }
    doorFrame(b, STEEL, [16, 18, 22]);
    // the pit: the painted circle and its centre mark, the tyres round it (gaps at the four sides), sawdust under the lights
    for (let k = 0; k < 48; k++) { const a0 = k / 48 * 6.2832, a1 = (k + 1) / 48 * 6.2832; for (const [r0, r1, c] of [[6.0, 6.25, P.n1], [1.0, 1.15, P.accent]]) quad(b, [cx + Math.sin(a0) * r0, 0.012, cz + Math.cos(a0) * r0], [cx + Math.sin(a1) * r0, 0.012, cz + Math.cos(a1) * r0], [cx + Math.sin(a1) * r1, 0.012, cz + Math.cos(a1) * r1], [cx + Math.sin(a0) * r1, 0.012, cz + Math.cos(a0) * r1], [0, 1, 0], c, K.paint, 0, 235); }
    for (let k = 0; k < 24; k++) { const a0 = k / 24 * 6.2832, a1 = (k + 1) / 24 * 6.2832, r = 5.9; quad(b, [cx + Math.sin(a0) * r, 0.006, cz + Math.cos(a0) * r], [cx + Math.sin(a1) * r, 0.006, cz + Math.cos(a1) * r], [cx, 0.006, cz], [cx, 0.006, cz], [0, 1, 0], [96, 82, 60], K.paint, 0, 170); }
    for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832; if (Math.abs(Math.sin(a * 2)) < 0.16) continue; const x = cx + Math.sin(a) * 6.7, z = cz + Math.cos(a) * 6.7; cyl(b, x, z, 0.34, 0, 0.22, TYRE, 10); cyl(b, x, z, 0.2, 0.22, 0.23, [12, 12, 14], 8); }
    // the light rig over the pit: a square truss, eight floods, the cables up into the dark
    const T0 = 5.2;
    for (const [x0, x1, z0, z1] of [[-4.6, 4.6, cz - 4.6, cz - 4.4], [-4.6, 4.6, cz + 4.4, cz + 4.6], [-4.6, -4.4, cz - 4.6, cz + 4.6], [4.4, 4.6, cz - 4.6, cz + 4.6]]) { box(b, x0, x1, T0, T0 + 0.25, z0, z1, STEEL); }
    for (const [x, z] of [[-4.5, cz - 4.5], [4.5, cz - 4.5], [-4.5, cz + 4.5], [4.5, cz + 4.5]]) box(b, x - 0.02, x + 0.02, T0 + 0.25, H - 0.6, z - 0.02, z + 0.02, DARK);
    for (let k = 0; k < 8; k++) { const side = k >> 1, f = (k & 1) ? 1.8 : -1.8, x = side < 2 ? f : (side === 2 ? -4.5 : 4.5), z = side < 2 ? cz + (side ? 4.5 : -4.5) : cz + f; box(b, x - 0.25, x + 0.25, T0 - 0.35, T0, z - 0.2, z + 0.2, DARK); quad(b, [x - 0.2, T0 - 0.36, z - 0.16], [x + 0.2, T0 - 0.36, z - 0.16], [x + 0.2, T0 - 0.36, z + 0.16], [x - 0.2, T0 - 0.36, z + 0.16], [0, -1, 0], [255, 236, 200], K.light, 0, 255); }
    // the promoter's table by the door: a cash box, a lamp, a chalked board of tonight's fights
    box(b, -7.3, -4.7, 0, 0.78, 2.5, 3.3, P.wood); box(b, -7.35, -4.65, 0.78, 0.82, 2.45, 3.35, P.dwood); box(b, -6.4, -5.9, 0.82, 0.98, 2.7, 3.0, [40, 70, 50]);
    box(b, -5.2, -5.1, 0.82, 1.2, 2.8, 2.9, DARK); box(b, -5.3, -5.0, 1.2, 1.32, 2.7, 3.0, [255, 200, 120], K.light);
    box(b, -9.95, -9.85, 1.2, 2.6, 1.5, 3.7, [28, 32, 30]); for (let k = 0; k < 5; k++) box(b, -9.85, -9.83, 2.35 - k * 0.24, 2.4 - k * 0.24, 1.7, 1.7 + 0.8 + R() * 1.1, [220, 220, 210]);
    // pallets stacked as stands at the back, drums with fires, tyre stacks, crates, an old van under a tarp
    for (let k = 0; k < 4; k++) box(b, -2.5, 2.5, k * 0.3, k * 0.3 + 0.24, 22.8 + k * 0.3, 24, [150, 116, 74]);
    for (const [x, z] of [[-8.6, 14], [8.6, 10], [-3.5, 21.6], [3.5, 21.6]]) { cyl(b, x, z, 0.32, 0, 0.9, RUST, 12); cyl(b, x, z, 0.26, 0.88, 0.95, [255, 140, 40], 10, K.light); }
    for (const [x, z] of [[-9.2, 6.2], [-9.2, 7.8], [9.2, 16.2], [9.2, 17.8]]) for (let k = 0; k < 4; k++) cyl(b, x, z, 0.36, k * 0.24, k * 0.24 + 0.22, TYRE, 12);
    box(b, -10, -8.4, 0, 1.8, 20.5, 24, [70, 80, 60]); box(b, -9.9, -8.5, 1.8, 2.3, 20.6, 23.9, [52, 58, 44]); box(b, -8.42, -8.4, 0.5, 1.1, 21, 23.5, [30, 34, 30]);
    for (const [x0, z0] of [[7.6, 21.6], [8.8, 21.6], [7.6, 22.8], [8.8, 22.8]]) box(b, x0, x0 + 1.15, 0, 1.0 + R() * 0.6, z0, z0 + 1.15, [120, 96, 62]);
    // the sign high on the back wall, bare bulbs strung across the hall
    box(b, -2.26, 2.26, 4.69, 5.71, 23.9, 23.98, DARK); signFace(sg, -2.2, 2.2, 4.75, 5.65, 23.88, -1);
    for (let z = 3; z < 24; z += 4) for (let x = -9; x <= 9; x += 1.5) { const y = H - 1.5 - Math.cos(x / 9 * 1.5) * 0.4; box(b, x - 0.05, x + 0.05, y - 0.1, y, z - 0.05, z + 0.05, [255, 214, 150], K.light); }
}

// built at the place's door: S the place (src/sim/places.js: its template, its palette, its sign)
function buildHobby(b, sg, P, R) {
    const DARK = [30, 32, 36], WHITE = [232, 234, 236];
    shell(b, [-5, 5, 0, 10], 3.4, P.floor, TL.paving, P.wall, [205, 206, 210], []);
    doorFrame(b, [80, 84, 90], [180, 200, 210]);
    band(b, [-5, 5, 0, 10], 0, 0.12, 0.01, P.accent);
    for (const x of [-2.8, 0, 2.8]) {                                // the display tables: a plinth, a white top, a lit rim
        box(b, x - 0.55, x + 0.55, 0, 0.76, 4.5, 5.3, DARK); box(b, x - 0.7, x + 0.7, 0.76, 0.84, 4.3, 5.5, WHITE);
        box(b, x - 0.7, x + 0.7, 0.72, 0.76, 4.3, 4.34, P.accent, K.light);
    }
    for (const s of [-1, 1]) {                                       // the shelves of boxed kits, a window on each box
        const x0 = s < 0 ? -5 : 4.2, x1 = s < 0 ? -4.2 : 5, front = s < 0 ? x1 : x0;
        for (let y = 0.35; y < 2.8; y += 0.62) {
            box(b, x0, x1, y, y + 0.04, 1.5, 9.8, [150, 154, 160]);
            for (let z = 1.7; z < 9.2; z += 0.72 + R() * 0.2) {
                const w = 0.5 + R() * 0.15, h = 0.3 + R() * 0.18, col = [[24, 130, 120], [90, 60, 170], [220, 90, 40], [40, 90, 190]][(R() * 4) | 0];
                box(b, x0 + 0.1, x1 - 0.1, y + 0.04, y + 0.04 + h, z, z + w, col);
                box(b, s < 0 ? front - 0.1 : front + 0.09, s < 0 ? front - 0.09 : front + 0.1, y + 0.12, y + h - 0.05, z + 0.08, z + w - 0.08, WHITE);
            }
        }
    }
    box(b, -2.4, 2.4, 0, 1.0, 7.4, 8.2, P.accent); box(b, -2.45, 2.45, 1.0, 1.05, 7.35, 8.25, WHITE);
    box(b, -1.4, -0.8, 1.05, 1.45, 7.9, 7.96, DARK); quad(b, [-1.37, 1.08, 7.89], [-0.83, 1.08, 7.89], [-0.83, 1.42, 7.89], [-1.37, 1.42, 7.89], [0, 0, -1], [90, 160, 230], K.light, 0, 255);
    box(b, -1.66, 1.66, 2.29, 2.81, 9.9, 9.96, DARK); signFace(sg, -1.6, 1.6, 2.35, 2.75, 9.88, -1);
    for (const z of [2.5, 4.8, 7.6]) box(b, -2.2, 2.2, 3.34, 3.4, z, z + 0.25, [240, 244, 255], K.light);
}
export function buildRoom(S, groundY) {
    const T = TPL[S.tpl || 'club'];
    if (club.m) { freeMesh(club.m); freeMesh(club.sign); club.m = null; club.sign = null; }
    const b = new Builder(24576), sg = new Builder(64);
    T.build(b, sg, S.pal, rnd(S.seed || 7));
    const dx = Math.cos(S.h), dz = -Math.sin(S.h);                 // from the street into the building
    club.zx = dx; club.zz = dz; club.ax = dz; club.az = -dx; club.h = Math.atan2(dx, dz);
    const fx = S.front ? S.front.x : S.px + dx * 2, fz = S.front ? S.front.z : S.pz + dz * 2;
    club.ox = fx; club.oz = fz; club.oy = groundY - DEPTH; club.S = S; club.T = T; club.light = T.light;
    club.exit = T.exit; club.safe = T.uses.find(u => u[2] === 'safe') || [0, -99];
    for (const B of [b, sg]) place(B);
    club.m = mesh(b); club.sign = sg.n ? mesh(sg) : null; club.built = true;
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
    const T = club.T; if (!T) return;
    toLocal(p.x, p.z, LP); let x = LP[0], z = LP[1];
    const BL = T.block, gap = T.vipGap && !club.vipOpen ? 1 : 0;      // (0.15.0: the VIP's opening, closed until he pays)
    for (let i = 0; i < BL.length + gap; i++) {                       // out of the furniture
        const q = i < BL.length ? BL[i] : T.vipGap;
        if (x > q[0] - rad && x < q[1] + rad && z > q[2] - rad && z < q[3] + rad) {
            const l = x - (q[0] - rad), r = q[1] + rad - x, n = z - (q[2] - rad), s = q[3] + rad - z, m = Math.min(l, r, n, s);
            if (m === l) x = q[0] - rad; else if (m === r) x = q[1] + rad; else if (m === n) z = q[2] - rad; else z = q[3] + rad;
        }
    }
    const RS = T.rects, nd = RS.length > 2 ? 1 : 0;                   // (the last rect of a two-room template: its doorway)
    let inside = false;
    for (let i = 0; i < RS.length; i++) if (inRect(x, z, RS[i], nd && i === RS.length - 1 ? 0 : rad)) { inside = true; break; }
    if (!inside) {                                                    // back into the nearest room
        let bx = x, bz = z, bd = 1e9;
        for (let i = 0; i < RS.length; i++) {
            const R = RS[i], m = nd && i === RS.length - 1 ? 0 : rad, cx = Math.max(R[0] + m, Math.min(R[1] - m, x)), cz = Math.max(R[2] + m, Math.min(R[3] - m, z)), d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
            if (d < bd) { bd = d; bx = cx; bz = cz; }
        }
        x = bx; z = bz;
    }
    p.x = club.ox + club.ax * x + club.zx * z; p.z = club.oz + club.az * x + club.zz * z;
}
// the camera kept inside the room it looks at (and under its ceiling)
export function roomCamera(E, tx, tz) {
    const T = club.T; if (!T) return;
    toLocal(E[0], E[2], LP); let x = LP[0], z = LP[1];
    toLocal(tx, tz, CT);
    let ri = 0; for (let i = 0; i < T.rects.length - (T.rects.length > 2 ? 1 : 0); i++) if (inRect(CT[0], CT[1], T.rects[i], 0)) { ri = i; break; }
    const R = T.rects[ri], m = 0.25;
    x = Math.max(R[0] + m, Math.min(R[1] - m, x)); z = Math.max(R[2] + m, Math.min(R[3] - m, z));
    E[0] = club.ox + club.ax * x + club.zx * z; E[2] = club.oz + club.az * x + club.zz * z;
    const top = club.oy + T.h[ri] - 0.25; if (E[1] > top) E[1] = top; if (E[1] < club.oy + 0.4) E[1] = club.oy + 0.4;
}
const CT = new Float32Array(2);
// how far (m) he stands from a local point
export function distTo(px, pz, lx, lz) { toLocal(px, pz, LP); const dx = LP[0] - lx, dz = LP[1] - lz; return Math.sqrt(dx * dx + dz * dz); }
