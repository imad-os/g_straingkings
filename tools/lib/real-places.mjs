// (step 8 of docs/XBOX_TV_PLAN.md) The popular places of Tangier rebuilt from the real ones: for each place, which made-up buildings go, which
// real outlines (OpenStreetMap ids "w…", Microsoft numbers "m…", or points by hand) come in, and how each one looks in photos (src/world/real.js).
// Read by tools/build-city.mjs; the landmarks (own: their number) are drawn by src/world/landmarks.js. Game frame: x east, z south, metres.
//   node tools/build-city.mjs --places            rebuilds only the tiles round the places (seconds), then node tools/build-pvs.mjs
// Sources: outlines (c) OpenStreetMap contributors and Microsoft, ODbL 1.0; looks from photos on Wikimedia Commons, nothing copied from them.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { toXY, ORIGIN } from './city-common.mjs';
import { packLook, REAL } from '../../src/world/real.js';

const W = { white: 0, off: 1, cream: 2, yellow: 3, ochre: 4, concrete: 5, pink: 6, blue: 7, stone: 8, dirty: 9, grey: 10, peach: 11 };
const S = { brown: 0, blue: 1, green: 2, white: 3, red: 4, grey: 5, pale: 6, wood: 7 };
const G = { shops: 0, door: 1, arches: 2, plain: 3, stalls: 4 }, N = { shutters: 0, bands: 1, french: 2, few: 3, none: 4 }, T = { cornice: 0, flat: 1, tiles: 2, merlons: 3 };
// look(floors, wall, shutters, ground, windows, top, awnings 0..3)
const look = (n, wall, shut, ground, win, top, awn = 0) => ({ n, look: { wall: W[wall], shut: S[shut], ground: G[ground], win: N[win], top: T[top], awn } });
const own = (n, id = 0, face = null, green = false) => ({ n, look: { own: 1, v: id }, face, green });     // solid, drawn by landmarks.js number id (0: only solid); face: where its front looks (it stands at that side's ground; green: a lawn)

export const PLACES = [{
    id: 'grand-socco',                                   // Place du Grand 9 Avril 1947
    region: [[-312, -578], [-132, -578], [-108, -600], [-62.8, -521.5], [-63.6, -486], [-34, -427], [6, -388], [-18, -366], [-60, -300], [-248, -300], [-312, -340]],
    cap: 4,                                              // the made-up houses left in it: no higher than the real ones round the square
    // no made-up house here: the square, the ground before the cinema, the gardens, the gate, the block of the cinema
    clear: [[[-312, -578], [-132, -578], [-112, -596], [-104, -596], [-104, -500], [-92, -480], [-84, -430], [-66, -400], [-100, -372], [-112, -300], [-248, -300], [-312, -340]]],
    // cobbled streets (fan setts): the ring and its mouths
    setts: [[[-196, -440], [-186, -438], [-160, -446], [-128, -452], [-112, -487], [-96, -487], [-106, -452], [-88, -446], [-64, -416], [-60, -396], [-84, -392], [-98, -368], [-112, -366], [-116, -374], [-152, -362],
        [-176, -346], [-186, -358], [-190, -384], [-214, -386], [-222, -398], [-196, -412], [-196, -424]]],
    lots: [
        // ---- landmarks (src/world/landmarks.js)
        { p: [[-185, -374.4], [-186.82, -381.16], [-193.58, -379.34], [-191.76, -372.58]], ...own(2, 1, [0.9656, -0.26]) },      // 1 the clock tower of the mosque of Sidi Bou Abib
        { p: [[-189.81, -380.35], [-193.62, -394.4], [-207.5, -393.8], [-218.5, -385.8], [-218.1, -371.3], [-191.76, -372.58], [-193.58, -379.34]], ...own(1, 7, [0.9656, -0.26]) },   // 7 its hall and the arcade
        { p: [[-201.4, -389.5], [-201.4, -393.7], [-205.6, -393.7], [-205.6, -389.5]], ...own(6, 8) },                   // 8 its minaret
        { p: [[-121.4, -355], [-134.8, -356.8], [-139.3, -324.1], [-120.6, -328.9]], ...own(4, 2, [0.133, -0.991]) },                     // 2 Cinema Rif
        { ring: [-124.7, -413, 9.3, 20], ...own(0, 3) },                                                                 // 3 the fountain
        // (4 Bab Al Fahs stands on the pavements: the game puts it there itself, src/world/landmarks.js)
        { p: [[-180.2, -471.3], [-188.2, -495.5], [-216.3, -486.2], [-208.4, -462.3]], ...own(2, 5, [0.304, 0.953], true) },                    // 5 the Mendoubia palace
        { p: [[-294.3, -331.5], [-273.2, -339], [-268, -323.4], [-287.4, -315.3]], ...own(2, 6, [0.336, 0.942], true) },        // 6 St Andrew's church
        { p: [[-255, -324], [-260, -324], [-260, -319], [-255, -319]], ...own(5, 9, [1, 0], true) },                                   // 9 its tower
        // ---- round the square, from the gate clockwise
        { id: 'w358240563', p: [[-111.8, -456], [-111.4, -451.6], [-110, -449], [-107.4, -447.2], [-104.2, -446.1], [-97.6, -443.8], [-91.3, -470.8], [-103.1, -476.9]], ...look(4, 'white', 'brown', 'shops', 'bands', 'flat', 2) },   // the rounded corner house by the gate
        { id: 'w358240564', ...look(2, 'white', 'blue', 'shops', 'few', 'flat', 1) },
        { id: 'w358240567', ...look(2, 'white', 'white', 'shops', 'shutters', 'flat', 2) },
        { id: 'w358689885', ...look(3, 'white', 'brown', 'shops', 'bands', 'flat', 3) },                                  // Art & Gourmet
        { id: 'w358689886', ...look(2, 'off', 'blue', 'shops', 'shutters', 'flat', 3) },                                  // Chez Mustafa
        { id: 'w250948990', ...look(2, 'dirty', 'blue', 'door', 'few', 'flat') },
        { id: 'w358689883', ...look(2, 'white', 'green', 'shops', 'few', 'flat', 1) },
        { id: 'w358689888', ...look(1, 'white', 'blue', 'arches', 'none', 'tiles', 2) },                                  // the market along Rue de la Plage: arches under green tiles
        { id: 'w358563877', p: [[-75.4, -383.4], [-85.9, -396.4], [-88.6, -394.8], [-91.6, -392.1], [-94.3, -389.4], [-96.5, -386.4], [-98, -383], [-98.9, -379.2], [-99.2, -374], [-95.7, -374.6], [-89.8, -376.5]], ...look(4, 'white', 'grey', 'arches', 'bands', 'flat') },   // the long curve of the bank's house
        { id: 'w358563879', ...look(3, 'cream', 'brown', 'shops', 'french', 'cornice', 2) },
        { id: 'w358563878', ...look(4, 'off', 'white', 'shops', 'french', 'cornice', 1) },
        { id: 'w358563882', ...look(3, 'white', 'green', 'door', 'shutters', 'cornice') },
        { id: 'w358413107', ...look(4, 'white', 'wood', 'shops', 'bands', 'flat', 1) },                                   // left of the cinema
        { id: 'w358413109', ...look(5, 'concrete', 'white', 'shops', 'bands', 'flat') },                                  // Galerie 9 Avril
        { id: 'w358413110', ...look(3, 'dirty', 'white', 'door', 'few', 'flat') },
        { id: 'm24041', ...look(2, 'white', 'blue', 'shops', 'shutters', 'flat', 2) },
        { id: 'w358413111', ...look(2, 'white', 'blue', 'door', 'shutters', 'tiles') },                                   // Darna
        { p: [[-236, -316], [-213.5, -324.6], [-215, -319], [-206, -322.5], [-203.5, -317], [-217, -313], [-233.5, -309.5]], ...look(2, 'off', 'green', 'shops', 'few', 'flat', 2) },
        { id: 'w360080914', p: [[-259.1, -361.5], [-219.4, -385.2], [-218.9, -370.6], [-191.4, -371.7], [-182.2, -373.6], [-173.1, -361.7], [-235.8, -321.2], [-247.5, -341.3]], ...look(1, 'white', 'green', 'stalls', 'none', 'tiles', 2) },   // Sidi Bouabid market
        { id: 'w358414521', ...look(1, 'white', 'blue', 'shops', 'none', 'flat', 2) },
        { id: 'w360432813', ...look(1, 'white', 'green', 'shops', 'none', 'tiles', 3) },                                  // the shops by the gardens' wall
        { id: 'w360432816', ...look(1, 'white', 'blue', 'shops', 'none', 'flat', 2) },
        { id: 'w360432814', ...look(1, 'white', 'blue', 'shops', 'none', 'tiles', 2) },
        { id: 'w360432815', ...look(1, 'white', 'blue', 'shops', 'none', 'tiles', 2) },
        { p: [[-212.4, -437.2], [-221.6, -465.2], [-210.6, -468.8], [-208.8, -461.9], [-201.7, -440.3]], ...look(2, 'white', 'red', 'plain', 'few', 'flat') },   // the Mendoubia's other wing
        { id: 'w956120414', ...look(2, 'white', 'blue', 'shops', 'few', 'flat', 2) },
        { id: 'w956120418', ...look(3, 'off', 'green', 'shops', 'shutters', 'flat', 2) },
        { id: 'w956120415', ...look(3, 'cream', 'green', 'shops', 'french', 'cornice', 2) },
    ]
}];

// ---- what the builder asks
const rd = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
let READY = null;
export function realPlaces() {
    if (READY) return READY;
    const osm = new Map(rd('data/osm/tangier-buildings.json.gz').osm.map(b => [b.id, b.g])), ms = rd('data/osm/tangier-footprints.json.gz').ms;
    const line = g => { const o = []; for (let i = 0; i < g.length; i += 2) { const p = toXY(g[i], g[i + 1]); o.push([p[0] - ORIGIN[0], p[1] - ORIGIN[1]]); } return o; };
    READY = PLACES.map(P => {
        const lots = P.lots.map((l, i) => {
            const p = l.p || (l.ring ? Array.from({ length: l.ring[3] }, (_, k) => [l.ring[0] + Math.cos(k / l.ring[3] * 6.2832) * l.ring[2], l.ring[1] + Math.sin(k / l.ring[3] * 6.2832) * l.ring[2]]) : line(l.id[0] === 'm' ? ms[+l.id.slice(1)].g : osm.get(l.id)));
            return { p, n: l.n, own: !!l.look.own, face: l.face, green: l.green, seed: packLook(l.look.own ? l.look : { ...l.look, v: (i * 397 + 131) & 2047 }) };
        });
        const b = [1e9, 1e9, -1e9, -1e9]; for (const q of P.region) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }
        return { ...P, lots, box: b };
    });
    return READY;
}
export const inRegion = (P, x, z) => pip(P.region, x, z), inClear = (P, x, z) => P.clear.some(q => pip(q, x, z));
export { REAL };
