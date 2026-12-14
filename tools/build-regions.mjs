// (0.58.0) assets/towns/regions.json: where Tangier and each town beyond it are on the Earth (their frames), their fuel stations
// and bus station (src/sim/region.js stopsOf), and between them the main roads and the highway's rest areas (the full map's
// region view, src/ui/bigmap.js). From data/osm/towns/corridor.json (tools/osm-towns.mjs). (c) OpenStreetMap contributors, ODbL 1.0
//   node tools/build-regions.mjs
import fs from 'fs';
import { TOWNS, TANGER, CORRIDOR, frameOf } from './lib/towns.mjs';
import { ORIGIN, toXY } from './lib/city-common.mjs';

const C = JSON.parse(fs.readFileSync('data/osm/towns/corridor.json', 'utf8'));
const CITY = JSON.parse(fs.readFileSync('assets/city/index.json', 'utf8'));
const r5 = (v) => Math.round(v * 1e5) / 1e5, r1 = (v) => Math.round(v * 10) / 10;
const R = 6371008.8, LAT0 = 35.765, LON0 = -5.84;
const names = (T) => ({ en: T.en, fr: T.fr, es: T.es, ar: T.ar });

// every map: its frame, a box (game metres) and a test of a point (lat, lon) inside it
const maps = [];
{
    const [bx, bz, NX, NZ] = CITY.box, T = CITY.T;
    const xz = (lat, lon) => { const p = toXY(lat, lon); return [p[0] - ORIGIN[0], p[1] - ORIGIN[1]]; };
    maps.push({ id: 'tanger', T: TANGER, xz, box: [bx, bz, bx + NX * T, bz + NZ * T], c: [LAT0, LON0],
        kx: R * Math.cos(LAT0 * Math.PI / 180) * Math.PI / 180, kz: R * Math.PI / 180, ox: ORIGIN[0], oz: ORIGIN[1], ll: [35.7720, -5.8100] });
}
for (const T of TOWNS) {
    const F = frameOf(T), dir = 'assets/towns/' + T.id + '/';
    if (!fs.existsSync(dir + 'index.json')) { console.log('skip', T.id, '(no map yet: tools/build-town.mjs)'); continue; }
    maps.push({ id: T.id, T, xz: F.toXZ, box: [-T.half[0], -T.half[1], T.half[0], T.half[1]], c: T.c, kx: F.KX, kz: F.KZ, ox: 0, oz: 0, ll: T.c });
}
const inBox = (M, p, m = 0) => p[0] > M.box[0] + m && p[0] < M.box[2] - m && p[1] > M.box[1] + m && p[1] < M.box[3] - m;

const out = { license: 'ODbL 1.0, (c) OpenStreetMap contributors', date: C.date, bbox: CORRIDOR, tanger: null, towns: [], roads: [], rest: [] };
const used = new Set();
for (const M of maps) {
    const fuel = [], buses = [];
    for (const s of C.stops) {
        const p = M.xz(s.p[0], s.p[1]); if (!inBox(M, p, 60)) continue;
        if (s.k === 'a:fuel') { fuel.push([r1(p[0]), r1(p[1]), s.n || s.br || '', s.nar || '']); used.add(s.id); }
        else if (s.k === 'a:bus_station' && !/taxi/i.test(s.n + s.nar + s.br)) buses.push({ s, p, d: Math.hypot(p[0], p[1]) });   // (not a grand-taxi rank)
    }
    // the coaches' station: a "gare routière" / CTM by name first, then the one nearest the centre; none (a village): by the
    // main street at the centre, where the coach stops
    buses.sort((a, b) => (/routi|gare|ctm|محطة/i.test(b.s.n + b.s.nar) - /routi|gare|ctm|محطة/i.test(a.s.n + a.s.nar)) || a.d - b.d);
    const B = buses[0];
    const bus = B ? [r1(B.p[0]), r1(B.p[1]), B.s.n || 'Gare routière', B.s.nar || 'المحطة الطرقية'] : [0, 0, 'Arrêt des cars', 'موقف الحافلات'];
    fuel.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    const o = { id: M.id, c: M.c.map(r5), kx: Math.round(M.kx * 1000) / 1000, kz: Math.round(M.kz * 1000) / 1000, ox: M.ox, oz: M.oz, ll: M.ll.map(r5), n: names(M.T), fuel: fuel.slice(0, 24), bus };
    if (M.id === 'tanger') out.tanger = o; else out.towns.push(o);
    console.log(M.id + ': ' + o.fuel.length + ' fuel stations, bus station ' + (B ? (B.s.n || B.s.id) : 'none in OpenStreetMap (centre)'));
}
// the main roads between: motorways, trunk and primary roads, simplified to about 80 m
function simplify(g, tol) {
    const n = g.length / 2; if (n < 3) return g;
    const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
    const kx = Math.cos(g[0] * Math.PI / 180) * 111320, kz = 110540;
    const st = [[0, n - 1]];
    while (st.length) {
        const [a, b] = st.pop(); let md = 0, mi = -1;
        const ax = g[a * 2 + 1] * kx, az = g[a * 2] * kz, bx = g[b * 2 + 1] * kx, bz = g[b * 2] * kz, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
        for (let i = a + 1; i < b; i++) { const d = Math.abs((g[i * 2 + 1] * kx - ax) * dz - (g[i * 2] * kz - az) * dx) / l; if (d > md) { md = d; mi = i; } }
        if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(r5(g[i * 2]), r5(g[i * 2 + 1])); return o;
}
for (const w of C.main) if (/^(motorway|trunk|primary)$/.test(w.h)) out.roads.push(simplify(w.g, 80));
// the highway's rest areas and service stations (and the fuel stations along the roads, outside the towns)
for (const s of C.stops) {
    if (used.has(s.id)) continue;
    const inTown = maps.some(M => inBox(M, M.xz(s.p[0], s.p[1])));
    if (s.k === 'hw:rest_area' || s.k === 'hw:services' || (s.k === 'a:fuel' && !inTown)) out.rest.push([r5(s.p[0]), r5(s.p[1]), s.n || s.br || '', s.nar || '', s.k === 'a:fuel' ? 0 : 1]);
}
fs.writeFileSync('assets/towns/regions.json', JSON.stringify(out));
console.log('regions.json: ' + (out.towns.length + 1) + ' maps, ' + out.roads.length + ' roads, ' + out.rest.length + ' rest areas and fuel stations on the roads, ' + Math.round(fs.statSync('assets/towns/regions.json').size / 1024) + ' KB');
