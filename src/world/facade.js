// Buildings from lots (DESIGN.md 2.2 / 11b). LOD0: real window openings with depth, frames and glass, shutters,
// balconies with iron railings, mouldings, shop fronts with stone pilasters, signs and awnings, roofs with parapets,
// stair houses, water tanks and satellite dishes. LOD1 (far): one wall per side with windows drawn by the shader.
// Facade coordinates: s along the wall (m), h height (m), d out of the wall (m); UVs are metres / 2 from the building's
// own corner, so they stay small for the TV's 16-bit shaders.
import earcut from 'earcut';
import { rng } from '../engine/math.js';
import { L } from './materials.js';
import { REAL } from './real.js';
import { realLot, realHeight } from './realfront.js';
import { signsOn, hasShop, signOver } from './sheets.js';

// colours (screen gamma, 0..255): whitewash, cream, ochre, pale yellow, sand, pale blue-grey, rose
const WALLS = [[236, 232, 222], [232, 222, 198], [214, 182, 128], [230, 212, 160], [212, 196, 170], [200, 210, 214], [222, 196, 186], [244, 242, 236]];
// the medina (district 0): whitewash, pale blue, cream and a few ochre walls, plastered down to the lane (no stone base)
const MEDINA = [[248, 248, 244], [246, 246, 240], [240, 244, 248], [226, 236, 246], [212, 228, 240], [242, 236, 220], [236, 226, 204], [228, 204, 160]];
const SHUTTERS = [[64, 116, 150], [70, 120, 92], [232, 230, 222], [120, 82, 56], [52, 90, 120]];
const AWNINGS = [[170, 40, 36], [36, 96, 60], [32, 70, 130], [190, 120, 30], [120, 30, 60]];
const SIGNS = [[255, 205, 120], [130, 220, 255], [255, 120, 160], [160, 255, 170], [255, 240, 200]];
const FRAMES = [[236, 234, 228], [92, 64, 44], [40, 44, 48]];
// 0.9.0 (DESIGN.md 2.1): the looks of the studied areas, from street photos (district ids from tools/lib/city-common.mjs):
// 7 Mesnana Golf: new residences, cream / white / pale yellow, a few maroon; 8 Boukhalef / Route de Rabat: residence blocks,
// one colour per block (white, cream, beige, salmon); 9 Résidence Al Manzel 2: one gated residence, one cream for all;
// 10 Malabata's villas: ochre, peach, white behind hedges, terracotta caps; 11 the Free Zone / Gzenaya: sheds in metal
// cladding on a plaster base, roller doors; 12 Dradeb: dense houses in pastels (sky blue, yellow, pink) on tiled bases;
// 13 Iberia: white 1950s apartment buildings
const LOOK = {
    7: [[242, 238, 226], [236, 228, 206], [238, 224, 172], [246, 244, 238], [228, 216, 192], [236, 230, 214], [150, 64, 58]],
    8: [[240, 236, 224], [234, 222, 198], [226, 208, 178], [234, 196, 166], [246, 242, 234]],
    9: [[244, 244, 240]],                                                // (white; red and ochre panels per bay: facade)
    10: [[232, 198, 152], [240, 212, 172], [246, 242, 234], [228, 184, 144], [236, 220, 190]],
    11: [[216, 218, 216], [200, 204, 206], [232, 232, 228], [180, 190, 200], [222, 214, 196]],
    12: [[156, 200, 228], [238, 216, 136], [240, 230, 206], [228, 186, 184], [246, 244, 238], [214, 184, 132], [176, 214, 196]],
    13: [[246, 244, 238], [240, 238, 232], [234, 232, 224], [238, 228, 208]]
};
const BLOCK_COLOUR = { 8: 1, 9: 1 };                     // residences: one colour for the whole block
const FLOOR = 3.1, GROUND = 4.3, PARAPET = 1.0;
// (0.61.0) district 14, a douar (tools/lib/city-common.mjs LOOKS.douar): the Gharb's village houses, as the owner describes his
// (Douar Ouled Yahya: "the buildings are all one floor and very traditional homes"): one floor of rendered block, a low parapet
// round a flat concrete roof, the front often painted (whitewash, ochre, pink, pale green or blue) over a darker band at the foot,
// the sides left grey, a sheet-metal door, small barred windows; the yards' walls (lots of no floor) 2.2 m with a cap
const DOUAR = 14, DH = 3.0, DP = 0.45;
const D_WALLS = [[238, 234, 224], [242, 240, 234], [226, 232, 236], [222, 196, 150], [204, 168, 122], [228, 186, 168], [204, 216, 190], [198, 214, 228], [232, 214, 170]];
const D_BARE = [[178, 176, 170], [168, 164, 156], [190, 184, 172]];
const D_BAND = [[72, 108, 148], [168, 112, 66], [86, 118, 88], [140, 138, 132], [150, 60, 52], [60, 120, 140]];
const D_DOORS = [[42, 96, 150], [46, 116, 84], [150, 44, 40], [60, 62, 66], [200, 196, 186], [30, 120, 160], [120, 70, 40]];

export function buildingHeight(lot) { return lot.d === REAL ? realHeight(lot) : lot.d === DOUAR ? (lot.n ? DH + (lot.n - 1) * 3.0 + DP : 2.2) : GROUND + (lot.n - 1) * FLOOR + PARAPET; }

// one wall quad in facade space: s0..s1 along, h0..h1 up, at depth d (normal = the wall's outward n, or `nx, nz` given)
export function wall(b, F, s0, s1, h0, h1, d, col, ao, layer, kind, rnd, extra, uvMode) {
    const ax = F.ax + F.tx * s0 + F.nx * d, az = F.az + F.tz * s0 + F.nz * d;
    const bx = F.ax + F.tx * s1 + F.nx * d, bz = F.az + F.tz * s1 + F.nz * d;
    let u0, u1, v0, v1;
    if (uvMode === 1) { u0 = 0; u1 = 1; v0 = 0; v1 = 1; } else { u0 = s0 / 2; u1 = s1 / 2; v0 = (h0 - F.base) / 2; v1 = (h1 - F.base) / 2; }
    const i0 = b.v(ax, h0, az, F.nx, 0, F.nz, u0, v0, col[0], col[1], col[2], ao, layer, kind, rnd, extra);
    const i1 = b.v(bx, h0, bz, F.nx, 0, F.nz, u1, v0, col[0], col[1], col[2], ao, layer, kind, rnd, extra);
    const i2 = b.v(bx, h1, bz, F.nx, 0, F.nz, u1, v1, col[0], col[1], col[2], ao, layer, kind, rnd, extra);
    const i3 = b.v(ax, h1, az, F.nx, 0, F.nz, u0, v1, col[0], col[1], col[2], ao, layer, kind, rnd, extra);
    b.quad(i0, i1, i2, i3);
}
// a quad facing along the wall (the sides of a recess or a ledge): from s at depth d0..d1, facing `dir` (+1 = +t)
export function side(b, F, s, h0, h1, d0, d1, dir, col, ao, layer, kind) {
    const nx = F.tx * dir, nz = F.tz * dir;
    const x0 = F.ax + F.tx * s + F.nx * d0, z0 = F.az + F.tz * s + F.nz * d0, x1 = F.ax + F.tx * s + F.nx * d1, z1 = F.az + F.tz * s + F.nz * d1;
    const i0 = b.v(x0, h0, z0, nx, 0, nz, d0 / 2, (h0 - F.base) / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i1 = b.v(x1, h0, z1, nx, 0, nz, d1 / 2, (h0 - F.base) / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i2 = b.v(x1, h1, z1, nx, 0, nz, d1 / 2, (h1 - F.base) / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i3 = b.v(x0, h1, z0, nx, 0, nz, d0 / 2, (h1 - F.base) / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    b.quad(i0, i1, i2, i3);
}
// a horizontal quad (top of a ledge, a sill, a balcony slab) from s0..s1 and depth d0..d1 at height h, facing up or down
export function flat(b, F, s0, s1, d0, d1, h, up, col, ao, layer, kind) {      // (no arrays: it runs for every ledge, sill and slab)
    const ny = up ? 1 : -1, x0 = F.ax + F.tx * s0, z0 = F.az + F.tz * s0, x1 = F.ax + F.tx * s1, z1 = F.az + F.tz * s1;
    const i0 = b.v(x0 + F.nx * d0, h, z0 + F.nz * d0, 0, ny, 0, s0 / 2, d0 / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i1 = b.v(x1 + F.nx * d0, h, z1 + F.nz * d0, 0, ny, 0, s1 / 2, d0 / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i2 = b.v(x1 + F.nx * d1, h, z1 + F.nz * d1, 0, ny, 0, s1 / 2, d1 / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    const i3 = b.v(x0 + F.nx * d1, h, z0 + F.nz * d1, 0, ny, 0, s0 / 2, d1 / 2, col[0], col[1], col[2], ao, layer, kind, 0, 0);
    b.quad(i0, i1, i2, i3);
}
// a ledge (moulding) along the whole facade: front face, top, underside
export function ledge(b, F, s0, s1, h, hgt, out, col, ca, cb) {        // (0.76.0: ca / cb: another street front begins at that end: round the corner; else its end is closed)
    if (ca) s0 -= out; else side(b, F, s0, h, h + hgt, 0, out, -1, col, 215, L.plaster, 0);
    if (cb) s1 += out; else side(b, F, s1, h, h + hgt, 0, out, 1, col, 215, L.plaster, 0);
    wall(b, F, s0, s1, h, h + hgt, out, col, 235, L.plaster, 0, 0, 0);
    flat(b, F, s0, s1, 0, out, h + hgt, true, col, 240, L.plaster, 0);
    flat(b, F, s0, s1, 0, out, h, false, col, 150, L.plaster, 0);
}
// (0.76.0) a wall whose windows the shader draws (shaders.js wallWindows): bays as wide and floors as high as the real ones of facade(), so a
// far wall and its near one agree. code = its shutters' and frames' colours + a seed; ex = floors + 32 street front + 64 shops + 128 stone foot
const WX = 0.006;                                       // (the pieces of one wall lap this far over each other; never past the wall's own ends: a fin on the neighbour's house)
export function winwall(b, F, H, top, n, col, ao, layer, code, ex) {
    const us = 1.75 * Math.max(1, Math.round(F.w / 3.6)) / F.w, y0 = F.base, v0 = (y0 - top - GROUND + FLOOR) / 2, v1 = (H - top - GROUND + FLOOR) / 2, e = Math.min(31, n) + ex;
    const ax = F.ax, az = F.az, bx = F.bx, bz = F.bz, u0 = 0, u1 = F.w * us;
    const i0 = b.v(ax, y0, az, F.nx, 0, F.nz, u0, v0, col[0], col[1], col[2], ao, layer, 7, code, e), i1 = b.v(bx, y0, bz, F.nx, 0, F.nz, u1, v0, col[0], col[1], col[2], ao, layer, 7, code, e);
    const i2 = b.v(bx, H, bz, F.nx, 0, F.nz, u1, v1, col[0], col[1], col[2], ao, layer, 7, code, e), i3 = b.v(ax, H, az, F.nx, 0, F.nz, u0, v1, col[0], col[1], col[2], ao, layer, 7, code, e);
    b.quad(i0, i1, i2, i3);
}
// a wall from h0 to h1 with rectangular openings [s0, s1, hb, ht] recessed by `rec`: the pieces around them + the reveals
export function wallWithOpenings(b, F, s0, s1, h0, h1, ops, rec, col, layer) {
    let s = s0;
    for (const o of ops) {
        if (o[0] > s) wall(b, F, s > s0 ? s - WX : s, o[0], h0, h1 + WX, 0, col, 255, layer, 0, 0, 0);         // (0.76.0: every piece laps 6 mm over the next, same wall, same picture:
        if (o[2] > h0) wall(b, F, o[0] - WX, o[1] + WX, h0, o[2], 0, col, 255, layer, 0, 0, 0);  //  edges cut at different heights leave pinholes of light)
        if (h1 > o[3]) wall(b, F, o[0] - WX, o[1] + WX, o[3], h1 + WX, 0, col, 255, layer, 0, 0, 0);
        // reveals: darker inside (ambient occlusion)
        side(b, F, o[0], o[2], o[3], 0, -rec, 1, col, 170, layer, 0);
        side(b, F, o[1], o[2], o[3], 0, -rec, -1, col, 170, layer, 0);
        flat(b, F, o[0], o[1], -rec, 0, o[3], false, col, 130, layer, 0);
        flat(b, F, o[0], o[1], -rec, 0.06, o[2], true, [238, 236, 230], 220, L.curb, 0);    // a stone sill, a little out
        s = o[1];
    }
    if (s1 > s) wall(b, F, s > s0 ? s - WX : s, s1, h0, h1 + WX, 0, col, 255, layer, 0, 0, 0);
}

// facade frame for polygon edge i: origin, along t, outward n, length w
export function frame(poly, i, base) {
    const n = poly.length / 2, j = (i + 1) % n;
    const ax = poly[i * 2], az = poly[i * 2 + 1], bx = poly[j * 2], bz = poly[j * 2 + 1];
    const w = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / w, tz = (bz - az) / w;
    return { ax, az, bx, bz, tx, tz, nx: tz, nz: -tx, w, base };      // lots are counter-clockwise: outward = (tz, -tx)
}
// (0.76.0) behind a front's corner, 1 cm inside: a narrow strip from the wall F to the next one Q. The front is cut into pieces and its neighbour is
// not, so the edges they share have pinholes; now the wall's own colour shows there, not the sky
export function cornerStrip(b, F, Q, h0, h1, H, stone, base, wc) {
    if (F.nx * Q.tx + F.nz * Q.tz > -0.1) return;              // (an inner corner, or nearly straight)
    const x0 = F.bx - F.tx * 0.04 - F.nx * 0.01, z0 = F.bz - F.tz * 0.04 - F.nz * 0.01, x1 = F.bx + Q.tx * 0.04 - Q.nx * 0.01, z1 = F.bz + Q.tz * 0.04 - Q.nz * 0.01;
    let nx = F.nx + Q.nx, nz = F.nz + Q.nz; const l = Math.sqrt(nx * nx + nz * nz) || 1; nx /= l; nz /= l;
    for (let k = 0; k < 2; k++) {
        const c = k ? wc : stone, a = k ? h1 : h0, e = k ? H : h1, y = k ? L.plaster : base;
        const i0 = b.v(x0, a, z0, nx, 0, nz, 0, 0, c[0], c[1], c[2], 235, y, 0, 0, 0), i1 = b.v(x1, a, z1, nx, 0, nz, 0.03, 0, c[0], c[1], c[2], 235, y, 0, 0, 0);
        const i2 = b.v(x1, e, z1, nx, 0, nz, 0.03, 1, c[0], c[1], c[2], 235, y, 0, 0, 0), i3 = b.v(x0, e, z0, nx, 0, nz, 0, 1, c[0], c[1], c[2], 235, y, 0, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
}

export function buildLot(b, bA, lot, lod) {
    if (lot.mil) return;                                    // (a military base's wall: drawn by src/world/bases.js)
    if (lot.d === REAL) { realLot(b, bA, lot, lod); return; }     // (step 8: a real building of Tangier)
    const R = rng(lot.k + 17);
    const poly = lot.p, nv = poly.length / 2;
    const top = (lot.fy && lot.fy.length ? Math.max.apply(null, lot.fy) : lot.y + 0.75);   // floors start above every street they face
    const H = top + buildingHeight(lot), roofY = H - PARAPET;
    const pick = R(), pal = lot.d === 0 ? MEDINA : LOOK[lot.d] || WALLS;
    const col = pal[Math.floor((BLOCK_COLOUR[lot.d] ? rng(lot.b * 7 + 3)() : pick) * pal.length)];
    const dim = 0.9 + R() * 0.1, wc = [col[0] * dim | 0, col[1] * dim | 0, col[2] * dim | 0];
    const si = Math.floor(R() * SHUTTERS.length), fi = Math.floor(R() * FRAMES.length), shutter = SHUTTERS[si], fcol = FRAMES[fi];
    const fronts = {}; for (let k = 0; k < lot.f.length; k++) fronts[lot.f[k]] = lot.fy ? lot.fy[k] : top;

    if (lot.d === 11) { shed(b, lot, R, poly, top, H, wc, fronts, lod); roof(b, lot, R, poly, H, roofY, wc, lod, true); return; }
    if (lot.d === DOUAR) { douar(b, bA, lot, R, poly, top, lod); return; }
    if (hasShop(lot) && !lot.s) lot.s = 1;                  // (step 9: a real shop is known here)
    const more = Math.max(0, Math.floor((top - lot.y - 0.35) / FLOOR));      // (0.82.0: on a hillside: the floors under the street's own, seen from below)
    for (let i = 0; i < nv; i++) {
        const F = frame(poly, i, lot.y);
        if (F.w < 0.5) continue;
        const front = fronts[i] !== undefined;
        if (lod > 0 || !front) {               // simplified wall: windows drawn by the shader (back and courtyard walls too)
            // (0.76.0: the side walls in the front's own plaster, a little duller; they were a stained grey with black holes)
            const k = front ? 0 : more; if (front && lod > 0) signsOn(lot, F, top);
            winwall(b, F, H, top - k * FLOOR, front || F.w > 5 ? lot.n + k : 0, front ? wc : [wc[0] * 0.93 | 0, wc[1] * 0.92 | 0, wc[2] * 0.9 | 0], 230, L.plaster, si * 3 + fi + 15 * ((lot.k + i) % 17), front ? 32 + (lot.s && F.w > 4 ? 64 : 0) + (lot.d ? 128 : 0) : 0);
            continue;
        }
        facade(b, bA, F, lot, R, top, H, wc, shutter, fcol, fronts[i], fronts[(i + nv - 1) % nv] !== undefined, fronts[(i + 1) % nv] !== undefined, frame(poly, (i + nv - 1) % nv, lot.y), frame(poly, (i + 1) % nv, lot.y));
        if (lot.d === 10) hedge(b, F, fronts[i]);                           // Malabata's villas: behind a clipped hedge
    }
    roof(b, lot, R, poly, H, roofY, wc, lod);
}

function facade(b, bA, F, lot, R, top, H, wc, shutter, fcol, streetY, ca, cb, Fa, Fb) {
    const nb = Math.max(1, Math.round(F.w / 3.6)), bw = F.w / nb;
    const shop = lot.s && F.w > 4;
    // ---- ground floor
    const g0 = lot.y, g1 = top + GROUND;
    const med = lot.d === 0, BASE = med ? L.plaster : L.stone;             // the medina: whitewash to the ground, a little greyer low down
    const stone = med ? [wc[0] * 0.93 | 0, wc[1] * 0.93 | 0, wc[2] * 0.92 | 0] : lot.d === 12 ? [196, 150, 122] : lot.d === 9 ? [172, 172, 170] : [Math.min(255, wc[0] * 0.95 + 20) | 0, Math.min(255, wc[1] * 0.92 + 15) | 0, Math.min(255, wc[2] * 0.85 + 10) | 0];
    wall(b, F, 0, F.w, g0, streetY + 0.05, 0, stone, 200, BASE, 0, 0, 0);       // base below the sidewalk level
    cornerStrip(b, Fa, F, g0, g1, H, stone, BASE, wc); if (!cb) cornerStrip(b, F, Fb, g0, g1, H, stone, BASE, wc);
    if (!ca) side(b, F, 0, streetY, g1, 0, 0.04, -1, stone, 215, BASE, 0);             // (0.76.0) the outer pilasters stand 4 cm out: their ends closed
    if (!cb) side(b, F, F.w, streetY, g1, 0, 0.04, 1, stone, 215, BASE, 0);
    const door = Math.floor(R() * nb);
    for (let k = 0; k < nb; k++) {
        const s0 = k * bw, s1 = s0 + bw, p = 0.38;
        wall(b, F, k || !ca ? s0 : s0 - 0.04, s0 + p, streetY, g1, 0.04, stone, 235, BASE, 0, 0, 0);     // pilasters
        wall(b, F, s1 - p, k < nb - 1 || !cb ? s1 : s1 + 0.04, streetY, g1, 0.04, stone, 235, BASE, 0, 0, 0);
        side(b, F, s0 + p, streetY, g1, 0.04, 0, 1, stone, 200, BASE, 0); side(b, F, s1 - p, streetY, g1, 0.04, 0, -1, stone, 200, BASE, 0);
        const a = s0 + p, c = s1 - p;
        if (shop) {
            const kind = k === door ? 'door' : R() < (lot.d === 2 ? 0.05 : 0.22) ? 'rolling' : 'glass';     // (the Corniche: bars and cafés, open late)
            const gTop = g1 - 1.25, gGlass = Math.min(gTop, streetY + 3.4);    // on a slope the shop window stays a shop window
            if (kind !== 'rolling') wall(b, F, a, c, streetY, streetY + 0.4, 0, stone, 220, BASE, 0, 0, 0);          // stall riser
            if (kind === 'rolling') rolling(b, F, a, c, streetY, gGlass, lot.k + k * 7);
            else wall(b, F, a, c, streetY + (kind === 'door' ? 0.02 : 0.4), gGlass, -0.18, fcol === FRAMES[0] ? [60, 64, 68] : fcol, 255, 0, 1, (80 + R() * 175) | 0, 1, 1);
            const yr = kind === 'rolling' ? streetY : streetY + 0.4;
            side(b, F, a, yr, gGlass, 0, -0.18, 1, stone, 160, BASE, 0); side(b, F, c, yr, gGlass, 0, -0.18, -1, stone, 160, BASE, 0);
            flat(b, F, a, c, -0.18, 0, gGlass, false, stone, 140, BASE, 0);
            if (gTop > gGlass) wall(b, F, a, c, gGlass, gTop, 0, stone, 230, BASE, 0, 0, 0);
            // the sign band (lit at night) and an awning on some shops
            const sc = SIGNS[Math.floor(R() * SIGNS.length)];
            wall(b, F, a, c, gTop - WX, gTop + 0.75 + WX, 0, [24, 26, 30], 255, 0, 2, 0, 0);       // (0.76.0: in the wall itself: 2 cm before it, light came through behind)
            wall(b, F, a + 0.15, c - 0.15, gTop + 0.18, gTop + 0.58, 0.03, sc, 255, 0, 3, 0, 0);
            wall(b, F, a, c, gTop + 0.75, g1, 0, stone, 240, BASE, 0, 0, 0);
            if (R() < (lot.d === 2 ? 0.2 : 0.45) && kind !== 'rolling' && !signOver(F, a, c)) awning(b, F, a - 0.1, c + 0.1, gTop + 0.72, AWNINGS[Math.floor(R() * AWNINGS.length)]);
        } else {
            if (k === door) {
                const hw = Math.min(0.85, (c - a) / 2 - 0.4), dm = (a + c) / 2;
                frontDoor(b, F, dm - hw, dm + hw, streetY + 0.02, lot.k, med);
                wallWithOpenings(b, F, a, c, streetY, g1, [[dm - hw, dm + hw, streetY + 0.02, streetY + 2.7]], 0.3, stone, BASE);
            } else {
                const ww = Math.min(1.3, c - a - 0.5), m = (a + c) / 2;
                const op = [m - ww / 2, m + ww / 2, streetY + 1.1, streetY + 3.0];
                wallWithOpenings(b, F, a, c, streetY, g1, [op], 0.22, stone, BASE);
                windowIn(b, bA, F, op, 0.22, fcol, shutter, R, 0, false);
            }
        }
    }
    ledge(b, F, 0, F.w, g1 - 0.05, 0.28, 0.16, wc, ca, cb);
    // ---- upper floors
    const balconyFloor = R() < 0.65, balconyEvery = R() < 0.5 ? 1 : 2;
    for (let f = 1; f < lot.n; f++) {
        const h0 = g1 + (f - 1) * FLOOR, h1 = h0 + FLOOR;
        const ops = [], wins = [];
        for (let k = 0; k < nb; k++) {
            const m = (k + 0.5) * bw, ww = Math.min(1.35, bw - 1.2);
            const balc = balconyFloor && (k % balconyEvery === 0) && f < lot.n - 0 && bw > 2.6;
            const op = balc ? [m - ww / 2, m + ww / 2, h0 + 0.05, h0 + 2.35] : [m - ww / 2, m + ww / 2, h0 + 0.85, h0 + 2.4];
            ops.push(op); wins.push(balc);
        }
        if (lot.d === 9) for (let k = 0; k < nb; k++) wallWithOpenings(b, F, k * bw, (k + 1) * bw, h0, h1, [ops[k]], 0.24, manzelBay(lot, k, wc), L.plaster);
        else wallWithOpenings(b, F, 0, F.w, h0, h1, ops, 0.24, wc, L.plaster);
        for (let k = 0; k < nb; k++) {
            windowIn(b, bA, F, ops[k], 0.24, fcol, shutter, R, f, wins[k]);
            if (wins[k]) balcony(b, bA, F, ops[k][0] - 0.35, ops[k][1] + 0.35, h0, wc);
        }
        if (f === lot.n - 1 || (f % 3 === 0)) ledge(b, F, 0, F.w, h1 - 0.12, 0.14, 0.1, wc, ca, cb);
    }
    // ---- top: a cornice and the parapet
    const ht = top + GROUND + (lot.n - 1) * FLOOR;
    ledge(b, F, 0, F.w, ht, 0.4, 0.32, wc, ca, cb);
    wall(b, F, 0, F.w, ht + 0.4, H, 0, wc, 245, L.plaster, 0, 0, 0);
}

// (0.76.0) a shop's roll-down shutter: down to the pavement, painted, its roller's box above, a heavy bottom rail with the lock
const ROLL = [[190, 190, 186], [168, 176, 182], [120, 146, 164], [128, 152, 130], [176, 158, 132], [150, 110, 96], [198, 194, 180]];
export function rolling(b, F, a, c, y, top, k) {
    const col = ROLL[(k * 7 >>> 0) % ROLL.length], dk = [col[0] * 0.55 | 0, col[1] * 0.55 | 0, col[2] * 0.55 | 0], m = (a + c) / 2;
    wall(b, F, a, c, y + 0.02, top, -0.12, col, 228, L.rolling, 0, 0, 0);
    wall(b, F, a, c, top - 0.3, top, -0.03, dk, 235, 0, 2, 0, 0); flat(b, F, a, c, -0.12, -0.03, top - 0.3, false, dk, 130, 0, 2);
    wall(b, F, a, c, y + 0.02, y + 0.15, -0.09, dk, 225, 0, 2, 0, 0);
    wall(b, F, m - 0.17, m + 0.17, y + 0.2, y + 0.27, -0.09, [44, 46, 50], 255, 0, 2, 0, 0);
}
// (0.76.0) a house door: two leaves with raised panels in a painted frame, a light over them, a brass handle
const DOORS = [[84, 56, 38], [54, 82, 62], [50, 72, 100], [104, 66, 40], [56, 58, 62], [96, 40, 36]], MDOORS = [[44, 96, 146], [40, 110, 98], [104, 68, 42], [128, 88, 52]];
export function frontDoor(b, F, s0, s1, y, k, med) {
    const P = med ? MDOORS : DOORS, col = P[(k * 5 >>> 0) % P.length], dk = [col[0] * 0.55 | 0, col[1] * 0.55 | 0, col[2] * 0.55 | 0], lt = [Math.min(255, col[0] * 1.18) | 0, Math.min(255, col[1] * 1.18) | 0, Math.min(255, col[2] * 1.18) | 0];
    const m = (s0 + s1) / 2, hl = 2.2, w = (s1 - s0) / 2;
    wall(b, F, s0, s1, y, y + 2.68, -0.3, dk, 215, 0, 2, 0, 0);                                                   // the frame and the gap between the leaves
    for (let q = 0; q < 2; q++) {
        const a = q ? m + 0.012 : s0 + 0.05, c = q ? s1 - 0.05 : m - 0.012;
        wall(b, F, a, c, y + 0.02, y + hl, -0.27, col, 225, 0, 2, 0, 0);
        wall(b, F, a + w * 0.17, c - w * 0.17, y + 0.22, y + 0.95, -0.255, lt, 235, 0, 2, 0, 0); wall(b, F, a + w * 0.17, c - w * 0.17, y + 1.1, y + 2.04, -0.255, lt, 235, 0, 2, 0, 0);
    }
    wall(b, F, s0 + 0.06, s1 - 0.06, y + hl + 0.07, y + 2.62, -0.27, dk, 255, 0, 1, (k * 31) & 255, 0, 1);        // the light above
    wall(b, F, m + 0.05, m + 0.11, y + 0.98, y + 1.14, -0.24, [196, 158, 84], 255, 0, 2, 0, 0);
}
// glass in its frame (the frame is drawn by the glass shader from uv 0..1), and shutters: open on the wall, half-closed or closed
// (0.80.0) the shutters' surface: the planks' texture is brown itself, so painted ones (white, grey, blue, green) are ribbed like louvres
export const shutLayer = (c) => c[0] > c[2] * 1.3 ? L.shutter : L.rolling;
export function windowIn(b, bA, F, op, rec, fcol, shutter, R, floor, french) {
    const state = R(), SL = shutLayer(shutter);
    wall(b, F, op[0], op[1], op[2], op[3], -rec + 0.02, fcol, 255, 0, 1, (R() * 255) | 0, 0, 1);
    if (state < 0.5) {                     // open shutters folded on the wall
        const hw = (op[1] - op[0]) / 2;
        wall(b, F, op[0] - hw, op[0], op[2], op[3], 0.03, shutter, 235, SL, 0, 0, 0);
        wall(b, F, op[1], op[1] + hw, op[2], op[3], 0.03, shutter, 235, SL, 0, 0, 0);
    } else if (state < 0.68) {             // closed against the sun
        wall(b, F, op[0], op[1], op[2], op[3], -rec + 0.06, shutter, 225, SL, 0, 0, 0);
    } else if (state < 0.8) {              // one closed, one open
        const hw = (op[1] - op[0]) / 2;
        wall(b, F, op[0], op[0] + hw, op[2], op[3], -rec + 0.06, shutter, 225, SL, 0, 0, 0);
        wall(b, F, op[1], op[1] + hw, op[2], op[3], 0.03, shutter, 235, SL, 0, 0, 0);
    }
}
// a balcony: the slab (top, front, under) and iron railings on three sides (cut-outs)
export function balcony(b, bA, F, s0, s1, h, wc) {
    const d = 0.85, t = 0.16;
    flat(b, F, s0, s1, 0, d, h + 0.02, true, [210, 206, 198], 230, L.curb, 0);
    flat(b, F, s0, s1, 0, d, h - t, false, wc, 140, L.plaster, 0);
    wall(b, F, s0, s1, h - t, h + 0.02, d, wc, 220, L.plaster, 0, 0, 0);
    side(b, F, s0, h - t, h + 0.02, 0, d, -1, wc, 200, L.plaster, 0); side(b, F, s1, h - t, h + 0.02, 0, d, 1, wc, 200, L.plaster, 0);
    const iron = [34, 36, 38];
    if (!bA) return;
    wall(bA, F, s0, s1, h + 0.02, h + 1.05, d - 0.03, iron, 255, 0, 6, 0, 1, 1);
    // side railings: as walls of a frame turned 90 degrees
    const G = { ax: F.ax + F.tx * s0, az: F.az + F.tz * s0, tx: F.nx, tz: F.nz, nx: -F.tx, nz: -F.tz, w: d, base: F.base };
    wall(bA, G, 0, d - 0.03, h + 0.02, h + 1.05, 0.02, iron, 255, 0, 6, 0, 1, 1);
    const G2 = { ax: F.ax + F.tx * s1, az: F.az + F.tz * s1, tx: F.nx, tz: F.nz, nx: F.tx, nz: F.tz, w: d, base: F.base };
    wall(bA, G2, 0, d - 0.03, h + 0.02, h + 1.05, 0.02, iron, 255, 0, 6, 0, 1, 1);
}
// a striped awning: a sloped sheet out from the wall and a hanging valance
export function awning(b, F, s0, s1, h, col) {
    const out = 1.35, drop = 0.55;
    const p = (s, d) => [F.ax + F.tx * s + F.nx * d, F.az + F.tz * s + F.nz * d];
    const a = p(s0, 0.02), c = p(s1, 0.02), e = p(s1, out), g = p(s0, out);
    const ny = out / Math.hypot(out, drop), nh = drop / Math.hypot(out, drop);
    const nx = F.nx * nh, nz = F.nz * nh;
    const i0 = b.v(a[0], h, a[1], nx, ny, nz, s0, 0, col[0], col[1], col[2], 255, 0, 4, 0, 0);
    const i1 = b.v(c[0], h, c[1], nx, ny, nz, s1, 0, col[0], col[1], col[2], 255, 0, 4, 0, 0);
    const i2 = b.v(e[0], h - drop, e[1], nx, ny, nz, s1, 1, col[0], col[1], col[2], 255, 0, 4, 0, 0);
    const i3 = b.v(g[0], h - drop, g[1], nx, ny, nz, s0, 1, col[0], col[1], col[2], 255, 0, 4, 0, 0);
    b.two = true; b.quad(i0, i1, i2, i3);                               // (0.75.0: seen from under it too)
    wall(b, F, s0, s1, h - drop - 0.28, h - drop, out, col, 230, 0, 4, 0, 0, 0); b.two = false;
    const j = b.n - 4; for (let k = 0; k < 4; k++) b.f[(j + k) * 8 + 4] = (k === 0 || k === 3 ? s0 : s1);   // stripes continue on the valance
}

// (0.83.0) the terraces: whitewash, bare cement, red tiles, a few in dark felt (they were all dark: black slabs from a hillside or the air;
// the reason: the sun's shadow map draws the simple houses, whose roof lies at the parapet's top, over the real one: 9 = DEPTH_VS lowers it)
const ROOFS = [[L.plaster, [214, 210, 200]], [L.plaster, [156, 152, 145]], [L.plaster, [180, 174, 163]], [L.plaster, [172, 112, 84]], [L.plaster, [142, 138, 131]], [L.plaster, [196, 187, 170]], [L.plaster, [166, 161, 153]],
    [L.plaster, [164, 118, 92]], [L.plaster, [206, 201, 191]], [L.plaster, [134, 131, 124]], [L.plaster, [172, 166, 154]], [L.roof, [196, 192, 184]]];
export function roof(b, lot, R, poly, H, roofY, wc, lod, bare) {
    const nv = poly.length / 2;
    const tri = earcut(poly, null, 2);
    const Q = ROOFS[lot.d === 11 ? 11 : Math.abs(Math.round(poly[0] * 7) + Math.round(poly[1] * 13)) % ROOFS.length], rc = Q[1], mat = Q[0];
    const base = b.n;
    for (let i = 0; i < nv; i++) {
        const x = poly[i * 2], z = poly[i * 2 + 1];
        b.v(x, lod > 0 ? H : roofY, z, 0, 1, 0, (x - poly[0]) / 3, (z - poly[1]) / 3, rc[0], rc[1], rc[2], 230, mat, 0, 0, lod > 0 ? 9 : 0);
    }
    for (let i = 0; i < tri.length; i += 3) b.tri(base + tri[i], base + tri[i + 2], base + tri[i + 1]);
    if (lod > 0) return;
    // parapet: inner faces and the cap
    for (let i = 0; i < nv; i++) {
        const F = frame(poly, i, lot.y);
        if (F.w < 0.4) continue;
        const I = { ax: F.ax, az: F.az, tx: F.tx, tz: F.tz, nx: -F.nx, nz: -F.nz, w: F.w, base: F.base };
        wall(b, I, 0, F.w, roofY, H, 0.25, wc, 190, L.plaster, 0, 0, 0);
        flat(b, F, 0, F.w, -0.25, 0.02, H, true, lot.d === 10 ? [176, 90, 62] : [220, 216, 206], 235, L.curb, 0);
    }
    if (bare) return;
    // on the roof: a stair house, a water tank, satellite dishes
    let cx = 0, cz = 0; for (let i = 0; i < nv; i++) { cx += poly[i * 2]; cz += poly[i * 2 + 1]; } cx /= nv; cz /= nv;
    if (R() < 0.7) box(b, cx - 1.3 + R() * 1.5, roofY, cz - 1.2 + R() * 1.5, 2.6, 2.5, 2.4, wc, L.plaster);
    if (R() < 0.6) tank(b, cx + 2 * (R() - 0.5), roofY, cz + 2 * (R() - 0.5));
    const dishes = Math.floor(R() * 4);
    for (let k = 0; k < dishes; k++) dish(b, cx + 4 * (R() - 0.5), roofY, cz + 4 * (R() - 0.5), R() * 6.28);
}
function box(b, x, y, z, w, h, d, col, layer) {
    const F = [[x, z, 1, 0, 0, -1, w], [x + w, z, 0, 1, 1, 0, d], [x + w, z + d, -1, 0, 0, 1, w], [x, z + d, 0, -1, -1, 0, d]];
    for (const f of F) {
        const i0 = b.v(f[0], y, f[1], f[4], 0, f[5], 0, 0, col[0], col[1], col[2], 200, layer, 0, 0, 0);
        const i1 = b.v(f[0] + f[2] * f[6], y, f[1] + f[3] * f[6], f[4], 0, f[5], f[6] / 2, 0, col[0], col[1], col[2], 200, layer, 0, 0, 0);
        const i2 = b.v(f[0] + f[2] * f[6], y + h, f[1] + f[3] * f[6], f[4], 0, f[5], f[6] / 2, h / 2, col[0], col[1], col[2], 245, layer, 0, 0, 0);
        const i3 = b.v(f[0], y + h, f[1], f[4], 0, f[5], 0, h / 2, col[0], col[1], col[2], 245, layer, 0, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
    const t0 = b.v(x, y + h, z, 0, 1, 0, 0, 0, 200, 196, 188, 240, L.roof, 0, 0, 0), t1 = b.v(x + w, y + h, z, 0, 1, 0, w / 3, 0, 200, 196, 188, 240, L.roof, 0, 0, 0);
    const t2 = b.v(x + w, y + h, z + d, 0, 1, 0, w / 3, d / 3, 200, 196, 188, 240, L.roof, 0, 0, 0), t3 = b.v(x, y + h, z + d, 0, 1, 0, 0, d / 3, 200, 196, 188, 240, L.roof, 0, 0, 0);
    b.quad(t0, t3, t2, t1);
}
function tank(b, x, y, z) {             // a water tank on legs (a cylinder, 10 sides)
    const r = 0.6, h = 1.3, y0 = y + 0.5, n = 10, c = [150, 156, 160];
    for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832;
        const x0 = Math.cos(a0), z0 = Math.sin(a0), x1 = Math.cos(a1), z1 = Math.sin(a1);
        const i0 = b.v(x + x0 * r, y0, z + z0 * r, x0, 0, z0, 0, 0, c[0], c[1], c[2], 210, 0, 2, 0, 0), i1 = b.v(x + x1 * r, y0, z + z1 * r, x1, 0, z1, 0, 0, c[0], c[1], c[2], 210, 0, 2, 0, 0);
        const i2 = b.v(x + x1 * r, y0 + h, z + z1 * r, x1, 0, z1, 0, 0, c[0], c[1], c[2], 250, 0, 2, 0, 0), i3 = b.v(x + x0 * r, y0 + h, z + z0 * r, x0, 0, z0, 0, 0, c[0], c[1], c[2], 250, 0, 2, 0, 0);
        b.quad(i0, i1, i2, i3);
        const ct = b.v(x, y0 + h + 0.12, z, 0, 1, 0, 0, 0, c[0], c[1], c[2], 255, 0, 2, 0, 0);
        b.tri(i3, i2, ct);
    }
    for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
        const i0 = b.v(x + dx, y, z + dz, 1, 0, 0, 0, 0, 60, 60, 60, 160, 0, 2, 0, 0), i1 = b.v(x + dx + 0.06, y, z + dz, 1, 0, 0, 0, 0, 60, 60, 60, 160, 0, 2, 0, 0);
        const i2 = b.v(x + dx + 0.06, y0, z + dz, 1, 0, 0, 0, 0, 60, 60, 60, 200, 0, 2, 0, 0), i3 = b.v(x + dx, y0, z + dz, 1, 0, 0, 0, 0, 60, 60, 60, 200, 0, 2, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
}
function dish(b, x, y, z, a) {          // a satellite dish: a tilted disc on a short pole
    const n = 10, r = 0.45, cx = x, cy = y + 0.9, cz = z, dx = Math.cos(a), dz = Math.sin(a);
    const nx = dx * 0.7, ny = 0.7, nz = dz * 0.7;
    const ux = -dz, uz = dx, vx = -dx * 0.7, vy = 0.7, vz = -dz * 0.7;
    const c0 = b.v(cx + nx * 0.08, cy + ny * 0.08, cz + nz * 0.08, nx, ny, nz, 0, 0, 226, 226, 222, 255, 0, 2, 0, 0);
    let prev = -1, first = -1;
    for (let i = 0; i <= n; i++) {
        const t = i / n * 6.2832, cs = Math.cos(t) * r, sn = Math.sin(t) * r;
        const id = b.v(cx + ux * cs + vx * sn, cy + vy * sn, cz + uz * cs + vz * sn, nx, ny, nz, 0, 0, 226, 226, 222, 235, 0, 2, 0, 0);
        if (prev >= 0) b.tri(c0, prev, id); else first = id;
        prev = id;
    }
    const p0 = b.v(x, y, z, 1, 0, 0, 0, 0, 70, 70, 70, 180, 0, 2, 0, 0), p1 = b.v(x + 0.05, y, z, 1, 0, 0, 0, 0, 70, 70, 70, 180, 0, 2, 0, 0);
    const p2 = b.v(x + 0.05, cy, z, 1, 0, 0, 0, 0, 70, 70, 70, 200, 0, 2, 0, 0), p3 = b.v(x, cy, z, 1, 0, 0, 0, 0, 70, 70, 70, 200, 0, 2, 0, 0);
    b.quad(p0, p1, p2, p3);
}

// ---- 0.9.0: a shed (the Free Zone, Gzenaya): a plaster base, metal cladding above, roller doors every ~20 m on the street
// sides, a strip of high windows; far away one plain wall per side. Far fewer triangles than a facade.
function shed(b, lot, R, poly, top, H, wc, fronts, lod) {
    const nv = poly.length / 2, clad = [wc[0] * 0.92 | 0, wc[1] * 0.93 | 0, wc[2] * 0.95 | 0], base = [wc[0] * 0.8 | 0, wc[1] * 0.8 | 0, wc[2] * 0.78 | 0];
    for (let i = 0; i < nv; i++) {
        const F = frame(poly, i, lot.y);
        if (F.w < 0.5) continue;
        const front = fronts[i] !== undefined, y0 = lot.y, yb = (front ? fronts[i] : top) + 1.2;
        if (lod > 0) { wall(b, F, 0, F.w, y0, H, 0, clad, 225, L.rolling, 0, 0, 0); continue; }
        wall(b, F, 0, F.w, y0, yb, 0, base, 215, L.plaster, 0, 0, 0);
        if (!front || F.w < 9) { wall(b, F, 0, F.w, yb, H, 0, clad, 230, L.rolling, 0, 0, 0); continue; }
        const sy = front ? fronts[i] : top, nd = Math.max(1, Math.floor(F.w / 20)), dw = 4.2, dh = Math.min(4.6, H - sy - 1.6);
        let s = 0;
        for (let k = 0; k < nd; k++) {
            const m = (k + 0.5) * F.w / nd, a = m - dw / 2, c = m + dw / 2;
            wall(b, F, s, a, yb, H, 0, clad, 230, L.rolling, 0, 0, 0);
            wall(b, F, a, c, sy + dh, H, 0, clad, 230, L.rolling, 0, 0, 0);
            wall(b, F, a, c, sy, sy + dh, -0.25, [150, 154, 158], 220, L.rolling, 0, 0, 0);          // the roller door, set in
            side(b, F, a, sy, sy + dh, 0, -0.25, 1, base, 160, L.plaster, 0); side(b, F, c, sy, sy + dh, 0, -0.25, -1, base, 160, L.plaster, 0);
            s = c;
        }
        wall(b, F, s, F.w, yb, H, 0, clad, 230, L.rolling, 0, 0, 0);
        if (H - sy > 7) wall(b, F, 1, F.w - 1, H - 2.2, H - 1.4, 0.02, [60, 70, 80], 255, 0, 1, (R() * 255) | 0, 0, 1);   // high windows
    }
}
// ---- 0.9.0: a clipped hedge in front of a villa's ground floor (Malabata): one face and its top
function hedge(b, F, y) {
    wall(b, F, 0.2, F.w - 0.2, y, y + 1.8, 0.75, [62, 92, 52], 200, L.grass, 0, 0, 0);
    flat(b, F, 0.2, F.w - 0.2, 0, 0.75, y + 1.8, true, [74, 108, 60], 230, L.grass, 0);
}

// ---- 0.9.0: Résidence Al Manzel 2 (the owner's picture): white blocks, the bays in deep red or ochre panels up the floors
const MZ_RED = [154, 36, 44], MZ_OCHRE = [196, 146, 56];
function manzelBay(lot, k, wc) { const q = (k + lot.k) % 5; return q === 1 || q === 3 ? MZ_RED : q === 4 && k % 2 === 0 ? MZ_OCHRE : wc; }

// ---- 0.61.0: a douar's house (district 14), or the wall of its yard (no floor). Its front: the side by the street if it faces
// one, else its longest; a door there and a barred window or two; the others plain, a window on the long ones.
function douar(b, bA, lot, R, poly, top, lod) {
    const nv = poly.length / 2, y0 = lot.y, H = top + buildingHeight(lot), roofY = H - DP;
    const painted = R() < 0.85, face = D_WALLS[Math.floor(R() * D_WALLS.length)], bare = D_BARE[Math.floor(R() * D_BARE.length)];
    const band = D_BAND[Math.floor(R() * D_BAND.length)], bandH = R() < 0.6 ? 0.7 + R() * 0.5 : 0, door = D_DOORS[Math.floor(R() * D_DOORS.length)];
    if (!lot.n) {                                                   // a yard's wall: plain, both faces and a cap
        const c = R() < 0.5 ? face : bare;
        for (let i = 0; i < nv; i++) { const F = frame(poly, i, y0); if (F.w < 0.05) continue; wall(b, F, 0, F.w, y0, H, 0, c, 225, L.plaster2, 0, 0, 0); }
        roof(b, lot, R, poly, H, H, c, 1);
        return;
    }
    let fi = lot.f.length ? lot.f[0] : -1, best = 0;
    if (fi < 0) for (let i = 0; i < nv; i++) { const F = frame(poly, i, y0); if (F.w > best) { best = F.w; fi = i; } }
    for (let i = 0; i < nv; i++) {
        const F = frame(poly, i, y0);
        if (F.w < 0.3) continue;
        const front = i === fi, col = front && painted ? face : painted && R() < 0.7 ? face : bare;
        if (lod > 0 || F.w < 2.2) { wall(b, F, 0, F.w, y0, H, 0, col, front ? 235 : 215, L.plaster2, 0, 0, 0); continue; }
        // openings: the door on the front (a sheet-metal door, set in), small windows with iron bars
        const ops = [], wins = [];
        if (front) { const dw = 1.0 + R() * 0.3, m = F.w * (0.25 + R() * 0.5); ops.push([Math.max(0.4, m - dw / 2), Math.min(F.w - 0.4, m + dw / 2), top + 0.02, top + 2.15]); }
        const nw = F.w < 4 ? (front ? 0 : R() < 0.4 ? 1 : 0) : Math.min(3, Math.floor(F.w / (front ? 3.6 : 5)));
        for (let k = 0; k < nw; k++) {
            const m = (k + 0.5) * F.w / nw, ww = 0.7 + R() * 0.3, op = [m - ww / 2, m + ww / 2, top + 1.15, top + 2.05];
            if (ops.some(o => op[0] < o[1] + 0.4 && op[1] > o[0] - 0.4) || op[0] < 0.3 || op[1] > F.w - 0.3) continue;
            ops.push(op); wins.push(op);
        }
        ops.sort((a, c) => a[0] - c[0]);
        if (bandH && (front || col === face)) {                                       // the painted band at the foot
            const hb = top + bandH;
            wallWithOpenings(b, F, 0, F.w, y0, hb, ops.filter(o => o[2] < hb).map(o => [o[0], o[1], o[2], Math.min(o[3], hb)]), 0.16, band, L.plaster);
            wallWithOpenings(b, F, 0, F.w, hb, H, ops.filter(o => o[3] > hb).map(o => [o[0], o[1], Math.max(o[2], hb), o[3]]), 0.16, col, L.plaster);
        } else wallWithOpenings(b, F, 0, F.w, y0, H, ops, 0.16, col, L.plaster);
        for (const o of ops) {
            if (wins.indexOf(o) < 0) { wall(b, F, o[0], o[1], o[2], o[3], -0.14, door, 230, 0, 2, 0, 0); continue; }      // the door
            wall(b, F, o[0], o[1], o[2], o[3], -0.14, [52, 58, 62], 255, 0, 1, (R() * 255) | 0, 0, 1);                 // glass
            if (bA) wall(bA, F, o[0], o[1], o[2], o[3], 0.02, [34, 36, 38], 255, 0, 6, 0, 1, 1);                       // its bars
        }
    }
    // the flat roof: grey concrete inside a low parapet; rods sticking up at the corners (a floor to come), a dish on many
    roof(b, lot, R, poly, H, roofY, bare, lod, true);
    if (lod > 0) return;
    let cx = 0, cz = 0; for (let i = 0; i < nv; i++) { cx += poly[i * 2]; cz += poly[i * 2 + 1]; } cx /= nv; cz /= nv;
    if (R() < 0.45) for (let i = 0; i < nv && i < 6; i++) {
        const x = poly[i * 2] + (cx - poly[i * 2]) * 0.06, z = poly[i * 2 + 1] + (cz - poly[i * 2 + 1]) * 0.06;
        box(b, x - 0.03, H, z - 0.03, 0.06, 0.7 + R() * 0.5, 0.06, [96, 64, 48], L.plaster);
    }
    if (R() < 0.6) dish(b, cx + 2 * (R() - 0.5), roofY, cz + 2 * (R() - 0.5), R() * 6.28);
    if (R() < 0.15) tank(b, cx + 2 * (R() - 0.5), roofY, cz + 2 * (R() - 0.5));
}
