// (0.32.0, owner 2026-12-07: "repair garages that stay open, and when I get inside it closes so I do the changes: upgrades
// and painting to lose the police") Drive-in workshops standing beside their streets. Our own design. Built with the city's
// tiles into the ground mesh; the walls are solid (collision-only lots, as in src/world/bases.js). The roller door is not
// here: it moves (src/sim/bay.js, drawn as slats by main.js).
import { K, L } from './materials.js';
import { box } from './bases.js';

// x, z: the floor's middle; d: which way one drives in (0: +z, 1: +x, 2: -z, 3: -x)
export const BAYS = [
    { id: 'mourad', x: 325, z: -471, d: 3 },
    { id: 'atlas', x: -429, z: 2964, d: 1 },
    { id: 'iberia', x: -704, z: -240, d: 0 },
    { id: 'marchan', x: -1445, z: -530, d: 1 },
    { id: 'souani', x: 369, z: 708, d: 0 },
    { id: 'benimakada', x: -238, z: 1470, d: 2 },
    { id: 'malabata', x: 2332, z: 544, d: 3 }
];
export const BAY_W = 2.5, BAY_D = 4.2, BAY_H = 3.1;          // half width inside, half depth, the door's height
for (const B of BAYS) { B.h = B.d * Math.PI / 2; B.fx = Math.round(Math.sin(B.h)); B.fz = Math.round(Math.cos(B.h)); B.y = null; }
export function bayAt(id) { return BAYS.find(B => B.id === id) || null; }
// local (lx across, lz inwards) to the world, and back
export function bayX(B, lx, lz) { return B.x + B.fz * lx + B.fx * lz; }
export function bayZ(B, lx, lz) { return B.z - B.fx * lx + B.fz * lz; }
export function bayLx(B, x, z) { return (x - B.x) * B.fz - (z - B.z) * B.fx; }
export function bayLz(B, x, z) { return (x - B.x) * B.fx + (z - B.z) * B.fz; }
// where no tree, lamp or palm may stand: the building and its way in
export function bayClear(B, x, z) { const lx = bayLx(B, x, z), lz = bayLz(B, x, z); return Math.abs(lx) < BAY_W + 2 && lz > -BAY_D - 9 && lz < BAY_D + 2; }

const WALL = [214, 208, 194], TRIM = [188, 40, 34], TRIM2 = [40, 82, 150], ROOF = [92, 94, 98], DARK = [46, 48, 52], STEEL = [150, 156, 162], YELLOW = [232, 188, 46], LAMP = [255, 244, 214];
// a box given in the garage's own frame
function part(b, B, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer, ao) {
    const ax = bayX(B, lx0, lz0), az = bayZ(B, lx0, lz0), cx = bayX(B, lx1, lz1), cz = bayZ(B, lx1, lz1);
    box(b, Math.min(ax, cx), y0, Math.min(az, cz), Math.max(ax, cx), y1, Math.max(az, cz), col, kind, layer, ao);
}
function draw(b, B, y) {
    const trim = B.d & 1 ? TRIM2 : TRIM, W = BAY_W, D = BAY_D, H = BAY_H;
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
// with a tile's ground (world.js): draws the ones standing in this chunk and gives them their solid walls
export function bayChunk(sb, lots, ux, uz, ground) {
    for (let i = 0; i < BAYS.length; i++) {
        const B = BAYS[i]; if (B.x < ux || B.x >= ux + 64 || B.z < uz || B.z >= uz + 64) continue;
        const y = B.y = ground(B.x, B.z);
        draw(sb, B, y);
        const solid = (lx0, lx1, lz0, lz1) => {
            const ax = bayX(B, lx0, lz0), az = bayZ(B, lx0, lz0), cx = bayX(B, lx1, lz1), cz = bayZ(B, lx1, lz1), x0 = Math.min(ax, cx), x1 = Math.max(ax, cx), z0 = Math.min(az, cz), z1 = Math.max(az, cz);
            if (!lots.some(l => l.mil && l.x0 === x0 && l.z0 === z0)) lots.push({ p: [x0, z0, x1, z0, x1, z1, x0, z1], f: [], fy: [], n: 0, y: y + BAY_H + 0.5 - 2.2, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 });
        };
        solid(-BAY_W - 0.3, -BAY_W, -BAY_D, BAY_D + 0.3); solid(BAY_W, BAY_W + 0.3, -BAY_D, BAY_D + 0.3); solid(-BAY_W, BAY_W, BAY_D, BAY_D + 0.3);
    }
}
