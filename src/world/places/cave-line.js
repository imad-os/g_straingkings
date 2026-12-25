// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) The Caves of Hercules as a line: the way in from the terraces, the hall, the opening on the Atlantic. Read by the builder (the floor, the solid
// rock on both sides: tools/lib/real-cape.mjs) and by the game (what it looks like: cape.js). Game frame: x east, z south, metres; [x, z, half the width, floor, ceiling].
// (its mouth, for world.js: no cliff bulges in front of it)
export const MOUTH = [-11564.4, 2317.2];
export const CAVE = [
    [-11503, 2318, 1.5, -47.3, -44.3], [-11507.5, 2318.6, 2.1, -48.6, -45.2], [-11513, 2319.6, 3.2, -50.6, -45.9], [-11520, 2321.6, 5.6, -51.8, -46.4], [-11529, 2323.6, 7.6, -52.7, -46.2],
    [-11538, 2323.4, 7.0, -53.4, -46.8], [-11546, 2321.4, 5.4, -54.2, -47.4], [-11553, 2319.6, 4.2, -54.9, -47.9], [-11559, 2318.2, 3.6, -55.3, -48.6], [-11564.4, 2317.2, 3.4, -55.5, -48.9]
];
// the direction along the line at point i, and its two sides (s = 1: left, going to the sea)
export function caveDir(i) { const a = CAVE[Math.max(0, i - 1)], b = CAVE[Math.min(CAVE.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
// (0.85.0) the second hall, where the millstones were cut: a low passage out of the first hall's south wall, then a wide room under the terrace, shut at its end
export const HALL = [
    [-11526.3, 2329.7, 1.9, -52.6, -49.3], [-11525.0, 2333.2, 1.7, -52.7, -49.5], [-11521.6, 2337.0, 2.6, -52.8, -49.0], [-11517.2, 2340.4, 5.0, -52.9, -48.2], [-11511.6, 2343.2, 6.3, -53.0, -47.7],
    [-11505.6, 2345.0, 5.7, -53.0, -47.9], [-11501.2, 2346.0, 3.4, -53.0, -49.0]
];
export function hallSide(i, s, out = 0) { const a = HALL[Math.max(0, i - 1)], b = HALL[Math.min(HALL.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = HALL[i], w = c[2] + out; return [c[0] + (b[1] - a[1]) / l * s * w, c[1] - (b[0] - a[0]) / l * s * w]; }
export function caveSide(i, s, out = 0) { const [dx, dz] = caveDir(i), c = CAVE[i], w = c[2] + out; return [c[0] + dz * s * w, c[1] - dx * s * w]; }
