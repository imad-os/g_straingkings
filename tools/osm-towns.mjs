// Runs in GitHub Actions (the cloud container cannot reach Overpass or the terrain tiles): what the towns beyond Tangier need
// (tools/lib/towns.mjs), per town, into data/osm/towns/<id>.json:
//   place   : the town's own place node (its centre in OpenStreetMap), if found
//   roads   : every street and track (highway=*) with its name, class, lanes, one-way, bridge / tunnel, geometry
//   areas   : parks, fields, woods, water, cemeteries, squares, markets, places of worship (outlines or points)
//   coast   : the coastline (Asilah, Larache)
//   blds    : the buildings (outline, kind, levels)
//   pois    : fuel stations, bus stations, train stations, cafés, shops, mosques, schools ... (a point each)
// and its ground (data/osm/towns/<id>-ground.bin: f32 x0, z0, cell, nx, nz in the town's frame, then int16 decimetres,
// AWS Terrain Tiles, terrarium zoom 14: Mapzen, USGS, SRTM, open data). Then data/osm/towns/corridor.json: the main roads
// (motorway .. secondary) and the rest areas and fuel stations between Tangier and Sidi Kacem, and Tangier's own fuel and bus
// stations. Data (c) OpenStreetMap contributors, ODbL 1.0. Workflow: .github/workflows/osm-towns.yml (on a change of this file
// or of tools/lib/towns.mjs).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { TOWNS, CORRIDOR, frameOf, boxOf } from './lib/towns.mjs';

const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(q) {
    let last;
    // busy servers answer 429 / 502 / 504 for minutes at a time: wait longer each round (about 25 minutes in all)
    for (let round = 0; round < 6; round++) for (const url of MIRRORS) {
        try {
            const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(420000),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'tanger-city-build/1.0' } });
            if (!r.ok) throw new Error(url + ' ' + r.status);
            const j = await r.json();
            if (j.remark && /runtime error|timed out/i.test(j.remark)) throw new Error(url + ' ' + j.remark);
            return j;
        } catch (e) { last = e; console.log('retry', e.message); await new Promise(r => setTimeout(r, 10000 + round * 15000)); }
    }
    throw last;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const r6 = v => Math.round(v * 1e6) / 1e6;
const geom = el => { const g = []; for (const p of el.geometry || []) if (p) g.push(r6(p.lat), r6(p.lon)); return g; };
const nm = t => t['name:fr'] || t.name || t['name:en'] || '';
const nar = t => t['name:ar'] || (/[؀-ۿ]/.test(t.name || '') ? t.name : '');
const pt = el => el.type === 'node' ? [r6(el.lat), r6(el.lon)] : el.center ? [r6(el.center.lat), r6(el.center.lon)] : null;
const yes = v => !!v && v !== 'no';

// ---- the ground: terrarium tiles (zoom 14), bilinear in their pixels
const Z = 14, tiles = new Map();
function unfilter(raw, w, h, bpp) {
    const out = Buffer.alloc(w * h * bpp), stride = w * bpp;
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[dst + x - bpp] : 0, b = y ? out[dst - stride + x] : 0, c = y && x >= bpp ? out[dst - stride + x - bpp] : 0;
            let v = raw[src + x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
            out[dst + x] = v & 255;
        }
    }
    return out;
}
function decodePng(buf) {
    let p = 8, w = 0, h = 0, ct = 0; const idat = [];
    while (p < buf.length) {
        const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
        if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
        else if (type === 'IDAT') idat.push(d);
        p += 12 + len;
    }
    const bpp = ct === 6 ? 4 : 3;
    return { w, h, bpp, px: unfilter(zlib.inflateSync(Buffer.concat(idat)), w, h, bpp) };
}
async function tile(tx, ty) {
    const k = tx + '_' + ty;
    if (!tiles.has(k)) {
        let r;
        for (let i = 0; i < 4; i++) { r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`, { signal: AbortSignal.timeout(60000) }).catch(() => ({ ok: false })); if (r.ok) break; await sleep(3000); }
        if (!r.ok) throw new Error('terrain ' + k + ' ' + r.status);
        tiles.set(k, decodePng(Buffer.from(await r.arrayBuffer())));
    }
    return tiles.get(k);
}
async function heightAt(lat, lon) {
    const n = 2 ** Z, fx = (lon + 180) / 360 * n * 256;
    const s = Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), fy = (1 - s / Math.PI) / 2 * n * 256;
    const px = Math.floor(fx - 0.5), py = Math.floor(fy - 0.5), ax = fx - 0.5 - px, ay = fy - 0.5 - py;
    const v = async (X, Y) => { const T = await tile(Math.floor(X / 256), Math.floor(Y / 256)), i = ((Y & 255) * 256 + (X & 255)) * T.bpp;
        return T.px[i] * 256 + T.px[i + 1] + T.px[i + 2] / 256 - 32768; };
    return ((await v(px, py)) * (1 - ax) + (await v(px + 1, py)) * ax) * (1 - ay) + ((await v(px, py + 1)) * (1 - ax) + (await v(px + 1, py + 1)) * ax) * ay;
}

// (0.60.0) node tools/osm-towns.mjs --fresh <id>: prints 1 when that town's files are there and fetched for its land as it is
// now in tools/lib/towns.mjs (the workflow fetches it again when its box changed)
if (process.argv[2] === '--fresh') {
    const T = TOWNS.find(q => q.id === process.argv[3]), f = `data/osm/towns/${process.argv[3]}.json`;
    let ok = !!T && fs.existsSync(f) && fs.existsSync(`data/osm/towns/${process.argv[3]}-ground.bin`);
    if (ok) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); ok = JSON.stringify(j.box || [-T.half[0], -T.half[1], T.half[0], T.half[1]]) === JSON.stringify(boxOf(T)); }
    console.log(ok ? 1 : 0); process.exit(0);
}
fs.mkdirSync('data/osm/towns', { recursive: true });
const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const report = [], failed = [];
// a town already fetched (its files committed by an earlier run) is kept, unless named in the run's input: a run that fails
// half way keeps what it got, and the next run fetches only the rest. Sidi Kacem and the douar first.
const order = [...TOWNS].sort((a, b) => (b.id === 'sidikacem') - (a.id === 'sidikacem'));
for (const T of order) {
    if (only && !only.has(T.id)) continue;
    const have = fs.existsSync(`data/osm/towns/${T.id}.json`) && fs.existsSync(`data/osm/towns/${T.id}-ground.bin`);
    if (have && !only) { report.push(T.id + ': kept from an earlier run'); continue; }
    try { await town(T); } catch (e) { console.log('FAILED', T.id, e.message); failed.push(T.id); report.push(T.id + ': failed (' + e.message + ')'); }
}
async function town(T) {
    // its centre: OpenStreetMap's place node of that name near our guess (the douar: the mosque the owner gave)
    let c = T.c, place = null;
    if (T.place && !T.fixed) {
        const P = await overpass(`[out:json][timeout:60];node["place"~"^(city|town|village)$"](around:8000,${T.c[0]},${T.c[1]});out tags;`);
        let best = 1e9;
        for (const el of P.elements) {
            const t = el.tags || {}, names = [t.name, t['name:fr'], t['name:en'], t['name:ar']].filter(Boolean).join('|').toLowerCase();
            const want = T.place.toLowerCase().replace(/ /g, '').slice(0, 8);
            const d = Math.hypot((el.lat - T.c[0]) * 111, (el.lon - T.c[1]) * 90);
            if (names.replace(/[ \-]/g, '').indexOf(want) >= 0 && d < best) { best = d; place = { id: el.id, n: nm(t), nar: nar(t), p: [r6(el.lat), r6(el.lon)], k: t.place, pop: t.population || '' }; }
        }
        if (place) c = place.p;
        await sleep(3000);
    }
    const F = frameOf({ c }), [bx0, bz0, bx1, bz1] = boxOf(T), M = 600;       // fetch a little beyond the land
    const [s, w] = F.toLL(bx0 - M, bz1 + M), [n, e] = F.toLL(bx1 + M, bz0 - M);
    const bb = `(${r6(s)},${r6(w)},${r6(n)},${r6(e)})`;
    console.log('==', T.id, 'centre', c, place ? 'from place ' + place.n : '(ours)', bb);

    const roads = [];
    const Rq = await overpass(`[out:json][timeout:300];way["highway"]${bb};out tags geom;`);
    for (const el of Rq.elements) {
        const t = el.tags || {}, g = geom(el);
        if (g.length < 4) continue;
        if (/^(proposed|construction|abandoned|razed|platform|bus_stop|corridor|elevator)$/.test(t.highway)) continue;
        roads.push({ id: el.id, h: t.highway, n: nm(t), nar: nar(t), ref: t.ref || '', l: +t.lanes || 0, o: t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : 0,
            j: t.junction || '', br: yes(t.bridge) ? 1 : 0, tu: yes(t.tunnel) ? 1 : 0, su: t.surface || '', s: t.service || '', a: t.area === 'yes' ? 1 : 0, g });
    }
    await sleep(4000);
    const areas = [], coast = [];
    const Aq = await overpass(`[out:json][timeout:300];(
      way["leisure"~"^(park|garden|pitch|stadium|playground|sports_centre|track)$"]${bb};
      way["landuse"~"^(grass|cemetery|forest|recreation_ground|industrial|railway|construction|meadow|farmland|orchard|residential|commercial|retail|religious|military|brownfield|greenfield|village_green|allotments|plant_nursery|farmyard|port)$"]${bb};
      way["place"="square"]${bb}; way["highway"="pedestrian"]["area"="yes"]${bb};
      way["natural"~"^(beach|wood|scrub|sand|cliff|water|wetland|grassland|heath|bare_rock)$"]${bb};
      way["waterway"~"^(river|riverbank|canal|stream|drain|ditch)$"]${bb};
      way["amenity"~"^(place_of_worship|grave_yard|school|college|university|hospital|marketplace|parking|bus_station|fuel|police|townhall|clinic)$"]${bb};
      way["railway"~"^(rail|station|platform)$"]${bb};
      relation["leisure"~"^(park|garden)$"]${bb}; relation["landuse"]${bb}; relation["natural"="water"]${bb}; relation["waterway"="riverbank"]${bb};
    );out tags geom;`);
    for (const el of Aq.elements) {
        const t = el.tags || {};
        const k = t.amenity === 'place_of_worship' ? 'worship:' + (t.religion || '') : t.railway ? 'rail:' + t.railway : t.waterway ? 'water:' + t.waterway
            : t.leisure ? t.leisure : t.landuse ? t.landuse : t.place === 'square' ? 'square' : t.highway === 'pedestrian' ? 'square' : t.natural ? t.natural : t.amenity || '';
        const base = { id: el.id, k, n: nm(t), nar: nar(t) };
        if (el.type === 'relation') {
            for (const m of el.members || []) if (m.type === 'way' && m.geometry) { const g = geom(m); if (g.length >= 6) areas.push({ ...base, r: m.role || 'outer', g }); }
            continue;
        }
        const g = geom(el); if (g.length >= 4) areas.push({ ...base, g });
    }
    if (T.sea) {
        await sleep(4000);
        const Cq = await overpass(`[out:json][timeout:240];(way["natural"="coastline"]${bb}; way["man_made"~"^(pier|breakwater|groyne|quay)$"]${bb};);out tags geom;`);
        for (const el of Cq.elements) { const t = el.tags || {}, g = geom(el); if (g.length >= 4) coast.push({ id: el.id, k: t.natural === 'coastline' ? 'coastline' : t.man_made, a: t.area === 'yes' ? 1 : 0, g }); }
    }
    await sleep(4000);
    const blds = [];
    const Bq = await overpass(`[out:json][timeout:300][maxsize:536870912];way["building"]${bb};out tags geom;`);
    for (const el of Bq.elements) {
        const t = el.tags || {}, g = geom(el);
        if (g.length < 8) continue;
        blds.push({ id: el.id, k: t.building === 'yes' ? '' : t.building, lv: +t['building:levels'] || 0, h: parseFloat(t.height) || 0, n: nm(t), am: t.amenity || t.shop || '', g });
    }
    await sleep(4000);
    const pois = [];
    const Pq = await overpass(`[out:json][timeout:240];(
      nwr["amenity"]${bb}; nwr["shop"]${bb}; nwr["tourism"]${bb}; nwr["historic"]${bb};
      nwr["highway"~"^(bus_stop|traffic_signals|rest_area|services)$"]${bb}; nwr["public_transport"="station"]${bb};
      nwr["railway"~"^(station|halt)$"]${bb}; nwr["leisure"~"^(park|stadium|sports_centre)$"]["name"]${bb};
      node["place"]${bb};
    );out tags center;`);
    for (const el of Pq.elements) {
        const t = el.tags || {}, p = pt(el); if (!p) continue;
        const k = t.amenity ? 'a:' + t.amenity : t.shop ? 's:' + t.shop : t.tourism ? 't:' + t.tourism : t.historic ? 'h:' + t.historic
            : t.highway ? 'hw:' + t.highway : t.railway ? 'rw:' + t.railway : t.public_transport ? 'pt:' + t.public_transport : t.leisure ? 'l:' + t.leisure : t.place ? 'p:' + t.place : '';
        pois.push({ id: el.type[0] + el.id, k, n: nm(t), nar: nar(t), br: t.brand || t.operator || '', p });
    }
    const out = { id: T.id, license: 'ODbL 1.0, (c) OpenStreetMap contributors', date: new Date().toISOString().slice(0, 10), c, place, bbox: [s, w, n, e].map(r6), box: boxOf(T), roads, areas, coast, blds, pois };
    fs.writeFileSync(`data/osm/towns/${T.id}.json`, JSON.stringify(out));
    // the ground: 16 m cells over the land and 1.6 km round it (the hills seen from the town)
    const C = 16, G0 = 1600, X0 = bx0 - G0, Z0 = bz0 - G0, NX = Math.ceil((bx1 - bx0 + 2 * G0) / C) + 1, NZ = Math.ceil((bz1 - bz0 + 2 * G0) / C) + 1;
    const H = new Int16Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const [la, lo] = F.toLL(X0 + i * C, Z0 + j * C); H[j * NX + i] = Math.round(Math.max(-50, await heightAt(la, lo)) * 10); }
    fs.writeFileSync(`data/osm/towns/${T.id}-ground.bin`, Buffer.concat([Buffer.from(new Float32Array([X0, Z0, C, NX, NZ]).buffer), Buffer.from(H.buffer)]));
    const line = `${T.id}: ${roads.length} ways, ${areas.length} areas, ${coast.length} coast, ${blds.length} buildings, ${pois.length} points, ground ${NX}x${NZ}`;
    console.log(line); report.push(line);
    await sleep(5000);
}

// ---- between the towns: main roads, rest areas, fuel; Tangier's own fuel and bus stations
if ((!only && !fs.existsSync('data/osm/towns/corridor.json')) || (only && only.has('corridor'))) try {
    const [s, w, n, e] = CORRIDOR, bb = `(${s},${w},${n},${e})`;
    const M = await overpass(`[out:json][timeout:300];way["highway"~"^(motorway|motorway_link|trunk|primary|secondary)$"]${bb};out tags geom;`);
    const main = [];
    for (const el of M.elements) { const t = el.tags || {}, g = geom(el); if (g.length >= 4) main.push({ id: el.id, h: t.highway, ref: t.ref || '', n: nm(t), nar: nar(t), o: t.oneway === 'yes' ? 1 : 0, l: +t.lanes || 0, g }); }
    await sleep(5000);
    const S = await overpass(`[out:json][timeout:240];(
      nwr["highway"~"^(rest_area|services)$"]${bb}; nwr["amenity"~"^(fuel|bus_station)$"]${bb}; nwr["railway"~"^(station|halt)$"]${bb};
    );out tags center;`);
    const stops = [];
    for (const el of S.elements) {
        const t = el.tags || {}, p = pt(el); if (!p) continue;
        stops.push({ id: el.type[0] + el.id, k: t.highway ? 'hw:' + t.highway : t.amenity ? 'a:' + t.amenity : 'rw:' + t.railway, n: nm(t), nar: nar(t), br: t.brand || t.operator || '', p });
    }
    fs.writeFileSync('data/osm/towns/corridor.json', JSON.stringify({ license: 'ODbL 1.0, (c) OpenStreetMap contributors', date: new Date().toISOString().slice(0, 10), bbox: CORRIDOR, main, stops }));
    const line = `corridor: ${main.length} main road ways, ${stops.length} stops`;
    console.log(line); report.push(line);
} catch (e) { console.log('FAILED corridor', e.message); failed.push('corridor'); report.push('corridor: failed (' + e.message + ')'); }
fs.writeFileSync('data/osm/towns/report.txt', report.join('\n') + '\n');
if (failed.length) { console.log('failed:', failed.join(',')); process.exitCode = 2; }
