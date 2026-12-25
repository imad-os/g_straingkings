// (0.88.0, Act 3: docs/ACT3_OUTLINE.md) Places built only while a mission needs them, on free ground (world.js putSet), each one chunk of its own like the ship (ship.js):
//  yard: the Consortium's container yard on the port's empty quay: a paved square behind a metal fence, containers in blocks, an office made from two of them, a reach stacker.
//  ydoor / yopen: the office's door shut (solid) or open; north: the lights of the other coast, seen from the middle of the strait.
// The yard's own axes: a along its front, c < 0 into the yard; its ground is level, a hand over the quay (yardAt: asked by the world's ground, only while it is there).
import { K, L } from './materials.js';
import { face } from './realfront.js';
import { tube } from './props.js';

export const yard = { on: false, x: 437, z: -632, ux: 1, uz: 0, y: -55.29 };            // the middle of its front, its axis, its ground (the quay lies at -55.35)
const A1 = 24, C1 = 42, GA = 5;                                                      // half its width, its depth, half the gate
export const OFFICE = { a0: -16.2, a1: -9.8, c0: -36.2, c1: -31.2, h: 2.7, door: [-13.5, -12.5] };
// the containers: [a, c (middle), how many high, colour, turned (its length along c)]
const BOX = [[-15.4, -12, 2, 0], [-15.4, -14.6, 1, 3], [-15.4, -18.5, 1, 2], [-15.4, -21, 2, 1], [-8.2, -14, 2, 4, 1], [-5.6, -14, 1, 5, 1], [-3, -14, 2, 0, 1], [2.6, -13.2, 1, 1], [2.6, -17, 2, 3],
    [16, -13, 2, 2], [16, -15.6, 1, 4], [0, -26.5, 2, 5], [0, -29, 1, 0], [16, -26.5, 1, 1], [16, -29, 2, 3], [5, -33.5, 1, 4], [14, -33.5, 2, 2], [-8.2, -22, 1, 3, 1], [18.5, -6.6, 1, 0]];
const PAINT = [[150, 58, 44], [48, 88, 124], [70, 104, 78], [176, 128, 54], [126, 130, 132], [92, 60, 52]];
const CRATE = [[-9.2, -6, 0.7, 0.7, 1.0], [6.2, -9.4, 1.0, 0.6, 1.1], [11.8, -19, 0.6, 0.6, 0.9], [-12, -26.2, 0.8, 0.6, 1.0], [-19.2, -30.5, 0.6, 1.1, 1.1], [7.4, -30, 0.5, 0.5, 0.95]];
const HUT = [11.4, -2.6, 1.1, 1.1, 2.3], RIG = [20.6, -30.4];                         // the gate's hut; the reach stacker
const MAST = [[-23, -1.2], [23, -1.2], [-23, -40.8], [23, -40.8], [6.4, -22.9]];

export function yardAt(x, z) {                                                        // over its paving? its height there is left in YH[0]
    const dx = x - yard.x, dz = z - yard.z, a = dx * yard.ux + dz * yard.uz; if (a < -A1 || a > A1) return false;
    const c = dz * yard.ux - dx * yard.uz; if (c > 0 || c < -C1) return false;
    YH[0] = yard.y; return true;
}
export const YH = new Float64Array(1);
export function yardXZ(a, c, out) { out[0] = yard.x + yard.ux * a - yard.uz * c; out[1] = yard.z + yard.uz * a + yard.ux * c; return out; }
// drawing in an own frame of axes at (X, Z)
function pen(X, Z, ux, uz, H) {
    const P = (a, c, y) => [X + ux * a - uz * c, H(a, c) + y, Z + uz * a + ux * c], T = K.tex;
    const q = (b, p0, p1, p2, p3, a, c, y, col, ao, layer, kind, us, ribs) => face(b, p0, p1, p2, p3, ux * a - uz * c, y, uz * a + ux * c, col, ao || 235, layer === undefined ? L.plaster : layer, kind || T, us, ribs);
    const side = (b, a0, a1, c, y0, y1, s, col, ao, layer, kind, ribs) => q(b, P(a0, c, y0), P(a1, c, y0), P(a1, c, y1), P(a0, c, y1), 0, s, 0, col, ao || 226, layer, kind, ribs ? 0.55 : 0, ribs);
    const end = (b, a, c0, c1, y0, y1, s, col, ao, layer, kind, ribs) => q(b, P(a, c0, y0), P(a, c1, y0), P(a, c1, y1), P(a, c0, y1), s, 0, 0, col, ao || 218, layer, kind, ribs ? 0.55 : 0, ribs);
    const flat = (b, a0, a1, c0, c1, y, col, layer, kind, dn, us) => q(b, P(a0, c0, y), P(a1, c0, y), P(a1, c1, y), P(a0, c1, y), 0, 0, dn ? -1 : 1, col, dn ? 180 : 238, layer, kind, us);
    const box = (b, a0, a1, c0, c1, y0, y1, col, layer, kind, ribs) => { side(b, a0, a1, c0, y0, y1, -1, col, 226, layer, kind, ribs); side(b, a0, a1, c1, y0, y1, 1, col, 226, layer, kind, ribs); end(b, a0, c0, c1, y0, y1, -1, col, 218, layer, kind, ribs); end(b, a1, c0, c1, y0, y1, 1, col, 218, layer, kind, ribs); flat(b, a0, a1, c0, c1, y1, col, ribs ? L.plaster2 : layer, kind); };
    const rod = (b, a, c, y, a2, c2, y2, r, col, n) => { const p = P(a, c, y), s = P(a2, c2, y2); tube(b, p[0], p[1], p[2], s[0], s[1], s[2], r, r, n || 4, col, 215, 235, K.paint); };
    return { P, q, side, end, flat, box, rod };
}
const STEEL = [150, 154, 154], DARKS = [44, 48, 52], GLASS = [40, 54, 66], LIT = [255, 236, 200], WOOD = [124, 88, 56], YEL = [214, 164, 44], CONC = [150, 148, 142], CREAM = [214, 206, 186], FENCE = [96, 112, 116];
// a container, its length along a (or c): ribbed sides, the frame, the doors with their bars at one end
function crate(D, b, a, c, y0, col, turn) {
    const h = 2.58, la = turn ? 1.22 : 3.03, lc = turn ? 3.03 : 1.22, dk = col.map(v => v * 0.7 | 0), a0 = a - la, a1 = a + la, c0 = c - lc, c1 = c + lc, y1 = y0 + h;
    D.side(b, a0, a1, c0, y0, y1, -1, col, 220, turn ? L.plaster2 : L.rolling, 0, !turn); D.side(b, a0, a1, c1, y0, y1, 1, col, 226, turn ? L.plaster2 : L.rolling, 0, !turn);
    D.end(b, a0, c0, c1, y0, y1, -1, col, 216, turn ? L.rolling : L.plaster2, 0, !!turn); D.end(b, a1, c0, c1, y0, y1, 1, col, 218, turn ? L.rolling : L.plaster2, 0, !!turn); D.flat(b, a0, a1, c0, c1, y1, col, L.plaster2);
    for (const [p, q] of [[a0, c0], [a1, c0], [a1, c1], [a0, c1]]) D.box(b, p - 0.07, p + 0.07, q - 0.07, q + 0.07, y0, y1 + 0.01, dk, L.plaster2);
    for (const y of [y0, y1 - 0.12]) for (const s of [-1, 1]) { D.side(b, a0, a1, s < 0 ? c0 - 0.03 : c1 + 0.03, y, y + 0.13, s, dk, 210, L.plaster2); D.end(b, s < 0 ? a0 - 0.03 : a1 + 0.03, c0, c1, y, y + 0.13, s, dk, 210, L.plaster2); }
    for (const o of [-0.85, -0.35, 0.35, 0.85]) if (turn) D.rod(b, a + o, c1 + 0.06, y0 + 0.15, a + o, c1 + 0.06, y1 - 0.15, 0.028, STEEL, 3); else D.rod(b, a1 + 0.06, c + o, y0 + 0.15, a1 + 0.06, c + o, y1 - 0.15, 0.028, STEEL, 3);
}
function lotIn(lots, F, a0, a1, c0, c1, y, top) {
    const p = []; for (const [a, c] of [[a0, c0], [a1, c0], [a1, c1], [a0, c1]]) p.push(F.x + F.ux * a - F.uz * c, F.z + F.uz * a + F.ux * c);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < 8; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    lots.push({ p, f: [], fy: [], n: 1, y: y + top - 5.3, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 });
}
const HY = () => yard.y;
function lamp(b, glow, G, D, a, c, y, r) {
    const p = D.P(a, c, y); G.push(p[0], p[1], p[2]); D.box(b, a - 0.3, a + 0.3, c - 0.14, c + 0.14, y, y + 0.12, STEEL); D.flat(b, a - 0.24, a + 0.24, c - 0.1, c + 0.1, y - 0.01, LIT, 0, K.light, true);
    for (let q = 0; q < 2; q++) { const ax = q ? 1.1 : 0, az = q ? 0 : 1.1, V = (s, t) => glow.v(p[0] + s * ax, p[1] + t * 1.1, p[2] + s * az, 0, 0, 1, s, t, 255, 224, 178, 90, 0, 0, 0, 0); glow.quad(V(-1, -1), V(1, -1), V(1, 1), V(-1, 1)); }
    const g = D.P(a, c, 0.06), V = (s, t) => glow.v(g[0] + s * r, g[1], g[2] + t * r, 0, 1, 0, s, t, 255, 214, 160, 96, 0, 0, 0, 0); glow.quad(V(-1, -1), V(-1, 1), V(1, 1), V(1, -1));
}

// ---------------------------------------------------------------- the yard. b: base, far, near, prop, glow (as the ship's)
function yardShapes(b) {
    const [base, far, near, prop, glow] = b, lots = [], G = [], D = pen(yard.x, yard.z, yard.ux, yard.uz, HY), O = OFFICE;
    const lot = (a0, a1, c0, c1, top) => lotIn(lots, yard, a0, a1, c0, c1, HY((a0 + a1) / 2, (c0 + c1) / 2), top);
    // the paving in big slabs, its edges down into the ground, the lanes' paint, dark stains
    for (let a = -A1; a < A1; a += 6) for (let c = -C1; c < 0; c += 6) { const k = ((a * 7 + c * 13) % 5 + 5) % 5; D.flat(base, a, a + 6, c, c + 6, 0, [CONC[0] - k * 5, CONC[1] - k * 5, CONC[2] - k * 5], L.asphalt, 0, false, 0.25); }
    for (const s of [-1, 1]) D.end(base, s * A1, -C1, 0, -0.3, 0, s, CONC, 200); D.side(base, -A1, A1, -C1, -0.3, 0, -1, CONC, 200); D.side(base, -A1, A1, 0, -0.3, 0, 1, CONC, 200);
    const ramp = [D.P(-GA, 0, 0), D.P(GA, 0, 0), D.P(GA, 0.8, 0), D.P(-GA, 0.8, 0)]; for (const p of [2, 3]) ramp[p][1] -= 0.05; D.q(base, ramp[0], ramp[1], ramp[2], ramp[3], 0, 0, 1, CONC, 236, L.asphalt, 0, 0.25);
    for (const [a0, a1, c0, c1] of [[7.6, 7.75, -30, -10], [10.25, 10.4, -30, -10], [-19.75, -19.6, -30, -8], [-4, 7.6, -20.7, -20.55], [10.4, 21, -20.7, -20.55], [-4, 7.6, -23.4, -23.25], [10.4, 21, -23.4, -23.25], [-5, 21, -36.6, -36.45]]) D.flat(base, a0, a1, c0, c1, 0.02, YEL, L.plaster2);
    for (const [a, c, r] of [[3, -5, 1.5], [18, -22, 1.1], [-20.5, -17, 1.3], [-9, -28, 1.2]]) D.flat(base, a - r, a + r, c - r * 0.6, c + r * 0.6, 0.012, [96, 94, 90], L.asphalt);
    // the fence: ribbed sheets between posts, a rail along the top; the gate, its two leaves slid open
    const run = (a0, c0, a1, c1) => { const n = Math.round(Math.hypot(a1 - a0, c1 - c0) / 3), al = c0 === c1; for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n, u = c0 + (c1 - c0) * i / n, v = c0 + (c1 - c0) * (i + 1) / n;
        for (const s of [-1, 1]) if (al) D.side(base, Math.min(p, q), Math.max(p, q), u + s * 0.03, 0.08, 2.3, s, FENCE, 218, L.rolling, 0, true); else D.end(base, p + s * 0.03, Math.min(u, v), Math.max(u, v), 0.08, 2.3, s, FENCE, 214, L.rolling, 0, true); D.rod(prop, p, u, 0, p, u, 2.5, 0.05, DARKS, 5); } D.rod(prop, a0, c0, 2.36, a1, c1, 2.36, 0.035, DARKS, 4); };
    run(-A1, 0, -GA, 0); run(GA, 0, A1, 0); run(-A1, -C1, A1, -C1); run(-A1, -C1, -A1, 0); run(A1, -C1, A1, 0);
    lot(-A1, -GA, -0.08, 0.08, 2.4); lot(GA, A1, -0.08, 0.08, 2.4); lot(-A1, A1, -C1 - 0.08, -C1 + 0.08, 2.4); lot(-A1 - 0.08, -A1 + 0.08, -C1, 0, 2.4); lot(A1 - 0.08, A1 + 0.08, -C1, 0, 2.4);
    for (const s of [-1, 1]) { const a0 = s < 0 ? -GA - 4.6 : GA, a1 = a0 + 4.6; for (const e of [-1, 1]) D.side(base, a0, a1, 0.22 + e * 0.02, 0.15, 2.2, e, [56, 84, 104], 224, L.plaster2); for (const y of [0.15, 1.2, 2.2]) D.rod(prop, a0, 0.27, y, a1, 0.27, y, 0.04, STEEL, 4); D.box(base, s * GA - 0.16, s * GA + 0.16, -0.16, 0.16, 0, 2.9, [70, 74, 78], L.plaster2); }
    D.box(base, -GA, GA, -0.12, 0.12, 4.1, 4.9, [40, 66, 90], L.plaster2); for (const s of [-1, 1]) D.box(base, s * GA - 0.12, s * GA + 0.12, -0.12, 0.12, 2.9, 4.9, [70, 74, 78], L.plaster2); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) D.side(base, -3.4 + i * 2.4, -1.4 + i * 2.4, s * 0.135, 4.3, 4.7, s, [[196, 92, 48], [226, 222, 208], [84, 140, 132]][i], 235, L.plaster2);   // (a beam over the gate: three little containers, no name)
    // the containers
    for (const [a, c, n, k, t] of BOX) { const la = t ? 1.22 : 3.03, lc = t ? 3.03 : 1.22; lot(a - la, a + la, c - lc, c + lc, n * 2.6); for (let h = 0; h < n; h++) { const col = PAINT[(k + h * 2) % 6]; crate(D, near, a, c, 0.03 + h * 2.6, col, t); D.box(far, a - la, a + la, c - lc, c + lc, 0.03 + h * 2.6, 2.6 + h * 2.6, col, L.plaster2); } }
    for (const [a, c, u, w, h] of CRATE) { lot(a - u, a + u, c - w, c + w, h); D.box(near, a - u, a + u, c - w, c + w, 0.1, h, WOOD, L.shutter); D.box(near, a - u - 0.02, a + u + 0.02, c - w, c + w, 0, 0.1, [96, 66, 42], L.shutter); D.box(far, a - u, a + u, c - w, c + w, 0, h, WOOD); }
    // the office: two containers side by side, cut open: a wall all round with a door, windows, its roof with an air conditioner; a desk, a chair, shelves, the board with the list
    { const { a0, a1, c0, c1, h } = O, [d0, d1] = O.door, W1 = [214, 210, 198], BLU = [58, 92, 118], IN = 0.36;
        for (const [b0, i] of [[near, 1], [far, 0]]) {
            D.flat(b0, a0 + 0.01, a1 - 0.01, c0 + 0.01, c1 - 0.02, h - 0.14, CREAM); D.side(b0, a0, a1, c0 + 0.2, 0, h, -1, CREAM); D.end(b0, a0 + 0.2, c0, c1, 0, h, -1, CREAM); D.end(b0, a1 - 0.2, c0, c1, 0, h, 1, CREAM);   // (inside the walls, never seen: a second skin, or the sun shines in through the seams)
            D.side(b0, a0, a1, c0, 0, h + 0.1, -1, W1, 220, L.rolling, 0, true); D.end(b0, a0, c0, c1, 0, h + 0.1, -1, W1, 216, L.rolling, 0, true); D.end(b0, a1, c0, c1, 0, h + 0.1, 1, W1, 218, L.rolling, 0, true); D.side(b0, a0, d0, c1, 0, h + 0.1, 1, W1, 226, L.plaster); D.side(b0, d1, a1, c1, 0, h + 0.1, 1, W1, 226, L.plaster); D.side(b0, d0, d1, c1, 2.12, h + 0.1, 1, W1, 226, L.plaster); D.flat(b0, a0 - 0.03, a1 + 0.03, c0 - 0.03, c1 + 0.03, h + 0.1, [120, 124, 122], L.plaster2);
            D.side(b0, a0 - 0.03, a1 + 0.03, c1 + 0.03, h - 0.12, h + 0.1, 1, BLU, 226); if (!i) continue; D.side(b0, a0 - 0.03, a1 + 0.03, c0 - 0.03, h - 0.12, h + 0.1, -1, BLU, 220); for (const s of [-1, 1]) D.end(b0, s < 0 ? a0 - 0.03 : a1 + 0.03, c0 - 0.03, c1 + 0.03, h - 0.12, h + 0.1, s, BLU, 218);   // (no eaves: the sun's shadow under them is a row of teeth)
            D.side(b0, a0, a1, c0 + IN, 0, h, 1, CREAM, 205); D.end(b0, a0 + IN, c0, c1, 0, h, 1, CREAM, 200); D.end(b0, a1 - IN, c0, c1, 0, h, -1, CREAM, 200); D.side(b0, a0, d0, c1 - 0.1, 0, h, -1, CREAM, 205); D.side(b0, d1, a1, c1 - 0.1, 0, h, -1, CREAM, 205); D.side(b0, d0, d1, c1 - 0.1, 2.12, h, -1, CREAM, 205);
            D.flat(b0, a0, a1, c0, c1, h - IN, CREAM, 0, 0, true); D.flat(b0, a0, a1, c0, c1, 0.03, [128, 118, 104], L.plaster2); D.end(b0, d0, c1 - 0.1, c1, 0, 2.12, 1, BLU, 220); D.end(b0, d1, c1 - 0.1, c1, 0, 2.12, -1, BLU, 220); D.side(b0, d0 - 0.1, d0, c1 + 0.03, 0, 2.2, 1, BLU, 226); D.side(b0, d1, d1 + 0.1, c1 + 0.03, 0, 2.2, 1, BLU, 226); D.side(b0, d0 - 0.1, d1 + 0.1, c1 + 0.03, 2.12, 2.24, 1, BLU, 226);
            for (const [p, q] of [[a0 + 0.5, a0 + 1.9], [d1 + 0.6, a1 - 0.5]]) { D.side(b0, p, q, c1 + 0.02, 1.05, 2, 1, GLASS, 235, 0, K.paint); D.side(b0, p, q, c1 - 0.12, 1.05, 2, -1, [150, 176, 190], 235, 0, K.paint); for (const y of [1.0, 2.0]) D.side(b0, p - 0.05, q + 0.05, c1 + 0.03, y, y + 0.06, 1, BLU, 230); for (let k = 1; k < 5; k++) D.rod(b0, p + (q - p) * k / 5, c1 + 0.06, 1.05, p + (q - p) * k / 5, c1 + 0.06, 2, 0.012, DARKS, 3); }
            D.box(b0, a1 - 0.02, a1 + 0.3, -34.4, -33.5, 1.7, 2.3, [214, 216, 214]); D.end(b0, a1 + 0.31, -34.25, -33.75, 1.78, 2.22, 1, DARKS, 220, 0, K.paint);
            // inside
            D.box(b0, -12.1, -10.5, c0 + 0.4, c0 + 1.15, 0.7, 0.76, WOOD, L.shutter); for (const a of [-12.05, -10.55]) D.box(b0, a - 0.04, a + 0.04, c0 + 0.45, c0 + 1.1, 0, 0.7, DARKS); D.box(b0, -11.6, -11.05, c0 + 0.45, c0 + 0.6, 0.8, 1.16, DARKS); D.side(b0, -11.56, -11.09, c0 + 0.61, 0.84, 1.12, 1, [70, 120, 150], 235, 0, K.light); D.box(b0, -11.55, -11.1, c0 + 0.75, c0 + 0.91, 0.76, 0.79, [30, 32, 34]);
            D.box(b0, -11.6, -11.1, c0 + 1.35, c0 + 1.8, 0.42, 0.5, [54, 60, 74]); D.box(b0, -11.6, -11.1, c0 + 1.78, c0 + 1.85, 0.5, 1.0, [54, 60, 74]); D.rod(b0, -11.35, c0 + 1.57, 0, -11.35, c0 + 1.57, 0.42, 0.04, DARKS, 6);
            for (const y of [0.4, 0.95, 1.5, 2.0]) D.box(b0, a0 + IN, a0 + IN + 0.36, -34.6, -32.4, y, y + 0.04, STEEL); for (let k = 0; k < 14; k++) { const r = k % 3, c = -34.5 + (k * 0.71) % 2; D.box(b0, a0 + IN + 0.02, a0 + IN + 0.32, c, c + 0.08 + (k % 2) * 0.05, [0.44, 0.99, 1.54][r], [0.44, 0.99, 1.54][r] + 0.3, [[150, 60, 46], [52, 88, 120], [196, 180, 120], [70, 100, 76]][k % 4]); }
            D.box(b0, -15.5, -13.7, c0 + IN + 0.01, c0 + IN + 0.05, 1.05, 2.05, [118, 84, 56], L.shutter); for (const [p, y, w, hh, col] of [[-15.35, 1.2, 0.52, 0.72, [240, 238, 228]], [-14.7, 1.2, 0.52, 0.72, [240, 238, 228]], [-14.08, 1.42, 0.3, 0.42, [236, 214, 130]]]) { D.side(b0, p, p + w, c0 + IN + 0.06, y, y + hh, 1, col, 240); for (let k = 0; k < 7; k++) D.side(b0, p + 0.05, p + w - 0.06 - (k * 5 % 3) * 0.06, c0 + IN + 0.065, y + hh - 0.1 - k * hh * 0.12, y + hh - 0.075 - k * hh * 0.12, 1, k ? [84, 88, 96] : [150, 50, 40], 235); }
            D.box(b0, a1 - IN - 0.5, a1 - IN - 0.02, -32.8, -32.3, 0, 1.3, [92, 104, 110]); D.box(b0, -13.4, -12.6, c1 - 0.9, c1 - 0.3, 0.031, 0.045, [84, 40, 36]); }
        lot(a0, a1, c0 - 0.08, c0 + IN, h); lot(a0 - 0.08, a0 + IN, c0, c1, h); lot(a1 - IN, a1 + 0.08, c0, c1, h); lot(a0, d0, c1 - 0.1, c1 + 0.06, h); lot(d1, a1, c1 - 0.1, c1 + 0.06, h); lot(-12.1, -10.5, c0 + 0.4, c0 + 1.15, 0.8); lot(a0 + IN, a0 + IN + 0.36, -34.6, -32.4, 2.1);
        lamp(near, glow, G, D, (d0 + d1) / 2, c1 + 0.2, 2.4, 4); }
    // the hut by the gate, its barrier's post
    { const [a, c, u, w, h] = HUT; lot(a - u, a + u, c - w, c + w, h); D.box(near, a - u, a + u, c - w, c + w, 0, h, [206, 200, 180]); D.box(near, a - u - 0.15, a + u + 0.15, c - w - 0.15, c + w + 0.15, h, h + 0.1, [70, 84, 92]); D.box(far, a - u, a + u, c - w, c + w, 0, h, [206, 200, 180]); D.end(near, a - u - 0.02, c - 0.7, c + 0.7, 1, 1.9, -1, GLASS, 235, 0, K.paint); D.side(near, a - 0.7, a + 0.7, c + w + 0.02, 1, 1.9, 1, GLASS, 235, 0, K.paint); }
    // the reach stacker: wheels, a long yellow body, the cab, the boom with its spreader
    { const [a, c] = RIG; lot(a - 1.6, a + 1.6, c - 3.4, c + 3.4, 3); D.box(near, a - 1.3, a + 1.3, c - 3.3, c + 2.6, 0.75, 1.5, YEL, L.plaster2); D.box(near, a - 1.3, a + 1.3, c - 3.4, c - 2, 1.5, 2.3, [70, 72, 74], L.plaster2); D.box(near, a - 1.15, a + 0.05, c - 0.9, c + 0.6, 1.5, 3.1, [230, 224, 206]); for (const [s, col] of [[1, GLASS]]) { D.side(near, a - 1.05, a - 0.05, c + 0.62, 1.9, 2.95, s, col, 235, 0, K.paint); D.end(near, a - 1.17, c - 0.8, c + 0.5, 1.9, 2.95, -1, col, 235, 0, K.paint); D.end(near, a + 0.07, c - 0.8, c + 0.5, 1.9, 2.95, 1, col, 235, 0, K.paint); }
        for (const s of [-1, 1]) for (const [e, r] of [[-2.3, 0.62], [1.9, 0.78]]) { const p = D.P(a + s * 1.05, c + e, r), o = D.P(a + s * 1.62, c + e, r); tube(near, p[0], p[1], p[2], o[0], o[1], o[2], r, r, 14, [30, 30, 32], 205, 215, K.tex); tube(near, o[0], o[1], o[2], o[0] + (o[0] - p[0]) * 0.02, o[1], o[2] + (o[2] - p[2]) * 0.02, r * 0.5, r * 0.5, 10, YEL, 215, 225, K.paint); D.end(near, a + s * 1.625, c + e - r * 0.42, c + e + r * 0.42, r * 0.58, r * 1.42, s, YEL, 220, L.plaster2); D.box(near, a + (s < 0 ? -1.62 : 1.05), a + (s < 0 ? -1.05 : 1.62), c + e - r * 0.86, c + e + r * 0.86, r * 0.3, r * 1.7, [34, 34, 36], L.plaster2); }
        D.rod(near, a + 0.7, c - 2.8, 2.2, a + 0.7, c + 4.2, 4.6, 0.26, YEL, 6); D.rod(near, a + 0.7, c + 2.4, 1.4, a + 0.7, c + 2.6, 3.9, 0.12, STEEL, 6); D.box(near, a - 1.1, a + 2.5, c + 3.95, c + 4.45, 3.9, 4.2, YEL, L.plaster2); D.rod(near, a + 0.7, c + 4.2, 4.6, a + 0.7, c + 4.2, 4.1, 0.12, DARKS, 6);
        D.box(far, a - 1.3, a + 1.3, c - 3.3, c + 2.6, 0.4, 2, YEL); }
    // masts with lamps, a stack of tyres, barrels
    for (const [a, c] of MAST) { D.rod(prop, a, c, 0, a, c, 7.6, 0.08, STEEL, 6); lot(a - 0.12, a + 0.12, c - 0.12, c + 0.12, 7.6); for (const s of [-1, 1]) lamp(prop, glow, G, D, a + s * 0.4, c, 7.6, 11); }
    const drum = (a, c, col) => { const p = D.P(a, c, 0), o = D.P(a, c, 0.9); tube(near, p[0], p[1], p[2], o[0], o[1], o[2], 0.29, 0.29, 10, col, 205, 235, K.tex); D.flat(near, a - 0.2, a + 0.2, c - 0.2, c + 0.2, 0.905, col.map(v => v * 0.8 | 0), L.plaster2); lot(a - 0.26, a + 0.26, c - 0.26, c + 0.26, 0.9); };
    drum(-22.8, -29, [60, 92, 120]); drum(-22.7, -29.8, [60, 92, 120]); drum(-22.1, -29.4, [150, 60, 46]); drum(21.8, -11, [84, 96, 74]); drum(22.4, -11.7, [84, 96, 74]);
    yard.on = true; const O2 = [0, 0]; yardXZ(0, -C1 / 2, O2); return { x: O2[0], z: O2[1], lots, lamps: new Float32Array(G), vr: 40 };
}
// the office's door: shut, or swung open against the wall
function doorShapes(b, open) {
    const [d0, d1] = OFFICE.door, c1 = OFFICE.c1, D = pen(yard.x, yard.z, yard.ux, yard.uz, HY), lots = [], near = b[2], C = [70, 104, 128];
    if (open) { D.box(near, d0 - 0.05, d0, c1 + 0.04, c1 + 0.98, 0.04, 2.1, C, L.plaster2); D.rod(near, d0 - 0.07, c1 + 0.86, 1.05, d0 - 0.13, c1 + 0.86, 1.05, 0.03, STEEL, 5); lotIn(lots, yard, d0 - 0.05, d0, c1 + 0.04, c1 + 0.98, HY(d0, c1), 2.1); }
    else { D.box(near, d0, d1, c1 - 0.07, c1 - 0.01, 0.04, 2.1, C, L.plaster2); D.rod(near, d1 - 0.12, c1 - 0.01, 1.05, d1 - 0.12, c1 + 0.07, 1.05, 0.035, STEEL, 6); D.box(near, d1 - 0.2, d1 - 0.05, c1 - 0.01, c1 + 0.01, 0.86, 1.02, STEEL); lotIn(lots, yard, d0, d1, c1 - 0.1, c1 + 0.04, HY(d0, c1), 2.6); }
    const O = [0, 0]; yardXZ((d0 + d1) / 2, c1, O); return { x: O[0], z: O[1], lots, lamps: new Float32Array(0), vr: 4 };
}
// the other coast at night: a low dark line and its lights, far to the north of (1640, -1720)
function northShapes(b, g, sea) {
    const base = b[0], glow = b[4], G = [], X = 1580, Z = -4300, R = (k) => { const s = Math.sin(k * 127.1) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < 26; i++) { const x0 = X - 1560 + i * 120, h0 = 26 + 30 * Math.sin(i * 0.7) + 14 * R(i), h1 = 26 + 30 * Math.sin((i + 1) * 0.7) + 14 * R(i + 1); face(base, [x0, sea - 2, Z], [x0 + 120, sea - 2, Z], [x0 + 120, sea + Math.max(8, h1), Z], [x0, sea + Math.max(8, h0), Z], 0, 0, 1, [16, 20, 28], 235, L.plaster, K.tex); }
    for (let i = 0; i < 120; i++) { const x = X - 1500 + R(i + 40) * 3000, t = Math.exp(-Math.pow((x - X + 200) / 700, 2)), y = sea + 5 + R(i + 300) * (8 + 34 * t), r = 5 + R(i + 700) * 6, w = R(i + 900), col = w < 0.2 ? [210, 226, 255] : w < 0.27 ? [255, 90, 70] : [255, 206, 140], V = (s, u) => glow.v(x + s * r, y + u * r, Z + 6, 0, 0, 1, s, u, col[0], col[1], col[2], 130, 0, 0, 0, 0); glow.quad(V(-1, -1), V(1, -1), V(1, 1), V(-1, 1)); }
    return { x: X, z: Z, lots: [], lamps: new Float32Array(G), vr: 1700, gf: true };
}
export const SETS = { yard: yardShapes, ydoor: (b) => doorShapes(b, false), yopen: (b) => doorShapes(b, true), north: northShapes };
