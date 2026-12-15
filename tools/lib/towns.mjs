// The towns beyond Tangier (owner 2026-12-14): Sidi Kacem (his birthplace), Douar Ouled Yahya and the towns on the way from
// Tangier, each a map of its own (assets/towns/<id>/, the same format as assets/city/), reached by the intercity bus for now.
// Each town has its own frame: x east, z south, metres from its centre (c, lat / lon), so the numbers stay small; ll is
// where it is on the Earth, for the full map and for the highways that will join the towns later (DESIGN.md 4.9).
// half: the half size of the land that gets streets and buildings (m, x then z); sea: which way the open sea lies (coast towns).
// box (optional, 0.60.0): the land as [x0, z0, x1, z1] in the town's frame where it is not centred (half then only sizes the
// town itself); urban: beyond that distance from the centre the houses are a douar's; spots: places of the countryside inside
// the map [id, names, c (lat, lon), r (m)], their tracks kept and joined to the town, mosque: a mosque at the owner's pin.
// Data: (c) OpenStreetMap contributors, ODbL 1.0 (tools/osm-towns.mjs in GitHub Actions -> data/osm/towns/).
export const TOWNS = [
    { id: 'asilah', en: 'Asilah', fr: 'Asilah', es: 'Arcila', ar: 'أصيلة', c: [35.4640, -6.0310], half: [1600, 1700], sea: 'w', place: 'Asilah' },
    { id: 'larache', en: 'Larache', fr: 'Larache', es: 'Larache', ar: 'العرائش', c: [35.1880, -6.1470], half: [2200, 2300], sea: 'w', place: 'Larache' },
    { id: 'ksarelkebir', en: 'Ksar El Kebir', fr: 'Ksar El Kébir', es: 'Alcazarquivir', ar: 'القصر الكبير', c: [35.0010, -5.9050], half: [2300, 2300], place: 'Ksar El Kebir' },
    { id: 'soukelarbaa', en: 'Souk El Arbaa', fr: 'Souk El Arbaâ du Gharb', es: 'Zoco el Arbaa', ar: 'سوق الأربعاء الغرب', c: [34.6840, -5.9990], half: [1800, 1800], place: 'Souk El Arbaa', fpTown: 1 },
    { id: 'mechrabelksiri', en: 'Mechra Bel Ksiri', fr: 'Mechra Bel Ksiri', es: 'Mechra Bel Ksiri', ar: 'مشرع بلقصيري', c: [34.5710, -5.9570], half: [1600, 1600], place: 'Mechra Bel Ksiri' },
    // (0.60.0, owner 2026-12-14: "in Sidi Kacem it must have the town Ouled Yahya, in the main Sidi Kacem map, so I can go there by
    // car only ... also add the locations between Sidi Kacem main city and its rural region"): the douar (the mosque the owner
    // pinned, 16.4 km north and 4.5 km east of the centre) and the land between are in Sidi Kacem's map, no longer a map of its own
    { id: 'sidikacem', en: 'Sidi Kacem', fr: 'Sidi Kacem', es: 'Sidi Kacem', ar: 'سيدي قاسم', c: [34.2210, -5.7080], half: [2500, 2500], place: 'Sidi Kacem', fixed: true,
        box: [-2500, -17300, 5500, 2500], urban: 3200,
        spots: [{ id: 'ouledyahya', en: 'Douar Ouled Yahya', fr: 'Douar Ouled Yahya', es: 'Duar Uled Yahya', ar: 'دوار أولاد يحيى', c: [34.3683507, -5.658533], r: 900, mosque: true }] }
];
export const TANGER = { id: 'tanger', en: 'Tangier', fr: 'Tanger', es: 'Tánger', ar: 'طنجة', c: [35.765, -5.84] };
// the land between the towns (main roads, rest areas: the full map and the highways to come)
export const CORRIDOR = [34.05, -6.40, 35.82, -5.40];
const R = 6371008.8;
// a town's land in its frame: [x0, z0, x1, z1]
export function boxOf(T) { return T.box || [-T.half[0], -T.half[1], T.half[0], T.half[1]]; }
// a town's frame: metres from its centre (x east, z south)
export function frameOf(T) {
    const KX = R * Math.cos(T.c[0] * Math.PI / 180) * Math.PI / 180, KZ = R * Math.PI / 180;
    return { KX, KZ, toXZ: (lat, lon) => [(lon - T.c[1]) * KX, -(lat - T.c[0]) * KZ], toLL: (x, z) => [T.c[0] - z / KZ, T.c[1] + x / KX] };
}
