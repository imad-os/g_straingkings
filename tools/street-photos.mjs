// (0.60.0, owner 2026-12-14: "use Google Street or equivalent to enhance and refine the buildings of Sidi Kacem and those rurals")
// Google Street View may not be copied (its terms), so: the open street-level photos of a town's map (tools/lib/towns.mjs),
// Panoramax (open, no key) and Wikimedia Commons (free licences). Mapillary needs an access token: not used. Runs in GitHub
// Actions (the cloud container cannot reach them): what there is (counts per source and area), and small copies of a spread of
// them with their author and licence, to check the buildings' looks against (colours, floors, roofs: tools/build-town.mjs).
// They stay in data/photos/<id>/ (not in the game).   node tools/street-photos.mjs <id>
import fs from 'node:fs';
import { TOWNS, frameOf, boxOf } from './lib/towns.mjs';

const id = process.argv[2], T = TOWNS.find(q => q.id === id);
if (!T) { console.log('usage: node tools/street-photos.mjs <' + TOWNS.map(q => q.id).join('|') + '>'); process.exit(1); }
const F = frameOf(T), [x0, z0, x1, z1] = boxOf(T), DIR = `data/photos/${id}`;
const [s, w] = F.toLL(x0, z1), [n, e] = F.toLL(x1, z0);
fs.mkdirSync(DIR, { recursive: true });
const UA = { 'User-Agent': 'tanger-city-build/1.0 (open-source game; street look reference)' };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function get(url, json = true) {
    for (let i = 0; i < 4; i++) {
        try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) }); if (r.ok) return json ? r.json() : Buffer.from(await r.arrayBuffer()); console.log(url.slice(0, 90), r.status); }
        catch (x) { console.log(url.slice(0, 90), x.message); }
        await sleep(3000 * (i + 1));
    }
    return null;
}
const strip = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
const out = { box: [s, w, n, e], date: new Date().toISOString().slice(0, 10), panoramax: { total: 0, note: '' }, commons: { total: 0 }, mapillary: 'not checked: its API needs an access token', photos: [] };
const where = (lat, lon) => { const [x, z] = F.toXZ(lat, lon); const sp = (T.spots || []).find(q => { const p = F.toXZ(q.c[0], q.c[1]); return Math.hypot(p[0] - x, p[1] - z) < q.r; });
    return { x: Math.round(x), z: Math.round(z), area: sp ? sp.id : Math.hypot(x, z) < (T.urban || 1e9) ? 'town' : 'countryside' }; };

// ---- Panoramax: the whole box (how many), then a spread (a grid of cells, a few each)
{
    const all = await get(`https://api.panoramax.xyz/api/search?bbox=${w},${s},${e},${n}&limit=1000`);
    const feats = all && all.features || [];
    out.panoramax.total = feats.length; if (feats.length >= 1000) out.panoramax.note = '1000 or more';
    const byArea = {}; for (const f of feats) { const c = f.geometry && f.geometry.coordinates; if (!c) continue; const a = where(c[1], c[0]).area; byArea[a] = (byArea[a] || 0) + 1; }
    out.panoramax.byArea = byArea;
    // a spread: one per 400 m cell, at most 40
    const cells = new Map();
    for (const f of feats) { const c = f.geometry && f.geometry.coordinates; if (!c) continue; const p = where(c[1], c[0]), k = Math.floor(p.x / 400) + ',' + Math.floor(p.z / 400); if (!cells.has(k)) cells.set(k, f); }
    let k = 0;
    for (const f of [...cells.values()].slice(0, 40)) {
        const A = f.assets || {}, url = (A.thumb || A.sd || {}).href; if (!url) continue;
        const img = await get(url, false); if (!img) continue;
        const P = f.properties || {}, c = f.geometry.coordinates, lic = P.license || f.license || ((f.links || []).find(l => l.rel === 'license') || {}).href || 'see the picture page';
        const file = `panoramax-${++k}.jpg`; fs.writeFileSync(`${DIR}/${file}`, img);
        out.photos.push({ file, src: 'Panoramax', page: 'https://api.panoramax.xyz/#focus=pic&pic=' + f.id, author: strip(P['geovisio:producer'] || P.producer || ''), license: strip(lic), date: P.datetime || '', lat: c[1], lon: c[0], ...where(c[1], c[0]) });
    }
}
// ---- Wikimedia Commons: files with a place on the map, round the centre and each spot (10 km at most each)
{
    const seen = new Set(), hits = [];
    const centres = [T.c].concat((T.spots || []).map(q => q.c));
    for (const c of centres) {
        const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=${c[0]}|${c[1]}&gsradius=10000&gslimit=200&gsnamespace=6&format=json`);
        for (const g of (j && j.query && j.query.geosearch) || []) if (!seen.has(g.pageid) && g.lat >= s && g.lat <= n && g.lon >= w && g.lon <= e) { seen.add(g.pageid); hits.push(g); }
        await sleep(1000);
    }
    out.commons.total = hits.length;
    let k = 0;
    for (const g of hits.slice(0, 30)) {
        const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&pageids=${g.pageid}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json`);
        const ii = j && j.query && j.query.pages[g.pageid] && j.query.pages[g.pageid].imageinfo && j.query.pages[g.pageid].imageinfo[0]; if (!ii || !ii.thumburl || !/\.(jpe?g|png)$/i.test(ii.url)) continue;
        const img = await get(ii.thumburl, false); if (!img) continue;
        const M = ii.extmetadata || {}, file = `commons-${++k}.jpg`; fs.writeFileSync(`${DIR}/${file}`, img);
        out.photos.push({ file, src: 'Wikimedia Commons', page: ii.descriptionurl, title: g.title, author: strip(M.Artist && M.Artist.value), license: strip(M.LicenseShortName && M.LicenseShortName.value),
            about: strip(M.ImageDescription && M.ImageDescription.value), lat: g.lat, lon: g.lon, ...where(g.lat, g.lon) });
        await sleep(500);
    }
}
fs.writeFileSync(`${DIR}/photos.json`, JSON.stringify(out, null, 1));
console.log(id, 'Panoramax', out.panoramax.total, JSON.stringify(out.panoramax.byArea || {}), 'Commons', out.commons.total, 'copies', out.photos.length);
