// (0.61.0, owner 2026-12-14: "make the whole village, not just the mosque ... the buildings are all one floor and very traditional
// homes") The real outline of every building in a town's map, from Microsoft's Global ML Building Footprints (traced from satellite
// pictures; ODbL 1.0, the licence of OpenStreetMap's data: https://github.com/microsoft/GlobalMLBuildingFootprints). OpenStreetMap
// has almost no buildings around Sidi Kacem (161 in the whole map, none in Douar Ouled Yahya); these have every house of its douars.
// Runs in GitHub Actions (the cloud container cannot reach the dataset): the dataset's list of files, the files of the map's box
// (zoom 9 tiles, gzipped lines of GeoJSON), the outlines whose middle is in the box.
// Out: data/osm/towns/<id>-buildings.json { license, date, box [s, w, n, e], b: [[lat, lon, lat, lon, ...], ...] } (lat / lon at
// 1e-6, the outline without its closing point).   node tools/footprints.mjs <id>
import fs from 'node:fs';
import zlib from 'node:zlib';
import { TOWNS, frameOf, boxOf } from './lib/towns.mjs';

const id = process.argv[2], T = TOWNS.find(q => q.id === id);
if (!T) { console.log('usage: node tools/footprints.mjs <' + TOWNS.map(q => q.id).join('|') + '>'); process.exit(1); }
const F = frameOf(T), [x0, z0, x1, z1] = boxOf(T);
const [s, w] = F.toLL(x0, z1), [n, e] = F.toLL(x1, z0);
const UA = { 'User-Agent': 'tanger-city-build/1.0 (open-source game; building outlines)' };
async function get(url) {
    for (let i = 0; i < 4; i++) {
        try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(300000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); console.log(url, r.status); }
        catch (x) { console.log(url, x.message); }
        await new Promise(r => setTimeout(r, 5000 * (i + 1)));
    }
    throw new Error('could not get ' + url);
}
// the zoom-9 tiles (Bing quadkeys) over the box
function quadkey(lat, lon, z) {
    const sl = Math.sin(lat * Math.PI / 180), N = 1 << z;
    const tx = Math.floor((lon + 180) / 360 * N), ty = Math.floor((0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * N);
    let q = ''; for (let i = z; i > 0; i--) { const m = 1 << (i - 1); q += ((tx & m) ? 1 : 0) + ((ty & m) ? 2 : 0); }
    return q;
}
const keys = new Set();
for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) keys.add(quadkey(s + (n - s) * a / 8, w + (e - w) * b / 8, 9));
const list = (await get('https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv')).toString().split('\n');
const rows = list.map(l => l.split(',')).filter(r => keys.has(r[1]));
console.log('quadkeys', [...keys].join(' '), 'files', rows.map(r => r[0] + ' ' + r[1] + ' ' + r[3]).join(' | '));
const out = { license: 'Building outlines: Microsoft Global ML Building Footprints, ODbL 1.0', date: new Date().toISOString().slice(0, 10), box: [s, w, n, e], b: [] };
for (const r of rows) {
    const text = zlib.gunzipSync(await get(r[2])).toString();
    let kept = 0;
    for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        let f; try { f = JSON.parse(line); } catch { continue; }
        const g = f.geometry || f, ring = g.type === 'Polygon' ? g.coordinates[0] : null;
        if (!ring || ring.length < 4) continue;
        let la = 0, lo = 0; for (let i = 0; i < ring.length - 1; i++) { lo += ring[i][0]; la += ring[i][1]; } la /= ring.length - 1; lo /= ring.length - 1;
        if (la < s || la > n || lo < w || lo > e) continue;
        const p = []; for (let i = 0; i < ring.length - 1; i++) p.push(+ring[i][1].toFixed(6), +ring[i][0].toFixed(6));
        out.b.push(p); kept++;
    }
    console.log(r[1], 'outlines in the box', kept);
}
fs.writeFileSync(`data/osm/towns/${id}-buildings.json`, JSON.stringify(out));
console.log(id, 'building outlines', out.b.length);
