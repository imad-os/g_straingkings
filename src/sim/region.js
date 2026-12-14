// (0.58.0, owner 2026-12-14: "add the cities between Tangier and Sidi Kacem, and Douar Ouled Yahya; the bus station for
// travelling; for now each city loads when you travel by bus, made so the highways can be added later") The towns beyond
// Tangier: Asilah, Larache, Ksar El Kebir, Souk El Arbaa, Mechra Bel Ksiri, Douar Ouled Yahya and Sidi Kacem. Each is a map
// of its own (assets/towns/<id>/, built from OpenStreetMap like Tangier: tools/build-town.mjs) streamed the same way; one
// map is loaded at a time, so Tangier's streaming is the same as before. He goes from one to another by the intercity coach
// from the bus stations (src/sim/shops.js 'bus'). assets/towns/regions.json (tools/build-regions.mjs) says where each map
// is on the Earth (its centre and frame), its fuel stations and its bus station, and the main roads and rest areas between
// them: the full map's region view, and the highways that will join the maps later (DESIGN.md 4.9).
export const region = { id: 'tanger', data: null };
export async function loadRegions(V) {
    try { const r = await fetch('assets/towns/regions.json' + (V || '')); if (r.ok) region.data = await r.json(); } catch (e) { region.data = null; }
}
export function regionOf(id) {
    const D = region.data; if (!D) return null;
    return id === 'tanger' ? D.tanger : D.towns.find(q => q.id === id) || null;
}
export const isTown = (id) => !!(region.data && region.data.towns.some(q => q.id === id));
export const townBase = (id) => id === 'tanger' ? 'assets/city/' : 'assets/towns/' + id + '/';
// a map's frame: game metres <-> latitude / longitude (x east, z south; ox / oz: Tangier's origin in its old frame)
export function llOf(R, x, z) { return [R.c[0] - (z + R.oz) / R.kz, R.c[1] + (x + R.ox) / R.kx]; }
export function xzOf(R, lat, lon) { return [(lon - R.c[1]) * R.kx - R.ox, -(lat - R.c[0]) * R.kz - R.oz]; }
// by road: a quarter more than as the crow flies (the roads round the hills and the rivers)
export function kmTo(a, b) {
    const A = regionOf(a), B = regionOf(b); if (!A || !B) return 0;
    const r = Math.PI / 180, la = A.ll[0] * r, lb = B.ll[0] * r, dl = (B.ll[1] - A.ll[1]) * r;
    const d = Math.acos(Math.min(1, Math.sin(la) * Math.sin(lb) + Math.cos(la) * Math.cos(lb) * Math.cos(dl))) * 6371;
    return Math.round(d * 1.25);
}
// the ticket: the coaches' prices today (about 0.38 DH a km, 20 DH at least); the time on the road at about 70 km/h
export function fare(a, b) { return Math.max(20, Math.round((12 + kmTo(a, b) * 0.38) / 5) * 5); }
export function rideMinutes(a, b) { return Math.round(15 + kmTo(a, b) / 70 * 60); }
export function nameOf(id, lang) {
    const R = regionOf(id); if (!R) return id;
    return (R.n && (R.n[lang] || R.n.en)) || id;
}
// the stations of a map as places (src/sim/shops.js useRegion): its fuel stations, its bus station (to every other map)
export function stopsOf(id) {
    const R = regionOf(id); if (!R) return [];
    if (R.stops) return R.stops;
    const L = [], all = ['tanger'].concat(region.data.towns.map(q => q.id));
    (R.fuel || []).forEach((f, i) => L.push({ id: 'fu_' + id + '_' + i, kind: 'fuel', rg: id, x: f[0], z: f[1],
        name: { nm: f[2] || '', ar: f[3] || f[2] || '', big: 'FUEL', small: f[2] || '', bg: ['#c96a12', '#7a3d06'], ink: '#ffffff' } }));
    if (R.bus) L.push({ id: 'bus_' + id, kind: 'bus', rg: id, x: R.bus[0], z: R.bus[1], go: all.filter(q => q !== id),
        name: { nm: R.bus[2] || '', ar: R.bus[3] || '', big: 'BUS', small: R.bus[2] || '', bg: ['#1f86c4', '#0e4a70'], ink: '#ffffff' } });
    R.stops = L; return L;
}
