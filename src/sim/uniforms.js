// (0.42.0) the police's uniforms by unit (owner 2026-12-10: "search Moroccan police suits ... the police who specialise in criminals,
// many types, realistic"). After the 2017 uniform reform of Morocco's national police (press photos: Le360, Lesiteinfo, Médias24,
// Morocco Telegraph): navy service jacket / white summer shirt with a navy tie, a red shoulder patch naming the unit, a metal badge
// on the chest, a navy peaked cap; traffic officers in white shirts with white gloves and a white belt; motorcycle squads in white
// helmets with a white belt and strap; tourist police with an orange reflective vest; the anti-gang brigades in black with helmets,
// balaclavas and plate carriers marked POLICE; intervention groups in black with a cap and a vest; the judicial police in plain
// clothes under a black POLICE vest. Units' names are generic; the patch is the real one (0.44.0, owner exception: red shield, green star, POLICE).
// Drawn by PEOPLE_VS / PEOPLE_FS (src/engine/shaders.js `uniTop` / `uniBot`): the bottoms' kind 8 + unit; the hats are meshes
// (src/world/weapons.js buildAcc 9 peaked cap, 10 tactical helmet, 11 motorcycle helmet; 0 a baseball cap).
//   [id, top rgb, trousers rgb, second rgb (vest / shirt under it), shoes rgb, long sleeves, hat mesh, hat rgb (0..1), rank to wear]
export const UNITS = [
    ['urban', [24, 32, 60], [20, 26, 46], [24, 32, 60], [14, 14, 16], 1, 9, [0.1, 0.13, 0.25], 0],          // Sûreté urbaine, winter: navy jacket
    ['summer', [226, 230, 236], [20, 26, 46], [22, 28, 52], [14, 14, 16], 0, 9, [0.1, 0.13, 0.25], 0],      // the summer shirt, a navy tie
    ['traffic', [236, 238, 242], [20, 26, 46], [22, 28, 52], [14, 14, 16], 1, 9, [0.92, 0.92, 0.94], 0],    // traffic: white, white gloves and belt
    ['moto', [22, 28, 50], [20, 26, 46], [22, 28, 50], [10, 10, 12], 1, 11, [0.94, 0.94, 0.95], 1],         // motorcycle squad: white helmet, strap
    ['tourist', [24, 32, 60], [20, 26, 46], [255, 92, 18], [14, 14, 16], 1, 9, [0.1, 0.13, 0.25], 1],        // tourist police: orange reflective vest
    ['judicial', [66, 70, 78], [38, 50, 76], [16, 16, 18], [26, 22, 20], 1, 0, [0.07, 0.07, 0.08], 2],       // judicial police: plain clothes, POLICE vest
    ['antigang', [20, 22, 28], [20, 22, 28], [14, 15, 17], [10, 10, 12], 1, 10, [0.06, 0.065, 0.07], 3],    // anti-gang brigade: helmet, balaclava, plates
    ['inter', [16, 17, 20], [16, 17, 20], [24, 26, 30], [10, 10, 12], 1, 0, [0.06, 0.06, 0.07], 4],         // intervention group: black, cap, vest
];
export const UNI_N = UNITS.length;
const HAIRLESS = 0;
// dress a person's colour slots (P.col, bytes) in unit u's uniform; beard = 8 or 0; build = the shoe byte; returns the hat mesh index
export function dressUniform(c, u, beard, build) {
    const U = UNITS[u] || UNITS[0], hat = U[6];
    const set = (k, rgb, a) => { c[k * 4] = rgb[0]; c[k * 4 + 1] = rgb[1]; c[k * 4 + 2] = rgb[2]; if (a !== undefined) c[k * 4 + 3] = a; };
    set(1, U[1], (U[5] ? 1 : 0) | (u === 6 ? 0 : beard));
    set(2, U[2], hat >= 0 ? HAIRLESS : 1);
    set(3, U[4], build);
    set(5, U[3]);
    c[23] = 16 + 7 + 8 * (8 + u);                                       // (PEOPLE_VS: top kind 7, bottoms 8 + u = this unit's uniform)
    return hat;
}
export function hatColOf(u) { return (UNITS[u] || UNITS[0])[7]; }
// the unit a patrol / backup officer is in: by the wanted level, what the call is, the season (summer: the white shirt)
export function unitFor(stars, kind, summer) {
    if (kind === 'armed' || stars >= 4) return Math.random() < 0.5 ? 6 : 7;
    if (stars >= 3) return Math.random() < 0.7 ? 6 : 0;
    if (kind === 'rob' && Math.random() < 0.5) return 5;
    return summer && Math.random() < 0.7 ? 1 : 0;
}
