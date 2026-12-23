// (step 8 of docs/XBOX_TV_PLAN.md) A real building of Tangier, drawn from what photos show. A tile's lots have no room for a building's own look, so
// district 15 = "real": its 32-bit seed IS its look (made by tools/lib/real-places.mjs, read by facade.js). Used by the builder and by the game.
export const REAL = 15;
// wall colours: 0 white, 1 off-white, 2 cream, 3 pale yellow, 4 ochre, 5 grey concrete, 6 pink, 7 pale blue, 8 sand stone, 9 dirty white, 10 light grey, 11 peach
export const R_WALLS = [[246, 245, 240], [236, 233, 224], [238, 228, 200], [236, 218, 162], [214, 180, 124], [176, 176, 172], [226, 178, 170], [196, 214, 228], [206, 178, 134], [222, 219, 210], [208, 208, 204], [236, 206, 178]];
// shutters and frames: 0 brown, 1 blue, 2 green, 3 white, 4 dark red, 5 grey, 6 pale blue, 7 dark wood
export const R_SHUT = [[108, 76, 56], [52, 104, 158], [54, 104, 78], [228, 226, 218], [120, 40, 38], [120, 124, 128], [128, 168, 196], [70, 48, 36]];
// ground: 0 shops, 1 a door and windows, 2 arches with shops behind, 3 plain wall, 4 market stalls (every bay a roller shutter)
// win: 0 windows with folding shutters, 1 wide 1940s windows between white bands, 2 French windows on balconies, 3 few small windows, 4 none, 5 long balconies
// one over the other (round the corner too), 6 an office house: a grid of white fins and glass
// top: 0 cornice and parapet, 1 plain parapet with a thin band, 2 an eave of green tiles, 3 crenellated
const F = [['wall', 5], ['shut', 4], ['ground', 3], ['win', 3], ['top', 3], ['own', 1], ['awn', 2], ['v', 11]];          // (own: solid only, drawn by landmarks.js, with 0 floors a low wall: awn 1 = 2.7 m, 0 = 1.1 m; awn 0 none .. 3 every bay; v from 1024 on: a house known from photos)
export function packLook(o) { let s = 0, m = 1; for (const [k, n] of F) { const v = o[k] || 0; if (v < 0 || v >= 1 << n) throw new Error('look ' + k + ' ' + v); s += v * m; m *= 1 << n; } return s >>> 0; }
export function readLook(s, o) { for (let i = 0; i < F.length; i++) { const n = 1 << F[i][1]; o[F[i][0]] = s % n; s = Math.floor(s / n); } return o; }
