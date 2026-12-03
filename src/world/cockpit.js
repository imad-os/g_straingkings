// The view from the driver's seat (0.16.33, owner: "a first-person view in the car: the steering wheel and his hands on it, the
// gauge cluster, part of the interior, the body and the roof around, the glass clear; turn the head with the right stick").
// Built in the cars' vertex format and drawn with the cars' shader, one instance each, in the car's own frame (x left, y up, z
// forward, the ground at 0), placed from the driver's seat (src/sim/enter.js seatLocal: the same seat his body sits in):
//  - the dashboard per car style: a moulded top under the windscreen, the instrument binnacle in front of him with its two dials
//    (CAR_FS part 16: dial faces drawn per pixel, ticks lit, a red zone on the rev counter) and a lit centre display, the centre
//    stack with its screen and vents, the steering column;
//  - the steering wheel (rim, three spokes, the hub) turned with the front wheels' steer;
//  - his hands on it at ten to two, in his skin's colour, with his sleeves' cuffs (they follow the wheel to a quarter turn);
//  - the two needles, turned by his speed and the engine's revs.
// The car's body around him is the same body as outside, drawn with u_fpv: its glass not drawn (clear, as real glass is from
// inside), and every surface seen from behind (the inside of the doors, the pillars, the roof) drawn as trim and headliner.
import { Builder } from '../engine/gl.js';
import { tube, disc } from './bike.js';

export const EYE_UP = 1.24;                             // the eyes above the seated body's origin (its feet)
const DARK = [22, 22, 24], SOFT = [34, 33, 34], TRIM = [52, 52, 54], CHROME = [200, 200, 205], SCREEN = [40, 70, 110];
function quadV(b, P, n, col, pt) { const I = P.map(p => b.v(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, col[0], col[1], col[2], 230, 0, pt, 0, 0)); b.quad(I[0], I[1], I[2], I[3]); }
function box(b, x0, x1, y0, y1, z0, z1, col, pt) {
    quadV(b, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], col, pt);
    quadV(b, [[x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y0, z0]], [0, -1, 0], col, pt);
    quadV(b, [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1], col, pt);
    quadV(b, [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]], [0, 0, 1], col, pt);
    quadV(b, [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [-1, 0, 0], col, pt);
    quadV(b, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], col, pt);
}
// a dial face facing the driver (-z, leaning back by tilt), uv -1..1 for CAR_FS part 16; red: the rev counter's red zone
function dial(b, cx, cy, cz, r, tilt, red) {
    const ct = Math.cos(tilt), st = Math.sin(tilt), n = [0, st, -ct], N = 24;
    const up = [0, ct, st], c = b.v(cx, cy, cz, n[0], n[1], n[2], 0, 0, red ? 255 : 0, 0, 0, 255, 0, 16, 0, 0), R = [];
    for (let k = 0; k <= N; k++) {
        const a = k / N * 6.2832, x = Math.cos(a), y = Math.sin(a);
        R.push(b.v(cx + x * r, cy + up[1] * y * r, cz + up[2] * y * r, n[0], n[1], n[2], -x, y, red ? 255 : 0, 0, 0, 255, 0, 16, 0, 0));
    }
    for (let k = 0; k < N; k++) b.tri(c, R[k + 1], R[k]);
    return n;
}
// the dashboard of a style: S its STYLES numbers, seat the driver's seat (x, y of the feet, z)
export function buildDash(S, seat) {
    const b = new Builder(4000), ex = seat[0], ey = seat[1] + EYE_UP, ez = seat[2];
    const W = S.W / 2 - 0.09, zb = Math.min(S.zh - 0.06, ez + 1.1), zr = ez + 0.62;   // inner half width, the dash's front (windscreen foot) and rear edges
    const top = dashTop(seat, S), low = seat[1] + 0.55;
    // the moulded top: a slope from the driver up to the windscreen, a rounded lip facing him
    const NS = 8;
    for (let i = 0; i < NS; i++) {
        const z0 = zr + (zb - zr) * i / NS, z1 = zr + (zb - zr) * (i + 1) / NS, y0 = top + 0.035 * Math.sin(i / NS * 3.14), y1 = top + 0.035 * Math.sin((i + 1) / NS * 3.14);
        quadV(b, [[W, y0, z0], [W, y1, z1], [-W, y1, z1], [-W, y0, z0]], [0, 1, 0], SOFT, 3);
    }
    quadV(b, [[W, top, zr], [-W, top, zr], [-W, top - 0.06, zr - 0.04], [W, top - 0.06, zr - 0.04]], [0, 0.6, -0.8], SOFT, 3);   // the lip
    quadV(b, [[W, top - 0.06, zr - 0.04], [-W, top - 0.06, zr - 0.04], [-W, low, zr + 0.06], [W, low, zr + 0.06]], [0, -0.2, -1], DARK, 3);   // its face to the knees
    // a thin trim strip across (the C3's: lit by the sun), the vents at the ends and the middle
    quadV(b, [[W, top - 0.085, zr - 0.035], [-W, top - 0.085, zr - 0.035], [-W, top - 0.1, zr - 0.03], [W, top - 0.1, zr - 0.03]], [0, 0, -1], TRIM, 2);
    for (const vx of [W - 0.09, -W + 0.09, 0.07, -0.07]) box(b, vx - 0.05, vx + 0.05, top - 0.075, top - 0.02, zr - 0.05, zr - 0.035, DARK, 3);
    // the binnacle in front of him: a hood over two dials and the display between them
    const by = clusterY(seat, S), bz = zr - 0.01;
    const hood = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10), x = ex + Math.cos(a) * 0.2, y = by + 0.04 + Math.sin(a) * 0.065; hood.push([x, y, bz - 0.09], [x, y + 0.01, bz + 0.02]); }
    for (let k = 0; k < 10; k++) { const A = hood[k * 2], B = hood[k * 2 + 1], C = hood[k * 2 + 3], D = hood[k * 2 + 2]; quadV(b, [A, B, C, D], [0, 1, 0], DARK, 3); quadV(b, [D, C, B, A], [0, -1, 0], DARK, 3); }
    box(b, ex - 0.2, ex + 0.2, by - 0.09, by + 0.04, bz - 0.005, bz + 0.03, DARK, 3);          // the cluster's back panel
    dial(b, ex + 0.095, by - 0.02, bz - 0.01, 0.062, 0.25, false);                             // the speedometer (left)
    dial(b, ex - 0.095, by - 0.02, bz - 0.01, 0.062, 0.25, true);                              // the rev counter (right)
    quadV(b, [[ex + 0.03, by - 0.055, bz - 0.012], [ex + 0.03, by + 0.01, bz - 0.012], [ex - 0.03, by + 0.01, bz - 0.012], [ex - 0.03, by - 0.055, bz - 0.012]], [0, 0.25, -1], SCREEN, 11);
    // the centre stack: a screen standing up from the dash, a strip of buttons, the lower console
    quadV(b, [[0.1, top - 0.005, zr + 0.06], [0.1, top + 0.07, zr + 0.08], [-0.1, top + 0.07, zr + 0.08], [-0.1, top - 0.005, zr + 0.06]], [0, 0.3, -1], SCREEN, 11);
    box(b, -0.105, 0.105, top - 0.01, top + 0.075, zr + 0.07, zr + 0.095, DARK, 3);
    box(b, -0.12, 0.12, low, top - 0.1, zr - 0.02, zr + 0.25, DARK, 3);
    box(b, -0.1, 0.1, seat[1] + 0.3, low + 0.02, zr - 0.55, zr + 0.1, SOFT, 3);               // the tunnel between the seats
    // the steering column, from the dash to the wheel's hub
    const hub = wheelHub(seat);
    tube(b, [[hub[0], hub[1] - 0.02, hub[2] + 0.04], [hub[0], hub[1] + 0.02, zr + 0.06]], 0.035, 10, DARK, 3, 225);
    return b;
}
export function wheelHub(seat) { return [seat[0], seat[1] + EYE_UP - 0.38, seat[2] + 0.47]; }   // (x, y, z in the car)
export const WHEEL_TILT = 0.38;                       // its plane leaning back from upright (rad)
// the steering wheel in its own frame: the hub at 0, its plane x / y, the driver toward -z
export function buildSteeringWheel() {
    const b = new Builder(3000), R = 0.185, rim = [];
    for (let k = 0; k <= 40; k++) { const a = k / 40 * 6.2832; rim.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
    tube(b, rim, 0.019, 10, [26, 26, 28], 3, 230);                                            // the leather rim
    for (const a of [0, Math.PI, -Math.PI / 2]) {                                              // three spokes: left, right, down
        const c = Math.cos(a), s = Math.sin(a);
        tube(b, [[c * 0.05, s * 0.05, 0.012], [c * (R - 0.012), s * (R - 0.012), 0]], 0.016, 8, [30, 30, 32], 3, 230);
    }
    box(b, -0.065, 0.065, -0.055, 0.045, 0.0, 0.05, [28, 28, 30], 3);                         // the hub (the airbag)
    disc(b, 0, -0.005, -0.002, 0.022, 0, 0, -1, 12, CHROME, 2);                               // the badge
    box(b, -0.15, -0.11, -0.012, 0.012, -0.012, 0.01, [44, 44, 48], 3);                       // the buttons on the spokes
    box(b, 0.11, 0.15, -0.012, 0.012, -0.012, 0.01, [44, 44, 48], 3);
    return b;
}
// his hands on the rim at ten to two (same frame as the wheel), in the instance's colour (his skin, CAR_FS part 12), with a cuff
export function buildHands() {
    const b = new Builder(2000), R = 0.185;
    for (const sg of [1, -1]) {
        const a = Math.PI / 2 + sg * 1.0, cx = Math.cos(a) * R, cy = Math.sin(a) * R;           // (at 10 and 2 o'clock)
        const tx = -Math.sin(a), ty = Math.cos(a);                                               // along the rim
        // the fist round the rim: a short fat tube along it, the thumb over the top
        tube(b, [[cx - tx * 0.045, cy - ty * 0.045, -0.006], [cx, cy, -0.012], [cx + tx * 0.045, cy + ty * 0.045, -0.006]], 0.031, 10, [255, 255, 255], 12, 230);
        tube(b, [[cx + tx * 0.03 * sg, cy + ty * 0.03 * sg, -0.03], [cx - Math.cos(a) * 0.03, cy - Math.sin(a) * 0.03, -0.045]], 0.012, 6, [255, 255, 255], 12, 230);
        // the wrist going back toward him
        tube(b, [[cx * 0.97, cy * 0.97, -0.02], [cx * 1.1, cy - 0.05, -0.09]], 0.024, 8, [255, 255, 255], 12, 230);
    }
    return b;
}
export function buildCuffs() {                       // his sleeves' cuffs and forearms (the instance's colour: his top)
    const b = new Builder(1000), R = 0.185;
    for (const sg of [1, -1]) {
        const a = Math.PI / 2 + sg * 1.0, cx = Math.cos(a) * R, cy = Math.sin(a) * R;
        tube(b, [[cx * 1.1, cy - 0.05, -0.085], [cx * 1.45, cy - 0.3, -0.2]], 0.032, 8, [255, 255, 255], 12, 225);
    }
    return b;
}
// a dial's needle in its own frame: its pivot at 0, pointing up (+y), the dial's face at z 0 (toward -z: the driver)
export function buildNeedle() {
    const b = new Builder(64), col = [255, 90, 30];
    const I = [[-0.003, -0.01, -0.004], [0.003, -0.01, -0.004], [0.0012, 0.054, -0.004], [-0.0012, 0.054, -0.004]].map(p => b.v(p[0], p[1], p[2], 0, 0, -1, 0, 0.05, col[0], col[1], col[2], 255, 0, 11, 0, 0));
    b.quad(I[0], I[1], I[2], I[3]); b.quad(I[3], I[2], I[1], I[0]);
    disc(b, 0, 0, -0.005, 0.008, 0, 0, -1, 10, [30, 30, 32], 3);
    return b;
}
function dashTop(seat, S) { return Math.min(S.belt + 0.03, seat[1] + EYE_UP - 0.15); }
function clusterY(seat, S) { return dashTop(seat, S) + 0.005; }     // (the dials just above the dash's lip, over the wheel's rim)
export function dialAt(seat, S, which) {              // a dial's centre in the car (0 speed, 1 revs)
    const by = clusterY(seat, S), bz = seat[2] + 0.62 - 0.01;
    return [seat[0] + (which ? -0.095 : 0.095), by - 0.02, bz - 0.013];
}
