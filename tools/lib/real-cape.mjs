// (step 8 of docs/XBOX_TV_PLAN.md, item 3, group 6) The Atlantic side: Cap Spartel with its lighthouse, the Caves of Hercules, the Perdicaris villa in its wood; and the Grand Stade.
// The same format as tools/lib/real-places.mjs, which takes these in; game frame: x east, z south, metres; heights: 0 is 59 m above the sea, the water is at -57.6.
import { CAVE, caveSide, HALL, hallSide } from '../../src/world/places/cave-line.js';
import { STADE } from '../../src/world/places/stade-line.js';
export const cape = ({ look, own, walls }) => {
    const VILLAS = { walls: ['white', 'white', 'white', 'off', 'cream', 'stone'], shut: ['blue', 'green', 'brown', 'white'], win: ['shutters', 'few', 'french'], top: ['flat', 'flat', 'tiles'], main: [1, 2], side: [1, 2], small: [1, 1], ground: 'door' };
    const FORT = [[-10132, -1168], [-10086, -1172], [-10068, -1166], [-10062, -1130], [-10082, -1092], [-10104, -1050], [-10128, -1046], [-10141, -1056], [-10132, -1100]];
    // a path of paving along a line: one strip for each piece of it
    const ribbon = (L, w) => L.slice(1).map((b, i) => { const a = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1] * w / 2, u[0] * w / 2], e = w * 0.3; return [[a[0] - u[0] * e + n[0], a[1] - u[1] * e + n[1]], [b[0] + u[0] * e + n[0], b[1] + u[1] * e + n[1]], [b[0] + u[0] * e - n[0], b[1] + u[1] * e - n[1]], [a[0] - u[0] * e - n[0], a[1] - u[1] * e - n[1]]]; });
    const COURT = [[-10130.9, -1054.3], [-10114.6, -1075.5], [-10104, -1092], [-10097.7, -1108], [-10094, -1124], [-10090, -1141], [-10092, -1166], [-10108, -1167.6], [-10127, -1160], [-10124, -1136], [-10117, -1112], [-10121, -1086], [-10137.2, -1055.4]];
    // the tower stands in the middle of the fort's north wall, square, in line with it
    const T = [-10109.4, -1156.6], u = [0.948, -0.32], tower = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => [T[0] + (u[0] * a - u[1] * e) * 3.3, T[1] + (u[1] * a + u[0] * e) * 3.3]);
    const quad = (i) => ({ p: [caveSide(i, 1, 0.4), caveSide(i + 1, 1, 0.4), caveSide(i + 1, -1, 0.4), caveSide(i, -1, 0.4)], a: [[...caveSide(i, 1), CAVE[i][3]], [...caveSide(i, -1), CAVE[i][3]]], b: [[...caveSide(i + 1, 1), CAVE[i + 1][3]], [...caveSide(i + 1, -1), CAVE[i + 1][3]]] });
    const unseen = (L) => L.map(l => ({ ...l, look: { own: 1, v: 86 } })), side = (s) => CAVE.map((_, i) => caveSide(i, s, 0.65)), E = CAVE.length - 1;
    // (0.85.0) the second hall: its floor, its walls, and the doorway to it in the first hall's south wall (between the line's points 3 and 4)
    // (0.65, was 0.45: the floor's quads reach to 0.4; a rim of 5 cm fell together where two tiles meet and hung over the floor)
    const hall = (s) => HALL.map((_, i) => hallSide(i, s, 0.65)), H = HALL.length - 1, HQ = (i) => ({ p: [hallSide(i, 1, 0.4), hallSide(i + 1, 1, 0.4), hallSide(i + 1, -1, 0.4), hallSide(i, -1, 0.4)], a: [[...hallSide(i, 1), HALL[i][3]], [...hallSide(i, -1), HALL[i][3]]], b: [[...hallSide(i + 1, 1), HALL[i + 1][3]], [...hallSide(i + 1, -1), HALL[i + 1][3]]] });
    const S3 = caveSide(3, 1, 0.3), S4 = caveSide(4, 1, 0.3), door = (t) => [S3[0] + (S4[0] - S3[0]) * t, S3[1] + (S4[1] - S3[1]) * t], south = CAVE.map((_, i) => caveSide(i, 1, 0.3)), HE = HALL[H], HB = HALL[H - 1], hl = Math.hypot(HE[0] - HB[0], HE[1] - HB[1]) / 0.9, back = (s) => { const p = hallSide(H, s, 0.3); return [p[0] - (HE[0] - HB[0]) / hl, p[1] - (HE[1] - HB[1]) / hl]; };      // (the solid walls: their faces 15 cm inside the floor's edge, where the rock is drawn)
    return [{
        id: 'spartel',                                   // Cap Spartel: the lighthouse on its low fort, the white house by the gate, the terraces
        region: [[-10235, -1245], [-10040, -1245], [-10030, -1060], [-10060, -990], [-10082, -880], [-10130, -860], [-10212, -905], [-10216, -1000]],
        hills: true, cap: 2, empty: true, auto: true, fill: VILLAS, bare: [FORT, [[-10150, -1062], [-10128, -1062], [-10128, -1040], [-10150, -1040]]], setts: [], clear: [], paved: ribbon(COURT, 3.6),
        ramps: [{ open: true, p: FORT, box: [-10141, -1172, -10062, -1046], fade: 14, h: [[-2, -2], [-2, -2], [-1.6, -1.6], [1.2, 1.2], [3.2, 3.2], [3.6, 3.6]] }],
        walks: [{ p: COURT, hw: 2 }],
        lots: [
            { id: 'w250932623', ...own(2, 80, [0.27, 0.96]) }, { p: tower, ...own(7, 81, [0.27, 0.96]) }, { id: 'w361451328', ...own(1, 82, [-0.6, -0.8]) },
            { id: 'w361451329', ...look(1, 'white', 'green', 'door', 'few', 'tiles') }, { id: 'w361451330', ...look(1, 'white', 'green', 'door', 'few', 'tiles') }, { id: 'w1435058339', ...look(1, 'white', 'brown', 'door', 'few', 'flat') },
            // the parapet round the platform over the sea
            ...walls([[-10131.6, -1130], [-10131.6, -1167.6], [-10086.2, -1171.6], [-10068.4, -1165.6], [-10062.6, -1131]], 0, 0.4)
        ]
    }, {
        id: 'caves',                                     // the Caves of Hercules: the square, the terraces over the rocks, the way down, the hall, the opening on the sea
        region: [[-11600, 2230], [-11500, 2215], [-11440, 2170], [-11360, 2170], [-11350, 2260], [-11395, 2330], [-11410, 2470], [-11520, 2470], [-11530, 2390], [-11600, 2350]],
        shore: [[...[3, 4, 5, 6, 7].map(i => caveSide(i, 1, 3.4)), caveSide(8, 1, 1.2), caveSide(8, 1, -3), ...[7, 6, 5, 4, 3].map(i => caveSide(i, 1, -5))]],
        hills: true, cap: 2, empty: true, auto: true, fill: VILLAS, bare: [[[-11580, 2255], [-11462, 2255], [-11462, 2350], [-11580, 2350]]], setts: [], clear: [[...side(1), ...side(-1).reverse()], [...hall(1), ...hall(-1).reverse()]],
        paved: [[[-11509.5, 2283.7], [-11493.3, 2266], [-11472.5, 2284.9], [-11481.5, 2294.9], [-11488.8, 2303.8], [-11506.8, 2287.1]], [[-11506.8, 2287.1], [-11488.8, 2303.8], [-11489, 2324], [-11503.2, 2324], [-11503.2, 2312], [-11508, 2300]], [...side(1), ...side(-1).reverse()], [...hall(1), ...hall(-1).reverse()]],
        slopes: [{ steps: 11, ...{ a: quad(0).a, b: quad(0).b } }, { steps: 14, ...{ a: quad(1).a, b: quad(1).b } }, ...CAVE.slice(2, -1).map((_, i) => quad(i + 2)), ...HALL.slice(0, -1).map((_, i) => HQ(i)),
            // the terrace before the way in, level with its first step
            { p: [[-11506.8, 2287.1], [-11488.8, 2303.8], [-11489, 2324], [-11503.2, 2324], [-11503.2, 2312], [-11508, 2300]], a: [[-11506.8, 2290, -47.1], [-11488.8, 2300, -47.1]], b: [[-11503, 2318, -47.3], [-11489, 2318, -47.3]] }],
        walks: [{ p: [[-11467.1, 2282.6], [-11484, 2286], [-11494, 2296], [-11497, 2310], [-11499, 2318], ...CAVE.slice(0, -1).map(c => [c[0], c[1]]), ...CAVE.slice(4, -2).reverse().map(c => [c[0], c[1] + 0.8]), ...HALL.slice(0, -1).map(c => [c[0], c[1]]), ...HALL.slice(0, -2).reverse().map(c => [c[0] + 0.4, c[1] - 0.6]), ...CAVE.slice(1, 4).reverse().map(c => [c[0], c[1] + 0.8]), [-11497.5, 2319], [-11495, 2309], [-11492, 2296], [-11482, 2284], [-11467.1, 2282.6]], hw: 1.4 }],
        lots: [
            { id: 'w667106999', ...look(2, 'cream', 'blue', 'arches', 'few', 'flat') }, { p: [caveSide(0, 1, 0.7), caveSide(0, 1, 3.2), [caveSide(0, 1, 3.2)[0] - 2, caveSide(0, 1, 3.2)[1]], [caveSide(0, 1, 0.7)[0] - 2, caveSide(0, 1, 0.7)[1]]], ...own(1, 83, [1, 0]) },
            ...unseen(walls([...south.slice(0, 4), door(0.55)], 1, 0.9)), ...unseen(walls([door(0.97), ...south.slice(4)], 1, 0.9)),
            ...unseen(walls(HALL.slice(1).map((_, i) => hallSide(i + 1, 1, 0.3)), 1, 0.9)), ...unseen(walls(HALL.slice(1).map((_, i) => hallSide(i + 1, -1, 0.3)), 1, 0.9)), ...unseen(walls([door(0.55), hallSide(1, 1, 0.3)], 1, 0.9)), ...unseen(walls([door(0.97), hallSide(1, -1, 0.3)], 1, 0.9)),      // (the doorway's two jambs: open, he stepped into the rock and was lifted to the ground over it)
            ...unseen(walls([back(1), back(-1)], 0, 0.9)), ...unseen(walls([hallSide(H, 1, 0.3), hallSide(H, -1, 0.3)], 0, 0.9)),      // (the second one: over the slot behind the end wall, or he falls in from the terrace)
            ...unseen(walls(CAVE.map((_, i) => caveSide(i, -1, 0.3)), 1, 0.9)), ...unseen(walls([caveSide(E - 1, 1, 0.45), caveSide(E - 1, -1, 0.45)], 0, 0.6)),      // (drawn by caves.js)
            // the parapet of the terraces, over the rocks
            ...walls([[-11510.2, 2283.5], [-11508.4, 2300], [-11504.2, 2312.4], [-11504, 2315.6]], 0, 0.5), ...walls([[-11504, 2321], [-11503.4, 2324.4], [-11489, 2324.4]], 0, 0.5)
        ]
    }, {
        id: 'perdicaris',                                // the white villa of the Perdicaris park, on its paved forecourt over the Strait
        region: [[-6040, -1330], [-5940, -1330], [-5935, -1215], [-6040, -1215]],
        hills: true, cap: 2, empty: true, auto: false, fill: VILLAS, bare: [[[-6020, -1300], [-5958, -1300], [-5958, -1226], [-6020, -1226]]], setts: [], clear: [], paved: [[[-6016, -1262], [-5962, -1262], [-5962, -1230], [-6016, -1230]]],
        ramps: [{ open: true, p: [[-6018, -1296], [-5960, -1296], [-5960, -1228], [-6018, -1228]], box: [-6018, -1296, -5960, -1228], fade: 18, h: [[127.4, 127.4], [128.2, 128.2], [128.7, 128.7], [129.2, 129.2]] }],
        lots: [
            { p: [[-6004, -1282], [-5976, -1282], [-5976, -1266], [-6004, -1266]], ...own(3, 84, [0, 1]) },
            ...walls([[-6017.6, -1229], [-6017.6, -1295], [-5961, -1295], [-5961, -1240]], 0, 0.5)
        ]
    }, {
        id: 'stade',                                     // the Grand Stade as it is since 2025: a white ring of steel over the stands, no running track
        region: [[-4370, 4190], [-4010, 4190], [-3995, 4590], [-4370, 4590]],
        cap: 1, empty: true, auto: true, fill: { ...VILLAS, walls: ['white', 'off'], win: ['few'], top: ['flat'], main: [1, 1], side: [1, 1] },      // (the small houses round it: gates, ticket windows)
        // (aprons: the car parks)
        aprons: [[[-4440, 4130], [-3920, 4130], [-3920, 4640], [-4440, 4640]]], bare: [[[-4345, 4205], [-4020, 4205], [-4010, 4560], [-4345, 4560]]], setts: [], clear: [], paved: [[[-4345, 4205], [-4020, 4205], [-4010, 4560], [-4345, 4560]]],
        // the stadium stands level, its hill meets the ground round it 100 m away (heights over the box, north to south)
        ramps: [{ open: true, p: [[-4450, 4120], [-3910, 4120], [-3910, 4650], [-4450, 4650]], box: [-4450,4120,-3910,4650], fade: 4, h: [
            [4.5, 4.5, 3.8, 3.3, 2.7, 1.9, 1.4, 0.4, -0.2, 0, -0.1, 1.1, 1.6, 2.1, 2.6, 2.6, 2.7, 3.1, 4],
            [6.1, 5.9, 5.3, 4.7, 3.6, 3, 2.2, 1.2, 1, 1.1, 1, 0.9, 1.2, 1.4, 2.5, 2.7, 2.6, 1.9, 2.7],
            [7.7, 7.3, 6.5, 6.2, 4.9, 4.8, 5.2, 5.9, 6.7, 7, 6.4, 5, 2.3, 0.9, 0.9, 1, 0.8, 0.2, 0.7],
            [8, 7.8, 7.3, 7.5, 7.6, 8.2, 8.9, 9.4, 9.5, 9.5, 9.5, 9.2, 7.3, 3.5, -0.1, -0.7, -0.6, 0, -0.1],
            [8.3, 8.3, 8.4, 8.6, 9.2, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 7.5, 2.4, -0.8, -0.6, 0, 0.1],
            [9.4, 9.4, 9.3, 9.4, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.4, 6, 1.3, 0.5, 0.3, 0.3],
            [10.2, 10.3, 10.3, 9.6, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 8.4, 4.8, 2.2, 1.2, 0.3],
            [11.5, 11.2, 10.5, 9.6, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.4, 7.2, 4, 1.9, -0.4],
            [13.2, 11.2, 9, 9.4, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9, 6.1, 3.6, 0.2],
            [13.6, 9.7, 7.3, 9.1, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.7, 7.9, 4.8, 1.1],
            [11.2, 7.7, 6, 8.6, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.8, 7.7, 4.7, 1.6],
            [6.8, 5.2, 4.1, 7.6, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.3, 6.2, 4.2, 2.3],
            [3.9, 2.7, 1.5, 5.1, 9.3, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 8.4, 5.2, 4, 3.4],
            [2, 0.8, 0, 2.8, 8.1, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.4, 6.7, 3.1, 3.4, 4.1],
            [2.6, 0.7, 1.3, 2.3, 5.8, 9.2, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 9.5, 7.8, 3.5, 2, 2.4, 3.8],
            [4.6, 3.1, 3.2, 3.9, 4.1, 6.9, 9.2, 9.5, 9.5, 9.5, 9.5, 9.5, 9.4, 8.2, 4.3, 1.1, 1.3, 2.5, 3.2],
            [6.5, 5.7, 5.3, 4.3, 3.1, 4, 5.6, 7.6, 8.6, 8.7, 8.5, 7.9, 7, 4.5, 2.1, 1, 1, 1.7, 2.4],
            [7.8, 6.8, 6.5, 5, 3.8, 2.8, 0.8, 0.9, 2.3, 2.3, 2.6, 3.4, 3.4, 3, 2.2, 1, 0.1, 0.3, 0.5],
            [7.4, 7.5, 6.9, 6.1, 4.9, 2.8, -0.5, -2.1, -3.1, -2.6, -1.4, 0.3, 2, 2.5, 1.5, 0.2, -0.2, -0.9, -0.8]] }],
        lots: [{ p: STADE(1, 28), ...own(13, 85, [1, 0]) }]
    }];
};
