// Builds a town beyond Tangier (tools/lib/towns.mjs; owner 2026-12-14: Sidi Kacem, Douar Ouled Yahya and the towns on the way)
// in 256 m tiles, the same files as Tangier's (tools/build-city.mjs, whose rules it follows: ground, blocks -> street-facing lots,
// props, skyline, terrain, roads), from the town's road network (tools/import-town.mjs) and its OpenStreetMap areas, coastline,
// buildings and places (data/osm/towns/<id>.json). What differs from Tangier:
//  - the frame: x east, z south, metres from the town's centre (its own origin: small numbers, the same precision as Tangier)
//  - the sea only for the coast towns (the coastline closed along the box on its sea side); inland the water is far below
//  - buildings only where the town is built (OpenStreetMap's built-up land and its mapped buildings), not along every road
//    through the fields; their heights by the town's size (a douar: 1-2 floors)
//  - index.json carries the town (id, lat / lon, names) and its points: fuel stations, the bus station, mosques (DESIGN.md 4.9)
//   node tools/import-town.mjs <id> && node tools/build-town.mjs <id> [--workers 4]      -> assets/towns/<id>/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import zlib from 'node:zlib';
import C from 'clipper-lib';
import earcut from 'earcut';
import { DIST, DIST_IDS } from './lib/city-common.mjs';
import { TOWNS, frameOf } from './lib/towns.mjs';
import { surfaceGrid, surfaceAt } from '../src/world/surface.js';
import { packTown, TILE_PACK } from './lib/pack.mjs';

const ID = process.env.TOWN || process.argv[2], TOWN = TOWNS.find(q => q.id === ID);
if (!TOWN) { console.log('usage: node tools/build-town.mjs <' + TOWNS.map(q => q.id).join('|') + '>'); process.exit(1); }
process.env.TOWN = ID;                                   // (the workers read it)
const OUT = 'assets/towns/' + ID, T = 256;              // tile size
const S = 100;                                           // Clipper: centimetres
const PAVE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3, 6: 1, 7: 0 };

// ---------------------------------------------------------------- data shared by the main thread and the workers
const city = JSON.parse(fs.readFileSync(`data/towns/${ID}/net.json`, 'utf8'));
const nb = fs.readFileSync(`data/towns/${ID}/net.bin`), netF = new Float32Array(nb.buffer.slice(nb.byteOffset, nb.byteOffset + nb.length));
const extra = JSON.parse(fs.readFileSync(`data/osm/towns/${ID}.json`, 'utf8'));
const ORIGIN = [0, 0], FR = frameOf({ c: city.c }), toXY = FR.toXZ;
const groundAbs = (() => {                               // the town's ground (16 m, tools/osm-towns.mjs), metres above the sea
    const b = fs.readFileSync(`data/osm/towns/${ID}-ground.bin`), h = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 20));
    const G = { x0: h[0], z0: h[1], c: h[2], nx: h[3] | 0, nz: h[4] | 0 };
    const I = new Int16Array(b.buffer.slice(b.byteOffset + 20, b.byteOffset + 20 + G.nx * G.nz * 2)), H = new Float32Array(I.length);
    for (let i = 0; i < I.length; i++) H[i] = I[i] / 10;
    return (x, z) => {
        const fx = (x - G.x0) / G.c, fz = (z - G.z0) / G.c;
        const i = Math.max(0, Math.min(G.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(G.nz - 2, Math.floor(fz)));
        const a = Math.max(0, Math.min(1, fx - i)), q = Math.max(0, Math.min(1, fz - j)), g = (ii, jj) => H[jj * G.nx + ii];
        return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - q) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * q;
    };
})();
const Y0 = Math.round(groundAbs(0, 0));
const COAST = !!TOWN.sea;
const SEA = COAST ? 1.4 - Y0 : -200;                     // the water's surface in the town's frame (inland: none, far below)
const nameOf = i => { const n = city.names[i]; return Array.isArray(n) ? n[0] : (n || ''); };
const BOX = city.box, NX = Math.ceil((BOX.x1 - BOX.x0) / T), NZ = Math.ceil((BOX.z1 - BOX.z0) / T);
// every road in the game's frame (lanes: cls 7, paved, no kerb, no cars)
const ROADS = city.edges.map(e => {
    const [id, off, n, ja, jb, hw, cls, one, ra, lim, nm, br, pv, fl] = e;
    const pts = [];
    for (let k = 0; k < n; k++) pts.push([netF[(off + k) * 3] - ORIGIN[0], netF[(off + k) * 3 + 1] - Y0, netF[(off + k) * 3 + 2] - ORIGIN[1]]);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    return { id, pts, hw, cls, one, ra, nm, name: nameOf(nm), ja, jb, pv: pv ?? PAVE[cls], fl: fl || 0, lane: cls === 7, x0, z0, x1, z1 };
});
const JUNCS = city.junctions.map(J => ({ x: J[0] - ORIGIN[0], z: J[1] - ORIGIN[1], y: J[3] - Y0, r: J[2] }));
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
const SURF_ROADS = ROADS.map(r => { const q = rdp3(r.pts, 0.25, 0.12), p = [];
    q.forEach((pt, i) => { p.push(Math.round(pt[0] * 10) / 10, i ? Math.round(pt[1] * 100) / 100 : Math.fround(pt[1]), Math.round(pt[2] * 10) / 10); });
    return { p, hw: Math.round(r.hw * 10) / 10 }; });
const SURF_J = []; for (const J of JUNCS) SURF_J.push(Math.fround(J.x), Math.fround(J.z), Math.min(255, Math.round(J.r * 10)) / 10, Math.round(J.y * 100) / 100);
const SURF = surfaceGrid(SURF_ROADS, SURF_J);
// the terrain as the game draws and reads it (terrain.bin: 40 m, dm), for what stands away from the streets
const TBIN = { G: 40, x0: 0, z0: 0, nx: 0, h: null };
const TX0G = BOX.x0 - 800;
function terrainBin(x, z) {                                // game coordinates
    if (!TBIN.h) {
        TBIN.x0 = TX0G; TBIN.z0 = BOX.z0 - 800; TBIN.nx = Math.ceil((BOX.x1 + 800 - TX0G) / 40) + 1; const nz = Math.ceil((BOX.z1 - BOX.z0 + 1600) / 40) + 1;
        TBIN.h = new Float64Array(TBIN.nx * nz); TBIN.nz = nz;
        for (let j = 0; j < nz; j++) for (let i = 0; i < TBIN.nx; i++) TBIN.h[j * TBIN.nx + i] = Math.round((groundAbs(TBIN.x0 + i * 40, TBIN.z0 + j * 40) - Y0) * 10);
    }
    const fx = (x + ORIGIN[0] - TBIN.x0) / 40, fz = (z + ORIGIN[1] - TBIN.z0) / 40, nx = TBIN.nx, h = TBIN.h;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(TBIN.nz - 2, Math.floor(fz))), a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
    return ((h[j * nx + i] * (1 - a) + h[j * nx + i + 1] * a) * (1 - b) + (h[(j + 1) * nx + i] * (1 - a) + h[(j + 1) * nx + i + 1] * a) * b) / 10;
}
const SIO = new Float64Array(4);
// (0.64.0, owner: "in Ouled Yahya some buildings are high up and others under the ground: they must be at ground level") the
// countryside's ground (beyond TOWN.urban): the street's surface beside a street, easing over 5-19 m into the land (+15 cm)
// away from it (the town's ground keeps the street's height up to ~60 m off it: on the hills round a douar that was metres
// above or below the land, a cliff where it met the terrain); the houses out there stand on this same ground
function countryY(x, z) {                                    // game coordinates
    SIO[0] = x; SIO[1] = z; const t = groundAbs(x + ORIGIN[0], z + ORIGIN[1]) - Y0 + 0.15; if (!surfaceAt(SURF, SIO)) return t;   // (the 16 m ground the streets were laid on)
    const k = Math.max(0, Math.min(1, (SIO[3] - 5) / 14)), w = k * k * (3 - 2 * k);
    return (SIO[2] + 0.15) * (1 - w) + t * w;
}

// ---------------------------------------------------------------- land and sea, parks, beaches, squares (OpenStreetMap)
const gp = (g) => { const q = []; for (let k = 0; k < g.length; k += 2) { const [x, z] = toXY(g[k], g[k + 1]); q.push([x - ORIGIN[0], z - ORIGIN[1]]); } return q; };
// the sea (coast towns): each chain of the coastline (land on its left) through the box, closed along the box on its sea side
// (the right of the chain); land = the town's box minus the sea
function seaPolygons() {
    if (!COAST) return [];
    const ways = extra.coast.filter(c => c.k === 'coastline' && !(c.g[0] === c.g[c.g.length - 2] && c.g[1] === c.g[c.g.length - 1]));
    const key = (a, b) => a.toFixed(6) + ',' + b.toFixed(6);
    const byStart = new Map(ways.map(w => [key(w.g[0], w.g[1]), w]));
    const ends = new Set(ways.map(w => key(w.g[w.g.length - 2], w.g[w.g.length - 1])));
    const used = new Set(), chains = [];
    for (const w0 of ways.filter(q => !ends.has(key(q.g[0], q.g[1]))).concat(ways)) {
        if (used.has(w0)) continue;
        const chain = []; let w = w0;
        while (w && !used.has(w)) { used.add(w); const p = gp(w.g); chain.push(...(chain.length ? p.slice(1) : p)); w = byStart.get(key(w.g[w.g.length - 2], w.g[w.g.length - 1])); }
        if (chain.length > 1) chains.push(chain);
    }
    const M = 60, X0 = BOX.x0 - M, X1 = BOX.x1 + M, Z0 = BOX.z0 - M, Z1 = BOX.z1 + M;
    const inB = (p) => p[0] > X0 && p[0] < X1 && p[1] > Z0 && p[1] < Z1;
    const cross = (a, b) => {                              // where a (inside) -> b (outside) meets the box
        let t = 1;
        if (b[0] < X0) t = Math.min(t, (X0 - a[0]) / (b[0] - a[0])); if (b[0] > X1) t = Math.min(t, (X1 - a[0]) / (b[0] - a[0]));
        if (b[1] < Z0) t = Math.min(t, (Z0 - a[1]) / (b[1] - a[1])); if (b[1] > Z1) t = Math.min(t, (Z1 - a[1]) / (b[1] - a[1]));
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    // the box's edge as a loop: a point's place along it (0..4)
    const per = (p) => { const W = X1 - X0, H = Z1 - Z0, e = 0.5;
        if (Math.abs(p[1] - Z0) < e) return (p[0] - X0) / W; if (Math.abs(p[0] - X1) < e) return 1 + (p[1] - Z0) / H;
        if (Math.abs(p[1] - Z1) < e) return 2 + (X1 - p[0]) / W; return 3 + (Z1 - p[1]) / H; };
    const CORN = [[X1, Z0], [X1, Z1], [X0, Z1], [X0, Z0]];   // at 1, 2, 3, 4 (= 0)
    const walk = (from, to, dir) => {                       // the corners passed going from one place on the edge to another
        const out = []; let u = from;
        for (let k = 0; k < 5; k++) {
            const next = dir > 0 ? Math.floor(u + 1e-9) + 1 : Math.ceil(u - 1e-9) - 1;
            const reach = dir > 0 ? (to >= u ? to <= next : false) : (to <= u ? to >= next : false);
            if (reach) break;
            const c = ((next % 4) + 4) % 4; out.push(CORN[(c + 3) % 4]); u = dir > 0 ? (next >= 4 ? next - 4 : next) : (next <= 0 ? next + 4 : next);
            if (dir > 0 && u === 0 && to > 0) { /* wrapped */ }
        }
        return out;
    };
    const pipT = (q, x, z) => { let ins = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) ins = !ins; return ins; };
    const seas = [];
    for (const ch of chains) {
        let run = null;
        for (let i = 0; i < ch.length; i++) {
            const p = ch[i], inside = inB(p);
            if (inside && !run) { run = i > 0 ? [cross(p, ch[i - 1])] : null; if (run) run.push(p); continue; }
            if (inside && run) { run.push(p); continue; }
            if (!inside && run) {
                run.push(cross(ch[i - 1], p));
                // the run through the box: closed along the edge the way that leaves the run's right side (the sea) inside
                const a = run[0], b = run[run.length - 1], pa = per(a), pb = per(b);
                const mid = Math.floor(run.length / 2), m0 = run[Math.max(0, mid - 1)], m1 = run[Math.min(run.length - 1, mid + 1)];
                const dx = m1[0] - m0[0], dz = m1[1] - m0[1], dl = Math.hypot(dx, dz) || 1, tx = (m0[0] + m1[0]) / 2 - dz / dl * 4, tz = (m0[1] + m1[1]) / 2 + dx / dl * 4;
                let poly = null;
                for (const dir of [1, -1]) { const q = run.concat(walk(pb, pa, dir)); if (pipT(q, tx, tz)) { poly = q; break; } }
                if (poly) seas.push(poly);
                run = null;
            }
        }
    }
    console.log(ID, 'coast chains', chains.length, 'sea pieces', seas.length);
    return seas;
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
const BOXP = [box(BOX.x0, BOX.z0, BOX.x1, BOX.z1)];
const SEAQ = seaPolygons(), SEAP = union(SEAQ.map(P));
const LAND = SEAP.length ? clip(C.ClipType.ctDifference, BOXP, SEAP) : BOXP;
// areas: kind 0 green (lawn), 1 beach (sand), 2 square (paving); no building stands in one
const AK = { park: 0, garden: 0, grass: 0, cemetery: 0, grave_yard: 0, pitch: 0, wood: 0, forest: 0, scrub: 0, meadow: 0, playground: 0, recreation_ground: 0,
    farmland: 0, orchard: 0, village_green: 0, allotments: 0, plant_nursery: 0, grassland: 0, heath: 0, greenfield: 0,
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
const onLand = (x, z) => !SEAQ.some(q => pip(q, x, z));
// piers and breakwaters: walkways and rock walls on the water
const PIERS = extra.coast.filter(c => c.k !== 'coastline').map(c => ({ q: gp(c.g), k: c.k, a: c.a }));

// ---------------------------------------------------------------- where the town is built, and how (DESIGN.md 4.9)
// built: inside OpenStreetMap's residential / commercial / retail / industrial land, or among its mapped buildings (2+ within
// 45 m), in 25 m cells; a town with neither near its centre is built within a third of its box round the centre
const BC = 25, BNX = Math.ceil((BOX.x1 - BOX.x0) / BC), BNZ = Math.ceil((BOX.z1 - BOX.z0) / BC), BUILT = new Uint8Array(BNX * BNZ);
const INDUS = [], MED = (city.medina || []).map(m => ({ x: m[0], z: m[1], r: m[2] }));
{
    const BLD = extra.blds.map(b => { let x = 0, z = 0; const q = gp(b.g); for (const p of q) { x += p[0]; z += p[1]; } return [x / q.length, z / q.length]; });
    const near = new Uint16Array(BNX * BNZ);
    for (const [x, z] of BLD) { const i = Math.floor((x - BOX.x0) / BC), j = Math.floor((z - BOX.z0) / BC); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < BNX && jj < BNZ && Math.hypot(BOX.x0 + (ii + 0.5) * BC - x, BOX.z0 + (jj + 0.5) * BC - z) < 45) near[jj * BNX + ii]++; } }
    for (let k = 0; k < near.length; k++) if (near[k] >= 2) BUILT[k] = 1;
    for (const a of extra.areas) if (/^(residential|commercial|retail|industrial)$/.test(a.k) && a.g && a.r !== 'inner') {
        const q = gp(a.g); if (q.length < 3) continue;
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
        if (a.k === 'industrial') INDUS.push({ q, x0, z0, x1, z1 });
        for (let j = Math.max(0, Math.floor((z0 - BOX.z0) / BC)); j <= Math.min(BNZ - 1, Math.floor((z1 - BOX.z0) / BC)); j++)
            for (let i = Math.max(0, Math.floor((x0 - BOX.x0) / BC)); i <= Math.min(BNX - 1, Math.floor((x1 - BOX.x0) / BC)); i++) if (pip(q, BOX.x0 + (i + 0.5) * BC, BOX.z0 + (j + 0.5) * BC)) BUILT[j * BNX + i] = 1;
    }
    // and where the streets are as close as a town's (OpenStreetMap maps the streets of many Moroccan towns but few of their
    // buildings or their residential land: Ksar El Kebir, Souk El Arbaa): 350 m+ of streets within 75 m (a grid of streets about
    // 80 m apart has ~450 m; tracks between fields, ~150 m)
    const SL = new Float32Array(BNX * BNZ);
    for (const r of extra.roads) {
        if (!/^(residential|living_street|unclassified|tertiary|secondary|primary|trunk|service|pedestrian)$/.test(r.h) || r.a) continue;
        const q = gp(r.g);
        for (let k = 1; k < q.length; k++) {
            const [ax, az] = q[k - 1], [bx, bz] = q[k], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / 5));
            for (let u = 0; u < m; u++) { const t = (u + 0.5) / m, i = Math.floor((ax + (bx - ax) * t - BOX.x0) / BC), j = Math.floor((az + (bz - az) * t - BOX.z0) / BC); if (i >= 0 && j >= 0 && i < BNX && j < BNZ) SL[j * BNX + i] += L / m; }
        }
    }
    let nd = 0;
    for (let j = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++) {
        if (BUILT[j * BNX + i]) continue;
        let sum = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < BNX && jj < BNZ && a * a + b * b <= 9) sum += SL[jj * BNX + ii]; }
        if (sum >= 350) { BUILT[j * BNX + i] = 2; nd++; }
    }
    for (let k = 0; k < BUILT.length; k++) if (BUILT[k] === 2) BUILT[k] = 1;
    if (isMainThread) console.log(ID, 'built land from the streets', (nd * BC * BC / 1e6).toFixed(2) + ' km2');
    let n = 0; for (const v of BUILT) n += v;
    const rc = Math.min(BOX.x1 - BOX.x0, BOX.z1 - BOX.z0) / 6;
    let nc = 0; for (let j = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++) if (BUILT[j * BNX + i] && Math.hypot(BOX.x0 + (i + 0.5) * BC, BOX.z0 + (j + 0.5) * BC) < rc) nc++;
    if (!nc) for (let j = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++) if (Math.hypot(BOX.x0 + (i + 0.5) * BC, BOX.z0 + (j + 0.5) * BC) < rc * 2) { BUILT[j * BNX + i] = 1; n++; }
    if (isMainThread) console.log(ID, 'buildings mapped', BLD.length, 'built land', (n * BC * BC / 1e6).toFixed(2) + ' km2');
}
const builtAt = (x, z) => { const i = Math.floor((x - BOX.x0) / BC), j = Math.floor((z - BOX.z0) / BC); return i >= 0 && j >= 0 && i < BNX && j < BNZ && BUILT[j * BNX + i] === 1; };
// the looks: the old town (medina zones of import-town), industry, the main streets' busier centre, the rest low houses; a
// douar's houses 1-2 floors
// (0.60.0) the douar is in Sidi Kacem's map: its mosque at the owner's pin (tools/lib/towns.mjs spots), and every house farther
// than TOWN.urban from the centre a douar's (1-2 floors)
const SPOTS = (TOWN.spots || []).map(q => { const [x, z] = toXY(q.c[0], q.c[1]); return { ...q, x, z }; });
const MOSQUES = SPOTS.filter(q => q.mosque).map(q => [q.x, q.z]);
const RURAL_R = TOWN.urban || 1e9, CENTRE_R = Math.min(2 * TOWN.half[0], 2 * TOWN.half[1]) * 0.16;
const districtAt = (x, z) => {
    if (MED.some(m => Math.hypot(m.x - x, m.z - z) < m.r)) return 'medina';
    for (const a of INDUS) if (x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && pip(a.q, x, z)) return 'industrial';
    if (Math.hypot(x, z) > RURAL_R) return 'marshan';
    return Math.hypot(x, z) < CENTRE_R ? 'south' : 'mghogha';
};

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
    function roadYD(x, z) {                      // [height, distance to the nearest street's centre line (99: none near)]
        SIO[0] = x + cx; SIO[1] = z + cz;
        return surfaceAt(SURF, SIO) ? [SIO[2], SIO[3]] : [terrainBin(x + cx, z + cz), 99];
    }
    function greenY(x, z) {                      // lawns, parks, woods: the street's height by it, the terrain's away from it (8-30 m)
        SIO[0] = x + cx; SIO[1] = z + cz;
        const t = terrainBin(x + cx, z + cz); if (!surfaceAt(SURF, SIO)) return t;
        const k = Math.max(0, Math.min(1, (SIO[3] - 8) / 22)), w = k * k * (3 - 2 * k);
        return (SIO[2] + 0.17) * (1 - w) + t * w;
    }
    // street segments in 16 m cells: the nearest street and how far its kerb is (lots face streets, not the sea or the box edge)
    const GC2 = 16, GG = new Map();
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
    return { roads, JL, roadY, roadYD, greenY, streetNear, nearestStreet };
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
    const asphaltParts = [], paveParts = [], laneParts = [], dirtParts = [], dirtEdgeParts = [];
    for (const r of roads) {
        const line = r.pts.map(p => [p[0], p[2]]);
        if (r.lane) { for (const x of offsetOpen([line], r.hw)) laneParts.push(x); continue; }
        if (r.fl & 16) { for (const x of offsetOpen([line], r.hw)) dirtParts.push(x); for (const x of offsetOpen([line], r.hw + r.pv)) dirtEdgeParts.push(x); continue; }   // (0.62.0: a douar's dirt lane, its edge sloping up to the ground beside it)
        for (const x of offsetOpen([line], r.hw)) asphaltParts.push(x);
        for (const x of offsetOpen([line], r.hw + r.pv)) paveParts.push(x);
    }
    for (const J of JL) {
        if (J.r <= 4) continue;
        const n = 24, ring = [], ring2 = [];
        for (let i = 0; i < n; i++) { const c = Math.cos(i / n * 6.2832), s = Math.sin(i / n * 6.2832); ring.push([J.x + c * J.r, J.z + s * J.r]); ring2.push([J.x + c * (J.r + 0.9), J.z + s * (J.r + 0.9)]); }
        asphaltParts.push(P(ring)); paveParts.push(P(ring2));
    }
    return { asphaltParts, paveParts, laneParts, dirtParts, dirtEdgeParts };
}
const shift = (paths, dx, dz) => paths.map(p => p.map(q => ({ X: q.X + Math.round(dx * S), Y: q.Y + Math.round(dz * S) })));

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
    const depth = (dname === 'marshan' ? 10 : dname === 'medina' ? 9 : dname === 'industrial' ? 24 : dname === 'dradeb' ? 10 : 13) + rnd() * 4;
    const ring = clip(C.ClipType.ctDifference, Bk, offsetClosed(Bk, -depth));
    const onOutline = (p) => { for (const o of local) for (let i = 0; i < o.length; i++) if (distToSeg(p, o[i], o[(i + 1) % o.length]) < 0.35) return true; return false; };
    let taken = [];
    const mine = [];
    for (let i = 0; i < sides.length; i++) {
        const a = sides[i], b = sides[(i + 1) % sides.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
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
            let lot = clip(C.ClipType.ctIntersection, [wedge], ring);
            if (taken.length) lot = clip(C.ClipType.ctDifference, lot, taken);
            for (const piece of lot) if (area(piece) >= 22) { mine.push(piece); taken.push(piece); }
        }
        if (taken.length > 24) taken = union(taken);
    }
    taken = union(taken);
    for (const rest of clip(C.ClipType.ctDifference, ring, taken)) if (area(rest) >= 40 && area(rest) < 1500) mine.push(rest);
    const lots = [], open = [0, 1, 2].flatMap(k => areasIn(k, x0, z0, x1, z1));      // parks, beaches, squares: no building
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
        if (!builtAt(lx + cx, lz + cz)) continue;                       // (the fields between the towns' houses stay open)
        const rural = Math.hypot(lx + cx, lz + cz) > RURAL_R;           // (0.60.0: a douar's houses beyond the town)
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2 && onOutline(a) && onOutline(b)) fronts.push(i); }
        if (fronts.length > 16) fronts.length = 16;
        const st = F.streetNear(lx, lz);
        const fy = fronts.map(i => { const a = poly[i], b = poly[(i + 1) % poly.length]; let m = -1e9; for (let t = 0; t <= 4; t++) m = Math.max(m, F.roadY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return m; });
        let floors = D.base + (st.cls <= 2 ? 2 : st.cls === 3 ? 1 : 0) + (fronts.length > 1 ? 1 : 0) + Math.floor(rnd() * 5) - 2;
        if (dname === 'centre' && st.cls <= 2 && rnd() < 0.06) floors += 6 + Math.floor(rnd() * 8);       // a few towers on the avenues
        let y0 = 1e9; for (const p of poly) y0 = Math.min(y0, F.roadY(p[0], p[1]));
        const shop = fronts.length > 0 && rnd() < D.shops * (st.cls <= 3 ? 1.2 : 0.7) ? 1 : 0;
        lots.push({ poly: poly.map(p => [p[0] + cx, p[1] + cz]), cx: lx + cx, cz: lz + cz, fronts, fy, floors, y0: y0 - 0.6, shop, cls: st.cls, nm: st.nm, dist: di,
            seed: Math.floor(rnd() * 1e6), block: id, max: rural ? 2 : dname === 'centre' ? 24 : D.max, min: rural ? 1 : D.min });
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < lots.length; i++) if (lots[i].floors < 15) lots[i].floors = Math.max(lots[i - 1].floors - 3, Math.min(lots[i - 1].floors + 3, lots[i].floors));
    let fsum = 0, ymin = 1e9;
    for (const l of lots) { l.floors = Math.max(l.min, Math.min(l.max, l.floors)); fsum += l.floors; ymin = Math.min(ymin, l.y0); }
    // the skyline seen from far: the outline of the block's buildings (merged), simple (8 m, at most 48 corners), its roof
    // cut into triangles here; a park or a square in the block stays open
    const hulls = [];
    if (lots.length) {
        const merged = offsetClosed(union(lots.map(l => P(l.poly.map(p => [p[0] - cx, p[1] - cz])))), 1.5);
        for (const m of offsetClosed(merged, -1.5)) {
            if (area(m) < 150 || C.Clipper.Area(m) < 0) continue;
            const o = U(m);
            let tol = 8, hp = simplify(o, tol);
            while (hp.length > 48 && tol < 64) hp = simplify(o, tol *= 2);
            if (hp.length < 3 || hp.length > 48) continue;
            const flat = []; for (const q of hp) flat.push(q[0], q[1]);
            const tri = earcut(flat);
            if (tri.length) hulls.push({ p: hp.map(p => [p[0] + cx, p[1] + cz]), tri, h: (fsum / lots.length) * 3.1 + 2.4, y: ymin, d: di });
        }
    }
    return { lots, hulls };
}

// ---------------------------------------------------------------- one tile: ground, curbs, props (the lots come from the blocks)
// ground kinds (src/world/world.js GROUND): 0 asphalt, 1 pavement, 2 block floor, 3 lane (cobbles), 4 lawn, 5 sand, 6 square, 7 quay
const GK = { asphalt: 0, pave: 1, yard: 2, lane: 3, green: 4, sand: 5, square: 6, quay: 7, dirt: 8, dirtEdge: 8 };   // (0.62.0: 8 earth, a douar's dirt lanes)
function buildTile(ti, tj, lotPolys) {
    let seed = (ti * 7919 + tj * 104729 + 12345) >>> 0 || 1;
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
    // piers and breakwaters over the water (walkways, rock walls)
    const pierParts = [];
    for (const p of PIERS) {
        let inside = false; for (const q of p.q) if (q[0] > TX0 - 60 && q[0] < TX0 + T + 60 && q[1] > TZ0 - 60 && q[1] < TZ0 + T + 60) { inside = true; break; }
        if (!inside) continue;
        const loc = p.q.map(q => [q[0] - CX, q[1] - CZ]);
        if (p.a && loc.length > 3) pierParts.push(P(loc)); else for (const x of offsetOpen([loc], p.k === 'breakwater' ? 6 : 2.5)) pierParts.push(x);
    }
    if (!roads.length && !(lotPolys && lotPolys.length) && !pierParts.length) return null;
    const { asphaltParts, paveParts, laneParts, dirtParts, dirtEdgeParts } = streetParts(roads, JL);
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
    const dirtAll = dirtParts.length ? clean(clip(D, union(dirtParts), streets.concat(lanesAll))) : [], dirtWide = dirtParts.length ? clean(clip(D, union(dirtEdgeParts), streets.concat(lanesAll))) : [];
    if (dirtAll.length) { surf.dirt = clip(I, dirtAll, TILE); surf.dirtEdge = clip(I, clip(D, dirtWide, dirtAll), TILE); }
    let open = clip(D, clip(I, land, TILE), union(streets.concat(lanesAll, dirtWide)));
    if (greenA.length) { const g = AP(greenA); surf.green = clip(I, open, g); open = clip(D, open, g); }
    if (beachA.length) { const g = AP(beachA); surf.sand = clip(I, open, g); open = clip(D, open, g); }
    if (squareA.length) { const g = AP(squareA); surf.square = clip(I, open, g); open = clip(D, open, g); }
    surf.yard = open;
    if (pierParts.length) surf.quay = clip(D, clip(I, union(pierParts), TILE), union(land.concat(streets)));
    // heights: streets and everything near them follow the street surface; a beach slopes down to the water
    const QUAY = SEA + 2.0;
    const sandY = (x, z) => { const [y, d] = F.roadYD(x, z); const k = Math.max(0, Math.min(1, (d - 6) / 35)), s = k * k * (3 - 2 * k); return Math.max(SEA + 0.08, (y + 0.15) * (1 - s) + (SEA + 0.08) * s); };
    const yOf = { asphalt: (x, z) => roadY(x, z), pave: (x, z) => roadY(x, z) + 0.15, lane: (x, z) => roadY(x, z) + 0.15, yard: (x, z) => roadY(x, z) + 0.15,
        green: greenY, square: (x, z) => roadY(x, z) + 0.15, sand: sandY, quay: () => QUAY };
    yOf.dirt = (x, z) => roadY(x, z) + 0.02; yOf.dirtEdge = (x, z) => { const [y, d] = F.roadYD(x, z); return y + 0.02 + 0.13 * Math.max(0, Math.min(1, (d - 2.0) / 0.8)); };   // (0.62.0: driven where drawn; the edge up to the ground's 15 cm)
    const CELLS = { asphalt: 16, pave: 16, lane: 16, square: 16, yard: 32, green: 32, sand: 32, quay: 32, dirt: 16, dirtEdge: 16 };
    if (Math.hypot(CX, CZ) > RURAL_R - 200) for (const k of ['yard', 'green']) { const town = yOf[k]; yOf[k] = (x, z) => Math.hypot(x + CX, z + CZ) > RURAL_R ? countryY(x + CX, z + CZ) : town(x, z); CELLS[k] = 16; }   // (0.64.0: the countryside's yards and fields)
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
    const meshes = [];
    for (const k of Object.keys(GK)) if (surf[k] && surf[k].length) { const m = cellMesh(surf[k], yOf[k], CELLS[k]); if (m.idx.length) meshes.push({ kind: GK[k], ...m }); }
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
    for (const p of surf.asphalt) {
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
                cellCuts(a, b, 32, TS);                                         // pieces at the 32 m cells of the ground beside it
                for (let k = 1; k < TS.length; k++) {
                    const t0 = TS[k - 1], t1 = TS[k];
                    wallPiece([a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], topOf);
                }
            }
        }
    };
    const landTop = (x, z) => { if (beachA.length && inArea(beachA, x + CX, z + CZ)) return sandY(x, z); return roadY(x, z) + 0.15; };
    wallsOf(clip(I, land, TILE), landTop);
    if (surf.quay && surf.quay.length) wallsOf(surf.quay, () => QUAY);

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
        if (r.cls <= 3) along(r, 26, (x, y, z, dx, dz) => {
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
            trees.push([px, drawnAt(px, pz, greenY(px, pz)), pz, Math.floor(rnd() * 255), Math.min(3.6, 1.8 + rnd() * 1.6, room)]);
        }
    }
    // (0.16.19) the palms' places that hold trees now: ordinary trees there (after the others, in the file's order), the palms
    // left as they were (every place and every random number as before, so nothing else in the tile moves)
    const keepP = [];
    for (const p of palms) {
        if (!p[4]) { keepP.push(p); continue; }
        trees.push([p[0], p[1], p[2], (Math.round(p[0] * 7 + p[2] * 13) & 255), Math.max(1.8, Math.min(2.8, lotDist(p[0], p[2]) + 0.7))]);
    }
    return { ti, tj, cx: CX, cz: CZ, meshes, curbs, walls, lamps, palms: keepP, parked, trees };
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
    // --index: only the index, the roads and the terrain (traffic lights, places, names), the tiles kept as they are
    const INDEX_ONLY = args.includes('--index');
    let tiles, hulls;
    if (INDEX_ONLY) tiles = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).tiles;
    else {
        // 1. the city's blocks: what the streets (with their pavements) and the lanes leave of the land in the city's box
        const { paveParts, asphaltParts, laneParts, dirtEdgeParts } = streetParts(ROADS, JUNCS);
        const streets = union(paveParts.concat(asphaltParts, laneParts, dirtEdgeParts));
        console.log('streets merged', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
        const bt = tree(C.ClipType.ctDifference, LAND, streets);
        const blockJobs = [];
        (function walk(n) { for (const ch of n.Childs()) { if (!ch.IsHole() && area(ch.Contour()) >= 60) blockJobs.push({ type: 'block', id: blockJobs.length, a: area(ch.Contour()), rings: [U(ch.Contour())].concat(ch.Childs().filter(h => h.IsHole()).map(h => U(h.Contour()))) }); walk(ch); } })(bt);
        blockJobs.sort((a, b) => b.a - a.a);
        console.log('blocks', blockJobs.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s, workers', NW, 'origin', ORIGIN, 'Y0', Y0);
        const lotsBy = new Map(); hulls = [];
        let nlots = 0;
        await pool(blockJobs, (m) => {
            for (const l of m.lots) { const k = tileOf(l.cx, l.cz).join('_'); if (!lotsBy.has(k)) lotsBy.set(k, []); lotsBy.get(k).push(l); nlots++; }
            for (const h of m.hulls) hulls.push(h);
        });
        // (0.61.0, owner: "make the whole village, not just the mosque ... the buildings are all one floor and very traditional
        // homes") the countryside's houses where they really stand: every building outline beyond the town (TOWN.urban) from
        // Microsoft's Global ML Building Footprints (tools/footprints.mjs, ODbL), instead of the made-up ones along the tracks.
        // Each one floor in the douar's look (district 14, src/world/facade.js), cut clear of the streets and tracks; where a few
        // stand round a yard, the yard's wall (2.2 m) with its gate on the street's side.
        const FPF = `data/osm/towns/${ID}-buildings.json`;
        if (fs.existsSync(FPF)) {
            const FP = JSON.parse(fs.readFileSync(FPF, 'utf8')), di = DIST_IDS.indexOf('douar');
            let dropped = 0, cut = 0, kept = 0, walls = 0;
            for (const [k, L] of lotsBy) { const keep = L.filter(l => Math.hypot(l.cx, l.cz) <= RURAL_R); dropped += L.length - keep.length; nlots -= L.length - keep.length; lotsBy.set(k, keep); }
            hulls = hulls.filter(h => { let x = 0, z = 0; for (const q of h.p) { x += q[0]; z += q[1]; } return Math.hypot(x / h.p.length, z / h.p.length) <= RURAL_R; });
            const roadsNear = (x0, z0, x1, z1, m) => ROADS.filter(r => r.x1 > x0 - m && r.x0 < x1 + m && r.z1 > z0 - m && r.z0 < z1 + m);
            const streetsAround = (x0, z0, x1, z1) => { const out = []; for (const r of roadsNear(x0, z0, x1, z1, 12)) for (const q of offsetOpen([r.pts.map(p => [p[0], p[2]])], r.hw + r.pv + 0.4)) out.push(q); return out; };
            const houses = [];
            for (const g of FP.b) {
                let poly = []; for (let k = 0; k < g.length; k += 2) { const [x, z] = toXY(g[k], g[k + 1]); poly.push([x - ORIGIN[0], z - ORIGIN[1]]); }
                let cx = 0, cz = 0; for (const q of poly) { cx += q[0]; cz += q[1]; } cx /= poly.length; cz /= poly.length;
                if (Math.hypot(cx, cz) <= RURAL_R || cx < BOX.x0 || cx > BOX.x1 || cz < BOX.z0 || cz > BOX.z1) continue;
                let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
                if (x1 - x0 > 80 || z1 - z0 > 80) continue;
                let pieces = [P(poly)];
                const st = streetsAround(x0, z0, x1, z1);
                if (st.length) { const c = clip(C.ClipType.ctDifference, pieces, st); if (c.length !== 1 || Math.abs(area(c[0]) - area(pieces[0])) > 0.5) cut++; pieces = c; }
                for (const pc of pieces) {
                    if (area(pc) < 14) continue;
                    let q = simplify(U(C.Clipper.CleanPolygon(pc, 0.05 * S)), 0.3);
                    if (q.length < 3 || q.length > 40) continue;
                    if (signedArea(q) < 0) q.reverse();
                    houses.push(q);
                }
            }
            // a house's lot: its front the side nearest a street (if within 25 m), its floor on the lowest ground under it
            const toLot = (q, floors, seed) => {
                let lx = 0, lz = 0; for (const p of q) { lx += p[0]; lz += p[1]; } lx /= q.length; lz /= q.length;
                // (0.64.0) on the ground as drawn there: at each corner the ground itself and as the 16 m mesh draws it (bilinear in
                // its cell, tiles' yard cells from BOX.x0 + T / 2); the lowest and the highest
                let y0 = 1e9, y1 = -1e9; const G0x = BOX.x0 - ORIGIN[0] + T / 2, G0z = BOX.z0 - ORIGIN[1] + T / 2;
                for (const p of q) {
                    const i = Math.floor((p[0] - G0x) / 16), j = Math.floor((p[1] - G0z) / 16), ax = G0x + i * 16, az = G0z + j * 16, u = (p[0] - ax) / 16, v = (p[1] - az) / 16;
                    const m = (countryY(ax, az) * (1 - u) + countryY(ax + 16, az) * u) * (1 - v) + (countryY(ax, az + 16) * (1 - u) + countryY(ax + 16, az + 16) * u) * v, g = countryY(p[0], p[1]);
                    y0 = Math.min(y0, g, m); y1 = Math.max(y1, g, m);
                }
                let best = 25, fi = -1, nm = 0, cls = 6;
                for (const r of roadsNear(lx - 25, lz - 25, lx + 25, lz + 25, 0)) for (let i = 1; i < r.pts.length; i++) {
                    const A = r.pts[i - 1], B = r.pts[i], dx = B[0] - A[0], dz = B[2] - A[2], l2 = dx * dx + dz * dz || 1e-9;
                    for (let e = 0; e < q.length; e++) {
                        const mx = (q[e][0] + q[(e + 1) % q.length][0]) / 2, mz = (q[e][1] + q[(e + 1) % q.length][1]) / 2;
                        const t = Math.max(0, Math.min(1, ((mx - A[0]) * dx + (mz - A[2]) * dz) / l2)), d = Math.hypot(A[0] + dx * t - mx, A[2] + dz * t - mz);
                        if (d < best && Math.hypot(q[(e + 1) % q.length][0] - q[e][0], q[(e + 1) % q.length][1] - q[e][1]) > 2.5) { best = d; fi = e; nm = r.nm; cls = r.cls; }
                    }
                }
                if (floors && fi < 0) { let L = -1; for (let e = 0; e < q.length; e++) { const l = Math.hypot(q[(e + 1) % q.length][0] - q[e][0], q[(e + 1) % q.length][1] - q[e][1]); if (l > L) { L = l; fi = e; } } }   // (0.64.0: every house has a front, so its floor sits on its highest corner)
                return { poly: q, cx: lx, cz: lz, fronts: floors && fi >= 0 ? [fi] : [], fy: floors && fi >= 0 ? [y1 + 0.12] : [], floors, y0: y0 - 0.3, shop: 0, cls: Math.min(7, cls), nm, dist: di, seed, block: 64000, max: floors, min: floors };
            };
            let seed = 12345; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
            const add = (l) => { const k = tileOf(l.cx, l.cz).join('_'); if (!lotsBy.has(k)) lotsBy.set(k, []); lotsBy.get(k).push(l); nlots++; };
            const lots = houses.map(q => toLot(q, 1, Math.floor(rnd() * 1e6)));
            for (const l of lots) { add(l); kept++; }
            // the yards: houses within 5 m of each other, two or more, their hull (a little out) where no house stands, a 3 m gate
            // on the side nearest a street
            const near = (a, b) => { for (const p of a.poly) for (let i = 0; i < b.poly.length; i++) if (distToSeg(p, b.poly[i], b.poly[(i + 1) % b.poly.length]) < 5) return true; return false; };
            const grid = new Map(), G = 40, gk = (x, z) => Math.floor(x / G) * 100000 + Math.floor(z / G);
            lots.forEach((l, i) => { const k = gk(l.cx, l.cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
            const grp = lots.map((_, i) => i), find = (i) => grp[i] === i ? i : (grp[i] = find(grp[i]));
            lots.forEach((l, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grid.get(gk(l.cx, l.cz) + a * 100000 + b) || []) if (j > i && find(i) !== find(j) && Math.hypot(lots[j].cx - l.cx, lots[j].cz - l.cz) < 45 && near(l, lots[j])) grp[find(i)] = find(j); });
            const groups = new Map(); lots.forEach((l, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(l); });
            for (const g of groups.values()) {
                if (g.length < 2) continue;
                const pts = g.flatMap(l => l.poly).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
                const lo = [], hi = []; for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
                for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
                const hull = lo.slice(0, -1).concat(hi.slice(0, -1)); if (hull.length < 3) continue;
                const ha = Math.abs(signedArea(hull)), ba = g.reduce((s, l) => s + Math.abs(signedArea(l.poly)), 0);
                if (ha > 1400 || ha < ba * 1.25) continue;                                        // (a hamlet, not a yard; or no yard)
                const ring = offsetClosed([P(hull)], 0.3)[0]; if (!ring) continue;
                const R0 = U(ring), inHouse = (x, z) => g.some(l => pip(l.poly, x, z) || l.poly.some((p, i) => distToSeg([x, z], p, l.poly[(i + 1) % l.poly.length]) < 0.5));
                const st = streetsAround(...[Math.min(...R0.map(p => p[0])), Math.min(...R0.map(p => p[1])), Math.max(...R0.map(p => p[0])), Math.max(...R0.map(p => p[1]))]);
                const onStreet = (x, z) => st.some(q => pip(U(q), x, z));
                // the gate: the middle of the side nearest a street
                let gate = -1, gd = 1e9;
                for (let i = 0; i < R0.length; i++) {
                    const a = R0[i], b = R0[(i + 1) % R0.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) continue;
                    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
                    for (const r of roadsNear(mx, mz, mx, mz, 60)) for (let k = 1; k < r.pts.length; k++) { const d = distToSeg([mx, mz], [r.pts[k - 1][0], r.pts[k - 1][2]], [r.pts[k][0], r.pts[k][2]]); if (d < gd) { gd = d; gate = i; } }
                    if (gate < 0) gate = i;
                }
                for (let i = 0; i < R0.length; i++) {
                    const a = R0[i], b = R0[(i + 1) % R0.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.5) continue;
                    const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, n = Math.max(1, Math.ceil(len / 0.5));
                    let s0 = -1;
                    for (let k = 0; k <= n; k++) {
                        const s = k / n * len, x = a[0] + tx * s, z = a[1] + tz * s;
                        const free = k < n && !inHouse(x, z) && !onStreet(x, z) && !(i === gate && Math.abs(s - len / 2) < 1.5);
                        if (free && s0 < 0) s0 = s;
                        if ((!free || k === n) && s0 >= 0) {
                            const s1 = Math.min(len, s), w = 0.13;
                            if (s1 - s0 > 0.8) {
                                const A = [a[0] + tx * s0, a[1] + tz * s0], B = [a[0] + tx * s1, a[1] + tz * s1];
                                const q = [[A[0] + tz * w, A[1] - tx * w], [B[0] + tz * w, B[1] - tx * w], [B[0] - tz * w, B[1] + tx * w], [A[0] - tz * w, A[1] + tx * w]];
                                if (signedArea(q) < 0) q.reverse();
                                add(toLot(q, 0, Math.floor(rnd() * 1e6))); walls++;
                            }
                            s0 = -1;
                        }
                    }
                }
            }
            // their skyline from far (one hull for houses close together, as the blocks')
            for (const g of groups.values()) {
                const merged = offsetClosed(union(g.map(l => P(l.poly))), 1.5);
                for (const m of offsetClosed(merged, -1.5)) {
                    if (area(m) < 60 || C.Clipper.Area(m) < 0) continue;
                    const o = U(m); let tol = 2, hp = simplify(o, tol); while (hp.length > 48 && tol < 64) hp = simplify(o, tol *= 2);
                    if (hp.length < 3 || hp.length > 48) continue;
                    const tri = earcut(hp.flat()); if (!tri.length) continue;
                    { const y = Math.min(...g.map(l => l.y0)); hulls.push({ p: hp, tri, h: Math.max(...g.map(l => (l.fy.length ? Math.max(...l.fy) : l.y0 + 0.75) + (l.floors ? 3.45 : 2.2))) - y, y, d: di }); }   // (0.64.0: up to its highest roof)
                }
            }
            console.log('countryside: made-up houses dropped', dropped, '; real outlines', kept, '(cut clear of a street', cut + ')', '; yard walls', walls);
            // (0.64.0, owner 2026-12-15: "add buildings for Souk Larba3 and make it similar to the real world") a town whose
            // buildings are all real (TOWN.fpTown): every outline in the town from the same footprints, instead of the made-up
            // lots; town buildings (the district's floors, fewer for the small ones, sheds for the big ones), their fronts on the
            // streets they stand along, their floors at the street's height
            if (TOWN.fpTown) {
                const [fa0, fo0] = toXY(FP.box[2], FP.box[1]), [fa1, fo1] = toXY(FP.box[0], FP.box[3]);
                const fx0 = fa0 - ORIGIN[0], fz0 = fo0 - ORIGIN[1], fx1 = fa1 - ORIGIN[0], fz1 = fo1 - ORIGIN[1];
                const inFP = (x, z) => x > fx0 && x < fx1 && z > fz0 && z < fz1 && Math.hypot(x, z) <= RURAL_R;
                let tdrop = 0, tkept = 0, tcut = 0, sheds = 0, tshops = 0;
                for (const [k, L] of lotsBy) { const keep = L.filter(l => !inFP(l.cx, l.cz)); tdrop += L.length - keep.length; nlots -= L.length - keep.length; lotsBy.set(k, keep); }
                hulls = hulls.filter(h => { let x = 0, z = 0; for (const q of h.p) { x += q[0]; z += q[1]; } return !inFP(x / h.p.length, z / h.p.length); });
                const open = [0, 1, 2].flatMap(k => areasIn(k, fx0, fz0, fx1, fz1));
                const G0x = BOX.x0 - ORIGIN[0] + T / 2, G0z = BOX.z0 - ORIGIN[1] + T / 2;
                const townY = (x, z) => { SIO[0] = x; SIO[1] = z; return surfaceAt(SURF, SIO) ? SIO[2] : terrainBin(x, z); };
                const kerb = (x, z, m) => { let best = 1e9, r0 = null; for (const r of roadsNear(x, z, x, z, m + 20)) for (let i = 1; i < r.pts.length; i++) { const d = distToSeg([x, z], [r.pts[i - 1][0], r.pts[i - 1][2]], [r.pts[i][0], r.pts[i][2]]) - r.hw - r.pv; if (d < best) { best = d; r0 = r; } } return [best, r0]; };
                let ts = 777; const trnd = () => { ts ^= ts << 13; ts >>>= 0; ts ^= ts >> 17; ts ^= ts << 5; ts >>>= 0; return ts / 4294967296; };
                const tlots = [];
                for (const g of FP.b) {
                    let poly = []; for (let k = 0; k < g.length; k += 2) { const [x, z] = toXY(g[k], g[k + 1]); poly.push([x - ORIGIN[0], z - ORIGIN[1]]); }
                    let cx = 0, cz = 0; for (const q of poly) { cx += q[0]; cz += q[1]; } cx /= poly.length; cz /= poly.length;
                    if (!inFP(cx, cz) || (open.length && inArea(open, cx, cz))) continue;
                    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
                    if (x1 - x0 > 140 || z1 - z0 > 140) continue;
                    let pieces = [P(poly)];
                    const st = streetsAround(x0, z0, x1, z1);
                    if (st.length) { const c = clip(C.ClipType.ctDifference, pieces, st); if (c.length !== 1 || Math.abs(area(c[0]) - area(pieces[0])) > 0.5) tcut++; pieces = c; }
                    for (const pc of pieces) {
                        if (area(pc) < 12) continue;
                        let q = simplify(U(C.Clipper.CleanPolygon(pc, 0.05 * S)), 0.3);
                        if (q.length < 3 || q.length > 40) continue;
                        if (signedArea(q) < 0) q.reverse();
                        let lx = 0, lz = 0; for (const p of q) { lx += p[0]; lz += p[1]; } lx /= q.length; lz /= q.length;
                        const A = Math.abs(signedArea(q)), shed = A > 900;
                        const dname = shed ? 'industrial' : districtAt(lx, lz), D = DIST[dname];
                        // its fronts: the sides along a street (both ends within 3.5 m of its kerb); none, the side nearest one
                        const fronts = []; let near = 1e9, fi = -1, st0 = null;
                        for (let e = 0; e < q.length; e++) {
                            const a = q[e], b = q[(e + 1) % q.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1.2) continue;
                            const ka = kerb(a[0], a[1], 4), kb = kerb(b[0], b[1], 4), km = kerb((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 25);
                            if (ka[0] < 3.5 && kb[0] < 3.5 && fronts.length < 16) { fronts.push(e); st0 = st0 || km[1]; }
                            if (km[0] < near && len > 2.5) { near = km[0]; fi = e; if (!st0) st0 = km[1]; }
                        }
                        const onStreet = fronts.length > 0;
                        if (!onStreet && fi >= 0) fronts.push(fi);
                        if (!fronts.length) { let L = -1; for (let e = 0; e < q.length; e++) { const l = Math.hypot(q[(e + 1) % q.length][0] - q[e][0], q[(e + 1) % q.length][1] - q[e][1]); if (l > L) { L = l; fi = e; } } fronts.push(fi); }
                        // on the ground as drawn: at each corner the yard's height there and as its 32 m mesh draws it (bilinear
                        // in its cell); the floor under the lowest, the doors over the highest
                        let y0 = 1e9, y1 = -1e9;
                        for (const p of q) {
                            const i = Math.floor((p[0] - G0x) / 32), j = Math.floor((p[1] - G0z) / 32), ax = G0x + i * 32, az = G0z + j * 32, u = (p[0] - ax) / 32, v = (p[1] - az) / 32;
                            const m = (townY(ax, az) * (1 - u) + townY(ax + 32, az) * u) * (1 - v) + (townY(ax, az + 32) * (1 - u) + townY(ax + 32, az + 32) * u) * v, g = townY(p[0], p[1]);
                            y0 = Math.min(y0, g, m); y1 = Math.max(y1, g, m);
                        }
                        const fy = fronts.map(e => { const a = q[e], b = q[(e + 1) % q.length]; let m = y1 + 0.27; for (let t = 0; t <= 4; t++) m = Math.max(m, townY(a[0] + (b[0] - a[0]) * t / 4, a[1] + (b[1] - a[1]) * t / 4) + 0.15); return m; });
                        const cls = st0 ? st0.cls : 5;
                        let floors = shed ? 1 + (trnd() < 0.3 ? 1 : 0) : D.base + (onStreet && cls <= 2 ? 1 : 0) + Math.floor(trnd() * 3) - 1;
                        if (!shed) floors = Math.max(D.min, Math.min(D.max, floors));
                        if (A < 70) floors = Math.min(floors, 1 + (trnd() < 0.5 ? 1 : 0)); else if (A < 120) floors = Math.min(floors, 2 + (trnd() < 0.4 ? 1 : 0));
                        const shop = onStreet && !shed && trnd() < D.shops * (cls <= 3 ? 1.2 : 0.7) ? 1 : 0; tshops += shop; if (shed) sheds++;
                        const l = { poly: q, cx: lx, cz: lz, fronts, fy, floors, y0: y0 - 0.45, shop, cls: Math.min(7, cls), nm: st0 ? st0.nm : 0, dist: DIST_IDS.indexOf(dname),
                            seed: Math.floor(trnd() * 1e6), block: 63000 + (tlots.length % 1000), max: floors, min: floors };
                        tlots.push(l); add(l); tkept++;
                    }
                }
                // their skyline from far: the outline of the buildings that touch (as the blocks'), at their mean height
                const grid = new Map(), G = 60, gk = (x, z) => Math.floor(x / G) * 100000 + Math.floor(z / G);
                tlots.forEach((l, i) => { const k = gk(l.cx, l.cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
                const merged = offsetClosed(union(tlots.map(l => P(l.poly))), 1.5);
                for (const m of offsetClosed(merged, -1.5)) {
                    if (area(m) < 120 || C.Clipper.Area(m) < 0) continue;
                    const o = U(m); let tol = 4, hp = simplify(o, tol); while (hp.length > 48 && tol < 64) hp = simplify(o, tol *= 2);
                    if (hp.length < 3 || hp.length > 48) continue;
                    const tri = earcut(hp.flat()); if (!tri.length) continue;
                    let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9; for (const p of o) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); bz0 = Math.min(bz0, p[1]); bz1 = Math.max(bz1, p[1]); }
                    let fs2 = 0, n = 0, y = 1e9;
                    for (let a = Math.floor(bx0 / G); a <= Math.floor(bx1 / G); a++) for (let b = Math.floor(bz0 / G); b <= Math.floor(bz1 / G); b++) for (const i of grid.get(a * 100000 + b) || []) { const l = tlots[i]; if (pip(o, l.cx, l.cz)) { fs2 += l.floors; n++; y = Math.min(y, l.y0); } }
                    if (!n) continue;
                    hulls.push({ p: hp, tri, h: (fs2 / n) * 3.1 + 2.4, y, d: DIST_IDS.indexOf(districtAt(o[0][0], o[0][1])) });
                }
                console.log('the town: made-up buildings dropped', tdrop, '; real outlines', tkept, '(cut clear of a street', tcut + ')', '; sheds', sheds, '; shops', tshops);
            }
        }
        // (0.58.0) the douar's mosque, at the owner's pin (the town's centre; OpenStreetMap does not have it): a prayer hall of one
        // floor and its square minaret at a corner, as Moroccan minarets are, on the first spot near the pin clear of the streets
        for (const MOSQUE of MOSQUES) {
            const clear = (x, z) => { for (const r of ROADS) { if (x < r.x0 - 30 || x > r.x1 + 30 || z < r.z0 - 30 || z > r.z1 + 30) continue;
                for (let i = 1; i < r.pts.length; i++) { const A = r.pts[i - 1], B = r.pts[i], dx = B[0] - A[0], dz = B[2] - A[2], l2 = dx * dx + dz * dz || 1e-9;
                    const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / l2)); if (Math.hypot(A[0] + dx * t - x, A[2] + dz * t - z) - r.hw - r.pv < 11) return false; } } return true; };
            let mx = MOSQUE[0], mz = MOSQUE[1];
            find: for (let rr = 0; rr <= 90; rr += 3) for (let a = 0; a < 16; a++) { const x = MOSQUE[0] + Math.cos(a * Math.PI / 8) * rr, z = MOSQUE[1] + Math.sin(a * Math.PI / 8) * rr; if (clear(x, z)) { mx = x; mz = z; break find; } }
            const hx = 7, hz = 5.5, rect = [[mx - hx, mz - hz], [mx + hx, mz - hz], [mx + hx, mz + hz], [mx - hx, mz + hz]];
            for (const [k, L] of lotsBy) lotsBy.set(k, L.filter(l => !l.poly.some(p => Math.abs(p[0] - mx) < hx + 3 && Math.abs(p[1] - mz) < hz + 3) && !(Math.abs(l.cx - mx) < hx + 3 && Math.abs(l.cz - mz) < hz + 3)));
            let y0 = 1e9; for (const p of rect) y0 = Math.min(y0, terrainBin(p[0], p[1])); y0 -= 0.6;
            const di = DIST_IDS.indexOf(districtAt(mx, mz)), qx = mx - hx + 1.8, qz = mz - hz + 1.8, r = 1.8;
            const M = [{ poly: rect, cx: mx, cz: mz, floors: 1 }, { poly: [[qx - r, qz - r], [qx + r, qz - r], [qx + r, qz + r], [qx - r, qz + r]], cx: qx, cz: qz, floors: 7 }];
            for (const l of M) { Object.assign(l, { fronts: [], fy: [], y0, shop: 0, cls: 5, nm: 0, dist: Math.max(0, di), seed: 777, block: 65000, max: l.floors, min: l.floors });
                const k = tileOf(l.cx, l.cz).join('_'); if (!lotsBy.has(k)) lotsBy.set(k, []); lotsBy.get(k).push(l); }
            console.log('the mosque and its minaret at', mx.toFixed(0), mz.toFixed(0));
        }
        for (const q of SPOTS) { let n = 0; for (const L of lotsBy.values()) for (const l of L) if (Math.hypot(l.cx - q.x, l.cz - q.z) < q.r) n++; console.log(q.id, 'houses', n); }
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
        // 3. the skyline (one hull per block), the terrain (40 m), the roads (people, traffic), the index
        const fw = new W(); fw.u32(hulls.length);
        for (const h of hulls) {
            const [ti, tj] = tileOf(h.p[0][0], h.p[0][1]);
            fw.u16(Math.max(0, ti)); fw.u16(Math.max(0, tj)); fw.u8(h.p.length); fw.u8(Math.min(255, Math.round(h.h))); fw.i16(Math.round(h.y * 10)); fw.u8(h.d);
            for (const q of h.p) { fw.f32(q[0]); fw.f32(q[1]); }
            fw.u8(h.tri.length / 3); for (const i of h.tri) fw.u8(i);                 // the roof's triangles
        }
        fs.writeFileSync(path.join(OUT, 'far.bin'), zlib.gzipSync(fw.done(), { level: 9 }));
    }
    const TG = 40, tx0 = TX0G, tz0 = BOX.z0 - 800, tnx = Math.ceil((BOX.x1 + 800 - TX0G) / TG) + 1, tnz = Math.ceil((BOX.z1 - BOX.z0 + 1600) / TG) + 1;
    const tw = new W(); tw.f32(tx0 - ORIGIN[0]); tw.f32(tz0 - ORIGIN[1]); tw.f32(TG); tw.u16(tnx); tw.u16(tnz);
    for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) tw.i16(Math.round((groundAbs(tx0 + i * TG, tz0 + j * TG) - Y0) * 10));
    fs.writeFileSync(path.join(OUT, 'terrain.bin'), zlib.gzipSync(tw.done(), { level: 9 }));
    // roads.bin 'SKR2': per street its class, half width, flags (1 one-way, 2 roundabout, 4 steps, 8 lane), pavement, name and
    // its centre line simplified (0.25 m across, 0.12 m in height): the first point as 3 x f32, then steps of int16 dm (x, z)
    // and the height as int16 cm
    const rw = new W(); rw.u32(0x32524B53); rw.u32(ROADS.length);
    let npts = 0;
    for (const r of ROADS) {
        const q = rdp3(r.pts, 0.25, 0.12);
        npts += q.length;
        rw.u16(q.length); rw.u8(r.cls); rw.u8(Math.round(r.hw * 10)); rw.u8((r.one ? 1 : 0) | (r.ra ? 2 : 0) | (r.fl & 1 ? 4 : 0) | (r.lane ? 8 : 0) | (r.fl & 16)); rw.u8(Math.round(r.pv * 10)); rw.u16(r.nm);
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
    fs.writeFileSync(path.join(OUT, 'roads.bin'), zlib.gzipSync(rw.done(), { level: 9 }));
    console.log('road points', npts, 'of', ROADS.reduce((s, r) => s + r.pts.length, 0));
    fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({
        v: 2, license: 'Streets, lanes, parks, coast: (c) OpenStreetMap contributors, ODbL 1.0 (main streets through imad-os/g_taxi). Heights: AWS Terrain Tiles.' +
            (fs.existsSync(`data/osm/towns/${ID}-buildings.json`) ? ' Countryside buildings: Microsoft Global ML Building Footprints, ODbL 1.0.' : ''),
        origin: [ORIGIN[0], Y0, ORIGIN[1]], seaY: +(1.4 - Y0).toFixed(2), T, box: [BOX.x0 - ORIGIN[0], BOX.z0 - ORIGIN[1], NX, NZ], districts: DIST_IDS,
        tiles: tiles.sort((a, b) => a[1] - b[1] || a[0] - b[0]), names: city.names.map(n => Array.isArray(n) ? n : [n || '', '']),
        // places to go to (menu): Boulevard Pasteur, then the named areas west to east [name, Arabic name, x, z]
        lights: trafficLights(),
        // places to go to (menu): the town's centre, then its named areas west to east [name, Arabic name, x, z]
        places: [[TOWN.fr, TOWN.ar, 0, 0]].concat(city.areas.map(a => { const n = city.names[a[2]]; return [Array.isArray(n) ? n[0] : n, Array.isArray(n) ? n[1] : '', Math.round(a[0]), Math.round(a[1])]; })
            .sort((a, b) => a[2] - b[2])),
        west: 0,
        land: [[BOX.x0, BOX.z0, BOX.x1, BOX.z1]],
        // (0.58.0) which town this is (src/world/world.js world.town; src/sim/region.js has its place on the Earth)
        town: { id: ID, n: { en: TOWN.en, fr: TOWN.fr, es: TOWN.es, ar: TOWN.ar }, c: city.c, Y0, urban: TOWN.urban || 0 }
    }));
    // (0.71.0) the tiles in packs of 4 x 4 (tools/lib/pack.mjs: My PC's USB copy takes 4000 files at most); --index keeps the packs
    if (!INDEX_ONLY) console.log('packs', packTown(OUT).packs);
    else if (fs.existsSync(path.join(OUT, 'p'))) { const I = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')); I.pack = TILE_PACK; fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(I)); }
    console.log('done', ((Date.now() - t0) / 1000).toFixed(0) + ' s', 'far', (fs.statSync(path.join(OUT, 'far.bin')).size / 1024).toFixed(0) + ' KB',
        'terrain', (fs.statSync(path.join(OUT, 'terrain.bin')).size / 1024).toFixed(0) + ' KB', 'roads', (fs.statSync(path.join(OUT, 'roads.bin')).size / 1024).toFixed(0) + ' KB');
}
