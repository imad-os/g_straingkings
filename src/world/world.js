// The city (Phase 1, DESIGN.md 4.1): built by tools/build-city.mjs into 256 m tiles (assets/city/t/<i>_<j>.bin) and
// streamed around the camera. A loaded tile is cut into 64 m chunks; each has a base mesh (ground, curbs, road paint,
// lamps, palms), the pools of lamp light, a simple building mesh (LOD1) and, near the camera, a detailed one (LOD0, built
// a few lots per frame, dropped when far). Beyond the loaded tiles: the skyline (one hull per block at its average height)
// and the hills, per tile, in 1 km groups (a loaded tile's part is skipped); the sea. Tiles are fetched, then built one
// small step at a time within a few milliseconds a frame, and freed when far. Coordinates: the game's frame (origin
// Boulevard Pasteur, metres, x east, z south, y up from the origin's ground).
import { Builder, mesh, freeMesh } from '../engine/gl.js';
import { rng } from '../engine/math.js';
import { L, K } from './materials.js';
import { buildLot } from './facade.js';
import { lamp, palm, tree } from './props.js';
import { buildCar, PAINTS, TAXI, BUS, C3_VARS } from './car.js';
import { TRUCK_PAINTS } from './truck.js';
import { buildBike } from './bike.js';
import { signals, setupSignals, signalPole, lightState } from './signals.js';
import { terraces } from './terrace.js';
import { baseChunk, BASES, baseClear } from './bases.js';
import { bayChunk, BAYS, bayClear } from './bays.js';
import { parkChunk, PARKS, parkClear } from './parkings.js';
import { placeChunk, gateLots, placeLamp, settsAt, lively } from './landmarks.js';
import { ISLES } from './places/isles.js';
import { MOUTH } from './places/cave-line.js';
import { setNames } from './names.js';
import { ship, shipAt, shipIn, shipLots, shipShapes, SH } from './ship.js';
import { SETS, yard, yardAt, YH } from './sets.js';
import { cutAtJoins, connect, leadOn } from './streets.js';

export const CH = 64;
const TILES = [];                                    // every tile, to loop over without an iterator (no garbage)
const TREE_GAP = typeof location !== "undefined" && /[?&]trees=all\b/.test(location.search) ? 0 : 20, TREEK = [];   // (dev ?trees=all: every tree, as before)
export const world = { carSurfR: 300, peds: new Float32Array(48), pedN: 0, men: new Float32Array(48), menN: 0, treeStat: [0, 0], treeLog: typeof location !== 'undefined' && /[?&]dev\b/.test(location.search) ? [] : null, walker: { on: false, x: 0, z: 0 }, pcar: { on: false, x: 0, z: 0, vx: 0, vz: 0, speed: 0, fx: 0.5, fz: 1, hl: 2, hw: 0.9 }, time: 0, I: null, area: null, chunks: [], farGroups: [], terrainRing: null, sea: null, cars: null, tour: null, half: 0, tiles: new Map(), pvs: null,
    T: 256, bx: 0, bz: 0, NX: 0, NZ: 0, loadedTiles: 0, building: 0, onTileData: null, noTraffic: false, solid: null };   // (dev: onTileData the city bot; noTraffic the checks that need empty streets)

import { surfaceGrid, surfaceAt } from './surface.js';
import { packCache } from '../engine/pack.js';
import { shoreOf, risersOf, foamStrip } from './shore.js';
let SURFG = null; const SIO = new Float64Array(4);            // the street surface (src/world/surface.js): the same the city was built on

// ---------------------------------------------------------------- loading: the index, roads, skyline, terrain
// our binary files are stored gzipped (GitHub Pages does not compress .bin): unpacked by the browser (DecompressionStream)
function NOP() { }
export function unpack(buf) {
    const u = new Uint8Array(buf, 0, 2);
    if (u[0] !== 0x1f || u[1] !== 0x8b) return Promise.resolve(buf);
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function loadCity(base, V, progress = NOP) {          // (0.59.2: the coach loads a town with no progress bar: progress was undefined)
    const I = await (await fetch(base + 'index.json' + V)).json();
    const [rb, fb, tb] = await Promise.all(['roads.bin', 'far.bin', 'terrain.bin'].map(f => fetch(base + f + V).then(r => r.arrayBuffer()).then(unpack)));
    world.I = I; world.base = base; world.V = V; world.T = I.T; GSH = I.west || 0; GSV = I.north || 0;
    world.town = I.town || null;                                       // (0.58.0: another town than Tangier: tools/build-town.mjs; null in Tangier)
    [world.bx, world.bz, world.NX, world.NZ] = I.box;
    world.half = Math.max(Math.abs(world.bx), Math.abs(world.bx + world.NX * I.T), Math.abs(world.bz), Math.abs(world.bz + world.NZ * I.T));
    for (const t of I.tiles) { const o = { ti: t[0], tj: t[1], bytes: t[2], st: 0, buf: null, chunks: [], parked: [], slots: [], job: null, d: 0.5, fails: 0, retry: 0 }; world.tiles.set(t[0] * 1000 + t[1], o); TILES.push(o); }
    progress(0.2);
    // roads (people, traffic, road paint, heights): 'SKR2' (tools/build-city.mjs): per street its class, half width, flags
    // (1 one-way, 2 roundabout, 4 steps, 8 lane), pavement, name, and its simplified centre line (first point f32, then steps
    // of int16 dm in x and z and the height in int16 cm)
    const dv = new DataView(rb), roads = [];
    const NAMES = I.names.map(n => Array.isArray(n) ? nameParts(n[0] || '', n[1] || '') : nameParts(n || '', '')), NONE = ['', ''];
    if (dv.getUint32(0, true) !== 0x32524B53) throw new Error('roads.bin: old format');
    let o = 8;
    for (let r = 0, nr = dv.getUint32(4, true); r < nr; r++) {
        const n = dv.getUint16(o, true), cls = dv.getUint8(o + 2), hw = dv.getUint8(o + 3) / 10, fl = dv.getUint8(o + 4), pv = dv.getUint8(o + 5) / 10, nm = dv.getUint16(o + 6, true);
        o += 8;
        const p = new Float32Array(n * 3);
        let qx = Math.round(dv.getFloat32(o, true) * 10), qz = Math.round(dv.getFloat32(o + 8, true) * 10);
        p[0] = qx / 10; p[1] = dv.getFloat32(o + 4, true); p[2] = qz / 10; o += 12;
        for (let k = 1; k < n; k++, o += 6) { qx += dv.getInt16(o, true); qz += dv.getInt16(o + 2, true); p[k * 3] = qx / 10; p[k * 3 + 1] = dv.getInt16(o + 4, true) / 100; p[k * 3 + 2] = qz / 10; }
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (let k = 0; k < p.length; k += 3) { if (p[k] < x0) x0 = p[k]; if (p[k] > x1) x1 = p[k]; if (p[k + 2] < z0) z0 = p[k + 2]; if (p[k + 2] > z1) z1 = p[k + 2]; }
        const N = NAMES[nm] || NONE;
        roads.push({ p, hw, cls, pv, one: fl & 1, ra: (fl >> 1) & 1, steps: (fl >> 2) & 1, lane: (fl >> 3) & 1, name: N[0], nameAr: N[1], x0, z0, x1, z1, idx: r, ns: 0,
            light: null, len: 0, conn: null, di: -1, comp: 0, dirt: (fl >> 4) & 1, rur: 0, busy: 0, on: 0, at: 0, cut: 0, tail: null });   // (ns: roadsNearN's stamp; 0.16.15 every field from the start, one shape: the traffic's
            // code stays optimised: light (signals.js), len / conn (drivable: cars()), di / comp (src/sim/route.js))
    }
    // (0.62.0) the countryside: beyond the town's own houses (index.json town.urban, tools/lib/towns.mjs; 0: Tangier); its roads
    // take few cars, no taxi and no bus; dirt: a douar's earth lanes (roads.bin flag 16), rarely driven
    world.rur = (I.town && I.town.urban) || 0; LAID = Float64Array.from((I.laid || []).flat()); ISLES.length = 0; for (const q of I.isles || []) ISLES.push(q[0], q[1], q[2]);
    // (step 8) busy: the car streets of a popular place, small ones on the map: traffic starts there too (placeCar)
    if (!I.town) for (const r of roads) r.busy = lively(r) ? 1 : 0;
    WILD = Float64Array.from((I.wild || []).flat());
    if (world.rur || WILD.length) for (const r of roads) r.rur = rural((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) ? 1 : 0;
    // the junction plazas (asphalt circles of the big junctions) in 32 m cells: x, z, radius
    const np = o + 4 <= rb.byteLength ? dv.getUint32(o, true) : 0; o += 4;
    for (let k = 0; k < np; k++, o += 9) {
        const x = dv.getFloat32(o, true), z = dv.getFloat32(o + 4, true), r = dv.getUint8(o + 8) / 10;
        for (let a = Math.floor((x - r) / SC); a <= Math.floor((x + r) / SC); a++) for (let b = Math.floor((z - r) / SC); b <= Math.floor((z + r) / SC); b++) {
            const key = a * 8192 + b; let l = PLZ.get(key); if (!l) PLZ.set(key, l = []); l.push(x, z, r);
        }
    }
    // then every junction (x, z, radius, height: the street surface's flat circles; roads.bin from 0.6.1)
    const JS = []; const nj = o + 4 <= rb.byteLength ? dv.getUint32(o, true) : 0; o += 4;
    for (let k = 0; k < nj; k++, o += 11) JS.push(dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getUint8(o + 8) / 10, dv.getInt16(o + 9, true) / 100);
    world.area = { roads, junctions: [], seaY: I.seaY, origin: I.origin, parked: [], half: world.half };
    roundabouts(roads);                                                 // (0.16.22: one way round, anticlockwise)
    if (!I.town) cutAtJoins(roads);                                     // (0.85.0: before anything is made of the streets: their grid, surface, lights)
    roadGrid(roads);
    SURFG = surfaceGrid(roads, JS);
    setupSignals(I, roads, world.bx, world.bz, CH);                    // traffic lights: poles, phases, roads' stop lines
    progress(0.35);
    terrain(tb, I.seaY);
    skyline(fb);
    if (I.shopNames) try { setNames((await (await fetch(base + 'names.json' + V)).json()).n); } catch (e) { console.warn('names', e); }      // (step 9: the real names over the shops: before the first tile is built)
    progress(0.5);
    // the visibility table (tools/build-pvs.mjs, gzip): which chunks can be seen from each chunk at street level
    try {
        const r = await fetch(base + 'pvs.bin' + V);
        if (r.ok) {
            const raw = typeof DecompressionStream === 'function' ? await unpack(await r.arrayBuffer()) : null;
            if (raw) { const dv = new DataView(raw); if (dv.getUint32(0, true) === 0x31564B53) world.pvs = { cols: dv.getUint16(4, true), rows: dv.getUint16(6, true), R: dv.getUint8(8), nb: dv.getUint8(9), d: new Uint8Array(raw, 10) }; }
        }
    } catch (e) { world.pvs = null; }
    cars(world.area);
    world.tour = tourPath(world.area);
}

// roads by 256 m cell (roads near a chunk for its paint, near the camera for people); their segments by 32 m cell
// (ax, ay, az, bx, by, bz: heights for the camera and the car, the nearest street)
const RG = new Map(), RC = 256, SG = new Map(), SC = 32;
function roadGrid(roads) {
    for (const r of roads) {
        for (let j = Math.floor(r.z0 / RC); j <= Math.floor(r.z1 / RC); j++) for (let i = Math.floor(r.x0 / RC); i <= Math.floor(r.x1 / RC); i++) {
            const k = i * 4096 + j; if (!RG.has(k)) RG.set(k, []); RG.get(k).push(r);
        }
        const p = r.p;
        for (let k = 3; k < p.length; k += 3) {
            const ax = p[k - 3], az = p[k - 1], bx = p[k], bz = p[k + 2], l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)), n = Math.max(1, Math.ceil(l / 8));
            let last = -1;
            for (let s = 0; s <= n; s++) {
                const key = Math.floor((ax + (bx - ax) * s / n) / SC) * 8192 + Math.floor((az + (bz - az) * s / n) / SC);
                if (key === last) continue; last = key;
                let a = SG.get(key); if (!a) SG.set(key, a = []);
                if (a.length >= 6 && a[a.length - 6] === ax && a[a.length - 4] === az && a[a.length - 3] === bx && a[a.length - 1] === bz) continue;
                a.push(ax, p[k - 2], az, bx, p[k + 1], bz);
            }
        }
    }
}
// roads whose box meets the 256 m cell of (x, z) and its 8 neighbours: into out[0 .. n - 1], n returned. out is never emptied
// (emptying an array drops its storage: every push after it allocated again; 1 MB a second from the wheels' street tests,
// 0.4.8), each road found once (a stamp); the cells are whole numbers, so no number is boxed on the way
let RSTAMP = 1;
// per style (world.cars.styles): half length, collision circle radius and spacing (3 circles along it), the box people walk round
export const HALF_L = new Float32Array([1.98, 2.28, 2.19, 2.28, 0.92, 1.02, 2.58, 2.31, 5.6, 1.98, 1.98, 3.66, 3.36, 2.2, 1.12]);   // (14 the police motorbike: 0.57.0)   // (11 the box truck, 12 the tipper, 13 the Tesla: 0.39.0)
export const COLL_R = new Float32Array([0.93, 0.93, 0.93, 0.93, 0.42, 0.42, 0.95, 0.95, 1.28, 0.93, 0.93, 1.25, 1.25, 0.95, 0.47]);
export const COLL_S = new Float32Array([1.3, 1.3, 1.3, 1.3, 0.5, 0.5, 1.65, 1.4, 4.3, 1.3, 1.3, 2.45, 2.15, 1.4, 0.6]);
export const BOX_W = new Float32Array([0.92, 0.92, 0.92, 0.92, 0.32, 0.32, 0.95, 0.95, 1.28, 0.92, 0.92, 1.24, 1.24, 0.95, 0.46]);
// (0.75.0) a car standing somewhere (parked, left, a wreck, a mission's): every one with the same fields in the same order. They were
// made in 20 places with different fields: code reading many of them (the people's and his walls round cars) then made a new number
// object for every x, z and h it read, 12 MB in a 12 s chase. Fields not given stay undefined, as before
export function standing(p) {
    const c = { style: '', si: 0, kvx: 0.5, kvz: 0.5, kw: 0.5, x: 0.5, y: 0.5, z: 0.5, h: 0.5, c: null, lights: 0, lean: 0.5, hp: undefined, dk: 0.5, wreck: false, fireT: 0.5, own: undefined, patrol: undefined, mdl: undefined, up: undefined, trk: undefined,
        tesla: undefined, fixed: undefined, depot: undefined, deco: undefined, npc: undefined, mission: undefined, knocked: undefined, coop: undefined, net: undefined, lt: undefined, v: undefined, picked: undefined, hacked: undefined, tile: undefined, on: undefined, taken: undefined, bk: undefined, fu: undefined, lay: undefined };
    c.lean = c.dk = c.fireT = 0;
    for (const k in p) c[k] = p[k];
    return c;
}
// (0.84.0) a car put back from the save or after a journey stands at the street's height until its piece of the map is there; then on the ground as
// drawn (a beach lies metres under the road above it). Twice a second, a few cars
export function settleCars() { const L = world.cars && world.cars.left; if (!L) return; for (let i = 0; i < L.length; i++) { const c = L[i]; if (!c.lay) continue; const t = world.tiles.get(Math.floor((c.x - world.bx) / world.T) * 1000 + Math.floor((c.z - world.bz) / world.T)); if (t && t.st === 4 && t.gnd) { c.y = footAt(c.x, c.z); c.lay = undefined; } } }
export function isBig(si) { return si === 8 || si === 11 || si === 12; }   // (the bus and the trucks)
export function isBike(si) { return si === 4 || si === 5 || si === 14; }   // (0.57.0: 14 the police motorbike)
export function roadsNearN(x, z, out) { return roadsNearC(Math.floor(x / RC), Math.floor(z / RC), out); }
function roadsNearC(ci, cj, out) {
    const st = ++RSTAMP; let n = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = RG.get((ci + a) * 4096 + cj + b); if (!l) continue;
        for (let k = 0; k < l.length; k++) { const r = l[k]; if (r.ns !== st) { r.ns = st; out[n++] = r; } }
    }
    return n;
}
export function roadsNear(x, z, out) { const n = roadsNearN(x, z, out); out.length = n; return out; }   // the exact list (callers not every frame)
// the nearest point of a street's centre line within `cells` x 32 m: (x, y, z) into out, its squared distance returned (1e9: none)
const PQ = new Float64Array(4);                      // a point query: x, z in; the squared distance, the terrain's height out
function nearestSeg(x, z, cells, out) { PQ[0] = x; PQ[1] = z; nearestSegQ(cells, out); return PQ[2]; }
function nearestSegQ(cells, out) {
    const x = PQ[0], z = PQ[1], ci = Math.floor(x / SC), cj = Math.floor(z / SC);
    let best = 1e9;
    for (let a = -cells; a <= cells; a++) for (let b = -cells; b <= cells; b++) {
        const l = SG.get((ci + a) * 8192 + cj + b); if (!l) continue;
        for (let k = 0; k < l.length; k += 6) {
            const ax = l[k], az = l[k + 2], dx = l[k + 3] - ax, dz = l[k + 5] - az, l2 = dx * dx + dz * dz || 1e-9;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = (px - x) * (px - x) + (pz - z) * (pz - z);
            if (d < best) { best = d; out[0] = px; out[1] = l[k + 1] + (l[k + 4] - l[k + 1]) * t; out[2] = pz; }
        }
    }
    PQ[2] = best;
}
const NSO = new Float32Array(3);
export function streetHeading(x, z) {             // the heading (rad) along the street nearest (x, z)
    const ci = Math.floor(x / SC), cj = Math.floor(z / SC);
    let best = 1e9, h = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const l = SG.get((ci + a) * 8192 + cj + b); if (!l) continue;
        for (let k = 0; k < l.length; k += 6) {
            const ax = l[k], az = l[k + 2], dx = l[k + 3] - ax, dz = l[k + 5] - az, l2 = dx * dx + dz * dz || 1e-9;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
            if (d < best) { best = d; h = Math.atan2(dx, dz); }
        }
    }
    return h;
}
export function nearestRoad(x, z, out) {          // the nearest point on a street (x, y, z) within ~100 m, into out; false if none
    return nearestSeg(x, z, 3, out) < 1e9;
}
const ONS = [];
const PLZ = new Map();
const OQ = new Float64Array(3);
export function inPlaza(x, z) {                    // inside a big junction's plaza (its asphalt circle)?
    const pl = PLZ.get(Math.floor(x / SC) * 8192 + Math.floor(z / SC));
    if (pl) for (let k = 0; k < pl.length; k += 3) { const dx = pl[k] - x, dz = pl[k + 1] - z; if (dx * dx + dz * dz < pl[k + 2] * pl[k + 2]) return true; }
    return false;
}
export function onStreet(x, z, margin) { OQ[0] = x; OQ[1] = z; OQ[2] = margin; return onStreetQ(); }   // inside some street's asphalt (+ margin)? (the medina's lanes are not asphalt)
// the middle of a lane, where people pass (0.81.0: a café's table stood there in Rue Siaghine)
export function onLane(x, z) {
    const nn = roadsNearC(Math.floor(x / RC), Math.floor(z / RC), ONS);
    for (let k = 0; k < nn; k++) {
        const r = ONS[k], p = r.p, w = r.hw - 0.2; if (!r.lane || x < r.x0 - w || x > r.x1 + w || z < r.z0 - w || z > r.z1 + w) continue;
        for (let i = 3; i < p.length; i += 3) {
            const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * t - x, ez = az + dz * t - z;
            if (ex * ex + ez * ez < w * w) return true;
        }
    }
    return false;
}
function onStreetQ() {
    const x = OQ[0], z = OQ[1], margin = OQ[2];
    const pl = PLZ.get(Math.floor(x / SC) * 8192 + Math.floor(z / SC));
    if (pl) for (let k = 0; k < pl.length; k += 3) { const dx = pl[k] - x, dz = pl[k + 1] - z, r = pl[k + 2] + margin; if (dx * dx + dz * dz < r * r) return true; }
    const nn = roadsNearC(Math.floor(x / RC), Math.floor(z / RC), ONS), near = ONS;
    for (let k = 0; k < nn; k++) {
        const r = near[k], p = r.p, w = r.hw + margin;
        if (r.lane) continue;
        if (x < r.x0 - w || x > r.x1 + w || z < r.z0 - w || z > r.z1 + w) continue;
        for (let i = 3; i < p.length; i += 3) {
            const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * t - x, ez = az + dz * t - z;
            if (ex * ex + ez * ez < w * w) return true;
        }
    }
    return false;
}
// OpenStreetMap often names a street in both scripts in one string ("Rue Zerktouni زنقة زرقطوني"): split it into the
// Latin part (French, Spanish, English screens) and the Arabic part (Arabic screen); numbers stay with the word before them
const AR = /[\u0600-\u06FF]/, LAT = /[A-Za-z\u00C0-\u024F]/;
function split(s) {
    const w = s.split(/\s+/).filter(Boolean), g = w.map(x => AR.test(x) ? 1 : LAT.test(x) ? 0 : -1);
    for (let i = 1; i < g.length; i++) if (g[i] < 0) g[i] = g[i - 1];
    for (let i = g.length - 2; i >= 0; i--) if (g[i] < 0) g[i] = g[i + 1];
    return [w.filter((x, i) => g[i] !== 1).join(' '), w.filter((x, i) => g[i] === 1).join(' ')];
}
export function nameParts(n0, n1) {
    const [l0, a0] = split(n0), [l1, a1] = split(n1), l = l0 || l1, latin = l ? l.charAt(0).toUpperCase() + l.slice(1) : a0 || a1;
    return [latin, a1 || a0 || latin];
}
const SAT = [];
export function streetAt(x, z, maxD) {             // the nearest named street within maxD m (its road record), or null
    const nn = roadsNearN(x, z, SAT), near = SAT;
    let best = maxD * maxD, out = null;
    for (let k = 0; k < nn; k++) {
        const r = near[k], p = r.p, w = maxD + r.hw;
        if (!r.name || x < r.x0 - w || x > r.x1 + w || z < r.z0 - w || z > r.z1 + w) continue;
        for (let i = 3; i < p.length; i += 3) {
            const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * t - x, ez = az + dz * t - z;
            const d = Math.max(0, Math.sqrt(ex * ex + ez * ez) - r.hw);
            if (d * d < best) { best = d * d; out = r; }
        }
    }
    return out;
}
// ---------------------------------------------------------------- the parked vehicles near him (0.10.8, owner 2026-12-01)
// "Sometimes empty and sometimes crowded": a fixed number near him instead of a share of every parking place. Within r (the
// distance the cars are drawn at): none where there are no buildings, 2 to 4 where there are (more buildings, more cars).
// Vehicles appear only out of his sight (behind the camera or far off) and go once he is well away. A vehicle he took leaves
// its place empty until the tile is loaded again. Called twice a second; nothing allocated (a scratch list of slots).
const PCAND = [];
export const parkInfo = { n: 0, target: 0, lots: 0 };
export function parkStep(px, pz, r, seen) {
    const C = world.cars; if (!C) return;
    const P = C.parked, r2 = r * r, far2 = (r + 40) * (r + 40);
    for (let i = P.length - 1; i >= 0; i--) {                       // gone far behind him: back to its slot
        const c = P[i], dx = c.x - px, dz = c.z - pz; if (dx * dx + dz * dz < far2) continue;
        P.splice(i, 1); const tp = c.tile.parked, k = tp.indexOf(c); if (k >= 0) tp.splice(k, 1); c.on = false;
    }
    let n = 0; for (let i = 0; i < P.length; i++) { const dx = P[i].x - px, dz = P[i].z - pz; if (dx * dx + dz * dz < r2) n++; }
    let lots = 0; const CHS = world.chunks;                          // the buildings around him: the lots of the chunks within r
    for (let i = 0; i < CHS.length; i++) { const ch = CHS[i], dx = ch.cx - px, dz = ch.cz - pz; if (dx * dx + dz * dz < r2) lots += ch.lots.length; }
    const target = lots < 3 ? 0 : lots < 25 ? 2 : lots < 60 ? 3 : 4;
    parkInfo.n = n; parkInfo.target = target; parkInfo.lots = lots;
    if (n > target) {                                                 // one too many: the farthest one out of sight goes
        let best = -1, bd = -1;
        for (let i = 0; i < P.length; i++) { const c = P[i], dx = c.x - px, dz = c.z - pz, d = dx * dx + dz * dz; if (d < r2 && d > bd && !seen(c.x, c.y, c.z)) { bd = d; best = i; } }
        if (best >= 0) { const c = P[best]; P.splice(best, 1); const tp = c.tile.parked, k = tp.indexOf(c); if (k >= 0) tp.splice(k, 1); c.on = false; }
        return;
    }
    if (n >= target) return;
    PCAND.length = 0;                                                 // a free place within r, 30 m off at least, out of his sight
    const T = world.T, i0 = Math.floor((px - r - world.bx) / T), i1 = Math.floor((px + r - world.bx) / T), j0 = Math.floor((pz - r - world.bz) / T), j1 = Math.floor((pz + r - world.bz) / T);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const t = world.tiles.get(i * 1000 + j); if (!t || !t.slots.length) continue;
        for (let k = 0; k < t.slots.length; k++) {
            const c = t.slots[k]; if (c.on || c.taken) continue;
            const dx = c.x - px, dz = c.z - pz, d = dx * dx + dz * dz; if (d > r2 || d < 900 || (d < 110 * 110 && seen(c.x, c.y, c.z))) continue;
            PCAND.push(c);
        }
    }
    if (!PCAND.length) return;
    const c = PCAND[Math.floor(Math.random() * PCAND.length)];
    c.on = true; c.hp = 100; c.dk = 0; P.push(c); c.tile.parked.push(c);
}
export function heightAt(x, z) {                  // the street surface near (x, z) (src/world/surface.js: as the city was built), else the terrain
    if (ship.on && shipAt(x, z)) return SH[0];
    if (yard.on && yardAt(x, z)) return YH[0];
    SIO[0] = x; SIO[1] = z;
    if (SURFG && surfaceAt(SURFG, SIO)) return SIO[2];
    PQ[0] = x; PQ[1] = z; terrainQ(); return PQ[3];
}
let TER = null;
export function terrainAt(x, z) { PQ[0] = x; PQ[1] = z; terrainQ(); return PQ[3]; }
// (0.84.0) in the open country west of the city every piece of land is drawn: where nothing is, it is the sea, however high the coarse terrain
// (points 80 m apart, a cliff between two of them) says it lies. Elsewhere high ground with nothing drawn is a field.
const allDrawn = (x, z) => !world.rur && rural(x, z);
const fieldAt = (x, z) => allDrawn(x, z) ? world.I.seaY : terrainAt(x, z);
const fieldIn = (cx, cz) => (x, z) => Math.abs(x - cx) < world.T / 2 && Math.abs(z - cz) < world.T / 2 ? fieldAt(x, z) : terrainAt(x, z);      // (a tile knows only its own ground: past its border, the terrain)
function terrainQ() {
    const x = PQ[0], z = PQ[1], t = TER; if (!t) { PQ[3] = 0; return; }
    const fx = (x - t.x0) / t.step, fz = (z - t.z0) / t.step;
    const i = Math.max(0, Math.min(t.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(t.nz - 2, Math.floor(fz)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j)), h = t.h;
    PQ[3] = ((h[j * t.nx + i] * (1 - a) + h[j * t.nx + i + 1] * a) * (1 - b) + (h[(j + 1) * t.nx + i] * (1 - a) + h[(j + 1) * t.nx + i + 1] * a) * b) / 10;
}
// ---------------------------------------------------------------- the ground as drawn (the car drives on it: what you see)
// each loaded tile keeps its ground triangles (asphalt, pavements, squares, lawns, sand, quays: ~1,400 a tile) in 8 m cells;
// groundAt gives the height of the drawn triangle under (x, z) nearest the street surface there (bridges: the right layer),
// so the wheels touch exactly the asphalt and kerbs on screen; where nothing is drawn, the street surface (+ a kerb off it)
function groundIndex(G, x0, z0) {                      // x0, z0: the tile's corner; a 34 x 34 grid of 8 m cells from 8 m before it
    let n = 0; for (const g of G) n += g.idx.length / 3;
    const kd = new Uint8Array(n); n = 0; for (const g of G) { kd.fill(g.kind, n, n + g.idx.length / 3); n += g.idx.length / 3; }
    const tri = new Float32Array(n * 9), NC = 34, gx = x0 - 8, gz = z0 - 8, cnt = new Int32Array(NC * NC + 1);
    let k = 0;
    for (const g of G) { const P = g.pos, I = g.idx;
        for (let i = 0; i < I.length; i += 3, k++) for (let v = 0; v < 3; v++) { const q = I[i + v] * 3, o = k * 9 + v * 3; tri[o] = P[q]; tri[o + 1] = P[q + 1]; tri[o + 2] = P[q + 2]; } }
    const span = (o, pass, list) => {                     // the cells a triangle's box covers (counted, then filled)
        const a0 = Math.max(0, Math.floor((Math.min(tri[o], tri[o + 3], tri[o + 6]) - gx) / 8)), a1 = Math.min(NC - 1, Math.floor((Math.max(tri[o], tri[o + 3], tri[o + 6]) - gx) / 8));
        const b0 = Math.max(0, Math.floor((Math.min(tri[o + 2], tri[o + 5], tri[o + 8]) - gz) / 8)), b1 = Math.min(NC - 1, Math.floor((Math.max(tri[o + 2], tri[o + 5], tri[o + 8]) - gz) / 8));
        for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const c = b * NC + a; if (pass) list[cnt[c]++] = o / 9; else cnt[c + 1]++; }
    };
    for (let t = 0; t < n; t++) span(t * 9, 0, null);
    for (let c = 0; c < NC * NC; c++) cnt[c + 1] += cnt[c];
    const start = cnt.slice(), list = new Int32Array(cnt[NC * NC]);
    for (let t = 0; t < n; t++) span(t * 9, 1, list);
    return { tri, start, list, gx, gz, NC, kd, coast: false };                // (cell c's triangles: list[start[c] .. start[c + 1]))
}
export const GQ = new Float64Array(3);                            // (the per-step callers write x, z here and call groundQ: no number boxed)
export function groundAt(x, z) { GQ[0] = x; GQ[1] = z; return groundQ(); }
// (0.82.0) the open ground of the real places laid by hand (index.json `laid`: boxes): there the drawn ground is the ground, however far under the street it lies
let LAID = new Float64Array(0);
// (0.84.0) the open country: beyond a town's own houses, or in Tangier the Atlantic side (index.json `wild`: boxes): few cars and people, no bus and no taxi
let WILD = new Float64Array(0);
export function rural(x, z) { if (world.rur) return x * x + z * z > world.rur * world.rur; for (let i = 0; i < WILD.length; i += 4) if (x > WILD[i] && z > WILD[i + 1] && x < WILD[i + 2] && z < WILD[i + 3]) return true; return false; }
function laidAt(x, z) { for (let i = 0; i < LAID.length; i += 4) if (x >= LAID[i] && z >= LAID[i + 1] && x <= LAID[i + 2] && z <= LAID[i + 3]) return true; return false; }
// (0.16.24) where feet stand: the ground as drawn (pavements, squares, lawns raised above the street surface were drawn over people's
// feet, legs, sometimes whole people, where the street surface + 0.15 m was used); off any drawn ground the street surface + a kerb
export function footAt(x, z) { GQ[0] = x; GQ[1] = z; return groundQ(); }
export function groundQ() { groundV(); return GQ[2]; }
// (0.44.3) the same, the height left in GQ[2] and nothing returned: a number returned (or passed) across a call that is not inlined
// is boxed, garbage every call; the per-step callers (people running off, officers) use this
export function groundV() {
    const x = GQ[0], z = GQ[1];
    if (yard.on && yardAt(x, z)) { GQ[2] = YH[0]; return; }                // (0.88.0: the container yard's paving)
    if (ship.on && shipAt(x, z)) { GQ[2] = SH[0]; return; }              // (0.87.0: on the ship's deck)
    SIO[0] = x; SIO[1] = z;                                          // (the height it would have, kept in a typed array: never boxed)
    if (SURFG && surfaceAt(SURFG, SIO)) GQ[2] = SIO[2]; else { PQ[0] = x; PQ[1] = z; terrainQ(); GQ[2] = PQ[3]; }
    const hint = GQ[2];
    const t = world.tiles.get(Math.floor((x - world.bx) / world.T) * 1000 + Math.floor((z - world.bz) / world.T)), g = t && t.gnd;
    if (g) {
        const ca = Math.floor((x - g.gx) / 8), cb = Math.floor((z - g.gz) / 8);
        if (ca >= 0 && cb >= 0 && ca < g.NC && cb < g.NC) {
            const T = g.tri, c = cb * g.NC + ca, L = g.list, q1 = g.start[c + 1]; let best = 1e9, by = 0.5, bk = 0;
            for (let q = g.start[c]; q < q1; q++) {
                const o = L[q] * 9, ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8];
                const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
                const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
                if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
                const y = T[o + 1] * u + T[o + 4] * v + T[o + 7] * w, e = y > hint ? y - hint : hint - y;
                if (e < best) { best = e; by = y; bk = g.kd[L[q]]; }
            }
            // (a hillside, a lawn, a yard: the ground as drawn, however far from the street's height)
            if (best < 3 || best < 1e9 && bk > 1 && bk !== 3 && bk !== 11 || (best < 1e9 && (g.coast && by < world.I.seaY + 1 || LAID.length && laidAt(x, z)))) { GQ[2] = by; return; }     // (the shore's slope lies far under the street's height; 0.82.0: a harbour's quays, laid by hand, too)
            // (0.76.0) off the shore, over the sea: its floor (the street's height was carried on over the water: a car drove on it)
            if (best === 1e9 && shoreAt(x, z)) { GQ[2] = SHQ[0]; return; }
            if (best === 1e9 && g.coast) { PQ[0] = x; PQ[1] = z; terrainQ(); if (!(PQ[3] > world.I.seaY + 8) || allDrawn(x, z)) { GQ[2] = world.I.seaY - 4; return; } }
            if (best < 1e9 && rural(x, z)) { GQ[2] = by; return; }   // (0.64.0: out in the hills the street's surface, carried far from its street, can be metres off the ground drawn: the ground)
        }
    }
    else if (TER) {                                                 // (0.76.0) no tile here, or not loaded: a neighbour's slope, or the open sea's floor
        if (shoreAt(x, z)) { GQ[2] = SHQ[0]; return; }
        if (!t) { PQ[0] = x; PQ[1] = z; terrainQ(); if (PQ[3] < world.I.seaY + 0.6) { GQ[2] = world.I.seaY - 4; return; } }
    }
    OQ[0] = x; OQ[1] = z; OQ[2] = 0; GQ[2] = hint + (onStreetQ() ? 0 : 0.15);
}
const tileKeyAt = (x, z) => Math.floor((x - world.bx) / world.T) * 1000 + Math.floor((z - world.bz) / world.T);
// (0.23.0, the boats) is the sea what is seen at (x, z)? In a built tile: no drawn ground there above the water. Elsewhere: the
// far hills as drawn (cells of 80 m, their corners under the water sunk) lie below it. No allocation.
// (0.76.0) the shore's slopes (shore.js) reach over their tile's border: all of the loaded ones by 8 m squares of the whole map. Asked only where a
// tile draws no ground of its own; the height is left in SHQ
const SHO = new Map(), SHQ = new Float64Array(1), shoKey = (a, b) => (a + 8192) * 16384 + b + 8192;
function shoreAdd(t, P) {
    for (let o = 0; o < P.length; o += 9) {
        const a0 = Math.floor(Math.min(P[o], P[o + 3], P[o + 6]) / 8), a1 = Math.floor(Math.max(P[o], P[o + 3], P[o + 6]) / 8), b0 = Math.floor(Math.min(P[o + 2], P[o + 5], P[o + 8]) / 8), b1 = Math.floor(Math.max(P[o + 2], P[o + 5], P[o + 8]) / 8);
        for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = shoKey(a, b); let c = SHO.get(k); if (!c) SHO.set(k, c = []); c.push({ t, P, o }); (t.sho || (t.sho = [])).push(k); }
    }
}
function shoreDrop(t) { if (t.sho) for (const k of t.sho) { const c = SHO.get(k); if (!c) continue; const q = c.filter(e => e.t !== t); if (q.length) SHO.set(k, q); else SHO.delete(k); } t.sho = null; }
function shoreAt(x, z) {
    const c = SHO.get(shoKey(Math.floor(x / 8), Math.floor(z / 8))); if (!c) return false;
    let on = false;
    for (let q = 0; q < c.length; q++) {
        const T = c[q].P, o = c[q].o, ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        const y = T[o + 1] * u + T[o + 4] * v + T[o + 7] * w; if (!on || y > SHQ[0]) SHQ[0] = y; on = true;
    }
    return on;
}
const WADE = 1.05;                                                  // (0.76.0: beaches run down into the water: to the waist one walks)
export function openSea(x, z) {
    const t = TER; if (!t || !world.I) return false; if (ship.on && shipAt(x, z)) return false;
    const sea = world.I.seaY, tl = world.tiles.get(tileKeyAt(x, z)), g = tl && tl.gnd;
    if (g) {
        const ca = Math.floor((x - g.gx) / 8), cb = Math.floor((z - g.gz) / 8);
        if (ca >= 0 && cb >= 0 && ca < g.NC && cb < g.NC) {
            const T = g.tri, c = cb * g.NC + ca, L = g.list, q1 = g.start[c + 1];
            for (let q = g.start[c]; q < q1; q++) {
                const o = L[q] * 9, ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8];
                const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
                const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
                if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
                if (T[o + 1] * u + T[o + 4] * v + T[o + 7] * w > sea - WADE) return false;
            }
        }
        if (shoreAt(x, z)) return !(SHQ[0] > sea - WADE);
        // (0.25.1) inland too there are places with no drawn ground (open fields: the far hills show there): high ground is land,
        // not sea. Without this he fell "swimming" under the city there.
        PQ[0] = x; PQ[1] = z; terrainQ(); return !(PQ[3] > sea + 8) || allDrawn(x, z);
    }
    if (shoreAt(x, z)) return !(SHQ[0] > sea - WADE);
    const i = Math.floor((x - t.x0) / t.step / 2) * 2, j = Math.floor((z - t.z0) / t.step / 2) * 2;
    if (i < 0 || j < 0 || i >= t.nx - 2 || j >= t.nz - 2) return true;
    const a = (x - t.x0 - i * t.step) / (2 * t.step), b = (z - t.z0 - j * t.step) / (2 * t.step);
    const A = farY(i, j, sea), C = farY(i, j + 2, sea), D = farY(i + 2, j + 2, sea), E = farY(i + 2, j, sea);
    return (b >= a ? A + (C - A) * (b - a) + (D - A) * a : A + (D - A) * b + (E - A) * (a - b)) < sea - 0.2;
}
function farY(i, j, sea) { const y = TER.h[j * TER.nx + i] / 10; return y < sea + 0.6 ? sea - 4 : y; }

// ---------------------------------------------------------------- the far view: skyline + hills per tile, in 4 x 4 tile groups
let GSH = 0, GSV = 0;
function groupOf(key) {
    const gi = Math.floor((Math.floor(key / 1000) - GSH) / 4), gj = Math.floor((key % 1000 - GSV) / 4), gk = gi * 1000 + gj;   // (GSH: the far groups as before the city grew west)
    let g = world.farGroups.find(q => q.key === gk);
    if (!g) world.farGroups.push(g = { key: gk, b: new Builder(4096), parts: new Map(), mesh: null, runs: null });
    return g;
}
function part(g, key) { let p = g.parts.get(key); if (!p) g.parts.set(key, p = { key, w: [], t: [] }); return p; }
function terrain(buf, sea) {
    const dv = new DataView(buf), x0 = dv.getFloat32(0, true), z0 = dv.getFloat32(4, true), step = dv.getFloat32(8, true), nx = dv.getUint16(12, true), nz = dv.getUint16(14, true);
    const h = new Int16Array(buf.slice(16, 16 + nx * nz * 2));
    TER = { x0, z0, step, nx, nz, h };
    // (0.88.0) the height data has a hill of 30 m in the middle of the Bay of Tangier, where there is only water (an island 1300 m long before the Corniche, since 0.2.0): laid under the sea
    if (!world.town) { const Q = [1540, -140, 2960, -140, 2920, 190, 2770, 300, 2500, 372, 2100, 372, 1800, 322, 1560, 215], lo = Math.round((sea - 4) * 10);
        for (let j = 0; j < nz; j++) { const z = z0 + j * step; if (z < -140 || z > 372) continue; for (let i = 0; i < nx; i++) { const x = x0 + i * step; if (x < 1540 || x > 2960) continue;
            let r = false; for (let k = 0, m = Q.length - 2; k < Q.length; m = k, k += 2) if ((Q[k + 1] > z) !== (Q[m + 1] > z) && x < (Q[m] - Q[k]) * (z - Q[k + 1]) / (Q[m + 1] - Q[k + 1]) + Q[k]) r = !r; if (r) h[j * nx + i] = lo; } } }
    const LR = world.I && world.I.land;
    const ring = new Builder(8192), T = world.T, bx = world.bx, bz = world.bz, ex = bx + world.NX * T, ez = bz + world.NZ * T;
    const vtx = (b, i, j, sink) => {
        const x = x0 + i * step, z = z0 + j * step;
        let y = h[j * nx + i] / 10; if (y < sea + 0.6) y = sea - 4;
        const green = Math.max(0, Math.min(1, (y - sea) / 60));
        return b.v(x, y - sink, z, 0, 1, 0, x / 400, z / 400, 150 + 40 * (1 - green) | 0, 150 + 10 * green | 0, 120, 230, 0, K.far, 0, 0);
    };
    // cells in the city's box go with their tile (drawn while it is not loaded, a little lower than its streets); the rest is the ring
    // cells of 2 x 2 samples (80 m); cells all under the sea are left to the sea plane
    const wet = (i, j) => h[Math.min(nz - 1, j) * nx + Math.min(nx - 1, i)] / 10 < sea + 0.6;
    for (let j = 0; j < nz - 2; j += 2) for (let i = 0; i < nx - 2; i += 2) {
        if (wet(i, j) && wet(i + 2, j) && wet(i, j + 2) && wet(i + 2, j + 2) && wet(i + 1, j + 1)) continue;
        const cx = x0 + (i + 1) * step, cz = z0 + (j + 1) * step;
        if (LR && !nearLand(LR, cx, cz)) continue;          // 0.9.0: only within 800 m of the built land (as before around the old box)
        if (cx > bx && cx < ex && cz > bz && cz < ez) {
            const key = tileKeyAt(cx, cz), g = groupOf(key), b = g.b, p = part(g, key);
            const a = vtx(b, i, j, 3), c = vtx(b, i, j + 2, 3), d = vtx(b, i + 2, j + 2, 3), e = vtx(b, i + 2, j, 3);
            p.t.push(a, c, d, a, d, e);
        } else { const a = vtx(ring, i, j, 0), c = vtx(ring, i, j + 2, 0), d = vtx(ring, i + 2, j + 2, 0), e = vtx(ring, i + 2, j, 0); ring.quad(a, c, d, e); }
    }
    world.terrainRing = mesh(ring);
    const sb = new Builder(8), S = Math.max(9000, world.half + 6000);     // (0.84.0: the cape is 10 km west of the middle)
    const s0 = sb.v(-S, sea, -S, 0, 1, 0, -S / 50, -S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0), s1 = sb.v(S, sea, -S, 0, 1, 0, S / 50, -S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0);
    const s2 = sb.v(S, sea, S, 0, 1, 0, S / 50, S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0), s3 = sb.v(-S, sea, S, 0, 1, 0, -S / 50, S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0);
    sb.quad(s0, s3, s2, s1);
    world.sea = mesh(sb);
}
// 0.9.0: is (x, z) on the land the city is built on (the old box + the south-west, index.json land)? (maps)
export function onBuiltLand(x, z) { const LR = world.I && world.I.land; if (!LR) return true; for (let k = 0; k < LR.length; k++) { const r = LR[k]; if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return true; } return false; }
function nearLand(LR, x, z) { for (let k = 0; k < LR.length; k++) { const r = LR[k]; if (x > r[0] - 800 && x < r[2] + 800 && z > r[1] - 800 && z < r[3] + 800) return true; } return false; }
function skyline(buf) {
    const dv = new DataView(buf), n = dv.getUint32(0, true), R = rng(99);
    let o = 4;
    for (let k = 0; k < n; k++) {
        const ti = dv.getUint16(o, true), tj = dv.getUint16(o + 2, true), np = dv.getUint8(o + 4), h = dv.getUint8(o + 5), y = dv.getInt16(o + 6, true) / 10;
        o += 9;
        const pts = new Float32Array(buf.slice(o, o + np * 8)); o += np * 8;
        const nt = dv.getUint8(o), roof = new Uint8Array(buf, o + 1, nt * 3); o += 1 + nt * 3;
        const key = ti * 1000 + tj, g = groupOf(key), b = g.b, p = part(g, key);
        let area = 0; for (let i = 0; i < np; i++) { const j = (i + 1) % np; area += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; }
        const ccw = area > 0, top = y + h;
        const tone = 205 + R() * 45 | 0, col = [tone, tone - 8 - R() * 20 | 0, tone - 20 - R() * 40 | 0];
        for (let i = 0; i < np; i++) {
            const ax = pts[i * 2], az = pts[i * 2 + 1], cx = pts[((i + 1) % np) * 2], cz = pts[((i + 1) % np) * 2 + 1];
            const l = Math.sqrt((cx - ax) * (cx - ax) + (cz - az) * (cz - az)); if (l < 0.3) continue;
            let nx = (cz - az) / l, nz = -(cx - ax) / l; if (!ccw) { nx = -nx; nz = -nz; }
            const fl = 32 + Math.max(1, Math.min(31, Math.floor((h - 1) / 3.1)));   // (0.76.0: a street front of so many floors: shaders.js wallWindows)
            const i0 = b.v(ax, y, az, nx, 0, nz, 0, 0, col[0], col[1], col[2], 220, L.plaster, K.winwall, i & 255, fl);
            const i1 = b.v(cx, y, cz, nx, 0, nz, l / 2, 0, col[0], col[1], col[2], 220, L.plaster, K.winwall, i & 255, fl);
            const i2 = b.v(cx, top, cz, nx, 0, nz, l / 2, h / 2, col[0], col[1], col[2], 245, L.plaster, K.winwall, i & 255, fl);
            const i3 = b.v(ax, top, az, nx, 0, nz, 0, h / 2, col[0], col[1], col[2], 245, L.plaster, K.winwall, i & 255, fl);
            p.w.push(i0, i1, i2, i0, i2, i3);
        }
        const base = b.n;
        for (let i = 0; i < np; i++) b.v(pts[i * 2], top, pts[i * 2 + 1], 0, 1, 0, 0, 0, 180, 174, 163, 230, L.plaster, K.tex, 0, 0);
        for (let i = 0; i < roof.length; i += 3) p.w.push(base + roof[i], base + roof[i + 2], base + roof[i + 1]);
    }
    // each group: walls and roofs (group 0) then hills (group 2), tile by tile, so a tile's part is one range in each
    for (const g of world.farGroups) {
        const b = g.b, keys = [...g.parts.keys()].sort((a, c) => a - c);
        g.tiles = [];
        let s0 = 0, s2 = 0;
        for (const key of keys) {
            const p = g.parts.get(key);
            for (let i = 0; i < p.w.length; i += 3) b.tri(p.w[i], p.w[i + 1], p.w[i + 2]);
            for (let i = 0; i < p.t.length; i += 3) b.tri(p.t[i], p.t[i + 1], p.t[i + 2]);
            g.tiles.push({ key, tile: world.tiles.get(key) || null, s0, n0: p.w.length, s2, n2: p.t.length });
            s0 += p.w.length; s2 += p.t.length;
        }
        g.mesh = mesh(b); g.b = null; g.parts = null;
    }
    world.farGroups = world.farGroups.filter(g => g.mesh);
}

// ---------------------------------------------------------------- streaming: which tiles, fetching, building in small steps
const sb = new Builder(16384), sbP = new Builder(16384), sbA = new Builder(4096), sbL = new Builder(16384), glowB = new Builder(256), GLOW = [];
let frameCount = 0, inFlight = 0, active = null;
const NEAR = [];
// called every frame: radius = how far tiles are loaded (m); budgetMs = time for building this frame
export function updateStreaming(cx, cz, radius, budgetMs, busy) {
    const t0 = performance.now();
    if (busy) return;                                                   // the shadow map is being drawn from the chunk list
    if (++frameCount % 15 === 0) plan(cx, cz, radius);
    while (performance.now() - t0 < budgetMs) {
        if (!active) {
            let best = null;
            for (let k = 0; k < TILES.length; k++) { const t = TILES[k]; if (t.st === 2 && (!best || t.d < best.d)) best = t; }
            if (!best) return;
            if (!startTileSafe(best)) continue;                           // (0.47.0: a bad tile waits and is fetched again, no exception every frame)
        }
        if (stepTile(active, t0, budgetMs)) active = null;
    }
}
function plan(cx, cz, radius) {
    const T = world.T, r2 = (radius + T * 0.71) ** 2, drop2 = (radius + 200 + T * 0.71) ** 2;
    const i0 = Math.floor((cx - radius - world.bx) / T) - 1, i1 = Math.floor((cx + radius - world.bx) / T) + 1;
    const j0 = Math.floor((cz - radius - world.bz) / T) - 1, j1 = Math.floor((cz + radius - world.bz) / T) + 1;
    for (let k = 0; k < TILES.length; k++) {
        const t = TILES[k], dx = world.bx + (t.ti + 0.5) * T - cx, dz = world.bz + (t.tj + 0.5) * T - cz, d2 = dx * dx + dz * dz;
        t.d = d2;
        if (t.st > 0 && d2 > drop2) unloadTile(t);
    }
    // fetch the nearest wanted tiles (3 at a time)
    for (let pass = 0; pass < 3 && inFlight < 3; pass++) {
        let best = null;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const t = world.tiles.get(i * 1000 + j);
            if (t && t.st === 0 && t.d < r2 && (!best || t.d < best.d) && !(t.retry > performance.now())) best = t;   // (0.47.0: not a tile waiting after a failure)
        }
        if (!best) break;
        fetchTile(best);
    }
}
function fetchTile(t) {
    t.st = 1; inFlight++; const gen = GEN;                              // (0.58.0: a tile of a town left meanwhile is not counted again)
    tileBytes(t).then(unpack).then(b => { if (gen !== GEN) return; inFlight--; if (t.st === 1) { t.buf = b; t.st = 2; } }, () => { if (gen !== GEN) return; inFlight--; if (t.st === 1) { t.st = 0; tileRetry(t); } });   // (0.47.0: a 404 / 500 page was unpacked as a tile; a failed fetch waits before the next try)
}
// (0.71.0) a town's tiles come in packs of 4 x 4 (its index.json "pack", tools/lib/pack.mjs: My PC's USB copy takes 4000 files at
// most); Tangier's tiles one by one, as before
const TPK = packCache(6);
function tileBytes(t) {
    const P = world.I && world.I.pack;
    if (P) return TPK.get(world.base + 'p/' + Math.floor(t.ti / P) + '_' + Math.floor(t.tj / P) + '.bin' + world.V, t.ti + '_' + t.tj);
    return fetch(world.base + 't/' + t.ti + '_' + t.tj + '.bin' + world.V).then(r => { if (!r.ok) throw new Error('tile ' + r.status); return r.arrayBuffer(); });
}
// (0.58.0) leaving for another town (src/sim/travel.js): every tile, the far view, the terrain, the sea, the roads, the lights and the
// traffic of this one freed; then loadCity(base) loads the other. The vehicles' meshes and the traffic's cars are kept (moved again)
let GEN = 0;
export function unloadCity() {
    GEN++;
    TPK.clear();                                                        // (0.71.0: the packs of the town left)
    for (let k = 0; k < TILES.length; k++) if (TILES[k].st > 0) unloadTile(TILES[k]);
    for (const g of world.farGroups) freeMesh(g.mesh);
    world.farGroups.length = 0;
    freeMesh(world.terrainRing); freeMesh(world.sea); world.terrainRing = world.sea = null;
    putShip(false); for (const k in SETS) putSet(k, false); TILES.length = 0; world.tiles.clear(); world.chunks.length = 0; CHM.clear(); PLZ.clear(); RG.clear(); SG.clear(); RINGS.length = 0;
    signals.list.length = 0; signals.poles.length = 0; signals.byChunk.clear();
    SURFG = null; TER = null; world.pvs = null; world.loadedTiles = 0; world.building = 0; active = null; pend = null; inFlight = 0; frameCount = 0;
    const C = world.cars;
    if (C) { C.parked.length = 0; C.left.length = 0; for (const m of C.moving) { m.far = true; m.road = null; m.nx = null; m.x = m.z = 1e9; } }
    world.area = null; world.tour = null; world.town = null; world.half = 0;
}
// (0.87.0) the ship of Act 3 (ship.js) put in the bay or taken away: one chunk of her own that no tile holds, seen from all over the bay (out, wide: no
// visibility table), its near shape kept as long as she is there (fixed: updateDetail leaves it alone)
let SHIPC = null;
export function putShip(on) {
    if (on === ship.on || (on && !world.I)) return;
    ship.on = on;
    if (!on) { const ch = SHIPC; SHIPC = null; if (!ch) return; freeChunk(ch); freeMesh(ch.m0); ch.m0 = null; let k = world.chunks.indexOf(ch); if (k >= 0) world.chunks.splice(k, 1); k = WIDE.indexOf(ch); if (k >= 0) WIDE.splice(k, 1); return; }
    ship.sea = world.I.seaY; const b = [0, 1, 2, 3, 4].map(() => new Builder(8192)), lamps = shipShapes(b[0], b[1], b[2], b[3], b[4]);
    const ch = SHIPC = { tile: null, cx: ship.x, cz: ship.z, lamps, seats: [], posts: new Float32Array(0), gi: Math.floor((ship.x - world.bx) / CH), gj: Math.floor((ship.z - world.bz) / CH), lots: shipLots(), lx0: 1e9, lz0: 1e9, lx1: -1e9, lz1: -1e9, vr: 80, wide: false, out: true,
        mBase: mesh(b[0]), mProp: mesh(b[3]), mBaseA: null, mGlow: mesh(b[4]), lod1: mesh(b[1]), m0: mesh(b[2]), m0a: null, has0: true, fixed: true };
    setReach(ch); if (!ch.wide) { WIDE.push(ch); ch.wide = true; } world.chunks.push(ch);
}
// (0.88.0) the other places built for a mission (sets.js), one chunk each, as the ship
const SETC = {};
export function putSet(name, on) {
    const old = SETC[name]; if (!SETS[name] || !!on === !!old || (on && !world.I)) return;
    if (!on) { SETC[name] = null; if (name === 'yard') yard.on = false; freeChunk(old); freeMesh(old.m0); old.m0 = null; let k = world.chunks.indexOf(old); if (k >= 0) world.chunks.splice(k, 1); k = WIDE.indexOf(old); if (k >= 0) WIDE.splice(k, 1); return; }
    const b = [0, 1, 2, 3, 4].map(() => new Builder(2048)), Q = SETS[name](b, footAt, world.I.seaY), M = (i) => b[i].n ? mesh(b[i]) : null;
    const ch = SETC[name] = { tile: null, cx: Q.x, cz: Q.z, lamps: Q.lamps, seats: [], posts: new Float32Array(0), gi: Math.floor((Q.x - world.bx) / CH), gj: Math.floor((Q.z - world.bz) / CH), lots: Q.lots, lx0: 1e9, lz0: 1e9, lx1: -1e9, lz1: -1e9, vr: Q.vr, wide: false, out: true,
        mBase: M(0), mProp: M(3), mBaseA: null, mGlow: M(4), lod1: M(1), m0: M(2), m0a: null, has0: true, fixed: true, gf: !!Q.gf };
    setReach(ch); if (!ch.wide) { WIDE.push(ch); ch.wide = true; } world.chunks.push(ch);
}
// (0.78.0) every tile built again (the Console level's trees): dropped here, the streaming brings them back
export function reloadTiles() { for (let k = 0; k < TILES.length; k++) if (TILES[k].st > 0) unloadTile(TILES[k]); active = null; pend = null; }
function unloadTile(t) {
    if (active === t) active = null;
    if (t.st === 3) world.building--;                                   // (0.22.2: dropped half built: it stayed counted, the city 'busy' for good)
    if (t.st === 3 && t.job) { const d = t.job.ch[t.job.k]; if (t.job.step === 1 && d && d.chunk) freeChunk(d.chunk); }   // (0.47.0: the chunk being built (meshes made, not yet in t.chunks) was never freed)
    for (const ch of t.chunks) {
        freeMesh(ch.mBase); freeMesh(ch.mProp); freeMesh(ch.mBaseA); freeMesh(ch.mGlow); freeMesh(ch.lod1); freeMesh(ch.m0); freeMesh(ch.m0a);
        const k = world.chunks.indexOf(ch); if (k >= 0) world.chunks.splice(k, 1);
        if (CHM.get(ch.gi * 4096 + ch.gj) === ch) CHM.delete(ch.gi * 4096 + ch.gj);
        const w = WIDE.indexOf(ch); if (w >= 0) WIDE.splice(w, 1);
        if (pend === ch) pend = null;
    }
    t.chunks.length = 0; t.gnd = null; shoreDrop(t);
    if (t.parked.length) { const P = world.cars.parked; for (const c of t.parked) { const k = P.indexOf(c); if (k >= 0) P.splice(k, 1); c.on = false; } t.parked.length = 0; }
    t.slots.length = 0;
    if (t.st === 4) world.loadedTiles--;
    t.st = 0; t.buf = null; t.job = null;
}
function freeChunk(c) { freeMesh(c.mBase); freeMesh(c.mProp); freeMesh(c.mBaseA); freeMesh(c.mGlow); freeMesh(c.lod1); c.mBase = c.mProp = c.mBaseA = c.mGlow = c.lod1 = null; }   // (0.47.0: a chunk never listed in t.chunks)
function tileRetry(t) { t.fails = (t.fails || 0) + 1; t.retry = performance.now() + Math.min(60000, 2000 * 2 ** Math.min(5, t.fails - 1)); }   // (0.47.0: 2 s, 4 s ... up to a minute between tries)
function startTileSafe(t) {                                            // (0.47.0: a tile whose data is bad (truncated, an old format) is dropped and fetched again later)
    try { startTile(t); t.fails = 0; return true; }
    catch (e) { console.warn('tile ' + t.ti + '_' + t.tj + ': ' + (e && e.message)); unloadTile(t); tileRetry(t); return false; }
}
// a tile's data, read once into arrays per chunk
function startTile(t) {
    const dv = new DataView(t.buf), T = world.T;
    let o = 8;
    const cx = dv.getFloat32(o, true), cz = dv.getFloat32(o + 4, true); o = 16;
    const x0 = cx - T / 2, z0 = cz - T / 2, cell = (x, z) => Math.max(0, Math.min(3, Math.floor((x - x0) / CH))) + Math.max(0, Math.min(3, Math.floor((z - z0) / CH))) * 4;
    const job = { t, cx, cz, x0, z0, ch: [], step: 0, k: 0 };
    for (let c = 0; c < 16; c++) job.ch.push({ tris: [], curbs: [], walls: [], lamps: [], palms: [], trees: [], lots: [] });
    if (dv.getUint32(0, true) !== 0x32544B53) throw new Error('tile ' + t.ti + '_' + t.tj + ': old format');
    // ground by kind (GROUND): asphalt, pavements, block floors, lanes, lawns, sand, squares, quays; positions only
    job.ground = [];
    const nm = dv.getUint8(o); o += 1;
    for (let m = 0; m < nm; m++) {
        const kind = dv.getUint8(o), nv = dv.getUint32(o + 1, true), ni = dv.getUint32(o + 5, true); o += 9;
        const pos = new Float32Array(nv * 3);
        for (let i = 0; i < nv; i++, o += 6) { pos[i * 3] = cx + dv.getInt16(o, true) / 100; pos[i * 3 + 1] = dv.getInt16(o + 2, true) / 100; pos[i * 3 + 2] = cz + dv.getInt16(o + 4, true) / 100; }
        const idx = new Uint16Array(t.buf.slice(o, o + ni * 2)); o += ni * 2;
        job.ground.push({ kind, pos, idx });
        for (let i = 0; i < ni; i += 3) {
            const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
            job.ch[cell((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)].tris.push(m, i);
        }
    }
    const nc = dv.getUint32(o, true); o += 4;
    for (let k = 0; k < nc; k++, o += 12) {
        const v = [0, 1, 2, 3, 4, 5].map(q => dv.getInt16(o + q * 2, true) / 100);
        v[0] += cx; v[2] += cz; v[3] += cx; v[5] += cz;
        job.ch[cell((v[0] + v[3]) / 2, (v[2] + v[5]) / 2)].curbs.push(v);
    }
    const nl = dv.getUint32(o, true); o += 4;
    for (let k = 0; k < nl; k++) {
        const np = dv.getUint8(o), nf = dv.getUint8(o + 1); o += 2;
        const p = [];
        let lx = 0, lz = 0, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (let q = 0; q < np; q++, o += 4) { const x = cx + dv.getInt16(o, true) / 100, z = cz + dv.getInt16(o + 2, true) / 100; p.push(x, z); lx += x; lz += z; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        const f = [], fy = [];
        for (let q = 0; q < nf; q++, o += 3) { f.push(dv.getUint8(o)); fy.push(dv.getInt16(o + 1, true) / 100); }
        const n = dv.getUint8(o), y = dv.getInt16(o + 1, true) / 100, fl = dv.getUint8(o + 3), seed = dv.getUint32(o + 4, true), blk = dv.getUint16(o + 8, true);
        o += 12;
        job.ch[cell(lx / np, lz / np)].lots.push({ p, f, fy, n, y, s: fl & 1, c: (fl >> 1) & 7, d: fl >> 4, k: seed, b: blk, x0, z0, x1, z1 });   // (x0..z1: its box, for insideBuilding)
    }
    const nlamp = dv.getUint32(o, true); o += 4;
    for (let k = 0; k < nlamp; k++, o += 8) { const x = cx + dv.getInt16(o, true) / 100, y = dv.getInt16(o + 2, true) / 100, z = cz + dv.getInt16(o + 4, true) / 100; job.ch[cell(x, z)].lamps.push([x, y, z, dv.getInt8(o + 6) / 127, dv.getInt8(o + 7) / 127]); }
    const npalm = dv.getUint32(o, true); o += 4;
    for (let k = 0; k < npalm; k++, o += 7) { const x = cx + dv.getInt16(o, true) / 100, y = dv.getInt16(o + 2, true) / 100, z = cz + dv.getInt16(o + 4, true) / 100; job.ch[cell(x, z)].palms.push([x, y, z, dv.getUint8(o + 6) / 40]); }
    const npark = dv.getUint32(o, true); o += 4;
    const R = rng(t.ti * 31 + t.tj * 977 + 7), C = world.cars;
    for (let k = 0; k < npark; k++, o += 8) {
        const rs = R(), st0 = rs < 0.42 ? 0 : rs < 0.72 ? 1 : rs < 0.84 ? 2 : rs < 0.92 ? 6 : 7, taxi = st0 === 0 && R() < 0.22, st = taxi ? 9 : st0;   // (6 pickup, 7 SUV, 9 a petit taxi)
        const c3 = st === 0 && ((k * 7 + t.ti * 3 + t.tj * 5) % 6) === 0, sf = c3 ? 10 : st;   // (0.16.30: one hatch in six a Citroën C3, its colours from C3_VARS)
        const car = standing({ style: C.styles[sf], si: sf, kvx: 0, kvz: 0, kw: 0, x: cx + dv.getInt16(o, true) / 100, y: dv.getInt16(o + 2, true) / 100, z: cz + dv.getInt16(o + 4, true) / 100, h: dv.getInt16(o + 6, true) / 1000,
            c: taxi ? TAXI : PAINTS[Math.floor(R() * PAINTS.length)], lights: 0, lean: 0 });
        if (c3) car.c = C3_VARS[(k + t.ti + t.tj) % C3_VARS.length];
        if (taxi && rural(car.x, car.z)) { car.style = C.styles[0]; car.si = 0; car.c = PAINTS[k % PAINTS.length]; }   // (0.62.0: taxis are the town's only)
        // 0.10.8 (owner: "sometimes empty, sometimes crowded: at most 4 in the drawn distance, 2 where there are buildings, none
        // without"): every parking place is kept as a slot; parkStep fills a few of them near him (the random numbers still drawn,
        // so everything after stays as it was)
        car.tile = t; car.on = false; car.taken = false; car.hp = 100;
        if (R() < 0.2) {                                // a car's place taken by two or three two-wheelers on their stands, angled to the kerb
            const nb = R() < 0.6 ? 2 : 3, hx = Math.sin(car.h), hz = Math.cos(car.h);
            for (let q = 0; q < nb; q++) {
                const bs = R() < 0.7 ? 4 : 5, off = (q - (nb - 1) / 2) * 1.05, h = car.h + 1.15 * (R() < 0.5 ? 1 : -1) + (R() - 0.5) * 0.3;
                const bk = standing({ style: C.styles[bs], si: bs, kvx: 0, kvz: 0, kw: 0, x: car.x + hx * off, y: car.y, z: car.z + hz * off, h, c: PAINTS[Math.floor(R() * PAINTS.length)], lights: 0, lean: -0.13 });
                if (q === 0) { bk.tile = t; bk.on = false; bk.taken = false; bk.hp = 100; t.slots.push(bk); }   // (one two-wheeler for the place)
            }
            continue;
        }
        t.slots.push(car);
    }
    const ntree = dv.getUint32(o, true); o += 4;                        // trees (x, y, z, seed, crown radius)
    // (0.16.3, owner: "the trees are a lot and crowded: longer space between them, nicer and better for performance") the city data
    // places a street tree every 11-16 m and park trees 7-12 m apart; on loading each tile keeps a tree only where no kept tree
    // stands within TREE_GAP m (in the file's order: the same trees every time), about a third of them
    const kept = TREEK; kept.length = 0;
    for (let k = 0; k < ntree; k++, o += 8) {
        const x = cx + dv.getInt16(o, true) / 100, y = dv.getInt16(o + 2, true) / 100, z = cz + dv.getInt16(o + 4, true) / 100;
        world.treeStat[0]++;
        const R10 = dv.getUint8(o + 7); if (R10 < 14) { job.ch[cell(x, z)].trees.push([x, y, z, dv.getUint8(o + 6), R10 / 10]); continue; }      // (0.84.0: the open country's scrub: props.js `shrub`)
        const gap = TREE_GAP && R10 > 40 ? 15 : TREE_GAP;      // (0.84.0: the woods at the cape stand closer: props.js `pine`)
        let near = false; for (let q = 0; q < kept.length; q += 2) { const ex = kept[q] - x, ez = kept[q + 1] - z; if (ex * ex + ez * ez < gap * gap) { near = true; break; } }
        if (near) continue;
        kept.push(x, z); world.treeStat[1]++; if (world.treeLog) world.treeLog.push(x, z);   // (dev: tests/trees.mjs)
        job.ch[cell(x, z)].trees.push([x, y, z, dv.getUint8(o + 6), R10 / 10]);
    }
    const nw = dv.getUint32(o, true); o += 4;                           // walls where the land ends at the water (top edge; the sea on the right)
    for (let k = 0; k < nw; k++, o += 12) {
        const v = [0, 1, 2, 3, 4, 5].map(q => dv.getInt16(o + q * 2, true) / 100);
        v[0] += cx; v[2] += cz; v[3] += cx; v[5] += cz;
        job.ch[cell((v[0] + v[3]) / 2, (v[2] + v[5]) / 2)].walls.push(v);
    }
    t.gnd = groundIndex(job.ground, job.x0, job.z0);                                    // (the drawn ground, for the car: groundAt)
    // (0.76.0) where its sand or its lawns end at the sea: a slope down into the water, ground like the rest, and foam
    const gd = t.gnd, sh = shoreOf(job.ground, (x, z) => drawnAt(gd, x, z), fieldIn(cx, cz), cx, cz, T / 2, world.I.seaY);
    if (sh) {
        for (const g of sh.mesh) {
            const m = job.ground.length, P = g.pos; job.ground.push(g); shoreAdd(t, P);
            for (let i = 0; i < g.idx.length; i += 3) { const a = i * 3; job.ch[cell((P[a] + P[a + 3] + P[a + 6]) / 3, (P[a + 2] + P[a + 5] + P[a + 8]) / 3)].tris.push(m, i); }
        }
        if (sh.gone) for (const c of job.ch) if (c.walls.length) c.walls = c.walls.filter(w => !sh.gone(w));
        for (const f of sh.foam) { const c = job.ch[cell((f[0] + f[2]) / 2, (f[1] + f[3]) / 2)]; (c.foam || (c.foam = [])).push(f); }
        t.gnd = groundIndex(job.ground, job.x0, job.z0);
    }
    t.gnd.coast = !!sh || job.ch.some(c => c.walls.length > 0);
    // (0.76.0: at the map's edge trees stood in the sea: off the drawn ground, on land so low that the sea is what is seen there)
    if (sh) { const dry = (p) => drawnAt(t.gnd, p[0], p[2]) !== null || fieldAt(p[0], p[2]) > world.I.seaY + 8; for (const c of job.ch) for (const k of ['lamps', 'palms', 'trees']) if (!c[k].every(dry)) c[k] = c[k].filter(dry); }
    if (world.onTileData) world.onTileData(job);                       // (dev: the city bot looks at every tile's props, src/sim/citybot.js)
    t.buf = null; t.st = 3; t.job = job; active = t; world.building++;
}
// one chunk in small steps: ground, curbs, paint, props -> base meshes; then its buildings (simple) -> LOD1
// ground kinds: tint, material layer, metres per texture repeat (texture coordinates from the chunk's corner: small numbers)
const GROUND = [[150, 150, 152, L.asphalt, 6], [222, 216, 204, L.paving, 2], [176, 170, 160, L.curb, 8], [222, 210, 190, L.cobble, 2.6],
    [150, 168, 118, L.grass, 5], [238, 224, 196, L.sand, 7], [226, 218, 204, L.paving, 3], [188, 184, 176, L.curb, 6],
    [190, 158, 118, L.sand, 5],   // (0.62.0: 8 earth: a douar's dirt lanes)
    [238, 224, 196, L.sand, 7], [176, 170, 160, L.plaster2, 4],
    [134, 124, 112, L.cobble, 1.7], [212, 200, 180, L.cobble, 1.15], [232, 218, 192, L.plaster, 3],
    [176, 174, 170, L.asphalt, 7]];   // (11: a popular place's cobbled streets, 12 its pale paving, 13 a terrace's slabs, 14 a harbour's yards)
// (0.76.0: 9 the beach's slope into the sea, 10 rocks)
const NEARR = [];
let drawnKind = 0;                                                 // (drawnAt: the kind of ground it met)
// is any ground drawn at (x, z) in this tile?
function drawnAt(g, x, z) {
    const ca = Math.floor((x - g.gx) / 8), cb = Math.floor((z - g.gz) / 8); if (ca < 0 || cb < 0 || ca >= g.NC || cb >= g.NC) return null;
    const T = g.tri, c = cb * g.NC + ca;
    for (let q = g.start[c]; q < g.start[c + 1]; q++) {
        const o = g.list[q] * 9, ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8];
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
        if (u >= -1e-4 && v >= -1e-4 && w >= -1e-4) { drawnKind = g.kd[g.list[q]]; return T[o + 1] * u + T[o + 4] * v + T[o + 7] * w; }
    }
    return null;
}
// (0.26.0) a tile draws its own ground in place of the far hills, but open fields have none: the sea showed through the city's
// floor there. Those 8 m squares get dry earth, a little under the terrain so that it never covers a street.
const FS = [0.5, 0.5, 7.5, 0.5, 4, 4, 0.5, 7.5, 7.5, 7.5], FC = [0, 0, 0, 8, 8, 8, 8, 0], FY = [0, 0, 0, 0];
function fillHoles(b, t, ux, uz) {
    const g = t.gnd, sea = world.I.seaY; if (!g) return;
    for (let j = 0; j < CH; j += 8) for (let i = 0; i < CH; i += 8) {
        const x = ux + i, z = uz + j; let open = false, low = 1e9;
        for (let s = 0; s < FS.length; s += 2) { const y = drawnAt(g, x + FS[s], z + FS[s + 1]); if (y === null) open = true; else if (y < low) low = y; }
        if (!open) continue;
        let land = true;
        for (let c = 0; c < 4; c++) { FY[c] = fieldAt(x + FC[c * 2], z + FC[c * 2 + 1]); if (FY[c] < sea + 8) land = false; }
        if (!land) continue;
        const a = b.n;
        for (let c = 0; c < 4; c++) { const px = x + FC[c * 2], pz = z + FC[c * 2 + 1]; b.v(px, Math.min(FY[c], low) - 0.3, pz, 0, 1, 0, (px - ux) / 7, (pz - uz) / 7, 186, 178, 140, 235, L.grass, K.tex, 0, 0); }
        b.quad(a, a + 1, a + 2, a + 3);
    }
}
const FO = [0, 0, 0, 0, 0, 0, 0, 0, -0.1, 1.5, -0.1, 1.5, 1];
function shoreTri(b, g, i, c, ux, uz, us) {
    const a = b.n, P = g.pos, p = i * 3, sand = g.kind === 9; let nx = 0, ny = 1, nz = 0;
    if (!sand) {                                                    // rocks: every face its own light
        const ax = P[p + 3] - P[p], ay = P[p + 4] - P[p + 1], az = P[p + 5] - P[p + 2], bx = P[p + 6] - P[p], by = P[p + 7] - P[p + 1], bz = P[p + 8] - P[p + 2];
        nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; const l = (ny < 0 ? -1 : 1) * (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx /= l; ny /= l; nz /= l;
    }
    for (let e = 0; e < 3; e++) {
        const o = p + e * 3, x = P[o], z = P[o + 2], q = g.code[i + e];
        if (sand) b.v(x, P[o + 1], z, 0, 1, 0, (x - ux) * us, (z - uz) * us, q * 255 | 0, 255, 255, 245, c[3], K.shore, 0, 0);
        else b.v(x, P[o + 1], z, nx, ny, nz, (x - ux) * us, (z - uz + P[o + 1]) * us, Math.min(255, c[0] * q) | 0, Math.min(255, c[1] * q) | 0, Math.min(255, c[2] * q) | 0, 215, c[3], K.tex, 0, 0);
    }
    b.tri(a, a + 1, a + 2);
}
// (0.84.0) the open country's ground: olive and straw in patches as wide as a house, not one mown lawn
const spot = (i, j) => { const h = Math.sin(i * 41.37 + j * 289.91) * 43758.5453; return h - Math.floor(h); };
function patches(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (spot(i, j) * (1 - a) + spot(i + 1, j) * a) * (1 - b) + (spot(i, j + 1) * (1 - a) + spot(i + 1, j + 1) * a) * b; }
function wildTri(b, g, i, c, ux, uz, us) {
    const a = b.n;
    for (let e = 0; e < 3; e++) { const v = g.idx[i + e], x = g.pos[v * 3], z = g.pos[v * 3 + 2], n = patches(x / 34, z / 34), m = 0.92 + patches(x / 11 + 7, z / 11) * 0.16; b.v(x, g.pos[v * 3 + 1], z, 0, 1, 0, (x - ux) * us, (z - uz) * us, c[0] * (0.56 + n * 0.3) * m | 0, c[1] * (0.68 + n * 0.14) * m | 0, c[2] * (0.72 + n * 0.14) * m | 0, 245, c[3], K.tex, 0, 0); }
    b.tri(a, a + 1, a + 2);
}
// and where it ends high above the water: a cliff of rock in pieces of 5 m, every corner moved a little, its foot further out than its edge; each piece closed at its two ends
const jut = (x, z, k) => { const h = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(z * 4) * 78.233 + k * 37.719) * 43758.5453; return h - Math.floor(h); };
const byCave = (x, z) => { if (x < -11563 || x > -11519 || z < 2319 || z > 2352) return 0; const k = (Math.sqrt((x - MOUTH[0]) * (x - MOUTH[0]) + (z - MOUTH[1]) * (z - MOUTH[1])) - 5) / 9; return k < 0 ? 0 : k > 1 ? 1 : k; };      // (the Caves of Hercules run along the shore, their rock over the water: the cliff stands in front of it)
const bulge = (x, y, z, sea) => { const h = y - sea, c = byCave(x, z); return c ? 6.2 * c : h < 2.5 || (x - MOUTH[0]) * (x - MOUTH[0]) + (z - MOUTH[1]) * (z - MOUTH[1]) < 90 ? 0 : h * 0.17; };      // (how far out it stands at the water)
function rockFace(b, P, Q, U, W, nx, nz, k) {                           // (a quad P Q over its foot U W, lit as one flat face)
    let x = (Q[1] - P[1]) * (U[2] - P[2]) - (Q[2] - P[2]) * (U[1] - P[1]), y = (Q[2] - P[2]) * (U[0] - P[0]) - (Q[0] - P[0]) * (U[2] - P[2]), z = (Q[0] - P[0]) * (U[1] - P[1]) - (Q[1] - P[1]) * (U[0] - P[0]);
    const l = (x * nx + z * nz < 0 ? -1 : 1) * (Math.sqrt(x * x + y * y + z * z) || 1), s = 0.78 + k * 0.34, r = 162 * s | 0, g = 145 * s | 0, c = 119 * s | 0; x /= l; y /= l; z /= l;
    const v = (A, u) => b.v(A[0], A[1], A[2], x, y, z, u, A[1] / 4, r, g, c, 215, L.plaster2, K.tex, 0, 0), i0 = v(U, 0), i1 = v(W, 1.2), i2 = v(Q, 1.2), i3 = v(P, 0); b.quad(i0, i1, i2, i3);
}
function cliff(b, v, sea) {
    const l = Math.sqrt((v[3] - v[0]) * (v[3] - v[0]) + (v[5] - v[2]) * (v[5] - v[2])); if (l < 0.02) return; const nx = (v[5] - v[2]) / l, nz = -(v[3] - v[0]) / l, n = Math.max(1, Math.round(l / 5)), M = 3, R = [];
    for (let i = 0; i <= n; i++) {
        const f = i / n, x = v[0] + (v[3] - v[0]) * f, z = v[2] + (v[5] - v[2]) * f, cv = byCave(x, z), y0 = v[1] + (v[4] - v[1]) * f, y = y0 + Math.max(0, sea + 11.8 - y0) * cv, out = bulge(x, y, z, sea), c = [];
        for (let k = 0; k <= M; k++) { const w = k / M, e = k ? out * (cv ? 1 - (1 - w) ** 3 : 0.35 * w + 0.65 * w * w) + (jut(x, z, k) - 0.35) * Math.min(1.5, out * 0.9) : 0, h = k && k < M ? (jut(x, z, k + 5) - 0.5) * (y - sea) * 0.16 : 0; const q = Math.max(0, e) + 2.2 * cv; c.push([x + nx * q, k === M ? sea - 1.5 : y + (sea - 1.5 - y) * w + h, z + nz * q]); }
        R.push([x, z, c]);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < M; k++) rockFace(b, R[i][2][k], R[i + 1][2][k], R[i][2][k + 1], R[i + 1][2][k + 1], nx, nz, jut(R[i][0], R[i][1], k + 11));
    for (const e of [0, n]) { const [x, z, c] = R[e], s = e ? 1 : -1; if (c[M][0] === x && c[M][2] === z) continue; for (let k = 0; k < M; k++) rockFace(b, [x, c[k][1], z], c[k], [x, c[k + 1][1], z], c[k + 1], -nz * s, nx * s, jut(x, z, k + 17)); }
}
function stepTile(t, t0, budget) {
    const job = t.job;
    while (job.k < 16) {
        if (performance.now() - t0 > budget) return false;
        const d = job.ch[job.k], ccx = job.x0 + (job.k % 4 + 0.5) * CH, ccz = job.z0 + (Math.floor(job.k / 4) + 0.5) * CH;
        const ux = ccx - CH / 2, uz = ccz - CH / 2;
        // (0.75.0: ground and curbs, then the paint, then what stands on it, the clock looked at in between: one part of 64 m of streets took
        // up to 50 ms on a TV, in one frame)
        if (job.step === 0 && !d.ris) {                                 // (0.76.0) the upright faces missing between its pieces of ground
            const gd = t.gnd, at = (x, z) => { const h = drawnAt(gd, x, z); at.kind = drawnKind; return h; };
            d.ris = risersOf(job.ground, d.tris, at, fieldIn(job.cx, job.cz), job.cx, job.cz, world.T / 2, world.I.seaY);
            continue;
        }
        if (job.step === 0) {
            sb.reset(); sbP.reset(); sbA.reset(); GLOW.length = 0; const wild = !world.town && rural(ccx, ccz);
            for (let q = 0; q < d.tris.length; q += 2) {
                const g = job.ground[d.tris[q]], i = d.tris[q + 1], c = GROUND[g.kind] || GROUND[2], us = 1 / c[4];
                const a = sb.n;
                if (g.code) { shoreTri(sb, g, i, c, ux, uz, us); continue; }                     // (0.76.0: the shore's sand and rocks)
                if (wild && g.kind === 4) { wildTri(sb, g, i, c, ux, uz, us); continue; }
                for (let e = 0; e < 3; e++) { const v = g.idx[i + e], x = g.pos[v * 3], z = g.pos[v * 3 + 2]; sb.v(x, g.pos[v * 3 + 1], z, 0, 1, 0, (x - ux) * us, (z - uz) * us, c[0], c[1], c[2], 245, c[3], K.tex, 0, 0); }
                sb.tri(a, a + 1, a + 2);
            }
            const sea = world.I.seaY - 1.5;
            for (const v of d.walls) {                                  // quay and sea walls: stone, from the edge down under the water
                if (wild) { cliff(sb, v, world.I.seaY); continue; }
                const l = Math.sqrt((v[3] - v[0]) * (v[3] - v[0]) + (v[5] - v[2]) * (v[5] - v[2])) || 1, nx = (v[5] - v[2]) / l, nz = -(v[3] - v[0]) / l, u = l / 3;
                const i0 = sb.v(v[0], sea, v[2], nx, 0, nz, 0, sea / 3, 186, 182, 172, 170, L.plaster, K.tex, 0, 0), i1 = sb.v(v[3], sea, v[5], nx, 0, nz, u, sea / 3, 186, 182, 172, 170, L.plaster, K.tex, 0, 0);
                const i2 = sb.v(v[3], v[4], v[5], nx, 0, nz, u, v[4] / 3, 206, 201, 190, 240, L.plaster, K.tex, 0, 0), i3 = sb.v(v[0], v[1], v[2], nx, 0, nz, 0, v[1] / 3, 206, 201, 190, 240, L.plaster, K.tex, 0, 0);
                sb.quad(i0, i1, i2, i3);
            }
            for (let q = 0; q < d.ris.length; q += 9) {
                const r = d.ris, l = Math.sqrt((r[q + 3] - r[q]) * (r[q + 3] - r[q]) + (r[q + 5] - r[q + 2]) * (r[q + 5] - r[q + 2])) || 1, nx = (r[q + 5] - r[q + 2]) / l, nz = -(r[q + 3] - r[q]) / l;
                const f = r[q + 6], h = r[q + 7], big = r[q + 1] - f > 0.6 || r[q + 4] - h > 0.6, lay = r[q + 8] === 5 ? L.sand : big ? L.plaster : L.curb, c = r[q + 8] === 5 ? 226 : wild ? 172 : big ? 204 : 196, k = big ? 3 : 2, cg = wild ? 20 : 6, cb = wild ? 48 : 18;
                const i0 = sb.v(r[q], f, r[q + 2], nx, 0, nz, 0, 0, c, c - cg, c - cb, 170, lay, K.tex, 0, 0), i1 = sb.v(r[q + 3], h, r[q + 5], nx, 0, nz, l / k, 0, c, c - cg, c - cb, 170, lay, K.tex, 0, 0);
                const i2 = sb.v(r[q + 3], r[q + 4], r[q + 5], nx, 0, nz, l / k, (r[q + 4] - h) / k, c, c - cg, c - cb, 235, lay, K.tex, 0, 0), i3 = sb.v(r[q], r[q + 1], r[q + 2], nx, 0, nz, 0, (r[q + 1] - f) / k, c, c - cg, c - cb, 235, lay, K.tex, 0, 0);
                sb.quad(i0, i1, i2, i3);
            }
            if (d.foam) for (const f of d.foam) foamStrip(sbA, f, world.I.seaY, K);
            for (const v of d.walls) {                                  // (0.76.0) a thin line of foam at a wall's foot, where no slope lies before it
                const l = Math.sqrt((v[3] - v[0]) * (v[3] - v[0]) + (v[5] - v[2]) * (v[5] - v[2])); if (l < 0.3) continue;
                const nx = (v[5] - v[2]) / l, nz = -(v[3] - v[0]) / l; if (drawnAt(t.gnd, (v[0] + v[3]) / 2 + nx * 0.6, (v[2] + v[5]) / 2 + nz * 0.6) !== null) continue;
                const ea = wild ? bulge(v[0], v[1], v[2], world.I.seaY) : 0, eb = wild ? bulge(v[3], v[4], v[5], world.I.seaY) : 0; FO[0] = v[0] + nx * ea; FO[1] = v[2] + nz * ea; FO[2] = v[3] + nx * eb; FO[3] = v[5] + nz * eb; FO[4] = FO[6] = nx; FO[5] = FO[7] = nz; foamStrip(sbA, FO, world.I.seaY, K);
            }
            for (const v of d.curbs) {
                const l = Math.sqrt((v[3] - v[0]) * (v[3] - v[0]) + (v[5] - v[2]) * (v[5] - v[2])) || 1, nx = -(v[5] - v[2]) / l, nz = (v[3] - v[0]) / l, u = l / 2;
                const i0 = sb.v(v[0], v[1] - 0.12, v[2], nx, 0, nz, 0, -0.06, 200, 198, 192, 170, L.curb, K.tex, 0, 0), i1 = sb.v(v[3], v[4] - 0.12, v[5], nx, 0, nz, u, -0.06, 200, 198, 192, 170, L.curb, K.tex, 0, 0);   // a little below the road: no slit
                const i2 = sb.v(v[3], v[4] + 0.16, v[5], nx, 0, nz, u, 0.08, 214, 212, 206, 235, L.curb, K.tex, 0, 0), i3 = sb.v(v[0], v[1] + 0.16, v[2], nx, 0, nz, 0, 0.08, 214, 212, 206, 235, L.curb, K.tex, 0, 0);
                sb.quad(i0, i1, i2, i3);
            }
            job.step = 2; continue;
        }
        if (job.step === 2) { roadPaint(sb, ccx, ccz); job.step = 3; continue; }
        if (job.step === 3) {                                           // lamps, palms, bases, terraces
            fillHoles(sb, t, ux, uz);
            if (!world.town) for (const B of BASES) if ((B.run ? ccx > B.run - CH && ccx < B.x + B.hw + CH : Math.abs(B.x - ccx) < B.hw + CH) && Math.abs(B.z - ccz) < B.hd + CH) for (const k of ['lamps', 'palms', 'trees']) d[k] = d[k].filter(p => !baseClear(B, p[0], p[2]));
            if (!world.town) baseChunk(sb, d.lots, ux, uz, groundAt);                       // (0.26.0) the military bases
            if (!world.town) for (const B of BAYS) if (Math.abs(B.x - ccx) < CH && Math.abs(B.z - ccz) < CH) for (const k of ['lamps', 'palms', 'trees']) d[k] = d[k].filter(p => !bayClear(B, p[0], p[2]));
            if (!world.town) bayChunk(sb, d.lots, ux, uz, groundAt);                        // (0.32.0) the drive-in workshops
            if (!world.town) for (const P of PARKS) if (Math.abs(P.x - ccx) < CH && Math.abs(P.z - ccz) < CH) for (const k of ['lamps', 'palms', 'trees']) d[k] = d[k].filter(p => !parkClear(P, p[0], p[2]));
            if (!world.town) parkChunk(sb, d.lots, ux, uz, groundAt);                       // (0.39.0) the car parks
            // 0.9.4: the props (lamps, signal poles, terraces, trunks) in their own mesh: drawn only as far as the leaves (G.cut);
            // they were drawn to the end of the streets (400 m) and were most of the triangles on the TV (the Corniche: 98k of 172k)
            if (!world.town) gateLots(d.lots, ux, uz, groundAt);                            // (step 8: Bab Al Fahs stands on two pavements, in no block)
            for (const p of d.lamps) ((!world.town && placeLamp(p[0], p[2])) || lamp)(sbP, p[0], p[1], p[2], p[3], p[4], GLOW);
            const poles = signals.byChunk.get(Math.floor((ccx - world.bx) / CH) * 4096 + Math.floor((ccz - world.bz) / CH));
            if (poles) for (const pl of poles) signalPole(sbP, pl, K.paint);
            const P = [];                                               // (0.24.1) what stands on the pavement: x, z, radius (pushPosts)
            for (const p of d.lamps) P.push(p[0], p[2], 0.22);
            if (poles) for (const pl of poles) P.push(pl.x, pl.z, 0.14);
            for (const p of d.palms) P.push(p[0], p[2], 0.36);
            for (const p of d.trees) if (p[4] >= 1.4) P.push(p[0], p[2], 0.18);      // (he walks through scrub)
            d.seats = [];                                               // café terraces in front of some shops: their chairs are seats
            terraces(sbP, d.lots, d.seats, (x, z, m) => onStreet(x, z, m) || onLane(x, z), (x, z) => inLots(d.lots, x, z), K.paint, P);
            if (!world.town) placeChunk(sbP, sbA, d, ux, uz, groundAt, GLOW, P, sb);        // (step 8: what stands on the popular places)
            const posts = new Float32Array(P);
            for (let k = 0; k < d.palms.length; k++) { const p = d.palms[k]; palm(sbP, sbA, p[0], p[1], p[2], (p[0] * 7 + p[2] * 13) | 0); }
            for (let k = 0; k < d.trees.length; k++) { const p = d.trees[k]; tree(sbP, sbA, p[0], p[1], p[2], p[3] + ((p[0] * 3) | 0), p[4]); }
            glowB.reset();
            for (let k = 0; k < GLOW.length; k += 9) {
                const x = GLOW[k], y = GLOW[k + 1], z = GLOW[k + 2], r = GLOW[k + 3], R = GLOW[k + 4], G = GLOW[k + 5], B = GLOW[k + 6], A = GLOW[k + 7];
                if (GLOW[k + 8] === 0) {                                   // a pool laid on the ground: a 6 x 6 grid on the ground AS DRAWN
                    const N = 6, base = glowB.n;                             // (0.9.4: the drawn ground, not the street surface: they part by up
                    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {   //  to 3 m on the Corniche, and the ground hid half a pool in straight lines)
                        const u = i / N * 2 - 1, w = j / N * 2 - 1, px = x + u * r, pz = z + w * r;
                        glowB.v(px, groundAt(px, pz) + 0.12, pz, 0, 1, 0, u, w, R, G, B, A, 0, 0, 0, 0);
                    }
                    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a0 = base + j * (N + 1) + i; glowB.quad(a0, a0 + N + 1, a0 + N + 2, a0 + 1); }
                } else for (let q = 0; q < 2; q++) {                       // a halo: two upright quads crossed
                    const ax = q ? r : 0, az = q ? 0 : r;
                    const i0 = glowB.v(x - ax, y - r, z - az, 0, 0, 1, -1, -1, R, G, B, A, 0, 0, 0, 0), i1 = glowB.v(x + ax, y - r, z + az, 0, 0, 1, 1, -1, R, G, B, A, 0, 0, 0, 0);
                    const i2 = glowB.v(x + ax, y + r, z + az, 0, 0, 1, 1, 1, R, G, B, A, 0, 0, 0, 0), i3 = glowB.v(x - ax, y + r, z - az, 0, 0, 1, -1, 1, R, G, B, A, 0, 0, 0, 0);
                    glowB.quad(i0, i1, i2, i3); glowB.quad(i0, i3, i2, i1);   // (both faces: no culling, but either way round)
                }
            }
            let nl = 0; for (let k = 8; k < GLOW.length; k += 9) nl += GLOW[k];           // (0.78.0: where its lanterns hang: the Console level lights the street with them, main.js conLamps)
            const lamps = new Float32Array(nl * 3); nl = 0; for (let k = 0; k < GLOW.length; k += 9) if (GLOW[k + 8]) { lamps[nl++] = GLOW[k]; lamps[nl++] = GLOW[k + 1]; lamps[nl++] = GLOW[k + 2]; }
            d.chunk = { tile: t, cx: ccx, cz: ccz, lamps, seats: d.seats, posts, gi: Math.floor((ccx - world.bx) / CH), gj: Math.floor((ccz - world.bz) / CH), lots: d.lots, lx0: 1e9, lz0: 1e9, lx1: -1e9, lz1: -1e9, vr: 80, wide: false, out: !world.town && rural(ccx, ccz), mBase: mesh(sb), mProp: mesh(sbP), mBaseA: mesh(sbA), mGlow: mesh(glowB), lod1: null, m0: null, m0a: null, has0: false };
            job.step = 1; job.lot = 0; sbL.reset();
            continue;
        }
        while (job.lot < d.lots.length) {                               // its buildings, simple
            if (performance.now() - t0 > budget) return false;
            buildLot(sbL, null, d.lots[job.lot++], 1);
        }
        d.chunk.lod1 = mesh(sbL);
        if (d.chunk.mBase || d.chunk.mProp || d.chunk.lod1 || d.lots.length) { setReach(d.chunk); t.chunks.push(d.chunk); world.chunks.push(d.chunk); CHM.set(d.chunk.gi * 4096 + d.chunk.gj, d.chunk); }
        else freeChunk(d.chunk);                                        // (0.47.0: an empty chunk's leaves / glow meshes, if any, were never freed)
        job.k++; job.step = 0;
    }
    t.st = 4; t.job = null; world.loadedTiles++; world.building--;
    return true;
}
export function tileReady(t) { return !!t && t.st === 4; }
// the chunks by grid cell; a line of sight: from (ax, ay, az) to (bx, by, bz), is a building in the way (lower than its
// roof where the line crosses it)? No allocation
const CHM = new Map();
export function chunkAt(x, z) { return CHM.get(Math.floor((x - world.bx) / CH) * 4096 + Math.floor((z - world.bz) / CH)); }
// (0.82.0) a building belongs to the chunk of its middle but may reach far past it (Marjane 200 m): the box of all a chunk's buildings,
// and WIDE = the chunks with one that reaches past the chunks next to its own (looked through besides the 3 x 3 round a spot)
const WIDE = [];
function setReach(ch) {
    for (let l = 0; l < ch.lots.length; l++) { const L = ch.lots[l]; if (L.x0 < ch.lx0) ch.lx0 = L.x0; if (L.x1 > ch.lx1) ch.lx1 = L.x1; if (L.z0 < ch.lz0) ch.lz0 = L.z0; if (L.z1 > ch.lz1) ch.lz1 = L.z1; }
    if (ch.lots.length && (ch.lx0 < ch.cx - CH * 1.5 || ch.lx1 > ch.cx + CH * 1.5 || ch.lz0 < ch.cz - CH * 1.5 || ch.lz1 > ch.cz + CH * 1.5)) { WIDE.push(ch); ch.wide = true; }
    // (0.83.0) vr = how far round its middle it is drawn: a long building vanished while half of it was still in the picture (80 m round the middle, Marjane reaches 100)
    if (ch.lots.length) { const x = Math.max(ch.cx - ch.lx0, ch.lx1 - ch.cx), z = Math.max(ch.cz - ch.lz0, ch.lz1 - ch.cz); ch.vr = Math.max(80, Math.sqrt(x * x + z * z) + 6); }
}
// (0.82.0) from its first to its last 0.8 m step, against every house it passes (it asked one chunk a step and saw through half of every house on a chunk's border)
export function sightBlocked(ax, ay, az, bx, by, bz) {
    const L = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)), n = Math.max(1, Math.ceil(L / 0.8)); if (n < 2) return false;
    const X = ax + (bx - ax) / n, Y = ay + (by - ay) / n, Z = az + (bz - az) / n, f = 1 - 2 / n, dx = (bx - ax) * f, dy = (by - ay) * f, dz = (bz - az) * f, C = world.chunks;
    const x0 = Math.min(X, X + dx), x1 = Math.max(X, X + dx), z0 = Math.min(Z, Z + dz), z1 = Math.max(Z, Z + dz), low = Math.min(Y, Y + dy);
    let best = 2;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (x1 < ch.lx0 || x0 > ch.lx1 || z1 < ch.lz0 || z0 > ch.lz1) continue;
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const B = lots[l], top = B.y + 5.3 + (B.n - 1) * 3.1; if (low > top || x1 < B.x0 || x0 > B.x1 || z1 < B.z0 || z0 > B.z1) continue;
            const q = B.p, m = q.length, tr = Y > top ? (top - Y) / dy : 0; let ins = false;                  // (tr: where it comes down below the roof)
            for (let i = 0, j = m - 2; i < m; j = i, i += 2) {
                if ((q[i + 1] > Z) !== (q[j + 1] > Z) && X < (q[j] - q[i]) * (Z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) ins = !ins;
                const ex = q[i] - q[j], ez = q[i + 1] - q[j + 1], d = dx * ez - dz * ex; if (d > -1e-9 && d < 1e-9) continue;
                const rx = q[j] - X, rz = q[j + 1] - Z, t = (rx * ez - rz * ex) / d, u = (rx * dz - rz * dx) / d;
                if (t <= 0 || t > 1 || u < 0 || u >= 1) continue;
                if (t < tr) ins = !ins; else if (t < best && Y + dy * t <= top) best = t;
            }
            if (ins && tr < best) best = tr;
        }
    }
    if (best > 1) return false;
    HIT[0] = X + dx * best; HIT[1] = Y + dy * best; HIT[2] = Z + dz * best; return true;
}
export const HIT = new Float32Array(3);              // where the last blocked line met the building
function inLots(lots, x, z) {                      // inside one of these buildings?
    for (let l = 0; l < lots.length; l++) {
        const q = lots[l].p, n = q.length; let ins = false;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) ins = !ins;
        if (ins) return true;
    }
    return false;
}
// the visibility table for a camera at (x, y, z): the offset of its chunk's row of bits, or -1 (no table: the camera is above
// the street-level eye the table was made for, outside the city, or the chunk has no data). pvsSees(base, gi, gj): chunk visible?
export const PVS = { base: -1, ci: 0, cj: 0 };
export function pvsAt(x, y, z) {
    const P = world.pvs; PVS.base = -1;
    if (!P || y - heightAt(x, z) > 3.4) return -1;
    const ci = Math.floor((x - world.bx) / CH), cj = Math.floor((z - world.bz) / CH);
    if (ci < 0 || cj < 0 || ci >= P.cols || cj >= P.rows) return -1;
    const b = (cj * P.cols + ci) * (1 + P.nb);
    if (P.d[b] === 255) return -1;
    PVS.base = b + 1; PVS.ci = ci; PVS.cj = cj;
    return PVS.base;
}
export function pvsSees(gi, gj) {
    if (PVS.base < 0) return true;
    const R = world.pvs.R, kx = gi - PVS.ci + R, kz = gj - PVS.cj + R, W = 2 * R + 1;
    if (kx < 0 || kz < 0 || kx >= W || kz >= W) return true;                // further than the table reaches: drawn
    const k = kz * W + kx;
    return (world.pvs.d[PVS.base + (k >> 3)] & (1 << (k & 7))) !== 0;
}
// (dev: tests/loadfix.mjs) the tile being built right now is dropped, as when he is suddenly far from it
export function dropHalfBuilt() { if (!active) return null; const before = world.building; unloadTile(active); return { before, after: world.building }; }
// (0.22.2) look for what is wanted on the very next step (a loading screen must not lift before anything has been asked for)
export function replan() { frameCount = 14; }
export function streamingBusy() { return world.building > 0 || inFlight > 0; }

// road paint on the asphalt of one chunk: centre dashes, edge lines on main streets, zebra crossings before junctions
const PW = [236, 234, 226];
function stripe(b, x0, y0, z0, x1, y1, z1, w) {
    const l = Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0)) || 1, px = -(z1 - z0) / l * w / 2, pz = (x1 - x0) / l * w / 2;
    const i0 = b.v(x0 - px, y0 + 0.025, z0 - pz, 0, 1, 0, 0, 0, PW[0], PW[1], PW[2], 235, 0, K.mark, 0, 0), i1 = b.v(x0 + px, y0 + 0.025, z0 + pz, 0, 1, 0, 0, 0, PW[0], PW[1], PW[2], 235, 0, K.mark, 0, 0);
    const i2 = b.v(x1 + px, y1 + 0.025, z1 + pz, 0, 1, 0, 0, 0, PW[0], PW[1], PW[2], 235, 0, K.mark, 0, 0), i3 = b.v(x1 - px, y1 + 0.025, z1 - pz, 0, 1, 0, 0, 0, PW[0], PW[1], PW[2], 235, 0, K.mark, 0, 0);
    b.quad(i0, i3, i2, i1);
}
let ENDS = new Float64Array(256);
function grown(a) { const b = new Float64Array(a.length * 2); b.set(a); return b; }
function nearEnd(x, z, n) { const E = ENDS; for (let k = 0; k < n; k += 3) { const dx = E[k] - x, dz = E[k + 1] - z; if (dx * dx + dz * dz < E[k + 2]) return true; } return false; }   // near a street's end (a junction)
function roadPaint(b, ccx, ccz) {
    XN = 0;
    const h = CH / 2, inside = (x, z) => Math.abs(x - ccx) < h && Math.abs(z - ccz) < h;
    const roads = roadsNear(ccx, ccz, NEARR);
    let ne = 0;                                          // the streets' ends (junctions) that reach this chunk: x, z, (half the street's width + 4 m) squared
    for (const r of roads) for (let e = 0, p = r.p, w = r.hw + 4; e < p.length; e += Math.max(3, p.length - 3)) {
        if (Math.abs(p[e] - ccx) > h + w || Math.abs(p[e + 2] - ccz) > h + w) continue;
        if (ne + 3 > ENDS.length) ENDS = grown(ENDS); ENDS[ne++] = p[e]; ENDS[ne++] = p[e + 2]; ENDS[ne++] = w * w;
    }
    for (const r of roads) {
        if (r.x1 < ccx - h - 10 || r.x0 > ccx + h + 10 || r.z1 < ccz - h - 10 || r.z0 > ccz + h + 10) continue;
        const p = r.p, n = p.length / 3;
        let acc = 0;
        for (let i = 1; i < n; i++) {
            const x0 = p[i * 3 - 3], y0 = p[i * 3 - 2], z0 = p[i * 3 - 1], x1 = p[i * 3], y1 = p[i * 3 + 1], z1 = p[i * 3 + 2];
            const l = Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0));
            if (l < 0.01) continue;
            if (Math.max(x0, x1) < ccx - h - 12 || Math.min(x0, x1) > ccx + h + 12 || Math.max(z0, z1) < ccz - h - 12 || Math.min(z0, z1) > ccz + h + 12) { acc += l; continue; }
            const dx = (x1 - x0) / l, dz = (z1 - z0) / l;
            for (let s = 0; s < l; s += 1) {
                const a = acc + s, on = (a % 8) < 3;
                const xa = x0 + dx * s, za = z0 + dz * s, ya = y0 + (y1 - y0) * s / l;
                const sl = Math.min(1, l - s), xb = xa + dx * sl, zb = za + dz * sl, yb = ya + (y1 - y0) * sl / l;
                if (!inside(xa, za) || ((i < 3 || i > n - 3) && nearEnd(xa, za, ne)) || (!world.town && settsAt(xa, za))) continue;
                if (!r.one && r.hw >= 3.5 && on) stripe(b, xa, groundAt(xa, za), za, xb, groundAt(xb, zb), zb, 0.12);   // (on the asphalt drawn)
                if (r.cls <= 3 && r.hw >= 4.5) for (let sg = -1; sg <= 1; sg += 2) {
                    const o = (r.hw - 0.45) * sg, x2 = xa - dz * o, z2 = za + dx * o, x3 = xb - dz * o, z3 = zb + dx * o;
                    stripe(b, x2, groundAt(x2, z2), z2, x3, groundAt(x3, z3), z3, 0.12);
                }
            }
            acc += l;
        }
        if (r.cls <= 3 && r.hw >= 2.5) for (let end = 0; end < 2; end++) {   // zebra crossings at both ends of main streets
            if (!crossingPlace(r, end, roads, CX)) continue;
            const cx = CX[0], cz = CX[1], dx = CX[2], dz = CX[3], wa = CX[4], wb = CX[5];
            if (!inside(cx, cz)) continue;
            let twice = false;                                            // (two carriageways side by side: one crossing for both)
            for (let q = 0; q < XN; q += 2) if ((XS[q] - cx) ** 2 + (XS[q + 1] - cz) ** 2 < 49) twice = true;
            if (twice) continue;
            if (XN < XS.length) { XS[XN++] = cx; XS[XN++] = cz; }
            // the bars from kerb to kerb across the asphalt there, each on the street's surface where it lies
            for (let o = -wb + 0.45; o < wa - 0.4; o += 1.0) {          // (each bar in two halves on the drawn asphalt: it follows a bend)
                const sx = cx - dz * o, sz = cz + dx * o, x0 = sx - dx * 1.5, z0 = sz - dz * 1.5, x1 = sx + dx * 1.5, z1 = sz + dz * 1.5, ym = groundAt(sx, sz);
                stripe(b, x0, groundAt(x0, z0), z0, sx, ym, sz, 0.5); stripe(b, sx, ym, sz, x1, groundAt(x1, z1), z1, 0.5);
            }
        }
    }
}
// where a main street's zebra crossing goes at one end (end 0 / 1): 9 m in from the junction, or further in (up to 21 m)
// where the asphalt across is still the junction's (much wider than the street); across, how far the asphalt reaches each
// way (the kerbs). out: x, z, along (dx, dz), asphalt to the left a, to the right b. false: no place for one (another
// street crosses there, or the street is too short). Shared with the city bot (src/sim/citybot.js).
const CX = new Float32Array(6), XS = new Float32Array(64); let XN = 0;
export function crossingPlace(r, end, roads, out) {
    if (r.cut >> end & 1) return false;                                 // (0.85.0: a street cut for the traffic only, streets.js: no zebra there)
    const p = r.p, n = p.length / 3, k = end ? n - 1 : 0, k2 = end ? n - 2 : 1; if (k2 < 0 || k2 >= n) return false;
    const ex = p[k * 3], ez = p[k * 3 + 2];
    let dx = p[k2 * 3] - ex, dz = p[k2 * 3 + 2] - ez; const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
    for (let d = 9; d <= 21; d += 3) {
        const cx = ex + dx * d, cz = ez + dz * d;
        let clash = false;
        for (const q of roads) {                                           // another street there (not one running alongside: an avenue's other half)
            if (q === r || clash) continue; const qp = q.p;
            for (let m = 0; m < qp.length; m += 3) {
                const ddx = qp[m] - cx, ddz = qp[m + 2] - cz; if (ddx * ddx + ddz * ddz >= (q.hw + r.hw + 1.5) ** 2 || Math.abs(ddx * dx + ddz * dz) >= 3) continue;
                const m2 = m + 3 < qp.length ? m + 3 : m - 3; let qx = qp[m2] - qp[m], qz = qp[m2 + 2] - qp[m + 2]; const ql = Math.sqrt(qx * qx + qz * qz) || 1;
                if (Math.abs((qx * dx + qz * dz) / ql) > 0.85) continue;
                clash = true; break;
            }
        }
        if (clash) continue;
        let a = 0, b = 0;
        while (a < 24 && onStreet(cx + dz * (a + 0.25), cz - dx * (a + 0.25), 0)) a += 0.25;
        while (b < 24 && onStreet(cx - dz * (b + 0.25), cz + dx * (b + 0.25), 0)) b += 0.25;
        if (inPlaza(cx, cz) || a + b < 2 * r.hw - 1.5 || a + b > 2 * r.hw + 15) continue;   // (the junction's plaza, or not this street: further in; both carriageways of an avenue: across both)
        out[0] = cx; out[1] = cz; out[2] = dx; out[3] = dz; out[4] = a; out[5] = b;
        return true;
    }
    return false;
}

// ---------------------------------------------------------------- detailed buildings near the camera (LOD0), a few lots per frame
const shared = new Builder(65536), sharedA = new Builder(8192);
let pend = null, pendI = 0;
// (0.12.0, the loading cover) the detailed buildings round (cx, cz) still to build?
export function detailBusy(cx, cz, near) {
    if (pend) return true;
    const C = world.chunks;
    for (let i = 0; i < C.length; i++) { const ch = C[i]; if (ch.has0 || !ch.lots.length) continue; if (chunkFar(ch, cx, cz) < near) return true; }
    return false;
}
// (0.84.0) how far a chunk is, for its buildings' near shape: from its middle; one with a long building (the Grand Stade: 300 m) also from the edge of its buildings' box, as if that were a chunk's edge
export function chunkFar(ch, x, z) {
    const dx = ch.cx - x, dz = ch.cz - z, d = Math.sqrt(dx * dx + dz * dz); if (!ch.wide) return d;
    const ex = x < ch.lx0 ? ch.lx0 - x : x > ch.lx1 ? x - ch.lx1 : 0, ez = z < ch.lz0 ? ch.lz0 - z : z > ch.lz1 ? z - ch.lz1 : 0, e = Math.sqrt(ex * ex + ez * ez) + CH / 2; return e < d ? e : d;
}
export function updateDetail(cx, cz, near, far, budgetMs) {
    const t0 = performance.now(), C = world.chunks;
    for (let i = 0; i < C.length; i++) {
        const ch = C[i]; if (!ch.has0 || ch === pend || ch.fixed) continue;
        if (chunkFar(ch, cx, cz) > far) { freeMesh(ch.m0); freeMesh(ch.m0a); ch.m0 = ch.m0a = null; ch.has0 = false; }
    }
    while (performance.now() - t0 < budgetMs) {
        if (!pend) {
            let best = null, bd = near;
            for (let i = 0; i < C.length; i++) { const ch = C[i]; if (ch.has0 || !ch.lots.length) continue; const d = chunkFar(ch, cx, cz); if (d < bd) { bd = d; best = ch; } }
            if (!best) return;
            pend = best; pendI = 0; shared.reset(); sharedA.reset();
        }
        const lots = pend.lots;
        while (pendI < lots.length && performance.now() - t0 < budgetMs) buildLot(shared, sharedA, lots[pendI++], 0);
        if (pendI >= lots.length && performance.now() - t0 < budgetMs * 0.5) { pend.m0 = mesh(shared); pend.m0a = mesh(sharedA); pend.has0 = true; pend = null; }   // (0.47.0: the upload (up to a few MB) only with half the budget left, else first thing next frame: nothing drawn till then)
    }
}

// ---------------------------------------------------------------- cars: parked (from the tiles), and traffic near the camera
// (0.16.22, owner: "cars block each other and some go the wrong way; on a roundabout the island must be on the driver's left")
// Each roundabout (the streets flagged ra, joined at their ends) gets its centre; every piece of its ring is made one-way and
// turned so that it runs anticlockwise seen from above (traffic on the right: the island on the driver's left; the map draws
// x to the right and z down, so anticlockwise is along (rz, -rx) from the centre). A ring wider than 160 m is not a roundabout.
// Rings with no ra flag: a single closed street of a car class, round, up to 60 m across, is one too.
export const RINGS = [];
function roundabouts(roads) {
    const L = [], key = (x, z) => Math.round(x / 2) + ',' + Math.round(z / 2);
    for (const r of roads) {
        if (r.lane || r.steps || r.cls > 5) continue;
        const n = r.p.length / 3, closed = n > 4 && Math.hypot(r.p[0] - r.p[n * 3 - 3], r.p[2] - r.p[n * 3 - 1]) < 1.5;
        if (r.ra || (closed && Math.max(r.x1 - r.x0, r.z1 - r.z0) < 60 && Math.abs((r.x1 - r.x0) - (r.z1 - r.z0)) < 18)) L.push(r);
    }
    const P = new Map(), find = (i) => { while (P.get(i) !== i) { P.set(i, P.get(P.get(i))); i = P.get(i); } return i; };
    L.forEach((r, i) => P.set(i, i));
    const ends = new Map();
    L.forEach((r, i) => { const n = r.p.length / 3; for (const k of [0, n - 1]) { const q = key(r.p[k * 3], r.p[k * 3 + 2]); const j = ends.get(q); if (j == null) ends.set(q, i); else P.set(find(i), find(j)); } });
    const G = new Map(); L.forEach((r, i) => { const g = find(i); if (!G.has(g)) G.set(g, []); G.get(g).push(r); });
    for (const rs of G.values()) {
        let sx = 0, sz = 0, sn = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const r of rs) for (let k = 0; k < r.p.length; k += 3) { sx += r.p[k]; sz += r.p[k + 2]; sn++; x0 = Math.min(x0, r.p[k]); x1 = Math.max(x1, r.p[k]); z0 = Math.min(z0, r.p[k + 2]); z1 = Math.max(z1, r.p[k + 2]); }
        if (!sn || x1 - x0 > 160 || z1 - z0 > 160) continue;
        const cx = sx / sn, cz = sz / sn; let ok = 0;
        for (const r of rs) {
            const p = r.p, n = p.length / 3; let d = 0;
            for (let k = 0; k + 1 < n; k++) { const vx = p[k * 3 + 3] - p[k * 3], vz = p[k * 3 + 5] - p[k * 3 + 2], rx = (p[k * 3] + p[k * 3 + 3]) / 2 - cx, rz = (p[k * 3 + 2] + p[k * 3 + 5]) / 2 - cz; d += vx * rz - vz * rx; }
            if (d < 0) for (let a = 0, b = n - 1; a < b; a++, b--) for (let c = 0; c < 3; c++) { const t = p[a * 3 + c]; p[a * 3 + c] = p[b * 3 + c]; p[b * 3 + c] = t; }
            r.one = 1; r.ra = 1; ok++;
        }
        if (ok) RINGS.push(cx, cz, Math.max(x1 - x0, z1 - z0) / 2);
    }
}
// Traffic drives real routes: at a street's end a car takes one of the streets that meet there (never into a one-way
// street the wrong way, rarely onto small streets, no U-turn unless it is a dead end), keeps to the right, slows behind
// the car ahead, and is smoothed through the junction. Cars that fall far behind the camera come back near it.
function cars(A) {
    const R = rng(4242);
    const styles = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];   // (4, 5: two-wheelers, src/world/bike.js; 8: buses; 11, 12: trucks)
    // left: cars the player got out of (they stay where they are); police: the police cars (src/sim/police.js moves them)
    const C = world.cars || { styles, meshes: {}, parked: [], moving: [], left: [], police: [], drive: null, R };   // (0.58.0: another town: the same cars, new streets)
    if (C !== world.cars) for (const s of styles) C.meshes[s] = s === 'scooter' || s === 'moto' || s === 'pmoto' ? [buildBike(s, 0, 0), buildBike(s, 1, 0), buildBike(s, 2, 0)] : [buildCar(s, 0), buildCar(s, 1), buildCar(s, 2)];
    const drive = A.roads.filter(r => (r.cls <= 4 || r.busy) && r.p.length >= 6);
    C.drive = drive;
    connect(drive); leadOn(drive);                                      // (0.85.0: streets.js: which streets meet at each end, and which of them lead on)
    if (C === world.cars) return;                                       // (0.58.0: the traffic's cars are already made)
    for (let k = 0; k < 26; k++) {
        // about one in four a two-wheeler (Tangier's scooters, a few motorbikes): ridden (main.js seats a rider on the near ones)
        const rs = R(); let st = k === 5 || k === 18 ? 'bus' : k % 4 === 3 ? (R() < 0.75 ? 'scooter' : 'moto') : rs < 0.5 ? 'hatch' : rs < 0.76 ? 'sedan' : rs < 0.86 ? 'van' : rs < 0.93 ? 'pickup' : 'suv';
        const taxi = st === 'hatch' && R() < 0.45; if (taxi) st = 'taxi';        // (0.8.2: Tangier's petit taxis, their own style: the band, the roof sign)
        if (st === 'hatch' && (k === 1 || k === 8 || k === 14 || k === 22)) st = 'c3';   // (0.16.30: some hatchbacks are Citroën C3s)
        if (k === 10) st = 'truck'; else if (k === 21) st = 'tipper';       // (0.18.0: lorries in the traffic)
        const si = styles.indexOf(st);
        const m = { style: st, si, kvx: 0, kvz: 0, kw: 0, road: null, s: 0, dir: 1, v: 0, vMax: st === 'moto' ? 11.5 : st === 'bus' || st === 'truck' || st === 'tipper' ? 8.5 : 10, c: st === 'bus' ? BUS : st === 'truck' ? TRUCK_PAINTS[0] : st === 'tipper' ? TRUCK_PAINTS[4] : taxi ? TAXI : st === 'c3' ? C3_VARS[k % C3_VARS.length] : PAINTS[Math.floor(R() * PAINTS.length)],
            x: 1e9, y: 0.5, z: 1e9, h: 0.5, tx: 0.5, ty: 0.5, tz: 0.5, th: 0.5, lights: 1, far: true, snap: false, blockT: 0.5, honk: false, hitT: 0.5, lean: 0.5, hl: 0.5, pv: 0.5, bk: 0.5, hp: 100, dk: 0,
            nx: null, nf: 0, nAng: 0.5, nSg: 0.5, turnAcc: 0.5, dead: false, park: 0.5,
            jx: 0.5, jz: 0.5, jd: 0.5, lx: 0.5, lz: 0.5, ld: 0.5, yT: 0.5, yGo: false, waitT: 0.5, hT: 0.5, tem: 0.5, why: 0 };   // (0.16.11: the junction ahead / behind, giving way, waiting, a tap of the horn, temper)   // (0.16.8: the next street chosen ahead, its turn, a dead end ahead, waiting there)
        m.ix = k;                                                       // (0.62.0: the first RURAL_N are the countryside's few)
        m.lean = 0; m.hl = HALF_L[si]; m.nAng = 0; m.nSg = 0; m.turnAcc = 0; m.park = 0; m.yT = 0; m.waitT = 0; m.hT = -9; m.tem = R(); C.moving.push(m);
    }
    world.cars = C;
}
const CARN = [], BUSY_N = 12;                       // (how many of the traffic's cars may start on a popular place's small streets)
function placeCar(m) {                              // on a main street near the camera (CU[1], CU[2]), at least CU[5] m away from it
    const ex = CU[1], ez = CU[2], minD = CU[5];
    const nn = roadsNearN(ex, ez, CARN), near = CARN, R = world.cars.R;
    for (let tries = 0; tries < 16 && nn; tries++) {
        const r = near[Math.floor(R() * nn)];
        if (!r || (r.cls > 3 && !(r.busy && m.ix < BUSY_N)) || !r.len) continue;   // (step 8: a popular place's streets are small ones on the map, and full of cars)
        if (r.rur && (m.si === 8 || m.si === 9)) continue;            // (0.62.0: no taxi and no bus out in the countryside)
        if (r.one ? !exits(r, 1) : !r.on) continue;                    // (0.85.0: never on a street that leads nowhere)
        const s = R() * r.len, k = Math.min(r.p.length / 3 - 1, Math.floor(s / r.len * (r.p.length / 3))) * 3;
        const d2 = (r.p[k] - ex) ** 2 + (r.p[k + 2] - ez) ** 2;
        if (d2 < minD * minD && tries < 12) continue;
        let close = false; const M = world.cars.moving;                  // (0.16.11: never on top of another car)
        for (let j = 0; j < M.length && !close; j++) { const o = M[j]; if (o !== m && !o.far && (o.x - r.p[k]) ** 2 + (o.z - r.p[k + 2]) ** 2 < 400) close = true; }
        if (close) continue;
        m.road = r; m.s = s; m.dir = r.one ? 1 : (R() < 0.5 ? 1 : -1); m.far = false; m.hp = 100; m.dk = 0;   // (0.14.0: a fresh car)
        if (!r.one && !exits(r, m.dir > 0 ? 1 : 0) && exits(r, m.dir > 0 ? 0 : 1)) m.dir = -m.dir;   // (0.16.22: never put facing an end it cannot leave)
        m.vMax = (r.cls <= 2 ? 11 : r.cls > 3 ? 7 : 9) + R() * 3; m.v = m.vMax * 0.8; m.snap = true; m.nx = null; m.dead = false; m.park = 0; m.turnAcc = 0;
        return;
    }
}
// (0.16.8, owner: "traffic goes in and does a U-turn in a hurry, as if without physics; no U-turn unless the route is a dead end")
// the next street is chosen 30 m before the junction: never the wrong way into a one-way street, never the street it is on, never
// one that turns back more than ~125°, the bigger and the straighter ones more often; its turn (rad) slows the car before it.
// None: a dead end ahead (the car stops at its end; it turns round only out of his sight)
const TD = new Float32Array(4);
function endDir(r, e, out, o) {                      // the way a car goes at end e of r, leaving (e = 1: forward) or entering (o)
    const p = r.p, n = p.length / 3; let ax, az, bx, bz;
    if (e === 1) { ax = p[(n - 2) * 3]; az = p[(n - 2) * 3 + 2]; bx = p[(n - 1) * 3]; bz = p[(n - 1) * 3 + 2]; }
    else { ax = p[3]; az = p[5]; bx = p[0]; bz = p[2]; }
    const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) || 1; out[o] = (bx - ax) / l; out[o + 1] = (bz - az) / l;
}
// (0.16.22) can a car leave street r at its end e (0 / 1) by a street it may take there; 0.85.0: and go on from that one, for ever (streets.js leadOn)
function exits(r, e) { return (r.on >> e & 1) === 1; }
function chooseNext(m) {
    const r = m.road, e = m.dir > 0 ? 1 : 0, c = r.conn[e], R = world.cars.R;
    endDir(r, e, TD, 0);
    let total = 0;
    for (let pass = 0; pass < 2; pass++) {
        let u = pass ? R() * total : 0;
        for (let i = 0; i < c.length; i += 2) {
            const q = c[i], f = c[i + 1]; if (q === r || (f === 1 && q.one) || !q.len) continue;
            if (q.rur && (m.si === 8 || m.si === 9)) continue;            // (0.62.0, owner: "no bus and no taxi can go to that village; taxis are city only")
            if (!exits(q, f === 0 ? 1 : 0)) continue;                      // (0.16.23: never into a street with no way out at its far end: it stood there)
            if (q.len < 12) {                                              // (0.16.11: a street so short both its ends touch the junction: only in
                const qp = q.p, qn = qp.length / 3 - 1, jx = r.p[e ? (r.p.length / 3 - 1) * 3 : 0], jz = r.p[e ? (r.p.length / 3 - 1) * 3 + 2 : 2];   // from its nearer end, never driven backwards)
                const dIn = (qp[f ? qn * 3 : 0] - jx) ** 2 + (qp[f ? qn * 3 + 2 : 2] - jz) ** 2, dOut = (qp[f ? 0 : qn * 3] - jx) ** 2 + (qp[f ? 2 : qn * 3 + 2] - jz) ** 2;
                if (dOut < dIn) continue;
            }
            endDir(q, f === 0 ? 0 : 1, TD, 2); const dot = -(TD[0] * TD[2] + TD[1] * TD[3]);   // (entering q: its end's outward way reversed)
            if (dot < (q.ra !== r.ra ? -0.95 : -0.57)) continue;           // (more than ~125°: a turn back; 0.16.22: into / out of a roundabout the ring's curve makes the join sharp: up to ~160°)
            const sg = Math.atan2(-(TD[0] * TD[3] - TD[1] * TD[2]), dot);   // (signed: two quick turns the same way add up to a U-turn)
            if (!(q.ra || r.ra) && Math.abs(m.turnAcc + sg) > 2.05) continue;   // (0.16.22: round a ring the turns add up: not a U-turn)
            const w = (q.cls <= 3 ? 4 : q.busy ? 3 : q.dirt ? 0.06 : 1) * (1.2 + dot) * (r.ra && q.ra ? 0.45 : 1);   // (0.16.22: on a ring, an exit rather than another round)
            if (!pass) { total += w; continue; }
            u -= w; if (u <= 0) { m.nx = q; m.nf = f; m.nAng = Math.acos(Math.max(-1, Math.min(1, dot))); m.nSg = Math.atan2(-(TD[0] * TD[3] - TD[1] * TD[2]), dot); m.dead = false; return; }
        }
        if (!pass && total <= 0) break;
    }
    m.nx = null; m.dead = true;
}
function nextRoad(m) {
    if (!m.nx && !m.dead) chooseNext(m);
    const q = m.nx, R = world.cars.R;
    if (q) { const f = m.nf; m.turnAcc = q.ra || m.road.ra ? 0 : m.turnAcc + m.nSg; m.yGo = false; m.yT = 0; m.road = q; m.dir = f === 0 ? 1 : -1; m.s = f === 0 ? 0 : q.len; m.vMax = (q.cls <= 2 ? 11 : q.cls === 3 ? 9 : 7) + R() * 3; m.nx = null; m.dead = false; return true; }
    return false;
}
// (0.16.11 / 0.16.15) the rarer parts of a traffic car's step; UC = [gap, why, dt] in and out (no numbers passed: no boxing)
const UC = new Float64Array(3);
function pedGap(m) {                                 // someone crossing in front (src/world/people.js crossStep): it stops short, no horn
    if (!world.pedN && !world.menN) return;
    const PD = world.peds, MD = world.men, hx = Math.sin(m.h), hz = Math.cos(m.h);
    for (let q = 0; q < world.menN; q++) {               // (0.86.0) people fighting in the street (src/sim/agents.js)
        const rx = MD[q * 2] - m.x, rz = MD[q * 2 + 1] - m.z, ahead = rx * hx + rz * hz, side = Math.abs(rx * hz - rz * hx);
        if (ahead > 0 && ahead < 28 && side < 2.2) { const g = ahead + 1.5; if (g < UC[0]) { UC[0] = g; UC[1] = 4; } }
    }
    for (let q = 0; q < world.pedN; q++) {
        const rx = PD[q * 2] - m.x, rz = PD[q * 2 + 1] - m.z, ahead = rx * hx + rz * hz, side = Math.abs(rx * hz - rz * hx);
        if (ahead > 0 && ahead < 28 && side < 2.6) { const g = ahead + 2.5; if (g < UC[0]) { UC[0] = g; UC[1] = 4; } }
    }
}
// giving way at a junction without lights (priority to the bigger street, then to the right, as in Morocco): it waits at the line
// while another car crosses the junction or has the way (after a few seconds of a standoff it goes); and never into the junction
// box while another car is crossing it (lights or not: one late on amber)
function junctionGap(m, M) {
    if (!(m.jd < 16 && m.jd > 1)) return;
    const hx = Math.sin(m.h), hz = Math.cos(m.h), e = m.dir > 0 ? 1 : 0, LTe = m.road.light && m.road.light[e];
    // (0.16.22) into a roundabout: give way to the cars already on the ring near this entry (a long standoff: it goes)
    if (!LTe && !m.yGo && m.jd > 2.5 && !m.road.ra && m.nx && m.nx.ra) {
        let yl = false;
        for (let j = 0; j < M.length && !yl; j++) {
            const o = M[j]; if (o === m || o.far || !o.road.ra || o.v < 0.3) continue;
            const dx = o.x - m.jx, dz = o.z - m.jz; if (dx * dx + dz * dz > 256) continue;
            if (Math.sin(o.h) * dx + Math.cos(o.h) * dz < 2) yl = true;        // (coming toward the entry, or in it)
        }
        if (yl) { m.yT += UC[2]; const g = m.jd - 2.5 + 7; if (g < UC[0]) { UC[0] = g; UC[1] = 5; } if (m.yT > 4 + m.tem * 3) m.yGo = true; }
        else if (m.v > 0.5) m.yT = 0;
    }
    if (!LTe && !m.yGo && m.jd > 4 && !m.road.ra && m.road.conn[e].length >= 4) {   // (0.16.22: on the ring, no giving way to those coming in)
        const myC = m.road.cls;
        let yl = false;
        for (let j = 0; j < M.length && !yl; j++) {
            const o = M[j]; if (o === m || o.far || o.road === m.road || (m.nx && o.road === m.nx)) continue;
            const oh = Math.sin(o.h) * hx + Math.cos(o.h) * hz; if (oh > 0.8 || oh < -0.8) continue;   // (the same way or straight on toward it)
            if (o.ld < 5 && o.v > 0.5 && (o.lx - m.jx) * (o.lx - m.jx) + (o.lz - m.jz) * (o.lz - m.jz) < 49) { yl = true; break; }   // (in it, crossing)
            if (o.jd < 16 && o.jd > 0 && (o.jx - m.jx) * (o.jx - m.jx) + (o.jz - m.jz) * (o.jz - m.jz) < 49 && (o.v > 1 || o.jd < 7)) {
                const oc = o.road.cls, right = (o.x - m.x) * hz - (o.z - m.z) * hx < 0;   // (on its right: the right of the way it faces)
                if (oc < myC || (oc === myC && right)) yl = true;
            }
        }
        if (yl) {
            m.yT += UC[2]; const g = m.jd - 4 + 7; if (g < UC[0]) { UC[0] = g; UC[1] = 5; }
            if (m.yT > 3.5 + m.tem * 3) m.yGo = true;                      // (a standoff: it goes)
        } else if (m.v > 0.5) m.yT = 0;
    }
    if (UC[0] > 7) {
        const nd = m.nf === 0 ? 1 : -1;
        for (let j = 0; j < M.length; j++) {
            const o = M[j]; if (o === m || o.far || o.v < 0.5 || o.road === m.road || (m.nx && o.road === m.nx && o.dir === nd)) continue;
            const oh = Math.sin(o.h) * hx + Math.cos(o.h) * hz; if (oh > 0.8 || oh < -0.8) continue;
            if ((o.ld < 5 && (o.lx - m.jx) * (o.lx - m.jx) + (o.lz - m.jz) * (o.lz - m.jz) < 49) || (o.jd < 2.5 && (o.jx - m.jx) * (o.jx - m.jx) + (o.jz - m.jz) * (o.jz - m.jz) < 49)) {
                const g = m.jd > 4 ? m.jd - 4 + 7 : 6.9; if (g < UC[0]) { UC[0] = g; UC[1] = 5; } break;
            }
        }
    }
}
// (0.16.15, Step 4 item 9: garbage while driving) the traffic's step is a fixed sequence of small functions, each run for every car
// every step, with numbers passed through CU (no numbers as arguments: no boxing). V8 throws a function's optimised code away
// the first time one of its paths runs that never ran before ("insufficient type feedback"), and runs it unoptimised for a
// while, where every number is a new object: the 26 x 26 comparisons of followGap made megabytes of garbage that way. So the
// hot loop computes every candidate always and only picks among them; the rare cases (a dead end, a red light, someone
// crossing, giving way) live in helpers that are always called and decide inside, where a first time costs little.
const CU = new Float64Array(8);                     // dt, the camera x / z, k (the smoothing), toEnd, blocked, skip
export const BLOCKS = { n: 0, p: new Float32Array(8) };       // (0.86.0) the story's roadblocks (src/sim/missions.js 'block'): x, z each
export function updateCars(dt, ex, ez) {
    const C = world.cars; if (!C) return;
    const M = C.moving;
    if (world.noTraffic) { for (let i = 0; i < M.length; i++) { M[i].x = M[i].z = 1e9; M[i].v = 0; } return; }   // (dev)
    CU[0] = dt; CU[1] = ex; CU[2] = ez; CU[3] = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < M.length; i++) junctionsOf(M[i]);               // (0.16.11) each car's junction ahead and behind
    for (let i = 0; i < M.length; i++) {
        const m = M[i];
        farCheck(m); if (m.far) continue;
        // what holds it back (the gap to it, why: 1 a car, 2 a light, 3 him, 4 someone crossing, 5 giving way, 6 a queue at a light)
        UC[0] = 1e9; UC[1] = 0; UC[2] = CU[0];
        followGap(m, i, M);
        lightGap(m);
        playerGap(m);
        pedGap(m);
        junctionGap(m, M);
        carMove(m);
    }
}
function junctionsOf(m) {
    if (m.far) return;
    const p = m.road.p, n = p.length / 3, kA = m.dir > 0 ? (n - 1) * 3 : 0, kB = m.dir > 0 ? 0 : (n - 1) * 3;
    m.jx = p[kA]; m.jz = p[kA + 2]; m.jd = m.dir > 0 ? m.road.len - m.s : m.s;
    m.lx = p[kB]; m.lz = p[kB + 2]; m.ld = m.dir > 0 ? m.s : m.road.len - m.s;
}
const RURAL_N = 4, WILD_N = 11;      // (0.84.0: the road round the cape has more cars than a village's lane)
function farCheck(m) {                               // far from him (or never placed): put again on a main street near him, out of sight
    const ex = CU[1], ez = CU[2];
    // (0.62.0, owner: "vehicles should be very few, not crowded; no bus and no taxi can go to that village") out in the countryside
    // only the first RURAL_N cars drive (none a bus or a taxi); the others leave once out of his sight and wait for the town
    if ((m.ix >= (world.rur ? RURAL_N : WILD_N) || m.si === 8 || m.si === 9) && rural(ex, ez)) {
        if (!m.far && (m.x - ex) * (m.x - ex) + (m.z - ez) * (m.z - ez) > 160 * 160) { m.far = true; m.road = null; m.nx = null; m.x = m.z = 1e9; m.v = 0; }
        if (m.far) return;
    }
    if (m.far || (m.x - ex) * (m.x - ex) + (m.z - ez) * (m.z - ez) > 420 * 420) { CU[5] = m.far && m.x > 1e8 ? 0 : 140; placeCar(m); }
}
// the car ahead on the same street, same way; near the junction also the cars just into the street it turns into (a queue goes on
// round the corner) and those turning into it from elsewhere (the nearer one first); and a short look ahead for any vehicle in
// its path whatever street it is on. Every candidate is computed for every pair, then the nearest picked (see above)
function followGap(m, i, M) {
    const toEnd0 = m.dir > 0 ? m.road.len - m.s : m.s, nxR = toEnd0 < 30 ? m.nx : null, hasNx = nxR !== null, nxD = m.nf === 0 ? 1 : -1;
    const nxLen = hasNx ? nxR.len : 0, fw = (1 + nxD) * 0.5, bw = (1 - nxD) * 0.5;
    const hx = Math.sin(m.h), hz = Math.cos(m.h), reach = m.hl + 3 + m.v * 0.9;
    let gap = UC[0], why = UC[1];
    for (let j = 0; j < M.length; j++) {
        const o = M[j]; if (o === m || o.far) continue;
        const rx = o.x - m.x, rz = o.z - m.z, ah = rx * hx + rz * hz, side = Math.abs(rx * hz - rz * hx);
        const len = o.hl + m.hl - 4.3, whyO = o.why === 2 || o.why === 4 || o.why === 6 ? 6 : 1;
        const inPath = ah > 0 && ah < reach + o.hl && side < 1.6, dPath = ah - len;
        const sameLane = o.road === m.road && o.dir === m.dir, rawSame = (o.s - m.s) * m.dir;
        const onNx = hasNx && o.road === nxR && o.dir === nxD, rawNx = Math.max(0.01, toEnd0 + fw * o.s + bw * (nxLen - o.s) - 2);
        const jd = o.jd, zipFirst = jd < toEnd0 - 0.3 || (jd < toEnd0 + 0.3 && j < i);
        const zip = hasNx && o.nx === nxR && o.nf === m.nf && o.road !== m.road && jd < 30 && zipFirst, rawZip = toEnd0 - jd;
        let raw = -1;
        if (sameLane) raw = rawSame; else if (onNx) raw = rawNx; else if (zip) raw = rawZip;
        const dLane = raw - len;
        if (inPath && dPath < gap) { gap = dPath; why = whyO; }
        if (raw > 0 && dLane < gap) { gap = dLane; why = whyO; }
    }
    UC[0] = gap; UC[1] = why;
}
function lightGap(m) {                               // a red light (or amber, when it can still stop) at the end of its street
    const r0w = m.road, LT = r0w.light && r0w.light[m.dir > 0 ? 1 : 0];
    if (!LT) return;
    const toEnd = m.dir > 0 ? r0w.len - m.s : m.s, stop = toEnd - (LT.L.r + 1.5);
    if (stop <= -0.5) return;
    let cy = (world.time + LT.L.off) % 30; if (LT.ph) cy = (cy + 15) % 30;
    if ((cy >= 15 || (cy >= 12 && stop > 6)) && stop + 7 < UC[0]) { UC[0] = stop + 7; UC[1] = 2; }
}
function playerGap(m) {                              // him ahead in its lane, on foot or in a car: it brakes, waits, honks when kept waiting
    CU[5] = 0;
    const hx = Math.sin(m.h), hz = Math.cos(m.h);
    for (let q = 0; q < 2; q++) {
        const W = q ? world.pcar : world.walker; if (!W.on) continue;
        const rx = W.x - m.x, rz = W.z - m.z, ahead = rx * hx + rz * hz, side = Math.abs(rx * hz - rz * hx);
        if (ahead > 0 && ahead < 30 && side < (q ? 2.2 : 1.6)) {
            const g = ahead + (q ? -1.5 : 1.5); if (g < UC[0]) { UC[0] = g; UC[1] = 3; CU[5] = 1; }
            if (q && ahead < 13 && m.v > 6 && m.hT < -4) m.hT = 0.45 + m.tem * 0.4;   // (0.16.11: his car cut in close in front: a blast of the horn)
        }
    }
    for (let q = 0; q < BLOCKS.n; q++) {                    // (0.86.0) a roadblock of the story: it waits before it, in its queue
        const rx = BLOCKS.p[q * 2] - m.x, rz = BLOCKS.p[q * 2 + 1] - m.z, ahead = rx * hx + rz * hz, side = Math.abs(rx * hz - rz * hx);
        if (ahead > 0 && ahead < 40 && side < 9) { const g = ahead - 5; if (g < UC[0]) { UC[0] = g; UC[1] = 6; } }
    }
}
// the speed it wants from what holds it back, the junction ahead, then along its street (the next one at the end), its pose
function carMove(m) {
    const dt = CU[0], k = CU[3], gap = UC[0], why = UC[1], blocked = CU[5] > 0;
    // waiting: kept waiting by him (the horn after 1.6 s), behind a car that does not move on, or at a give-way a long time
    const still = m.v < 0.6 ? 1 : 0;
    m.blockT = (m.blockT + dt) * (blocked ? still : 0);
    m.waitT = (m.waitT + dt) * (why === 1 || why === 5 ? still : 0);
    m.hT -= dt;
    const late = m.waitT - (5 + (1 - m.tem) * 9), bt = m.blockT % 2.5, lt = late % 4;       // (a short temper honks after 5 s, a patient one after 14)
    m.honk = (m.blockT > 1.6 && bt < 0.5) || m.hT > 0 || (late > 0 && lt < 0.4);
    m.why = why;
    const ramp = m.vMax * (gap - 7) / 15;
    let want = (gap < 7 ? 0 : gap < 22 ? ramp : m.vMax) * (m.hp < 30 ? 0.55 : 1);   // (0.14.0: badly damaged, it limps on)
    // (0.16.8) the junction ahead: the next street chosen 30 m before it, slowed for its turn (a sharp one ~3 m/s), stopped at a dead end
    const toEnd = m.dir > 0 ? m.road.len - m.s : m.s;
    CU[4] = toEnd; nextAhead(m);
    const vt = m.dead ? 0 : 2.5 + 9.5 * Math.pow((1 + Math.cos(m.nAng)) * 0.5, 2.5), dd = Math.max(0, toEnd - (m.dead ? 3 : 2)), cap = Math.sqrt(vt * vt + 6 * dd);
    want = Math.min(want, toEnd < 30 ? cap : 1e9);
    m.v += Math.max(-8 * dt, Math.min(3 * dt, want - m.v));
    m.s += m.v * dt * m.dir;
    m.turnAcc *= Math.exp(-m.v * dt / 80);                            // (the turns of the last ~80 m: 0.16.11, two turns on a short street made a U-turn)
    CU[6] = 0; streetEnd(m); if (CU[6] > 0) return;
    PIN[0] = m.s; PIN[1] = m.road.one ? (m.road.hw >= 5 ? m.road.hw * 0.3 : 0) : m.road.hw * 0.48;   // on the right
    // (0.45.4, a TV profile: the surface lookup was half the traffic's time) only for cars that can be drawn (world.carSurfR: the
    // car draw distance + 40 m, set by main.js); beyond, the street's centre-line height: nobody sees it, and it is exact again
    // long before the car comes into view
    const ex = m.x - CU[1], ez = m.z - CU[2]; poseFlat = ex * ex + ez * ez > world.carSurfR * world.carSurfR;
    poseIn(m.road, m.dir); poseFlat = false;
    m.tx = POSE[0]; m.ty = POSE[1]; m.tz = POSE[2]; m.th = POSE[3];
    if (m.snap) { m.x = m.tx; m.z = m.tz; m.h = m.th; m.y = m.ty; m.snap = false; }
    // (0.45.6, owner: "some vehicles jump on the road") the road height can step by up to ~0.8 m where the nearest street changes
    // (two streets meeting at different heights): the car eases over it (a climb rate by its speed) instead of jumping in one
    // step; a big difference (placed again) is taken at once
    const dy = m.ty - m.y, dyMax = (1.5 + m.v * 0.3) * dt;
    m.y = dy > 3 || dy < -3 ? m.ty : m.y + (dy > dyMax ? dyMax : dy < -dyMax ? -dyMax : dy);
    // (0.45.6) and toward its lane no faster than it drives (+ a little): entering the next street its lane can be metres to one
    // side, and it leapt over in a few steps
    let sx = (m.tx - m.x) * k, sz = (m.tz - m.z) * k; const sl = sx * sx + sz * sz, sm = (m.v * 1.25 + 1) * dt;
    if (sl > sm * sm) { const f = sm / Math.sqrt(sl); sx *= f; sz *= f; }
    m.x += sx; m.z += sz;
    let dh = m.th - m.h; dh -= Math.round(dh / 6.283185) * 6.283185;
    const yr = (m.v / 4.5 + 0.2) * dt;                               // (0.16.8: a turning circle ~4.5 m: it turns as fast as its speed allows)
    m.h += Math.max(-yr, Math.min(yr, dh * k * 1.6));
    // a two-wheeler leans into its turns (the balance of its turn rate); for every car (multiplied by 0 but for two-wheelers)
    const l = -Math.atan(m.v * dh * k / Math.max(dt, 1e-3) / 9.81), bike = isBike(m.si) ? 1 : 0;
    m.lean += (Math.max(-0.6, Math.min(0.6, l)) - m.lean) * Math.min(1, dt * 5) * bike;
}
function nextAhead(m) { if (CU[4] < 30 && !m.nx && !m.dead) chooseNext(m); }
function streetEnd(m) {                              // at the end of its street: on into the next, or a dead end (CU[6] = 1: no pose this step)
    const r0 = m.road, dt = CU[0], ex = CU[1], ez = CU[2];
    if (m.dead && CU[4] < 3.5) {                                      // (0.16.8) a dead end: it waits at the end while he is near;
        m.s = m.dir > 0 ? Math.min(m.s, r0.len - 3) : Math.max(m.s, 3); m.v = 0; m.park += dt;   // out of his way it turns round unseen
        const d2 = (m.x - ex) * (m.x - ex) + (m.z - ez) * (m.z - ez);
        if (d2 > 170 * 170 || m.park > 45) { m.park = 0; m.dead = false; if (!r0.one && d2 > 170 * 170) { m.dir = -m.dir; m.snap = true; } else { CU[5] = 140; placeCar(m); } CU[6] = 1; }
    } else if ((m.dir > 0 && m.s > r0.len) || (m.dir < 0 && m.s < 0)) {
        const over = m.dir > 0 ? m.s - r0.len : -m.s;
        if (!nextRoad(m)) { m.s = m.dir > 0 ? r0.len : 0; m.dead = true; CU[6] = 1; return; }
        m.s += over * m.dir; m.park = 0;
    }
}

// a car on street r at distance s going way dir (+1 / -1), lane off the centre line (to its right): POSE = x, y, z, heading.
// (Written into one typed array, not into the caller's object: cars, police cars and probes are objects of different shapes,
// and storing numbers into many shapes from one place makes V8 box every number: garbage each frame.)
export const POSE = new Float32Array(4), PIN = new Float32Array(2);
export function poseAt(r, s, dir, lane) { PIN[0] = s; PIN[1] = lane; poseIn(r, dir); }
// the same with s and lane in PIN (the per-car path: numbers passed as arguments are boxed when the call is not inlined)
let poseFlat = false;                                   // (0.45.4: a traffic car far beyond where cars are drawn: the street's own height)
export function poseIn(r, dir) {
    const s = PIN[0], lane = PIN[1], p = r.p, n = p.length / 3;
    let acc = 0;
    for (let q = 1; q < n; q++) {
        const x0 = p[q * 3 - 3], z0 = p[q * 3 - 1], x1 = p[q * 3], z1 = p[q * 3 + 2];
        const l = Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0));
        if (acc + l >= s || q === n - 1) {
            const t = l > 0 ? Math.max(0, Math.min(1, (s - acc) / l)) : 0, dx = (x1 - x0) / (l || 1) * dir, dz = (z1 - z0) / (l || 1) * dir;
            POSE[0] = x0 + (x1 - x0) * t - dz * lane; POSE[2] = z0 + (z1 - z0) * t + dx * lane;
            POSE[1] = p[q * 3 - 2] + (p[q * 3 + 1] - p[q * 3 - 2]) * t; POSE[3] = Math.atan2(dx, dz);
            SIO[0] = POSE[0]; SIO[1] = POSE[2]; if (SURFG && !poseFlat && surfaceAt(SURFG, SIO)) POSE[1] = SIO[2];   // (on the surface it is drawn on: junctions, merges)
            return;
        }
        acc += l;
    }
}
// the drivable street nearest (x, z) within ~250 m and the distance along it: into out [s, distance], returns the road or null
const DRN = [];
export function driveRoadAt(x, z, out, comp) {                // (comp: only the streets of that connected part: src/sim/route.js, 0.13.1)
    const nn = roadsNearN(x, z, DRN), near = DRN;
    let best = null, bd = 1e18, bs = 0;
    for (let i = 0; i < nn; i++) {
        const r = near[i]; if (!r.conn || !r.len || (comp && r.comp !== comp)) continue;
        const p = r.p; let acc = 0;
        for (let q = 3; q < p.length; q += 3) {
            const ax = p[q - 3], az = p[q - 1], ex = p[q] - ax, ez = p[q + 2] - az, l2 = ex * ex + ez * ez, l = Math.sqrt(l2) || 1e-6;
            const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0, dx = ax + ex * t - x, dz = az + ez * t - z, d = dx * dx + dz * dz;
            if (d < bd) { bd = d; best = r; bs = acc + l * t; }
            acc += l;
        }
    }
    out[0] = bs; out[1] = Math.sqrt(bd);
    return best;
}
export function insideLot(x, z) {                   // in a building (the lots of the chunk there)?
    IBQ[0] = x; IBQ[1] = -1e9; IBQ[2] = z; return insideBuildingQ();    // (0.82.0: it asked only the spot's own chunk: half of every house on a chunk's border was open)
}

// ---------------------------------------------------------------- the tour: along Boulevard Pasteur from Place de France and back
function tourPath(A) {
    let segs = A.roads.filter(r => /pasteur/i.test(r.name)).map(r => { const q = []; for (let i = 0; i < r.p.length; i += 3) q.push([r.p[i], r.p[i + 1], r.p[i + 2]]); return q; });
    if (!segs.length && world.town) { let best = null; for (const r of A.roads) if (r.cls <= 2 && !r.lane && (!best || r.p.length > best.p.length)) best = r; if (best) segs = A.roads.filter(r => r.name && r.name === best.name).map(r => { const q = []; for (let i = 0; i < r.p.length; i += 3) q.push([r.p[i], r.p[i + 1], r.p[i + 2]]); return q; }); if (best && !segs.length) { const q = []; for (let i = 0; i < best.p.length; i += 3) q.push([best.p[i], best.p[i + 1], best.p[i + 2]]); segs = [q]; } }   // (0.58.0: a town's main street)
    if (!segs.length) return null;
    segs.sort((a, b) => b.length - a.length);
    let path = segs.shift();
    const close = (a, b) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[2] - b[2]) * (a[2] - b[2])) < 2;
    for (let grow = true; grow;) {
        grow = false;
        for (let k = 0; k < segs.length; k++) {
            const s = segs[k], h = path[0], e = path[path.length - 1];
            if (close(e, s[0])) path = path.concat(s.slice(1));
            else if (close(e, s[s.length - 1])) path = path.concat(s.slice(0, -1).reverse());
            else if (close(h, s[s.length - 1])) path = s.slice(0, -1).concat(path);
            else if (close(h, s[0])) path = s.slice(1).reverse().concat(path);
            else continue;
            segs.splice(k, 1); grow = true; break;
        }
    }
    if (path[0][0] > path[path.length - 1][0]) path.reverse();          // Place de France (west) first
    const sm = path.map((p, i) => { if (i === 0 || i === path.length - 1) return p; const a = path[i - 1], c = path[i + 1]; return [(a[0] + p[0] * 2 + c[0]) / 4, (a[1] + p[1] * 2 + c[1]) / 4, (a[2] + p[2] * 2 + c[2]) / 4]; });
    let len = 0; const cum = [0];
    for (let i = 1; i < sm.length; i++) { len += Math.sqrt((sm[i][0] - sm[i - 1][0]) * (sm[i][0] - sm[i - 1][0]) + (sm[i][2] - sm[i - 1][2]) * (sm[i][2] - sm[i - 1][2])); cum.push(len); }
    return { path: sm, cum, len };
}
export function tourAt(T, s, out) {          // position on the tour at distance s (ping-pong), smoothed
    const L = T.len, m = s % (2 * L), d = m < L ? m : 2 * L - m;
    let i = 1; while (i < T.cum.length - 1 && T.cum[i] < d) i++;
    const a = T.path[i - 1], b = T.path[i], t = (d - T.cum[i - 1]) / ((T.cum[i] - T.cum[i - 1]) || 1);
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t;
    out[3] = m < L ? 1 : -1;
}
// load the tiles around a place now (start-up): resolves when they are built
// (0.23.0, owner: "too long a loading screen") only the tiles within `near` m are waited for (about a quarter of those within
// the view distance); the rest stream in while he plays, the skyline standing in for them until then
export function nearReady(x, z, near) {
    const h = world.T * 0.5;
    for (let k = 0; k < TILES.length; k++) {
        const t = TILES[k]; if (t.st === 4) continue;
        const dx = Math.max(0, Math.abs(world.bx + (t.ti + 0.5) * world.T - x) - h), dz = Math.max(0, Math.abs(world.bz + (t.tj + 0.5) * world.T - z) - h);
        if (dx * dx + dz * dz < near * near) return false;
    }
    return true;
}
export async function preload(cx, cz, radius, near, progress = NOP) {
    let most = 1;
    for (let guard = 0; guard < 4000; guard++) {
        plan(cx, cz, radius);
        if (active) { if (stepTile(active, performance.now(), 50)) active = null; }
        else {
            let best = null; for (let k = 0; k < TILES.length; k++) { const t = TILES[k]; if (t.st === 2 && (!best || t.d < best.d)) best = t; }
            if (best) startTileSafe(best);                               // (0.47.0: a bad tile waits and is fetched again)
        }
        let left = 0; const h = world.T * 0.5;
        for (let k = 0; k < TILES.length; k++) { const t = TILES[k]; if (t.st !== 4 && Math.max(0, Math.abs(world.bx + (t.ti + 0.5) * world.T - cx) - h) ** 2 + Math.max(0, Math.abs(world.bz + (t.tj + 0.5) * world.T - cz) - h) ** 2 < near * near) left++; }
        if (left > most) most = left;
        progress(1 - left / most);
        if (!left) return;
        await new Promise(r => setTimeout(r, inFlight && !active ? 8 : 0));
    }
}

// is (x, y, z) inside a building (its lot, below its roof)? (the camera, people running or thrown: src/sim/player.js, people.js)
// (0.8.2) is a point inside a building (its lot, below its roof)? The chunks round it (a lot belongs to the chunk of its middle,
// so the 3 x 3 round the point), each lot's box first. The point comes in IBQ: called with numbers from a hot loop (the camera's
// probes, ~200 a frame) the arguments would be boxed each call; insideBuilding(x, y, z) for the rest.
export const IBQ = new Float64Array(3);
// (0.24.1, owner 2026-12-05: "NPCs can't be overlapped by cars or by anything") out of the lamp posts, signal poles, trunks and
// café tables: pushed off, and a little round (so someone walking straight at one gets past it). No allocation.
export function pushPosts(p, rad) {
    const gi = Math.floor((p.x - world.bx) / CH), gj = Math.floor((p.z - world.bz) / CH);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const ch = CHM.get((gi + di) * 4096 + gj + dj); if (!ch) continue;
        const q = ch.posts;
        for (let i = 0; i < q.length; i += 3) {
            const dx = p.x - q[i], dz = p.z - q[i + 1], r = rad + q[i + 2], d2 = dx * dx + dz * dz;
            if (d2 >= r * r) continue;
            const d = Math.sqrt(d2), nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, k = r - d;
            p.x += (nx - nz * 0.35) * k; p.z += (nz + nx * 0.35) * k;
        }
    }
}
// (0.24.0) a circle of radius rad at p pushed out of the buildings round it (the 3 x 3 chunks, each lot's box first): the
// street's people, many a step. No allocation.
export function pushLots(p, rad) {
    const gi = Math.floor((p.x - world.bx) / CH), gj = Math.floor((p.z - world.bz) / CH);
    for (let k = 0, m = 9 + WIDE.length; k < m; k++) {
        const ch = k < 9 ? CHM.get((gi + ((k / 3) | 0) - 1) * 4096 + gj + k % 3 - 1) : WIDE[k - 9]; if (!ch || p.x < ch.lx0 - rad || p.x > ch.lx1 + rad || p.z < ch.lz0 - rad || p.z > ch.lz1 + rad) continue;
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const L = lots[l];
            if (p.x < L.x0 - rad || p.x > L.x1 + rad || p.z < L.z0 - rad || p.z > L.z1 + rad) continue;
            const q = L.p, n = q.length;
            let inside = false, best = 1e9, nx = 0, nz = 0;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                const ax = q[j], az = q[j + 1], ex = q[i] - ax, ez = q[i + 1] - az, l2 = ex * ex + ez * ez || 1e-9;
                if ((q[i + 1] > p.z) !== (az > p.z) && p.x < (ax - q[i]) * (p.z - q[i + 1]) / (az - q[i + 1]) + q[i]) inside = !inside;
                const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / l2)), qx = ax + ex * t - p.x, qz = az + ez * t - p.z, d = Math.sqrt(qx * qx + qz * qz);
                if (d < best) { best = d; nx = qx / (d || 1); nz = qz / (d || 1); }
            }
            if (inside) { p.x += nx * (best + rad); p.z += nz * (best + rad); }
            else if (best < rad) { p.x -= nx * (rad - best); p.z -= nz * (rad - best); }
        }
    }
}
export function insideBuildingQ() {
    if (ship.on && shipIn(IBQ[0], IBQ[1], IBQ[2])) return true;
    const x = IBQ[0], y = IBQ[1], z = IBQ[2], gi = Math.floor((x - world.bx) / CH), gj = Math.floor((z - world.bz) / CH);
    for (let k = 0, m = 9 + WIDE.length; k < m; k++) {
        const ch = k < 9 ? CHM.get((gi + ((k / 3) | 0) - 1) * 4096 + gj + k % 3 - 1) : WIDE[k - 9]; if (!ch || x < ch.lx0 || x > ch.lx1 || z < ch.lz0 || z > ch.lz1) continue;
        const lots = ch.lots;
        for (let l = 0; l < lots.length; l++) {
            const L = lots[l];
            if (x < L.x0 || x > L.x1 || z < L.z0 || z > L.z1 || y > L.y + 5.3 + (L.n - 1) * 3.1) continue;   // outside its box, above its roof
            const q = L.p, n = q.length;
            let inside = false;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) inside = !inside;
            if (inside) return true;
        }
    }
    return false;
}
export function insideBuilding(x, y, z) { IBQ[0] = x; IBQ[1] = y; IBQ[2] = z; return insideBuildingQ(); }
