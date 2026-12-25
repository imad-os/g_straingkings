// Shared by the city tools: the map frame, the districts (DESIGN.md 2.1).
// Frames: g_taxi's (x east, z south, metres from 35.765 N, 5.84 W), used by data/taxi and data/city; the game's = g_taxi's
// minus ORIGIN (Boulevard Pasteur, the look test's frame).
export const ORIGIN = [2560, -1740];
const R = 6371008.8, LAT0 = 35.765, LON0 = -5.84;
const KX = R * Math.cos(LAT0 * Math.PI / 180) * Math.PI / 180, KZ = R * Math.PI / 180;
export function toXY(lat, lon) { return [(lon - LON0) * KX, -(lat - LAT0) * KZ]; }          // g_taxi's frame

// districts: base floors, min, max, shop chance; the nearest named area decides (anchors added where OSM has no name)
export const DIST = {
    medina: { base: 3, min: 2, max: 4, shops: 0.5 }, centre: { base: 8, min: 5, max: 14, shops: 0.9 }, corniche: { base: 9, min: 5, max: 16, shops: 0.75 },
    marshan: { base: 2, min: 1, max: 3, shops: 0.05 }, south: { base: 4, min: 3, max: 6, shops: 0.5 }, west: { base: 6, min: 4, max: 11, shops: 0.4 },
    mghogha: { base: 3, min: 2, max: 5, shops: 0.15 }
};
export const DIST_IDS = Object.keys(DIST);
const BY_NAME = {
    'Tanger-Medina': 'medina', 'Oued Aherdan': 'medina', 'Kasbah': 'medina', 'Jnan Kaptan': 'medina', 'Bni Idder': 'medina', 'Dar Barroud': 'medina',
    'Iberia': 'centre', 'Marchan': 'marshan', 'Parc Marchan': 'marshan', 'Sidi Amar': 'marshan',
    'Bni Makada': 'south', 'Casabarata': 'south', 'Moulay Ismaïl': 'south', 'Charf-Souani': 'south', 'Jirari': 'south', 'Beni Ouriaghel': 'south',
    'Dradeb': 'west', 'Val Fleuri': 'west', 'Moujahidine': 'west', 'Mesnana': 'west', 'Marstarkhouch': 'west',
    'Charf-Mghogha': 'mghogha', 'Tanger el Balia': 'mghogha'
};
// city: g_taxi's city.json (areas [x, z, name index, weight] in g_taxi's frame); returns districtAt(x, z) in the GAME frame
export function districts(city) {
    const nameOf = i => { const n = city.names[i]; return Array.isArray(n) ? n[0] : (n || ''); };
    const A = city.areas.map(a => ({ x: a[0] - ORIGIN[0], z: a[1] - ORIGIN[1], d: BY_NAME[nameOf(a[2])] || 'south', w: a[3] }))
        .concat([{ x: 0, z: 0, d: 'centre', w: 1.6 }, { x: 600, z: 250, d: 'centre', w: 1.1 }, { x: 1300, z: 500, d: 'corniche', w: 1.2 }, { x: 2600, z: 900, d: 'corniche', w: 1.2 }]);
    return function districtAt(x, z) {
        let best = 1e18, d = 'south';
        for (const a of A) { const q = ((a.x - x) ** 2 + (a.z - z) ** 2) / (a.w * a.w); if (q < best) { best = q; d = a.d; } }
        return d;
    };
}

// ---------------------------------------------------------------- 0.9.0: the south-west, the districts' looks (DESIGN.md 2.1)
// The land the city is built on: g_taxi's box (as before) + the corridor down Route de Rabat to Boukhalef + the Free Zone,
// Gzenaya and Résidence Al Manzel 2 by the airport (g_taxi's frame). Only these rectangles get streets, blocks and tiles.
export const OLD_BOX = { x0: -2200, x1: 7200, z0: -3600, z1: 2200 };
const SW_RECTS = [[-5000, 1600, -1900, 4300], [-7600, 4000, -4000, 6300]];
// (0.84.0) the Atlantic side: Rmilet, Cap Spartel, Achakar, the Caves of Hercules, Mediouna, the way back by the airport; and the ground of the Grand Stade
const WEST_RECTS = [[-9880, -4100, OLD_BOX.x0, 1600], [-9880, 1600, -5000, 4000], [-9880, 4000, -7600, 6300], [-1900, 2200, -900, 3100]];
export const LAND_RECTS = [[OLD_BOX.x0, OLD_BOX.z0, OLD_BOX.x1, OLD_BOX.z1], ...SW_RECTS, ...WEST_RECTS];
// the open country of the Atlantic side (g_taxi's frame): only houses that are really there, green ground between them
export const WILD_RECTS = WEST_RECTS.slice(0, 3), wildAt = (x, z) => WILD_RECTS.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const nearExt = (x, z) => SW_RECTS.some(r => x > r[0] - 1000 && x < r[2] + 1000 && z > r[1] - 1000 && z < r[3] + 1000);
const inRects = (x, z) => LAND_RECTS.some(r => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
// (0.87.0: m metres inside the land as a whole. Taken from each rectangle alone it cut every street that crosses from one into the next: a gap of 60 to 80 m on all of them, the ring road too)
export const inLand = (x, z, m = 0) => m ? inRects(x - m, z - m) && inRects(x + m, z - m) && inRects(x - m, z + m) && inRects(x + m, z + m) : LAND_RECTS.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
// the city's box: the old one grown west by whole tiles (256 m) so every old tile keeps its place in the grid
export const BOX_WEST = 30, BOX_NORTH = 2;      // (0.84.0: 22 -> 30, and two rows north: the cape lies north of the old map)
export const CITY_BOX = { x0: OLD_BOX.x0 - BOX_WEST * 256, x1: OLD_BOX.x1, z0: OLD_BOX.z0 - BOX_NORTH * 256, z1: 6300 };

// the ground (g_taxi's frame, metres above the sea): g_taxi's 12 m grid where it reaches (unchanged), outside it the
// south-west grid (data/osm/ground-sw.bin, tools/osm-south.mjs), shifted to meet the old one at its edge (fading over 300 m).
// prep: per sample (m) before the optional blur(grid) of both grids (import-roads blurs, build-city does not)
export function loadGround(fs, prep = v => v, blur = null) {
    const read = (f) => {
        const b = fs.readFileSync(f), h = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 20));
        const G = { x0: h[0], z0: h[1], c: h[2], nx: h[3] | 0, nz: h[4] | 0 };
        const I = new Int16Array(b.buffer.slice(b.byteOffset + 20, b.byteOffset + 20 + G.nx * G.nz * 2));
        G.h = new Float32Array(I.length); for (let i = 0; i < I.length; i++) G.h[i] = prep(I[i] / 10);
        if (blur) G.h = blur(G);
        G.x1 = G.x0 + (G.nx - 1) * G.c; G.z1 = G.z0 + (G.nz - 1) * G.c;
        return G;
    };
    const O = read('data/taxi/ground.bin'), S = fs.existsSync('data/osm/ground-sw.bin') ? read('data/osm/ground-sw.bin') : null, W = fs.existsSync('data/osm/ground-west.bin') ? read('data/osm/ground-west.bin') : null;
    const at = (G, x, z) => {
        const fx = (x - G.x0) / G.c, fz = (z - G.z0) / G.c;
        const i = Math.max(0, Math.min(G.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(G.nz - 2, Math.floor(fz)));
        const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j)), g = (ii, jj) => G.h[jj * G.nx + ii];
        return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
    };
    const old = (x, z) => {
        if (!S || (x >= O.x0 && x <= O.x1 && z >= O.z0 && z <= O.z1) || !nearExt(x, z)) return at(O, x, z);   // (elsewhere: as before)
        const cx = Math.max(O.x0, Math.min(O.x1, x)), cz = Math.max(O.z0, Math.min(O.z1, z)), d = Math.hypot(x - cx, z - cz);
        const s = at(S, x, z);
        return d >= 300 ? s : s + (at(O, cx, cz) - at(S, cx, cz)) * (1 - d / 300);
    };
    if (!W) return old;
    // (0.84.0) the Atlantic side from its own grid (tools/ground-west.mjs), shifted to meet what is there already at the edge of it (g_taxi's grid; the south-west's land and 600 m round it), fading over 300 m
    const KNOWN = [[O.x0, O.z0, O.x1, O.z1], ...SW_RECTS.map(r => [Math.max(S.x0, r[0] - 600), Math.max(S.z0, r[1] - 600), Math.min(S.x1, r[2] + 600), Math.min(S.z1, r[3] + 600)])], w = (x, z) => x > W.x0 && x < W.x1 && z > W.z0 && z < W.z1;
    return function ground(x, z) {
        if (!w(x, z)) return old(x, z); let sum = 0, all = 0, near = 300;
        for (const b of KNOWN) { const cx = Math.max(b[0], Math.min(b[2], x)), cz = Math.max(b[1], Math.min(b[3], z)), d = Math.hypot(x - cx, z - cz); if (d === 0) return old(x, z); if (d >= 300) continue; const q = (1 - d / 300) / d; sum += (old(cx, cz) - at(W, cx, cz)) * q; all += q; near = Math.min(near, d); }
        return at(W, x, z) + (all ? sum / all * (1 - near / 300) : 0);
    };
}

// the looks of the studied areas, from street photos (Mapillary, 2026-11-30) and OpenStreetMap's buildings (DESIGN.md 2.1):
// a block whose middle is in a zone takes that zone's look; the rest keeps its district. Zones in lat / lon, radius in m.
export const LOOKS = {
    golf: { base: 5, min: 4, max: 7, shops: 0.3 },            // Mesnana Golf: new 4-7 floor residences, cream / white / pale yellow
    residence: { base: 5, min: 4, max: 6, shops: 0.45 },      // Boukhalef, Route de Rabat: 5-floor residence blocks, shops below
    manzel: { base: 6, min: 6, max: 6, shops: 0.6 },          // Résidence Al Manzel 2: white 6-floor blocks, red / ochre panels, shops below
    villa: { base: 2, min: 2, max: 3, shops: 0.02 },          // Malabata's hills: villas behind walls and hedges
    industrial: { base: 2, min: 2, max: 3, shops: 0 },        // the Free Zone, Gzenaya: sheds and factories, blank walls
    dradeb: { base: 3, min: 2, max: 5, shops: 0.3 },          // Dradeb: dense hillside houses, pastel colours
    iberia: { base: 5, min: 3, max: 8, shops: 0.35 },         // Iberia: white 1950s apartment buildings
    douar: { base: 1, min: 1, max: 1, shops: 0 }              // (0.61.0) a douar's houses (Sidi Kacem's countryside): one floor, src/world/facade.js
};
for (const k in LOOKS) DIST[k] = LOOKS[k];
DIST_IDS.push(...Object.keys(LOOKS));                       // (district ids 7..13: after the original seven, which keep theirs)
const ROUTE_DE_RABAT = [[35.7584, -5.8441], [35.7569, -5.8472], [35.7535, -5.8510], [35.7519, -5.8526], [35.7472, -5.8600], [35.7465, -5.8610],
    [35.7389, -5.8746], [35.7372, -5.8777], [35.7342, -5.8811], [35.7299, -5.8831]];
const ZONES = [
    { s: 'manzel', c: [35.7205, -5.8948], r: 280 },
    { s: 'dradeb', c: [35.7860, -5.8300], r: 450 },
    { s: 'iberia', c: [35.7826, -5.8206], r: 330 },
    { s: 'golf', c: [35.7623, -5.8553], r: 750 },
    { s: 'villa', c: [35.7712, -5.7770], r: 500 },
    { s: 'residence', line: ROUTE_DE_RABAT, r: 170 },
    { s: 'residence', c: [35.7345, -5.8840], r: 1100 }
].map(z => ({ ...z, c: z.c && gameXY(z.c[0], z.c[1]), line: z.line && z.line.map(p => gameXY(p[0], p[1])) }));
function gameXY(lat, lon) { const p = toXY(lat, lon); return [p[0] - ORIGIN[0], p[1] - ORIGIN[1]]; }
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inPoly = (P, x, z) => { let ins = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) ins = !ins; return ins; };
// industrial: OpenStreetMap's industrial areas outside the old box (the Free Zone, Gzenaya), [[x, z], ...] game frame
let INDUSTRY = [];
export function setIndustry(extraAreas) {
    INDUSTRY = [];
    for (const a of extraAreas) if (a.k === 'industrial' && a.g && a.g.length >= 6) {
        const P = []; for (let i = 0; i < a.g.length; i += 2) P.push(gameXY(a.g[i], a.g[i + 1]));
        let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[1]; } cx /= P.length; cz /= P.length;
        if (!inOldBox(cx, cz) && LAND_RECTS.slice(1).some(r => cx + ORIGIN[0] > r[0] && cx + ORIGIN[0] < r[2] && cz + ORIGIN[1] > r[1] && cz + ORIGIN[1] < r[3])) INDUSTRY.push(P);
    }
}
const inOldBox = (x, z) => x + ORIGIN[0] > OLD_BOX.x0 && x + ORIGIN[0] < OLD_BOX.x1 && z + ORIGIN[1] > OLD_BOX.z0 && z + ORIGIN[1] < OLD_BOX.z1;
// the look at (x, z) in the GAME frame, given the district districtAt found there
export function lookAt(x, z, district) {
    // (0.84.0) the Atlantic side: the villas of Rmilet, La Montagne and Achakar, else the low houses of its villages
    if (wildAt(x + ORIGIN[0], z + ORIGIN[1]) && !INDUSTRY.some(P => inPoly(P, x, z))) return x > -7200 && z < 700 || x < -10350 && z < 2700 ? 'villa' : 'douar';
    for (const Z of ZONES) {
        if (Z.c && Math.hypot(x - Z.c[0], z - Z.c[1]) < Z.r) return Z.s;
        if (Z.line) for (let i = 0; i + 1 < Z.line.length; i++) if (segD(x, z, Z.line[i], Z.line[i + 1]) < Z.r) return Z.s;
    }
    for (const P of INDUSTRY) if (inPoly(P, x, z)) return 'industrial';
    return inOldBox(x, z) || !inLand(x + ORIGIN[0], z + ORIGIN[1]) ? district : 'residence';   // the new land: residences unless in a zone
}
// Résidence Al Manzel 2: its streets inside are not mapped, so its block is filled with its buildings (build-city)
export const MANZEL = { c: gameXY(35.7205, -5.8948), r: 230 };
// the new places (the Go to menu and the HUD): [name, Arabic name, lat, lon]
export const NEW_PLACES = [['Mesnana Golf', 'مسنانة الغولف', 35.7623, -5.8553], ['Route de Rabat', 'طريق الرباط', 35.7465, -5.8610],
    ['Malabata', 'ملاباطا', 35.7740, -5.7790], ['Boukhalef', 'بوخالف', 35.7338, -5.8831], ['Tanger Free Zone', 'المنطقة الحرة', 35.7178, -5.9157],
    ['Zone Industrielle Gzenaya', 'المنطقة الصناعية كزناية', 35.7138, -5.8988], ['Résidence Al Manzel 2', 'إقامة المنزل 2', 35.7205, -5.8948]]
    .map(p => [p[0], p[1], ...toXY(p[2], p[3])])
    // (0.84.0: the Atlantic side, in the game's frame)
    .concat([['Cap Spartel', 'رأس سبارطيل', -10130, -1050], ['Grottes d’Hercule', 'مغارة هرقل', -11485, 2285], ['Achakar', 'أشقار', -10985, 1300], ['Rmilet - Parc Perdicaris', 'الرميلات - منتزه بيرديكاريس', -5887, -970],
        ['Mediouna', 'مديونة', -8782, 976], ['Jbila', 'الجبيلة', -10403, 3817], ['Grand Stade', 'الملعب الكبير', -4180, 4640]].map(p => [p[0], p[1], p[2] + ORIGIN[0], p[3] + ORIGIN[1]]));
