// (0.39.0, owner 2026-12-09: "add 10 car parks from the real world: Tangier has many underground ones, at Place des Nations
// and the Corniche and many more; add them, and the open ones") Ten car parks at their real places in Tangier, drawn after how
// such car parks look there: an underground one shows its ramp under a concrete hood (the dark way down, the blue P, the 2.10 m
// height bar, the ticket column and the red and white barriers, yellow and black edges, lit at night); an open one is a fenced
// asphalt lot with its painted bays, the attendant's booth, a barrier, lamp posts and cars parked in it. Our own design (no
// photograph is copied into the game). Built with the city's tiles (src/world/world.js, as the workshops): the walls are solid.
// A car park rents him spots for his registered cars (src/sim/garage.js, src/sim/shops.js kind 'parking'). The places were
// checked against the city's lots with tests/spots.mjs (free ground behind the pavement of a street a car reaches).
import { K, L } from './materials.js';
import { obox, oLot } from './bays.js';

// id, name, kind (u: underground, o: open), x, z: the footprint's middle, hd: the way in from the street (rad), w, d: its size,
// price: one spot, places: how many it has in the real world (for the screen)
// (0.39.2, owner 2026-12-10: the car parks placed) the ten as operated in Tangier today (Tanger Stationnement / Somagec: six
// underground, four open), each on free ground found with tests/spots.mjs near its real place; places = the real count
export const PARK_PLAN = [
    { id: 'pk_nations', name: 'Place des Nations', ar: 'ساحة الأمم', kind: 'u', x: 713.4, z: 428.1, hd: 2.705, w: 9, d: 11, price: 135000, places: 400 },
    { id: 'pk_avril', name: 'Grand Socco – 9 Avril', ar: 'السوق البراني – 9 أبريل', kind: 'u', x: -148.9, z: -422.1, hd: 0.39, w: 9, d: 11, price: 130000, places: 214 },
    { id: 'pk_cervantes', name: 'Cervantes', ar: 'سرفانتس', kind: 'u', x: 2.5, z: -56, hd: -0.227, w: 9, d: 11, price: 120000, places: 200 },
    { id: 'pk_ligue', name: 'Ligue Arabe', ar: 'الجامعة العربية', kind: 'u', x: 756.1, z: 1185.1, hd: -0.819, w: 9, d: 11, price: 110000, places: 200 },
    { id: 'pk_corniche', name: 'Corniche', ar: 'الكورنيش', kind: 'u', x: 1412.2, z: 443.6, hd: 2.748, w: 9, d: 11, price: 145000, places: 452 },
    { id: 'pk_iberia', name: 'Iberia – Place du Koweït', ar: 'إيبيريا – ساحة الكويت', kind: 'u', x: -836.3, z: -55.7, hd: -0.367, w: 9, d: 11, price: 115000, places: 250 },
    { id: 'pk_kasbah', name: 'Kasbah', ar: 'القصبة', kind: 'o', x: -223, z: -1108, hd: -0.375, w: 20, d: 14, price: 60000, places: 345 },
    { id: 'pk_marsa', name: 'Bab El Marsa', ar: 'باب المرسى', kind: 'o', x: 324.4, z: -448.6, hd: -1.477, w: 20, d: 14, price: 55000, places: 123 },
    { id: 'pk_casabarata', name: 'Casabarata', ar: 'كاساباراطا', kind: 'o', x: -1059, z: 1771.8, hd: 1.919, w: 24, d: 18, price: 42000, places: 134 },
    { id: 'pk_stade', name: 'Grand Stade', ar: 'الملعب الكبير', kind: 'o', x: -4480.9, z: 3881.2, hd: 0.78, w: 24, d: 18, price: 40000, places: 3000 }
];
export const PARKS = PARK_PLAN;
for (const P of PARK_PLAN) prep(P);
function prep(P) {
    P.fx = Math.sin(P.hd); P.fz = Math.cos(P.hd); P.y = null;
    const ez = P.kind === 'u' ? -1.6 : -P.d / 2 + 1.5;               // the barrier / booth: where his screen opens
    const ex = P.kind === 'u' ? 0 : P.w / 2 - 2.2;
    P.ex = P.x + P.fz * ex + P.fx * ez; P.ez = P.z - P.fx * ex + P.fz * ez;
    P.ox = P.x + P.fz * (P.kind === 'u' ? 1.6 : -P.w / 4) + P.fx * (P.kind === 'u' ? 2.4 : -1); P.oz = P.z - P.fx * (P.kind === 'u' ? 1.6 : -P.w / 4) + P.fz * (P.kind === 'u' ? 2.4 : -1);   // where a car taken out waits
}
export function parkAt(id) { return PARKS.find(P => P.id === id) || null; }
export const parkX = (P, lx, lz) => P.x + P.fz * lx + P.fx * lz;
export const parkZ = (P, lx, lz) => P.z - P.fx * lx + P.fz * lz;
// where no tree, lamp or palm may stand
export function parkClear(P, x, z) { const lx = (x - P.x) * P.fz - (z - P.z) * P.fx, lz = (x - P.x) * P.fx + (z - P.z) * P.fz; return Math.abs(lx) < P.w / 2 + 1.5 && lz > -P.d / 2 - 3 && lz < P.d / 2 + 1; }
// the bays of an open lot, local (lx, lz, heading offset): for the cars parked in it (src/main.js parkDeco)
export function parkSlots(P) {
    const S = []; if (P.kind !== 'o') return S;
    const n = Math.floor((P.w - 2) / 2.6), x0 = -(n - 1) * 1.3;
    for (let i = 0; i < n; i++) { S.push([x0 + i * 2.6, P.d / 2 - 2.9, 0]); if (Math.abs(x0 + i * 2.6) > 3.6 && x0 + i * 2.6 < P.w / 2 - 4) S.push([x0 + i * 2.6, -P.d / 2 + 3.4, Math.PI]); }
    return S;
}

const CONC = [196, 192, 184], CONC2 = [168, 164, 156], DARKC = [40, 41, 44], BLACK = [14, 14, 16], ASPH = [70, 70, 74], WHITE = [238, 238, 232], BLUE = [22, 78, 170];
const YEL = [236, 190, 40], RED = [200, 34, 30], STEEL = [150, 156, 162], LAMP = [255, 246, 220], GLASS = [44, 60, 74];
function part(b, P, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer) { obox(b, P.x, P.z, P.fx, P.fz, lx0, lx1, y0, y1, lz0, lz1, col, kind, layer); }
// a flat quad on a vertical plane facing -lz (toward the street) at lz: (lx0..lx1, y0..y1); facing +lz when back
function face(b, P, lx0, lx1, y0, y1, lz, col, kind, back) {
    const X = (lx) => parkX(P, lx, lz), Z = (lx) => parkZ(P, lx, lz), s = back ? 1 : -1, nx = P.fx * s, nz = P.fz * s;
    const a = back ? lx1 : lx0, c = back ? lx0 : lx1;
    const i0 = b.v(X(a), y0, Z(a), nx, 0, nz, 0, 0, col[0], col[1], col[2], 235, 0, kind, 0, 0), i1 = b.v(X(c), y0, Z(c), nx, 0, nz, 0, 0, col[0], col[1], col[2], 235, 0, kind, 0, 0);
    const i2 = b.v(X(c), y1, Z(c), nx, 0, nz, 0, 0, col[0], col[1], col[2], 235, 0, kind, 0, 0), i3 = b.v(X(a), y1, Z(a), nx, 0, nz, 0, 0, col[0], col[1], col[2], 235, 0, kind, 0, 0);
    b.quad(i0, i1, i2, i3);
}
// a flat quad lying at height y (a painted line, a floor): local corners
function flat(b, P, lx0, lx1, lz0, lz1, y, col, kind, layer) {
    const c = [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]], i = c.map(q => b.v(parkX(P, q[0], q[1]), y, parkZ(P, q[0], q[1]), 0, 1, 0, kind === K.tex ? q[0] / 3 : 0, kind === K.tex ? q[1] / 3 : 0, col[0], col[1], col[2], 240, layer || 0, kind, 0, 0));
    b.quad(i[0], i[1], i[2], i[3]);
}
// letters from a 3 x 5 pixel font, lit, on a face toward the street (the sign's words: PARKING, P)
const FONT = { P: '111101111100100', A: '010101111101101', R: '110101110101101', K: '101101110101101', I: '111010010010111', N: '101111111111101', G: '011100101101011', L: '100100100100111', B: '110101110101110', E: '111100110100111' };
function word(b, P, s, cx, y0, ph, lz, col, back) {
    // (0.39.2: +lx is the viewer's left from the street, so a front word runs toward -lx; it was drawn mirrored)
    const pw = ph, n = s.length, W = n * 4 * pw - pw, rl = !back; let x = rl ? cx + W / 2 : cx - W / 2;
    for (const ch of s) {
        const F = FONT[ch];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (F[r * 3 + c] === '1') {
            const lx = rl ? x - (c + 1) * pw : x + c * pw;
            face(b, P, lx, lx + pw * 0.92, y0 + (4 - r) * ph, y0 + (4 - r) * ph + ph * 0.92, lz, col, K.light, back);
        }
        x += rl ? -4 * pw : 4 * pw;
    }
}
// the blue P on a pole (both faces), at local (lx, lz)
function pSign(b, P, lx, lz, y, top) {
    part(b, P, lx - 0.06, lx + 0.06, y, y + top, lz - 0.06, lz + 0.06, STEEL, K.paint);
    part(b, P, lx - 0.6, lx + 0.6, y + top, y + top + 1.2, lz - 0.05, lz + 0.05, BLUE, K.paint);
    word(b, P, 'P', lx, y + top + 0.22, 0.15, lz - 0.06, WHITE, false); word(b, P, 'P', lx, y + top + 0.22, 0.15, lz + 0.06, WHITE, true);
    // (0.39.2) the places board under it, as on Tangier's operated car parks: LIBRE lit in green on a black panel
    part(b, P, lx - 0.6, lx + 0.6, y + top - 0.42, y + top - 0.04, lz - 0.07, lz + 0.07, BLACK, K.paint);   // (in front of the pole)
    word(b, P, 'LIBRE', lx, y + top - 0.34, 0.044, lz - 0.08, [70, 235, 110], false); word(b, P, 'LIBRE', lx, y + top - 0.34, 0.044, lz + 0.08, [70, 235, 110], true);
}
// a red and white barrier arm along lx from a to c at height y, at lz
function boom(b, P, a, c, y, lz) {
    const n = 6, s = (c - a) / n;
    for (let i = 0; i < n; i++) part(b, P, a + s * i, a + s * (i + 1), y, y + 0.09, lz - 0.04, lz + 0.04, i % 2 ? WHITE : RED, K.paint);
}
// an underground car park's way in: the ramp under its hood
function under(b, P, y) {
    const hw = P.w / 2;
    part(b, P, -hw, hw, y - 0.4, y + 0.06, -P.d / 2, P.d / 2, CONC2, K.tex, L.paving);                 // the apron
    // the ramp, darker as it goes down (the light fading into the car park)
    const R = [[-2.6, 0.5, [84, 84, 88]], [0.5, 2.6, [50, 50, 54]], [2.6, 4.2, [26, 26, 29]], [4.2, 5.3, [12, 12, 14]]];
    for (const r of R) flat(b, P, -3.3, 3.3, r[0], r[1], y + 0.075, r[2], K.paint);
    for (let lz = -2.2; lz < 0.4; lz += 0.9) flat(b, P, -0.08, 0.08, lz, lz + 0.45, y + 0.08, WHITE, K.paint);   // the lanes' dashes
    for (const s of [-1, 1]) {
        const a = s > 0 ? 3.3 : -4.1, c = s > 0 ? 4.1 : -3.3;
        part(b, P, a, c, y, y + 1.05, -3.2, 0.3, CONC, K.tex, L.plaster);                              // the parapets along the ramp
        part(b, P, a, c, y, y + 3.4, 0.3, P.d / 2, CONC, K.tex, L.plaster);                             // the hood's walls
        part(b, P, s > 0 ? 3.24 : -3.3, s > 0 ? 3.3 : -3.24, y + 0.08, y + 3.3, 0.5, 2.8, [70, 70, 74], K.paint);   // inside: grey, then dark
        part(b, P, s > 0 ? 3.24 : -3.3, s > 0 ? 3.3 : -3.24, y + 0.08, y + 3.3, 2.8, 5.3, DARKC, K.paint);
        for (let k = 0; k < 6; k++) part(b, P, a, c, y + k * 0.2, y + k * 0.2 + 0.2, 0.26, 0.31, k % 2 ? BLACK : YEL, K.paint);   // the edges in yellow and black
        for (let k = 0; k < 5; k++) part(b, P, a - 0.01, c + 0.01, y + 1.05, y + 1.12, -3.2 + k * 0.7, -2.85 + k * 0.7, k % 2 ? BLACK : YEL, K.paint);
        part(b, P, s * 3.6 - 0.05, s * 3.6 + 0.05, y + 1.05, y + 2.75, -1.05, -0.95, STEEL, K.paint);   // the height bar's posts
    }
    part(b, P, -3.3, 3.3, y, y + 3.4, 5.3, 5.6, BLACK, K.paint);                                        // the darkness down the ramp
    part(b, P, -4.3, 4.3, y + 3.4, y + 3.78, 0.1, P.d / 2 + 0.1, CONC, K.tex, L.plaster);               // the hood's slab
    part(b, P, -3.3, 3.3, y + 3.3, y + 3.4, 0.5, 5.3, DARKC, K.paint);                                  // its ceiling
    for (const lz of [1.2, 3.2]) part(b, P, -0.5, 0.5, y + 3.25, y + 3.3, lz, lz + 0.14, LAMP, K.light);
    part(b, P, -4.3, 4.3, y + 2.75, y + 3.4, 0.05, 0.3, BLUE, K.paint);                                // the blue band over the mouth
    word(b, P, 'PARKING', 0.8, y + 2.86, 0.085, 0.04, WHITE, false);
    part(b, P, -3.75, -2.95, y + 2.8, y + 3.35, 0.0, 0.05, WHITE, K.paint); word(b, P, 'P', -3.35, y + 2.88, 0.08, -0.01, BLUE, false);
    for (let k = 0; k < 8; k++) part(b, P, -3.6 + k * 0.9, -2.7 + k * 0.9, y + 2.1, y + 2.28, -1.04, -0.96, k % 2 ? BLACK : YEL, K.paint);   // the 2.10 m bar
    part(b, P, -3.65, 3.65, y + 2.75, y + 2.8, -1.05, -0.95, STEEL, K.paint);
    // the island between the lanes: the ticket column, the barriers' housings and their arms
    part(b, P, -0.35, 0.35, y + 0.06, y + 0.2, -3.0, 0.3, YEL, K.paint);
    part(b, P, -0.22, 0.22, y + 0.2, y + 1.35, -2.4, -2.0, [70, 74, 80], K.paint); face(b, P, -0.14, 0.14, y + 0.95, y + 1.2, -2.41, [90, 170, 255], K.light);
    part(b, P, -0.2, 0.2, y + 0.2, y + 1.15, -1.75, -1.4, [226, 226, 222], K.paint);
    boom(b, P, 0.2, 3.1, y + 0.98, -1.58); boom(b, P, -3.1, -0.2, y + 0.98, -1.58);
    for (const lx of [-4.3, 4.3]) part(b, P, lx - 0.1, lx + 0.1, y, y + 0.9, -P.d / 2 + 0.3, -P.d / 2 + 0.5, [60, 62, 66], K.paint);   // bollards
    pSign(b, P, hw + 0.4 > 4.6 ? 4.6 : hw - 0.2, -P.d / 2 + 0.6, y, 3.0);
    for (const s of [-1, 1]) part(b, P, s * 3.9 - 0.15, s * 3.9 + 0.15, y + 3.0, y + 3.15, -0.05, 0.05, LAMP, K.light);
}
// an open car park: asphalt, its bays, the kerb, the booth, the barrier, lamps
function open(b, P, y, ground) {
    const hw = P.w / 2, hd = P.d / 2, N = 4;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {                                          // the asphalt, laid on the ground
        const a = -hw + P.w * i / N, c = -hw + P.w * (i + 1) / N, e = -hd + P.d * j / N, f = -hd + P.d * (j + 1) / N;
        const C = [[a, e], [c, e], [c, f], [a, f]], I = C.map(q => b.v(parkX(P, q[0], q[1]), ground(parkX(P, q[0], q[1]), parkZ(P, q[0], q[1])) + 0.06, parkZ(P, q[0], q[1]), 0, 1, 0, q[0] / 3, q[1] / 3, ASPH[0], ASPH[1], ASPH[2], 235, L.asphalt, K.tex, 0, 0));
        b.quad(I[0], I[1], I[2], I[3]);
    }
    const gy = (lx, lz) => ground(parkX(P, lx, lz), parkZ(P, lx, lz));
    const n = Math.floor((P.w - 2) / 2.6), x0 = -(n - 1) * 1.3;
    for (let i = 0; i <= n; i++) {                                                                       // the bays' white lines
        const lx = x0 - 1.3 + i * 2.6;
        flat(b, P, lx - 0.06, lx + 0.06, hd - 5.4, hd - 0.4, gy(lx, hd - 2.9) + 0.085, WHITE, K.paint);
        if (Math.abs(lx) > 2.4 && lx < hw - 2.6) flat(b, P, lx - 0.06, lx + 0.06, -hd + 0.9, -hd + 5.9, gy(lx, -hd + 3.4) + 0.085, WHITE, K.paint);
    }
    flat(b, P, -hw + 0.5, hw - 0.5, hd - 5.5, hd - 5.4, gy(0, hd - 5.4) + 0.085, WHITE, K.paint);
    for (let k = -1; k <= 1; k += 2) for (let lz = -hd + 1; lz < hd - 6; lz += 2.4) flat(b, P, k * 0.9 - 0.08, k * 0.9 + 0.08, lz, lz + 1.2, gy(k, lz) + 0.085, [226, 196, 64], K.paint);   // the way in, marked
    // the kerb and a low fence round it, open at the front for the way in
    const kerb = (a, c, e, f) => { const yy = Math.min(gy(a, e), gy(c, f)); part(b, P, a, c, yy - 0.2, yy + 0.18, e, f, [180, 176, 168], K.tex, L.curb); };
    kerb(-hw, hw, hd - 0.25, hd); kerb(-hw, -hw + 0.25, -hd, hd); kerb(hw - 0.25, hw, -hd, hd); kerb(-hw, -2.6, -hd, -hd + 0.25); kerb(2.6, hw, -hd, -hd + 0.25);
    for (let lx = -hw + 1; lx < hw; lx += 2) { const yy = gy(lx, hd - 0.12); part(b, P, lx - 0.04, lx + 0.04, yy, yy + 1.0, hd - 0.16, hd - 0.08, [52, 92, 70], K.paint); }
    part(b, P, -hw, hw, gy(0, hd) + 0.85, gy(0, hd) + 0.92, hd - 0.16, hd - 0.08, [52, 92, 70], K.paint);
    // the attendant's booth by the way in, and the barrier
    const bx = hw - 2.2, bz = -hd + 1.5, by = gy(bx, bz);
    part(b, P, bx - 0.8, bx + 0.8, by, by + 2.4, bz - 0.8, bz + 0.8, [236, 234, 226], K.tex, L.plaster);
    part(b, P, bx - 0.85, bx + 0.85, by + 2.4, by + 2.6, bz - 0.85, bz + 0.85, BLUE, K.paint);
    face(b, P, bx - 0.6, bx + 0.6, by + 1.0, by + 2.0, bz - 0.81, GLASS, K.glass);
    part(b, P, bx - 0.81, bx - 0.8, by + 1.0, by + 2.0, bz - 0.5, bz + 0.5, GLASS, K.glass);
    part(b, P, bx - 0.3, bx + 0.3, by + 2.62, by + 2.68, bz - 0.3, bz + 0.3, LAMP, K.light);
    part(b, P, 1.9, 2.3, by, by + 1.1, -hd + 0.6, -hd + 1.0, [226, 226, 222], K.paint); boom(b, P, -2.2, 1.9, by + 0.9, -hd + 0.8);
    pSign(b, P, -hw + 0.6, -hd + 0.6, gy(-hw + 0.6, -hd + 0.6), 3.4);
    for (const q of [[-hw + 0.4, 0], [hw - 0.4, 0], [0, hd - 0.4]]) {                                 // lamp posts
        const yy = gy(q[0], q[1]); part(b, P, q[0] - 0.07, q[0] + 0.07, yy, yy + 6, q[1] - 0.07, q[1] + 0.07, [80, 84, 90], K.paint);
        part(b, P, q[0] - 0.35, q[0] + 0.35, yy + 5.9, yy + 6.05, q[1] - 0.2, q[1] + 0.2, [80, 84, 90], K.paint); part(b, P, q[0] - 0.3, q[0] + 0.3, yy + 5.84, yy + 5.9, q[1] - 0.15, q[1] + 0.15, LAMP, K.light);
    }
}
// with a tile's ground (world.js): draws the car parks standing in this chunk, and their solid walls
export function parkChunk(sb, lots, ux, uz, ground) {
    for (const P of PARKS) {
        if (P.x < ux || P.x >= ux + 64 || P.z < uz || P.z >= uz + 64) continue;
        let ym = -1e9; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) ym = Math.max(ym, ground(parkX(P, a * P.w / 2, c * P.d / 2), parkZ(P, a * P.w / 2, c * P.d / 2)));
        const y = P.y = ym;
        const solid = (lx0, lx1, lz0, lz1, top) => { const l = oLot(P.x, P.z, P.fx, P.fz, lx0, lx1, lz0, lz1, top - 2.2); if (!lots.some(q => q.mil && q.x0 === l.x0 && q.z0 === l.z0)) lots.push(l); };
        if (P.kind === 'u') {
            under(sb, P, y);
            solid(-4.1, -3.3, 0.3, P.d / 2, y + 3.78); solid(3.3, 4.1, 0.3, P.d / 2, y + 3.78); solid(-3.3, 3.3, 5.3, P.d / 2, y + 3.78);
            solid(-4.1, -3.3, -3.2, 0.3, y + 1.05); solid(3.3, 4.1, -3.2, 0.3, y + 1.05);
        } else {
            open(sb, P, y, ground);
            solid(P.w / 2 - 3.0, P.w / 2 - 1.4, -P.d / 2 + 0.7, -P.d / 2 + 2.3, y + 2.6);
        }
    }
}
