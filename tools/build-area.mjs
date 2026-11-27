// Builds one area of Tangier for the game from our copy of the roads (data/taxi, OpenStreetMap ODbL via g_taxi):
//  - asphalt (the union of every street's width), sidewalks around it, curbs, crossings
//  - city blocks = what the streets leave, split into street-facing lots (perimeter blocks with courtyards)
//  - building heights by the district rules (DESIGN.md 2.2), smoothed inside each block
//  - props: street lamps, palms, parked-car slots, café terraces
//  - beyond the area: the far city (simple hulls), the terrain and the sea, for the view over the bay
// Ground meshes are cut into 16 m cells so texture coordinates stay small (16-bit shaders on TVs, DESIGN.md 19).
//   node tools/build-area.mjs [name]     -> assets/area/<name>.json
import fs from 'node:fs';
import C from 'clipper-lib';
import earcut from 'earcut';

const AREAS = {
    pasteur: { cx: 2560, cz: -1740, half: 380, district: 'centre', far: 1100 }   // Boulevard Pasteur - Place de France
};
const NAME = process.argv[2] || 'pasteur';
const A = AREAS[NAME];
const S = 100;                       // Clipper works in integers: centimetres
const PAVE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3 };   // sidewalk width by road class (m)
const CELL = 16;                     // ground cells (m)
const DEPTH = [13, 17];              // building depth range (m) in the centre
let seed = 1234567;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };

// ---------------------------------------------------------------- the road network (our copy of g_taxi's)
const city = JSON.parse(fs.readFileSync('data/taxi/city.json', 'utf8'));
const netF = new Float32Array(fs.readFileSync('data/taxi/net.bin').buffer.slice(0));
const gb = fs.readFileSync('data/taxi/ground.bin');
const gh = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + 20));
const G = { x0: gh[0], z0: gh[1], c: gh[2], nx: gh[3] | 0, nz: gh[4] | 0, h: new Int16Array(gb.buffer.slice(gb.byteOffset + 20, gb.byteOffset + 20 + (gh[3] | 0) * (gh[4] | 0) * 2)) };
function groundAbs(x, z) {
    const fx = (x - G.x0) / G.c, fz = (z - G.z0) / G.c;
    const i = Math.max(0, Math.min(G.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(G.nz - 2, Math.floor(fz)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
    const g = (ii, jj) => G.h[jj * G.nx + ii] / 10;
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
const name = i => { const n = city.names[i]; return Array.isArray(n) ? n[0] : (n || ''); };
const Y0 = Math.round(groundAbs(A.cx, A.cz));
const L = (x, z) => [x - A.cx, z - A.cz];                     // world -> area frame (x east, z south)
const inBox = (x, z, m = 0) => Math.abs(x) < A.half + m && Math.abs(z) < A.half + m;

const roads = [];
for (const e of city.edges) {
    const [id, off, n, ja, jb, hw, cls, one, ra, lim, nm, br] = e;
    const pts = [];
    let near = false;
    for (let k = 0; k < n; k++) {
        const [x, z] = L(netF[(off + k) * 3], netF[(off + k) * 3 + 2]);
        pts.push([x, netF[(off + k) * 3 + 1] - Y0, z]);
        if (inBox(x, z, 40)) near = true;
    }
    if (near) roads.push({ id, pts, hw, cls, one, ra, name: name(nm), ja, jb });
}
const junctions = {};
// g_taxi's junctions are [x, z, plaza radius, height]
for (const r of roads) for (const j of [r.ja, r.jb]) if (!junctions[j]) { const J = city.junctions[j]; const [x, z] = L(J[0], J[1]); junctions[j] = { x, z, y: J[3] - Y0, r: J[2] }; }
console.log(NAME, 'origin', A.cx, Y0, A.cz, 'roads', roads.length, 'junctions', Object.keys(junctions).length);

// height of the street surface near (x, z): the nearest road sample (junction plazas use the junction's height)
const SG = new Map(), SC = 24;
for (const r of roads) for (const p of r.pts) { const k = Math.floor(p[0] / SC) + ',' + Math.floor(p[2] / SC); if (!SG.has(k)) SG.set(k, []); SG.get(k).push(p); }
function roadY(x, z) {
    let best = 1e9, y = null;
    const ci = Math.floor(x / SC), cj = Math.floor(z / SC);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const l = SG.get((ci + a) + ',' + (cj + b)); if (!l) continue;
        for (const p of l) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; y = p[1]; } }
    }
    for (const k in junctions) { const J = junctions[k]; if ((J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + 1) ** 2) return J.y; }
    return y == null ? groundAbs(x + A.cx, z + A.cz) - Y0 : y;
}

// ---------------------------------------------------------------- polygons (Clipper)
const P = (pts) => pts.map(p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }));
const U = (path) => path.map(q => [q.X / S, q.Y / S]);
function offsetOpen(paths, delta) {          // paths: [[x,z],...] open polylines, round ends
    const co = new C.ClipperOffset(2, 0.25 * S);
    for (const p of paths) co.AddPath(P(p), C.JoinType.jtRound, C.EndType.etOpenRound);
    const out = new C.Paths(); co.Execute(out, delta * S); return out;
}
function offsetClosed(paths, delta) {
    const co = new C.ClipperOffset(2, 0.25 * S);
    co.AddPaths(paths, C.JoinType.jtMiter, C.EndType.etClosedPolygon);
    const out = new C.Paths(); co.Execute(out, delta * S); return out;
}
function clip(type, a, b) {
    const c = new C.Clipper(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true);
    const out = new C.Paths(); c.Execute(type, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return out;
}
function tree(type, a, b) {
    const c = new C.Clipper(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true);
    const t = new C.PolyTree(); c.Execute(type, t, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return t;
}
const union = (a) => clip(C.ClipType.ctUnion, a, []);
const area = (path) => Math.abs(C.Clipper.Area(path)) / (S * S);
const box = (x0, z0, x1, z1) => P([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const H = A.half;
const AREA_BOX = [box(-H, -H, H, H)];

// a road's own centre line, plus a round plaza at each junction
const asphaltParts = [], paveParts = [];
for (const r of roads) {
    const line = r.pts.map(p => [p[0], p[2]]);
    for (const x of offsetOpen([line], r.hw)) asphaltParts.push(x);
    for (const x of offsetOpen([line], r.hw + PAVE[r.cls])) paveParts.push(x);
}
for (const k in junctions) {
    const J = junctions[k], n = 24, ring = [];
    for (let i = 0; i < n; i++) ring.push([J.x + Math.cos(i / n * 6.2832) * J.r, J.z + Math.sin(i / n * 6.2832) * J.r]);
    if (J.r > 4) asphaltParts.push(P(ring));
}
const asphalt = clip(C.ClipType.ctIntersection, union(asphaltParts), AREA_BOX);
const streets = union(paveParts);                                   // asphalt + sidewalks
const sidewalk = clip(C.ClipType.ctIntersection, clip(C.ClipType.ctDifference, streets, asphalt), AREA_BOX);
const blocks = clip(C.ClipType.ctDifference, AREA_BOX, streets).filter(b => area(b) > 60);
console.log('asphalt pieces', asphalt.length, 'sidewalk pieces', sidewalk.length, 'blocks', blocks.length);

// ---------------------------------------------------------------- lots: perimeter buildings along each block's edges
function signedArea(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function distToSeg(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
function onOutline(p, outline) { for (let i = 0; i < outline.length; i++) if (distToSeg(p, outline[i], outline[(i + 1) % outline.length]) < 0.35) return true; return false; }
// which street a block edge faces: the class of the nearest road (for heights and shops)
function streetClassNear(x, z) {
    let best = 1e9, cls = 5, nm = '';
    for (const r of roads) for (let i = 0; i < r.pts.length; i += 2) { const d = (r.pts[i][0] - x) ** 2 + (r.pts[i][2] - z) ** 2; if (d < best) { best = d; cls = r.cls; nm = r.name; } }
    return { cls, name: nm, d: Math.sqrt(best) };
}

// Ramer-Douglas-Peucker on a closed outline: rounded street corners become a few straight sides
function simplify(pts, tol) {
    if (pts.length < 5) return pts;
    function rdp(a, b, out) {
        let best = -1, bi = -1;
        for (let i = a + 1; i < b; i++) { const d = distToSeg(pts[i], pts[a], pts[b % pts.length]); if (d > best) { best = d; bi = i; } }
        if (best > tol) { rdp(a, bi, out); rdp(bi, b, out); } else out.push(pts[a]);
    }
    let far = 0, fd = -1; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
    const out = []; rdp(0, far, out); rdp(far, pts.length, out);
    return out;
}
const lots = [];
let blockId = 0;
for (const B of blocks) {
    const outline = U(B), sides = simplify(outline, 1.2);
    if (outline.length < 3) continue;
    const ccw = signedArea(outline) > 0;
    const depth = DEPTH[0] + rnd() * (DEPTH[1] - DEPTH[0]);
    const inner = offsetClosed([B], -depth);
    const ring = clip(C.ClipType.ctDifference, [B], inner);
    let taken = [];
    const mine = [];
    for (let i = 0; i < sides.length; i++) {
        const a = sides[i], b = sides[(i + 1) % sides.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
        const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
        const nx = ccw ? -dz : dz, nz = ccw ? dx : -dx;     // inward normal
        const k = Math.max(1, Math.round(len / (11 + rnd() * 8)));
        for (let s = 0; s < k; s++) {
            const t0 = s / k, t1 = (s + 1) / k;
            const p0 = [a[0] + dx * len * t0, a[1] + dz * len * t0], p1 = [a[0] + dx * len * t1, a[1] + dz * len * t1];
            const dd = depth + 6;
            const wedge = P([p0, p1, [p1[0] + nx * dd, p1[1] + nz * dd], [p0[0] + nx * dd, p0[1] + nz * dd]]);
            let lot = clip(C.ClipType.ctIntersection, [wedge], ring);
            if (taken.length) lot = clip(C.ClipType.ctDifference, lot, taken);
            for (const piece of lot) if (area(piece) >= 22) { mine.push(piece); taken = union(taken.concat([piece])); }
        }
    }
    for (const rest of clip(C.ClipType.ctDifference, ring, taken)) if (area(rest) >= 40) { mine.push(rest); taken = union(taken.concat([rest])); }
    // heights: the centre's rules, then smoothed along the block so street walls look planned
    const L0 = lots.length;
    for (const piece of mine) {
        const poly = simplify(U(C.Clipper.CleanPolygon(piece, 0.05 * S)), 0.25);
        if (poly.length < 3) continue;
        if (signedArea(poly) < 0) poly.reverse();                     // every lot counter-clockwise (x east, z south)
        const fronts = [];
        let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2 && onOutline(a, outline) && onOutline(b, outline)) fronts.push(i); }
        const st = streetClassNear(cx, cz);
        const fy = fronts.map(i => { const a = poly[i], b = poly[(i + 1) % poly.length]; let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, roadY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return +m.toFixed(2); });
        let floors = 5 + (st.cls <= 2 ? 2 : st.cls === 3 ? 1 : 0) + (fronts.length > 1 ? 1 : 0) + Math.floor(rnd() * 6) - 2;
        let y0 = 1e9; for (const p of poly) y0 = Math.min(y0, roadY(p[0], p[1]));
        lots.push({ poly, fronts, fy, floors, y0: y0 - 0.6, shop: fronts.length > 0 && st.cls <= 3 ? 1 : (fronts.length && rnd() < 0.35 ? 1 : 0), block: blockId, street: st.name, cls: st.cls, seed: Math.floor(rnd() * 1e6) });
    }
    for (let pass = 0; pass < 2; pass++) for (let i = L0 + 1; i < lots.length; i++) lots[i].floors = Math.max(lots[i - 1].floors - 3, Math.min(lots[i - 1].floors + 3, lots[i].floors));
    for (let i = L0; i < lots.length; i++) lots[i].floors = Math.max(3, Math.min(12, lots[i].floors));
    blockId++;
}
console.log('lots', lots.length, 'floors', JSON.stringify(lots.reduce((h, l) => (h[l.floors] = (h[l.floors] || 0) + 1, h), {})));

// ---------------------------------------------------------------- ground meshes cut into cells (small UVs)
function cellMesh(paths, yOf, tile) {
    const pos = [], uv = [], idx = [];
    if (!paths.length) return { pos, uv, idx };
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of paths) for (const q of p) { x0 = Math.min(x0, q.X / S); x1 = Math.max(x1, q.X / S); z0 = Math.min(z0, q.Y / S); z1 = Math.max(z1, q.Y / S); }
    for (let cz = Math.floor(z0 / CELL); cz * CELL < z1; cz++) for (let cx = Math.floor(x0 / CELL); cx * CELL < x1; cx++) {
        const X0 = cx * CELL, Z0 = cz * CELL;
        const t = tree(C.ClipType.ctIntersection, paths, [box(X0, Z0, X0 + CELL, Z0 + CELL)]);
        const outers = [];
        (function walk(node) { for (const ch of node.Childs()) { if (!ch.IsHole()) outers.push(ch); walk(ch); } })(t);
        for (const o of outers) {
            const rings = [U(o.Contour())].concat(o.Childs().filter(h => h.IsHole()).map(h => U(h.Contour())));
            const flat = [], holes = [];
            for (let r = 0; r < rings.length; r++) { if (r) holes.push(flat.length / 2); for (const p of rings[r]) flat.push(p[0], p[1]); }
            const tri = earcut(flat, holes, 2), base = pos.length / 3;
            for (let i = 0; i < flat.length; i += 2) {
                const x = flat[i], z = flat[i + 1];
                pos.push(+x.toFixed(2), +yOf(x, z).toFixed(2), +z.toFixed(2)); uv.push(+((x - X0) / tile).toFixed(3), +((z - Z0) / tile).toFixed(3));
            }
            for (let i = 0; i < tri.length; i += 3) idx.push(base + tri[i], base + tri[i + 2], base + tri[i + 1]);    // facing up
        }
    }
    return { pos, uv, idx };
}
const meshAsphalt = cellMesh(asphalt, (x, z) => roadY(x, z), 6);
const meshSidewalk = cellMesh(sidewalk, (x, z) => roadY(x, z) + 0.15, 2);
// courtyards and gaps inside blocks: what the lots leave
const lotPaths = lots.map(l => P(l.poly));
const yard = clip(C.ClipType.ctDifference, blocks, lotPaths);
const meshYard = cellMesh(yard, (x, z) => roadY(x, z) + 0.15, 4);
// curbs: the asphalt's outline, a 15 cm step up to the sidewalk
const curbs = [];
for (const p of asphalt) { const q = U(p); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue; if (Math.abs(a[0]) > H - 0.5 && Math.abs(b[0]) > H - 0.5) continue; if (Math.abs(a[1]) > H - 0.5 && Math.abs(b[1]) > H - 0.5) continue; curbs.push(+a[0].toFixed(2), +roadY(a[0], a[1]).toFixed(2), +a[1].toFixed(2), +b[0].toFixed(2), +roadY(b[0], b[1]).toFixed(2), +b[1].toFixed(2)); } }
console.log('asphalt tris', meshAsphalt.idx.length / 3, 'sidewalk tris', meshSidewalk.idx.length / 3, 'yard tris', meshYard.idx.length / 3, 'curb segments', curbs.length / 6);

// ---------------------------------------------------------------- props
const lamps = [], palms = [], parked = [], terraces = [];
const isFree = (list, x, z, d) => !list.some(p => (p[0] - x) ** 2 + (p[2] - z) ** 2 < d * d);
function along(r, step, fn) {
    let acc = step * 0.5;
    for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.01) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
        while (acc <= l) { const x = a[0] + dx * acc, z = a[2] + dz * acc, y = a[1] + (b[1] - a[1]) * acc / l; fn(x, y, z, dx, dz); acc += step; }
        acc -= l;
    }
}
const nearJunction = (x, z, m) => { for (const k in junctions) { const J = junctions[k]; if ((J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + m) ** 2) return true; } return false; };
for (const r of roads) {
    const main = r.cls <= 3, pasteur = /pasteur|france/i.test(r.name);
    if (main) along(r, 26, (x, y, z, dx, dz) => {
        for (const s of [1, -1]) {
            const o = r.hw + 0.6, px = x - dz * o * s, pz = z + dx * o * s;
            if (inBox(px, pz, -2) && !nearJunction(px, pz, 3) && isFree(lamps, px, pz, 12)) lamps.push([+px.toFixed(2), +(y + 0.15).toFixed(2), +pz.toFixed(2), +(dz * s).toFixed(3), +(-dx * s).toFixed(3)]);
        }
    });
    if (pasteur) along(r, 13, (x, y, z, dx, dz) => {
        for (const s of [1, -1]) {
            const o = r.hw + 1.4, px = x - dz * o * s, pz = z + dx * o * s;
            if (inBox(px, pz, -2) && !nearJunction(px, pz, 4) && isFree(lamps, px, pz, 4) && isFree(palms, px, pz, 9)) palms.push([+px.toFixed(2), +(y + 0.15).toFixed(2), +pz.toFixed(2), +(rnd() * 6.28).toFixed(2)]);
        }
    });
    if (r.cls >= 2 && !r.ra) along(r, 6.2, (x, y, z, dx, dz) => {        // parked cars along the curbs
        for (const s of [1, -1]) {
            if (rnd() < 0.62) continue;
            const o = r.hw - 1.15, px = x - dz * o * s, pz = z + dx * o * s;
            if (r.hw < 4.6 && s < 0 && r.one) continue;
            if (inBox(px, pz, -3) && !nearJunction(px, pz, 9) && isFree(parked, px, pz, 5.6)) parked.push([+px.toFixed(2), +y.toFixed(2), +pz.toFixed(2), +Math.atan2(dx * s, dz * s).toFixed(3)]);
        }
    });
}
for (const l of lots) if (l.shop && /pasteur|france|libert/i.test(l.street) && rnd() < 0.3 && l.fronts.length) terraces.push(lots.indexOf(l));
console.log('lamps', lamps.length, 'palms', palms.length, 'parked', parked.length, 'terraces', terraces.length);

// ---------------------------------------------------------------- beyond the area: far city hulls, terrain, sea
const bf = fs.existsSync('data/taxi/bld.bin') ? new Float32Array(fs.readFileSync('data/taxi/bld.bin').buffer.slice(0)) : null   // far hulls only, until the whole city is generated;
const far = [];
if (bf) for (let o = 0; o < bf.length;) {
    const n = bf[o], h = bf[o + 1], y = bf[o + 2], pts = [];
    for (let k = 0; k < n; k++) pts.push(L(bf[o + 3 + k * 2], bf[o + 4 + k * 2]));
    o += 3 + n * 2;
    const c = pts[0];
    if (inBox(c[0], c[1], 10) || !inBox(c[0], c[1], A.far)) continue;
    // taller and more logical than the taxi's: x1.6, at least 3 floors, more near the centre (DESIGN.md 2.2)
    const dc = Math.hypot(c[0] + A.cx - 2400, c[1] + A.cz + 1900), boost = dc < 1800 ? 1.8 : 1.4;
    far.push({ p: pts.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]), h: +Math.max(9.5, h * boost).toFixed(1), y: +(y - Y0 - 0.5).toFixed(1) });
}
const TG = 40, TN = Math.round((A.far * 2 + A.half * 2) / TG) + 1, T0 = -(A.far + A.half), terrain = [];
for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) {
    const x = T0 + i * TG, z = T0 + j * TG;
    terrain.push(+(groundAbs(x + A.cx, z + A.cz) - Y0).toFixed(1));
}
console.log('far buildings', far.length, 'terrain', TN + 'x' + TN);

// ---------------------------------------------------------------- write
const r2 = (a) => a.map(v => +(+v).toFixed(2));
const out = {
    v: 1, name: NAME, license: 'Streets: (c) OpenStreetMap contributors, ODbL 1.0 (through imad-os/g_taxi). Heights: AWS Terrain Tiles.',
    origin: [A.cx, Y0, A.cz], half: A.half, district: A.district, seaY: +(1.4 - Y0).toFixed(2),
    roads: roads.map(r => ({ p: r2(r.pts.flat()), hw: r.hw, cls: r.cls, one: r.one, ra: r.ra, name: r.name })),
    junctions: Object.values(junctions).map(J => [+J.x.toFixed(2), +J.y.toFixed(2), +J.z.toFixed(2), J.r]),
    asphalt: meshAsphalt, sidewalk: meshSidewalk, yard: meshYard, curbs,
    lots: lots.map(l => ({ p: r2(l.poly.flat()), f: l.fronts, fy: l.fy, n: l.floors, y: +l.y0.toFixed(2), s: l.shop, c: l.cls, k: l.seed, b: l.block })),
    lamps, palms, parked, terraces,
    far, terrain: { x0: T0, step: TG, n: TN, h: terrain }
};
fs.mkdirSync('assets/area', { recursive: true });
const file = 'assets/area/' + NAME + '.json';
fs.writeFileSync(file, JSON.stringify(out));
console.log(file, (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
