// (step 8 of docs/XBOX_TV_PLAN.md) What the open sources hold for each popular place of Tangier, against what the game draws there today:
//   node tools/tangier-gaps.mjs [out.json]   -> a table (markdown) on the screen, and the numbers + points for the map of the gaps
// Reads data/osm/tangier-buildings.json.gz, tangier-places.json.gz, data/photos/tangier.json.gz (tools/tangier-data.mjs) and assets/city/.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { toXY, ORIGIN } from './lib/city-common.mjs';
import { PLACES8 } from './lib/tangier-places.mjs';

const rd = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const M = fs.existsSync('data/osm/tangier-footprints.json.gz') ? rd('data/osm/tangier-footprints.json.gz') : { ms: [] }, B = rd('data/osm/tangier-buildings.json.gz'), P = rd('data/osm/tangier-places.json.gz'), F = rd('data/photos/tangier.json.gz');
const I = JSON.parse(fs.readFileSync('assets/city/index.json', 'utf8')), game = (la, lo) => { const p = toXY(la, lo); return [p[0] - ORIGIN[0], p[1] - ORIGIN[1]]; };
const area = g => { let a = 0; for (let i = 0, j = g.length - 1; i < g.length; j = i++) a += g[j][0] * g[i][1] - g[i][0] * g[j][1]; return Math.abs(a / 2); };
const shape = g => { const p = []; for (let i = 0; i < g.length; i += 2) p.push(game(g[i], g[i + 1])); let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return { p, x: x / p.length, z: z / p.length, a: area(p) }; };
const osm = B.osm.map(b => ({ ...shape(b.g), t: b.t, id: b.id })), ms = M.ms.map(b => ({ ...shape(b.g), h: b.h || 0 }));
const pins = P.places.map(p => { const q = game(p.g[0], p.g[1]); return { x: q[0], z: q[1], t: p.t }; }), ph = F.photos.map(p => { const q = game(p.la, p.lo); return { x: q[0], z: q[1], s: p.s, n: p.n || '', d: p.d || '', x2: p.x || '' }; });
// what the game draws: the lots of its tiles
const lots = [];
for (const [ti, tj] of I.tiles) {
    const b = zlib.gunzipSync(fs.readFileSync(`assets/city/t/${ti}_${tj}.bin`)); let o = 8; const cx = b.readFloatLE(o), cz = b.readFloatLE(o + 4); o += 8;
    for (let n = b.readUInt8(o++); n > 0; n--) { o++; const nv = b.readUInt32LE(o), ni = b.readUInt32LE(o + 4); o += 8 + nv * 6 + ni * 2; }
    o += 4 + b.readUInt32LE(o) * 12; let n = b.readUInt32LE(o); o += 4;
    for (; n > 0; n--) { const c = b.readUInt8(o), f = b.readUInt8(o + 1); o += 2; const p = []; for (let i = 0; i < c; i++, o += 4) p.push([cx + b.readInt16LE(o) / 100, cz + b.readInt16LE(o + 2) / 100]); o += f * 3; const fl = b.readUInt8(o); o += 12; let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } lots.push({ p, x: x / c, z: z / c, a: area(p), fl }); }
}
console.log('whole map: OpenStreetMap', osm.length, 'Microsoft', ms.length, 'photos', ph.length, 'game buildings', lots.length);
const inside = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
// the share of the ground (2 m steps) under a roof, and how much of it two sources agree on
function cover(L, c, r) { const near = L.filter(q => Math.hypot(q.x - c[0], q.z - c[1]) < r + 80).map(q => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const v of q.p) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[1]); z1 = Math.max(z1, v[1]); } return { p: q.p, x0, z0, x1, z1 }; });
    const S = Math.ceil(r / 2) * 2 + 1, m = new Uint8Array(S * S); for (const q of near) for (let i = Math.max(0, Math.floor((q.x0 - c[0] + r) / 2)); i < S && c[0] - r + i * 2 <= q.x1; i++) for (let j = Math.max(0, Math.floor((q.z0 - c[1] + r) / 2)); j < S && c[1] - r + j * 2 <= q.z1; j++) if (!m[j * S + i] && inside(q.p, c[0] - r + i * 2, c[1] - r + j * 2)) m[j * S + i] = 1; return [m, S]; }
const rows = [];
for (const g of PLACES8) for (const q of g.places) {
    const c = game(q.at[0], q.at[1]), r = q.r, D = v => Math.hypot(v.x - c[0], v.z - c[1]) < r, land = I.land.some(l => c[0] > l[0] && c[0] < l[2] && c[1] > l[1] && c[1] < l[3]);
    const o = osm.filter(D), m = ms.filter(D), l = lots.filter(D), f = ph.filter(D), [A, S] = cover(osm, c, r), [M] = cover(ms, c, r), [G] = cover(lots, c, r);
    let n = 0, a = 0, b = 0, u = 0, both = 0, gm = 0, gb = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (Math.hypot(i * 2 - r, j * 2 - r) < r) { const k = j * S + i, real = A[k] | M[k]; n++; a += A[k]; b += M[k]; u += real; both += A[k] & M[k]; gm += G[k]; gb += G[k] & real; }
    rows.push({ g: g.name, n: q.name, x: Math.round(c[0]), z: Math.round(c[1]), r, land, osm: o.length, fl: o.filter(v => v.t['building:levels']).length, ms: m.length, lots: l.length, pO: a / n, pM: b / n, pR: u / n, pG: gm / n, agree: gm ? gb / Math.max(1, gm + u - gb) : 0,
        photos: f.filter(v => v.s === 'c').length, recent: f.filter(v => /20(1[5-9]|2\d)/.test(v.d)).length, mly: f.filter(v => v.s === 'm').length, names: pins.filter(D).filter(v => v.t.name && (v.t.amenity || v.t.tourism || v.t.shop || v.t.historic)).length });
}
const pc = v => Math.round(v * 100) + ' %';
console.log('| Place | In the game\'s map | Real outlines (OSM / Microsoft) | With floors | Ground built: real / game | Same ground | Commons photos (since 2015) | Named places |\n|---|---|---|---|---|---|---|---|');
let last = ''; for (const r of rows) { if (r.g !== last) { console.log(`| **${r.g}** | | | | | | | |`); last = r.g; } console.log(`| ${r.n} | ${r.land ? 'yes' : '**no**'} | ${r.osm} / ${r.ms} | ${r.fl} | ${pc(r.pR)} / ${pc(r.pG)} | ${pc(r.agree)} | ${r.photos} (${r.recent}) | ${r.names} |`); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ rows, land: I.land, photos: ph.map(p => [Math.round(p.x), Math.round(p.z), p.s]), osm: osm.map(b => [Math.round(b.x), Math.round(b.z), Math.round(b.a), b.t['building:levels'] ? 1 : 0]), ms: ms.map(b => [Math.round(b.x), Math.round(b.z), Math.round(b.a)]) }));
