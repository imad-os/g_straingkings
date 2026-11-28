// Builds the whole city in 256 m tiles from our copy of the roads (data/taxi, OpenStreetMap ODbL via g_taxi), with the
// same rules as the look test (tools/build-area.mjs), per tile:
//  - asphalt (the union of every street's width), sidewalks, curbs, block floors; ground cut into 16 m cells (small UVs)
//  - city blocks -> street-facing lots, heights by district (DESIGN.md 2.1 / 2.2), smoothed inside each block
//  - props: street lamps, palms (main avenues), parked cars
// and for the whole city: the skyline (one hull per block, for tiles not loaded), the terrain, the roads (people, cars).
// Coordinates: the game's frame (origin Boulevard Pasteur, like assets/area/pasteur.json). Tile files are binary,
// positions in centimetres from the tile's centre (int16).
//   node tools/build-city.mjs [--workers 4]      -> assets/city/  (~3 min on 4 cores)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import C from 'clipper-lib';
import earcut from 'earcut';

const OUT = 'assets/city', T = 256, M = 300;           // tile size, margin of roads / blocks around a tile (m): blocks up to ~600 m
const ORIGIN = [2560, -1740];                            // Boulevard Pasteur (the look test's frame)
const S = 100;                                           // Clipper: centimetres
const PAVE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3 };
const CELL = 16;

// ---------------------------------------------------------------- data shared by the main thread and the workers
const city = JSON.parse(fs.readFileSync('data/taxi/city.json', 'utf8'));
const netF = new Float32Array(fs.readFileSync('data/taxi/net.bin').buffer.slice(0));
const gb = fs.readFileSync('data/taxi/ground.bin');
const gh = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + 20));
const GR = { x0: gh[0], z0: gh[1], c: gh[2], nx: gh[3] | 0, nz: gh[4] | 0, h: new Int16Array(gb.buffer.slice(gb.byteOffset + 20, gb.byteOffset + 20 + (gh[3] | 0) * (gh[4] | 0) * 2)) };
function groundAbs(x, z) {
    const fx = (x - GR.x0) / GR.c, fz = (z - GR.z0) / GR.c;
    const i = Math.max(0, Math.min(GR.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(GR.nz - 2, Math.floor(fz)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
    const g = (ii, jj) => GR.h[jj * GR.nx + ii] / 10;
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
const Y0 = Math.round(groundAbs(ORIGIN[0], ORIGIN[1]));
const nameOf = i => { const n = city.names[i]; return Array.isArray(n) ? n[0] : (n || ''); };
const BOX = city.box, NX = Math.ceil((BOX.x1 - BOX.x0) / T), NZ = Math.ceil((BOX.z1 - BOX.z0) / T);
// every road in the game's frame
const ROADS = city.edges.map(e => {
    const [id, off, n, ja, jb, hw, cls, one, ra, lim, nm] = e;
    const pts = [];
    for (let k = 0; k < n; k++) pts.push([netF[(off + k) * 3] - ORIGIN[0], netF[(off + k) * 3 + 1] - Y0, netF[(off + k) * 3 + 2] - ORIGIN[1]]);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    return { id, pts, hw, cls, one, ra, nm, name: nameOf(nm), ja, jb, x0, z0, x1, z1 };
});
const JUNCS = city.junctions.map(J => ({ x: J[0] - ORIGIN[0], z: J[1] - ORIGIN[1], y: J[3] - Y0, r: J[2] }));

// ---------------------------------------------------------------- districts (DESIGN.md 2.1): nearest named area
// base floors, min, max, shop chance; anchors added where OSM has no name for the place
const DIST = {
    medina: { base: 3, min: 2, max: 4, shops: 0.5 }, centre: { base: 8, min: 5, max: 14, shops: 0.9 }, corniche: { base: 9, min: 5, max: 16, shops: 0.6 },
    marshan: { base: 2, min: 1, max: 3, shops: 0.05 }, south: { base: 4, min: 3, max: 6, shops: 0.5 }, west: { base: 6, min: 4, max: 11, shops: 0.4 },
    mghogha: { base: 3, min: 2, max: 5, shops: 0.15 }
};
const DIST_IDS = Object.keys(DIST);
const BY_NAME = {
    'Tanger-Medina': 'medina', 'Oued Aherdan': 'medina', 'Kasbah': 'medina', 'Jnan Kaptan': 'medina', 'Bni Idder': 'medina', 'Dar Barroud': 'medina',
    'Iberia': 'centre', 'Marchan': 'marshan', 'Parc Marchan': 'marshan', 'Sidi Amar': 'marshan',
    'Bni Makada': 'south', 'Casabarata': 'south', 'Moulay Ismaïl': 'south', 'Charf-Souani': 'south', 'Jirari': 'south', 'Beni Ouriaghel': 'south',
    'Dradeb': 'west', 'Val Fleuri': 'west', 'Moujahidine': 'west', 'Mesnana': 'west', 'Marstarkhouch': 'west',
    'Charf-Mghogha': 'mghogha', 'Tanger el Balia': 'mghogha'
};
const ANCHORS = city.areas.map(a => ({ x: a[0] - ORIGIN[0], z: a[1] - ORIGIN[1], d: BY_NAME[nameOf(a[2])] || 'south', w: a[3] }))
    .concat([{ x: 0, z: 0, d: 'centre', w: 1.6 }, { x: 600, z: 250, d: 'centre', w: 1.1 }, { x: 1300, z: 500, d: 'corniche', w: 1.2 }, { x: 2600, z: 900, d: 'corniche', w: 1.2 }]);
function districtAt(x, z) {
    let best = 1e18, d = 'south';
    for (const a of ANCHORS) { const q = ((a.x - x) ** 2 + (a.z - z) ** 2) / (a.w * a.w); if (q < best) { best = q; d = a.d; } }
    return d;
}

// ---------------------------------------------------------------- a working frame around (cx, cz): roads, heights, polygons
function frame(cx, cz, x0, z0, x1, z1) {
    const roads = [];
    for (const r of ROADS) {
        if (r.x1 < x0 || r.x0 > x1 || r.z1 < z0 || r.z0 > z1) continue;
        roads.push({ ...r, pts: r.pts.map(p => [p[0] - cx, p[1], p[2] - cz]) });
    }
    const junctions = {};
    for (const r of roads) for (const j of [r.ja, r.jb]) if (!junctions[j]) { const J = JUNCS[j]; junctions[j] = { x: J.x - cx, z: J.z - cz, y: J.y, r: J.r }; }
    const JL = Object.values(junctions);
    const SG = new Map(), SC = 24;
    for (const r of roads) for (const p of r.pts) { const k = Math.floor(p[0] / SC) + ',' + Math.floor(p[2] / SC); if (!SG.has(k)) SG.set(k, []); SG.get(k).push(p); }
    function roadY(x, z) {                       // the street surface's height near (x, z); off the streets, the terrain
        for (const J of JL) if ((J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + 1) ** 2) return J.y;
        let best = 1e9, y = null;
        const ci = Math.floor(x / SC), cj = Math.floor(z / SC);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
            const l = SG.get((ci + a) + ',' + (cj + b)); if (!l) continue;
            for (const p of l) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; y = p[1]; } }
        }
        return y == null ? groundAbs(x + cx + ORIGIN[0], z + cz + ORIGIN[1]) - Y0 : y;
    }
    function streetNear(x, z) {
        let best = 1e9, r0 = null;
        for (const r of roads) for (let i = 0; i < r.pts.length; i += 2) { const d = (r.pts[i][0] - x) ** 2 + (r.pts[i][2] - z) ** 2; if (d < best) { best = d; r0 = r; } }
        return r0 ? { cls: r0.cls, nm: r0.nm, name: r0.name } : { cls: 5, nm: 0, name: '' };
    }
    return { roads, JL, roadY, streetNear };
}
const P = (pts) => pts.map(p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }));
const U = (p) => p.map(q => [q.X / S, q.Y / S]);
function offsetOpen(paths, delta) { const co = new C.ClipperOffset(2, 0.25 * S); for (const p of paths) co.AddPath(P(p), C.JoinType.jtRound, C.EndType.etOpenRound); const out = new C.Paths(); co.Execute(out, delta * S); return out; }
function offsetClosed(paths, delta) { const co = new C.ClipperOffset(2, 0.25 * S); co.AddPaths(paths, C.JoinType.jtMiter, C.EndType.etClosedPolygon); const out = new C.Paths(); co.Execute(out, delta * S); return out; }
function clip(type, a, b) { const c = new C.Clipper(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true); const out = new C.Paths(); c.Execute(type, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return out; }
function tree(type, a, b) { const c = new C.Clipper(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true); const t = new C.PolyTree(); c.Execute(type, t, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return t; }
const union = (a) => clip(C.ClipType.ctUnion, a, []);
const area = (p) => Math.abs(C.Clipper.Area(p)) / (S * S);
const box = (x0, z0, x1, z1) => P([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const signedArea = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const distToSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
function simplify(pts, tol) {
    if (pts.length < 5) return pts;
    function rdp(a, b, out) { let best = -1, bi = -1; for (let i = a + 1; i < b; i++) { const d = distToSeg(pts[i], pts[a], pts[b % pts.length]); if (d > best) { best = d; bi = i; } } if (best > tol) { rdp(a, bi, out); rdp(bi, b, out); } else out.push(pts[a]); }
    let far = 0, fd = -1; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
    const out = []; rdp(0, far, out); rdp(far, pts.length, out); return out;
}
function streetParts(roads, JL) {
    const asphaltParts = [], paveParts = [];
    for (const r of roads) {
        const line = r.pts.map(p => [p[0], p[2]]);
        for (const x of offsetOpen([line], r.hw)) asphaltParts.push(x);
        for (const x of offsetOpen([line], r.hw + PAVE[r.cls])) paveParts.push(x);
    }
    for (const J of JL) {
        if (J.r <= 4) continue;
        const n = 24, ring = [];
        for (let i = 0; i < n; i++) ring.push([J.x + Math.cos(i / n * 6.2832) * J.r, J.z + Math.sin(i / n * 6.2832) * J.r]);
        asphaltParts.push(P(ring));
    }
    return { asphaltParts, paveParts };
}

// ---------------------------------------------------------------- one city block -> street-facing lots (game frame)
// The block (from the whole city's streets) is split along its sides into lots 7-19 m wide and one building deep; heights
// by district, smoothed along the block (DESIGN.md 2.2). Deterministic per block.
function buildBlock(id, rings) {                    // rings: [outer, ...holes] as [[x, z], ...] in the game frame
    let seed = (id * 2654435761 + 97) >>> 0 || 1;
    const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of rings[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const F = frame(cx, cz, x0 - 60, z0 - 60, x1 + 60, z1 + 60);
    const local = rings.map(r => r.map(p => [p[0] - cx, p[1] - cz]));
    const Bk = local.map(P), outline = local[0];
    const sides = simplify(outline, 1.2);
    let bx = 0, bz = 0; for (const p of outline) { bx += p[0]; bz += p[1]; } bx /= outline.length; bz /= outline.length;
    const dname = districtAt(bx + cx, bz + cz), D = DIST[dname], di = DIST_IDS.indexOf(dname);
    const ccw = signedArea(outline) > 0;
    const depth = (dname === 'marshan' ? 10 : dname === 'medina' ? 9 : 13) + rnd() * 4;
    const ring = clip(C.ClipType.ctDifference, Bk, offsetClosed(Bk, -depth));
    const onOutline = (p) => { for (const o of local) for (let i = 0; i < o.length; i++) if (distToSeg(p, o[i], o[(i + 1) % o.length]) < 0.35) return true; return false; };
    let taken = [];
    const mine = [];
    for (let i = 0; i < sides.length; i++) {
        const a = sides[i], b = sides[(i + 1) % sides.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
        const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
        const nx = ccw ? -dz : dz, nz = ccw ? dx : -dx;
        const k = Math.max(1, Math.round(len / ((dname === 'medina' ? 7 : 11) + rnd() * 8)));
        for (let s = 0; s < k; s++) {
            const t0 = s / k, t1 = (s + 1) / k;
            const p0 = [a[0] + dx * len * t0, a[1] + dz * len * t0], p1 = [a[0] + dx * len * t1, a[1] + dz * len * t1];
            const dd = depth + 6;
            const wedge = P([p0, p1, [p1[0] + nx * dd, p1[1] + nz * dd], [p0[0] + nx * dd, p0[1] + nz * dd]]);
            let lot = clip(C.ClipType.ctIntersection, [wedge], ring);
            if (taken.length) lot = clip(C.ClipType.ctDifference, lot, taken);
            for (const piece of lot) if (area(piece) >= 22) { mine.push(piece); taken.push(piece); }
        }
        if (taken.length > 24) taken = union(taken);
    }
    taken = union(taken);
    for (const rest of clip(C.ClipType.ctDifference, ring, taken)) if (area(rest) >= 40 && area(rest) < 1500) mine.push(rest);
    const lots = [];
    for (const piece of mine) {
        const poly = simplify(U(C.Clipper.CleanPolygon(piece, 0.05 * S)), 0.25);
        if (poly.length < 3 || poly.length > 40) continue;
        let px0 = 1e9, pz0 = 1e9, px1 = -1e9, pz1 = -1e9;
        for (const p of poly) { px0 = Math.min(px0, p[0]); px1 = Math.max(px1, p[0]); pz0 = Math.min(pz0, p[1]); pz1 = Math.max(pz1, p[1]); }
        if (px1 - px0 > 70 || pz1 - pz0 > 70) continue;                 // leftover slivers along long sides are not buildings
        if (signedArea(poly) < 0) poly.reverse();
        const fronts = [];
        let lx = 0, lz = 0; for (const p of poly) { lx += p[0]; lz += p[1]; } lx /= poly.length; lz /= poly.length;
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2 && onOutline(a) && onOutline(b)) fronts.push(i); }
        if (fronts.length > 16) fronts.length = 16;
        const st = F.streetNear(lx, lz);
        const fy = fronts.map(i => { const a = poly[i], b = poly[(i + 1) % poly.length]; let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.roadY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return m; });
        let floors = D.base + (st.cls <= 2 ? 2 : st.cls === 3 ? 1 : 0) + (fronts.length > 1 ? 1 : 0) + Math.floor(rnd() * 5) - 2;
        if (dname === 'centre' && st.cls <= 2 && rnd() < 0.06) floors += 6 + Math.floor(rnd() * 8);       // a few towers on the avenues
        let y0 = 1e9; for (const p of poly) y0 = Math.min(y0, F.roadY(p[0], p[1]));
        const shop = fronts.length > 0 && rnd() < D.shops * (st.cls <= 3 ? 1.2 : 0.7) ? 1 : 0;
        lots.push({ poly: poly.map(p => [p[0] + cx, p[1] + cz]), cx: lx + cx, cz: lz + cz, fronts, fy, floors, y0: y0 - 0.6, shop, cls: st.cls, nm: st.nm, dist: di,
            seed: Math.floor(rnd() * 1e6), block: id, max: dname === 'centre' ? 24 : D.max, min: D.min });
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < lots.length; i++) if (lots[i].floors < 15) lots[i].floors = Math.max(lots[i - 1].floors - 3, Math.min(lots[i - 1].floors + 3, lots[i].floors));
    let fsum = 0, ymin = 1e9;
    for (const l of lots) { l.floors = Math.max(l.min, Math.min(l.max, l.floors)); fsum += l.floors; ymin = Math.min(ymin, l.y0); }
    // the skyline seen from far: the block's outline, simple (8 m, at most 48 corners), its roof cut into triangles here
    let tol = 8, hp = simplify(outline, tol);
    while (hp.length > 48 && tol < 64) hp = simplify(outline, tol *= 2);
    let hull = null;
    if (lots.length && hp.length >= 3 && hp.length <= 48) {
        const flat = []; for (const q of hp) flat.push(q[0], q[1]);
        const tri = earcut(flat);
        if (tri.length) hull = { p: hp.map(p => [p[0] + cx, p[1] + cz]), tri, h: (fsum / lots.length) * 3.1 + 2.4, y: ymin, d: di };
    }
    return { lots, hull };
}

// ---------------------------------------------------------------- one tile: ground, curbs, props (the lots come from the blocks)
function buildTile(ti, tj, lotPolys) {
    let seed = (ti * 7919 + tj * 104729 + 12345) >>> 0 || 1;
    const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
    const TX0 = BOX.x0 + ti * T - ORIGIN[0], TZ0 = BOX.z0 + tj * T - ORIGIN[1];
    const CX = TX0 + T / 2, CZ = TZ0 + T / 2, H = T / 2, MG = 70;
    const F = frame(CX, CZ, TX0 - MG, TZ0 - MG, TX0 + T + MG, TZ0 + T + MG);
    if (!F.roads.length) return null;
    const { roads, JL, roadY } = F;
    const inTile = (x, z) => Math.abs(x) < H && Math.abs(z) < H;
    const TILE = [box(-H, -H, H, H)];
    const { asphaltParts, paveParts } = streetParts(roads, JL);
    const asphaltAll = union(asphaltParts), streets = union(paveParts);
    const asphalt = clip(C.ClipType.ctIntersection, asphaltAll, TILE);
    const sidewalk = clip(C.ClipType.ctIntersection, clip(C.ClipType.ctDifference, streets, asphaltAll), TILE);
    const yard = clip(C.ClipType.ctDifference, TILE, streets);            // block floors (under the buildings it does not show)
    function cellMesh(paths, yOf, tile, CELL) {
        const pos = [], uv = [], idx = [];
        for (let cz = -H / CELL; cz < H / CELL; cz++) for (let cx = -H / CELL; cx < H / CELL; cx++) {
            const X0 = cx * CELL, Z0 = cz * CELL;
            const t = tree(C.ClipType.ctIntersection, paths, [box(X0, Z0, X0 + CELL, Z0 + CELL)]);
            const outers = [];
            (function walk(node) { for (const ch of node.Childs()) { if (!ch.IsHole()) outers.push(ch); walk(ch); } })(t);
            for (const o of outers) {
                const rings = [U(o.Contour())].concat(o.Childs().filter(h => h.IsHole()).map(h => U(h.Contour())));
                const flat = [], holes = [];
                for (let r = 0; r < rings.length; r++) { if (r) holes.push(flat.length / 2); for (const p of rings[r]) flat.push(p[0], p[1]); }
                const tri = earcut(flat, holes, 2), base = pos.length / 3;
                for (let i = 0; i < flat.length; i += 2) { const x = flat[i], z = flat[i + 1]; pos.push(x, yOf(x, z), z); uv.push((x - X0) / tile, (z - Z0) / tile); }
                for (let i = 0; i < tri.length; i += 3) idx.push(base + tri[i], base + tri[i + 2], base + tri[i + 1]);
            }
        }
        return { pos, uv, idx };
    }
    const mAsphalt = cellMesh(asphalt, (x, z) => roadY(x, z), 6, 16);
    const mSidewalk = cellMesh(sidewalk, (x, z) => roadY(x, z) + 0.15, 2, 16);
    const mYard = cellMesh(yard, (x, z) => roadY(x, z) + 0.15, 8, 32);
    const curbs = [];
    for (const p of asphalt) {
        const q = U(p);
        for (let i = 0; i < q.length; i++) {
            const a = q[i], b = q[(i + 1) % q.length];
            if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
            if (Math.abs(a[0]) > H - 0.05 && Math.abs(b[0]) > H - 0.05 && Math.sign(a[0]) === Math.sign(b[0])) continue;   // the tile's own edge
            if (Math.abs(a[1]) > H - 0.05 && Math.abs(b[1]) > H - 0.05 && Math.sign(a[1]) === Math.sign(b[1])) continue;
            curbs.push(a[0], roadY(a[0], a[1]), a[1], b[0], roadY(b[0], b[1]), b[1]);
        }
    }
    const lamps = [], palms = [], parked = [], trees = [];
    const isFree = (list, x, z, d) => !list.some(p => (p[0] - x) ** 2 + (p[2] - z) ** 2 < d * d);
    // what makes sense: nothing stands on a street's asphalt (any street, junction plazas too) or in a building
    const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
    function onAsphalt(x, z, m, except) {
        for (const J of JL) if (J.r > 4 && (J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + m) ** 2) return true;
        for (const r of roads) {
            if (r === except) continue;
            const p = r.pts;
            for (let i = 1; i < p.length; i++) if (segDist(x, z, p[i - 1][0], p[i - 1][2], p[i][0], p[i][2]) < r.hw + m) return true;
        }
        return false;
    }
    const LP = (lotPolys || []).map(f => { const q = []; for (let i = 0; i < f.length; i += 2) q.push([f[i] - CX, f[i + 1] - CZ]); return q; });
    function lotDist(x, z) {                          // distance to the nearest building (0 inside one)
        let best = 99;
        for (const q of LP) {
            let inside = false;
            for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
                if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
                best = Math.min(best, segDist(x, z, q[j][0], q[j][1], q[i][0], q[i][1]));
            }
            if (inside) return 0;
        }
        return best;
    }
    const along = (r, step, fn) => {
        let acc = step * 0.5;
        for (let i = 1; i < r.pts.length; i++) {
            const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.01) continue;
            const dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
            while (acc <= l) { fn(a[0] + dx * acc, a[1] + (b[1] - a[1]) * acc / l, a[2] + dz * acc, dx, dz); acc += step; }
            acc -= l;
        }
    };
    const nearJunction = (x, z, m) => { for (const J of JL) if ((J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + m) ** 2) return true; return false; };
    for (const r of roads) {
        const avenue = r.cls <= 2 && !r.ra && /avenue|boulevard|place|corniche|mohammed vi/i.test(r.name);
        if (r.cls <= 3) along(r, 26, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + 0.6, px = x - dz * o * s, pz = z + dx * o * s;
                if (inTile(px, pz) && !nearJunction(px, pz, 3) && isFree(lamps, px, pz, 12) && !onAsphalt(px, pz, 0.3) && lotDist(px, pz) > 0.5) lamps.push([px, y + 0.15, pz, dz * s, -dx * s]);
            }
        });
        if (avenue) along(r, 13, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + 1.4, px = x - dz * o * s, pz = z + dx * o * s;
                if (inTile(px, pz) && !nearJunction(px, pz, 4) && isFree(lamps, px, pz, 4) && isFree(palms, px, pz, 9) && !onAsphalt(px, pz, 0.9) && lotDist(px, pz) > 1.2) palms.push([px, y + 0.15, pz, rnd() * 6.28]);
            }
        });
        if (r.cls >= 2 && !r.ra) along(r, 6.2, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                if (rnd() < 0.62) continue;
                const o = r.hw - 1.15, px = x - dz * o * s, pz = z + dx * o * s;
                if (r.hw < 4.6 && s < 0 && r.one) continue;
                if (!inTile(px, pz) || nearJunction(px, pz, 9) || !isFree(parked, px, pz, 5.6)) continue;
                // the whole car (both ends) clear of every other street and of buildings
                if (onAsphalt(px + dx * 2.2, pz + dz * 2.2, 0.4, r) || onAsphalt(px - dx * 2.2, pz - dz * 2.2, 0.4, r) || lotDist(px, pz) < 1.2) continue;
                parked.push([px, y, pz, Math.atan2(dx * s, dz * s)]);
            }
        });
    }
    // street trees: ordinary streets with a pavement (not the medina's lanes, few in the industrial zone), every 11-16 m,
    // where the pavement is free; the crown is no wider than the room before the building
    for (const r of roads) {
        if (r.cls < 2 || r.cls > 5 || r.ra || /avenue|boulevard|place|corniche|mohammed vi/i.test(r.name)) continue;
        const pave = PAVE[r.cls];
        along(r, 11 + rnd() * 5, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + pave * 0.55, px = x - dz * o * s, pz = z + dx * o * s;
                if (!inTile(px, pz)) continue;
                const d = districtAt(px + CX, pz + CZ);
                if (d === 'medina' || (d === 'mghogha' && rnd() < 0.7) || rnd() < (d === 'marshan' ? 0.2 : 0.4)) continue;
                if (nearJunction(px, pz, 6) || !isFree(lamps, px, pz, 3.5) || !isFree(palms, px, pz, 6) || !isFree(trees, px, pz, 9)) continue;
                if (onAsphalt(px, pz, 1.0)) continue;
                const room = lotDist(px, pz); if (room < 1.6) continue;
                trees.push([px, y + 0.15, pz, Math.floor(rnd() * 255), Math.min(2.8, room + 0.7)]);
            }
        });
    }
    return { ti, tj, cx: CX, cz: CZ, mAsphalt, mSidewalk, mYard, curbs, lamps, palms, parked, trees };
}

// ---------------------------------------------------------------- binary writer
class W {
    constructor() { this.b = Buffer.alloc(1 << 16); this.o = 0; }
    need(n) { if (this.o + n > this.b.length) { const nb = Buffer.alloc(Math.max(this.b.length * 2, this.o + n)); this.b.copy(nb, 0, 0, this.o); this.b = nb; } }
    u8(v) { this.need(1); this.b.writeUInt8(v & 255, this.o); this.o += 1; }
    i8(v) { this.need(1); this.b.writeInt8(Math.max(-127, Math.min(127, Math.round(v))), this.o); this.o += 1; }
    u16(v) { this.need(2); this.b.writeUInt16LE(v, this.o); this.o += 2; }
    i16(v) { this.need(2); const r = Math.round(v); if (r < -32768 || r > 32767) throw new Error('i16 overflow ' + v + ' in ' + W.ctx); this.b.writeInt16LE(r, this.o); this.o += 2; }
    u32(v) { this.need(4); this.b.writeUInt32LE(v >>> 0, this.o); this.o += 4; }
    f32(v) { this.need(4); this.b.writeFloatLE(v, this.o); this.o += 4; }
    done() { return this.b.subarray(0, this.o); }
}
const cm = (v) => v * 100;
function writeTile(t, lots) {
    const w = new W();
    w.u32(0x31544B53); w.u16(t.ti); w.u16(t.tj); w.f32(t.cx); w.f32(t.cz);
    for (const m of [t.mAsphalt, t.mSidewalk, t.mYard]) {
        W.ctx = 'ground ' + t.ti + '_' + t.tj;
        const nv = m.pos.length / 3; if (nv > 65535) throw new Error('mesh too big');
        w.u32(nv); w.u32(m.idx.length);
        for (let i = 0; i < nv; i++) { w.i16(cm(m.pos[i * 3])); w.i16(cm(m.pos[i * 3 + 1])); w.i16(cm(m.pos[i * 3 + 2])); w.u16(Math.round(m.uv[i * 2] * 4096)); w.u16(Math.round(m.uv[i * 2 + 1] * 4096)); }
        for (const i of m.idx) w.u16(i);
    }
    W.ctx = 'curbs ' + t.ti + '_' + t.tj; w.u32(t.curbs.length / 6); for (const v of t.curbs) w.i16(cm(v));
    w.u32(lots.length);
    for (const l of lots) {
        W.ctx = 'tile ' + t.ti + '_' + t.tj + ' lot of block ' + l.block + ' centre ' + l.cx.toFixed(0) + ',' + l.cz.toFixed(0) + ' y0 ' + l.y0.toFixed(1) + ' fy ' + l.fy.map(v => v.toFixed(1)).join('/') + ' pts ' + l.poly.length;
        w.u8(l.poly.length); w.u8(l.fronts.length);
        for (const p of l.poly) { w.i16(cm(p[0] - t.cx)); w.i16(cm(p[1] - t.cz)); }
        for (let k = 0; k < l.fronts.length; k++) { w.u8(l.fronts[k]); w.i16(cm(l.fy[k])); }
        w.u8(l.floors); w.i16(cm(l.y0)); w.u8(l.shop | (l.cls << 1) | (l.dist << 4)); w.u32(l.seed); w.u16(l.block); w.u16(l.nm);
    }
    W.ctx = 'props ' + t.ti + '_' + t.tj; w.u32(t.lamps.length); for (const p of t.lamps) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.i8(p[3] * 127); w.i8(p[4] * 127); }
    w.u32(t.palms.length); for (const p of t.palms) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.u8(p[3] * 40); }
    w.u32(t.parked.length); for (const p of t.parked) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.i16(p[3] * 1000); }
    w.u32(t.trees.length); for (const p of t.trees) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.u8(p[3]); w.u8(Math.round(p[4] * 10)); }
    return w.done();
}
const tileOf = (x, z) => [Math.floor((x + ORIGIN[0] - BOX.x0) / T), Math.floor((z + ORIGIN[1] - BOX.z0) / T)];
const emptyTile = (ti, tj) => ({ ti, tj, cx: BOX.x0 + ti * T - ORIGIN[0] + T / 2, cz: BOX.z0 + tj * T - ORIGIN[1] + T / 2, mAsphalt: { pos: [], uv: [], idx: [] },
    mSidewalk: { pos: [], uv: [], idx: [] }, mYard: { pos: [], uv: [], idx: [] }, curbs: [], lamps: [], palms: [], parked: [], trees: [] });

// ---------------------------------------------------------------- workers: blocks, then tiles
if (!isMainThread) {
    parentPort.on('message', (job) => {
        if (job === 'exit') process.exit(0);
        try {
            if (job.type === 'block') parentPort.postMessage({ job, ...buildBlock(job.id, job.rings) });
            else parentPort.postMessage({ job: { type: job.type, ti: job.ti, tj: job.tj }, tile: buildTile(job.ti, job.tj, job.lots) });
        } catch (e) { parentPort.postMessage({ job, err: String(e.stack || e) }); }
    });
} else {
    const args = process.argv.slice(2);
    const NW = args.includes('--workers') ? +args[args.indexOf('--workers') + 1] : Math.max(1, os.cpus().length);
    const t0 = Date.now();
    const pool = (jobs, onDone) => new Promise((resolve) => {
        let next = 0, alive = 0, done = 0;
        if (!jobs.length) return resolve();
        for (let k = 0; k < Math.min(NW, jobs.length); k++) {
            const w = new Worker(new URL(import.meta.url)); alive++;
            const feed = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else w.postMessage('exit'); };
            w.on('message', (m) => { if (m.err) console.log('FAILED', JSON.stringify(m.job).slice(0, 80), m.err.split('\n').slice(0, 3).join(' | ')); else onDone(m); if (++done % 100 === 0) console.log('  ' + done + '/' + jobs.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); feed(); });
            w.on('exit', () => { if (--alive === 0) resolve(); });
            feed();
        }
    });
    // 1. the city's blocks: what the streets (with their sidewalks) leave in the city's box
    const { paveParts } = streetParts(ROADS, JUNCS);
    const streets = union(paveParts);
    const B0 = [box(BOX.x0 - ORIGIN[0], BOX.z0 - ORIGIN[1], BOX.x1 - ORIGIN[0], BOX.z1 - ORIGIN[1])];
    const bt = tree(C.ClipType.ctDifference, B0, streets);
    const blockJobs = [];
    (function walk(n) { for (const ch of n.Childs()) { if (!ch.IsHole() && area(ch.Contour()) >= 60) blockJobs.push({ type: 'block', id: blockJobs.length, a: area(ch.Contour()), rings: [U(ch.Contour())].concat(ch.Childs().filter(h => h.IsHole()).map(h => U(h.Contour()))) }); walk(ch); } })(bt);
    blockJobs.sort((a, b) => b.a - a.a);
    console.log('blocks', blockJobs.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s, workers', NW, 'origin', ORIGIN, 'Y0', Y0);
    const lotsBy = new Map(), hulls = [];
    let nlots = 0;
    await pool(blockJobs, (m) => {
        for (const l of m.lots) { const k = tileOf(l.cx, l.cz).join('_'); if (!lotsBy.has(k)) lotsBy.set(k, []); lotsBy.get(k).push(l); nlots++; }
        if (m.hull) hulls.push(m.hull);
    });
    console.log('lots', nlots, 'hulls', hulls.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    // 2. tiles: ground, curbs, props; with their lots
    const has = new Uint8Array(NX * NZ);
    for (const r of ROADS) for (const p of r.pts) {
        const [i, j] = tileOf(p[0], p[2]);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < NX && jj < NZ) has[jj * NX + ii] = 1; }
    }
    for (const k of lotsBy.keys()) { const [i, j] = k.split('_').map(Number); if (i >= 0 && j >= 0 && i < NX && j < NZ) has[j * NX + i] = 1; }
    const tileJobs = [];
    const lotsNear = (i, j) => { const out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of lotsBy.get((i + a) + '_' + (j + b)) || []) out.push(l.poly.flat()); return out; };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (has[j * NX + i]) tileJobs.push({ type: 'tile', ti: i, tj: j, lots: lotsNear(i, j) });
    fs.rmSync(path.join(OUT, 't'), { recursive: true, force: true });
    fs.mkdirSync(path.join(OUT, 't'), { recursive: true });
    const tiles = [];
    let bytes = 0, tris = 0;
    await pool(tileJobs, (m) => {
        const key = m.job.ti + '_' + m.job.tj, lots = lotsBy.get(key) || [];
        const t = m.tile || (lots.length ? emptyTile(m.job.ti, m.job.tj) : null);
        if (!t) return;
        const bin = writeTile(t, lots);
        fs.writeFileSync(path.join(OUT, 't', key + '.bin'), bin);
        tiles.push([t.ti, t.tj, bin.length]); bytes += bin.length; tris += (t.mAsphalt.idx.length + t.mSidewalk.idx.length + t.mYard.idx.length) / 3;
    });
    console.log('tiles', tiles.length, (bytes / 1048576).toFixed(1) + ' MB', tris + ' ground triangles', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    // 3. the skyline (one hull per block), the terrain (40 m), the roads (people, traffic), the index
    const fw = new W(); fw.u32(hulls.length);
    for (const h of hulls) {
        const [ti, tj] = tileOf(h.p[0][0], h.p[0][1]);
        fw.u16(Math.max(0, ti)); fw.u16(Math.max(0, tj)); fw.u8(h.p.length); fw.u8(Math.min(255, Math.round(h.h))); fw.i16(Math.round(h.y * 10)); fw.u8(h.d);
        for (const q of h.p) { fw.f32(q[0]); fw.f32(q[1]); }
        fw.u8(h.tri.length / 3); for (const i of h.tri) fw.u8(i);                 // the roof's triangles
    }
    fs.writeFileSync(path.join(OUT, 'far.bin'), fw.done());
    const TG = 40, tx0 = BOX.x0 - 800, tz0 = BOX.z0 - 800, tnx = Math.ceil((BOX.x1 - BOX.x0 + 1600) / TG) + 1, tnz = Math.ceil((BOX.z1 - BOX.z0 + 1600) / TG) + 1;
    const tw = new W(); tw.f32(tx0 - ORIGIN[0]); tw.f32(tz0 - ORIGIN[1]); tw.f32(TG); tw.u16(tnx); tw.u16(tnz);
    for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) tw.i16(Math.round((groundAbs(tx0 + i * TG, tz0 + j * TG) - Y0) * 10));
    fs.writeFileSync(path.join(OUT, 'terrain.bin'), tw.done());
    const rw = new W(); rw.u32(ROADS.length);
    for (const r of ROADS) { rw.u16(r.pts.length); rw.u8(r.cls); rw.u8(Math.round(r.hw * 10)); rw.u8((r.one ? 1 : 0) | (r.ra ? 2 : 0)); rw.u16(r.nm); for (const p of r.pts) { rw.f32(p[0]); rw.f32(p[1]); rw.f32(p[2]); } }
    fs.writeFileSync(path.join(OUT, 'roads.bin'), rw.done());
    fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({
        v: 1, license: 'Streets: (c) OpenStreetMap contributors, ODbL 1.0 (through imad-os/g_taxi). Heights: AWS Terrain Tiles.',
        origin: [ORIGIN[0], Y0, ORIGIN[1]], seaY: +(1.4 - Y0).toFixed(2), T, box: [BOX.x0 - ORIGIN[0], BOX.z0 - ORIGIN[1], NX, NZ], districts: DIST_IDS,
        tiles: tiles.sort((a, b) => a[1] - b[1] || a[0] - b[0]), names: city.names.map(n => Array.isArray(n) ? n : [n || '', '']),
        // places to go to (menu): Boulevard Pasteur, then the named areas west to east [name, Arabic name, x, z]
        places: [['Boulevard Pasteur', 'شارع باستور', 0, 0]].concat(city.areas.map(a => { const n = city.names[a[2]]; return [Array.isArray(n) ? n[0] : n, Array.isArray(n) ? n[1] : '', a[0] - ORIGIN[0], a[1] - ORIGIN[1]]; }).sort((a, b) => a[2] - b[2]))
    }));
    console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + ' s', 'far', (fs.statSync(path.join(OUT, 'far.bin')).size / 1024).toFixed(0) + ' KB',
        'terrain', (fs.statSync(path.join(OUT, 'terrain.bin')).size / 1024).toFixed(0) + ' KB', 'roads', (fs.statSync(path.join(OUT, 'roads.bin')).size / 1024).toFixed(0) + ' KB');
}
