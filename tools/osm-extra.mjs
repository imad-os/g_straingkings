// Runs in GitHub Actions (the cloud container cannot reach Overpass): the OpenStreetMap layers the road extract
// (data/osm/roads.json, copied once from g_taxi) does not have -> data/osm/extra.json:
//   lanes  : footways, pedestrian streets, steps and paths (the medina's lanes), service roads
//   areas  : parks, gardens, squares, cemeteries, pitches, beaches, woods, the port, places of worship
//   coast  : the coastline (fresh), piers and breakwaters
// Data (c) OpenStreetMap contributors, ODbL 1.0. Workflow: .github/workflows/osm.yml (on a change of this file).
import fs from 'node:fs';

const bbox = JSON.parse(fs.readFileSync('data/osm/roads.json', 'utf8')).bbox;
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(q) {
    let last;
    for (let round = 0; round < 3; round++) for (const url of MIRRORS) {
        try {
            const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'strait-kings-build/1.0' } });
            if (!r.ok) throw new Error(url + ' ' + r.status);
            return await r.json();
        } catch (e) { last = e; console.log('retry', e.message); await new Promise(r => setTimeout(r, 8000)); }
    }
    throw last;
}
const r5 = v => Math.round(v * 1e5) / 1e5;
const [s, w, n, e] = bbox, bb = `(${s},${w},${n},${e})`;
const geom = el => { const g = []; for (const p of el.geometry || []) if (p) g.push(r5(p.lat), r5(p.lon)); return g; };

const lanes = [], areas = [], coast = [];
const L = await overpass(`[out:json][timeout:240];(
  way["highway"~"^(footway|pedestrian|steps|path|service|track|cycleway)$"]${bb};
);out tags geom;`);
for (const el of L.elements) {
    const t = el.tags || {}, g = geom(el);
    if (g.length < 4 || t.area === 'yes' && t.highway !== 'pedestrian') continue;
    if (t.access === 'private' && t.highway === 'service') continue;
    lanes.push({ id: el.id, h: t.highway, n: t['name:fr'] || t.name || '', nar: t['name:ar'] || '', s: t.service || '',
        a: t.area === 'yes' ? 1 : 0, br: t.bridge && t.bridge !== 'no' ? 1 : 0, tu: t.tunnel && t.tunnel !== 'no' ? 1 : 0,
        su: t.surface || '', g });
}
console.log(lanes.length, 'lanes');

const A = await overpass(`[out:json][timeout:240];(
  way["leisure"~"^(park|garden|pitch|stadium|playground|marina)$"]${bb};
  way["landuse"~"^(grass|cemetery|forest|recreation_ground|industrial|port|railway|construction|meadow)$"]${bb};
  way["place"="square"]${bb}; way["highway"="pedestrian"]["area"="yes"]${bb};
  way["natural"~"^(beach|wood|scrub|sand|cliff|water)$"]${bb};
  way["amenity"~"^(place_of_worship|grave_yard|school|hospital|marketplace|parking)$"]${bb};
  node["amenity"="place_of_worship"]${bb};
  relation["leisure"~"^(park|garden)$"]${bb}; relation["landuse"~"^(cemetery|industrial|port)$"]${bb};
);out tags geom;`);
for (const el of A.elements) {
    const t = el.tags || {};
    const k = t.amenity === 'place_of_worship' ? 'worship:' + (t.religion || '') : t.leisure ? t.leisure : t.landuse ? t.landuse
        : t.place === 'square' ? 'square' : t.highway === 'pedestrian' ? 'square' : t.natural ? t.natural : t.amenity || '';
    const base = { id: el.id, k, n: t['name:fr'] || t.name || '', nar: t['name:ar'] || '' };
    if (el.type === 'node') { areas.push({ ...base, p: [r5(el.lat), r5(el.lon)] }); continue; }
    if (el.type === 'relation') {
        for (const m of el.members || []) if (m.type === 'way' && m.geometry) {
            const g = geom(m); if (g.length >= 6) areas.push({ ...base, r: m.role || 'outer', g });
        }
        continue;
    }
    const g = geom(el); if (g.length >= 6) areas.push({ ...base, g });
}
console.log(areas.length, 'areas');

const C = await overpass(`[out:json][timeout:240];(
  way["natural"="coastline"]${bb}; way["man_made"~"^(pier|breakwater|groyne|quay)$"]${bb};
);out tags geom;`);
for (const el of C.elements) {
    const t = el.tags || {}, g = geom(el);
    if (g.length >= 4) coast.push({ id: el.id, k: t.natural === 'coastline' ? 'coastline' : t.man_made, a: t.area === 'yes' ? 1 : 0, g });
}
console.log(coast.length, 'coast ways');

fs.writeFileSync('data/osm/extra.json', JSON.stringify({ bbox, license: 'ODbL 1.0, (c) OpenStreetMap contributors',
    date: new Date().toISOString().slice(0, 10), lanes, areas, coast }));
