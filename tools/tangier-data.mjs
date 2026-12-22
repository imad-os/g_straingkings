// (step 8 of docs/XBOX_TV_PLAN.md, owner 2026-12-22: "make the Tangier city similar to real life, if I just drive in a place I should
// recognise it") What the open sources hold about the real Tangier. Runs in GitHub Actions (.github/workflows/tangier.yml) or here:
//   node tools/tangier-data.mjs buildings   -> data/osm/tangier-buildings.json.gz  every building's outline in OpenStreetMap (floors, name, use)
//   node tools/tangier-data.mjs footprints  -> data/osm/tangier-footprints.json.gz Microsoft's Global ML Building Footprints (traced from satellite
//                                              pictures: no name, no use; they fill the districts OpenStreetMap has not drawn)
//   node tools/tangier-data.mjs places      -> data/osm/tangier-places.json.gz     named places (French, Arabic), trees, city walls, towers
//   node tools/tangier-data.mjs photos      -> data/photos/tangier.json.gz         which photos exist: where, which way they look, licence, date
//                                              (Wikimedia Commons, Panoramax; Mapillary only with MAPILLARY_TOKEN, a secret of the repository)
// Google Street View is not used (its terms). The pictures themselves are never kept here: only where they are.
// Data (c) OpenStreetMap contributors, ODbL 1.0; Microsoft footprints ODbL 1.0. BOX=s,w,n,e = a smaller box (a try).
import fs from 'node:fs';
import zlib from 'node:zlib';
// a part whose file is younger than 90 days is left alone (a change of this tool runs the job again: no need to ask everyone anew); FRESH=1: ask
const MAX_AGE = 90 * 864e5;

const BOX = process.env.BOX ? process.env.BOX.split(',').map(Number) : JSON.parse(fs.readFileSync('data/osm/roads.json', 'utf8')).bbox;
const OUT = process.env.OUT || 'data', [S, W, N, E] = BOX, UA = { 'User-Agent': 'city-map-build/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms)), today = new Date().toISOString().slice(0, 10), r6 = v => Math.round(v * 1e6) / 1e6;
// one request at a time, waiting as long as a server asks to (Retry-After), then longer each time; gives up after 6
async function get(url, opt = {}, kind = 'json', tries = 6) {
    let last;
    for (let i = 0; i < tries; i++) {
        let wait = 10 * 2 ** i;
        try {
            const r = await fetch(url, { ...opt, headers: { ...UA, ...opt.headers }, signal: AbortSignal.timeout(300000) });
            if (r.ok) return kind === 'json' ? await r.json() : Buffer.from(await r.arrayBuffer());
            last = 'HTTP ' + r.status; wait = Math.max(wait, +r.headers.get('retry-after') || 0);
            if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404) break;
        } catch (x) { last = x.message; }
        console.log(url.slice(0, 70), last, 'waiting', wait, 's'); await sleep(wait * 1000);
    }
    throw new Error(url.slice(0, 90) + ': ' + last);
}
const save = (file, o) => { const f = OUT + '/' + file; fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true }); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(o), { level: 9 })); console.log(f, fs.statSync(f).size, 'bytes'); };
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(q) { let last; for (const m of MIRRORS) try { return await ask(m, q); } catch (x) { last = x; console.log(x.message); } throw last; }
const ask = (at, q) => get(at, { method: 'POST', body: 'data=' + encodeURIComponent(`[out:json][timeout:280][bbox:${BOX}];` + q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 'json', 3);
const line = g => { const p = []; for (const q of g || []) if (q) p.push(r6(q.lat), r6(q.lon)); return p; };
const pick = (t, keys) => { const o = {}; for (const k of keys) if (t[k]) o[k] = t[k]; return o; };
const NAMES = ['name', 'name:fr', 'name:ar', 'name:en', 'alt_name', 'old_name'];

async function buildings() {
    const KEEP = [...NAMES, 'building', 'building:levels', 'roof:levels', 'height', 'min_height', 'building:colour', 'building:material', 'roof:shape', 'roof:colour', 'amenity', 'shop', 'tourism', 'historic',
        'religion', 'denomination', 'office', 'leisure', 'start_date', 'architect'];
    const J = await overpass('(way[building];relation[building];way["building:part"];);out tags geom;'), osm = [];
    for (const e of J.elements) {
        const t = e.tags || {}, rings = e.type === 'way' ? [line(e.geometry)] : (e.members || []).filter(m => m.role !== 'inner').map(m => line(m.geometry));
        for (const g of rings) if (g.length >= 8) osm.push({ id: (e.type === 'way' ? 'w' : 'r') + e.id, ...(t['building:part'] ? { part: 1 } : {}), t: pick(t, KEEP), g: g.slice(0, -2) });
    }
    console.log('OpenStreetMap outlines', osm.length); if (!osm.length) throw new Error('no outline came back');
    save('osm/tangier-buildings.json.gz', { license: 'OpenStreetMap contributors, ODbL 1.0', date: today, box: BOX, osm });
}

async function footprints() {
    const ms = [], keys = new Set();
    {
        for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) {                       // (the dataset's files: Bing tiles of zoom 9)
            const la = S + (N - S) * a / 8, lo = W + (E - W) * b / 8, sl = Math.sin(la * Math.PI / 180), n = 512, x = Math.floor((lo + 180) / 360 * n), y = Math.floor((0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * n);
            let q = ''; for (let i = 9; i > 0; i--) { const m = 1 << (i - 1); q += ((x & m) ? 1 : 0) + ((y & m) ? 2 : 0); } keys.add(q);
        }
        const rows = (await get('https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv', {}, 'raw')).toString().split('\n').map(l => l.split(',')).filter(r => keys.has(r[1]));
        for (const r of rows) {
            console.log('Microsoft', r[0], r[1], r[3]);
            for (const l of zlib.gunzipSync(await get(r[2], {}, 'raw')).toString().split('\n')) {
                if (!l.trim()) continue; let f; try { f = JSON.parse(l); } catch { continue; }
                const G = f.geometry || f, g = G.type === 'Polygon' ? G.coordinates[0] : null; if (!g || g.length < 4) continue;
                let la = 0, lo = 0; for (let i = 0; i < g.length - 1; i++) { lo += g[i][0]; la += g[i][1]; } la /= g.length - 1; lo /= g.length - 1;
                if (la < S || la > N || lo < W || lo > E) continue;
                const p = []; for (let i = 0; i < g.length - 1; i++) p.push(r6(g[i][1]), r6(g[i][0]));
                const h = f.properties && +f.properties.height; ms.push(h > 0 ? { g: p, h: Math.round(h * 10) / 10 } : { g: p });
            }
        }
        console.log('Microsoft outlines', ms.length, 'with a height', ms.filter(q => q.h).length);
    }
    if (!ms.length) throw new Error('no Microsoft outline in the box');
    save('osm/tangier-footprints.json.gz', { license: 'Microsoft Global ML Building Footprints, ODbL 1.0', date: today, box: BOX, ms });
}

async function places() {
    const KEEP = [...NAMES, 'amenity', 'shop', 'tourism', 'historic', 'leisure', 'office', 'craft', 'man_made', 'natural', 'barrier', 'religion', 'cuisine', 'height', 'building', 'building:levels', 'railway', 'place', 'heritage', 'artwork_type', 'emergency', 'healthcare', 'wikidata', 'start_date'];
    const J = await overpass(`(nwr[name][~"^(amenity|shop|tourism|historic|leisure|office|craft|railway|healthcare|place)$"~"."];nwr[historic];nwr["man_made"~"^(tower|lighthouse|crane|water_tower|obelisk|mast|minaret|chimney|pier|breakwater)$"];
        nwr[tourism~"^(artwork|viewpoint|attraction|museum)$"];nwr[amenity~"^(fountain|place_of_worship|clock)$"];node[natural=tree];way[natural=tree_row];way[barrier~"^(city_wall|wall|retaining_wall)$"];);out tags geom;`), out = [], trees = [];
    for (const e of J.elements) {
        const t = e.tags || {};
        if (t.natural === 'tree') { trees.push(r6(e.lat), r6(e.lon)); continue; }
        let g = e.type === 'node' ? [r6(e.lat), r6(e.lon)] : e.type === 'way' ? line(e.geometry) : [];
        if (!g.length && e.bounds) g = [r6((e.bounds.minlat + e.bounds.maxlat) / 2), r6((e.bounds.minlon + e.bounds.maxlon) / 2)];
        if (g.length) out.push({ id: e.type[0] + e.id, t: pick(t, KEEP), g });
    }
    console.log('places', out.length, 'with an Arabic name', out.filter(p => p.t['name:ar'] || /[\u0600-\u06ff]/.test(p.t.name || '')).length, 'trees', trees.length / 2);
    save('osm/tangier-places.json.gz', { license: 'OpenStreetMap contributors, ODbL 1.0', date: today, box: BOX, places: out, trees });
}

async function photos() {
    const out = { date: today, box: BOX, src: {}, photos: [] }, seen = new Set(), API = 'https://commons.wikimedia.org/w/api.php?format=json&action=query&';
    const inBox = (la, lo) => la >= S && la <= N && lo >= W && lo <= E, plain = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    // Commons: a circle of 1.5 km at a time, cut in four where it is full (500 answers at most)
    async function circle(la, lo, r) {
        const j = await get(`${API}list=geosearch&gscoord=${la.toFixed(5)}|${lo.toFixed(5)}&gsradius=${Math.round(r)}&gslimit=500&gsnamespace=6`), L = (j.query && j.query.geosearch) || []; await sleep(1500);
        if (L.length >= 500 && r > 60) { const d = r * 0.5; for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) await circle(la + a * d / 111195, lo + b * d / 90200, r * 0.72); return; }
        for (const g of L) if (!seen.has(g.pageid) && inBox(g.lat, g.lon)) { seen.add(g.pageid); out.photos.push({ s: 'c', id: g.pageid, n: g.title.slice(5), la: r6(g.lat), lo: r6(g.lon) }); }
    }
    const step = 1.5 * Math.SQRT2; for (let la = S; la < N + step / 111.2; la += step / 111.2) for (let lo = W; lo < E + step / 90.2; lo += step / 90.2) await circle(la, lo, 1500);
    out.src.commons = seen.size; console.log('Commons', seen.size);
    const byId = new Map(out.photos.map(p => [p.id, p])), ids = [...byId.keys()];
    for (let i = 0; i < ids.length; i += 50) {
        const j = await get(`${API}pageids=${ids.slice(i, i + 50).join('|')}&prop=imageinfo&iiprop=size|mime|extmetadata&iiextmetadatafilter=LicenseShortName|DateTimeOriginal|ImageDescription|GPSImgDirection`); await sleep(1500);
        for (const p of Object.values((j.query && j.query.pages) || {})) {
            const q = byId.get(p.pageid), I = p.imageinfo && p.imageinfo[0]; if (!q || !I) continue; const m = I.extmetadata || {};
            q.w = I.width; q.h = I.height; q.m = I.mime; q.lic = plain(m.LicenseShortName && m.LicenseShortName.value); q.d = plain(m.DateTimeOriginal && m.DateTimeOriginal.value).slice(0, 30); q.x = plain(m.ImageDescription && m.ImageDescription.value);
        }
    }
    const P = await get(`https://api.panoramax.xyz/api/search?bbox=${W},${S},${E},${N}&limit=1000`), F = P.features || []; out.src.panoramax = F.length; console.log('Panoramax', F.length);
    for (const f of F) { const c = f.geometry.coordinates, q = f.properties || {}; out.photos.push({ s: 'p', id: f.id, la: r6(c[1]), lo: r6(c[0]), a: q['view:azimuth'], d: String(q.datetime || '').slice(0, 10) }); }
    const T = process.env.MAPILLARY_TOKEN;
    if (T) {
        let n = 0; const D = 0.004;
        for (let la = S; la < N; la += D) for (let lo = W; lo < E; lo += D) {
            const j = await get(`https://graph.mapillary.com/images?fields=id,computed_geometry,geometry,compass_angle,captured_at,is_pano&limit=2000&bbox=${lo.toFixed(5)},${la.toFixed(5)},${(lo + D).toFixed(5)},${(la + D).toFixed(5)}`, { headers: { Authorization: 'OAuth ' + T } });
            for (const q of j.data || []) { const c = (q.computed_geometry || q.geometry || {}).coordinates; if (c) { n++; out.photos.push({ s: 'm', id: q.id, la: r6(c[1]), lo: r6(c[0]), a: Math.round(q.compass_angle || 0), d: new Date(q.captured_at).toISOString().slice(0, 10), ...(q.is_pano ? { o: 1 } : {}) }); } }
            await sleep(120);
        }
        out.src.mapillary = n; console.log('Mapillary', n);
    } else { out.src.mapillary = null; console.log('Mapillary: not asked (no MAPILLARY_TOKEN)'); }
    save('photos/tangier.json.gz', out);
}

const PARTS = { buildings: ['osm/tangier-buildings', buildings], footprints: ['osm/tangier-footprints', footprints], places: ['osm/tangier-places', places], photos: ['photos/tangier', photos] }, want = process.argv.slice(2);
if (!want.length || want.some(p => !PARTS[p])) { console.log('usage: node tools/tangier-data.mjs ' + Object.keys(PARTS).join(' ')); process.exit(1); }
for (const p of want) {
    const [file, run] = PARTS[p]; let age = Infinity;
    try { age = Date.now() - Date.parse(JSON.parse(zlib.gunzipSync(fs.readFileSync(OUT + '/' + file + '.json.gz'))).date); } catch { /* not there yet */ }
    if (age < MAX_AGE && !process.env.FRESH) console.log(p, 'is', Math.round(age / 864e5), 'days old: kept (FRESH=1 asks again)'); else await run();
}
