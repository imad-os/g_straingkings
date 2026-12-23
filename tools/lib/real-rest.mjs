// (step 9 of docs/XBOX_TV_PLAN.md) The rest of Tangier, by rules from the open data, not by hand: outside the places of step 8 every known outline (OpenStreetMap's, then Microsoft's) is a
// real house on its real ground with the look of its district; the made-up houses stay where nothing is known; every mosque of the map is one; no house stands on a roundabout's island.
import { toXY, ORIGIN, MANZEL } from './city-common.mjs';
const G = (g) => { const o = []; for (let i = 0; i < g.length; i += 2) { const p = toXY(g[i], g[i + 1]); o.push([p[0] - ORIGIN[0], p[1] - ORIGIN[1]]); } if (o.length > 3 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 0.05) o.pop(); return o; };
const pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const areaOf = p => { let a = 0; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; a += c[0] * d[1] - d[0] * c[1]; } return a / 2; };
// what a house looks like that nobody has a photo of, by district: walls, shutters, windows, tops, floors on a main street / elsewhere / of a small house
const F = (walls, shut, win, top, main, side, small, ground) => ({ walls: walls.split(' '), shut: shut.split(' '), win: win.split(' '), top: top.split(' '), main, side, small, ground });
const CITY = F('white white off off cream cream dirty peach concrete', 'white grey brown brown blue green', 'balcon balcon shutters shutters bands grid', 'flat flat cornice', [4, 7], [3, 5], [2, 3]), POPULAR = F('white white off cream cream yellow peach pink dirty dirty concrete', 'brown brown white grey green blue', 'shutters shutters balcon few bands', 'flat flat cornice', [3, 5], [2, 4], [2, 3]);
export const FILLS = {
    centre: F('white white white off off cream cream yellow dirty', 'white grey brown green blue', 'balcon balcon bands grid shutters french', 'flat flat cornice', [6, 10], [5, 8], [2, 4]),
    corniche: F('white white white off off cream peach', 'white white grey blue', 'balcon balcon balcon grid bands', 'flat', [7, 11], [5, 9], [2, 4]),
    medina: F('white white white off cream blue yellow', 'brown blue green', 'few few shutters', 'flat flat cornice', [2, 4], [2, 3], [2, 3]),
    marshan: F('white white white off cream yellow', 'green green white brown', 'shutters shutters few french', 'flat cornice tiles', [2, 3], [2, 3], [1, 2], 'door'),
    villa: F('white white off cream peach', 'white brown green grey', 'shutters french few grid', 'flat flat tiles', [2, 3], [2, 3], [1, 2], 'door'),
    iberia: F('white white white off off cream dirty peach', 'white grey brown green blue', 'balcon balcon bands shutters grid', 'flat flat cornice', [5, 8], [4, 6], [2, 3]),
    dradeb: F('white blue yellow pink peach cream off', 'blue brown green white', 'few shutters shutters', 'flat', [3, 4], [2, 4], [2, 3]),
    golf: F('white off cream yellow', 'white grey brown', 'balcon balcon grid', 'flat', [4, 7], [4, 6], [2, 3]), residence: F('white white off cream peach', 'white grey brown blue', 'balcon balcon bands', 'flat', [5, 6], [4, 6], [2, 3]),
    industrial: F('white off concrete grey', 'grey blue white', 'none few bands', 'flat', [2, 2], [1, 2], [1, 1], 'plain'), south: POPULAR, west: CITY, mghogha: POPULAR,
    douar: F('white white white off cream peach dirty concrete', 'blue green brown grey', 'few few shutters', 'flat', [1, 2], [1, 2], [1, 1], 'door')
};
// the biggest house of a quarter, m2: a known outline much bigger than that is a group of houses built wall to wall, cut into its houses (parcels.mjs); 0: halls and sheds, never cut
const MOST = new Map([[FILLS.centre, 420], [FILLS.corniche, 420], [FILLS.iberia, 360], [FILLS.marshan, 300], [FILLS.villa, 300], [FILLS.medina, 170], [FILLS.residence, 420], [FILLS.golf, 340], [FILLS.dradeb, 170], [FILLS.industrial, 0], [POPULAR, 200], [CITY, 240]]);
// what the open footprints took for a house and is none (x, z inside it): the promenade over the marina
const NO_HOUSE = [[930, 165]];
// o: { rows: Set of the ids that may be a group (a plain "building" without a name, floors or use), osm: Map(id -> flat lat/lon), ms: [{g}], levels: Map, worship: [{g}], places: the places of step 8, districtAt, own }
export function makeRest(o) {
    const C = 64, grid = new Map(), key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C), boxes = o.places.map(P => [P, P.box]), taken = (x, z) => Math.hypot(x - MANZEL.c[0], z - MANZEL.c[1]) < MANZEL.r || boxes.some(([P, b]) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && pip(P.region, x, z));
    const put = (l) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of l.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } l.k = [x0, z0, x1, z1]; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const q = i + ',' + j; if (!grid.has(q)) grid.set(q, []); grid.get(q).push(l); } };
    const mid = p => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }, hits = (x, z) => (grid.get(key(x, z)) || []).filter(l => pip(l.p, x, z)), n = { mosques: 0, osm: 0, ms: 0 };
    // the mosques first: the outline of the house round the map's point, or the area itself
    const outline = new Map(); for (const [id, g] of o.osm) { const p = G(g), c = mid(p); if (taken(c[0], c[1])) continue; outline.set(id, { p, c, a: Math.abs(areaOf(p)) }); }
    const idx = new Map(); for (const [id, q] of outline) { const k = key(q.c[0], q.c[1]); if (!idx.has(k)) idx.set(k, []); idx.get(k).push([id, q]); }
    const used = new Set(); for (const w of o.worship) {
        const p = G(w.g), c = mid(p); if (taken(c[0], c[1])) continue; let best = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [id, q] of idx.get(key(c[0] + i * C, c[1] + j * C)) || []) if (pip(q.p, c[0], c[1]) || p.length > 3 && pip(p, q.c[0], q.c[1])) if (!best || q.a > best[1].a) best = [id, q];
        const q = best ? best[1].p.slice() : p.length > 3 ? p : null; if (!q || Math.abs(areaOf(q)) < 60 || Math.abs(areaOf(q)) > 6000 || best && used.has(best[0])) continue; if (best) used.add(best[0]); if (areaOf(q) < 0) q.reverse(); const a = Math.abs(areaOf(q)), fl = a > 500 ? 3 : 2;
        // the minaret in the corner of its two longest neighbouring sides
        let k = 0, bw = 0; for (let i = 0; i < q.length; i++) { const A = q[(i + q.length - 1) % q.length], B = q[i], D = q[(i + 1) % q.length], u = Math.hypot(A[0] - B[0], A[1] - B[1]), v = Math.hypot(D[0] - B[0], D[1] - B[1]), s = ((B[0] - A[0]) * (D[1] - B[1]) - (B[1] - A[1]) * (D[0] - B[0])) / (u * v || 1); if (s > 0.7 && Math.min(u, v) > bw) { bw = Math.min(u, v); k = i; } }
        put({ p: q, ...o.own(fl, 75) }); n.mosques++; if (bw < 5) continue; const r = a > 900 ? 2.1 : 1.6, B = q[k], A = q[(k + q.length - 1) % q.length], D = q[(k + 1) % q.length], nu = (P1) => { const w2 = Math.hypot(P1[0] - B[0], P1[1] - B[1]); return [(P1[0] - B[0]) / w2, (P1[1] - B[1]) / w2]; }, u = nu(D), v = [-u[1], u[0]], sg = v[0] * nu(A)[0] + v[1] * nu(A)[1] > 0 ? 1 : -1, at = (s, t) => [B[0] + u[0] * s + v[0] * sg * t, B[1] + u[1] * s + v[1] * sg * t];
        put({ p: [at(0.1, 0.1), at(0.1 + r * 2, 0.1), at(0.1 + r * 2, 0.1 + r * 2), at(0.1, 0.1 + r * 2)], ...o.own(a > 900 ? 12 : a > 300 ? 10 : 8, 76) });
    }
    // (an outline drawn round a whole group of houses that are on the map too: the houses, not the outline)
    for (const [id, q] of outline) { if (q.a < 400 || used.has(id) || o.levels.get(id)) continue; const xs = q.p.map(p => p[0]), zs = q.p.map(p => p[1]); let m = 0, sum = 0;
        for (let i = Math.floor(Math.min(...xs) / C); i <= Math.floor(Math.max(...xs) / C); i++) for (let j = Math.floor(Math.min(...zs) / C); j <= Math.floor(Math.max(...zs) / C); j++) for (const [k, e] of idx.get(i + ',' + j) || []) if (k !== id && e.a > 30 && e.a < q.a * 0.6 && pip(q.p, e.c[0], e.c[1])) { m++; sum += e.a; }
        if (m > 2 && sum > q.a * 0.25 || m === 2 && sum > q.a * 0.5) { used.add(id); n.groups = (n.groups || 0) + 1; } }
    for (const [id, q] of outline) { if (used.has(id) || q.a < 45 || q.a > 9000) continue; if (hits(q.c[0], q.c[1]).some(l => l.look && l.look.own)) continue; put({ p: q.p, auto: id.length * 7 + (+id.slice(1) % 100003), ms: false, grp: o.rows.has(id), n: 0, lv: o.levels.get(id) || 0 }); n.osm++; }
    o.ms.forEach((m, i) => { const p = G(m.g), c = mid(p), a = Math.abs(areaOf(p)); if (a < 40 || a > 9000 || NO_HOUSE.some(q => pip(p, q[0], q[1])) || taken(c[0], c[1]) || hits(c[0], c[1]).length) return; put({ p, auto: 14 + i, ms: true, grp: true, n: 0, lv: 0 }); n.ms++; });
    console.log('the rest of the city: mosques', n.mosques, 'houses of OpenStreetMap', n.osm, '(groups left out', n.groups || 0, ')', 'of Microsoft', n.ms);
    const rings = o.rings || [], fill = (x, z) => FILLS[o.districtAt(x, z)] || CITY;
    // the place as one block of streets sees it (bb: x0, z0, x1, z1)
    return (bb) => { const S = new Set(); for (let i = Math.floor((bb[0] - 9) / C); i <= Math.floor((bb[2] + 9) / C); i++) for (let j = Math.floor((bb[1] - 9) / C); j <= Math.floor((bb[3] + 9) / C); j++) for (const l of grid.get(i + ',' + j) || []) S.add(l);
        return { rest: true, cap: 99, box: [-1e9, -1e9, 1e9, 1e9], lots: [...S], fill, most: (x, z) => MOST.get(fill(x, z)) || 0, taken, clear: rings.filter(r => r[0] > bb[0] - 40 && r[0] < bb[2] + 40 && r[1] > bb[1] - 40 && r[1] < bb[3] + 40).map(r => Array.from({ length: 16 }, (_, k) => [r[0] + Math.cos(k * 0.3927) * r[2], r[1] + Math.sin(k * 0.3927) * r[2]])) }; };
}
