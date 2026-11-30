// Runs in GitHub Actions (the cloud container cannot reach Overpass or the terrain tiles): what the districts' restyle and
// the south-west extension (Boukhalef, the Free Zone, the Gzenaya industrial zone, Résidence Al Manzel 2) need:
//   data/osm/south.json : named places (residences, golf, zones), and per studied area the buildings OpenStreetMap knows
//                         (kind, levels) as counts, to check the street photos against
//   data/osm/ground-sw.bin : the ground's height for the extension, same format as data/taxi/ground.bin
//                         (f32 x0, z0, cell, nx, nz in g_taxi's frame, then int16 decimetres), from AWS Terrain Tiles
//                         (terrarium, zoom 14, public domain / open data: Mapzen, USGS, SRTM)
// Data (c) OpenStreetMap contributors, ODbL 1.0. Workflow: .github/workflows/osm-south.yml (on a change of this file).
import fs from 'node:fs';
import zlib from 'node:zlib';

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
const BB = '(35.68,-6.0,35.82,-5.70)';

// ---- 1. named places: residences, golf, zones, neighbourhoods
const N = await overpass(`[out:json][timeout:180];(
  nwr["name"~"manzel|منزل|golf|غولف|boukhalef|بوخالف|zone franche|free zone|gueznaia|gzenaya|كزناية|mesnana|مسنانة|malabata|ملاباطا|iberia|dradeb|الدرادب|rabat",i]${BB};
  nwr["leisure"="golf_course"]${BB};
  nwr["place"~"^(suburb|neighbourhood|quarter|village|hamlet)$"]${BB};
  way["landuse"="residential"]["name"]${BB};
);out tags center;`);
const named = [];
for (const el of N.elements) {
    const t = el.tags || {}, c = el.center || el;
    if (c.lat == null) continue;
    named.push({ t: el.type[0], id: el.id, n: t.name || '', fr: t['name:fr'] || '', ar: t['name:ar'] || '', lat: r5(c.lat), lon: r5(c.lon),
        k: t.place || t.landuse || t.leisure || t.highway || t.amenity || t.building || t.shop || t.tourism || t.residential || '', ref: t.ref || '' });
}
console.log(named.length, 'named');

// ---- 2. the buildings around each studied area (counts by kind and levels; footprint sizes)
const AREAS = {
    mesnana_golf: [35.7560, -5.8420, 900], route_de_rabat: [35.7470, -5.8600, 900], malabata: [35.7760, -5.7790, 900],
    iberia: [35.7826, -5.8206, 500], corniche: [35.7800, -5.8020, 700], dradeb: [35.7860, -5.8300, 500],
    boukhalef: [35.7385, -5.8818, 1000], free_zone: [35.7274, -5.9008, 1200], industrial_gzenaya: [35.7180, -5.9036, 1000]
};
const bld = {};
for (const [k, [la, lo, r]] of Object.entries(AREAS)) {
    const B = await overpass(`[out:json][timeout:120];way["building"](around:${r},${la},${lo});out tags bb;`);
    const kinds = {}, levels = {}, sizes = [0, 0, 0, 0, 0];      // footprint diagonal < 15, < 30, < 60, < 120, more (m)
    for (const el of B.elements) {
        const t = el.tags || {};
        kinds[t.building] = (kinds[t.building] || 0) + 1;
        if (t['building:levels']) levels[t['building:levels']] = (levels[t['building:levels']] || 0) + 1;
        if (el.bounds) {
            const dx = (el.bounds.maxlon - el.bounds.minlon) * 90200, dz = (el.bounds.maxlat - el.bounds.minlat) * 111195, d = Math.hypot(dx, dz);
            sizes[d < 15 ? 0 : d < 30 ? 1 : d < 60 ? 2 : d < 120 ? 3 : 4]++;
        }
    }
    bld[k] = { n: B.elements.length, kinds, levels, sizes };
    console.log(k, B.elements.length);
    await new Promise(r => setTimeout(r, 3000));
}

// ---- 3. Nominatim for the residence (OpenStreetMap's search; one request a second at most)
const nomi = [];
for (const q of ['Résidence Al Manzel 2 Tanger', 'Al Manzel 2 Tanger', 'Al Manzel Tanger', 'Tanger Free Zone', 'Gzenaya Tanger', 'Golf Tanger Mesnana']) {
    try {
        const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=ma&q=' + encodeURIComponent(q),
            { headers: { 'User-Agent': 'strait-kings-build/1.0 (github actions)' } });
        const j = await r.json();
        nomi.push({ q, r: j.map(e => ({ n: e.display_name, lat: +e.lat, lon: +e.lon, k: e.type, c: e.category })) });
    } catch (e) { nomi.push({ q, err: String(e) }); }
    await new Promise(r => setTimeout(r, 1500));
}
fs.writeFileSync('data/osm/south.json', JSON.stringify({ license: '(c) OpenStreetMap contributors, ODbL 1.0', date: new Date().toISOString().slice(0, 10), named, buildings: bld, nominatim: nomi }));

// ---- 4. the ground for the extension (g_taxi's frame: x east, z south, metres from 35.765 N, 5.84 W), 12 m cells
const R = 6371008.8, LAT0 = 35.765, LON0 = -5.84;
const KX = R * Math.cos(LAT0 * Math.PI / 180) * Math.PI / 180, KZ = R * Math.PI / 180;
const X0 = -8000, Z0 = 800, C = 12, NXC = Math.ceil((-1600 - X0) / C) + 1, NZC = Math.ceil((6600 - Z0) / C) + 1;
const Z = 14, tiles = new Map();
function unfilter(raw, w, h, bpp) {                         // PNG scanline filters -> pixels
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
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`);
        if (!r.ok) throw new Error('terrain ' + k + ' ' + r.status);
        tiles.set(k, decodePng(Buffer.from(await r.arrayBuffer())));
    }
    return tiles.get(k);
}
async function heightAt(lat, lon) {                          // bilinear in the tile's pixels
    const n = 2 ** Z, fx = (lon + 180) / 360 * n * 256;
    const s = Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), fy = (1 - s / Math.PI) / 2 * n * 256;
    const px = Math.floor(fx - 0.5), py = Math.floor(fy - 0.5), ax = fx - 0.5 - px, ay = fy - 0.5 - py;
    const v = async (X, Y) => { const T = await tile(Math.floor(X / 256), Math.floor(Y / 256)), i = ((Y & 255) * 256 + (X & 255)) * T.bpp;
        return T.px[i] * 256 + T.px[i + 1] + T.px[i + 2] / 256 - 32768; };
    return ((await v(px, py)) * (1 - ax) + (await v(px + 1, py)) * ax) * (1 - ay) + ((await v(px, py + 1)) * (1 - ax) + (await v(px + 1, py + 1)) * ax) * ay;
}
const H = new Int16Array(NXC * NZC);
for (let j = 0; j < NZC; j++) for (let i = 0; i < NXC; i++) {
    const x = X0 + i * C, z = Z0 + j * C;
    H[j * NXC + i] = Math.round(Math.max(-50, await heightAt(LAT0 - z / KZ, LON0 + x / KX)) * 10);
}
const head = new Float32Array([X0, Z0, C, NXC, NZC]);
fs.writeFileSync('data/osm/ground-sw.bin', Buffer.concat([Buffer.from(head.buffer), Buffer.from(H.buffer)]));
console.log('ground', NXC, 'x', NZC, tiles.size, 'tiles');
