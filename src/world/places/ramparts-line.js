// (step 8 of docs/XBOX_TV_PLAN.md, group 2) Where the ramparts and their gates stand: numbers only, read by the game (ramparts.js) and by the builder (tools/lib/real-places.mjs,
// which keeps every made-up house clear of them). The line is OpenStreetMap's (w48611430, w956325976), moved off the game's streets where those are wider than in life. Game frame: x east, z south, metres.
export const RUB = [212, 188, 148], T = 1.5;                       // its stone; how thick it is
const OLD = [204, 190, 160];
// each stretch: the points (the way they run, outside is on the right), h = metres over the ground inside, teeth 1 / 0, slope: how far its foot stands out
export const RUNS = [
    // the sea side, from the port's corner to Bab el Bahr and the Borj en-Naam
    { p: [[240.9, -891.9], [194.1, -903.7], [187.1, -891.5], [160.8, -904.4], [149.1, -904.8], [143.5, -906.6]], h: 1.3, teeth: 1, slope: 1.2 },
    { p: [[139.6, -907.1], [135.6, -906], [120.4, -907.1], [114.6, -908.1], [107.4, -912.1], [79.4, -918.4], [46.6, -912.3], [40.7, -913], [1.8, -920.5], [-21.6, -920.6], [-33.6, -919.7]], h: 1.4, teeth: 1, slope: 1.2 },
    { p: [[-39, -919.8], [-63.7, -923.9], [-128.7, -930.5], [-209.2, -935.9], [-208.1, -942], [-209.9, -942.1], [-204.5, -969.4], [-253.9, -981], [-259.1, -980.9], [-262.5, -977.3], [-272.2, -956.9], [-274.6, -948.7], [-285.2, -950.5], [-292.3, -924.9], [-297.7, -925.7], [-298.6, -918.7], [-290.3, -917.8], [-293.5, -898]], h: 2.2, teeth: 1, slope: 1.3 },
    // from Bab Kasbah down behind Rue de la Kasbah and Rue d'Italie
    { p: [[-290.3, -874.7], [-296.8, -873.9], [-293.6, -869.8], [-286.7, -859.1], [-278.9, -863], [-266.2, -847.2], [-259.4, -828.4], [-244.5, -804]], h: 4.6, teeth: 1, slope: 0.7 },
    { p: [[-241.4, -799], [-182.1, -707.5], [-141.3, -652.8], [-136.6, -644]], h: 4.6, teeth: 1, slope: 0.7 },
    { p: [[-134.4, -640], [-99.5, -586.2], [-77.3, -543.8]], h: 4.6, teeth: 1, slope: 0 },
    { p: [[-74.8, -539.4], [-65.8, -526.1], [-63.6, -521.5], [-62.9, -515.3], [-63.5, -489.8]], h: 4.6, teeth: 0, slope: 0 },
    // the south: over Rue du Portugal, from the American steps to the port
    { p: [[-60.5, -480.8], [-34, -427.3], [19.6, -371], [58.9, -332.3], [67.8, -324.2]], h: 4.8, teeth: 0, slope: 0.4 },
    { p: [[76.4, -326.2], [87, -333.9], [97.1, -342.2]], h: 5.2, teeth: 1, slope: 0.6 },
    { p: [[102.8, -347.1], [146.6, -382.8], [205, -429.6], [220, -442.5], [232.7, -454.8]], h: 5.2, teeth: 1, slope: 0.7 },
    { p: [[236.8, -458.3], [246.3, -466.5], [261.5, -500.9], [264.2, -511], [249.5, -528.5], [246.2, -533.8]], h: 4.8, teeth: 1, slope: 0.4 },
    // the port side (it runs the other way: outside on the left)
    { p: [[271.7, -533.3], [254.6, -598.3], [251.4, -596.5], [247.6, -595.8]], h: 5.6, teeth: 1, slope: 0.9, left: 1 },
    { p: [[242.6, -600.1], [246.4, -603.7], [250.8, -606.2], [234.8, -637.4], [203.4, -643.6]], h: 5.4, teeth: 1, slope: 1.0, left: 1, guns: [[247, -616], [242, -625.5], [230, -636], [219, -638.2]] },
    { p: [[195.7, -662], [198, -672], [200.2, -681.5], [196.1, -697.8], [192.8, -702], [190.6, -707.7], [187.6, -719.1], [191.6, -729], [194.4, -733.7]], h: 8.2, teeth: 0, slope: 1.6, left: 1 },
    { p: [[196, -737.2], [209.2, -765.1], [223.8, -778], [240.4, -787.2], [271.6, -836.1], [285.4, -846.7], [292.1, -844.7]], h: 8.2, teeth: 0, slope: 1.6, left: 1 },
    // Dar el Baroud, the battery at the port's corner
    { p: [[303.6, -840.1], [310.3, -848.2], [310.2, -855.1], [313, -856.4], [313.1, -877.5], [318.8, -880.9], [321.2, -884.3], [321.5, -889.5], [318.8, -894.4], [315.7, -896.3], [311.6, -897.2], [306.7, -896.1], [302.8, -892.9], [302.2, -888.2], [303.2, -885.1], [272.7, -870], [240.9, -891.9]], h: 3.4, teeth: 1, slope: 0.8, guns: [[317.5, -883.5], [319, -889], [314, -893.5]] },
    // Bab el Assa: the wall at both sides of the gate, the bastion on its right
    { p: [[-46.5, -826.3], [-35.7, -828.6]], h: 5.2, teeth: 1, slope: 0, col: [200, 172, 128] },
    { p: [[-26.7, -830.6], [-25.6, -830.8], [-24.7, -826.6], [-18, -828], [-17, -832.7]], h: 5.8, teeth: 1, slope: 0, col: [200, 172, 128] },
    // the wall between the square of the Kasbah and the houses under it (its near side is the square's)
    { p: [[-21.9, -889.6], [-23.8, -880], [-28.9, -873.6], [-31.6, -858.6]], h: 3.6, teeth: 1, slope: 0, thin: 0.9 }
];
// ---- the gates. [x, z]: the middle of the way through; (tx, tz): along the wall, so that (tz, -tx) looks out of the gate's front; w, d: how wide and deep the whole is; o: half the way's width; h: over the ground
// kind: 'point' a pointed arch in a frame of brick, 'horse' a horseshoe with a band of teeth, 'plain' a round one; from, to: how far the wall goes on at each side of it
export const GATES = [
    { x: -289.2, z: -879.5, tx: 0.08, tz: -0.997, w: 10.5, d: 6.5, o: 2.5, h: 9.2, arch: 4.6, kind: 'point', col: [206, 194, 168] },                       // Bab Kasbah, before Place du Tabor
    { x: -36.3, z: -919.6, tx: -1, tz: 0.02, w: 5.2, d: 1.6, o: 1.25, h: 4.4, arch: 3.0, kind: 'plain', col: RUB },                                        // Bab el Bahr, over the strait
    { x: -17.4, z: -890.6, tx: 0.995, tz: -0.1, w: 9.6, d: 2.2, o: 2.3, h: 5.4, arch: 3.9, kind: 'point', col: OLD },                                           // Bab Haha
    { x: -31.2, z: -829.6, tx: -0.978, tz: 0.208, w: 9.2, d: 3.0, o: 1.35, h: 6.6, arch: 3.9, kind: 'horse', col: [200, 172, 128] },                         // Bab el Assa
    { x: 244.1, z: -597.6, tx: 0.482, tz: 0.876, w: 8.0, d: 3.2, o: 2.7, h: 6.4, arch: 4.6, kind: 'point', col: RUB },                                             // Bab el Marsa, to the port
    { x: 101.4, z: -342.7, tx: -0.76, tz: 0.65, w: 8.4, d: 2.6, o: 2.7, h: 6.2, arch: 4.4, kind: 'plain', col: RUB },                                         // the Amreeka gate, over the steps of Rue du Portugal
    { x: -136, z: -642, tx: -0.5, tz: -0.866, w: 6.6, d: 2.0, o: 1.9, h: 5.6, arch: 3.6, kind: 'plain', col: OLD },                                                // Bab Jdida
    { x: -76.1, z: -541.6, tx: -0.52, tz: -0.854, w: 5.6, d: 2.0, o: 1.6, h: 5.6, arch: 3.5, kind: 'plain', col: OLD }                                             // Bab Rahbat
];
