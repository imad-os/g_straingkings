// Shared by the city tools: the map frame, the districts (DESIGN.md 2.1).
// Frames: g_taxi's (x east, z south, metres from 35.765 N, 5.84 W), used by data/taxi and data/city; the game's = g_taxi's
// minus ORIGIN (Boulevard Pasteur, the look test's frame).
export const ORIGIN = [2560, -1740];
const R = 6371008.8, LAT0 = 35.765, LON0 = -5.84;
const KX = R * Math.cos(LAT0 * Math.PI / 180) * Math.PI / 180, KZ = R * Math.PI / 180;
export function toXY(lat, lon) { return [(lon - LON0) * KX, -(lat - LAT0) * KZ]; }          // g_taxi's frame

// districts: base floors, min, max, shop chance; the nearest named area decides (anchors added where OSM has no name)
export const DIST = {
    medina: { base: 3, min: 2, max: 4, shops: 0.5 }, centre: { base: 8, min: 5, max: 14, shops: 0.9 }, corniche: { base: 9, min: 5, max: 16, shops: 0.6 },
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
