// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 4) Marchan and Iberia from the real ones: Cafe Hafa on its cliff, the two palaces of the Marchan, Place du Koweit with the Mohammed V
// mosque, the cathedral. The same format as tools/lib/real-places.mjs, which takes these in; game frame: x east, z south, metres.
import { TOP, DEEP, N, X0, S0, S1, H0, DROP } from '../../src/world/places/hafa-line.js';
export const marchan = ({ look, own, walls }) => {
    const END = TOP - DEEP * N, B = H0 - DROP * (N + 1), strip = (z0, y0, z1, y1) => ({ p: [[S0, z0], [S1, z0], [S1, z1], [S0, z1]], a: [[S0, z0, y0], [S1, z0, y0]], b: [[S0, z1, y1], [S1, z1, y1]] });
    const VILLAS = { walls: ['white', 'white', 'white', 'white', 'off', 'off', 'cream', 'cream', 'yellow'], shut: ['green', 'green', 'white', 'brown', 'blue'], win: ['shutters', 'shutters', 'few', 'french'], top: ['flat', 'flat', 'cornice', 'tiles'], main: [2, 3], side: [2, 3], small: [1, 2], ground: 'door' };
    const FLATS = { walls: ['white', 'white', 'white', 'off', 'off', 'cream', 'cream', 'dirty', 'peach'], shut: ['white', 'white', 'grey', 'brown', 'green', 'blue'], win: ['balcon', 'balcon', 'balcon', 'bands', 'shutters', 'grid'], top: ['flat', 'flat', 'cornice'], main: [5, 8], side: [4, 6], small: [2, 3] };
    return [{
        id: 'marchan',                                   // the Marchan: its park, the palaces, the cliff with Cafe Hafa
        region: [[-1420, -1236], [-1330, -1240], [-1215, -1236], [-1150, -1225], [-1060, -1180], [-1000, -1266], [-880, -1266], [-848, -1200], [-800, -1110], [-790, -1000], [-800, -950], [-820, -900], [-1130, -880], [-1150, -960], [-1300, -1010], [-1390, -1050]],
        hills: true, cap: 3, empty: true, auto: true, big: 2600, fill: VILLAS, bare: [[[-985, -1262], [-890, -1262], [-890, -1192], [-985, -1200]], [[-1290, -1112], [-1210, -1085], [-1228, -1046], [-1300, -1062]]], setts: [],
        clear: [[[-956, -1236], [-906, -1236], [-906, -1192], [-920.6, -1192], [-920.6, -1201], [-956, -1203]], [[-1286, -1108], [-1206, -1080], [-1220, -1040], [-1296, -1064]], [[-1209, -1191], [-1176, -1180], [-1184, -1160], [-1205, -1166]]],
        // (open: the ground itself, not only the streets: following the street above, it hung over the lower terraces and hid the sea)
        ramps: [{ open: true, p: [[-1002, TOP], [-872, TOP], [-872, -1262], [-1002, -1262]], box: [-1002, -1262, -872, TOP], fade: 12,
            h: [[-52.6, -52.6, -52.6, -52.6, -52.6, -52.6], [-50, -47, -45.5, -45.5, -46.5, -50], [-34, -36, -36, -36, -35.5, -33], [-17, -24, -25.5, -25.5, -23, -16], [-12.8, H0, H0, H0, H0, -12.2]] }],
        slopes: [strip(-1191.4, -12.3, TOP, H0 - DROP / 2), strip(TOP, H0 - DROP / 2, END, H0 - DROP * (N + 0.5)), { steps: N, a: [[X0, TOP, H0], [S0, TOP, H0]], b: [[X0, END, B], [S0, END, B]] }],
        paved: [[[X0, TOP], [S1, TOP], [S1, -1191.4], [S0, -1191.4], [S0, TOP + 0.1], [X0, TOP + 0.1]], [[X0, END], [S1, END], [S1, TOP], [X0, TOP]], [[-1284, -1090], [-1212, -1066], [-1214, -1059], [-1286, -1083]], [[-1208, -1191], [-1177, -1180], [-1183, -1163], [-1203, -1168]]],
        lots: [
            { id: 'w1583188617', ...own(3, 64, [-0.36, 0.93]) },                    // 64 Dar al-Mandub, the Mendoub's white palace
            { id: 'w361451342', ...own(4, 65, [0.95, 0.31]) },                      // 65 the palace in the Marchan's garden
            { p: [[-966, -1217.5], [-952.4, -1217.5], [-952.4, -1204], [-966, -1204]], ...own(2, 66, [0, -1]) },        // 66 the cafe's house with its open gallery over the sea
            { id: 'w358686351', ...look(2, 'white', 'blue', 'door', 'few', 'flat') }, { id: 'w358686352', ...look(1, 'white', 'blue', 'door', 'few', 'flat') }, { id: 'w358686353', ...look(2, 'white', 'blue', 'door', 'few', 'flat') }, { id: 'w358686354', ...look(2, 'white', 'white', 'door', 'few', 'flat') },
            // the wall in the street with its little door, the walls beside the stairs, the parapet of every terrace (open where the stairs are level with it), the fence along the bottom
            ...walls([[-920.8, -1191.9], [-913.4, -1191.9]], 1), ...walls([[-911.8, -1191.9], [-905.6, -1190.6]], 1), ...walls([[S1 + 0.2, -1192.2], [S1 + 0.2, END]], 0, 0.3), ...walls([[S0 - 0.2, -1192.2], [S0 - 0.2, TOP]], 0, 0.3), ...walls([[X0, TOP], [S0 - 0.2, TOP]], 0, 0.3),
            ...Array.from({ length: N }, (_, k) => walls([[X0, TOP - DEEP * (k + 1) + 0.2], [S0 - 0.3, TOP - DEEP * (k + 1) + 0.2]], 0, 0.3)).flat(), ...walls([[X0 - 0.1, -1218], [X0 - 0.1, END]], 0, 0.3), ...walls([[S0, END + 0.15], [S1, END + 0.15]], 0, 0.3),
            // the palace's fence on the street side, its gate shut
            ...walls([[-1213, -1090], [-1229, -1042]], 1, 0.3)
        ]
    }, {
        id: 'iberia',                                    // Place du Koweit, the Mohammed V mosque, the cathedral, the streets between them
        region: [[-1010, -140], [-1000, -210], [-935, -330], [-860, -385], [-800, -340], [-740, -262], [-640, -300], [-600, -230], [-556, -186], [-520, -110], [-500, -52], [-530, 0], [-560, 24], [-640, 30], [-660, 90], [-690, 130], [-745, 190], [-790, 60], [-812, -10], [-850, -66], [-1000, -20]],
        cap: 7, auto: true, big: 5000, fill: FLATS, bare: [[[-808, -78], [-764, -78], [-776, -10], [-794, -10]]], setts: [],
        clear: [[[-808, -76], [-770, -73.6], [-775.4, -33], [-776.5, -12], [-793, -9], [-800, -40]], [[-596, -168], [-560, -170], [-540, -112], [-530, -90], [-560, -90], [-598, -132]], [[-642, -40], [-584, -40], [-584, 16], [-642, 12]], [[-778, -18], [-640, 4], [-642, 16], [-778, -6]], [[-647, -57], [-632, -54], [-638, -12], [-654, -14]]],
        paved: [[[-808, -76], [-764, -73], [-774, -12], [-793, -9], [-800, -40]], [[-604, -152], [-590, -176], [-562, -172], [-552, -150], [-586, -138]]],
        lots: [
            { id: 'w361452341', ...own(4, 60) }, { id: 'w48611889', ...own(2, 61) }, { id: 'w361452342', ...own(1, 0) },                       // 60 the cathedral; 61 the mosque and its long side hall
            { p: [[-774.4, -73.6], [-766.6, -72.4], [-767.8, -64.6], [-775.6, -65.8]], ...own(14, 62) },                                       // 62 the great minaret, at the corner by the roundabout
            { p: [[-782.2, -36.4], [-772.4, -34.8], [-773.9, -25.4], [-783.7, -27]], ...own(3, 63, [-0.987, -0.159]) },                          // 63 the stone gate to the square
            { id: 'w361452343', ...look(2, 'white', 'white', 'plain', 'few', 'flat') }
        ]
    }];
};
