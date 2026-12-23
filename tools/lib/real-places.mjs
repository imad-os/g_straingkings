// (step 8 of docs/XBOX_TV_PLAN.md) The popular places of Tangier rebuilt from the real ones: for each place, which made-up buildings go, which
// real outlines (OpenStreetMap ids "w…", Microsoft numbers "m…", or points by hand) come in, and how each one looks in photos (src/world/real.js).
// Read by tools/build-city.mjs; the landmarks (own: their number) are drawn by src/world/landmarks.js. Game frame: x east, z south, metres.
//   node tools/build-city.mjs --places            rebuilds only the tiles round the places (seconds), then node tools/build-pvs.mjs
// Sources: outlines (c) OpenStreetMap contributors and Microsoft, ODbL 1.0; looks from photos on Wikimedia Commons, nothing copied from them.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { toXY, ORIGIN } from './city-common.mjs';
import { packLook, REAL } from '../../src/world/real.js';
import { seafront } from './real-seafront.mjs';
import { marchan } from './real-marchan.mjs';
import { cape } from './real-cape.mjs';
import { districts } from './real-east.mjs';
import { makeRest } from './real-rest.mjs';
import { RUNS, GATES, T as THICK } from '../../src/world/places/ramparts-line.js';

const W = { white: 0, off: 1, cream: 2, yellow: 3, ochre: 4, concrete: 5, pink: 6, blue: 7, stone: 8, dirty: 9, grey: 10, peach: 11 };
const S = { brown: 0, blue: 1, green: 2, white: 3, red: 4, grey: 5, pale: 6, wood: 7 };
const G = { shops: 0, door: 1, arches: 2, plain: 3, stalls: 4 }, N = { shutters: 0, bands: 1, french: 2, few: 3, none: 4, balcon: 5, grid: 6 }, T = { cornice: 0, flat: 1, tiles: 2, merlons: 3 };
// look(floors, wall, shutters, ground, windows, top, awnings 0..3)
const look = (n, wall, shut, ground, win, top, awn = 0) => ({ n, look: { wall: W[wall], shut: S[shut], ground: G[ground], win: N[win], top: T[top], awn } });
const own = (n, id = 0, face = null, green = false) => ({ n, look: { own: 1, v: id }, face, green });     // solid, drawn by landmarks.js number id (0: only solid); face: where its front looks (it stands at that side's ground; green: a lawn)
// a garden wall, solid, as high as h says (1: 2.7 m, 0: 1.1 m), along a line of points; its place draws it (src/world/places/*.js)
const walls = (pts, h, t = 0.4) => pts.slice(1).flatMap((b, i) => { const a = pts[i], w = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(w / 14), nx = (b[1] - a[1]) / w * t / 2, nz = -(b[0] - a[0]) / w * t / 2, at = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; return Array.from({ length: n }, (_, k) => { const u = at(k), v = at(k + 1); return { p: [[u[0] + nx, u[1] + nz], [v[0] + nx, v[1] + nz], [v[0] - nx, v[1] - nz], [u[0] - nx, u[1] - nz]], n: 0, look: { own: 1, v: 0, awn: h } }; }); });
// an outline with its corner i rounded, r metres back along both sides, in n pieces
const round = (p, i, r, n = 5) => { const m = p.length, c = p[i], a = p[(i + m - 1) % m], b = p[(i + 1) % m], to = (q) => { const l = Math.hypot(q[0] - c[0], q[1] - c[1]), k = Math.min(1, r / l); return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]; }, A = to(a), B = to(b), o = []; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1]]); } return [...p.slice(0, i), ...o, ...p.slice(i + 1)]; };
// (group 1, the centre) the new town of the 1920s to 60s: what its houses nobody has a photo of look like: white and cream, balconies and bands, shops below
const TOWN = { walls: ['white', 'white', 'white', 'white', 'off', 'off', 'cream', 'cream', 'dirty', 'yellow', 'peach', 'grey'], shut: ['brown', 'brown', 'brown', 'white', 'white', 'grey', 'grey', 'blue', 'green', 'wood'], win: ['shutters', 'shutters', 'bands', 'bands', 'french', 'french', 'balcon', 'balcon', 'balcon', 'grid'], top: ['cornice', 'cornice', 'flat', 'flat', 'flat'], main: [5, 8], side: [4, 6], small: [2, 4] };
// (group 2) the ground the ramparts and their gates stand on, half a metre more at each side: no made-up house there
const band = (a, b, t) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / w, z = (b[1] - a[1]) / w, e = t / 2; return [[a[0] - x * e - z * e, a[1] - z * e + x * e], [b[0] + x * e - z * e, b[1] + z * e + x * e], [b[0] + x * e + z * e, b[1] + z * e - x * e], [a[0] - x * e + z * e, a[1] - z * e - x * e]]; };
const RAMPARTS = [...RUNS.flatMap(R => R.p.slice(1).map((b, i) => band(R.p[i], b, (R.thin || THICK) + 1 + (R.slope || 0) * 0.6))), ...GATES.map(G => { const h = G.w / 2 - G.d / 2; return band([G.x - G.tx * h, G.z - G.tz * h], [G.x + G.tx * h, G.z + G.tz * h], G.d + 0.6); })];
// the terrace over the bay, between its wall and the boulevard
const TERRACE = [[-46, -48], [-33.5, -42.3], [3.5, -28], [9, -27], [8, -25.4], [25.5, -18.2], [33, -8], [36, 2], [10, -8], [-28, -23.5], [-52, -33], [-54, -44]];
const TERRACE_WALL = [[-45, -47.3], [-33.5, -42.3], [3.5, -28], [9, -27], [8, -25.4], [25.5, -18.2]];
const CONSUL = [[-97.6, -94.2], [-103.6, -69.9], [-106.3, -63.4], [-108.6, -57.8], [-114.5, -43.3], [-140, -22.5], [-168, -14.5], [-199, -13], [-246, -13]];      // the wall round the French consulate, its gate in the third piece
const drive = [[-106.3, -63.4], [-108.6, -57.8], [-134.8, -56.9], [-140.9, -59.4], [-126.9, -90.7], [-121.4, -88.2], [-127.4, -75]];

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
}, {
    id: 'pasteur',                                       // Place de France, the terrace with the cannons (Sour Al Maagazine), Boulevard Pasteur, the Cervantes theatre, Rue de la Liberte
    region: [[-262, -140], [-140, -140], [-140, -299], [190, -299], [190, -130], [340, -60], [340, 100], [285, 150], [170, 200], [-262, 160]],
    auto: true, fill: TOWN, setts: [],
    clear: [[[-98, -96], [-104, -70], [-114.8, -43], [-140, -22], [-168, -14], [-199, -12], [-254, -12], [-246, -76], [-224, -134], [-176, -121], [-118, -100]],       // the consulate's garden
        [[-46, -62], [-20, -78], [24, -72], [88, -100], [60, -60], [112, -84], [58, -30], [30, -6], [-40, -28]],                                                             // the terrace and the garden under it
        [[40, -138], [73, -168], [100, -164], [116, -152], [122, -140], [96, -142], [62, -112]]],                                                                          // the theatre and the ground before it
    lawns: [[[-47, -49], [-33.5, -42.3], [3.5, -28], [9, -27], [8, -25.4], [25.5, -18.2], [31, -13], [44, -23], [54, -32], [50, -58], [24, -74], [-20, -78], [-37, -72], [-46, -58]], [[-98, -94], [-103.6, -69.9], [-114.5, -43.3], [-140, -22.5], [-168, -14.5], [-199, -13], [-250, -13], [-245, -75.6], [-224, -134], [-176, -120], [-118, -99.7]]],
    bare: [[[-130, -60], [-56, -52], [36, -14], [125, 24], [172, 44], [272, 88], [290, 112], [300, 150], [262, 128], [165, 84], [120, 66], [-56, -4], [-130, 6]]],
    paved: [drive, [[-96, -96], [-103.6, -69.9], [-114.5, -43.3], [-140, -22.5], [-168, -14.5], [-199, -13], [-246, -13], [-246, -3], [-199, -3], [-165, -4], [-135, -11], [-106, -34], [-92, -66], [-86, -96]], [[72, -169], [100, -165], [118, -153], [122, -140], [95, -142]], [[-104, -48], [-88, -62], [-74, -46], [-60, -40], [-56, -52], [-46, -48], [-54, -30], [-62, -22], [-80, -12], [-100, -14], [-118, -24]]],
    level: [{ p: TERRACE, line: [[-49.9, -31.3], [-27.8, -21.6], [13.6, -5.5], [73.2, 19.1]] }],
    lots: [
        // ---- landmarks (src/world/places/pasteur.js)
        { id: 'w250943286', ...own(3, 10, [0.913, 0.408], true) },                                                      // 10 the French consulate
        ...walls(CONSUL, 1), ...walls(TERRACE_WALL, 0, 0.55),
        { p: [[-53, -49.7], [-48.2, -61.4], [-45.6, -60.7], [-39.5, -75.7], [-42.8, -77.3], [-55.4, -83], [-57.1, -79.8], [-56, -74.8], [-58.7, -67.6], [-55, -63.7], [-58.8, -52.6]], ...own(5, 11, [0.92, 0.38]) },   // 11 the house of glass with the red-tiled round tower
        { p: [[129.5, 33], [158.2, 41.5], [166.2, 14.6], [137.3, 6.1]], ...own(3, 12, [-0.284, 0.959]) },                    // 12 Dar Al Salaf
        { p: [[73.2, -167], [42, -138.2], [62.8, -115.7], [93.9, -144.5]], ...own(4, 13, [0.736, -0.677]) },              // 13 Gran Teatro Cervantes
        { p: [[106.3, 110.4], [100.9, 112], [91.7, 128.7], [111.1, 139.5], [122.2, 119.2]], ...own(5, 14, [-0.276, -0.96]) },    // 14 Bolsa
        // ---- Place de France
        { id: 'w358563864', ...look(3, 'white', 'white', 'shops', 'bands', 'flat', 2) },                                  // Gran Café de Paris
        { id: 'w358563868', ...look(2, 'white', 'grey', 'shops', 'bands', 'flat', 1) },                                   // Grande Pharmacie Pasteur
        { id: 'w364875377', ...look(5, 'white', 'blue', 'door', 'bands', 'flat') },
        { p: round([[-78.5, -17], [-83.8, -14.5], [-84.2, -12.2], [-83.8, 34.4], [-82.6, 39.4], [-79.1, 41.3], [-61, 39.2], [-59.8, 37.7], [-39.6, -18.2], [-56.1, -24.7]], 8, 8.5, 6), ...look(9, 'white', 'grey', 'shops', 'bands', 'flat') },   // the white house with the round corner
        { id: 'w358563869', ...look(7, 'white', 'brown', 'shops', 'balcon', 'flat', 1) }, { id: 'w358563870', ...look(7, 'off', 'brown', 'shops', 'balcon', 'flat') },   // Café Place de France
        { id: 'w1583780046', ...look(2, 'cream', 'brown', 'plain', 'few', 'tiles') }, { id: 'w1583780047', ...look(2, 'cream', 'brown', 'plain', 'few', 'tiles') },   // the consulate's small houses
        // ---- Boulevard Pasteur, south side from Place de France
        { id: 'w360080933', ...look(7, 'cream', 'grey', 'shops', 'french', 'cornice', 1) }, { id: 'w360080932', ...look(9, 'white', 'grey', 'shops', 'grid', 'flat') },
        { id: 'w360080934', ...look(6, 'white', 'grey', 'shops', 'balcon', 'flat', 1) }, { id: 'w512592271', ...look(6, 'off', 'brown', 'shops', 'french', 'cornice', 1) },
        { id: 'w512592272', ...look(7, 'white', 'blue', 'shops', 'bands', 'flat') }, { id: 'w583087964', ...look(8, 'concrete', 'grey', 'shops', 'grid', 'flat') },
        { id: 'w583088023', ...look(8, 'concrete', 'grey', 'shops', 'grid', 'flat') },                                   // Pharmacie Centrale, BMCI, the passage
        { id: 'w512592269', ...look(6, 'white', 'brown', 'shops', 'balcon', 'flat') }, { id: 'w512592270', ...look(6, 'white', 'brown', 'shops', 'bands', 'flat', 1) },   // Librairie des Colonnes, La Colombe
        // ---- its north side from the terrace
        { p: round([[30.6, -5], [48.7, -18.8], [61.1, -6.9], [56, 4.9]], 0, 6, 5), ...look(6, 'white', 'white', 'shops', 'french', 'cornice', 1) },
        { id: 'w360432818', ...look(5, 'white', 'blue', 'door', 'french', 'cornice') }, { id: 'w583087929', ...look(5, 'cream', 'brown', 'shops', 'shutters', 'cornice') },
        { id: 'w360432819', ...look(6, 'white', 'brown', 'shops', 'balcon', 'flat', 1) }, { id: 'w360079707', ...look(4, 'off', 'brown', 'shops', 'french', 'cornice', 1) },   // Bank of Africa, Café Metropole
        { p: [[158.8, 41.6], [174.7, 46.4], [182, 21.5], [166.9, 17]], ...look(4, 'off', 'brown', 'shops', 'french', 'cornice', 2) },
        { p: round([[179, 57], [182.1, 35.4], [197.8, 34.8], [197.4, 49.4], [234.4, 64.6], [227.4, 74.6]], 0, 6, 5), ...look(8, 'white', 'grey', 'shops', 'balcon', 'flat') },   // the round balconies
        { id: 'w360079709', ...look(3, 'white', 'grey', 'shops', 'bands', 'flat') }, { id: 'w360079713', ...look(6, 'white', 'green', 'shops', 'shutters', 'flat') },
        { id: 'w360079712', ...look(8, 'white', 'brown', 'door', 'bands', 'flat') },                                      // Hôtel Rembrandt
        // ---- the corner with Boulevard Mohammed V
        { p: round([[253.2, 120.9], [269.7, 116.7], [274.6, 136.2], [258.1, 140.5]], 1, 7, 6), ...look(7, 'white', 'green', 'shops', 'balcon', 'flat') },   // Hôtel Flandria
        { p: round([[302.1, 98.6], [289, 108.2], [293.8, 124.8], [308, 119.5], [310.5, 110]], 1, 8, 6), ...look(12, 'white', 'grey', 'shops', 'bands', 'flat') },   // the white tower, its sides in steps
        { p: [[293.8, 124.8], [296.9, 136.7], [313, 130], [308, 119.5]], ...look(9, 'white', 'grey', 'shops', 'bands', 'flat') }, { p: [[296.9, 136.7], [299.8, 147.8], [323.3, 136.1], [319.7, 126.3], [313, 130]], ...look(7, 'white', 'grey', 'shops', 'bands', 'flat') },
        { p: [[302.1, 98.6], [311.3, 91.9], [327.2, 107.5], [324.3, 111.2], [317.2, 119.8], [319.7, 126.3], [313, 130], [308, 119.5], [310.5, 110]], ...look(8, 'white', 'grey', 'shops', 'bands', 'flat') },
        // ---- streets behind
        { id: 'w583388710', ...look(5, 'white', 'blue', 'door', 'french', 'cornice') }, { id: 'w583388711', ...look(4, 'cream', 'brown', 'door', 'french', 'cornice') },
        { id: 'w583388712', ...look(6, 'white', 'brown', 'shops', 'shutters', 'flat') }, { id: 'w583388714', ...look(6, 'off', 'green', 'shops', 'shutters', 'flat') },
        { id: 'w358563503', ...look(4, 'white', 'green', 'shops', 'french', 'cornice') }, { id: 'w358563504', ...look(4, 'cream', 'brown', 'shops', 'french', 'cornice', 1) },
        { id: 'w358563505', ...look(4, 'white', 'blue', 'shops', 'french', 'cornice') }, { id: 'w358563506', ...look(5, 'off', 'brown', 'shops', 'shutters', 'flat', 1) },
        { id: 'w250943292', ...look(3, 'white', 'green', 'plain', 'few', 'tiles') },                                      // Hôtel El Minzah
        { id: 'w238316862', ...look(5, 'white', 'grey', 'door', 'shutters', 'merlons') }, { id: 'w238316874', ...look(5, 'white', 'brown', 'door', 'shutters', 'merlons') }
    ]
}, {
    id: 'mohammed5',                                     // Boulevard Mohammed V down to Place des Nations (the first open ground: the Shell station's forecourt)
    region: [[285, 150], [340, 100], [420, 55], [560, 170], [700, 290], [800, 380], [800, 560], [690, 640], [560, 640], [502, 620], [494, 558], [474, 543], [425, 529], [330, 560], [300, 470], [300, 330], [200, 262], [170, 200]],
    auto: true, fill: TOWN, setts: [],
    clear: [[[562.3, 366.9], [580.6, 374.9], [588.6, 356.6], [570.3, 348.6]], [[655, 432], [706, 450], [702, 484], [680, 494], [662, 490], [654, 470]], [[672, 380], [735, 400], [724, 436], [664, 414]]],                                        // Place des Nations and the esplanade across the boulevard
    bare: [[[270, 98], [300, 128], [318, 178], [392, 258], [442, 298], [512, 338], [496, 374], [428, 326], [368, 286], [294, 198], [262, 128]], [[486, 350], [508, 356], [484, 470], [458, 566], [434, 560], [450, 500], [470, 420]]],
    paved: [[[562.3, 366.9], [580.6, 374.9], [588.6, 356.6], [570.3, 348.6]], [[655, 432], [712, 452], [702, 488], [680, 498], [660, 494], [648, 472]], [[672, 380], [738, 400], [726, 440], [660, 416]], [[486, 346], [498, 350], [492, 372], [462, 352], [452, 330]]],
    lots: [
        { p: [[473.7, 421], [489.1, 359], [471.8, 347.4], [441.3, 400.7]], ...own(3, 20, [0.557, -0.83]) },                    // 20 Bank Al-Maghrib
        { p: [[404.6, 457], [459.6, 471.6], [470, 432.6], [454, 421], [444, 437.5], [440.7, 448.5], [409.2, 440]], ...own(2, 21, [0.25, 0.968]) },   // 21 the court house
        { p: round([[589.5, 401.1], [633.6, 414.6], [664.6, 427.2], [652, 460], [620, 447.6], [580, 434]], 2, 4, 4), ...look(7, 'white', 'brown', 'arches', 'bands', 'flat') },   // the long white block on Place des Nations
        { id: 'w251780450', ...look(9, 'off', 'grey', 'shops', 'grid', 'flat') }, { id: 'w360079715', ...look(8, 'white', 'brown', 'shops', 'balcon', 'flat', 1) },
        { id: 'w360079728', ...look(6, 'white', 'blue', 'shops', 'french', 'cornice') }, { id: 'w360079729', ...look(7, 'white', 'brown', 'shops', 'bands', 'flat') },   // Attijariwafa Bank
        { id: 'w360079730', ...look(6, 'cream', 'brown', 'shops', 'balcon', 'flat') }, { id: 'w512592267', ...look(8, 'cream', 'brown', 'shops', 'balcon', 'flat') },   // Banque Populaire
        { id: 'w512592268', ...look(7, 'white', 'brown', 'shops', 'balcon', 'flat', 1) }, { id: 'w583646237', ...look(5, 'off', 'green', 'shops', 'french', 'cornice') },
        { id: 'w223986278', ...look(4, 'cream', 'grey', 'plain', 'bands', 'cornice') },                                   // the main post office
        { id: 'w583087966', ...look(7, 'white', 'blue', 'shops', 'bands', 'flat') }, { id: 'w512592266', ...look(8, 'white', 'brown', 'shops', 'balcon', 'flat', 1) },
        { p: round([[395.4, 291.2], [413, 306.4], [385.7, 323.2], [377.4, 311.5], [374.2, 306.7], [379, 303]], 1, 5, 4), ...look(8, 'white', 'grey', 'shops', 'bands', 'flat') },
        { id: 'w512592261', ...look(8, 'white', 'grey', 'shops', 'bands', 'flat') }, { id: 'w583087969', ...look(3, 'white', 'grey', 'shops', 'grid', 'flat') },   // BMCI, Banque Populaire
        { p: round([[480.4, 286.6], [447, 301.2], [470, 318.6], [508.2, 341.9], [524.5, 317.7], [502.5, 303.7], [495.7, 316], [479, 305.1], [490.1, 300.8]], 1, 4, 4), ...look(7, 'cream', 'brown', 'shops', 'balcon', 'flat', 1) },   // Café Paradis
        { id: 'w512592257', ...look(8, 'white', 'brown', 'shops', 'bands', 'flat') }, { id: 'w512592259', ...look(7, 'white', 'grey', 'arches', 'bands', 'flat') },   // Café DaVinci
        { id: 'w1260573771', ...look(2, 'cream', 'blue', 'door', 'bands', 'tiles') }, { id: 'w1265914541', ...look(2, 'cream', 'blue', 'door', 'bands', 'tiles') }, { id: 'w1155273753', ...look(2, 'cream', 'blue', 'door', 'bands', 'tiles') },
        { id: 'w583087931', ...look(8, 'white', 'brown', 'shops', 'balcon', 'flat') }, { id: 'w1515597255', ...look(8, 'cream', 'brown', 'shops', 'balcon', 'flat') }
    ]
}, {
    id: 'eglise-francaise',                              // the French church (Notre-Dame de l'Assomption) at the end of Rue Omar Ibn Khattab
    // (the block before it has no house: a garden with trees, so the church closes the view down the street from the boulevard)
    region: [[425, 530], [474, 544], [492, 560], [500, 622], [540, 640], [560, 715], [320, 715], [320, 622], [396, 610]], auto: true, fill: { ...TOWN, side: [3, 6] },
    clear: [[[380, 624], [446, 624], [430, 694], [414, 712], [382, 706]], [[424, 534], [474, 546], [452, 622], [396, 616]]], bare: [[[424, 534], [474, 546], [452, 622], [396, 616]]],
    lawns: [[[424, 534], [474, 546], [452, 622], [396, 616]], [[384, 660], [390, 640], [404, 622], [440, 628], [430, 694], [414, 708], [384, 702]]],
    paved: [[[404, 634], [408, 618], [440, 626], [432, 642]], [[441, 540], [447, 541], [427, 620], [421, 619]]], setts: [], cap: 5,
    lots: [
        { p: [[409.6, 633.5], [426.7, 639.1], [412.3, 683], [395.2, 677.4]], ...own(2, 22, [0.312, -0.95]) },                    // 22 the church
        { id: 'w589049946', ...look(2, 'white', 'brown', 'door', 'shutters', 'tiles') }
    ]
}, {
    id: 'medina',                                        // the medina and the Kasbah inside their walls, and the open ground between the walls and the port
    // (a warren of small houses: what the open maps have there is one blot. The made-up ones stay, cut clear of the ramparts and of the open ground; the known ones come in)
    region: [[-338, -1000], [-338, -905], [-331, -873], [-301, -858], [-289, -852], [-262, -826], [-184, -706], [-139, -638], [-110, -598], [-108, -600], [-62.8, -521.5], [-63.6, -486], [-34, -427], [6, -388], [16, -368], [56, -328], [66, -311], [80, -311],
        [106, -339], [124, -355], [185, -402], [243, -451], [266, -500], [270, -514], [300, -545], [338, -560], [338, -905], [300, -912], [242, -900], [196, -912], [110, -924], [40, -927], [-60, -936], [-200, -947], [-204, -980], [-262, -992], [-300, -975]],
    walks: [{ p: [[-30.1, -827.5], [-33.2, -837], [-35.8, -845], [-35.6, -856], [-38.3, -870], [-38.6, -888], [-40.9, -900.9]], hw: 2 }, { p: [[-40.9, -900.9], [-37.6, -908], [-36.3, -916], [-36.4, -922]] }, { p: [[-36.4, -922], [-33.7, -924.2]] }],
    ramps: [
        // the square of the Kasbah: from the steps of Bab el Assa evenly down to the sea gate
        { p: [[-44, -917], [-33, -917], [-33, -903], [-16, -903], [-16, -889], [-25, -874], [-29, -856], [-25, -836], [-36, -836], [-44, -855], [-51, -857], [-50, -882], [-46, -884]], box: [-52, -916, -14, -840], h: [[-24.4, -24.4], [-20.9, -22.4], [-17.2, -20.2], [-14.9, -16.2]], fade: 13 },
        // the esplanade between the medina's walls and the port
        { p: [[206, -748], [222, -766], [246, -786], [284, -803], [304, -800], [301, -745], [302, -700], [305, -650], [309, -600], [312, -556], [272, -548], [262, -588], [262, -606], [240, -641], [206, -648], [208, -700]], box: [205, -800, 313, -545], fade: 11, open: true,
            h: [[-38.5, -39.5, -42, -44.5, -46.5, -48.2, -48.4], [-38.2, -39.6, -42.6, -45.2, -47.2, -48.5, -48.9], [-38.8, -40.6, -43.8, -46.6, -48.6, -50.2, -50.7], [-38.8, -41, -44, -47, -49.2, -51, -51.6], [-39, -40.8, -42.9, -44.8, -48.6, -50.4, -50.9], [-38.6, -40.2, -41.8, -43.2, -46, -48, -48.6]] }
    ],
    slopes: [{ p: [[-72.2, -863.2], [-51, -861.8], [-44, -861.5], [-38, -855], [-72.2, -857]], a: [[-44, -864, -17.65], [-44, -854, -17.5]], b: [[-72, -864, -16.6], [-72, -856, -16.6]] }],      // before the arcade, to the museum's door
    keep: true, cap: 4, clear: [
        // the esplanade before the walls: no house there in real life, so the medina shows from the port as it does from the ferry
        [[204, -640], [201, -651], [198.8, -658], [203.4, -681.5], [198.8, -699], [190.8, -719], [212, -763.5], [225.5, -775.6], [242.5, -784.8], [250, -796.6], [274, -834], [286, -843.6], [290.6, -837], [285, -824], [287, -816], [303.5, -837], [313, -846.5], [315.6, -857], [315.6, -876], [323.5, -882], [324.5, -890], [321, -898], [337, -898], [337, -855], [322, -812], [304, -770], [302, -730], [307, -660], [311, -600], [314, -548], [269.6, -548], [256.8, -596.8], [263, -600], [259.4, -607.5], [254.2, -605.6], [237, -639.6]],
        // the Petit Socco, and the corner before Palais Zahia
        [[74.9, -544.4], [98.2, -544.1], [108.3, -543.8], [111.2, -541.4], [111.5, -537.7], [111, -534.1], [93, -534.3], [86.6, -533.2], [76.2, -531.4], [75.7, -534.7], [74.7, -542.6]], [[111, -558.4], [124.5, -558.9], [129.5, -554.3], [124.7, -552.4], [121.6, -547.6], [117, -547.4], [114.9, -548.2], [115, -554.8]],
        // the square of the Kasbah, the way to Bab el Bahr, the forecourt of the Chateau York, the passage to the museum's door
        [[-43.8, -921], [-34.2, -921], [-34.2, -904.6], [-15, -904.6], [-14.8, -888], [-20, -886], [-24.5, -874], [-31, -856], [-38, -855], [-51, -855.4], [-72, -857.4], [-72, -863], [-52, -862], [-50.2, -882.5], [-47, -882.2], [-45, -904.5]],
        [[-38.2, -855.5], [-38.2, -845], [-39, -843.4], [-35.6, -842.4], [-33.2, -839.6], [-26, -850.5], [-28, -853], [-32.5, -854.2]],      // the way from Bab el Assa into it
        // before Bab el Assa: the steps
        [[-46, -825.6], [-36, -827.6], [-26, -826], [-17.5, -827.2], [-17, -818], [-26, -812.5], [-31, -814.5], [-36, -812.5], [-46, -815]],
        // Bab Kasbah: the way through, the garden behind the white wall, Place du Tabor
        [[-286, -884], [-272, -886], [-261.5, -887], [-260.5, -871.5], [-286, -874.4]], [[-328, -871.4], [-297.6, -875.4], [-288, -861], [-303, -862.5], [-318, -856]],
        [[-291, -897.6], [-284, -897.6], [-281, -887], [-276, -895], [-262, -929], [-276, -934], [-272, -955], [-284, -949.6], [-296, -925], [-297, -918.6], [-290, -917]]
    ],
    paved: [[[74.9, -544.4], [98.2, -544.1], [108.3, -543.8], [111.2, -541.4], [111.5, -537.7], [111, -534.1], [93, -534.3], [86.6, -533.2], [76.2, -531.4], [75.7, -534.7], [74.7, -542.6]], [[111, -558.4], [124.5, -558.9], [129.5, -554.3], [124.7, -552.4], [121.6, -547.6], [117, -547.4], [114.9, -548.2], [115, -554.8]],
        [[204, -640], [201, -651], [201.5, -658], [206, -681.5], [216, -713], [216, -757], [221, -760], [232, -769], [247, -781], [262, -790], [284, -803], [300, -816], [322, -812], [304, -770], [302, -730], [307, -660], [311, -600], [314, -548], [269.6, -548], [256.8, -596.8], [263, -600], [259.4, -607.5], [254.2, -605.6], [237, -639.6]],
        [[-44, -921], [-34, -921], [-34, -905], [-22, -905], [-21, -892], [-23, -880], [-28, -873.4], [-27, -853], [-28.6, -848], [-33.2, -839.6], [-35.6, -842.4], [-39, -843.4], [-38.2, -855.5], [-51, -855.4], [-72, -857.4], [-72, -863], [-52, -862], [-45, -895], [-44, -905]], [[-46, -825.6], [-36, -827.6], [-26, -826], [-17.5, -827.2], [-17, -818], [-26, -812.5], [-31, -814.5], [-36, -812.5], [-46, -815]],
        [[-292, -884], [-272, -886], [-261.5, -887], [-260.5, -871.5], [-292, -874.4]], [[-291, -897.6], [-284, -897.6], [-281, -887], [-276, -895], [-262, -929], [-272, -931], [-286, -905]], [[200, -640], [234, -637], [250, -605], [244, -601], [215, -586], [201, -601]]],
    lawns: [[[-328, -871.4], [-297.6, -875.4], [-288, -861], [-303, -862.5], [-318, -856]], [[-286, -905], [-272, -931], [-276, -934], [-272, -955], [-284, -949.6], [-296, -925], [-297, -918.6], [-290, -917]],
        [[212.8, -766], [225.5, -777.4], [241.6, -786], [249, -797.4], [273, -835], [285, -844], [289, -838], [283, -826], [277, -816], [284, -803], [262, -790], [247, -781], [232, -769], [221, -760]]],
    setts: [], bare: [],
    lots: [
        // ---- the Kasbah (src/world/places/kasbah.js)
        { p: [[-50.2, -882.5], [-52, -862], [-68, -863.4], [-66.5, -884]], ...own(2, 30, [1, -0.09]) },                      // 30 the palace's front on the square: three horseshoe arches
        { p: [[-47, -882.2], [-45.8, -894.6], [-58, -895.7], [-59.3, -883.3]], ...own(4, 31, [1, -0.09]) },                      // 31 its tall block
        { p: [[-45.8, -894.6], [-45, -904.5], [-52.4, -905.2], [-53.1, -895.3]], ...look(2, 'white', 'brown', 'plain', 'few', 'merlons') },
        { id: 'w955868828', ...look(2, 'white', 'blue', 'door', 'few', 'flat') },
        { p: [[-68.4, -863.3], [-69.5, -885.4], [-82.4, -886.5], [-81.7, -896], [-103, -897.7], [-104.2, -886.1], [-111.8, -886.7], [-113.5, -865.6], [-112, -847.4], [-79, -845.4], [-76, -845.6], [-76, -863.4]], ...look(2, 'white', 'brown', 'plain', 'none', 'merlons') },   // the museum round its courts
        { p: [[-72, -857.6], [-72, -863.2], [-76, -863.4], [-76, -857.4]], ...own(2, 32, [1, -0.05]) },                        // 32 its door at the end of the passage
        { p: [[-72, -857.4], [-51.3, -855.4], [-51.3, -845.6], [-72, -847]], ...look(2, 'white', 'brown', 'door', 'few', 'flat') },
        { p: [[-51.1, -855.4], [-37.8, -855], [-38.2, -844.8], [-51.1, -845.6]], ...own(1, 36, [0, -1]) },                          // 36 the three glazed arches
        { id: 'w956405815', ...own(1, 33, [0.07, 1]) },                                                                    // 33 the mosque of the Kasbah
        { ring: [-83.6, -832.6, 2.7, 8], ...own(6, 34) },                                                                  // 34 its minaret of eight sides
        { id: 'w358805121', ...look(2, 'white', 'blue', 'door', 'few', 'merlons') },
        { p: [[-34, -921], [-9, -921], [-9, -904.6], [-34, -904.6]], ...own(2, 35, [0, 1]) },                                // 35 the Chateau York
        { p: [[-9, -921], [2.2, -921.3], [2.2, -904.6], [-9, -904.6]], ...look(1, 'dirty', 'brown', 'plain', 'none', 'flat') },
        { id: 'w956363541', ...own(2, 37, [-0.25, -0.97]) },                                                                // 37 Borj en-Naam
        { id: 'w1583327811', ...look(2, 'stone', 'brown', 'plain', 'none', 'merlons') }, { id: 'w956516546', ...look(2, 'white', 'brown', 'plain', 'few', 'flat') }, { id: 'w956516547', ...look(3, 'white', 'white', 'door', 'french', 'flat') },
        { p: [[-291.4, -884.6], [-285.4, -884.6], [-284.6, -896.6], [-293.5, -897.6], [-298, -898], [-314.3, -899.1], [-321.3, -891.4], [-312.1, -882.7], [-296, -883.6]], ...own(2, 38, [0, 1]) },       // 38 the bastion before Bab Kasbah
        { p: [[-290, -874], [-284.6, -874], [-276.2, -873], [-269.8, -864.4], [-275.7, -859.4], [-278.6, -863.8], [-286.4, -859.9], [-295.8, -874]], ...look(2, 'ochre', 'brown', 'plain', 'few', 'merlons') },
        { id: 'w1356886206', ...look(1, 'white', 'green', 'door', 'none', 'tiles') },
        // ---- the port side (src/world/places/medina.js)
        { id: 'w359101160', ...own(4, 44, [0.81, 0.584]) },                                                                 // 44 Hotel Continental
        { id: 'w956120422', ...own(1, 45, [0.98, 0.15]) },                                                                  // 45 the white house with the arches at the foot of the wall
        { ring: [283.8, -811, 3.4, 12], ...own(1, 46) },                                                                   // 46 the round tower in its bastion
        { id: 'w359101139', ...look(2, 'white', 'green', 'shops', 'few', 'tiles') }, { id: 'w956120419', ...look(4, 'off', 'blue', 'shops', 'french', 'cornice') },
        // ---- the Grand Mosque
        { p: [[197, -595], [168.6, -574.5], [179, -557], [208.6, -578.6]], ...own(2, 40, [-0.585, -0.811]) },                     // 40 its white walls and its great door on Rue de la Marine
        { p: [[168.4, -574.4], [164, -571.2], [167.2, -566.8], [171.6, -570]], ...own(6, 41, [-0.585, -0.811]) },                // 41 its minaret
        // ---- the Petit Socco
        { id: 'w358239323', ...look(4, 'white', 'brown', 'shops', 'balcon', 'cornice', 3) },                                     // Gran Cafe Central
        { id: 'w358239324', ...look(4, 'white', 'brown', 'shops', 'french', 'cornice', 3) }, { id: 'w358239317', ...look(3, 'cream', 'brown', 'shops', 'french', 'cornice', 1) },
        { id: 'w358239320', ...look(4, 'white', 'brown', 'shops', 'french', 'cornice', 2) }, { id: 'w358239321', ...look(4, 'white', 'brown', 'shops', 'french', 'cornice', 2) },   // Hotel Fuentes
        { id: 'w358239322', ...look(3, 'cream', 'brown', 'shops', 'french', 'cornice', 3) },                                     // Cafe Tingis
        { id: 'w358689898', ...look(3, 'yellow', 'brown', 'shops', 'french', 'cornice', 2) }, { id: 'w358239691', ...look(3, 'white', 'green', 'shops', 'french', 'cornice', 2) },
        { id: 'w358239686', ...own(3, 43, [0, 1]) },                                                                       // 43 Palais Zahia
        { id: 'w358239685', ...look(4, 'white', 'brown', 'door', 'shutters', 'flat') }, { id: 'w358239687', ...look(3, 'white', 'red', 'shops', 'few', 'tiles') }, { id: 'w358239688', ...look(3, 'off', 'brown', 'shops', 'french', 'cornice', 1) },
        { id: 'w358239689', ...look(3, 'white', 'brown', 'shops', 'shutters', 'flat', 1) }, { id: 'w358239690', ...look(4, 'cream', 'brown', 'shops', 'french', 'cornice', 1) }, { id: 'w358240571', ...look(4, 'dirty', 'brown', 'shops', 'shutters', 'cornice', 1) }, { id: 'w358240572', ...look(4, 'cream', 'brown', 'shops', 'french', 'cornice', 1) },
        // ---- Rue Siaghine
        { id: 'w358689902', ...look(3, 'white', 'brown', 'shops', 'french', 'cornice', 2) }, { id: 'w358689901', ...look(3, 'off', 'brown', 'shops', 'shutters', 'cornice', 2) },
        { p: [[10.6, -511.8], [10.6, -506.6], [15.8, -506.6], [15.8, -511.8]], ...own(6, 42, [0, -1]) },                          // 42 the bell tower of the Spanish church
        { id: 'w358689893', ...look(2, 'white', 'red', 'shops', 'french', 'cornice', 3) }, { id: 'w358689894', ...look(3, 'cream', 'red', 'shops', 'shutters', 'cornice', 3) }, { id: 'w358689895', ...look(3, 'white', 'brown', 'shops', 'french', 'cornice', 2) },
        { id: 'w358689896', ...look(2, 'yellow', 'green', 'shops', 'shutters', 'cornice', 2) }, { id: 'w358689897', ...look(3, 'white', 'brown', 'shops', 'french', 'cornice', 2) }
    ]
}];
// a house of this part of town nobody has a photo of: its floors by the street and its size, its look by its seed (area in square metres, cls the street's class)
export function fillLook(PL, seed, a, cls, x, z) {
    let h = (Math.imul((seed >>> 0) + 0x9e37, 2654435761) ^ Math.imul(Math.round(x * 3) + 7919, 40503) ^ Math.imul(Math.round(z * 3) + 104729, 69069)) >>> 0; const R = n => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h % n; };
    R(9); const F = typeof PL.fill === 'function' ? PL.fill(x, z) : PL.fill, q = cls <= 3 ? F.main : a < 110 ? F.small : F.side, n = q[0] + R(q[1] - q[0] + 1), of = l => l[R(l.length)];
    const wa = of(F.walls), sh = of(F.shut), gr = cls <= 3 || R(3) ? 'shops' : 'door', l = look(n, wa, sh, F.ground || gr, of(F.win), of(F.top), R(3) ? 0 : 1);
    return { n, seed: packLook({ ...l.look, v: R(1024) }) };
}

// ---- what the builder asks
const rd = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
let READY = null;
export function realPlaces() {
    if (READY) return READY;
    const osm = new Map(rd('data/osm/tangier-buildings.json.gz').osm.map(b => [b.id, b.g])), ms = rd('data/osm/tangier-footprints.json.gz').ms;
    const line = (g, id) => { if (!g) throw new Error('no outline ' + id); const o = []; for (let i = 0; i < g.length; i += 2) { const p = toXY(g[i], g[i + 1]); o.push([p[0] - ORIGIN[0], p[1] - ORIGIN[1]]); } return o; };
    const levels = new Map(rd('data/osm/tangier-buildings.json.gz').osm.map(b => [b.id, Math.min(20, parseInt(b.t['building:levels'], 10) || 0)]));
    READY = PLACES.concat(process.env.SEA === '0' ? [] : seafront({ look, own }), /[03]/.test(process.env.SEA) ? [] : marchan({ look, own, walls }), /[034]/.test(process.env.SEA) ? [] : districts({ look, own }), process.env.SEA ? [] : cape({ look, own, walls })).map(P => {
        const lots = P.lots.map((l, i) => {
            const p = l.p || (l.ring ? Array.from({ length: l.ring[3] }, (_, k) => [l.ring[0] + Math.cos(k / l.ring[3] * 6.2832) * l.ring[2], l.ring[1] + Math.sin(k / l.ring[3] * 6.2832) * l.ring[2]]) : line(l.id[0] === 'm' ? ms[+l.id.slice(1)].g : osm.get(l.id), l.id));
            return { p, n: l.n, own: !!l.look.own, face: l.face, green: l.green, seed: packLook(l.look.own ? l.look : { ...l.look, v: P.auto ? ((i * 397 + 131) & 1023) + 1024 : (i * 397 + 131) & 2047 }) };
        });
        // every other known outline of the place: a real house on its real ground, its look like its neighbours'
        // (first OpenStreetMap's, then Microsoft's (`ms`: cut to the room the others leave) where OpenStreetMap has none)
        if (P.auto) { const had = new Set(P.lots.map(l => l.id)); for (const [id, g] of [...osm, ...(P.osmOnly ? [] : ms.map((m, i) => ['m' + i, m.g]))]) { if (had.has(id)) continue; const p = line(g); let x = 0, z = 0, a = 0; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; x += c[0]; z += c[1]; a += c[0] * d[1] - d[0] * c[1]; } x /= p.length; z /= p.length; a = Math.abs(a) / 2;
            if (a < (id[0] === 'm' ? 60 : 40) || a > (P.big || 3600) || !pip(P.region, x, z) || P.clear.some(q => pip(q, x, z)) || lots.some(l => pip(l.p, x, z))) continue; const s = id.length * 7 + (+id.slice(1) % 100003), f = fillLook(P, s, a, 4, x, z); const lv = levels.get(id) || 0; lots.push({ p, n: lv || f.n, lv, own: false, seed: f.seed, auto: s, ms: id[0] === 'm' }); } }
        if (P.keep) P.clear.push(...RAMPARTS);
        const b = [1e9, 1e9, -1e9, -1e9]; for (const q of P.region) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }
        return { ...P, lots, box: b };
    });
    return READY;
}
// (step 9) everything outside the places above, as one block of streets sees it: tools/lib/real-rest.mjs; null: not asked for
let REST;
export function restOf(bb, districtAt, rings) {
    if (REST === undefined) { REST = null; if (process.env.REST !== '0') { const B = rd('data/osm/tangier-buildings.json.gz').osm, own2 = (n, id) => { const o = own(n, id); return { ...o, own: true, seed: packLook(o.look) }; };
        REST = makeRest({ osm: new Map(B.map(b => [b.id, b.g])), levels: new Map(B.map(b => [b.id, Math.min(20, parseInt(b.t['building:levels'], 10) || 0)])), rows: new Set(B.filter(b => /^(yes|residential|house|terrace)$/.test(b.t.building) && !Object.keys(b.t).some(k => /^(name|building:levels|amenity|shop|office|leisure|tourism|historic|man_made|landuse)/.test(k))).map(b => b.id)), ms: rd('data/osm/tangier-footprints.json.gz').ms, worship: rd('data/osm/tangier-places.json.gz').places.filter(p => p.t.amenity === 'place_of_worship' && p.t.religion === 'muslim'), places: realPlaces(), districtAt, own: own2, rings }); } }
    return REST && REST(bb);
}
export const inRegion = (P, x, z) => P.rest ? !P.taken(x, z) : pip(P.region, x, z), inClear = (P, x, z) => P.clear.some(q => pip(q, x, z));
export { REAL };
