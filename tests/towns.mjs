// (0.58.0) The towns beyond Tangier, logic and data only (no browser): assets/towns/regions.json (tools/build-regions.mjs) and
// every town's map (tools/build-town.mjs) as src/sim/region.js and src/world/world.js read them.   node tests/towns.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TOWNS } from '../tools/lib/towns.mjs';
import { readPack } from '../tools/lib/pack.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import(pathToFileURL(path.join(ROOT, 'src/sim/region.js')).href);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
R.region.data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/towns/regions.json'), 'utf8'));
const D = R.region.data, ids = ['tanger'].concat(D.towns.map(q => q.id));
ok(/OpenStreetMap/.test(D.license), 'regions.json carries the ODbL credit');
ok(D.towns.length === TOWNS.length, 'every town is in regions.json (' + D.towns.length + ' of ' + TOWNS.length + ')');
// Tangier's frame: its old origin (35.765, -5.84) is game (-2560, 1740), as tools/lib/city-common.mjs toXY - ORIGIN
const T = R.regionOf('tanger'), o = R.xzOf(T, 35.765, -5.84);
ok(Math.abs(o[0] + 2560) < 0.5 && Math.abs(o[1] - 1740) < 0.5, 'Tangier frame: (35.765, -5.84) -> ' + o.map(v => v.toFixed(1)));
for (const id of ids) {
    const M = R.regionOf(id), ll = R.llOf(M, 123, -456), back = R.xzOf(M, ll[0], ll[1]);
    ok(Math.hypot(back[0] - 123, back[1] + 456) < 0.01, id + ': metres -> lat/lon -> metres');
    const S = R.stopsOf(id), bus = S.filter(s => s.kind === 'bus');
    ok(bus.length === 1 && bus[0].go.length === ids.length - 1, id + ': one bus station, coaches to the ' + (ids.length - 1) + ' others');
    ok(S.every(s => s.name && s.name.big && isFinite(s.x) && isFinite(s.z)), id + ': ' + S.filter(s => s.kind === 'fuel').length + ' fuel stations, every stop placed');
    if (id === 'tanger') continue;
    const dir = path.join(ROOT, 'assets/towns', id), I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
    ok(I.town && I.town.id === id && I.west === 0 && I.land.length === 1, id + ': index.json says which town it is');
    const [bx, bz, nx, nz] = I.box;
    ok(bus[0].x > bx && bus[0].x < bx + nx * I.T && bus[0].z > bz && bus[0].z < bz + nz * I.T, id + ': its bus station is inside its map');
    // (0.71.0) in packs of I.pack x I.pack tiles (tools/lib/pack.mjs), each tile as it was (gzipped, its size in the index)
    const PK = new Map(), tileOf = (i, j) => { const f = path.join(dir, 'p', Math.floor(i / I.pack) + '_' + Math.floor(j / I.pack) + '.bin'); if (!PK.has(f)) PK.set(f, fs.existsSync(f) ? readPack(fs.readFileSync(f)) : new Map()); return PK.get(f).get(i + '_' + j); };
    ok(I.pack > 0 && I.tiles.every(([i, j, n]) => { const b = tileOf(i, j); return b && b.length === n && b[0] === 0x1f && b[1] === 0x8b; }), id + ': all ' + I.tiles.length + ' tiles there, in ' + PK.size + ' packs');
    ok(!fs.existsSync(path.join(dir, 't')), id + ': no loose tiles (t/)');
    const rb = zlib.gunzipSync(fs.readFileSync(path.join(dir, 'roads.bin')));
    ok(rb.readUInt32LE(0) === 0x32524B53 && rb.readUInt32LE(4) > 0, id + ': roads.bin SKR2, ' + rb.readUInt32LE(4) + ' streets');
    for (const f of ['far.bin', 'terrain.bin']) ok(fs.existsSync(path.join(dir, f)), id + ': ' + f);
}
// tickets and the time on the road
const km = R.kmTo('tanger', 'sidikacem'), f = R.fare('tanger', 'sidikacem'), mn = R.rideMinutes('tanger', 'sidikacem');
ok(km > 170 && km < 260, 'Tangier - Sidi Kacem by road ~' + km + ' km');
ok(f >= 60 && f <= 120 && f % 5 === 0, 'its ticket ' + f + ' DH');
ok(mn > 150 && mn < 260, 'its ride ' + mn + ' min');
ok(ids.every(a => ids.every(b => a === b || R.fare(a, b) >= 20)), 'every ticket 20 DH at least');
ok(D.roads.length > 10 && D.roads.every(g => g.length >= 4 && g.length % 2 === 0), D.roads.length + ' main roads between the towns');
ok(D.rest.every(r => r.length === 5 && isFinite(r[0]) && isFinite(r[1])), D.rest.length + ' rest areas and road-side fuel stations');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
