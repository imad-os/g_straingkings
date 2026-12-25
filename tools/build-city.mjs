// Builds the whole city in 256 m tiles from our road network (data/city, tools/import-roads.mjs: OpenStreetMap, ODbL) and
// OpenStreetMap's areas and coastline (data/osm/extra.json), with the same rules as the look test, per tile:
//  - ground: asphalt (the union of every street's width), pavements, the medina's lanes (cobbles, no kerb), block floors,
//    parks and gardens (lawn), beaches (sand), squares (paving); cut into 16 / 32 m cells so heights follow the land; only on
//    land (the sea = the OpenStreetMap coastline), with quay walls where the land stands above the water
//  - city blocks -> street-facing lots, heights by district (DESIGN.md 2.1 / 2.2), smoothed inside each block; none in a
//    park, on a beach or a square
//  - props: street lamps, palms (main avenues), street trees, parked cars
// and for the whole city: the skyline (one hull per block, for tiles not loaded), the terrain, the roads (people, cars).
// Coordinates: the game's frame (origin Boulevard Pasteur). Tile files are binary, positions in centimetres from the
// tile's centre (int16); no texture coordinates (the game makes them from the position).
//   node tools/import-roads.mjs && node tools/build-city.mjs [--workers 4]      -> assets/city/  (~5 min on 4 cores)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import zlib from 'node:zlib';
import C from 'clipper-lib';
import earcut from 'earcut';
import { ORIGIN, toXY, DIST, DIST_IDS, districts, loadGround, lookAt, setIndustry, LAND_RECTS, OLD_BOX, BOX_WEST, BOX_NORTH, WILD_RECTS, wildAt, NEW_PLACES, MANZEL } from './lib/city-common.mjs';
import { BASINS } from '../src/world/places/isles-line.js';
import { realPlaces, restOf, fillLook, inRegion, inClear, REAL } from './lib/real-places.mjs';
import { isGroup, parcels } from './lib/parcels.mjs';
import { links } from './lib/links.mjs';
import { surfaceGrid, surfaceAt } from '../src/world/surface.js';

const RESTED = process.env.REST !== '0';               // (step 9 of docs/XBOX_TV_PLAN.md: the real outlines, mosques, hillsides and avenues everywhere; REST=0: as before 0.83.0)
const OUT = process.env.CITY || 'assets/city', T = 256;                     // tile size
const S = 100;                                           // Clipper: centimetres
const PAVE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3, 6: 1, 7: 0 };

// ---------------------------------------------------------------- data shared by the main thread and the workers
const city = JSON.parse(fs.readFileSync('data/city/net.json', 'utf8'));
const nb = fs.readFileSync('data/city/net.bin'), netF = new Float32Array(nb.buffer.slice(nb.byteOffset, nb.byteOffset + nb.length));
const groundAbs = loadGround(fs);                         // g_taxi's ground, the south-west's outside it (city-common)
const Y0 = Math.round(groundAbs(ORIGIN[0], ORIGIN[1]));
const SEA = 1.4 - Y0;                                    // the water's surface in the game frame
const nameOf = i => { const n = city.names[i]; return Array.isArray(n) ? n[0] : (n || ''); };
const BOX = city.box, NX = Math.ceil((BOX.x1 - BOX.x0) / T), NZ = Math.ceil((BOX.z1 - BOX.z0) / T);
// (0.85.0) the two stretches of the seafront where the old height data puts the road at the water's level (La Corniche west of the port, Avenue Mohammed VI past Malabata: 0 to 1 m
// over it): the lower a street, the more it is raised (0 m -> 2 m, 4 m and over: as it was); at the edge of the ground meant, eased in over 60 m
const LOW = [[-1760, -1660, 90, -1000], [3480, -860, 4900, 440]], LOW_LO = 2, LOW_HI = 4;
const lifted = (x, z, y) => { const h = y - 1.4 + Y0; if (h >= LOW_HI) return y; for (const b of LOW) { const d = Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z); if (d <= 0) continue; const k = Math.min(1, d / 60), w = k * k * (3 - 2 * k); return y + (LOW_LO + h * (LOW_HI - LOW_LO) / LOW_HI - h) * w; } return y; };
// every road in the game's frame (lanes: cls 7, paved, no kerb, no cars)
const ROADS = city.edges.map(e => {
    const [id, off, n, ja, jb, hw, cls, one, ra, lim, nm, br, pv, fl] = e;
    const pts = [];
    for (let k = 0; k < n; k++) { const x = netF[(off + k) * 3] - ORIGIN[0], z = netF[(off + k) * 3 + 2] - ORIGIN[1]; pts.push([x, lifted(x, z, netF[(off + k) * 3 + 1] - Y0), z]); }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    return { id, pts, hw, cls, one, ra, nm, name: nameOf(nm), ja, jb, pv: cls < 7 && wildAt((x0 + x1) / 2 + ORIGIN[0], (z0 + z1) / 2 + ORIGIN[1]) ? (cls <= 4 ? 0.7 : 1.0) : pv ?? PAVE[cls], fl: fl || 0, lane: cls === 7, x0, z0, x1, z1 };      // (0.84.0: a country road has an edge, not a pavement)
});
const JUNCS = city.junctions.map(J => ({ x: J[0] - ORIGIN[0], z: J[1] - ORIGIN[1], y: lifted(J[0] - ORIGIN[0], J[1] - ORIGIN[1], J[3] - Y0), r: J[2] }));
// (step 8) a popular place's `ramps`: ground the open height data gets wrong (a cliff of 9 m across the Kasbah's square, a dune before the port's walls), laid
// as in real life: { p: the ground, box: [x0, z0, x1, z1], h: rows (north to south) of heights over that box, fade: metres round it in which it meets the hill as it was }
// `walks`: ways people take across a square the street data leaves empty ({ p: points, hw, steps }): the ground follows them, the GPS on foot and the passers-by
// use them (roads.bin, after all the streets, as lanes without a name); they cut no block and nothing is drawn for them
// (with `open: true` the open ground in it lies on the same rows; without, it follows the nearest street, as everywhere)
function gridY(R, x, z) {
    const n = R.h.length - 1, m = R.h[0].length - 1, u = Math.max(0, Math.min(m, (x - R.box[0]) / (R.box[2] - R.box[0]) * m)), v = Math.max(0, Math.min(n, (z - R.box[1]) / (R.box[3] - R.box[1]) * n)), i = Math.min(m - 1, u | 0), j = Math.min(n - 1, v | 0), a = u - i, b = v - j;
    return (R.h[j][i] * (1 - a) + R.h[j][i + 1] * a) * (1 - b) + (R.h[j + 1][i] * (1 - a) + R.h[j + 1][i + 1] * a) * b;
}
const RAMPS = realPlaces().flatMap(q => q.ramps || []), WALKS = [];
// a place's `slopes`: open ground laid evenly from one line to another ({ p: the ground, a, b: points [x, z, height]; without a height: the street's there });
// `steps: n` (a and b with as many points each, no p): that many broad steps between the two. A quay is one line twice. The houses with a real outline stand on it too
const pipW = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const stepsOf = s => { const L = t => s.a.map((p, i) => p.map((v, k) => v + (s.b[i][k] - v) * t)), o = []; for (let k = 0; k < s.steps; k++) { const m = L((k + 0.5) / s.steps).map((q, i) => [q[0], q[1], s.a[i][2] + (s.b[i][2] - s.a[i][2]) * (k + 1) / (s.steps + 1)]); o.push({ p: [...L(k / s.steps), ...L((k + 1) / s.steps).reverse()].map(q => [q[0], q[1]]), a: m, b: m }); } return o; };
const SLOPES = realPlaces().flatMap(q => [...(q.slopes || []), ...(q.ramps || []).filter(r => r.open)]).flatMap(s => s.steps ? stepsOf(s) : [s]).map(s => ({ ...s, box4: [Math.min(...s.p.map(q => q[0])), Math.min(...s.p.map(q => q[1])), Math.max(...s.p.map(q => q[0])), Math.max(...s.p.map(q => q[1]))] }));
// where hillsides between streets are slopes (landY): in a place with `hills: true`; with step 9's rules (RESTED) everywhere but in the other places
const HILLY = realPlaces().map(q => ({ r: q.region, b: q.box, on: !!q.hills })), hillsAt = (x, z) => { for (const q of HILLY) if (x > q.b[0] && x < q.b[2] && z > q.b[1] && z < q.b[3] && pipW(q.r, x, z)) return q.on; return RESTED; };
// (0.85.0) the hillside over La Corniche, from Merkala to the Kasbah's foot: 5 m up at the road, 60 m at the Marchan's edge. It was laid as house yards, bare and pale: grass, scrub and a few
// pines there now, up to 4 m from the houses (its height stays the hill's own)
const HILL = [[-1960, -1440], [-1929, -1476], [-1800, -1545], [-1606, -1620], [-1234, -1578], [-1120, -1461], [-898, -1303], [-760, -1245], [-600, -1205], [-440, -1165], [-334, -1139], [-330, -1060], [-345, -1005], [-400, -970], [-480, -1012], [-560, -1045],
    [-640, -1056], [-720, -1080], [-790, -1110], [-848, -1200], [-880, -1266], [-1000, -1266], [-1060, -1190], [-1130, -1215], [-1180, -1225], [-1280, -1262], [-1380, -1262], [-1480, -1285], [-1580, -1300], [-1680, -1290], [-1760, -1270], [-1850, -1200], [-1900, -1160], [-1960, -1160]];
const onHill = (x, z) => x > -1960 && x < -330 && z > -1620 && z < -970 && pipW(HILL, x, z) && !HILLY.some(q => x > q.b[0] && x < q.b[2] && z > q.b[1] && z < q.b[3] && pipW(q.r, x, z));
const slopeOf = (x, z) => { for (const s of SLOPES) { const B = s.box4; if (x >= B[0] && x <= B[2] && z >= B[1] && z <= B[3] && pipW(s.p, x, z)) return s; } return null; };
const lineH = (l, x, z, street) => { let best = 1e9, y = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z); if (d < best) { best = d; y = a[2] === undefined ? street(px, pz) + 0.15 : a[2] + (b[2] - a[2]) * t; } } return [y, best]; };
const slopeH = (s, x, z, street) => { if (s.h) return gridY(s, x, z) + 0.15; const [ya, da] = lineH(s.a, x, z, street), [yb, db] = lineH(s.b, x, z, street); return da + db < 0.01 ? ya : (ya * db + yb * da) / (da + db); };
{
    const inside = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
    const off = (q, x, z) => { let m = 1e9; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; };
    const lay = (x, z, y) => {
        for (const R of RAMPS) {
            const d = inside(R.p, x, z) ? 0 : off(R.p, x, z); if (d >= R.fade) continue;
            const h = gridY(R, x, z), k = 1 - d / R.fade, w = k * k * (3 - 2 * k); y = y * (1 - w) + h * w;
        }
        return y;
    };
    const BR = RAMPS.map(R => [0, 1].flatMap(k => [Math.min(...R.p.map(q => q[k])) - 60, Math.max(...R.p.map(q => q[k])) + 60])), near = (x0, z0, x1, z1) => BR.some(b => x1 > b[0] && x0 < b[1] && z1 > b[2] && z0 < b[3]);
    if (RAMPS.length) {
        for (const J of JUNCS) if (near(J.x, J.z, J.x, J.z)) J.y = lay(J.x, J.z, J.y);
        for (const r of ROADS) if (near(r.x0, r.z0, r.x1, r.z1)) {
            const p = [r.pts[0]]; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 4)); for (let k = 1; k <= n; k++) p.push(k === n ? b : [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2] + (b[2] - a[2]) * k / n]); }
            const q = p.map(c => [c[0], lay(c[0], c[2], c[1]), c[2]]); if (q.some((c, i) => Math.abs(c[1] - p[i][1]) > 0.005)) r.pts = q;
        }
    }
    const none = city.edges.find(e => !nameOf(e[10]))[10];
    // the short pieces missing between two junctions of one crossing (tools/lib/links.mjs), as streets of their own: after all the others, so that no street changes its number
    links(ROADS).forEach((l, i) => { const p = [l.a, l.b]; ROADS.push({ id: 200000000 + i, pts: p, hw: l.hw, cls: l.cls, one: l.one ? 1 : 0, ra: l.ra ? 1 : 0, nm: none, name: '', ja: l.ja, jb: l.jb, pv: 1.2, fl: 0, lane: false, x0: Math.min(l.a[0], l.b[0]), x1: Math.max(l.a[0], l.b[0]), z0: Math.min(l.a[2], l.b[2]), z1: Math.max(l.a[2], l.b[2]) }); });
    const endY = (x, z) => { let b = 1e9, y = 0; for (const r of ROADS) if (x > r.x0 - 9 && x < r.x1 + 9 && z > r.z0 - 9 && z < r.z1 + 9) for (const p of r.pts) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < b) { b = d; y = p[1]; } } if (b > 8) throw new Error('a walk must start and end at a street: ' + x + ',' + z); return y; };
    for (const q of realPlaces()) for (const w of q.walks || []) {
        const n = w.p.length, a = endY(...w.p[0]), b = endY(...w.p[n - 1]), run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1]));
        const pts = [], L = run[n - 1], at = s => { let i = 1; while (i < n - 1 && run[i] < s) i++; const t = (s - run[i - 1]) / (run[i] - run[i - 1]), x = w.p[i - 1][0] + (w.p[i][0] - w.p[i - 1][0]) * t, z = w.p[i - 1][1] + (w.p[i][1] - w.p[i - 1][1]) * t; return [x, lay(x, z, a + (b - a) * s / L), z]; };
        const S1 = new Set(run); for (let s = 0; s < L; s += 4) S1.add(s); for (const s of [...S1].sort((x, y) => x - y)) pts.push(at(s)); pts[0][1] = a; pts[pts.length - 1][1] = b;
        WALKS.push({ id: 'walk ' + q.id, pts, hw: w.hw || 1.5, cls: 7, one: 0, ra: 0, nm: none, name: '', ja: -1, jb: -1, pv: 0, fl: w.steps ? 1 : 0, lane: true });
    }
}
// (0.16.19, owner: "Tangier is not a desert city: replace 70 % of the palms with normal trees, keep 30 %; a street with palms all
// palms, a street with trees all trees, mixed only where two streets meet") the avenues that keep their palms, whole streets by
// name: the seafront first (the Corniche, Avenue Mohammed VI), then the others in a fixed order (by a hash of the name) until
// PALM_SHARE of the avenues' length is reached; every other avenue gets ordinary trees in the palms' places. Parks: ordinary
// trees only (their palms were scattered among the trees). 0.44 of the avenues = 30 % of all the palms (8,537 -> ~2,560).
const AVENUE = /avenue|boulevard|place|corniche|mohammed vi/i, PALM_SHARE = +(process.env.PALM_SHARE || 0.44);
const isAvenue = (r) => !r.lane && r.cls <= 2 && !r.ra && AVENUE.test(r.name);
const PALM_ST = (() => {
    const len = new Map(); let total = 0;
    for (const r of ROADS) { if (!isAvenue(r)) continue; let l = 0; for (let k = 1; k < r.pts.length; k++) l += Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][2] - r.pts[k - 1][2]); len.set(r.name, (len.get(r.name) || 0) + l); total += l; }
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const order = [...len.keys()].sort((a, b) => (/corniche|mohammed vi/i.test(b) - /corniche|mohammed vi/i.test(a)) || hash(a) - hash(b));
    const keep = new Set(); let acc = 0;
    for (const n of order) { if (acc >= total * PALM_SHARE) break; if (acc + len.get(n) > total * (PALM_SHARE + 0.06) && acc > 0) continue; keep.add(n); acc += len.get(n); }
    if (isMainThread) console.log('palm avenues', keep.size, 'of', len.size, (acc / total * 100).toFixed(0) + ' % of their length:', [...keep].join(', '));
    return keep;
})();
// the street surface (src/world/surface.js, the same function the game drives on), built from exactly what roads.bin carries:
// each street's centre line simplified and rounded as written (x, z in dm, the first point f32, heights in cm), and every
// junction (x, z f32, radius dm, height cm). Everything on the ground takes its height from it, so the drawn is the driven.
const SURF_ROADS = ROADS.concat(WALKS).map(r => { const q = rdp3(r.pts, 0.25, 0.12), p = [];
    q.forEach((pt, i) => { p.push(Math.round(pt[0] * 10) / 10, i ? Math.round(pt[1] * 100) / 100 : Math.fround(pt[1]), Math.round(pt[2] * 10) / 10); });
    return { p, hw: Math.round(r.hw * 10) / 10 }; });
const SURF_J = []; for (const J of JUNCS) SURF_J.push(Math.fround(J.x), Math.fround(J.z), Math.min(255, Math.round(J.r * 10)) / 10, Math.round(J.y * 100) / 100);
const SURF = surfaceGrid(SURF_ROADS, SURF_J);
// the terrain as the game draws and reads it (terrain.bin: 40 m, dm), for what stands away from the streets
const TBIN = { G: 40, x0: 0, z0: 0, nx: 0, h: null };
// (its grid stays on the old one's 40 m points: the old box's terrain samples are the same numbers)
const TX0G = (OLD_BOX.x0 - 800) - Math.ceil((OLD_BOX.x0 - BOX.x0) / 40) * 40, TZ0G = (OLD_BOX.z0 - 800) - Math.ceil((OLD_BOX.z0 - BOX.z0) / 40) * 40;
function terrainBin(x, z) {                                // game coordinates
    if (!TBIN.h) {
        TBIN.x0 = TX0G; TBIN.z0 = TZ0G; TBIN.nx = Math.ceil((BOX.x1 + 800 - TX0G) / 40) + 1; const nz = Math.ceil((BOX.z1 + 800 - TZ0G) / 40) + 1;
        TBIN.h = new Float64Array(TBIN.nx * nz); TBIN.nz = nz;
        for (let j = 0; j < nz; j++) for (let i = 0; i < TBIN.nx; i++) TBIN.h[j * TBIN.nx + i] = Math.round((groundAbs(TBIN.x0 + i * 40, TBIN.z0 + j * 40) - Y0) * 10);
    }
    const fx = (x + ORIGIN[0] - TBIN.x0) / 40, fz = (z + ORIGIN[1] - TBIN.z0) / 40, nx = TBIN.nx, h = TBIN.h;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(TBIN.nz - 2, Math.floor(fz))), a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
    return ((h[j * nx + i] * (1 - a) + h[j * nx + i + 1] * a) * (1 - b) + (h[(j + 1) * nx + i] * (1 - a) + h[(j + 1) * nx + i + 1] * a) * b) / 10;
}
const SIO = new Float64Array(4);

// ---------------------------------------------------------------- land and sea, parks, beaches, squares (OpenStreetMap)
const extra = JSON.parse(fs.readFileSync('data/osm/extra.json', 'utf8'));
const gp = (g) => { const q = []; for (let k = 0; k < g.length; k += 2) { const [x, z] = toXY(g[k], g[k + 1]); q.push([x - ORIGIN[0], z - ORIGIN[1]]); } return q; };
// the sea: the coastline (land on its left) closed far out at sea; land = the city's box minus the sea
function seaPolygon() {
    const ways = extra.coast.filter(c => c.k === 'coastline' && !(c.g[0] === c.g[c.g.length - 2] && c.g[1] === c.g[c.g.length - 1]));
    const key = (a, b) => a.toFixed(5) + ',' + b.toFixed(5);
    const byStart = new Map(ways.map(w => [key(w.g[0], w.g[1]), w]));
    const ends = new Set(ways.map(w => key(w.g[w.g.length - 2], w.g[w.g.length - 1])));
    let w = ways.find(q => !ends.has(key(q.g[0], q.g[1])));                // the chain's first way
    const chain = [];
    while (w) { const p = gp(w.g); chain.push(...(chain.length ? p.slice(1) : p)); w = byStart.get(key(w.g[w.g.length - 2], w.g[w.g.length - 1])); if (chain.length > 1e6) break; }
    const a = chain[0], z = chain[chain.length - 1], F = 40000;
    return chain.concat([[-F, z[1]], [-F, -F], [F, -F], [F, a[1]]]);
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
const BOXP = union(LAND_RECTS.map(r => box(r[0] - ORIGIN[0], r[1] - ORIGIN[1], r[2] - ORIGIN[0], r[3] - ORIGIN[1])));   // 0.9.0: + the south-west
const SEAP = [P(seaPolygon())];
// (0.85.0) a place's `shore`: land the map's coastline leaves out (it cut through the first hall of the Caves of Hercules: no floor and no solid wall there)
const SHORE = realPlaces().flatMap(q => q.shore || []), LAND = SHORE.length ? union(clip(C.ClipType.ctDifference, BOXP, SEAP).concat(SHORE.map(q => { const p = P(q); if (C.Clipper.Area(p) < 0) p.reverse(); return p; }))) : clip(C.ClipType.ctDifference, BOXP, SEAP);
// areas: kind 0 green (lawn), 1 beach (sand), 2 square (paving); no building stands in one
const AK = { park: 0, garden: 0, grass: 0, cemetery: 0, grave_yard: 0, pitch: 0, wood: 0, forest: 0, scrub: 0, meadow: 0, playground: 0, recreation_ground: 0,
    beach: 1, sand: 1, square: 2, marketplace: 2 };
const AREAS = [[], [], []];
for (const a of extra.areas) {
    const k = AK[a.k]; if (k == null || !a.g || a.r === 'inner') continue;
    const q = gp(a.g); if (q.length < 3) continue;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    if (a.k === 'pitch' && (x1 - x0) * (z1 - z0) < 400) continue;           // small courts stay in their yards
    AREAS[k].push({ q, P: P(q), x0, z0, x1, z1, kind: a.k });
}
const areasIn = (k, x0, z0, x1, z1) => AREAS[k].filter(a => a.x1 > x0 && a.x0 < x1 && a.z1 > z0 && a.z0 < z1);
const pip = (q, x, z) => { let ins = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) ins = !ins; return ins; };
const inArea = (list, x, z) => list.some(a => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && pip(a.q, x, z));
const seaQ = seaPolygon();
const onLand = (x, z) => !pip(seaQ, x, z) || SHORE.some(q => pip(q, x, z));
// piers and breakwaters: walkways and rock walls on the water
const PIERS = extra.coast.filter(c => c.k !== 'coastline').map(c => ({ q: gp(c.g), k: c.k, a: c.a }));

// ---------------------------------------------------------------- districts (DESIGN.md 2.1): nearest named area (tools/lib/city-common.mjs)
const districtAt0 = districts(city);
setIndustry(extra.areas);
const districtAt = (x, z) => lookAt(x, z, districtAt0(x, z));          // 0.9.0: the studied areas' looks (city-common LOOKS)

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
    function roadY(x, z) {                       // the street surface's height near (x, z) (src/world/surface.js); off the streets, the terrain
        SIO[0] = x + cx; SIO[1] = z + cz;
        return surfaceAt(SURF, SIO) ? SIO[2] : terrainBin(x + cx, z + cz);
    }
    function openY(x, z) { const s = slopeOf(x + cx, z + cz); return s ? slopeH(s, x + cx, z + cz, (u, v) => roadY(u - cx, v - cz)) - 0.15 : landY(x, z); }      // (the open ground of a place laid by hand)
    // a hillside between streets of different heights (hillsAt): the heights of the streets round it, the nearer the more, one height for each street; at a street its own.
    // The nearest street's height alone broke every hillside in the middle: a cliff
    function landY(x, z) { return wildAt(x + cx + ORIGIN[0], z + cz + ORIGIN[1]) ? greenY(x, z) - 0.15 : hillsAt(x + cx, z + cz) ? hillY(x, z) : roadY(x, z); }      // (0.84.0: in the open country the yards lie on the hill as it is)
    function hillY(x, z) {
        const Y = roadY(x, z), R = 52, ci = Math.floor(x / GC2), cj = Math.floor(z / GC2), met = []; stamp++; let near = 1e9;
        for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
            const l = GG.get((ci + a) * 8192 + cj + b); if (!l) continue;
            for (let q = 0; q < l.length; q += 2) {
                const r = l[q], i = l[q + 1], A = r.pts[i - 1], B = r.pts[i], dx = B[0] - A[0], dz = B[2] - A[2], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / (dx * dx + dz * dz || 1e-9))), d = Math.max(0, Math.hypot(A[0] + dx * t - x, A[2] + dz * t - z) - r.hw - r.pv);
                if (d >= R) continue; if (r.hs !== stamp) { r.hs = stamp; r.hd = 1e9; met.push(r); } if (d < r.hd) { r.hd = d; r.hy = A[1] + (B[1] - A[1]) * t; } if (d < near) near = d;
            }
        }
        if (near < 1 || met.length < 2) return Y; let s = 0, w = 0; for (const r of met) { const f = (1 - r.hd / R) ** 2 / (r.hd * r.hd + 0.2); s += f * r.hy; w += f; }
        const u = Math.min(1, (near - 1) / 7), k = u * u * (3 - 2 * u); return Y + (s / w - Y) * k;
    }
    function roadYD(x, z) {                      // [height, distance to the nearest street's centre line (99: none near)]
        SIO[0] = x + cx; SIO[1] = z + cz;
        return surfaceAt(SURF, SIO) ? [SIO[2], SIO[3]] : [terrainBin(x + cx, z + cz), 99];
    }
    function greenY(x, z) {                      // lawns, parks, woods: the street's height by it, the terrain's away from it (8-30 m)
        SIO[0] = x + cx; SIO[1] = z + cz;
        const t = terrainBin(x + cx, z + cz); if (!surfaceAt(SURF, SIO)) return bankY(x + cx, z + cz, t);
        const k = Math.max(0, Math.min(1, (SIO[3] - 8) / 22)), w = k * k * (3 - 2 * k);
        return bankY(x + cx, z + cz, (SIO[2] + 0.17) * (1 - w) + t * w);
    }
    // (0.84.0) above a beach of the open country the land comes down to the sand in a bank, not in one step of ten metres (the sand's own height: sandY below)
    function bankY(x, z, y) {
        if (!wildAt(x + ORIGIN[0], z + ORIGIN[1])) return y; let d = 1600, px = 0, pz = 0;
        for (const a of AREAS[1]) {
            if (x < a.x0 - 40 || x > a.x1 + 40 || z < a.z0 - 40 || z > a.z1 + 40) continue; if (pip(a.q, x, z)) { d = 0; px = x; pz = z; break; }
            for (let i = 0, j = a.q.length - 1; i < a.q.length; j = i++) { const A = a.q[j], B = a.q[i], dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1e-9))), ex = A[0] + dx * t, ez = A[1] + dz * t, q = (ex - x) * (ex - x) + (ez - z) * (ez - z); if (q < d) { d = q; px = ex; pz = ez; } }
        }
        if (d >= 1600) return y; const [ry, rd] = roadYD(px - cx, pz - cz), k = Math.max(0, Math.min(1, (rd - 6) / 35)), s = k * k * (3 - 2 * k), h = Math.max(SEA + 0.08, (ry + 0.15) * (1 - s) + (SEA + 0.08) * s);
        return Math.min(y, h + Math.sqrt(d) * 0.55);
    }
    // street segments in 16 m cells: the nearest street and how far its kerb is (lots face streets, not the sea or the box edge)
    const GC2 = 16, GG = new Map(); let stamp = 0;
    for (const r of roads) { const p = r.pts; for (let i = 1; i < p.length; i++) {
        const i0 = Math.floor(Math.min(p[i - 1][0], p[i][0]) / GC2), i1 = Math.floor(Math.max(p[i - 1][0], p[i][0]) / GC2);
        const j0 = Math.floor(Math.min(p[i - 1][2], p[i][2]) / GC2), j1 = Math.floor(Math.max(p[i - 1][2], p[i][2]) / GC2);
        for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = a * 8192 + b; let l = GG.get(k); if (!l) GG.set(k, l = []); l.push(r, i); }
    } }
    function nearestStreet(x, z, cells) {          // [road, distance from its edge (hw + pv)] within cells x 16 m, or null
        let best = 1e9, r0 = null;
        const ci = Math.floor(x / GC2), cj = Math.floor(z / GC2);
        for (let a = -cells; a <= cells; a++) for (let b = -cells; b <= cells; b++) {
            const l = GG.get((ci + a) * 8192 + cj + b); if (!l) continue;
            for (let q = 0; q < l.length; q += 2) {
                const r = l[q], i = l[q + 1], A = r.pts[i - 1], B = r.pts[i], dx = B[0] - A[0], dz = B[2] - A[2], l2 = dx * dx + dz * dz || 1e-9;
                const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / l2)), d = Math.hypot(A[0] + dx * t - x, A[2] + dz * t - z) - r.hw - r.pv;
                if (d < best) { best = d; r0 = r; }
            }
        }
        return r0 ? [r0, best] : null;
    }
    function streetNear(x, z) {
        const n = nearestStreet(x, z, 4);
        return n ? { cls: n[0].cls, nm: n[0].nm, name: n[0].name } : { cls: 5, nm: 0, name: '' };
    }
    return { roads, JL, roadY, openY, landY, roadYD, greenY, streetNear, nearestStreet };
}
const signedArea = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const distToSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
function simplify(pts, tol) {
    if (pts.length < 5) return pts;
    function rdp(a, b, out) { let best = -1, bi = -1; for (let i = a + 1; i < b; i++) { const d = distToSeg(pts[i], pts[a], pts[b % pts.length]); if (d > best) { best = d; bi = i; } } if (best > tol) { rdp(a, bi, out); rdp(bi, b, out); } else out.push(pts[a]); }
    let far = 0, fd = -1; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
    const out = []; rdp(0, far, out); rdp(far, pts.length, out); return out;
}
// asphalt (streets + junction plazas), the streets with their pavements, the lanes (paved, no kerb)
function streetParts(roads, JL) {
    const asphaltParts = [], paveParts = [], laneParts = [];
    for (const r of roads) {
        const line = r.pts.map(p => [p[0], p[2]]);
        if (r.lane) { for (const x of offsetOpen([line], r.hw)) laneParts.push(x); continue; }
        for (const x of offsetOpen([line], r.hw)) asphaltParts.push(x);
        for (const x of offsetOpen([line], r.hw + r.pv)) paveParts.push(x);
    }
    for (const J of JL) {
        if (J.r <= 4) continue;
        const n = 24, ring = [], ring2 = [];
        for (let i = 0; i < n; i++) { const c = Math.cos(i / n * 6.2832), s = Math.sin(i / n * 6.2832); ring.push([J.x + c * J.r, J.z + s * J.r]); ring2.push([J.x + c * (J.r + 0.9), J.z + s * (J.r + 0.9)]); }
        asphaltParts.push(P(ring)); paveParts.push(P(ring2));
    }
    return { asphaltParts, paveParts, laneParts };
}
const shift = (paths, dx, dz) => paths.map(p => p.map(q => ({ X: q.X + Math.round(dx * S), Y: q.Y + Math.round(dz * S) })));

// ---------------------------------------------------------------- one city block -> street-facing lots (game frame)
// The block (from the whole city's streets) is split along its sides into lots 7-19 m wide and one building deep; heights
// by district, smoothed along the block (DESIGN.md 2.2). Deterministic per block.
// (step 8) the popular places (tools/lib/real-places.mjs): the made-up houses go where the real ones are known, the real outlines come in, cut to the
// block (clear of the streets as the game has them); a side is a front if a street or open ground lies before it, never another house
// (step 9) the roundabouts' islands: the pieces of a ring joined by their ends, its middle and the radius inside its kerb
const RINGS = (() => {
    const L = ROADS.filter(r => r.ra).map(r => ({ p: r.pts.map(q => [q[0], q[2]]), hw: r.hw })), done = new Set(), out = [], near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
    for (let i = 0; i < L.length; i++) { if (done.has(i)) continue; const set = [i]; done.add(i); for (let k = 0; k < set.length; k++) { const A = L[set[k]].p; for (let j = 0; j < L.length; j++) if (!done.has(j)) { const B = L[j].p; if ([A[0], A[A.length - 1]].some(a => near(a, B[0]) || near(a, B[B.length - 1]))) { done.add(j); set.push(j); } } }
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, hw = 0; for (const k of set) { hw = Math.max(hw, L[k].hw); for (const q of L[k].p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } } const x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.min(x1 - x0, z1 - z0) / 2 - hw; if (r > 1.5 && r < 60 && Math.abs((x1 - x0) - (z1 - z0)) < (x1 - x0) * 0.45) out.push([x, z, r]); }
    return out;
})();
// (0.85.0) the islands laid as one smooth lawn: every ring with 3 m or more inside it, no street across, not in ground a place paves itself; [x, z, radius]: the game plants them (src/world/places/isles.js)
const ISLES = process.env.REST === '0' ? [] : RINGS.filter(([x, z, r]) => r >= 3 && !ROADS.some(q => !q.ra && q.x0 - 1 < x + r && q.x1 + 1 > x - r && q.z0 - 1 < z + r && q.z1 + 1 > z - r && q.pts.some(p => Math.hypot(p[0] - x, p[2] - z) < r - 1.5))
    && !realPlaces().some(q => (q.paved || [q.region]).some(g => pip(g, x, z))));
const frontY = (F, q, i) => { const a = q[i], b = q[(i + 1) % q.length]; let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.openY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return m; };
function realBlock(lots, Bk, cx, cz, bb, F, id) {
    for (const PL of realPlaces()) {
        if (PL.box[0] > bb[2] || PL.box[2] < bb[0] || PL.box[1] > bb[3] || PL.box[3] < bb[1]) continue;
        const near = PL.lots.filter(l => l.p.some(p => p[0] > bb[0] - 9 && p[0] < bb[2] + 9 && p[1] > bb[1] - 9 && p[1] < bb[3] + 9)), at = l => P(l.p.map(p => [p[0] - cx, p[1] - cz])), yard = PL.clear.length ? union(PL.clear.map(c => P(c.map(p => [p[0] - cx, p[1] - cz])))) : [],
            loc = near.filter(l => !l.ms && l.auto === undefined).map(l => ({ l, P: at(l) }));      // (the open ground of the place is cut out of every house nobody chose)
        // (building parts: a tower on its podium. The smaller outline goes a hand's width in from the bigger one's walls; one that never shows above it, and one of two alike, is left out)
        const parts = near.filter(l => l.auto !== undefined && !l.ms), pa = parts.map(l => { const p = at(l); return { p, a: area(p) }; }), inset = new Map();
        for (let i = 0; i < parts.length; i++) for (let j = 0; j < parts.length; j++) if (i !== j && pa[j].a >= pa[i].a) {
            let o = 0; for (const q of clip(C.ClipType.ctIntersection, [pa[i].p], [pa[j].p])) o += area(q); if (o < pa[i].a * 0.6) continue;
            if (pa[j].a < pa[i].a * 1.03 ? parts[j].n > parts[i].n || (parts[j].n === parts[i].n && j < i) : parts[j].n >= parts[i].n) inset.set(parts[i], null); else if (inset.get(parts[i]) !== null) inset.set(parts[i], -0.25);
        }
        const cut = (l) => { const k = inset.get(l); return k === null ? [] : k ? offsetClosed([at(l)], k) : [at(l)]; };
        for (const ms of [false, true]) { const known = union(loc.map(q => q.P).concat(yard)); for (const l of near) if (l.auto !== undefined && !!l.ms === ms) { let best = null; for (const q of clip(C.ClipType.ctDifference, cut(l), known)) if (!best || area(q) > area(best)) best = q; if (best && area(best) > 50) loc.push({ l: { ...l, p: U(best).map(p => [p[0] + cx, p[1] + cz]) }, P: best }); } }
        const all = union(loc.map(q => q.P));
        const keep = lots.filter(l => {
            if (!inRegion(PL, l.cx, l.cz)) return true;
            if (inClear(PL, l.cx, l.cz)) return false;
            const me = [P(l.poly.map(p => [p[0] - cx, p[1] - cz]))]; let a = 0; for (const q of clip(C.ClipType.ctIntersection, me, all)) a += area(q);
            if (PL.empty) return false;                      // (the port: no house there but the known ones)
            if (PL.fill) {                                   // the house stays where no real one is known, cut to the room left, and gets the looks of this part of town
                let best = null; for (const q of a > 0.5 || yard.length ? offsetClosed(offsetClosed(clip(C.ClipType.ctDifference, me, all.concat(yard)), -1.1), 1.1) : me) if (!best || area(q) > area(best)) best = q;
                if (best && area(best) > 55) { const w = U(best).map(p => [p[0] + cx, p[1] + cz]), f = fillLook(PL, l.seed, area(best), l.cls, l.cx, l.cz); loc.push({ l: { p: w, n: f.n, seed: f.seed, fill: true }, P: best }); }
                return false;
            }
            if (PL.keep) {                                   // (the medina: the made-up house stays as it is, cut to the room the real ones, the walls and the open ground leave)
                let best = null; for (const q of offsetClosed(offsetClosed(clip(C.ClipType.ctDifference, me, all.concat(yard)), -0.9), 0.9)) if (!best || area(q) > area(best)) best = q;
                const was = area(me[0]); if (best && area(best) > was * 0.97) { l.floors = Math.min(l.floors, PL.cap + (l.seed & 1)); return true; }
                if (best && area(best) > 26 && area(best) > was * 0.3) loc.push({ l: { p: U(best).map(p => [p[0] + cx, p[1] + cz]), n: Math.min(l.floors, PL.cap), seed: l.seed, fill: true, made: l }, P: best });
                return false;
            }
            if (a > area(me[0]) * 0.12) return false;
            l.floors = Math.min(l.floors, PL.cap + (l.seed & 1) - 1); return true;
        });
        lots.length = 0; lots.push(...keep);
        // (a block can be the whole countryside, with thousands of corners: a house that is neither in it nor at its edge is left out without cutting it)
        const meets = (q) => {
            let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of q) { x0 = Math.min(x0, p.X); x1 = Math.max(x1, p.X); z0 = Math.min(z0, p.Y); z1 = Math.max(z1, p.Y); }
            const x = (x0 + x1) / 2, z = (z0 + z1) / 2; let inside = false;
            for (const r of Bk) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.X < b.X ? a.X : b.X) <= x1 && (a.X > b.X ? a.X : b.X) >= x0 && (a.Y < b.Y ? a.Y : b.Y) <= z1 && (a.Y > b.Y ? a.Y : b.Y) >= z0) return true; if ((a.Y > z) !== (b.Y > z) && x < (b.X - a.X) * (z - a.Y) / (b.Y - a.Y) + a.X) inside = !inside; }
            return inside;
        };
        for (const real of loc) if (meets(real.P)) { const cuts = clip(C.ClipType.ctIntersection, [real.P], Bk); if (real.l.own && cuts.filter(q => area(q) > 2).length > 1) console.log('a landmark is cut in two by a way through it:', real.l.p[0].map(v => v.toFixed(0)).join(' ')); for (const piece of cuts) {
            let q = real; if (area(piece) < (q.l.own ? 0.5 : 14)) continue;
            let poly = simplify(U(C.Clipper.CleanPolygon(piece, 0.05 * S)), 0.12); if (poly.length < 3) continue;
            if (signedArea(poly) < 0) poly.reverse();
            let lx = 0, lz = 0; for (const p of poly) { lx += p[0]; lz += p[1]; } lx /= poly.length; lz /= poly.length;
            const fronts = [], fy = []; let y0 = 1e9, top = -1e9, alone = 1e9, door = -1; for (const p of poly) { const y = F.openY(p[0], p[1]); y0 = Math.min(y0, y); top = Math.max(top, y); }
            for (let i = 0; i < poly.length && fronts.length < 24; i++) {
                const a = poly[i], b = poly[(i + 1) % poly.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < 0.9) continue;
                const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) / w * 1.6, mz = (a[1] + b[1]) / 2 - (b[0] - a[0]) / w * 1.6;      // 1.6 m before the side
                if (loc.some(o => o !== q && pip(o.l.p, mx + cx, mz + cz)) || keep.some(o => pip(o.poly, mx + cx, mz + cz))) continue;
                const n = q.l.own ? null : F.nearestStreet(mx, mz, 1), far = n ? n[1] : 40; if (far - w * 0.4 < alone) { alone = far - w * 0.4; door = i; }
                if ((q.l.fill || q.l.auto !== undefined) && far > 7) continue;                                                       // (a house nobody has a photo of: its fronts are the sides on a street)
                let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.openY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15);
                fronts.push(i); fy.push(m);
            }
            if (!fronts.length && door >= 0) { fronts.push(door); fy.push(frontY(F, poly, door)); }                                // (off every street: one side has the door and the windows)
            if (q.l.own) {                                                                        // (a landmark: the ground before its front, else the middle of what it stands on)
                let g = (y0 + top) / 2;
                if (q.l.face) { let best = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / w, nz = -(b[0] - a[0]) / w, v = (nx * q.l.face[0] + nz * q.l.face[1]) * Math.min(1, w / 4);
                    if (v > best) { best = v; g = -1e9; for (let t = 0; t <= 4; t++) g = Math.max(g, (q.l.green ? F.greenY : F.openY)(a[0] + (b[0] - a[0]) * t / 4 + nx * 1.5, a[1] + (b[1] - a[1]) * t / 4 + nz * 1.5)); } } }
                fronts.length = 0; fy.length = 0; fronts.push(0); fy.push(g + 0.15);
            }
            const st = F.streetNear(lx, lz); if (q.l.auto !== undefined) { const f = fillLook(PL, q.l.auto, area(piece), st.cls, lx + cx, lz + cz); q = { l: { ...q.l, n: q.l.lv || f.n, seed: f.seed } }; }
            lots.push({ poly: poly.map(p => [p[0] + cx, p[1] + cz]), cx: lx + cx, cz: lz + cz, fronts, fy, floors: q.l.n, y0: y0 - 0.6, shop: q.l.made && fronts.length ? q.l.made.shop : 0, cls: st.cls, nm: st.nm, dist: q.l.made ? q.l.made.dist : REAL, seed: q.l.seed, block: id });
        } }
    }
}
// (step 9) the same for everything outside those places (tools/lib/real-rest.mjs): a block may hold thousands of outlines (the countryside is one block), so every question
// "what stands near this house" goes through a grid, and the block itself is cut into windows of 96 m
function restBlock(PL, lots, Bk, cx, cz, F, id) {
    const CELL = 32, boxOf = q => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of q) { x0 = Math.min(x0, p.X); x1 = Math.max(x1, p.X); z0 = Math.min(z0, p.Y); z1 = Math.max(z1, p.Y); } return [x0 / S, z0 / S, x1 / S, z1 / S]; };
    const grid = () => { const M = new Map(); let stamp = 0; return {
        add(o, b) { o.gb = b; o.gs = 0; for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) { const k = i * 65536 + j, l = M.get(k); if (l) l.push(o); else M.set(k, [o]); } },
        near(b) { const out = []; stamp++; for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) for (const o of M.get(i * 65536 + j) || []) if (o.gs !== stamp) { o.gs = stamp; if (o.gb[0] <= b[2] && o.gb[2] >= b[0] && o.gb[1] <= b[3] && o.gb[3] >= b[1]) out.push(o); } return out; } }; };
    const G = grid(), Y = grid(), K = grid(), put = (l, Q) => { const q = { l, P: Q }; loc.push(q); G.add(q, boxOf(Q)); }, at = l => P(l.p.map(p => [p[0] - cx, p[1] - cz])), W = (Q) => U(Q).map(p => [p[0] + cx, p[1] + cz]), big = (qs) => { let b = null; for (const q of qs) if (!b || area(q) > area(b)) b = q; return b; };
    const loc = [], known = (b) => G.near(b).map(q => q.P).concat(Y.near(b).map(q => q.P)); for (const c of PL.clear) { const Q = P(c.map(p => [p[0] - cx, p[1] - cz])); Y.add({ P: Q }, boxOf(Q)); }
    // the places' own houses stand already: nothing over them; then the mosques, the map's outlines (a tower goes in a hand's width from its podium's walls), the traced ones
    for (const l of lots) if (PL.taken(l.cx, l.cz)) { const Q = P(l.poly.map(p => [p[0] - cx, p[1] - cz])); Y.add({ P: Q }, boxOf(Q)); }
    for (const l of PL.lots) if (l.auto === undefined) put(l, at(l));
    const A = grid(), parts = PL.lots.filter(l => l.auto !== undefined && !l.ms).map((l, i) => { const Q = at(l), o = { l, i, P: Q, a: area(Q), k: 0 }; A.add(o, boxOf(Q)); return o; });
    for (const p of parts) for (const q of A.near(p.gb)) if (q !== p && q.a >= p.a) { let o = 0; for (const c of clip(C.ClipType.ctIntersection, [p.P], [q.P])) o += area(c); if (o < p.a * 0.6) continue; if (q.a < p.a * 1.03 ? q.l.lv > p.l.lv || (q.l.lv === p.l.lv && q.i < p.i) : q.l.lv >= p.l.lv) p.k = null; else if (p.k !== null) p.k = -0.25; }
    // what is left of an outline once the houses that stand are cut out of it: with houses all inside it (holes) it is the outline of a whole group: only what is still a house of its own beside them
    const neg = q => C.Clipper.Area(q) < 0, room = (Q) => { const best = big(Q); let h = 0; for (const q of Q) if (neg(q)) h += area(q); if (h < (best ? area(best) : 0) * 0.3) return best; const O = offsetClosed(offsetClosed(Q, -2.5), 2.5); return O.some(neg) ? null : big(O); };
    const cutBy = (Qs, b, min, l) => { const N = known(b), best = N.length ? room(clip(C.ClipType.ctDifference, Qs, union(N))) : big(Qs); return best && area(best) > min ? [{ ...l, p: W(best) }, best] : null; };
    // a known outline may be a whole group of houses: cut into them (tools/lib/parcels.mjs)
    const cutLine = (p, u, m) => [[m - 9e3, m], [m, m + 9e3]].map(([s0, s1]) => clip(C.ClipType.ctIntersection, [P(p)], [P([[s0, -9e3], [s1, -9e3], [s1, 9e3], [s0, 9e3]].map(([s, t]) => [u[0] * s - u[1] * t, u[1] * s + u[0] * t]))]).map(U));
    const putCut = ([l, Q]) => { const q = l.grp ? U(Q) : null, most = q ? PL.most(q[0][0] + cx, q[0][1] + cz) : 0; if (!q || !isGroup(q, area(Q), most)) { put(l, Q); return; }
        const N = known(boxOf(Q)), U0 = N.length ? union(N) : null; parcels(q, most, l.auto, cutLine).forEach((r, k) => { let R = P(r); if (U0) { R = big(clip(C.ClipType.ctDifference, [R], U0)); if (!R || area(R) < 14) return; } put({ ...l, p: W(R), auto: l.auto * 17 + k * 101 + 3 }, R); }); };
    for (const e of parts.map(p => p.k === null ? null : cutBy(p.k ? offsetClosed([p.P], p.k) : [p.P], p.gb, 45, p.l))) if (e) putCut(e);
    for (const e of PL.lots.filter(l => l.ms).map(l => { const Q = at(l); return cutBy([Q], boxOf(Q), 32, l); })) if (e) putCut(e);
    // the made-up houses: as they are where nothing is known, cut to the room the real ones leave, gone where little is left
    const keep = lots.filter(l => {
        if (PL.taken(l.cx, l.cz)) return true; if (inClear(PL, l.cx, l.cz)) return false;
        const me = P(l.poly.map(p => [p[0] - cx, p[1] - cz])), b = boxOf(me), N = known(b), was = area(me); if (!N.length) return true;
        const best = room(offsetClosed(offsetClosed(clip(C.ClipType.ctDifference, [me], union(N)), -1.2), 1.2)); if (best && area(best) > was * 0.97) return true;
        if (best && area(best) > 40 && area(best) > was * 0.35) put({ p: W(best), n: l.floors, seed: l.seed, fill: true, made: l }, best); return false;
    });
    lots.length = 0; for (const l of keep) { lots.push(l); const b = boxOf(P(l.poly.map(p => [p[0] - cx, p[1] - cz]))); K.add({ poly: l.poly }, b); }
    const cutTo = (w, m, i, j, Q) => clip(C.ClipType.ctIntersection, [P([[i * w - m, j * w - m], [i * w + w + m, j * w - m], [i * w + w + m, j * w + w + m], [i * w - m, j * w + w + m]])], Q), kept = (M, k, f) => { let v = M.get(k); if (!v) M.set(k, v = f()); return v; };
    const WIN = 96, wins = new Map(), wide = new Map(), win = (i, j) => kept(wins, i * 65536 + j, () => cutTo(WIN, 100, i, j, kept(wide, (i >> 3) * 65536 + (j >> 3), () => cutTo(WIN * 8, 110, i >> 3, j >> 3, Bk))));      // (windows of 768 m first: the countryside has 100,000 corners)
    for (const real of loc) {
        const b = real.gb, B = win(Math.floor((b[0] + b[2]) / 2 / WIN), Math.floor((b[1] + b[3]) / 2 / WIN)); if (!B.length) continue;
        for (const piece of clip(C.ClipType.ctIntersection, [real.P], B)) {
            let q = real; if (area(piece) < (q.l.own ? 0.5 : 24)) continue; let poly = simplify(U(C.Clipper.CleanPolygon(piece, 0.05 * S)), 0.25); if (poly.length < 3) continue; if (signedArea(poly) < 0) poly.reverse();
            let lx = 0, lz = 0; for (const p of poly) { lx += p[0]; lz += p[1]; } lx /= poly.length; lz /= poly.length; const fronts = [], fy = []; let y0 = 1e9, top = -1e9, alone = 1e9, door = -1; for (const p of poly) { const y = F.openY(p[0], p[1]); y0 = Math.min(y0, y); top = Math.max(top, y); }
            for (let i = 0; i < poly.length && fronts.length < 24; i++) {
                const a = poly[i], c = poly[(i + 1) % poly.length], w = Math.hypot(c[0] - a[0], c[1] - a[1]); if (w < 0.9) continue; const mx = (a[0] + c[0]) / 2 + (c[1] - a[1]) / w * 1.6, mz = (a[1] + c[1]) / 2 - (c[0] - a[0]) / w * 1.6, m1 = [mx, mz, mx, mz];
                const n = F.nearestStreet(mx, mz, 1), far = n ? n[1] : 40, on = far <= 7; if (!on && far - w * 0.4 >= alone) continue; if (G.near(m1).some(o => o !== q && pip(o.l.p, mx + cx, mz + cz)) || K.near(m1).some(o => pip(o.poly, mx + cx, mz + cz))) continue; if (far - w * 0.4 < alone) { alone = far - w * 0.4; door = i; } if (!on) continue;
                let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.openY(a[0] + (c[0] - a[0]) * t / 4, a[1] + (c[1] - a[1]) * t / 4) + 0.15); fronts.push(i); fy.push(m);
            }
            if (!fronts.length && door >= 0) { fronts.push(door); fy.push(frontY(F, poly, door)); }
            if (q.l.own) { const g = fy.length ? Math.max(...fy) : (y0 + top) / 2 + 0.15; fronts.length = 0; fy.length = 0; fronts.push(0); fy.push(g); }
            const st = F.streetNear(lx, lz); if (q.l.auto !== undefined) { const f = fillLook(PL, q.l.auto, area(piece), st.cls, lx + cx, lz + cz); q = { l: { ...q.l, n: q.l.lv || f.n, seed: f.seed } }; }
            const M = q.l.made; lots.push({ poly: poly.map(p => [p[0] + cx, p[1] + cz]), cx: lx + cx, cz: lz + cz, fronts, fy, floors: q.l.n, y0: y0 - 0.6, shop: M && fronts.length ? M.shop : 0, cls: st.cls, nm: st.nm, dist: M ? M.dist : REAL, seed: q.l.seed, block: id });
        }
    }
    // two made-up houses on the same ground (the corners of old blocks): the bigger one stays, a real outline before a made-up one; a small one inside a big one only if it is taller (a tower on its podium); a landmark is never touched
    const T2 = grid(), gone = new Set(), all = lots.map((l, i) => { const Q = P(l.poly.map(p => [p[0] - cx, p[1] - cz])), o = { l, i, P: Q, a: area(Q), own: l.dist === REAL && (l.seed >>> 18 & 1) }; T2.add(o, boxOf(Q)); return o; });
    for (const o of all) if (o.l.floors) for (const q of T2.near(o.gb)) { if (q.i <= o.i || !q.l.floors || gone.has(o.i) || gone.has(q.i) || o.own || q.own) continue; const like = Math.min(o.a, q.a) >= Math.max(o.a, q.a) * 0.6, sm = o.a < q.a ? o : q, bg = sm === o ? q : o; if (!like && sm.l.floors > bg.l.floors) continue; let v = 0; for (const c of clip(C.ClipType.ctIntersection, [o.P], [q.P])) v += area(c); if (v < sm.a * (like ? 0.6 : 0.5)) continue; gone.add(!like ? sm.i : (o.l.dist === REAL) !== (q.l.dist === REAL) ? (o.l.dist === REAL ? q.i : o.i) : o.a >= q.a ? q.i : o.i); }
    if (gone.size) { const left = lots.filter((_, i) => !gone.has(i)); lots.length = 0; for (const l of left) lots.push(l); }
}
function buildBlock(id, rings, noPlaces, pre) {                    // rings: [outer, ...holes] as [[x, z], ...] in the game frame
    let seed = (id * 2654435761 + 97) >>> 0 || 1;
    const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of rings[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const F = frame(cx, cz, x0 - 60, z0 - 60, x1 + 60, z1 + 60);
    const local = rings.map(r => r.map(p => [p[0] - cx, p[1] - cz]));
    const Bk = local.map(P), outline = local[0];
    const sides = simplify(outline, 1.2);
    let bx = 0, bz = 0, bn = 0; for (const wild of [false, true]) if (!bn) for (const p of outline) if (wild || !wildAt(p[0] + cx + ORIGIN[0], p[1] + cz + ORIGIN[1])) { bx += p[0]; bz += p[1]; bn++; } bx /= bn; bz /= bn;      // (0.84.0: the middle of the part outside the open country: the Atlantic side moved the outskirts' middle)
    const dname = districtAt(bx + cx, bz + cz), D = DIST[dname], di = DIST_IDS.indexOf(dname);
    const ccw = signedArea(outline) > 0;
    // (pre: where this block's own lots are kept while a place in it is being drawn: making them is the slow part)
    const kept = pre && fs.existsSync(pre) ? JSON.parse(fs.readFileSync(pre, 'utf8')) : null, lots = kept || [];
    if (!kept) {
    const depth = (dname === 'marshan' ? 10 : dname === 'medina' ? 9 : dname === 'industrial' ? 24 : dname === 'dradeb' ? 10 : 13) + rnd() * 4;
    const ring = clip(C.ClipType.ctDifference, Bk, offsetClosed(Bk, -depth));
    // (0.84.0) the countryside is one piece of land with 60,000 corners: there only what is near is looked at (its corners in cells of 32 m, its rim in windows of 96 m, the houses so far in cells)
    const huge = local.reduce((n, o) => n + o.length, 0) > 12000, CELL = 32, segs = new Map(), tk = new Map(), wins = new Map(), key = (i, j) => (i + 32768) * 65536 + j + 32768, had = (M, k, f) => { let v = M.get(k); if (!v) M.set(k, v = f()); return v; };
    const over = (M, b, o) => { for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) had(M, key(i, j), () => []).push(o); };
    const boxP = q => { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const p of q) { if (p.X < a) a = p.X; if (p.X > c) c = p.X; if (p.Y < b) b = p.Y; if (p.Y > d) d = p.Y; } return [a / S, b / S, c / S, d / S]; };
    if (huge) for (const o of local) for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; over(segs, [Math.min(a[0], b[0]) - 0.4, Math.min(a[1], b[1]) - 0.4, Math.max(a[0], b[0]) + 0.4, Math.max(a[1], b[1]) + 0.4], [a, b]); }
    const winOf = (w, m, i, j, Q) => clip(C.ClipType.ctIntersection, [P([[i * w - m, j * w - m], [i * w + w + m, j * w - m], [i * w + w + m, j * w + w + m], [i * w - m, j * w + w + m]])], Q);
    const ringBy = (x, z) => { const i = Math.floor(x / 96), j = Math.floor(z / 96); return had(wins, key(i, j), () => winOf(96, 60, i, j, had(wins, 'w' + key(i >> 3, j >> 3), () => winOf(768, 80, i >> 3, j >> 3, ring)))); };
    const takenBy = (b) => { const out = new Set(); for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[2] / CELL); i++) for (let j = Math.floor(b[1] / CELL); j <= Math.floor(b[3] / CELL); j++) for (const o of tk.get(key(i, j)) || []) out.add(o); return [...out]; };
    const onOutline = (p) => { if (huge) { for (const [a, b] of segs.get(key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))) || []) if (distToSeg(p, a, b) < 0.35) return true; return false; }
        for (const o of local) for (let i = 0; i < o.length; i++) if (distToSeg(p, o[i], o[(i + 1) % o.length]) < 0.35) return true; return false; };
    let taken = [];
    const mine = [];
    for (let i = 0; i < sides.length; i++) {
        const a = sides[i], b = sides[(i + 1) % sides.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
        if (wildAt((a[0] + b[0]) / 2 + cx + ORIGIN[0], (a[1] + b[1]) / 2 + cz + ORIGIN[1])) continue;      // (0.84.0: no made-up houses in the open country)
        const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
        let facing = 0;                                                     // a side along a street (not the sea, a park's edge or the box)
        for (const t of [0.2, 0.5, 0.8]) { const n = F.nearestStreet(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1); if (n && n[1] < 2.5) facing++; }
        if (facing < 2) continue;
        const nx = ccw ? -dz : dz, nz = ccw ? dx : -dx;
        const k = Math.max(1, Math.round(len / ((dname === 'medina' ? 7 : dname === 'dradeb' ? 7.5 : dname === 'industrial' ? 30 : dname === 'villa' ? 16 : 11) + rnd() * 8)));
        for (let s = 0; s < k; s++) {
            const t0 = s / k, t1 = (s + 1) / k;
            const p0 = [a[0] + dx * len * t0, a[1] + dz * len * t0], p1 = [a[0] + dx * len * t1, a[1] + dz * len * t1];
            const dd = depth + 6;
            const wedge = P([p0, p1, [p1[0] + nx * dd, p1[1] + nz * dd], [p0[0] + nx * dd, p0[1] + nz * dd]]);
            const wb = huge ? boxP(wedge) : null, big = huge && (wb[2] - wb[0] > 100 || wb[3] - wb[1] > 100), near = huge ? takenBy(wb) : taken;
            let lot = clip(C.ClipType.ctIntersection, [wedge], huge && !big ? ringBy((wb[0] + wb[2]) / 2, (wb[1] + wb[3]) / 2) : ring);
            if (near.length) lot = clip(C.ClipType.ctDifference, lot, near);
            for (const piece of lot) if (area(piece) >= 22) { mine.push(piece); taken.push(piece); if (huge) over(tk, boxP(piece), piece); }
        }
        if (taken.length > 24 && !huge) taken = union(taken);
    }
    taken = union(taken);
    for (const rest of clip(C.ClipType.ctDifference, ring, taken)) if (area(rest) >= 40 && area(rest) < 1500 && !wildAt(rest[0].X / S + cx + ORIGIN[0], rest[0].Y / S + cz + ORIGIN[1])) mine.push(rest);
    const open = [0, 1, 2].flatMap(k => areasIn(k, x0, z0, x1, z1));      // parks, beaches, squares: no building
    for (const piece of mine) {
        const poly = simplify(U(C.Clipper.CleanPolygon(piece, 0.05 * S)), 0.25);
        if (poly.length < 3 || poly.length > 40) continue;
        let px0 = 1e9, pz0 = 1e9, px1 = -1e9, pz1 = -1e9;
        for (const p of poly) { px0 = Math.min(px0, p[0]); px1 = Math.max(px1, p[0]); pz0 = Math.min(pz0, p[1]); pz1 = Math.max(pz1, p[1]); }
        if (px1 - px0 > 70 || pz1 - pz0 > 70) continue;                 // leftover slivers along long sides are not buildings
        if (signedArea(poly) < 0) poly.reverse();
        const fronts = [];
        let lx = 0, lz = 0; for (const p of poly) { lx += p[0]; lz += p[1]; } lx /= poly.length; lz /= poly.length;
        if (open.length && inArea(open, lx + cx, lz + cz)) continue;
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2 && onOutline(a) && onOutline(b)) fronts.push(i); }
        if (fronts.length > 16) fronts.length = 16;
        const st = F.streetNear(lx, lz);
        const fy = fronts.map(i => { const a = poly[i], b = poly[(i + 1) % poly.length]; let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.landY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return m; });
        let floors = D.base + (st.cls <= 2 ? 2 : st.cls === 3 ? 1 : 0) + (fronts.length > 1 ? 1 : 0) + Math.floor(rnd() * 5) - 2;
        if (dname === 'centre' && st.cls <= 2 && rnd() < 0.06) floors += 6 + Math.floor(rnd() * 8);       // a few towers on the avenues
        let y0 = 1e9; for (const p of poly) y0 = Math.min(y0, F.landY(p[0], p[1]));
        const shop = fronts.length > 0 && rnd() < D.shops * (st.cls <= 3 ? 1.2 : 0.7) ? 1 : 0;
        lots.push({ poly: poly.map(p => [p[0] + cx, p[1] + cz]), cx: lx + cx, cz: lz + cz, fronts, fy, floors, y0: y0 - 0.6, shop, cls: st.cls, nm: st.nm, dist: di,
            seed: Math.floor(rnd() * 1e6), block: id, max: dname === 'centre' ? 24 : D.max, min: D.min });
    }
    if (Math.hypot(Math.max(x0, Math.min(x1, MANZEL.c[0])) - MANZEL.c[0], Math.max(z0, Math.min(z1, MANZEL.c[1])) - MANZEL.c[1]) < MANZEL.r)
        manzelFill(lots, local, outline, sides, cx, cz, F, rnd, DIST_IDS.indexOf('manzel'), id, open);
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < lots.length; i++) if (lots[i].floors < 15) lots[i].floors = Math.max(lots[i - 1].floors - 3, Math.min(lots[i - 1].floors + 3, lots[i].floors));
    for (const l of lots) l.floors = Math.max(l.min, Math.min(l.max, l.floors));
    if (pre) fs.writeFileSync(pre, JSON.stringify(lots));
    }
    if (!noPlaces) realBlock(lots, Bk, cx, cz, [x0, z0, x1, z1], F, id);
    const rest = noPlaces ? null : restOf([x0, z0, x1, z1], districtAt, RINGS); if (rest) restBlock(rest, lots, Bk, cx, cz, F, id);
    let fsum = 0, ymin = 1e9;
    for (const l of lots) { fsum += l.floors; ymin = Math.min(ymin, l.y0); }
    // the skyline seen from far: the outline of the block's buildings (merged), simple (10 m, at most 48 corners), its roof
    // cut into triangles here; a park or a square in the block stays open
    // (0.83.0: gaps up to 10 m closed: the real houses stand apart, a block gave three shapes instead of one, a third more triangles in the far city)
    const hulls = [], CLOSE = 5;
    if (lots.length) {
        const merged = offsetClosed(union(lots.filter(l => l.floors).map(l => P(l.poly.map(p => [p[0] - cx, p[1] - cz])))), CLOSE);
        for (const m of offsetClosed(merged, -CLOSE)) {
            if (area(m) < 250 || C.Clipper.Area(m) < 0) continue;
            const o = U(m);
            let tol = 10, hp = simplify(o, tol);
            while (hp.length > 48 && tol < 64) hp = simplify(o, tol *= 2);
            if (hp.length < 3 || hp.length > 48) continue;
            const flat = []; for (const q of hp) flat.push(q[0], q[1]);
            const tri = earcut(flat);
            let h = (fsum / lots.length) * 3.1 + 2.4, y = ymin;
            if (rest) { let n = 0, f = 0, y1 = 1e9, X0 = 1e9, Z0 = 1e9, X1 = -1e9, Z1 = -1e9; for (const q of o) { X0 = Math.min(X0, q[0]); X1 = Math.max(X1, q[0]); Z0 = Math.min(Z0, q[1]); Z1 = Math.max(Z1, q[1]); } for (const l of lots) { const u = l.cx - cx, v = l.cz - cz; if (u > X0 && u < X1 && v > Z0 && v < Z1 && pip(o, u, v)) { n++; f += l.floors; y1 = Math.min(y1, l.y0); } } if (n) { h = f / n * 3.1 + 2.4; y = y1; } }      // (step 9: a block of scattered houses: each group at its own height)
            if (tri.length) hulls.push({ p: hp.map(p => [p[0] + cx, p[1] + cz]), tri, h, y, d: di });
        }
    }
    return { lots, hulls };
}

// 0.9.0: Résidence Al Manzel 2 (a gated residence whose inner paths OpenStreetMap does not have): its block, within the
// residence, gets rows of 6-floor blocks (40 x 14 m, 16 m apart) along its longest side, clear of the street-front lots
function manzelFill(lots, local, outline, sides, cx, cz, F, rnd, di, id, open) {
    let best = 0, ax = 1, az = 0;
    for (let i = 0; i < sides.length; i++) { const a = sides[i], b = sides[(i + 1) % sides.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; ax = (b[0] - a[0]) / l; az = (b[1] - a[1]) / l; } }
    const inside = (x, z) => pip(outline, x, z) && !local.slice(1).some(h => pip(h, x, z));
    const clear = (x, z) => { for (const o of local) for (let i = 0; i < o.length; i++) if (distToSeg([x, z], o[i], o[(i + 1) % o.length]) < 24) return false; return true; };
    const W = 40, D = 14, SX = 52, SZ = 30, ox = MANZEL.c[0] - cx, oz = MANZEL.c[1] - cz;   // (rows as on the owner's satellite view)
    let n = 0;
    for (let v = -MANZEL.r; v <= MANZEL.r; v += SZ) for (let u = -MANZEL.r; u <= MANZEL.r; u += SX) {
        const mx = ox + ax * u - az * v, mz = oz + az * u + ax * v;          // the building's middle (block frame)
        if (Math.hypot(mx + cx - MANZEL.c[0], mz + cz - MANZEL.c[1]) > MANZEL.r) continue;
        const pts = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map(p => [mx + ax * p[0] - az * p[1], mz + az * p[0] + ax * p[1]]);
        if (!pts.every(p => inside(p[0], p[1]) && clear(p[0], p[1])) || (open.length && inArea(open, mx + cx, mz + cz))) continue;
        if (signedArea(pts) < 0) pts.reverse();
        let y = -1e9; for (const p of pts) y = Math.max(y, F.landY(p[0], p[1]));
        lots.push({ poly: pts.map(p => [p[0] + cx, p[1] + cz]), cx: mx + cx, cz: mz + cz, fronts: [0, 1, 2, 3], fy: [y + 0.15, y + 0.15, y + 0.15, y + 0.15], floors: 6,
            y0: y - 0.6, shop: 0, cls: 5, nm: 0, dist: di, seed: Math.floor(rnd() * 1e6), block: id, max: 6, min: 6 }); n++;
    }
    if (n) console.log('  Résidence Al Manzel 2:', n, 'buildings in block', id);
}

// ---------------------------------------------------------------- one tile: ground, curbs, props (the lots come from the blocks)
// ground kinds (src/world/world.js GROUND): 0 asphalt, 1 pavement, 2 block floor, 3 lane (cobbles), 4 lawn, 5 sand, 6 square, 7 quay
import { isleRoom } from './lib/isle-room.mjs';
import { medians } from './lib/median.mjs';
const GK = { asphalt: 0, pave: 1, yard: 2, lane: 3, green: 4, sand: 5, square: 6, quay: 7, setts: 11, plaza: 12, terrace: 13, apron: 14, verge: 4, bank: 4 };       // (11 to 13: 8 to 10 are the towns' earth and the game's own shore)
function buildTile(ti, tj, lotPolys, noPlaces) {
    let seed = ((ti - BOX_WEST) * 7919 + (tj - BOX_NORTH) * 104729 + 12345) >>> 0 || 1;     // (the old grid's numbers: 0.9.0 grew it west)
    const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
    const TX0 = BOX.x0 + ti * T - ORIGIN[0], TZ0 = BOX.z0 + tj * T - ORIGIN[1];
    const CX = TX0 + T / 2, CZ = TZ0 + T / 2, H = T / 2, MG = 70;
    const F = frame(CX, CZ, TX0 - MG, TZ0 - MG, TX0 + T + MG, TZ0 + T + MG);
    const { roads, JL, roadY, greenY } = F;
    const inTile = (x, z) => Math.abs(x) < H && Math.abs(z) < H;
    const TILE = [box(-H, -H, H, H)];
    const land = shift(clip(C.ClipType.ctIntersection, LAND, [box(TX0, TZ0, TX0 + T, TZ0 + T)]), -CX, -CZ);
    const local = (k) => areasIn(k, TX0, TZ0, TX0 + T, TZ0 + T);
    const AP = (list) => union(shift(list.map(a => a.P), -CX, -CZ));
    const greenA = local(0), beachA = local(1), squareA = local(2);
    // piers and breakwaters over the water (walkways, rock walls); in a place's `pontoons` the piers are what they are there: floating, narrow, low on the water
    const pierParts = [], floatParts = [], FLOATS = noPlaces ? [] : realPlaces().flatMap(q => q.pontoons || []);
    for (const p of PIERS) {
        let inside = false; for (const q of p.q) if (q[0] > TX0 - 60 && q[0] < TX0 + T + 60 && q[1] > TZ0 - 60 && q[1] < TZ0 + T + 60) { inside = true; break; }
        if (!inside) continue;
        const loc = p.q.map(q => [q[0] - CX, q[1] - CZ]);
        if (p.k === 'pier' && !p.a && FLOATS.some(f => pipW(f, p.q[0][0], p.q[0][1]))) { let l = 0; for (let i = 1; i < loc.length; i++) l += Math.hypot(loc[i][0] - loc[i - 1][0], loc[i][1] - loc[i - 1][1]); for (const x of offsetOpen([loc], l > 30 ? 1.35 : 0.55)) floatParts.push(x); continue; }
        if (p.a && loc.length > 3) pierParts.push(P(loc)); else for (const x of offsetOpen([loc], p.k === 'breakwater' ? 6 : 2.5)) pierParts.push(x);
    }
    if (!roads.length && !(lotPolys && lotPolys.length) && !pierParts.length && !floatParts.length && !(!noPlaces && realPlaces().some(q => (q.tiles || []).some(t => t[0] >= TX0 && t[0] < TX0 + T && t[1] >= TZ0 && t[1] < TZ0 + T)))) return null;
    const { asphaltParts, paveParts, laneParts } = streetParts(roads, JL);
    // outlines without their near-straight corners (within 10 cm): the 4 m street samples leave a corner at every one,
    // which made the pavements alone 15 MB; the 16 m cells still give heights along the streets
    const clean = (p) => C.Clipper.CleanPolygons(p, 0.1 * S);
    const asphaltAll = clean(union(asphaltParts)), streets = clean(union(paveParts.concat(asphaltParts)));
    const lanesAll = clean(clip(C.ClipType.ctDifference, union(laneParts), streets));
    const I = C.ClipType.ctIntersection, D = C.ClipType.ctDifference;
    const surf = {};
    surf.asphalt = clip(I, asphaltAll, TILE);
    surf.pave = clip(I, clip(D, streets, asphaltAll), TILE);
    surf.lane = clip(I, lanesAll, TILE);
    let open = clip(D, clip(I, land, TILE), union(streets.concat(lanesAll)));
    if (greenA.length) { const g = AP(greenA); surf.green = clip(I, open, g); open = clip(D, open, g); }
    if (beachA.length) { const g = AP(beachA); surf.sand = clip(I, open, g); open = clip(D, open, g); }
    if (squareA.length) { const g = AP(squareA); surf.square = clip(I, open, g); open = clip(D, open, g); }
    surf.yard = open;
    // (0.84.0) the open country: grass and scrub up to 5 m from the houses, not a town's yards
    const WILD = WILD_RECTS.filter(r => r[0] - ORIGIN[0] < TX0 + T && r[2] - ORIGIN[0] > TX0 && r[1] - ORIGIN[1] < TZ0 + T && r[3] - ORIGIN[1] > TZ0).map(r => box(r[0] - ORIGIN[0] - CX, r[1] - ORIGIN[1] - CZ, r[2] - ORIGIN[0] - CX, r[3] - ORIGIN[1] - CZ));
    if (WILD.length && open.length) {
        const near = offsetClosed(union((lotPolys || []).map(f => { const q = []; for (let i = 0; i < f.length; i += 2) q.push([f[i] - CX, f[i + 1] - CZ]); const p = P(q); if (C.Clipper.Area(p) < 0) p.reverse(); return p; })), 5), g = clip(D, clip(I, open, union(WILD)), near.concat(noPlaces ? [] : realPlaces().filter(q => q.box[0] < TX0 + T && q.box[2] > TX0 && q.box[1] < TZ0 + T && q.box[3] > TZ0).flatMap(q => (q.paved || []).concat(q.aprons || []).map(r => { const p = P(r.map(c => [c[0] - CX, c[1] - CZ])); if (C.Clipper.Area(p) < 0) p.reverse(); return p; }))));
        if (g.length) { surf.green = union((surf.green || []).concat(g)); surf.yard = clip(D, open, g); }
    }
    // (step 8) in a popular place: what lies between the houses is paved, and its streets are cobbled where the real ones are
    const PLS = noPlaces ? [] : realPlaces().filter(q => q.box[0] < TX0 + T && q.box[2] > TX0 && q.box[1] < TZ0 + T && q.box[3] > TZ0);
    const loc2 = (g) => P(g.map(p => [p[0] - CX, p[1] - CZ])), levels = PLS.flatMap(q => q.level || []);
    for (const q of PLS) if (q.lawns) { const g = clip(D, q.lawns.map(loc2), (q.paved || []).map(loc2)), from = surf.yard.concat(surf.square || []); surf.green = union((surf.green || []).concat(clip(I, from, g))); surf.yard = clip(D, surf.yard, g); if (surf.square) surf.square = clip(D, surf.square, g); }
    // a terrace: level across, as high as the street it lies along (its `line`), whatever the hill does under it
    if (levels.length) { const g = levels.map(l => loc2(l.p)); surf.terrace = union(['yard', 'square', 'green', 'pave', 'plaza'].flatMap(k => surf[k] ? clip(I, surf[k], g) : [])); for (const k of ['yard', 'square', 'green', 'pave', 'plaza']) if (surf[k]) surf[k] = clip(D, surf[k], g); }
    // (0.84.0: in the open country what the map calls a park or a wood is paved too where a place says so)
    if (WILD.length && surf.green) for (const q of PLS) if (q.paved && q.paved.length && wildAt(q.box[0] + ORIGIN[0], q.box[1] + ORIGIN[1])) { const rg = union(q.paved.map(r => { const p = loc2(r); if (C.Clipper.Area(p) < 0) p.reverse(); return p; })); surf.yard = surf.yard.concat(clip(I, surf.green, rg)); surf.green = clip(D, surf.green, rg); }
    for (const q of PLS) { const rg = (q.paved || [q.region]).map(loc2); if (!rg.length) continue; surf.plaza = union((surf.plaza || []).concat(clip(I, surf.yard.concat(surf.square || []), rg))); surf.yard = clip(D, surf.yard, rg); if (surf.square) surf.square = clip(D, surf.square, rg); if (surf.pave) { surf.plaza = surf.plaza.concat(clip(I, surf.pave, rg)); surf.pave = clip(D, surf.pave, rg); } }
    // (a harbour's ground: concrete, as its quays)
    for (const q of PLS) if (q.aprons) { const g = q.aprons.map(loc2); surf.apron = union((surf.apron || []).concat(clip(I, surf.yard, g))); surf.yard = clip(D, surf.yard, g); }
    // (0.85.0) the hillside over La Corniche
    const ONHILL = !noPlaces && RESTED && TX0 < -330 && TX0 + T > -1960 && TZ0 < -970 && TZ0 + T > -1620;
    if (ONHILL && surf.yard.length) {
        const up = (p) => { if (C.Clipper.Area(p) < 0) p.reverse(); return p; }, near = offsetClosed(union((lotPolys || []).map(f => { const q = []; for (let i = 0; i < f.length; i += 2) q.push([f[i] - CX, f[i + 1] - CZ]); return up(P(q)); })), 4);
        const g = clip(D, clip(I, surf.yard, [up(loc2(HILL))]), near.concat(PLS.map(q => up(loc2(q.region))))); if (g.length) { surf.bank = g; surf.yard = clip(D, surf.yard, g); }
    }
    // (step 9) the planted strip in the middle of an avenue, inside its kerbstones (tools/lib/median.mjs); the places made by hand keep their own
    const MED = RESTED && !noPlaces ? medians(roads) : null;
    if (MED && MED.quads.length) {
        const g0 = clip(D, clip(I, union(MED.quads.map(q => { const p = P(q); if (C.Clipper.Area(p) < 0) p.reverse(); return p; })), TILE), offsetClosed(asphaltAll, 0.28).concat(lanesAll, PLS.map(q => loc2(q.region)))), g = offsetClosed(offsetClosed(g0, -0.3), 0.3);
        if (g.length) { surf.verge = clip(I, union(['pave', 'yard', 'green', 'square'].flatMap(k => surf[k] || [])), g); for (const k of ['pave', 'yard', 'green', 'square']) if (surf[k]) surf[k] = clip(D, surf[k], g); }
    }
    // (0.85.0) the roundabouts' islands: inside a kerbstone 35 cm wide one smooth lawn, its height drawn from the whole kerb round it (the nearest street's alone broke it in the middle),
    // level round a fountain (places/isles-line.js). They were pavement with a patch of yard or lawn
    const ISL = [];
    if (!noPlaces) for (const [ix, iz, ir] of ISLES) {
        if (ix + ir + 6 < TX0 || ix - ir - 6 > TX0 + T || iz + ir + 6 < TZ0 || iz - ir - 6 > TZ0 + T) continue;
        const c = P([[ix - CX, iz - CZ]])[0]; let hole = null, ha = 1e18; for (const p of asphaltAll) { const a = Math.abs(C.Clipper.Area(p)); if (a < ha && C.Clipper.PointInPolygon(c, p)) { ha = a; hole = p; } }
        if (!hole || C.Clipper.Area(hole) > 0) { console.log('no island at', ix.toFixed(0), iz.toFixed(0)); continue; }
        const g = clip(D, offsetClosed([hole.slice().reverse()], -0.35), lanesAll), q = U(hole), rim = []; if (!g.length) continue;
        for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; rim.push([x, z, roadY(x, z) + 0.15]); } }
        const lawnY = (x, z) => { let s = 0, w = 0; for (const [rx, rz, y] of rim) { const d = (rx - x) * (rx - x) + (rz - z) * (rz - z) + 1e-3, k = 1 / (d * Math.sqrt(d)); s += y * k; w += k; } return s / w; };
        const B = BASINS.find(b => Math.hypot(b.x - ix, b.z - iz) < ir), bx = B ? B.x - CX : 0, bz = B ? B.z - CZ : 0, by = B ? lawnY(bx, bz) : 0;
        const yf = B ? (x, z) => { const d = Math.hypot(x - bx, z - bz), t = Math.max(0, Math.min(1, (d - B.r) / B.ease)), k = t * t * (3 - 2 * t); return by * (1 - k) + (k ? lawnY(x, z) * k : 0); } : lawnY;
        const all = clip(I, union(['pave', 'yard', 'green', 'square', 'verge', 'bank'].flatMap(k => surf[k] || [])), g), disc = B ? [P(Array.from({ length: 40 }, (_, k) => [bx + Math.cos(k / 40 * 6.2832) * B.r, bz + Math.sin(k / 40 * 6.2832) * B.r]))] : null;
        if (disc && C.Clipper.Area(disc[0]) < 0) disc[0].reverse(); for (const k of ['pave', 'yard', 'green', 'square', 'verge', 'bank']) if (surf[k]) surf[k] = clip(D, surf[k], g);
        ISL.push({ x: ix - CX, z: iz - CZ, r: ir, yf, B, lawn: disc ? clip(D, all, disc) : all, floor: disc ? clip(I, all, disc) : null });
    }
    if (pierParts.length) surf.quay = clip(D, clip(I, union(pierParts), TILE), union(land.concat(streets)));
    if (floatParts.length) surf.float = clip(D, clip(D, clip(I, union(floatParts), TILE), union(land.concat(streets))), surf.quay || []);
    // heights: streets and everything near them follow the street surface; a beach slopes down to the water
    const QUAY = SEA + 2.0, FLOAT = SEA + 0.62;
    // (step 8, group 3) a place's `slopes` (see SLOPES at the top)
    const streetW = (x, z) => roadY(x - CX, z - CZ), SLP = SLOPES.filter(s => s.box4[0] < TX0 + T && s.box4[2] > TX0 && s.box4[1] < TZ0 + T && s.box4[3] > TZ0).map(s => ({ ...s, loc: loc2(s.p) }));
    const slopeY = (s, x, z) => slopeH(s, x + CX, z + CZ, streetW), slopeAt = (x, z) => { for (const s of SLP) if (pipW(s.p, x + CX, z + CZ)) return s; return null; };
    const sandY = (x, z) => { const [y, d] = F.roadYD(x, z); const k = Math.max(0, Math.min(1, (d - 6) / 35)), s = k * k * (3 - 2 * k); return Math.max(SEA + 0.08, (y + 0.15) * (1 - s) + (SEA + 0.08) * s); };
    const lvlY = (x, z) => {
        let best = 1e9, y = 0; const wx = x + CX, wz = z + CZ;
        for (const l of levels) for (let i = 1; i < l.line.length; i++) {
            const a = l.line[i - 1], b = l.line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((wx - a[0]) * dx + (wz - a[1]) * dz) / (dx * dx + dz * dz))), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - wx, pz - wz);
            if (d < best) { best = d; y = roadY(px - CX, pz - CZ) + 0.15; }
        }
        return y;
    };
    const yOf = { terrace: lvlY, asphalt: (x, z) => roadY(x, z), setts: (x, z) => roadY(x, z), plaza: (x, z) => wildAt(x + CX + ORIGIN[0], z + CZ + ORIGIN[1]) ? greenY(x, z) : roadY(x, z) + 0.15, pave: (x, z) => roadY(x, z) + 0.15, lane: (x, z) => roadY(x, z) + 0.15, yard: (x, z) => F.landY(x, z) + 0.15,
        green: greenY, square: (x, z) => roadY(x, z) + 0.15, sand: sandY, quay: () => QUAY, float: () => FLOAT, apron: (x, z) => roadY(x, z) + 0.15, verge: (x, z) => roadY(x, z) + 0.15, bank: (x, z) => F.landY(x, z) + 0.15 };
    const CELLS = { terrace: 16, asphalt: 16, setts: 16, plaza: 16, pave: 16, lane: 16, square: 16, yard: 32, green: 32, sand: 32, quay: 32, float: 32, apron: 32, verge: 16 };
    function cellMesh(paths, yf, CELL) {
        const pos = [], idx = [];
        if (!paths || !paths.length) return { pos, idx };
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
                for (let i = 0; i < flat.length; i += 2) { const x = flat[i], z = flat[i + 1]; pos.push(x, yf(x, z), z); }
                for (let i = 0; i < tri.length; i += 3) idx.push(base + tri[i], base + tri[i + 2], base + tri[i + 1]);
            }
        }
        return { pos, idx };
    }
    const meshes = [], ASPH = surf.asphalt;
    if (PLS.length) { const st = PLS.flatMap(q => q.setts.map(g => P(g.map(p => [p[0] - CX, p[1] - CZ])))); surf.setts = clip(I, ASPH, st); surf.asphalt = clip(D, ASPH, st); }
    if (SLP.length) for (const k of ['yard', 'green', 'square', 'plaza', 'apron']) if (surf[k] && surf[k].length) { for (const s of SLP) { const g = clip(I, surf[k], [s.loc]); if (!g.length) continue; const m = cellMesh(g, (x, z) => slopeY(s, x, z), 16); if (m.idx.length) meshes.push({ kind: GK[k], ...m }); surf[k] = clip(D, surf[k], [s.loc]); } }
    if (surf.float && surf.float.length) { const m = cellMesh(surf.float, yOf.float, 32); if (m.idx.length) meshes.push({ kind: GK.quay, ...m }); }
    if (surf.yard && surf.yard.length && HILLY.some(q => q.on && q.b[0] < TX0 + T && q.b[2] > TX0 && q.b[1] < TZ0 + T && q.b[3] > TZ0) || RESTED) CELLS.yard = CELLS.bank = 16;      // (a hillside)
    if (WILD.length && (beachA.length || clip(I, land, TILE).reduce((s, p) => s + C.Clipper.Area(p), 0) / (S * S) < T * T * 0.995)) CELLS.green = CELLS.yard = 16;      // (the banks above a beach, the cliffs: their walls are cut at the same cells)
    for (const k of Object.keys(GK)) if (surf[k] && surf[k].length) { const m = cellMesh(surf[k], yOf[k], CELLS[k]); if (m.idx.length) meshes.push({ kind: GK[k], ...m }); }
    for (const l of ISL) for (const [g, kind, c] of [[l.lawn, GK.green, 8], [l.floor, GK.plaza, 16]]) if (g && g.length) { const m = cellMesh(g, l.yf, c); if (m.idx.length) meshes.push({ kind, ...m }); }
    // the ground as drawn, for what stands on it: lamps, palms, trees and parked cars go exactly on the triangle under them
    // (the one nearest the height they would have: bridges), else that height (the game's terrain there)
    const DG = new Map();
    meshes.forEach((m, mi) => { const P = m.pos, I = m.idx;
        for (let i = 0; i < I.length; i += 3) {
            const xs = [P[I[i] * 3], P[I[i + 1] * 3], P[I[i + 2] * 3]], zs = [P[I[i] * 3 + 2], P[I[i + 1] * 3 + 2], P[I[i + 2] * 3 + 2]];
            for (let a = Math.floor(Math.min(...xs) / 8); a <= Math.floor(Math.max(...xs) / 8); a++) for (let b = Math.floor(Math.min(...zs) / 8); b <= Math.floor(Math.max(...zs) / 8); b++) {
                const k = a * 65536 + b; let L = DG.get(k); if (!L) DG.set(k, L = []); L.push(mi, i);
            }
        } });
    function drawnAt(x, z, hint) {
        const sl = SLP.length ? slopeAt(x, z) : null; if (sl) hint = slopeY(sl, x, z);
        const L = DG.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8)); if (!L) return hint;
        let best = 3, by = hint;
        for (let q = 0; q < L.length; q += 2) {
            const P = meshes[L[q]].pos, I = meshes[L[q]].idx, i = L[q + 1], a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
            const d = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(d) < 1e-9) continue;
            const u = ((P[b + 2] - P[c + 2]) * (x - P[c]) + (P[c] - P[b]) * (z - P[c + 2])) / d, v = ((P[c + 2] - P[a + 2]) * (x - P[c]) + (P[a] - P[c]) * (z - P[c + 2])) / d, w = 1 - u - v;
            if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
            const y = P[a + 1] * u + P[b + 1] * v + P[c + 1] * w; if (Math.abs(y - hint) < best) { best = Math.abs(y - hint); by = y; }
        }
        return by;
    }
    // an edge cut where it crosses the 16 m cells' lines: its pieces then share their ends with the ground's own vertices
    // (same heights), so a kerb or a wall follows the street up and down the hills with no slit (outlines are simplified:
    // one edge can run along a whole street)
    const cellCuts = (a, b, cell, out) => {
        out.length = 0; out.push(0, 1);
        for (let axis = 0; axis < 2; axis++) {
            const p0 = a[axis], p1 = b[axis]; if (Math.abs(p1 - p0) < 1e-6) continue;
            for (let g = Math.ceil(Math.min(p0, p1) / cell) * cell; g < Math.max(p0, p1); g += cell) { const t = (g - p0) / (p1 - p0); if (t > 1e-4 && t < 1 - 1e-4) out.push(t); }
        }
        out.sort((x, y) => x - y);
        return out;
    };
    const TS = [];
    const curbs = [];
    for (const p of ASPH) {
        const q = U(p);
        for (let i = 0; i < q.length; i++) {
            const a = q[i], b = q[(i + 1) % q.length];
            if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
            if (Math.abs(a[0]) > H - 0.05 && Math.abs(b[0]) > H - 0.05 && Math.sign(a[0]) === Math.sign(b[0])) continue;   // the tile's own edge
            if (Math.abs(a[1]) > H - 0.05 && Math.abs(b[1]) > H - 0.05 && Math.sign(a[1]) === Math.sign(b[1])) continue;
            cellCuts(a, b, 16, TS);
            for (let k = 1; k < TS.length; k++) {
                const t0 = TS[k - 1], t1 = TS[k], x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
                if (Math.hypot(x1 - x0, z1 - z0) < 0.02) continue;
                curbs.push(x0, roadY(x0, z0), z0, x1, roadY(x1, z1), z1);
            }
        }
    }
    // walls where the land (or a quay) ends at the water: from its edge down under the surface
    const walls = [];
    // a wall piece where the land (or a quay) ends at the water, the water on its right
    const wallPiece = (a, b, topOf) => {
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return;
        const ya = topOf(a[0], a[1]), yb = topOf(b[0], b[1]);
        if (Math.min(ya, yb) < SEA + 0.45) return;                             // a beach meets the water: no wall
        const mx = (a[0] + b[0]) / 2 + CX, mz = (a[1] + b[1]) / 2 + CZ;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
        const sR = !onLand(mx + nx * 0.6, mz + nz * 0.6), sL = !onLand(mx - nx * 0.6, mz - nz * 0.6);
        if (!sR && !sL) return;                                                 // not at the water
        if (sR) walls.push(a[0], ya, a[1], b[0], yb, b[1]); else walls.push(b[0], yb, b[1], a[0], ya, a[1]);
    };
    const wallsOf = (paths, topOf) => {
        for (const p of paths) {
            const q = U(p);
            for (let i = 0; i < q.length; i++) {
                const a = q[i], b = q[(i + 1) % q.length];
                if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
                if (Math.abs(a[0]) > H - 0.05 && Math.abs(b[0]) > H - 0.05 && Math.sign(a[0]) === Math.sign(b[0])) continue;
                if (Math.abs(a[1]) > H - 0.05 && Math.abs(b[1]) > H - 0.05 && Math.sign(a[1]) === Math.sign(b[1])) continue;
                cellCuts(a, b, WILD.length ? CELLS.green : 32, TS);             // pieces at the cells of the ground beside it
                for (let k = 1; k < TS.length; k++) {
                    const t0 = TS[k - 1], t1 = TS[k];
                    wallPiece([a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], topOf);
                }
            }
        }
    };
    const landTop = (x, z) => { const s = SLP.length ? slopeAt(x, z) : null; if (s) return slopeY(s, x, z); if (beachA.length && inArea(beachA, x + CX, z + CZ)) return sandY(x, z); return F.landY(x, z) + 0.15; };
    wallsOf(clip(I, land, TILE), landTop);
    if (surf.quay && surf.quay.length) wallsOf(surf.quay, () => QUAY); if (surf.float && surf.float.length) wallsOf(surf.float, () => FLOAT);

    const lamps = [], palms = [], parked = [], trees = [];
    const isFree = (list, x, z, d) => !list.some(p => (p[0] - x) ** 2 + (p[2] - z) ** 2 < d * d);
    // what makes sense: nothing stands on a street's asphalt (any street, junction plazas too) or a lane, or in a building
    const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
    const SEGC = 16, SEGG = new Map();                  // street segments in 16 m cells (fast "on a street?" questions)
    for (const r of roads) { const p = r.pts; for (let i = 1; i < p.length; i++) {
        const m = r.hw + 3, i0 = Math.floor((Math.min(p[i - 1][0], p[i][0]) - m) / SEGC), i1 = Math.floor((Math.max(p[i - 1][0], p[i][0]) + m) / SEGC);
        const j0 = Math.floor((Math.min(p[i - 1][2], p[i][2]) - m) / SEGC), j1 = Math.floor((Math.max(p[i - 1][2], p[i][2]) + m) / SEGC);
        for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = a * 4096 + b; let l = SEGG.get(k); if (!l) SEGG.set(k, l = []); l.push(r, i); }
    } }
    function onAsphalt(x, z, m, except) {
        for (const J of JL) if (J.r > 4 && (J.x - x) ** 2 + (J.z - z) ** 2 < (J.r + m) ** 2) return true;
        const l = SEGG.get(Math.floor(x / SEGC) * 4096 + Math.floor(z / SEGC)); if (!l) return false;
        for (let q = 0; q < l.length; q += 2) {
            const r = l[q], i = l[q + 1]; if (r === except) continue;
            if (segDist(x, z, r.pts[i - 1][0], r.pts[i - 1][2], r.pts[i][0], r.pts[i][2]) < r.hw + m) return true;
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
        if (r.lane) continue;
        const avenue = r.cls <= 2 && !r.ra && /avenue|boulevard|place|corniche|mohammed vi/i.test(r.name);
        if (r.cls <= 3 && r.pv > 0.8) along(r, 26, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + 0.6, px = x - dz * o * s, pz = z + dx * o * s;
                if (inTile(px, pz) && !nearJunction(px, pz, 3) && isFree(lamps, px, pz, 12) && !onAsphalt(px, pz, 0.3) && lotDist(px, pz) > 0.5) lamps.push([px, drawnAt(px, pz, roadY(px, pz) + 0.15), pz, dz * s, -dx * s]);
            }
        });
        else if (r.cls <= 6 && r.pv >= 0.9) along(r, 34, (x, y, z, dx, dz) => {            // smaller streets: one side, further apart
            const s = (r.id & 1) ? 1 : -1, o = r.hw + Math.min(0.5, r.pv * 0.5), px = x - dz * o * s, pz = z + dx * o * s;
            if (inTile(px, pz) && !nearJunction(px, pz, 2) && isFree(lamps, px, pz, 16) && !onAsphalt(px, pz, 0.25) && lotDist(px, pz) > 0.35) lamps.push([px, drawnAt(px, pz, roadY(px, pz) + 0.15), pz, dz * s, -dx * s]);
        });
        if (avenue) along(r, 13, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + 1.4, px = x - dz * o * s, pz = z + dx * o * s;
                if (inTile(px, pz) && !nearJunction(px, pz, 4) && isFree(lamps, px, pz, 4) && isFree(palms, px, pz, 9) && !onAsphalt(px, pz, 0.9) && lotDist(px, pz) > 1.2) palms.push([px, drawnAt(px, pz, roadY(px, pz) + 0.15), pz, rnd() * 6.28, !PALM_ST.has(r.name)]);   // (0.16.19: [4] true = a tree here)
            }
        });
        if (r.cls >= 2 && r.cls <= 6 && !r.ra && r.hw >= 3.0) along(r, 6.2, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                if (rnd() < 0.62) continue;
                if (r.hw < 3.6 && s < 0) continue;                                  // narrow streets: one side only
                const o = r.hw - 1.15, px = x - dz * o * s, pz = z + dx * o * s;
                if (r.hw < 4.6 && s < 0 && r.one) continue;
                if (!inTile(px, pz) || nearJunction(px, pz, 9) || !isFree(parked, px, pz, 5.6)) continue;
                // the whole car (both ends) clear of every other street and of buildings
                if (onAsphalt(px + dx * 2.2, pz + dz * 2.2, 0.4, r) || onAsphalt(px - dx * 2.2, pz - dz * 2.2, 0.4, r) || lotDist(px, pz) < 1.2) continue;
                parked.push([px, drawnAt(px, pz, roadY(px, pz)), pz, Math.atan2(dx * s, dz * s)]);
            }
        });
    }
    // (step 9) along the middle of an avenue's planted strip: its palms where the street has palms, else trees; first in the file, so that the game keeps these when it thins the trees out
    const mid = []; if (MED) for (const [px, pz, w, r] of MED.spots) {
        if (w < 1.5 || w > 14 || !inTile(px, pz) || nearJunction(px, pz, 3) || onAsphalt(px, pz, 0.55) || !isFree(lamps, px, pz, 2.5) || !isFree(palms, px, pz, 8) || !isFree(mid, px, pz, 8) || lotDist(px, pz) < 2.5 || PLS.some(q => pip(q.region, px + CX, pz + CZ))) continue;
        const y = drawnAt(px, pz, roadY(px, pz) + 0.15); if (PALM_ST.has(r.name)) palms.push([px, y, pz, (px * 7 + pz * 3) % 6.28, false]); else mid.push([px, y, pz, (Math.round(px * 7 + pz * 13) & 255), Math.min(2.4, 1.5 + w * 0.2)]);
    }
    // (0.85.0) the islands' own: a palm or a tree in the middle of a small one, three palms in the middle of a big one and a ring of trees or palms half way out
    const isle = (l, dx, dz, palm, R) => { const px = l.x + dx, pz = l.z + dz; if (!inTile(px, pz) || onAsphalt(px, pz, 1.6) || !isFree(lamps, px, pz, 2.5) || !isFree(palms, px, pz, 3) || !isFree(mid, px, pz, 5)) return; const y = drawnAt(px, pz, l.yf(px, pz)); if (palm) palms.push([px, y, pz, (px * 7 + pz * 3) % 6.28, false]); else mid.push([px, y, pz, (Math.round(px * 7 + pz * 13) & 255), R]); };
    for (const l of ISL) { const u = Math.abs(Math.sin((l.x + CX) * 12.9898 + (l.z + CZ) * 78.233) * 43758.5453) % 1; if (l.B) { for (let k = 0; k < 10; k++) { const a = u * 6.28 + k * 0.6283, d = l.r - 4.2; isle(l, Math.cos(a) * d, Math.sin(a) * d, k % 2 === 0, 2.6); } continue; }
        if (l.r < 9) isle(l, 0, 0, u < 0.5, Math.min(2.8, l.r * 0.55)); else for (let k = 0; k < 3; k++) isle(l, Math.cos(u * 6 + k * 2.094) * 1.9, Math.sin(u * 6 + k * 2.094) * 1.9, true, 0);
        if (l.r >= 12) { const d = l.r * 0.66, n = Math.round(d * 6.28 / 13); for (let k = 0; k < n; k++) isle(l, Math.cos(u * 6 + k / n * 6.2832) * d, Math.sin(u * 6 + k / n * 6.2832) * d, u > 0.6, 2.7); } }
    // street trees: ordinary streets with a real pavement (not the medina, few in the industrial zone), every 11-16 m,
    // where the pavement is free; the crown is no wider than the room before the building
    for (const r of roads) {
        if (r.lane || r.cls < 2 || r.cls > 5 || r.ra || r.pv < 2.5 || /avenue|boulevard|place|corniche|mohammed vi/i.test(r.name)) continue;
        const pave = r.pv;
        along(r, 11 + rnd() * 5, (x, y, z, dx, dz) => {
            for (const s of [1, -1]) {
                const o = r.hw + pave * 0.55, px = x - dz * o * s, pz = z + dx * o * s;
                if (!inTile(px, pz)) continue;
                const d = districtAt(px + CX, pz + CZ);
                if (d === 'medina' || (d === 'mghogha' && rnd() < 0.7) || rnd() < (d === 'marshan' ? 0.2 : 0.4)) continue;
                if (nearJunction(px, pz, 6) || !isFree(lamps, px, pz, 3.5) || !isFree(palms, px, pz, 6) || !isFree(trees, px, pz, 9)) continue;
                if (onAsphalt(px, pz, 1.0)) continue;
                const room = lotDist(px, pz); if (room < 1.6) continue;
                trees.push([px, drawnAt(px, pz, roadY(px, pz) + 0.15), pz, Math.floor(rnd() * 255), Math.min(2.8, room + 0.7)]);
            }
        });
    }
    // trees in parks, gardens and woods (a lawn has a few, a wood many), never on a path or a street
    const DENSE = { wood: 7, forest: 7, scrub: 10, park: 12, garden: 11, cemetery: 16, recreation_ground: 22, grass: 26, meadow: 30, playground: 18 };
    for (const a of greenA) {
        const step = DENSE[a.kind]; if (!step) continue;
        for (let z = Math.ceil(Math.max(a.z0, TZ0) / step) * step; z < Math.min(a.z1, TZ0 + T); z += step) for (let x = Math.ceil(Math.max(a.x0, TX0) / step) * step; x < Math.min(a.x1, TX0 + T); x += step) {
            const px = x - CX + (rnd() - 0.5) * step * 0.8, pz = z - CZ + (rnd() - 0.5) * step * 0.8;
            if (!inTile(px, pz) || !pip(a.q, px + CX, pz + CZ) || !onLand(px + CX, pz + CZ)) continue;
            if (onAsphalt(px, pz, 2.2) || !isFree(trees, px, pz, step * 0.55) || !isFree(lamps, px, pz, 3)) continue;
            const room = lotDist(px, pz); if (room < 3) continue;
            if (rnd() < 0.15 && a.kind !== 'wood' && a.kind !== 'forest') { if (isFree(palms, px, pz, 6)) palms.push([px, drawnAt(px, pz, greenY(px, pz)), pz, rnd() * 6.28, true]); continue; }   // (0.16.19: a tree, not a palm)
            const wild = wildAt(px + CX + ORIGIN[0], pz + CZ + ORIGIN[1]) && step <= 12;       // (0.84.0: the woods of the cape: big crowns: src/world/props.js `pine`)
            trees.push([px, drawnAt(px, pz, greenY(px, pz)), pz, Math.floor(rnd() * 255), wild ? Math.min(room, 4.2 + rnd() * 1.8) : Math.min(3.6, 1.8 + rnd() * 1.6, room)]);
        }
    }
    // (0.84.0) the open country between the mapped woods: a tree here and there
    if (WILD.length || ONHILL) for (let z = Math.ceil(TZ0 / 38) * 38; z < TZ0 + T; z += 38) for (let x = Math.ceil(TX0 / 38) * 38; x < TX0 + T; x += 38) {
        const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, u = h - Math.floor(h), v = (u * 97.31) % 1; if (u > 0.62) continue; const wx = x + (u - 0.3) * 40, wz = z + (v - 0.5) * 26, px = wx - CX, pz = wz - CZ;
        if (!inTile(px, pz) || !(wildAt(wx + ORIGIN[0], wz + ORIGIN[1]) || ONHILL && onHill(wx, wz)) || !onLand(wx, wz) || inArea(greenA, wx, wz) || inArea(beachA, wx, wz) || inArea(squareA, wx, wz) || terrainBin(wx, wz) < SEA + 5) continue;
        if (onAsphalt(px, pz, 3) || !isFree(trees, px, pz, 14) || !isFree(lamps, px, pz, 4) || lotDist(px, pz) < 4) continue; trees.push([px, drawnAt(px, pz, greenY(px, pz)), pz, Math.floor(v * 255), 2.2 + u * 2.6]);
    }
    // its scrub, in patches: a radius under 1.4 m says shrub (src/world/props.js `shrub`)
    if (WILD.length || ONHILL) {
        const MOWN = { pitch: 1, garden: 1, playground: 1, cemetery: 1, grave_yard: 1, recreation_ground: 1 }, mown = greenA.filter(a => MOWN[a.kind]), flat = PLS.flatMap(q => (q.paved || []).concat(q.aprons || [], q.clear || [], q.bare || [], q.lawns || []));
        const val = (i, j) => { const h = Math.sin(i * 41.37 + j * 289.91) * 43758.5453; return h - Math.floor(h); }, noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (val(i, j) * (1 - a) + val(i + 1, j) * a) * (1 - b) + (val(i, j + 1) * (1 - a) + val(i + 1, j + 1) * a) * b; };
        for (let z = Math.ceil(TZ0 / 7) * 7; z < TZ0 + T; z += 7) for (let x = Math.ceil(TX0 / 7) * 7; x < TX0 + T; x += 7) {
            const u = val(x * 0.37, z * 0.53), v = val(x * 0.71 + 9, z * 0.29), n = noise(x / 46, z / 46) * 0.7 + noise(x / 17 + 5, z / 17) * 0.3; if (u > (n - 0.33) * 2.7) continue; const wx = x + (v - 0.5) * 6, wz = z + (val(x, z + 3) - 0.5) * 6, px = wx - CX, pz = wz - CZ;
            if (!inTile(px, pz) || !(wildAt(wx + ORIGIN[0], wz + ORIGIN[1]) || ONHILL && onHill(wx, wz)) || !onLand(wx, wz) || inArea(beachA, wx, wz) || inArea(squareA, wx, wz) || inArea(mown, wx, wz) || flat.some(q => pipW(q, wx, wz)) || onAsphalt(px, pz, 2) || lotDist(px, pz) < 5.6) continue;
            trees.push([px, drawnAt(px, pz, greenY(px, pz)), pz, Math.floor(v * 255), 0.6 + val(x + 1, z) * 0.7]);
        }
    }
    // (0.16.19) the palms' places that hold trees now: ordinary trees there (after the others, in the file's order), the palms
    // left as they were (every place and every random number as before, so nothing else in the tile moves)
    const keepP = [];
    for (const p of palms) {
        if (!p[4]) { keepP.push(p); continue; }
        trees.push([p[0], p[1], p[2], (Math.round(p[0] * 7 + p[2] * 13) & 255), Math.max(1.8, Math.min(2.8, lotDist(p[0], p[2]) + 0.7))]);
    }
    // (step 8) a popular place has its own trees and palms where the real ones stand (src/world/landmarks.js)
    const free = (p) => !ISL.some(l => l.B && Math.hypot(p[0] + CX - l.B.x, p[2] + CZ - l.B.z) < l.B.r + 1.2) && !PLS.some(q => (q.bare || []).some(b => pip(b, p[0] + CX, p[2] + CZ)) || q.trees !== false && inClear(q, p[0] + CX, p[2] + CZ) && !inArea(AREAS[0].filter(a => DENSE[a.kind] <= 12), p[0] + CX, p[2] + CZ));
    return { ti, tj, cx: CX, cz: CZ, meshes, curbs, walls, lamps, palms: keepP.filter(free), parked, trees: mid.concat(trees.filter(t => isFree(mid, t[0], t[2], 6))).filter(free) };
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
// tile file 'SKT2': ground meshes by kind (positions only), curbs, lots, lamps, palms, parked cars, trees, walls at the water
function writeTile(t, lots) {
    const w = new W();
    w.u32(0x32544B53); w.u16(t.ti); w.u16(t.tj); w.f32(t.cx); w.f32(t.cz);
    w.u8(t.meshes.length);
    for (const m of t.meshes) {
        W.ctx = 'ground ' + m.kind + ' ' + t.ti + '_' + t.tj;
        const nv = m.pos.length / 3; if (nv > 65535) throw new Error('mesh too big ' + W.ctx);
        w.u8(m.kind); w.u32(nv); w.u32(m.idx.length);
        for (let i = 0; i < nv; i++) { w.i16(cm(m.pos[i * 3])); w.i16(cm(m.pos[i * 3 + 1])); w.i16(cm(m.pos[i * 3 + 2])); }
        for (const i of m.idx) w.u16(i);
    }
    W.ctx = 'curbs ' + t.ti + '_' + t.tj; w.u32(t.curbs.length / 6); for (const v of t.curbs) w.i16(cm(v));
    w.u32(lots.length);
    for (const l of lots) {
        W.ctx = 'tile ' + t.ti + '_' + t.tj + ' lot of block ' + l.block + ' centre ' + l.cx.toFixed(0) + ',' + l.cz.toFixed(0) + ' y0 ' + l.y0.toFixed(1) + ' fy ' + l.fy.map(v => v.toFixed(1)).join('/') + ' pts ' + l.poly.length;
        w.u8(l.poly.length); w.u8(l.fronts.length);
        for (const p of l.poly) { w.i16(cm(p[0] - t.cx)); w.i16(cm(p[1] - t.cz)); }
        for (let k = 0; k < l.fronts.length; k++) { w.u8(l.fronts[k]); w.i16(cm(l.fy[k])); }
        w.u8(l.floors); w.i16(cm(l.y0)); w.u8(l.shop | (Math.min(7, l.cls) << 1) | (l.dist << 4)); w.u32(l.seed); w.u16(l.block & 65535); w.u16(l.nm & 65535);
    }
    W.ctx = 'props ' + t.ti + '_' + t.tj; w.u32(t.lamps.length); for (const p of t.lamps) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.i8(p[3] * 127); w.i8(p[4] * 127); }
    w.u32(t.palms.length); for (const p of t.palms) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.u8(p[3] * 40); }
    w.u32(t.parked.length); for (const p of t.parked) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.i16(p[3] * 1000); }
    w.u32(t.trees.length); for (const p of t.trees) { w.i16(cm(p[0])); w.i16(cm(p[1])); w.i16(cm(p[2])); w.u8(p[3]); w.u8(Math.round(p[4] * 10)); }
    W.ctx = 'walls ' + t.ti + '_' + t.tj; w.u32(t.walls.length / 6); for (const v of t.walls) w.i16(cm(v));
    return w.done();
}
function putGz(f, buf) {                                    // (packed bytes differ between versions of Node: the same content is not written again)
    f = path.join(OUT, f); if (fs.existsSync(f) && zlib.gunzipSync(fs.readFileSync(f)).equals(buf)) return;
    fs.writeFileSync(f, zlib.gzipSync(buf, { level: 9 }));
}
function readHulls() {                                      // far.bin as written below
    const b = zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'far.bin'))), out = []; let k = 4;
    for (let n = b.readUInt32LE(0); n > 0; n--) {
        k += 4; const c = b[k], h = b[k + 1], y = b.readInt16LE(k + 2) / 10, d = b[k + 4], p = []; k += 5;
        for (let i = 0; i < c; i++, k += 8) p.push([b.readFloatLE(k), b.readFloatLE(k + 4)]);
        const t = b[k++] * 3; out.push({ p, h, y, d, tri: [...b.subarray(k, k + t)] }); k += t;
    }
    return out;
}
const tileOf = (x, z) => [Math.floor((x + ORIGIN[0] - BOX.x0) / T), Math.floor((z + ORIGIN[1] - BOX.z0) / T)];
const emptyTile = (ti, tj) => ({ ti, tj, cx: BOX.x0 + ti * T - ORIGIN[0] + T / 2, cz: BOX.z0 + tj * T - ORIGIN[1] + T / 2, meshes: [], curbs: [], walls: [], lamps: [], palms: [], parked: [], trees: [] });

// a street's centre line, simplified: points kept where the line bends more than tol across or tolY in height
function rdp3(pts, tol, tolY) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
        const [a, b] = st.pop(); if (b - a < 2) continue;
        const A = pts[a], B = pts[b], dx = B[0] - A[0], dz = B[2] - A[2], l2 = dx * dx + dz * dz || 1e-9;
        let worst = 0, wi = -1;
        for (let i = a + 1; i < b; i++) {
            const p = pts[i], t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[2] - A[2]) * dz) / l2));
            const e = Math.max(Math.hypot(A[0] + dx * t - p[0], A[2] + dz * t - p[2]) / tol, Math.abs(A[1] + (B[1] - A[1]) * t - p[1]) / tolY);
            if (e > worst) { worst = e; wi = i; }
        }
        if (worst > 1) { keep[wi] = 1; st.push([a, wi], [wi, b]); }
    }
    return pts.filter((p, i) => keep[i]);
}

// traffic lights (g_taxi's 82 sets, OpenStreetMap junctions): [x, z, radius, offset (s), [road, end, phase] per approach]; the
// two phases split the approaches by direction (those along the first one / those across it)
function trafficLights() {
    const out = [];
    for (const L of city.lights || []) {
        const J = JUNCS[L.j]; if (!J) continue;
        const app = [];
        ROADS.forEach((r, i) => {
            for (const end of [0, 1]) {
                if ((end ? r.jb : r.ja) !== L.j) continue;
                const p = r.pts, a = end ? p[p.length - 1] : p[0], b = end ? p[Math.max(0, p.length - 3)] : p[Math.min(p.length - 1, 2)];
                app.push([i, end, Math.atan2(b[0] - a[0], b[2] - a[2])]);
            }
        });
        if (app.length < 2) continue;
        const b0 = app[0][2];
        out.push([+J.x.toFixed(1), +J.z.toFixed(1), J.r, L.off || 0, app.map(q => [q[0], q[1], Math.abs(Math.cos(q[2] - b0)) > 0.7071 ? 0 : 1])]);
    }
    return out;
}

// ---------------------------------------------------------------- workers: blocks, then tiles
if (!isMainThread) {
    parentPort.on('message', (job) => {
        if (job === 'exit') process.exit(0);
        try {
            if (job.type === 'block') { const t = Date.now(), r = buildBlock(job.id, job.rings, job.np, job.pre); parentPort.postMessage({ job, ms: Date.now() - t, ...r }); }
            else parentPort.postMessage({ job: { type: job.type, ti: job.ti, tj: job.tj }, tile: buildTile(job.ti, job.tj, job.lots, job.np) });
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
    // --index: only the index, the roads and the terrain (traffic lights, places, names), the tiles kept as they are
    const INDEX_ONLY = args.includes('--index');
    // --places: only the tiles that touch a popular place (tools/lib/real-places.mjs), with the skyline of their blocks; every other file stays as it is
    // (0.85.0) --box "x0,z0,x1,z1;...": only the tiles that touch these boxes (a trial of a change of the ground), the same way
    const BOXES = args.includes('--box') ? args[args.indexOf('--box') + 1].split(';').map(b => b.split(',').map(Number)) : null;
    const PLACES_ONLY = args.includes('--places') || !!BOXES, PBOX = BOXES ? BOXES : PLACES_ONLY ? realPlaces().map(p => p.box).concat(ROADS.filter(r => r.id >= 200000000).map(r => [r.x0 - 8, r.z0 - 8, r.x1 + 8, r.z1 + 8])) : [];      // (the places' tiles, and those with a piece of street of ours)
    const touches = (b, m) => PBOX.some(q => q[0] - m < b[2] && q[2] + m > b[0] && q[1] - m < b[3] && q[3] + m > b[1]);
    let tiles, hulls;
    if (INDEX_ONLY) tiles = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).tiles;
    else {
        // 1. the city's blocks: what the streets (with their pavements) and the lanes leave of the land in the city's box
        // (BLOCKS=<file>: the blocks cut once are kept there and read again: ~100 s less while a place is being drawn; the streets must be the same)
        const KEEP = process.env.BLOCKS, have = KEEP && fs.existsSync(KEEP) ? JSON.parse(fs.readFileSync(KEEP, 'utf8')) : null;
        const { paveParts, asphaltParts, laneParts } = have ? {} : streetParts(ROADS, JUNCS);
        const streets = have ? null : union(paveParts.concat(asphaltParts, laneParts));
        if (!have) console.log('streets merged', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
        const blockJobs = have || [];
        if (!have) (function walk(n) { for (const ch of n.Childs()) { if (!ch.IsHole() && area(ch.Contour()) >= 60) blockJobs.push({ type: 'block', id: blockJobs.length, a: area(ch.Contour()), rings: [U(ch.Contour())].concat(ch.Childs().filter(h => h.IsHole()).map(h => U(h.Contour()))) }); walk(ch); } })(tree(C.ClipType.ctDifference, LAND, streets));
        if (KEEP && !have) fs.writeFileSync(KEEP, JSON.stringify(blockJobs));
        // 0.9.0: every block that was there keeps its id (its seed: the same lots and heights); new ones get new ids
        if (!args.includes('--dump-blocks') && fs.existsSync('data/city/blocks-ref.json')) {
            const ref = new Map(); let next = 0;
            for (const r of JSON.parse(fs.readFileSync('data/city/blocks-ref.json', 'utf8'))) { ref.set(Math.round(r[0]) + ',' + Math.round(r[1]) + ',' + r[2], r[3]); next = Math.max(next, r[3] + 1); }
            let kept = 0;
            for (const b of blockJobs) { let x = 0, z = 0; for (const p of b.rings[0]) { x += p[0]; z += p[1]; }
                const k = Math.round(Math.round(x / b.rings[0].length * 10) / 10) + ',' + Math.round(Math.round(z / b.rings[0].length * 10) / 10) + ',' + Math.round(b.a);
                if (ref.has(k)) { b.id = ref.get(k); ref.delete(k); kept++; } else b.id = next++; }
            console.log('blocks kept', kept, 'new', blockJobs.length - kept);
        }
        blockJobs.sort((a, b) => b.a - a.a);
        if (args.includes('--dump-blocks')) {                  // the blocks' ids as built now (kept by later builds: tools/lib/city-common.mjs)
            const ref = blockJobs.map((b, i) => { let x = 0, z = 0; for (const p of b.rings[0]) { x += p[0]; z += p[1]; } return [Math.round(x / b.rings[0].length * 10) / 10, Math.round(z / b.rings[0].length * 10) / 10, Math.round(b.a), b.id]; });
            fs.writeFileSync('data/city/blocks-ref.json', JSON.stringify(ref)); console.log('blocks-ref', ref.length); process.exit(0);
        }
        const redo = [];
        if (PLACES_ONLY) {
            const bb = b => b.rings[0].reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
            for (const b of blockJobs) { b.bb = bb(b); if (touches(b.bb, 0)) redo.push(b.rings); }
            blockJobs.splice(0, blockJobs.length, ...blockJobs.filter(b => touches(b.bb, 2 * T)));
        }
        console.log('blocks', blockJobs.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s, workers', NW, 'origin', ORIGIN, 'Y0', Y0);
        const lotsBy = new Map(); hulls = [];
        let nlots = 0;
        // (LOTS=<file>: the lots of the blocks no place touches are kept there and read again while the places are being drawn; a changed builder makes them anew)
        const LOTS = (PLACES_ONLY || RESTED) && process.env.LOTS, me = LOTS ? fs.readFileSync('tools/build-city.mjs', 'utf8') : '', a = me.indexOf('\nfunction realBlock('), b = me.indexOf('\nfunction buildBlock('), c = me.indexOf('\n// ------', b),
            src = LOTS ? crypto.createHash('sha1').update(me.slice(0, a) + me.slice(b, c) + JSON.stringify([RAMPS, WALKS, SLOPES]) + fs.readFileSync('tools/lib/city-common.mjs', 'utf8')).digest('hex') : '';      // (what makes an ordinary block: not the places' part, nor the tiles')
        const keep = LOTS && fs.existsSync(LOTS) ? JSON.parse(fs.readFileSync(LOTS, 'utf8')) : null, old = keep && keep.src === src ? keep.b : {}, fresh = {}, jobs = [];
        // (does a place stand in this block: a corner of either inside the other; the countryside's box holds them all, its land none)
        const RP = realPlaces().map(p => p.region), inB = (b, x, z) => pip(b.rings[0], x, z) && !b.rings.slice(1).some(r => pip(r, x, z)), mine = (b) => RESTED || touches(b.bb, 0) && RP.some(r => r.some(p => inB(b, p[0], p[1])) || b.rings.some(q => q.some(p => pip(r, p[0], p[1]))));
        const take = (m) => {
            for (const l of m.lots) { const k = tileOf(l.cx, l.cz).join('_'); if (!lotsBy.has(k)) lotsBy.set(k, []); lotsBy.get(k).push(l); nlots++; }
            for (const h of m.hulls) hulls.push(h);
        };
        const got = [];                                      // (each block's houses: written in the blocks' order, not in the one they were finished in)
        for (const b of blockJobs) { const o = LOTS && !(b.mine = mine(b)) && old[b.id]; if (o) { fresh[b.id] = o; got.push([b.id, o]); } else jobs.push(b); if (LOTS && b.mine) b.pre = LOTS + '.' + src.slice(0, 8) + '.' + b.id; }
        const slow = [];
        await pool(jobs, (m) => { got.push([m.job.id, m]); if (m.ms > 4000) slow.push(m.job.id + ' ' + (m.ms / 1000).toFixed(0) + ' s'); if (LOTS && !m.job.mine) fresh[m.job.id] = { lots: m.lots, hulls: m.hulls }; });
        got.sort((a, b) => a[0] - b[0]).forEach(g => take(g[1]));
        if (LOTS && jobs.length) fs.writeFileSync(LOTS, JSON.stringify({ src, b: fresh }));
        if (slow.length) console.log('slow blocks', slow.join(', '));
        console.log('lots', nlots, 'hulls', hulls.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
        // 2. tiles: ground, curbs, props; with their lots
        const has = new Uint8Array(NX * NZ);
        for (const r of ROADS) for (const p of r.pts) {
            const [i, j] = tileOf(p[0], p[2]);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < NX && jj < NZ) has[jj * NX + ii] = 1; }
        }
        for (const q of realPlaces()) for (const t of q.tiles || []) { const [i, j] = tileOf(t[0], t[1]); if (i >= 0 && j >= 0 && i < NX && j < NZ) has[j * NX + i] = 1; }      // (step 8: ground of a place far from any street: a harbour's mole)
        for (const k of lotsBy.keys()) { const [i, j] = k.split('_').map(Number); if (i >= 0 && j >= 0 && i < NX && j < NZ) has[j * NX + i] = 1; }
        const tileJobs = [];
        const lotsNear = (i, j) => { const out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of lotsBy.get((i + a) + '_' + (j + b)) || []) out.push(l.poly.flat()); return out; };
        for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (has[j * NX + i]) {
            const x = BOX.x0 + i * T - ORIGIN[0], z = BOX.z0 + j * T - ORIGIN[1]; if (PLACES_ONLY && !touches([x, z, x + T, z + T], 0)) continue;
            tileJobs.push({ type: 'tile', ti: i, tj: j, lots: lotsNear(i, j) });
        }
        if (!PLACES_ONLY) fs.rmSync(path.join(OUT, 't'), { recursive: true, force: true });
        fs.mkdirSync(path.join(OUT, 't'), { recursive: true });
        tiles = [];
        let bytes = 0, tris = 0;
        await pool(tileJobs, (m) => {
            const key = m.job.ti + '_' + m.job.tj, lots = lotsBy.get(key) || [];
            const t = m.tile || (lots.length ? emptyTile(m.job.ti, m.job.tj) : null);
            if (!t) return;
            const bin = zlib.gzipSync(writeTile(t, lots), { level: 9 });            // gzip: the game unpacks it (DecompressionStream)
            fs.writeFileSync(path.join(OUT, 't', key + '.bin'), bin);
            tiles.push([t.ti, t.tj, bin.length]); bytes += bin.length; for (const g of t.meshes) tris += g.idx.length / 3;
        });
        console.log('tiles', tiles.length, (bytes / 1048576).toFixed(1) + ' MB', tris + ' ground triangles', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
        if (PLACES_ONLY) {
            const now = new Set(tiles.map(t => t[0] + '_' + t[1])), old = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).tiles;
            tiles = tiles.concat(old.filter(t => !now.has(t[0] + '_' + t[1])));
            // the skyline: the hulls of the blocks built again are changed for their new ones, the others kept (they carry no block number: by where they stand)
            const inBlock = (x, z) => redo.some(r => pip(r[0], x, z) && !r.slice(1).some(h => pip(h, x, z))), kept = readHulls().filter(h => { let x = 0, z = 0; for (const p of h.p) { x += p[0]; z += p[1]; } return !inBlock(x / h.p.length, z / h.p.length); });
            const mine = hulls.filter(h => { let x = 0, z = 0; for (const p of h.p) { x += p[0]; z += p[1]; } return inBlock(x / h.p.length, z / h.p.length); });
            console.log('hulls kept', kept.length, 'new', mine.length); hulls = kept.concat(mine);
        }
        // 3. the skyline (one hull per block), the terrain (40 m), the roads (people, traffic), the index
        const fw = new W(); fw.u32(hulls.length);
        for (const h of hulls) {
            const [ti, tj] = tileOf(h.p[0][0], h.p[0][1]);
            fw.u16(Math.max(0, ti)); fw.u16(Math.max(0, tj)); fw.u8(h.p.length); fw.u8(Math.min(255, Math.round(h.h))); fw.i16(Math.round(h.y * 10)); fw.u8(h.d);
            for (const q of h.p) { fw.f32(q[0]); fw.f32(q[1]); }
            fw.u8(h.tri.length / 3); for (const i of h.tri) fw.u8(i);                 // the roof's triangles
        }
        putGz('far.bin', fw.done());
    }
    const TG = 40, tx0 = TX0G, tz0 = TZ0G, tnx = Math.ceil((BOX.x1 + 800 - TX0G) / TG) + 1, tnz = Math.ceil((BOX.z1 + 800 - TZ0G) / TG) + 1;
    const tw = new W(); tw.f32(tx0 - ORIGIN[0]); tw.f32(tz0 - ORIGIN[1]); tw.f32(TG); tw.u16(tnx); tw.u16(tnz);
    for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) tw.i16(Math.round((groundAbs(tx0 + i * TG, tz0 + j * TG) - Y0) * 10));
    putGz('terrain.bin', tw.done());
    // roads.bin 'SKR2': per street its class, half width, flags (1 one-way, 2 roundabout, 4 steps, 8 lane), pavement, name and
    // its centre line simplified (0.25 m across, 0.12 m in height): the first point as 3 x f32, then steps of int16 dm (x, z)
    // and the height as int16 cm
    const rw = new W(); rw.u32(0x32524B53); rw.u32(ROADS.length + WALKS.length);
    let npts = 0;
    for (const r of ROADS.concat(WALKS)) {
        const q = rdp3(r.pts, 0.25, 0.12);
        npts += q.length;
        rw.u16(q.length); rw.u8(r.cls); rw.u8(Math.round(r.hw * 10)); rw.u8((r.one ? 1 : 0) | (r.ra ? 2 : 0) | (r.fl & 1 ? 4 : 0) | (r.lane ? 8 : 0)); rw.u8(Math.round(r.pv * 10)); rw.u16(r.nm);
        const qx = q.map(p => Math.round(p[0] * 10)), qz = q.map(p => Math.round(p[2] * 10));
        rw.f32(qx[0] / 10); rw.f32(q[0][1]); rw.f32(qz[0] / 10);
        W.ctx = 'road ' + r.id;
        for (let i = 1; i < q.length; i++) { rw.i16(qx[i] - qx[i - 1]); rw.i16(qz[i] - qz[i - 1]); rw.i16(q[i][1] * 100); }
    }
    // then the junction plazas (asphalt circles of big junctions): u32 count, per plaza x, z (f32) and radius (u8 dm)
    const PL = JUNCS.filter(J => J.r > 4);
    rw.u32(PL.length); for (const J of PL) { rw.f32(J.x); rw.f32(J.z); rw.u8(Math.round(J.r * 10)); }
    // then every junction for the street surface (src/world/surface.js): u32 count, per junction x, z (f32), radius (u8 dm), height (i16 cm)
    rw.u32(JUNCS.length); for (const J of JUNCS) { rw.f32(J.x); rw.f32(J.z); rw.u8(Math.min(255, Math.round(J.r * 10))); rw.i16(J.y * 100); }
    putGz('roads.bin', rw.done());
    console.log('road points', npts, 'of', ROADS.reduce((s, r) => s + r.pts.length, 0));
    fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({
        v: 2, license: 'Streets, lanes, parks, coast: (c) OpenStreetMap contributors, ODbL 1.0 (main streets through imad-os/g_taxi). Heights: AWS Terrain Tiles.',
        origin: [ORIGIN[0], Y0, ORIGIN[1]], seaY: +(1.4 - Y0).toFixed(2), T, box: [BOX.x0 - ORIGIN[0], BOX.z0 - ORIGIN[1], NX, NZ], districts: DIST_IDS,
        tiles: tiles.sort((a, b) => a[1] - b[1] || a[0] - b[0]), names: city.names.map(n => Array.isArray(n) ? n : [n || '', '']),
        // places to go to (menu): Boulevard Pasteur, then the named areas west to east [name, Arabic name, x, z]
        lights: trafficLights(),
        places: [['Boulevard Pasteur', 'شارع باستور', 0, 0]].concat(city.areas.map(a => { const n = city.names[a[2]]; return [Array.isArray(n) ? n[0] : n, Array.isArray(n) ? n[1] : '', a[0] - ORIGIN[0], a[1] - ORIGIN[1]]; })
            .concat(NEW_PLACES.map(p => [p[0], p[1], Math.round(p[2] - ORIGIN[0]), Math.round(p[3] - ORIGIN[1])])).sort((a, b) => a[2] - b[2])),
        isles: isleRoom(OUT, ISLES.map(l => l.map(v => Math.round(v * 10) / 10))),      // (0.85.0) the roundabouts' islands: x, z, the room round the middle inside the kerb
        laid: SLOPES.map(s => s.box4.map(v => Math.round(v))),      // (step 8: open ground laid by hand: there the drawn ground counts, however far from the street's height)
        shopNames: fs.existsSync(path.join(OUT, 'names.json')) ? 1 : undefined,      // (step 9: names.json, tools/city-names.mjs)
        west: BOX_WEST, north: BOX_NORTH, wild: WILD_RECTS.map(r => [r[0] - ORIGIN[0], r[1] - ORIGIN[1], r[2] - ORIGIN[0], r[3] - ORIGIN[1]]),                // 0.9.0: tiles the box grew west by (the game keeps its far groups as before)
        land: LAND_RECTS.map(r => [r[0] - ORIGIN[0], r[1] - ORIGIN[1], r[2] - ORIGIN[0], r[3] - ORIGIN[1]])     // 0.9.0: the built land (the terrain beyond it is not drawn)
    }));
    console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + ' s', 'far', (fs.statSync(path.join(OUT, 'far.bin')).size / 1024).toFixed(0) + ' KB',
        'terrain', (fs.statSync(path.join(OUT, 'terrain.bin')).size / 1024).toFixed(0) + ' KB', 'roads', (fs.statSync(path.join(OUT, 'roads.bin')).size / 1024).toFixed(0) + ' KB');
}
