// (step 9 of docs/XBOX_TV_PLAN.md) node tools/city-names.mjs : the names on the shops of the whole city (cafes, restaurants, hotels, pharmacies, banks, schools ...), from OpenStreetMap
// (data/osm/tangier-places.json.gz, ODbL) -> assets/city/names.json: [x, z, kind, Latin name, Arabic name, the sign's width], game frame: the middle
// of the sign on its wall. Run it after every build of the whole city. No person's name (doctors, lawyers, dentists are left out) and none
// inside a place made by hand (step 8: those have their own signs).
import fs from 'node:fs'; import zlib from 'node:zlib'; import { toXY, ORIGIN } from './lib/city-common.mjs'; import { realPlaces } from './lib/real-places.mjs'; import { readLots } from './lib/read-lots.mjs';
const P = JSON.parse(zlib.gunzipSync(fs.readFileSync('data/osm/tangier-places.json.gz'))).places, T = 256;
// kinds: 0 cafe, 1 restaurant, 2 hotel, 3 pharmacy, 4 bank, 5 school, 6 hospital, 7 fuel, 8 post office, 9 supermarket, 10 bakery, 11 shop, 12 public building, 13 cinema / theatre / museum
const KIND = { cafe: 0, bar: 0, restaurant: 1, fast_food: 1, hotel: 2, guest_house: 2, hostel: 2, pharmacy: 3, bank: 4, bureau_de_change: 4, money_transfer: 4, school: 5, kindergarten: 5, college: 5, university: 5, hospital: 6, clinic: 6, post_office: 8, supermarket: 9, convenience: 9, mall: 9, bakery: 10, pastry: 10, library: 12, townhall: 12, community_centre: 12, marketplace: 12, cinema: 13, theatre: 13, museum: 13, arts_centre: 13 };
const pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const AR = /[؀-ۿ]/, clean = s => s.replace(/[ⴰ-⵿]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–|,/]+|[\s\-–|,/]+$/g, '').trim();
const parts = (n, ar) => { const w = clean(n).split(' '), la = w.filter(x => !AR.test(x)).join(' '), a = w.filter(x => AR.test(x)).join(' '); return [clean(la), clean(ar || a)]; };
const out = [], seen = new Set(), REG = realPlaces(); let hand = 0;
for (const p of P) {
    const t = p.t, k = KIND[t.amenity] ?? KIND[t.tourism] ?? KIND[t.shop] ?? (t.shop && !/^(vacant|yes)$/.test(t.shop) ? 11 : undefined); if (!t.name || k === undefined) continue;
    if (/\b(dr|docteur|avocat|notaire|cabinet|me)\b|دكتور|محام|موثق/i.test(t.name)) continue;                                           // (a person's practice)
    let x = 0, z = 0; const n = p.g.length / 2; for (let i = 0; i < p.g.length; i += 2) { const q = toXY(p.g[i], p.g[i + 1]); x += q[0] - ORIGIN[0]; z += q[1] - ORIGIN[1]; } x /= n; z /= n;
    if (REG.some(R => x > R.box[0] && x < R.box[2] && z > R.box[1] && z < R.box[3] && pip(R.region, x, z))) { hand++; continue; }
    const [la, ar] = parts(t.name, t['name:ar']); if (!la && !ar || (la || ar).length < 3) continue; const key = Math.round(x / 25) + ',' + Math.round(z / 25) + (la || ar).toLowerCase().slice(0, 9); if (seen.has(key)) continue; seen.add(key);
    out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, k, la.slice(0, 34), ar.slice(0, 30)]);
}
const DIR = process.env.CITY || 'assets/city';
// every name on a real street front, over a bay of its own: the open data has a shop somewhere in its building or on the pavement before it, and two of them often at the same spot
const G = new Map(), C = 24, FR = [], REAL = 15, wide = (q) => Math.max(150, Math.min(380, 60 + (q[3] || q[4]).length * 12 + (q[2] === 3 ? 30 : 0))) / (q[2] === 2 || q[2] === 5 || q[2] === 6 ? 48 : 60);      // (as src/world/names.js paints them)
for (const l of readLots(DIR)) if (l.n && l.d !== 11 && !(l.d === REAL && l.seed >>> 18 & 1)) for (const i of l.f) {        // (not a shed, not a place's own building)
    const a = l.p[i], e = l.p[(i + 1) % l.p.length], w = Math.hypot(e[0] - a[0], e[1] - a[1]); if (w < 3) continue; const F = { a, tx: (e[0] - a[0]) / w, tz: (e[1] - a[1]) / w, w, used: [] }; FR.push(F);
    for (let x = Math.floor(Math.min(a[0], e[0]) / C); x <= Math.floor(Math.max(a[0], e[0]) / C); x++) for (let z = Math.floor(Math.min(a[1], e[1]) / C); z <= Math.floor(Math.max(a[1], e[1]) / C); z++) { const k = x + ',' + z; (G.get(k) || G.set(k, []).get(k)).push(F); }
}
const FAR = 26, near = (q) => { const L = new Set(), i = Math.floor(q[0] / C), j = Math.floor(q[1] / C); for (let x = i - 2; x <= i + 2; x++) for (let z = j - 2; z <= j + 2; z++) for (const F of G.get(x + ',' + z) || []) L.add(F);
    return [...L].map(F => { const x = q[0] - F.a[0], z = q[1] - F.a[1], s = Math.max(0, Math.min(F.w, x * F.tx + z * F.tz)); return { F, s, d: Math.hypot(x - F.tx * s, z - F.tz * s) }; }).filter(c => c.d < FAR).sort((a, b) => a.d - b.d); };
const set = []; let away = 0, full = 0;
for (const [q, L] of out.map(q => [q, near(q)]).sort((a, b) => (a[1][0] ? a[1][0].d : 99) - (b[1][0] ? b[1][0].d : 99))) {
    if (!L.length) { away++; continue; } let best = null;
    for (const c of L) { const w = Math.min(wide(q), c.F.w - 0.5), h = w / 2 + 0.15; if (best && c.d >= best.k) break;
        for (let m = h + 0.1; m <= c.F.w - h - 0.1 + 1e-6; m += 0.2) if (!c.F.used.some(u => Math.abs(u[0] - m) < u[1] + h)) { const k = c.d + Math.abs(m - c.s) * 0.7; if (!best || k < best.k) best = { k, c, m, w, h }; } }
    if (!best || best.k > FAR) { full++; continue; }
    const F = best.c.F, r = (v) => Math.round(v * 100) / 100; F.used.push([best.m, best.h]); set.push([r(F.a[0] + F.tx * best.m), r(F.a[1] + F.tz * best.m), q[2], q[3], q[4], r(best.w)]);
}
if (process.argv.includes("--list")) for (const q of out) { const L = near(q); if (!L.length) console.log("away", q[2], Math.round(q[0]), Math.round(q[1]), q[3] || q[4]); }
console.log('on a front', set.length, 'of', out.length, '| no street front within', FAR, 'm', away, '| no room', full); out.length = 0; out.push(...set);
const IX = JSON.parse(fs.readFileSync(DIR + '/index.json')); IX.shopNames = out.length; fs.writeFileSync(DIR + '/index.json', JSON.stringify(IX));
out.sort((a, b) => a[2] - b[2] || a[0] - b[0]); fs.writeFileSync(DIR + '/names.json', JSON.stringify({ v: 2, license: 'Names: OpenStreetMap contributors, ODbL', n: out }));
const c = {}; for (const q of out) c[Math.floor(q[0] / T) + ',' + Math.floor(q[1] / T)] = (c[Math.floor(q[0] / T) + ',' + Math.floor(q[1] / T)] || 0) + 1; console.log(out.length, 'names (', hand, 'left to the places made by hand )', 'cells', Object.keys(c).length, 'fullest', Math.max(...Object.values(c)));
