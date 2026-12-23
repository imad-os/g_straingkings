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
}];
// a house of this part of town nobody has a photo of: its floors by the street and its size, its look by its seed (area in square metres, cls the street's class)
export function fillLook(PL, seed, a, cls, x, z) {
    let h = (Math.imul((seed >>> 0) + 0x9e37, 2654435761) ^ Math.imul(Math.round(x * 3) + 7919, 40503) ^ Math.imul(Math.round(z * 3) + 104729, 69069)) >>> 0; const R = n => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h % n; };
    R(9); const F = PL.fill, q = cls <= 3 ? F.main : a < 110 ? F.small : F.side, n = q[0] + R(q[1] - q[0] + 1), of = l => l[R(l.length)];
    const l = look(n, of(F.walls), of(F.shut), cls <= 3 || R(3) ? 'shops' : 'door', of(F.win), of(F.top), R(3) ? 0 : 1);
    return { n, seed: packLook({ ...l.look, v: R(1024) }) };
}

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
            return { p, n: l.n, own: !!l.look.own, face: l.face, green: l.green, seed: packLook(l.look.own ? l.look : { ...l.look, v: P.auto ? ((i * 397 + 131) & 1023) + 1024 : (i * 397 + 131) & 2047 }) };
        });
        // every other known outline of the place: a real house on its real ground, its look like its neighbours'
        // (first OpenStreetMap's, then Microsoft's (`ms`: cut to the room the others leave) where OpenStreetMap has none)
        if (P.auto) { const had = new Set(P.lots.map(l => l.id)); for (const [id, g] of [...osm, ...ms.map((m, i) => ['m' + i, m.g])]) { if (had.has(id)) continue; const p = line(g); let x = 0, z = 0, a = 0; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; x += c[0]; z += c[1]; a += c[0] * d[1] - d[0] * c[1]; } x /= p.length; z /= p.length; a = Math.abs(a) / 2;
            if (a < (id[0] === 'm' ? 60 : 40) || a > 3600 || !pip(P.region, x, z) || P.clear.some(q => pip(q, x, z)) || lots.some(l => pip(l.p, x, z))) continue; const s = id.length * 7 + (+id.slice(1) % 100003), f = fillLook(P, s, a, 4, x, z); lots.push({ p, n: f.n, own: false, seed: f.seed, auto: s, ms: id[0] === 'm' }); } }
        const b = [1e9, 1e9, -1e9, -1e9]; for (const q of P.region) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }
        return { ...P, lots, box: b };
    });
    return READY;
}
export const inRegion = (P, x, z) => pip(P.region, x, z), inClear = (P, x, z) => P.clear.some(q => pip(q, x, z));
export { REAL };
