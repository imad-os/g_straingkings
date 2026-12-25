// (0.87.0, Act 3: docs/ACT3_OUTLINE.md) The Amal: a cargo ship at anchor in the bay, there only while the story needs her (world.js putShip). Nobody's ship: no company, no flag.
// Her own axes: a to the bow, c to starboard, y above the water. One height to stand on at every spot (level), so nothing to walk on lies over anything else:
// the bow deck (a > 40) up four steps, the cargo deck with its containers, the bridge (a -31 .. -19) up two stairs from behind, the captain's cabin at the stern (its door looks to the bow).
// The world asks shipAt (ground, sea) and shipIn (camera); what stops people, shots and looks are her `lots`, like any building's.
import { K, L } from './materials.js';
import { face, lathe } from './realfront.js';
import { tube } from './props.js';

export const ship = { on: false, x: 2500, z: -350, ux: 0.5, uz: -0.8660254, sea: -57.6 };
export const DECK = 4.6, FORE = 2.2, BRIDGE = 5.4, GATE = [11, 12.6];                 // the deck over the water; the bow deck and the bridge over the deck; where the rail is open (both sides, the ladder to starboard)
const A0 = -55, A1 = 58, AB = 30, HW = 9;                                             // stern, bow, where the bow begins to narrow, half her width
const F0 = 40, FS = 36, B0 = -31, B1 = -19, BC = 6.4, S0 = -40, SC = 4.9;              // the bow deck's edge and its steps; the bridge block and its stairs
const H0 = -29, H1 = -22, HC = 4.4, HH = 2.7;                                         // the wheelhouse on the bridge
const C0 = -52, C1 = -43, CC = 4.5, CH = 2.8;                                         // the captain's cabin
export const SPOT = { ladder: [11.8, 9.35], gateIn: [11.8, 7.7], safe: [-50.6, -2.6], cabin: [-41.4, 0], bridge: [-25.6, 0], port: [11.8, -9.6] };
// the containers, two rows and more across: [a (middle), c, how many high, colour]; 6.06 long, 2.44 wide, 2.6 high
const BOX = [[27.2, -4.9, 2, 0], [27.2, -2.4, 1, 3], [27.2, 2.5, 1, 1], [27.2, 5, 2, 4], [18.6, -5, 1, 2], [18.6, 0, 2, 5], [18.6, 2.5, 1, 0], [6.6, -5, 2, 1], [6.6, -2.5, 2, 4], [6.6, 4.9, 1, 3],
    [-2.2, -2.6, 1, 5], [-2.2, 0, 2, 2], [-2.2, 5, 1, 0], [-11.4, -5, 1, 4], [-11.4, 2.4, 2, 3]];
const PAINT = [[150, 58, 44], [48, 88, 124], [70, 104, 78], [176, 128, 54], [126, 130, 132], [92, 60, 52]];
const CRATE = [[12.4, 0.2, 1.1, 0.8, 1.15], [1.9, 4.4, 0.8, 1.2, 1.0], [-7.2, -3.4, 1.0, 1.0, 1.1], [-15.8, -2.2, 0.7, 1.5, 1.05], [33.6, 0, 1.4, 1.0, 1.0], [47, 0, 1.3, 2.1, 1.25]];      // low cover: crates; the last: the windlass

export function half(a) { if (a <= AB) return HW; if (a >= A1) return 0; const t = (a - AB) / (A1 - AB); return HW * Math.sqrt(1 - t * t); }
export const SH = new Float64Array(3);                                                // what shipAt leaves: the height of her deck there, a, c
function level(a, c) {
    const s = c < 0 ? -c : c;
    if (a >= F0) return FORE; if (a > FS && s > 5.6 && s < 7.2) return FORE * (a - FS) / (F0 - FS);
    if (s <= BC && a >= S0 && a <= B1) { if (a >= B0) return BRIDGE; if (s >= SC) return BRIDGE * (a - S0) / (B0 - S0); }
    return 0;
}
// over her deck? its height there is left in SH[0]. No allocation; asked only while ship.on
export function shipAt(x, z) {
    const dx = x - ship.x, dz = z - ship.z, a = dx * ship.ux + dz * ship.uz; if (a < A0 || a > A1) return false;
    const c = dz * ship.ux - dx * ship.uz, h = half(a); if (c > h || c < -h) return false;
    SH[0] = ship.sea + DECK + level(a, c); SH[1] = a; SH[2] = c; return true;
}
// a point inside her: under what one stands on, or in a roof (the camera, a drone)
export function shipIn(x, y, z) {
    if (!shipAt(x, z)) return false; if (y < SH[0] - 0.05) return y > ship.sea - 3;
    const h = y - ship.sea - DECK, a = SH[1], c = SH[2] < 0 ? -SH[2] : SH[2];
    return (a > C0 && a < C1 && c < CC && h > CH && h < CH + 0.3) || (a > H0 - 0.4 && a < H1 + 0.6 && c < HC + 0.4 && h > BRIDGE + HH && h < BRIDGE + HH + 0.3);
}
export function toWorld(a, c, out) { out[0] = ship.x + ship.ux * a - ship.uz * c; out[1] = ship.z + ship.uz * a + ship.ux * c; return out; }

// ---- solid: thin walls and boxes, made like a base's walls (src/world/bases.js: they draw nothing)
export function shipLots() {
    const lots = [], O = [0, 0], D = ship.sea + DECK;
    const lot = (a0, a1, c0, c1, top) => {
        const p = []; for (const [a, c] of [[a0, c0], [a1, c0], [a1, c1], [a0, c1]]) { toWorld(a, c, O); p.push(O[0], O[1]); }
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < 8; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
        lots.push({ p, f: [], fy: [], n: 1, y: D + top - 5.3, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 });
    };
    // the rail: a straight piece each side with its gate, the bow in short pieces, the stern
    for (const s of [-1, 1]) {
        const c0 = s * (HW - 0.42), c1 = s * (HW - 0.26); lot(A0 + 0.3, GATE[0], Math.min(c0, c1), Math.max(c0, c1), 1.1); lot(GATE[1], AB, Math.min(c0, c1), Math.max(c0, c1), 1.1);
        for (const [a, b] of BOWS) bowLot(lots, a, b, s, D + (a >= F0 ? FORE : 0) + 1.1 - 5.3);
        lot(S0, B0, Math.min(s * BC, s * (BC + 0.14)), Math.max(s * BC, s * (BC + 0.14)), 4); lot(B0, B1, Math.min(s * BC, s * (BC + 0.14)), Math.max(s * BC, s * (BC + 0.14)), BRIDGE + 1.1);      // the stairs' outer side, the bridge's
        lot(S0, B0, Math.min(s * (SC - 0.14), s * SC), Math.max(s * (SC - 0.14), s * SC), 4);
        // the bow deck's edge: open at its steps
        lot(F0 - 0.1, F0 + 0.06, Math.min(s * 7.2, s * 8.3), Math.max(s * 7.2, s * 8.3), FORE + 1.0); lot(FS, F0, Math.min(s * 5.46, s * 5.6), Math.max(s * 5.46, s * 5.6), FORE); lot(FS, F0, Math.min(s * 7.2, s * 7.34), Math.max(s * 7.2, s * 7.34), FORE);
        // the wheelhouse's sides with a door in each (its windows let looks and shots through: low walls), the cabin's
        lot(H0, -26.5, s * HC - 0.08, s * HC + 0.08, BRIDGE + 1.05); lot(-25, H1, s * HC - 0.08, s * HC + 0.08, BRIDGE + 1.05); lot(C0, C1, s * CC - 0.1, s * CC + 0.1, CH);
        lot(C1 - 0.1, C1 + 0.1, Math.min(s * 0.8, s * CC), Math.max(s * 0.8, s * CC), CH);
    }
    lot(A0 + 0.26, A0 + 0.42, -HW + 0.3, HW - 0.3, 1.1); lot(B1 - 0.1, B1 + 0.06, -BC, BC, BRIDGE + 1.1); lot(B0 - 0.08, B0 + 0.08, -SC, SC, BRIDGE + 1.1); lot(F0 - 0.1, F0 + 0.06, -5.6, 5.6, FORE + 1.0);
    lot(H0 - 0.08, H0 + 0.08, -HC, HC, BRIDGE + 1.05); lot(H1 - 0.08, H1 + 0.08, -HC, HC, BRIDGE + 1.05); lot(-23.6, -22.4, -1.6, 1.6, BRIDGE + 1.1); lot(C0 - 0.1, C0 + 0.1, -CC, CC, CH);
    lot(57.12, 57.3, -1.75, 1.75, FORE + 1.1);                                      // the very tip of the bow
    lot(-38.6, -33, -3, 3, 9.5); lot(12.1, 13.5, -1.9, -0.5, 13);                    // the funnel's casing, the crane's foot
    lot(-51.7, -50.9, -4.2, -3.3, 1.2); lot(-51.8, -49.9, 2.2, 4.3, 0.7); lot(-46.4, -44.6, 3.1, 4.3, 0.9); lot(-44.6, -43.4, -4.35, -3.6, 2); lot(-47.9, -46.9, -0.4, 0.6, 0.75);      // in the cabin: the safe, the bunk, the desk, the wardrobe, the table
    for (const [a, c, n] of BOX) lot(a - 3.03, a + 3.03, c - 1.22, c + 1.22, n * 2.6);
    for (const [a, c, u, w, h] of CRATE) lot(a - u, a + u, c - w, c + w, h + (a >= F0 ? FORE : 0));
    return lots;
}
const BOWS = [[30, 36], [36, 40], [40, 45], [45, 49.5], [49.5, 53], [53, 55.6], [55.6, 57.3]];
function bowLot(lots, a, b, s, y) {
    const O = [0, 0], p = []; for (const [t, k] of [[a, 0.42], [b, 0.42], [b, 0.24], [a, 0.24]]) { toWorld(t, s * Math.max(0.02, half(t) - k), O); p.push(O[0], O[1]); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < 8; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    lots.push({ p, f: [], fy: [], n: 1, y, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 });
}

// ---- drawn. base: the hull and the decks (always); far: simple boxes (they cast the shadow too); near: everything close to; prop: rails and small things; glow: the lamps' light
const HULL = [38, 46, 54], BOOT = [122, 44, 38], WHITE = [226, 224, 214], DK = [116, 76, 64], DK2 = [96, 104, 98], STEEL = [150, 154, 154], DARKS = [44, 48, 52], GLASS = [40, 54, 66], LIT = [255, 214, 150], ORANGE = [214, 92, 34], CREAM = [214, 204, 180], WOOD = [124, 88, 56];
export function shipShapes(base, far, near, prop, glow) {
    const X = ship.x, Z = ship.z, ux = ship.ux, uz = ship.uz, W = ship.sea, D = DECK, P = (a, c, y) => [X + ux * a - uz * c, W + y, Z + uz * a + ux * c], T = K.tex;
    const q = (b, p0, p1, p2, p3, a, c, y, col, ao, layer, kind, us, ribs) => face(b, p0, p1, p2, p3, ux * a - uz * c, y, uz * a + ux * c, col, ao || 235, layer === undefined ? L.plaster : layer, kind || T, us, ribs);      // looking to (a, c, y)
    const bx = (b, a0, a1, c0, c1, y0, y1, col, layer, kind, ribs, open) => {                    // a box in her axes; open: no bottom, no top asked for: 't'
        q(b, P(a0, c0, y0), P(a1, c0, y0), P(a1, c0, y1), P(a0, c0, y1), 0, -1, 0, col, 226, layer, kind, 0, ribs); q(b, P(a0, c1, y0), P(a1, c1, y0), P(a1, c1, y1), P(a0, c1, y1), 0, 1, 0, col, 226, layer, kind, 0, ribs);
        q(b, P(a0, c0, y0), P(a0, c1, y0), P(a0, c1, y1), P(a0, c0, y1), -1, 0, 0, col, 218, layer, kind, 0, ribs); q(b, P(a1, c0, y0), P(a1, c1, y0), P(a1, c1, y1), P(a1, c0, y1), 1, 0, 0, col, 218, layer, kind, 0, ribs);
        if (open !== 't') q(b, P(a0, c0, y1), P(a1, c0, y1), P(a1, c1, y1), P(a0, c1, y1), 0, 0, 1, col, 242, layer, kind);
    };
    const rod = (b, a, c, y, a2, c2, y2, r, col, n) => { const p = P(a, c, y), s = P(a2, c2, y2); tube(b, p[0], p[1], p[2], s[0], s[1], s[2], r, r, n || 4, col, 215, 235, K.paint); };
    const side = (b, a0, a1, c, y0, y1, s, col, ao, layer, kind) => q(b, P(a0, c, y0), P(a1, c, y0), P(a1, c, y1), P(a0, c, y1), 0, s, 0, col, ao, layer, kind), end = (b, a, c0, c1, y0, y1, s, col, ao, layer, kind) => q(b, P(a, c0, y0), P(a, c1, y0), P(a, c1, y1), P(a, c0, y1), s, 0, 0, col, ao, layer, kind);
    const flat = (b, a0, a1, c0, c1, y, col, layer, kind, dn) => q(b, P(a0, c0, y), P(a1, c0, y), P(a1, c1, y), P(a0, c1, y), 0, 0, dn ? -1 : 1, col, dn ? 190 : 238, layer, kind);
    // ---- the hull: a red foot, a black side, a white line; narrower at the water towards the bow, her stem leaning out
    const st = [-55, -40, -20, 0, 15, 30, 35, 40, 44, 48, 51.5, 54.5, 56.6, 58], foot = a => a < AB ? 0.985 : 0.985 - 0.5 * Math.pow((a - AB) / 28, 1.4), lean = (a, y) => a < 40 ? 0 : (a - 40) / 18 * (y - D) * 0.42;
    for (const s of [-1, 1]) for (let i = 0; i + 1 < st.length; i++) {
        const a = st[i], b = st[i + 1], top = a >= 40 ? D + FORE : D, V = (t, y) => { const f = foot(t) + (1 - foot(t)) * Math.max(0, Math.min(1, y / top)); return P(t + lean(t, y), s * half(t) * f, y); };
        const na = b > AB ? (half(a) - half(b)) / (b - a) : 0;
        for (const [y0, y1, col] of [[-1.6, 1.15, BOOT], [1.15, top - 0.42, HULL], [top - 0.42, top, [196, 196, 188]]]) q(base, V(a, y0), V(b, y0), V(b, y1), V(a, y1), na, s, 0, col, y0 < 0 ? 200 : 228, L.plaster2);
    }
    q(base, P(A0, -HW, -1.6), P(A0, HW, -1.6), P(A0, HW, D), P(A0, -HW, D), -1, 0, 0, HULL, 215, L.plaster2);
    // ---- the decks
    for (let i = 0; i + 1 < st.length; i++) { const a = st[i], b = st[i + 1], y = a >= 40 ? D + FORE : D, ha = half(a), hb = half(b), l = a >= 40 ? 1 : 0; q(base, P(a, -ha, y), P(b, -hb, y), P(b, hb, y), P(a, ha, y), 0, 0, 1, l ? DK2 : DK, 236, L.plaster2, T, 0.3); }
    end(base, F0, -half(F0), half(F0), D, D + FORE, -1, WHITE, 214);
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const a = FS + k * 0.5, y = D + FORE * (k + 1) / 8, c0 = Math.min(s * 5.6, s * 7.2), c1 = Math.max(s * 5.6, s * 7.2); end(base, a, c0, c1, k ? y - FORE / 8 : D, y, -1, STEEL, 200); flat(base, a, a + 0.5, c0, c1, y, DK2); if (k) for (const c of [c0, c1]) side(base, a, a + 0.5, c, D, y, c === c0 ? -1 : 1, WHITE, 205); }
    // ---- the bridge block, its deck and stairs (seen from near and far)
    for (const s of [-1, 1]) side(base, B0, B1, s * BC, D, D + BRIDGE, s, WHITE, 230); end(base, B1, -BC, BC, D, D + BRIDGE, 1, WHITE, 228); end(base, B0, -BC, BC, D, D + BRIDGE, -1, WHITE, 214); flat(base, B0, B1, -BC, BC, D + BRIDGE, DK2, L.plaster2);
    for (const s of [-1, 1]) { const c0 = Math.min(s * SC, s * BC), c1 = Math.max(s * SC, s * BC), n = 18; for (let k = 0; k < n; k++) { const a = S0 + 0.5 * k, y = D + BRIDGE * (k + 1) / n; end(base, a, c0, c1, y - BRIDGE / n, y, -1, STEEL, 190); flat(base, a, a + 0.5, c0, c1, y, DARKS); }
        for (const c of [c0, c1]) q(base, P(S0, c, D), P(B0, c, D), P(B0, c, D + BRIDGE), P(S0, c, D + 0.1), 0, c === c0 ? -1 : 1, 0, WHITE, 210); }
    // ---- from afar: plain boxes
    for (const [a, c, n, k] of BOX) bx(far, a - 3.03, a + 3.03, c - 1.22, c + 1.22, D, D + n * 2.6, PAINT[k]);
    bx(far, H0, H1, -HC, HC, D + BRIDGE, D + BRIDGE + HH, WHITE); for (const s of [-1, 1]) side(far, H0, H1, s * (HC + 0.03), D + BRIDGE + 1.1, D + BRIDGE + 2.1, s, GLASS, 220, 0, K.paint); end(far, H1 + 0.03, -HC, HC, D + BRIDGE + 1.1, D + BRIDGE + 2.1, 1, GLASS, 220, 0, K.paint);
    bx(far, C0, C1, -CC, CC, D, D + CH + 0.15, WHITE); bx(far, -38.6, -33, -3, 3, D, D + 5.2, WHITE); bx(far, -37.6, -34, -1.7, 1.7, D + 5.2, D + 9.5, HULL); bx(far, 12.1, 13.5, -1.9, -0.5, D, D + 13, [204, 170, 60]); for (const [a, c, u, w, h] of CRATE) bx(far, a - u, a + u, c - w, c + w, D + (a >= F0 ? FORE : 0), D + h + (a >= F0 ? FORE : 0), WOOD);
    // ---- the containers near: ribbed sides, their frame, the doors with their bars
    for (const [a, c, n, k0] of BOX) for (let h = 0; h < n; h++) {
        const col = PAINT[(k0 + h * 2) % 6], y0 = D + h * 2.6, y1 = y0 + 2.58, a0 = a - 3.03, a1 = a + 3.03, c0 = c - 1.22, c1 = c + 1.22, dk = col.map(v => v * 0.72 | 0);
        for (const s of [-1, 1]) { const cc = s < 0 ? c0 : c1; q(near, P(a0 + 0.12, cc - s * 0.04, y0 + 0.14), P(a1 - 0.12, cc - s * 0.04, y0 + 0.14), P(a1 - 0.12, cc - s * 0.04, y1 - 0.12), P(a0 + 0.12, cc - s * 0.04, y1 - 0.12), 0, s, 0, col, 224, L.rolling, T, 0.55, true); side(near, a0, a1, cc, y0, y0 + 0.14, s, dk, 200); side(near, a0, a1, cc, y1 - 0.12, y1, s, dk, 230); for (const e of [a0, a1 - 0.12]) side(near, e, e + 0.12, cc, y0, y1, s, dk, 220); }
        end(near, a1, c0, c1, y0, y1, 1, col, 218, L.rolling); end(near, a0, c0, c1, y0, y1, -1, col, 214, L.plaster2); side(near, a0 - 0.02, a0 - 0.01, c, y0 + 0.1, y1 - 0.1, 1, dk, 200);
        for (const o of [-0.85, -0.35, 0.35, 0.85]) rod(near, a0 - 0.05, c + o, y0 + 0.12, a0 - 0.05, c + o, y1 - 0.12, 0.028, STEEL, 3); end(near, a0 - 0.012, c - 0.02, c + 0.02, y0 + 0.1, y1 - 0.1, -1, [24, 24, 24], 180, 0, K.paint);
        flat(near, a0, a1, c0, c1, y1, col, L.plaster2);
    }
    // ---- the wheelhouse: low walls, windows between posts, the roof with its mast and radar; inside: the desk and the wheel
    const R = D + BRIDGE, wl = (b, a0, a1, c, s) => { side(b, a0, a1, c, R, R + 1.05, s, WHITE, 226); side(b, a0, a1, c - s * 0.1, R, R + 1.05, -s, CREAM, 205); }, we = (b, a, c0, c1, s) => { end(b, a, c0, c1, R, R + 1.05, s, WHITE, 226); end(b, a - s * 0.1, c0, c1, R, R + 1.05, -s, CREAM, 205); };
    for (const s of [-1, 1]) { wl(near, H0, -26.5, s * HC, s); wl(near, -25, H1, s * HC, s); for (const a of [H0, -26.5, -25, -23.5, H1]) rod(near, a, s * HC, R, a, s * HC, R + HH, 0.06, WHITE, 4); side(near, H0, H1, s * HC, R + 2.2, R + HH, s, WHITE, 230); side(near, H0, H1, s * (HC - 0.1), R + 2.2, R + HH, -s, CREAM, 200); side(near, -26.4, -25.1, s * HC, R, R + 0.12, s, DARKS, 200); }
    we(near, H1, -HC, HC, 1); we(near, H0, -HC, HC, -1); for (const a of [H0, H1]) { const s = a === H1 ? 1 : -1; end(near, a, -HC, HC, R + 2.2, R + HH, s, WHITE, 230); end(near, a - s * 0.1, -HC, HC, R + 2.2, R + HH, -s, CREAM, 200); for (const c of [-2.2, 0, 2.2]) rod(near, a, c, R + 1, a, c, R + 2.25, 0.05, WHITE, 4); }
    bx(near, H0 - 0.4, H1 + 0.6, -HC - 0.4, HC + 0.4, R + HH, R + HH + 0.22, WHITE); flat(near, H0 - 0.4, H1 + 0.6, -HC - 0.4, HC + 0.4, R + HH, CREAM, 0, T, true);
    bx(near, -23.6, -22.4, -1.6, 1.6, R, R + 1.05, DARKS); end(near, -23.62, -1.2, 1.2, R + 0.62, R + 0.95, -1, [30, 60, 62], 230, 0, K.light); { const w = P(-24, 0, R + 1.1); for (let k = 0; k < 10; k++) { const t = k / 10 * 6.2832, u = (k + 1) / 10 * 6.2832; rod(near, -23.75, Math.cos(t) * 0.32, R + 1.12 + Math.sin(t) * 0.32, -23.75, Math.cos(u) * 0.32, R + 1.12 + Math.sin(u) * 0.32, 0.025, WOOD, 3); } void w; }
    rod(near, -26, 0, R + HH, -26, 0, R + HH + 5, 0.11, WHITE, 6); rod(near, -26, -1.4, R + HH + 3.2, -26, 1.4, R + HH + 3.2, 0.05, WHITE, 4); bx(near, -25.7, -25.3, -1.1, 1.1, R + HH + 1.6, R + HH + 1.85, [210, 212, 210]); rod(near, -25.5, 0, R + HH, -25.5, 0, R + HH + 1.6, 0.07, WHITE, 5);
    // the block's own front and sides: two rows of round-cornered windows, some lit
    for (let r = 0; r < 2; r++) { const y = D + 1.2 + r * 2.5; for (let k = 0; k < 5; k++) { const c = -4.8 + k * 2.4, on = (k * 7 + r * 3) % 5 === 1; end(near, B1 + 0.02, c - 0.42, c + 0.42, y, y + 0.8, 1, on ? LIT : GLASS, 230, 0, on ? K.light : K.paint); } for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = B0 + 2 + k * 2.7, on = (k * 5 + r + (s > 0 ? 2 : 0)) % 6 === 2; side(near, a - 0.4, a + 0.4, s * (BC + 0.02), y, y + 0.8, s, on ? LIT : GLASS, 230, 0, on ? K.light : K.paint); } }
    // ---- the captain's cabin: outside, inside, what is in it
    for (const s of [-1, 1]) { side(near, C0, C1, s * (CC + 0.1), D, D + CH, s, WHITE, 226); side(near, C0 + 0.1, C1 - 0.1, s * (CC - 0.1), D, D + CH, -s, CREAM, 205); const c0 = Math.min(s * 0.8, s * CC), c1 = Math.max(s * 0.8, s * CC); end(near, C1 + 0.1, c0, c1, D, D + CH, 1, WHITE, 226); end(near, C1 - 0.1, c0, c1, D, D + CH, -1, CREAM, 205); side(near, C1 - 0.1, C1 + 0.1, s * 0.8, D, D + 2.15, -s, WOOD, 210);
        for (const a of [-50, -47.5, -45]) { side(near, a - 0.3, a + 0.3, s * (CC + 0.13), D + 1.35, D + 1.95, s, LIT, 230, 0, K.light); side(near, a - 0.3, a + 0.3, s * (CC - 0.13), D + 1.35, D + 1.95, -s, GLASS, 230, 0, K.paint); } }
    end(near, C1 + 0.1, -0.8, 0.8, D + 2.15, D + CH, 1, WHITE, 226); end(near, C1 - 0.1, -0.8, 0.8, D + 2.15, D + CH, -1, CREAM, 205); end(near, C0 - 0.1, -CC, CC, D, D + CH, -1, WHITE, 220); end(near, C0 + 0.1, -CC, CC, D, D + CH, 1, CREAM, 205); bx(near, C0 - 0.3, C1 + 0.5, -CC - 0.3, CC + 0.3, D + CH, D + CH + 0.18, WHITE); flat(near, C0, C1, -CC, CC, D + CH - 0.01, CREAM, 0, T, true);
    flat(near, C0 + 0.1, C1 - 0.1, -CC + 0.1, CC - 0.1, D + 0.02, WOOD, L.shutter); flat(near, -49.2, -45.4, -1.9, 1.9, D + 0.035, [122, 40, 40], L.plaster2); end(near, C0 + 0.12, -0.9, 0.9, D + 1.3, D + 2.1, 1, [58, 96, 118], 235, 0, K.paint);
    bx(near, -51.7, -50.9, -4.2, -3.3, D, D + 1.2, [66, 72, 74]); { const y = D + 0.7; end(near, -50.89, -4.1, -3.4, D + 0.1, D + 1.1, 1, [86, 94, 96], 235, 0, K.paint); rod(near, -50.86, -3.75, y, -50.8, -3.75, y, 0.09, STEEL, 10); }
    bx(near, -51.8, -49.9, 2.2, 4.3, D, D + 0.5, WOOD); bx(near, -51.75, -49.95, 2.25, 4.25, D + 0.5, D + 0.7, [70, 84, 110]); bx(near, -46.4, -44.6, 3.1, 4.3, D + 0.78, D + 0.86, WOOD); for (const a of [-46.3, -44.7]) bx(near, a - 0.05, a + 0.05, 3.2, 4.2, D, D + 0.78, DARKS); flat(near, -45.9, -45.2, 3.4, 3.95, D + 0.87, WHITE, 0, K.paint); bx(near, -47.6, -47.2, -0.2, 0.2, D + CH - 0.2, D + CH - 0.03, LIT, 0, K.light);
    // ---- the funnel's casing, the crane, the crates, the windlass, the lifeboat, the hatch covers, the anchor
    bx(near, -38.6, -33, -3, 3, D, D + 5.2, WHITE, L.plaster); bx(near, -37.6, -34, -1.7, 1.7, D + 5.2, D + 9.5, HULL, L.plaster2); bx(near, -37.63, -33.97, -1.73, 1.73, D + 7, D + 8.2, [184, 52, 40]); for (const [a, c] of [[-36.6, 0.5], [-35.2, -0.5]]) rod(near, a, c, D + 9.4, a - 0.3, c, D + 10.7, 0.26, DARKS, 8); for (const a of [-37.4, -35.9, -34.4]) side(near, a - 0.45, a + 0.45, 3.02, D + 2.4, D + 3.3, 1, DARKS, 200, L.rolling);
    const YEL = [206, 168, 58]; bx(near, 12.1, 13.5, -1.9, -0.5, D, D + 11, YEL, L.plaster2); bx(near, 11.5, 14.1, -2.5, 0.1, D + 11, D + 13, YEL, L.plaster2); for (const c of [-1.75, -0.65]) rod(near, 13, c, D + 12.4, 34, c * 0.4 - 0.7, D + 9.6, 0.16, YEL, 4); for (let k = 0; k < 8; k++) { const t = k / 8, u = (k + 0.5) / 8, y = 12.4 - 2.8 * t, z = 12.4 - 2.8 * u, m = (c, w) => c + (c * 0.4 - 0.7 - c) * w; rod(near, 13 + 21 * t, m(-1.75, t), D + y, 13 + 21 * u, m(-0.65, u), D + z, 0.07, YEL, 3); } rod(near, 12.8, -1.2, D + 13, 33.6, -1.2, D + 9.8, 0.03, DARKS, 3); rod(near, 34, -1.2, D + 9.6, 34, -1.2, D + 6.4, 0.03, DARKS, 3); bx(near, 33.8, 34.2, -1.4, -1, D + 5.8, D + 6.4, YEL);
    for (const [a, c, u, w, h] of CRATE.slice(0, 5)) { bx(near, a - u, a + u, c - w, c + w, D, D + h, WOOD, L.shutter); for (const y of [0.12, h - 0.16]) bx(near, a - u - 0.02, a + u + 0.02, c - w - 0.02, c + w + 0.02, D + y, D + y + 0.09, [96, 66, 42], 0, K.paint, false, 't'); }
    { const y = D + FORE; bx(near, 45.7, 48.3, -2.1, 2.1, y, y + 0.35, DARKS); for (const c of [-1.3, 1.3]) { rod(near, 47, c - 0.55, y + 0.8, 47, c + 0.55, y + 0.8, 0.42, [92, 98, 94], 10); rod(near, 47, c - 0.62, y + 0.8, 47, c - 0.55, y + 0.8, 0.6, DARKS, 10); rod(near, 47, c + 0.55, y + 0.8, 47, c + 0.62, y + 0.8, 0.6, DARKS, 10); rod(near, 47.4, c, y + 0.9, 53.6, c * 1.1, y + 0.25, 0.07, DARKS, 4); } rod(near, 51, 0, y, 51, 0, y + 6.5, 0.1, WHITE, 6); bx(near, 50.85, 51.15, -0.15, 0.15, y + 6.4, y + 6.7, LIT, 0, K.light); for (const c of [-4.6, 4.6]) rod(near, 43.5, c, y, 43.5, c, y + 0.55, 0.2, DARKS, 8); }
    { const p = P(-47, -9.7, D + 2.6), b = near; for (let k = 0; k < 8; k++) { const t = k / 8, u = (k + 1) / 8, w = v => 1.05 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.abs(v * 2 - 1), 3))); for (let j = 0; j < 6; j++) { const g = j / 6 * 6.2832, h = (j + 1) / 6 * 6.2832, V = (v, r) => P(-50 + v * 6, -9.7 + Math.cos(r) * w(v), D + 3.1 + Math.sin(r) * w(v) * 0.95); q(b, V(t, g), V(u, g), V(u, h), V(t, h), 0, Math.cos((g + h) / 2), Math.sin((g + h) / 2), ORANGE, 230, L.plaster, K.paint); } } void p; for (const a of [-49, -45]) { rod(near, a, -8.4, D, a, -8.9, D + 4.6, 0.09, WHITE, 5); rod(near, a, -8.9, D + 4.6, a, -9.8, D + 4.9, 0.08, WHITE, 5); rod(near, a, -9.75, D + 4.9, a, -9.75, D + 4, 0.03, DARKS, 3); } }
    for (const a of [22.9, 11.9, 2.2, -6.8, -16.2]) for (const s of [-1, 1]) if (!(a > 11 && a < 13)) bx(near, a - 0.35, a + 0.35, Math.min(s * 6.6, s * 7), Math.max(s * 6.6, s * 7), D, D + 0.5, [104, 108, 104]);      // vents along the passages
    { const c = P(56.4, 2.6, D + 0.2), w = P(66, 9, -0.6); tube(near, c[0], c[1], c[2], w[0], w[1], w[2], 0.09, 0.09, 4, DARKS, 200, 220, K.paint); }                                                                 // her chain, down to the anchor
    // her sides close to: the plates' seams, rust running from the scuppers, portholes aft, the draught marks, a fender along her, the anchor in its place
    const RUST = [112, 62, 40], sideAt = (s, a, y, o) => P(a + lean(a, y), s * (half(a) * (foot(a) + (1 - foot(a)) * Math.max(0, Math.min(1, y / (a >= 40 ? D + FORE : D)))) + o), y);
    for (const s of [-1, 1]) {
        for (let a = -49; a < 30; a += 7.8) q(near, sideAt(s, a, -0.6, 0.012), sideAt(s, a + 0.07, -0.6, 0.012), sideAt(s, a + 0.07, D - 0.45, 0.012), sideAt(s, a, D - 0.45, 0.012), 0, s, 0, [26, 32, 38], 215, L.plaster2);
        q(near, sideAt(s, -54.6, 2.86, 0.014), sideAt(s, AB, 2.86, 0.014), sideAt(s, AB, 2.93, 0.014), sideAt(s, -54.6, 2.93, 0.014), 0, s, 0, [26, 32, 38], 215, L.plaster2);
        for (let k = 0; k < 9; k++) { const a = -50.5 + k * 9.1 + (k * 5 % 3), w = 0.22 + (k * 7 % 4) * 0.08, h = 0.9 + (k * 3 % 5) * 0.42; q(near, sideAt(s, a + w * 0.3, D - 0.45 - h, 0.018), sideAt(s, a + w * 0.6, D - 0.45 - h, 0.018), sideAt(s, a + w, D - 0.42, 0.018), sideAt(s, a, D - 0.42, 0.018), 0, s, 0, RUST, 220, L.plaster2); q(near, sideAt(s, a - 0.05, D - 0.4, 0.02), sideAt(s, a + w + 0.05, D - 0.4, 0.02), sideAt(s, a + w + 0.05, D - 0.24, 0.02), sideAt(s, a - 0.05, D - 0.24, 0.02), 0, s, 0, [22, 24, 26], 200, 0, K.paint); }
        for (let k = 0; k < 9; k++) { const a = -50 + k * 3.4, on = k % 4 === 1, c = [0, 1, 2, 3, 4, 5, 6, 7].map(i => sideAt(s, a + Math.cos(i * 0.7854) * 0.24, 3.45 + Math.sin(i * 0.7854) * 0.24, 0.022)), col = on ? LIT : GLASS, kd = on ? K.light : K.paint; for (const [i, j, m, n] of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) q(near, c[i], c[j], c[m], c[n], 0, s, 0, col, 235, 0, kd); }
        for (let k = 0; k < 7; k++) q(near, sideAt(s, 50.2, 0.3 + k * 0.42, 0.03), sideAt(s, 50.45 - (k % 2) * 0.1, 0.3 + k * 0.42, 0.03), sideAt(s, 50.45 - (k % 2) * 0.1, 0.48 + k * 0.42, 0.03), sideAt(s, 50.2, 0.48 + k * 0.42, 0.03), 0, s, 0, WHITE, 230, 0, K.paint);
        const h = sideAt(s, 47.6, 5.3, 0.06), g = sideAt(s, 47.4, 3.7, 0.16), u = sideAt(s, 46.6, 4.15, 0.12), v = sideAt(s, 48.3, 4.15, 0.12); tube(near, h[0], h[1], h[2], g[0], g[1], g[2], 0.13, 0.15, 6, DARKS, 215, 225, K.paint); tube(near, g[0], g[1], g[2], u[0], u[1], u[2], 0.15, 0.05, 5, DARKS, 215, 225, K.paint); tube(near, g[0], g[1], g[2], v[0], v[1], v[2], 0.15, 0.05, 5, DARKS, 215, 225, K.paint);
        // a door in the bridge block's side, life rings on the rails, bollards, a painted line along the passage
        side(near, -28.4, -27.5, s * (BC + 0.03), D + 0.12, D + 2.05, s, [70, 96, 108], 215); side(near, -28.52, -27.38, s * (BC + 0.02), D + 0.05, D + 2.17, s, DARKS, 210); rod(near, -27.65, s * (BC + 0.03), D + 1.05, -27.65, s * (BC + 0.12), D + 1.05, 0.05, STEEL, 5);
        for (const a of [-14, 24.4]) for (let k = 0; k < 8; k++) { const t = k / 8 * 6.2832, w = (k + 1) / 8 * 6.2832; rod(near, a + Math.cos(t) * 0.31, s * (HW - 0.45), D + 0.72 + Math.sin(t) * 0.31, a + Math.cos(w) * 0.31, s * (HW - 0.45), D + 0.72 + Math.sin(w) * 0.31, 0.055, k % 2 ? ORANGE : WHITE, 4); }
        for (const a of [-53.4, -20.4, 28.4]) for (const o of [0, 0.75]) rod(near, a + o, s * 8.25, D, a + o, s * 8.25, D + 0.5, 0.16, DARKS, 7);
        flat(near, S0 + 1, FS - 0.6, s > 0 ? 7.15 : -7.25, s > 0 ? 7.25 : -7.15, D + 0.012, [198, 176, 92], L.plaster2);
    }
    // the containers lashed down, a coil of rope, a fire box, the hatches between them
    for (const [a, c, n] of BOX) if (n > 1) for (const e of [-1, 1]) { rod(near, a + e * 3.06, c - 1.1, D + 0.05, a + e * 3.06, c + 1.1, D + 2.55, 0.018, STEEL, 3); rod(near, a + e * 3.06, c + 1.1, D + 0.05, a + e * 3.06, c - 1.1, D + 2.55, 0.018, STEEL, 3); }
    for (const [a, c] of [[31.6, 5.6], [-17.6, 4.6]]) for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const t = k / 8 * 6.2832, w = (k + 1) / 8 * 6.2832, g = 0.42 - r * 0.03; rod(near, a + Math.cos(t) * g, c + Math.sin(t) * g, D + 0.08 + r * 0.12, a + Math.cos(w) * g, c + Math.sin(w) * g, D + 0.08 + r * 0.12, 0.06, [176, 150, 104], 4); }
    end(near, B1 + 0.03, -0.55, 0.55, D + 0.1, D + 2.1, 1, [70, 96, 108], 215); end(near, B1 + 0.02, -0.68, 0.68, D + 0.04, D + 2.22, 1, DARKS, 208); bx(near, B1, B1 + 0.28, 1.05, 1.55, D + 0.9, D + 1.7, [176, 44, 36]);
    // the cabin's furniture: a wardrobe, shelves with books, a round table with two chairs, a lamp on the desk, curtains
    bx(near, -44.6, -43.4, -4.35, -3.6, D, D + 2.0, [98, 66, 42], L.shutter); for (let r = 0; r < 3; r++) { const y = D + 0.75 + r * 0.42; bx(near, -49.2, -46.9, -4.38, -4.12, y - 0.04, y, WOOD); for (let k = 0; k < 9; k++) bx(near, -49.1 + k * 0.24, -48.9 + k * 0.24, -4.36, -4.16, y, y + 0.24 + (k * 5 % 3) * 0.03, [[122, 42, 40], [44, 70, 96], [70, 88, 58], [168, 140, 86]][(k + r) % 4]); }
    { const p = P(-47.4, 0.1, D), T1 = [104, 70, 44]; lathe(near, p[0], p[1], p[2], [0.3, 0, 0.07, 0.08, 0.06, 0.68, 0.62, 0.7, 0.62, 0.75, 0, 0.75], 12, T1); for (const e of [-1, 1]) { bx(near, -47.6 + e * 1.0, -47.2 + e * 1.0, -0.12, 0.32, D + 0.4, D + 0.46, T1); bx(near, -47.42 + e * 1.18, -47.38 + e * 1.18, -0.12, 0.32, D + 0.46, D + 0.95, T1); for (const [u, w] of [[-0.18, -0.1], [0.18, -0.1], [-0.18, 0.3], [0.18, 0.3]]) rod(near, -47.4 + e + u, w, D, -47.4 + e + u, w, D + 0.4, 0.022, T1, 4); } }
    { const p = P(-45.0, 3.9, D + 0.86); lathe(near, p[0], p[1], p[2], [0.09, 0, 0.02, 0.03, 0.02, 0.24], 8, [176, 140, 60]); lathe(near, p[0], p[1] + 0.22, p[2], [0.17, 0, 0.09, 0.16], 8, LIT, 0, K.light); }
    for (const s of [-1, 1]) for (const a of [-50, -47.5, -45]) for (const e of [-1, 1]) side(near, a + e * 0.42 - 0.13, a + e * 0.42 + 0.13, s * (CC - 0.16), D + 1.2, D + 2.1, -s, [126, 42, 40], 215);
    // her name on both bows and across the stern, in strokes: AMAL
    const N = { A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.4, 0.78, 0.4]], M: [[0, 0, 0, 1], [0, 1, 0.5, 0.35], [0.5, 0.35, 1, 1], [1, 1, 1, 0]], L: [[0, 1, 0, 0], [0, 0, 0.8, 0]] };
    for (const s of [-1, 1]) [...'AMAL'].forEach((ch, i) => { for (const [u0, v0, u1, v1] of N[ch]) { const V = (u, v) => { const o = i * 1.5 + u * 1.1, a = s < 0 ? 36.8 + (5.6 - o) : 36.8 + o, y = 2.6 + v * 1.25, f = foot(a) + (1 - foot(a)) * y / (D + (a >= 40 ? FORE : 0)); return [a + lean(a, y), s * (half(a) * f + 0.05), y]; }, p = V(u0, v0), r = V(u1, v1); rod(near, p[0], p[1], p[2], r[0], r[1], r[2], 0.085, WHITE, 4); } });
    [...'AMAL'].forEach((ch, i) => { for (const [u0, v0, u1, v1] of N[ch]) rod(near, A0 - 0.05, -2.8 + i * 1.5 + u0 * 1.1, 2.4 + v0 * 1.2, A0 - 0.05, -2.8 + i * 1.5 + u1 * 1.1, 2.4 + v1 * 1.2, 0.08, WHITE, 4); });
    // the rope ladder at the starboard gate, down into the water
    for (const o of [0.35, 1.25]) rod(near, GATE[0] + o, HW + 0.1, -0.9, GATE[0] + o, HW + 0.08, D + 0.1, 0.03, [176, 150, 104], 4); for (let k = 0; k < 17; k++) rod(near, GATE[0] + 0.35, HW + 0.11, -0.7 + k * 0.32, GATE[0] + 1.25, HW + 0.11, -0.7 + k * 0.32, 0.028, WOOD, 4);
    // ---- the rails: posts and two bars, open at the gates; the lamps' masts
    const rail = (pts, y) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, c] = pts[i], [b, d] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b - a, d - c) / 2.2)); for (const h of [0.55, 1.05]) rod(prop, a, c, y + h, b, d, y + h, 0.03, WHITE, 3); for (let k = 0; k <= n; k++) { const t = k / n; rod(prop, a + (b - a) * t, c + (d - c) * t, y, a + (b - a) * t, c + (d - c) * t, y + 1.05, 0.032, WHITE, 3); } } };
    for (const s of [-1, 1]) {
        const e = HW - 0.34, bow = (a) => [a, s * Math.max(0.02, half(a) - 0.33)]; rail([[A0 + 0.34, 0], [A0 + 0.34, s * e], [GATE[0], s * e]], D); rail([[GATE[1], s * e], [AB, s * e], bow(36), bow(40)], D); rail([bow(40), bow(45), bow(49.5), bow(53), bow(55.6), bow(57.3), [57.3, 0]], D + FORE);
        rail([[B1, 0], [B1, s * (BC + 0.05)], [B0, s * (BC + 0.05)]], R); rail([[B0, 0], [B0, s * SC]], R); rail([[F0, 0], [F0, s * 5.6]], D + FORE); rail([[F0, s * 7.2], [F0, s * 8.2]], D + FORE);
        for (const c of [SC, BC]) for (const h of [0.55, 1.05]) rod(prop, S0, s * c, D + h, B0, s * c, R + h, 0.03, WHITE, 3);
    }
    // ---- the lamps: on the bridge's front, the crane, the passages, by the ladder, in the cabin
    const G = [];
    const lamp = (a, c, y, r, k, pool) => { const p = P(a, c, y); G.push(p[0], p[1], p[2]); bx(prop, a - 0.14, a + 0.14, c - 0.14, c + 0.14, y - 0.1, y + 0.08, LIT, 0, K.light); halo(glow, p, 0.9 * k); if (pool) { const f = P(a + pool[0], c + pool[1], D + pool[2]); disc(glow, f, r, k); } };
    lamp(B1 + 0.5, -4, D + 5, 8.5, 1, [4, 0, 0.05]); lamp(B1 + 0.5, 4, D + 5, 8.5, 1, [4, 0, 0.05]); lamp(11.4, -1.2, D + 10.6, 11, 1.1, [-2, 1.2, 0.05]); lamp(14.2, -1.2, D + 10.6, 11, 1.1, [7, 1.2, 0.05]); lamp(F0 - 0.2, 0, D + 4.4, 7, 0.9, [-3.4, 0, 0.05]);
    lamp(C1 + 0.4, 1.6, D + 2.5, 4.6, 0.9, [1, -1.6, 0.05]); lamp(-47.4, 0, D + CH - 0.12, 4.2, 0.8, [0, 0, 0.06]); lamp(H0 + 2.5, 0, R + HH - 0.12, 4.2, 0.7, [0, 0, BRIDGE + 0.05]); lamp(-40.8, -8.4, D + 2.6, 4.8, 0.8, [0, 1, 0.05]); lamp(-40.8, 8.4, D + 2.6, 4.8, 0.8, [0, -1, 0.05]);
    for (const [a, c] of [[-40.8, -8.4], [-40.8, 8.4]]) rod(prop, a, c, D, a, c, D + 2.6, 0.04, WHITE, 4); rod(prop, F0 - 0.2, 0, D + FORE, F0 - 0.2, 0, D + 4.4, 0.05, WHITE, 4);
    return new Float32Array(G);
}
// a lamp's halo (two upright crossed squares) and its pool on the deck, in the format of the city's (world.js stepTile)
function halo(b, p, r) {
    for (let q = 0; q < 2; q++) { const ax = q ? r : 0, az = q ? 0 : r, V = (s, t) => b.v(p[0] + s * ax, p[1] + t * r, p[2] + s * az, 0, 0, 1, s, t, 255, 208, 146, 86, 0, 0, 0, 0), i0 = V(-1, -1), i1 = V(1, -1), i2 = V(1, 1), i3 = V(-1, 1); b.quad(i0, i1, i2, i3); b.quad(i0, i3, i2, i1); }
}
function disc(b, p, r, k) { const V = (s, t) => b.v(p[0] + s * r, p[1], p[2] + t * r, 0, 1, 0, s, t, 255, 200, 134, Math.min(255, 104 * k), 0, 0, 0, 0), i0 = V(-1, -1), i1 = V(-1, 1), i2 = V(1, 1), i3 = V(1, -1); b.quad(i0, i1, i2, i3); }
