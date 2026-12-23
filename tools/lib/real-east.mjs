// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 5) Malabata with Villa Harris, Casabarata with its market, Bni Makada with its market, the way in by the Rabat road. Hardly a photo of these
// exists that may be used: the outlines and the names are OpenStreetMap's, the houses are what such streets look like. The same format as tools/lib/real-places.mjs, which takes these in.
import { ROWS, rowPts } from '../../src/world/places/souk-rows.js';
export const districts = ({ look, own }) => {
    const VILLAS = { walls: ['white', 'white', 'white', 'off', 'off', 'cream', 'peach'], shut: ['white', 'brown', 'green', 'blue', 'grey'], win: ['shutters', 'french', 'few', 'grid'], top: ['flat', 'flat', 'cornice', 'tiles'], main: [2, 3], side: [2, 3], small: [1, 2], ground: 'door' };
    const POPULAR = { walls: ['white', 'white', 'off', 'cream', 'cream', 'yellow', 'peach', 'dirty', 'dirty', 'concrete'], shut: ['brown', 'brown', 'white', 'grey', 'green', 'blue'], win: ['balcon', 'shutters', 'shutters', 'bands', 'few'], top: ['flat', 'flat', 'cornice'], main: [3, 5], side: [2, 4], small: [2, 3] };
    const NEW = { walls: ['white', 'white', 'off', 'cream', 'peach', 'dirty'], shut: ['white', 'grey', 'brown', 'blue'], win: ['balcon', 'balcon', 'grid', 'bands'], top: ['flat'], main: [4, 6], side: [3, 5], small: [2, 3] };
    const min = (x, z, r, n) => ({ p: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], ...own(n, 76) }), ST = ['cream', 'dirty', 'off', 'ochre', 'peach', 'concrete'], SH = ['blue', 'green', 'grey', 'brown', 'white', 'red'];
    return [{
        id: 'malabata',                                  // the hotels by the beach, the Palais des Arts, the park with Villa Harris, the villas east of it
        region: [[3950, -230], [4030, -330], [4100, -370], [4270, -545], [4400, -700], [4520, -725], [4600, -640], [4660, -560], [4660, 40], [4480, 20], [4420, -60], [4180, 60], [4020, -110]],
        cap: 3, empty: true, auto: true, big: 9000, fill: VILLAS, bare: [], setts: [], clear: [[[4095, -478], [4120, -478], [4120, -470], [4095, -470]]], paved: [[[4272, -240], [4286, -248], [4306, -214], [4322, -200], [4308, -194], [4290, -210]]],
        lots: [
            { id: 'w1225793300', ...own(3, 70, [-0.87, 0.49], true) },                                                                                    // 70 Villa Harris
            { id: 'w1225793305', ...look(8, 'white', 'white', 'door', 'balcon', 'flat') }, { id: 'w1225793303', ...look(5, 'white', 'white', 'door', 'balcon', 'flat') }, { id: 'w1225793306', ...look(2, 'white', 'grey', 'door', 'grid', 'flat') }, { id: 'w1225793309', ...look(1, 'white', 'grey', 'door', 'grid', 'flat') },   // the Movenpick and its casino
            { id: 'w1225793310', ...look(3, 'off', 'grey', 'door', 'grid', 'flat') }, { id: 'w1225793302', ...look(4, 'white', 'blue', 'door', 'balcon', 'flat') },                                          // the Palais des Arts, the Hotel Tarik
            { id: 'w475702846', ...own(2, 75) }, min(4577.5, -532, 1.9, 9)                                                                                    // Masjid Malabata
        ]
    }, {
        id: 'casabarata',                                // the market: rows of covered stalls, the arcades; the streets round it
        region: [[-1330, 1560], [-1230, 1520], [-1100, 1490], [-840, 1490], [-690, 1520], [-650, 1640], [-640, 1780], [-600, 1900], [-560, 1990], [-640, 2110], [-760, 2190], [-900, 2230], [-1060, 2180], [-1180, 2080], [-1310, 1960]],
        cap: 5, auto: true, big: 3600, fill: POPULAR, bare: [[[-1095, 1690], [-870, 1630], [-790, 1870], [-860, 2010], [-985, 2010]]], setts: [],
        clear: [[[-1094, 1698], [-1010, 1668], [-868, 1632], [-838, 1697], [-792, 1840], [-780, 1870], [-804, 1890], [-898, 1926], [-862, 2003], [-980, 2008], [-1034, 1878]], [[-1112, 1580], [-1045, 1575], [-1040, 1650], [-1070, 1662], [-1112, 1645]]],
        lots: [
            { p: [[-815.5, 1795], [-803.5, 1791.5], [-790.5, 1836], [-802.5, 1839.5]], ...own(2, 74, [-0.96, 0.28]) },                                          // 74 the arcades
            { id: 'w451631293', ...own(3, 75) }, min(-1103.5, 1602, 2.3, 13),                                                                                 // Mosquee Tariq Ibn Ziad
            ...ROWS.map((r, k) => ({ p: rowPts(r), ...look(1, ST[(k * 7 + 3) % 6], SH[(k * 5 + 1) % 6], 'stalls', 'none', 'flat', k % 3 ? 3 : 1) }))
        ]
    }, {
        id: 'makada',                                    // Bni Makada: the market hall, the park, the avenue
        region: [[-80, 2900], [-20, 2720], [20, 2600], [160, 2560], [420, 2560], [620, 2600], [640, 2800], [660, 3010], [620, 3180], [420, 3260], [200, 3290], [20, 3230], [-60, 3100]],
        cap: 4, auto: true, big: 3000, fill: POPULAR, bare: [], setts: [], clear: [[[96, 2965], [122, 2958], [140, 2985], [142, 3006], [126, 3018], [104, 3000]], [[318, 2846], [440, 2830], [452, 2960], [318, 2966]]],
        lawns: [[[106, 2978], [116, 2972], [126, 2984], [130, 2996], [122, 3002], [110, 2994]]],
        lots: [{ id: 'w1489774135', ...look(1, 'cream', 'green', 'stalls', 'none', 'flat', 3) }, { id: 'w1097951442', ...look(2, 'white', 'grey', 'door', 'bands', 'flat') }]
    }, {
        id: 'rabat',                                     // the way in by the Rabat road: the big shops, the roundabout with its palms
        region: [[-3245, 3790], [-3170, 3720], [-3010, 3690], [-2880, 3560], [-2800, 3450], [-2700, 3470], [-2560, 3560], [-2440, 3700], [-2440, 3900], [-2620, 3930], [-2800, 3930], [-2830, 4030], [-3000, 4030], [-3245, 3960]],
        cap: 6, auto: true, big: 3600, fill: NEW, bare: [], setts: [], clear: [[[-2697, 3650], [-2677, 3642], [-2657, 3650], [-2653, 3668], [-2660, 3685], [-2678, 3691], [-2695, 3684], [-2702, 3667]], [[-2800, 3626], [-2780, 3622], [-2760, 3664], [-2778, 3674]]],
        lawns: [[[-2690, 3654], [-2677, 3648], [-2664, 3654], [-2659, 3667], [-2665, 3679], [-2678, 3685], [-2690, 3679], [-2695, 3667]]],
        lots: [{ id: 'w205678468', ...look(2, 'white', 'grey', 'plain', 'none', 'flat') }, { id: 'w581896575', ...look(2, 'white', 'grey', 'door', 'none', 'flat') }, { id: 'w581896576', ...look(2, 'grey', 'blue', 'door', 'none', 'flat') }, { id: 'w1276334920', ...look(2, 'white', 'red', 'door', 'none', 'flat') }]
    }];
};
