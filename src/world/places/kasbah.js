// (step 8 of docs/XBOX_TV_PLAN.md, group 2) The Kasbah of Tangier, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real outlines (OpenStreetMap):
// the square with the palace's three horseshoe arches and its palms, the passage to the museum's door, the glazed arches, the mosque with its minaret of eight sides,
// the Chateau York, Borj en-Naam and the bastion before Bab Kasbah. The walls and the gates: ramparts.js. The mosque is shown with respect: nothing of the story happens there.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, wallWithOpenings, roof } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand, archFill, merlons, tileEave, lathe, railing, TILE } from '../realfront.js';
import { newSheet, quadsOf, put, txt, lozenge, arch, star } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, IRON, sideTo, middle, line, block, cloth, wallRun, bronzeCannon } from '../placekit.js';

const LIME = [242, 241, 236], AGED = [206, 202, 192], BRK = [186, 142, 116], DOOR = [74, 44, 34], RUB = [212, 188, 148], COP = [204, 184, 146];
const net = (c, w, h, st, a, bcol) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let j = 0; j * st * 0.5 < h + st; j++) for (let i = 0; i * st < w + st; i++) { lozenge(c, i * st + (j & 1 ? st / 2 : 0), j * st * 0.5, st * 0.36, st * 0.36); c.fillStyle = bcol; c.fill(); } };
const CELLS = [
    // a screen of dark green iron and glass behind the palace's arches
    ['screen', 150, 230, (c, w, h) => { c.fillStyle = '#1d2f2b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4f7466'; c.lineWidth = 3; for (let y = 24; y < h * 0.72; y += 44) for (let x = 19; x < w; x += 37) { star(c, x, y, 17, 8); c.stroke(); } c.fillStyle = '#23463b'; c.fillRect(0, h * 0.72, w, h * 0.28); c.strokeStyle = '#6b9482'; for (let x = 10; x < w; x += 44) c.strokeRect(x, h * 0.76, 36, h * 0.2); c.strokeStyle = '#7fa898'; c.lineWidth = 5; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#7fa898'; c.fillRect(w / 2 - 2, 0, 5, h); }],
    // the tiles round the museum's door
    ['zellij', 200, 190, (c, w, h) => { net(c, w, h, 16, '#e9e3d4', '#7a5a42'); c.strokeStyle = '#f3efe6'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); }],
    // the minaret's sides: a net of brick over green, the arches over it
    ['minlow', 120, 300, (c, w, h) => { c.fillStyle = '#b98a70'; c.fillRect(0, 0, w, h); c.save(); arch(c, w / 2, h - 6, w - 22, h - 18); c.clip(); net(c, w, h, 24, '#d9cdb8', '#5d7a64'); c.restore(); arch(c, w / 2, h - 6, w - 22, h - 18); c.strokeStyle = '#efe6d6'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#3f7a5c'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8); }],
    ['mintop', 120, 190, (c, w, h) => { net(c, w, h, 20, '#c9a58c', '#efe4d2'); c.strokeStyle = '#a87860'; c.lineWidth = 9; c.strokeRect(5, 5, w - 10, h - 10); }],
    ['macondo', 230, 74, (c, w, h) => { c.fillStyle = '#f2f1ec'; c.fillRect(0, 0, w, h); txt(c, 'MACONDO', w / 2, h * 0.34, 34, '#2f5c86', w * 0.9); txt(c, 'RESTAURANT', w / 2, h * 0.76, 25, '#2f5c86', w * 0.9); }],
    ['musee', 270, 74, (c, w, h) => { c.fillStyle = '#efeae0'; c.fillRect(0, 0, w, h); txt(c, 'متحف القصبة', w / 2, h * 0.34, 34, '#5b3b2a', w * 0.9, 700); txt(c, 'MUSÉE DE LA KASBAH', w / 2, h * 0.78, 23, '#5b3b2a', w * 0.92, 700); }]
];
const SH = newSheet({ x: -80, z: -870, near: 330, cells: CELLS });

// the other sides of a landmark: plain, limewashed
const rest = (b, lot, F, H, g, col, layer) => { for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3 && i !== F.i) winwall(b, f, H, g, 0, col, 226, layer === undefined ? L.plaster : layer, 0, 0); } };
const lampOn = (b, F, s, h) => { const p = at(F, s, 0, 0.02), q = at(F, s, 0, 0.42); tube(b, p[0], h + 0.35, p[2], q[0], h + 0.45, q[2], 0.02, 0.02, 4, IRON, 220, 230, K.paint); lathe(b, q[0], h - 0.2, q[2], [0.05, 0, 0.13, 0.08, 0.17, 0.42, 0.02, 0.6], 6, [255, 206, 130], 0, K.light, 250); };
// a small arched window, dark, in a white band
const oval = (b, F, s, r, h0, h1, lod, col) => { const A = archPts(s, r, h1 - r, h1 - r, 0, lod ? 2 : 5); archFill(b, F, A, h0, 0.02, col || [58, 64, 68], 0, lod ? 0 : K.glass, 90); if (!lod) archBand(b, F, A, 0.1, 0.05, LIME, L.plaster); };

// ---- 30 the palace's front: three horseshoe arches over a flight of steps, teeth along the top
function palace(b, bA, lot, lod, g) {
    const F = sideTo(lot, 1, -0.09), w = F.w, H = g + 8.3, m = w * 0.58, y = g + 1.65, Z = 1.55, a = m - 3 * Z, c = m + 3 * Z; rest(b, lot, F, H, g, LIME);
    wall(b, F, 0, w, lot.y, y, 0, LIME, 215, L.plaster, 0, 0, 0); wall(b, F, 0, a, y, H, 0, LIME, 244, L.plaster, 0, 0, 0); wall(b, F, c, w, y, H, 0, LIME, 244, L.plaster, 0, 0, 0);
    const l = quadsOf(SH, 'palace');
    for (let k = -1; k <= 1; k++) {
        const s = m + k * 2 * Z, A = archPts(s, 1.2, y + 2.55, y + 2.95, 0, lod ? 3 : 8);
        if (lod) { wall(b, F, s - Z, s + Z, y, H, 0, LIME, 244, L.plaster, 0, 0, 0); archFill(b, F, A, y, 0.03, [34, 56, 50], 0, 0); }
        else {
            archWall(b, F, s - Z, s + Z, y, H, A, 0, 0.75, LIME, L.plaster); wall(b, F, s - 1.25, s + 1.25, y, y + 4.2, -0.75, [40, 66, 58], 235, 0, 0, 0, 0, 0); archBand(b, F, A, 0.14, 0.04, [226, 222, 212], L.plaster);
            if (k < 1) { const p = at(F, s + Z, 0, 0.1); tube(b, p[0], y, p[2], p[0], y + 2.3, p[2], 0.17, 0.14, 10, [214, 204, 186], 225, 240, K.paint); block(b, p[0], p[2], F.tx, F.tz, 0.22, 0.22, y + 2.3, y + 2.6, [214, 204, 186], 0, K.paint); }
        }
        put(l, 'screen', F, s - 1.2, s + 1.2, y, y + 4.15, lod ? 0.05 : -0.7, 0.12);
    }
    if (!lod) {
        for (let k = 1; k <= 8; k++) boxOn(b, F, m - 1.25, m + 1.25, g - 0.4, g + k * 0.206, 0, (9 - k) * 0.31, [158, 104, 84], L.curb);
        for (const e of [-1.3, 1.3]) { const p = at(F, m + e, 0, 2.5), q = at(F, m + e, 0, 0.1); tube(b, p[0], g + 1.0, p[2], q[0], y + 0.95, q[2], 0.025, 0.025, 5, IRON, 225, 235, K.paint); for (let i = 0; i <= 4; i++) { const u = at(F, m + e, 0, 0.1 + i * 0.6), h = y - (y - g) * i / 4; tube(b, u[0], h, u[2], u[0], h + 0.96, u[2], 0.018, 0.018, 4, IRON, 215, 230, K.paint); } }
        for (const s of [2.2, 3.1, 5.0, 5.9]) oval(b, F, s, 0.24, g + 2.7, g + 3.7, 0);
        for (let i = 0; i < 8; i++) { const s = 1.4 + i * (w - 2.8) / 7; wall(b, F, s - 0.09, s + 0.09, H - 1.0, H - 0.82, 0.01, [90, 88, 84], 200, 0, K.paint, 0, 0, 0); }
        lampOn(b, F, a - 0.8, g + 4.2); lampOn(b, F, c + 0.7, g + 4.2);
    }
    merlons(b, F, 0, w, H, 0.62, 0.22, 0.72, -0.3, 0, LIME, lod); roof(b, lot, rng(30), lot.p, H, H - 0.1, LIME, 1, true);
}

// ---- 31 the tall block beside it: small square windows high up, arched ones lower, a low door
function keep(b, bA, lot, lod, g) {
    const F = sideTo(lot, 1, -0.09), w = F.w, H = g + 14.2, C = [236, 233, 225]; rest(b, lot, F, H, g, C); wall(b, F, 0, w, lot.y, H, 0, C, 240, L.plaster, 0, 0, 0);
    for (let i = 0; i < 4; i++) wall(b, F, w * (0.2 + i * 0.2) - 0.3, w * (0.2 + i * 0.2) + 0.3, g + 9.4, g + 10.3, 0.02, [62, 60, 58], 220, 0, lod ? 0 : K.glass, 90, 0, 1);
    for (const [s, h] of [[0.18, 4.6], [0.27, 4.6], [0.55, 4.6], [0.64, 4.6], [0.55, 3.0], [0.64, 3.0], [0.82, 4.2]]) oval(b, F, w * s, 0.26, g + h, g + h + 1.15, lod);
    const D = archPts(w * 0.3, 0.62, g + 1.75, g + 1.75, 0.2, lod ? 2 : 6); archFill(b, F, D, g + 0.05, 0.02, DOOR, lod ? 0 : L.shutter, 0); if (!lod) { archBand(b, F, D, 0.16, 0.05, [214, 208, 196], L.plaster); lampOn(b, F, w * 0.44, g + 3.4); }
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 3) merlons(b, f, 0, f.w, H, 0.5, 0.28, 0.6, -0.28, 0, C, 1); } roof(b, lot, rng(31), lot.p, H, H - 0.1, C, 1, true);
}

// ---- 32 the museum's door at the end of the passage: a horseshoe in tiles, four small windows, the flag
function museum(b, bA, lot, lod, g) {
    const F = sideTo(lot, 1, -0.05), w = F.w, m = w / 2, H = g + 7.6; rest(b, lot, F, H, g, LIME); wall(b, F, 0, w, lot.y, H, 0, LIME, 238, L.plaster, 0, 0, 0);
    put(quadsOf(SH, 'museum'), 'zellij', F, m - 1.75, m + 1.75, g + 0.9, g + 4.25, 0.05, 0.1); if (lod) put(quadsOf(SH, 'museumN'), 'musee', F, 0.25, 0.95, g + 1.7, g + 1.9, 0.05, 0.1);
    const A = archPts(m, 1.0, g + 2.1, g + 2.45, 0, lod ? 3 : 9); if (lod) archFill(b, F, A, g + 0.1, 0.09, DOOR, 0, 0);
    else { const G = line(F.ax + F.nx * 0.09, F.az + F.nz * 0.09, F.tx, F.tz, w, g); archFill(b, G, A, g + 0.1, 0, DOOR, L.shutter, 0); archBand(b, G, A, 0.42, 0.05, LIME, L.plaster); for (let i = 0; i < 9; i++) { const t = 0.35 + i * 0.306, p = at(G, m - Math.cos(t) * 1.42, 0, 0.06); lathe(b, p[0], g + 2.45 + Math.sin(t) * 1.42 - 0.1, p[2], [0.02, 0, 0.12, 0.1, 0.02, 0.2], 5, LIME, L.plaster, 0, 240); } }
    for (let i = 0; i < 4; i++) oval(b, F, m - 1.35 + i * 0.9, 0.27, g + 5.0, g + 6.3, lod);
    if (!lod) { for (let k = 1; k <= 2; k++) boxOn(b, F, m - 2.4, m + 2.4, g - 0.4, g + 0.07 * k, 0, 1.4 - k * 0.45, [198, 190, 176], L.curb); const p = at(F, m, 0, -0.5); tube(b, p[0], H, p[2], p[0], H + 3.4, p[2], 0.04, 0.03, 6, [226, 226, 222], 230, 240, K.paint); cloth(b, p[0], H + 3.3, p[2], 0.9, 0.35, 1.6, 1.05, [193, 39, 45], [0, 98, 51]); }
    merlons(b, F, 0, w, H, 0.5, 0.2, 0.55, -0.28, 0, LIME, lod); roof(b, lot, rng(32), lot.p, H, H - 0.1, LIME, 1, true);
}

// ---- 33 the mosque of the Kasbah: long white walls, windows with grilles, a door under a small roof of green tiles
function mosque(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.07, 1), w = F.w, H = g + 5.6; rest(b, lot, F, H, g, LIME); wall(b, F, 0, w, lot.y, H, 0, LIME, 240, L.plaster, 0, 0, 0);
    const D = archPts(w * 0.42, 0.85, g + 2.0, g + 2.25, 0, lod ? 3 : 8); archFill(b, F, D, g + 0.05, 0.02, [70, 46, 34], lod ? 0 : L.shutter, 0);
    if (!lod) {
        archBand(b, F, D, 0.3, 0.07, [226, 214, 186], L.plaster); for (const s of [0.42 * w - 1.35, 0.42 * w + 1.35]) boxOn(b, F, s - 0.12, s + 0.12, g, g + 3.9, 0, 0.3, LIME, L.plaster); tileEave(b, F, w * 0.42 - 1.7, w * 0.42 + 1.7, g + 3.9, 0.95, 0, 0.6, false, false);
        for (const s of [0.1, 0.2, 0.62, 0.74, 0.86]) { const o = [w * s - 0.45, w * s + 0.45, g + 2.3, g + 3.6]; wall(b, F, o[0], o[1], o[2], o[3], 0.02, [54, 60, 64], 235, 0, K.glass, 80, 0, 1); if (bA) railing(bA, F, o[0], o[1], o[2], o[3], 0.1, IRON); boxOn(b, F, o[0] - 0.1, o[1] + 0.1, o[2] - 0.14, o[2], 0, 0.16, [214, 186, 128], L.plaster); }
    }
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 6) tileEave(b, f, 0, f.w, H - 0.1, 0.35, 0.35, 0.35, false, false); } roof(b, lot, rng(33), lot.p, H, H - 0.1, LIME, 1, true);
}
// ---- 34 its minaret: eight sides of brick with nets of tiles, a white crown, a slender lantern under a green cone
function minaret(b, bA, lot, lod, g) {
    const n = lot.p.length / 2, c = middle(lot), T = g + 19.4, l = quadsOf(SH, 'minaret');
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, lot.y); wall(b, F, 0, F.w, lot.y, T, 0, BRK, 236, L.plaster, 0, 0, 0); put(l, 'minlow', F, 0.14, F.w - 0.14, g + 7.2, g + 13.6, 0.03, 0.12); put(l, 'mintop', F, 0.14, F.w - 0.14, g + 14.1, g + 18.4, 0.03, 0.12);
        boxOn(b, F, -0.05, F.w + 0.05, T, T + 0.35, -0.3, 0.12, LIME, L.plaster); if (!lod) merlons(b, F, 0.05, F.w - 0.05, T + 0.35, 0.42, 0.24, 0.6, -0.24, 0.02, LIME, 0);
    }
    const V = (r, y0, y1, col, k) => tube(b, c[0], y0, c[1], c[0], y1, c[1], r, k === undefined ? r : k, 8, col, 232, 240, K.paint);
    flat(b, line(c[0] - 2.4, c[1] - 2.4, 1, 0, 4.8, T), 0, 4.8, -4.8, 0, T + 0.05, true, [206, 200, 188], 235, L.plaster, 0); V(1.12, T, T + 5.2, [190, 148, 122]); V(1.2, T + 5.2, T + 5.45, LIME); V(1.3, T + 5.45, T + 6.9, TILE, 0.06);
    tube(b, c[0], T + 6.8, c[1], c[0], T + 9, c[1], 0.035, 0.03, 5, [150, 128, 70], 230, 240, K.paint); if (!lod) for (const [y, r] of [[7.1, 0.24], [7.6, 0.18], [8.05, 0.13]]) lathe(b, c[0], T + y, c[1], [0.02, 0, r, r, 0.02, r * 2], 8, [182, 150, 78], 0, K.paint, 235);
}

// ---- 35 the Chateau York: weathered walls, three arched windows, a door in a carved frame, the keep behind, a turret at the corner
function york(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0, 1), w = F.w, H = g + 7.8; rest(b, lot, F, H, g, AGED, L.plaster); wall(b, F, 0, w, lot.y, H, 0, AGED, 226, L.plaster, 0, 0, 0);
    for (const s of [0.24, 0.5, 0.76]) { const A = archPts(w * s, 0.5, g + 5.9, g + 5.9, 0.12, lod ? 2 : 6); archFill(b, F, A, g + 4.5, 0.02, [66, 66, 66], 0, lod ? 0 : K.glass, 90); if (!lod) archBand(b, F, A, 0.16, 0.06, [206, 200, 186], L.plaster); }
    const D = archPts(w * 0.5, 0.95, g + 2.0, g + 2.3, 0, lod ? 3 : 8); archFill(b, F, D, g + 0.05, 0.05, [92, 56, 40], lod ? 0 : L.shutter, 0);
    if (!lod) {
        archBand(b, F, D, 0.26, 0.12, [202, 196, 180], L.plaster); for (const k of [-1, 1]) boxOn(b, F, w * 0.5 + k * 1.55 - 0.14, w * 0.5 + k * 1.55 + 0.14, g, g + 3.65, 0, 0.16, [202, 196, 180], L.plaster); boxOn(b, F, w * 0.5 - 1.9, w * 0.5 + 1.9, g + 3.65, g + 3.9, 0, 0.26, [202, 196, 180], L.plaster);
        ledge(b, F, 0, w, g + 4.0, 0.1, 0.07, AGED, false, false); for (const [s, a, c, col] of [[0.88, 0.05, 2.5, [92, 92, 90]], [0.7, 2.0, 2.9, [130, 48, 40]], [0.3, 1.2, 2.5, [70, 68, 66]], [0.12, 1.2, 2.5, [70, 68, 66]]]) wall(b, F, w * s - 0.42, w * s + 0.42, g + a, g + c, 0.02, col, 225, 0, K.paint, 0, 0, 0);
        lampOn(b, F, w * 0.19, g + 4.6); lampOn(b, F, w * 0.81, g + 4.6);
    }
    ledge(b, F, 0, w, H - 0.2, 0.2, 0.08, AGED, true, true); roof(b, lot, rng(35), lot.p, H, H - 0.1, AGED, 1, true);
    const q = at(F, w * 0.46, 0, -8), Q = [168, 162, 150]; block(b, q[0], q[2], F.tx, F.tz, 2.5, 2.5, H - 0.3, g + 14.6, Q, L.plaster);
    for (let k = 0; k < 4; k++) { const a = [F.tx, F.nx, -F.tx, -F.nx][k], e = [F.tz, F.nz, -F.tz, -F.nz][k], f = line(q[0] + e * 2.5 - a * 2.5, q[2] - a * 2.5 - e * 2.5, a, e, 5, g); merlons(b, f, 0, 5, g + 14.6, 0.5, 0.32, 0.8, -0.3, 0, Q, lod); if (!lod) for (const s of [1.6, 3.4]) wall(b, f, s - 0.09, s + 0.09, g + 11.6, g + 12.4, 0.01, [60, 58, 54], 210, 0, K.paint, 0, 0, 0); }
    const u = at(F, w - 1.4, 0, -1.6); block(b, u[0], u[2], F.tx, F.tz, 1.5, 1.5, H - 0.2, g + 10.2, AGED, L.plaster); block(b, u[0], u[2], F.tx, F.tz, 1.75, 1.75, g + 10.2, g + 10.4, AGED, L.plaster); lathe(b, u[0], g + 10.4, u[2], [1.3, 0, 1.2, 0.35, 0.7, 0.8, 0.05, 1.0], 8, AGED, L.plaster, 0, 232);
}

// ---- 36 the glazed arches at the corner of the square, the restaurant above them
function arcade(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0, -1), w = F.w, H = g + 5.1, q = w / 3; rest(b, lot, F, H, g, LIME); wall(b, F, 0, w, lot.y, g + 0.55, 0, [214, 200, 176], 214, L.plaster, 0, 0, 0);
    for (let k = 0; k < 3; k++) {
        const m = (k + 0.5) * q, r = q / 2 - 0.32, A = archPts(m, r, g + 2.6, g + 2.6, 0, lod ? 3 : 8); if (lod) { wall(b, F, k * q, k * q + q, g + 0.55, H, 0, LIME, 242, L.plaster, 0, 0, 0); archFill(b, F, A, g + 0.55, 0.03, [48, 50, 54], 0, 0); continue; }
        archWall(b, F, k * q, k * q + q, g + 0.55, H, A, 0, 0.5, LIME, L.plaster); wall(b, F, m - r - 0.02, m + r + 0.02, g + 0.55, g + 2.65 + r, -0.42, [64, 62, 60], 250, 0, K.glass, 60 + k * 70, 1, 1); archBand(b, F, A, 0.2, 0.06, [250, 249, 244], L.plaster);
        for (let i = 1; i < 5; i++) { const s = m - r + i * r * 0.4, h = g + 2.6 + Math.sqrt(Math.max(0, r * r - (s - m) * (s - m))); tube(b, ...at(F, s, g + 0.55, -0.36), ...at(F, s, h, -0.36), 0.022, 0.022, 4, IRON, 225, 230, K.paint); } for (const h of [g + 1.5, g + 2.6]) boxOn(b, F, m - r, m + r, h, h + 0.05, -0.4, -0.34, IRON, 0, K.paint);
    }
    if (!lod) for (let k = 1; k < 3; k++) { const p = at(F, k * q, 0, 0.16); tube(b, p[0], g, p[2], p[0], g + 2.3, p[2], 0.2, 0.17, 10, [226, 220, 206], 225, 240, K.paint); block(b, p[0], p[2], F.tx, F.tz, 0.27, 0.27, g + 2.3, g + 2.6, [226, 220, 206], 0, K.paint); }
    ledge(b, F, 0, w, H - 0.35, 0.18, 0.2, LIME, true, true); roof(b, lot, rng(36), lot.p, H, H - 0.1, LIME, 1, true);
    const c = middle(lot); block(b, c[0] - 3, c[1] + 1.5, F.tx, F.tz, 3.2, 2.6, H - 0.2, H + 3.6, LIME, L.plaster); const f = line(c[0] - 3 + F.nx * 2.6 - F.tx * 3.2, c[1] + 1.5 + F.nz * 2.6 - F.tz * 3.2, F.tx, F.tz, 6.4, H); merlons(b, f, 0, 6.4, H + 3.6, 0.5, 0.25, 0.55, -0.25, 0, LIME, lod); put(quadsOf(SH, 'macondo'), 'macondo', f, 1.5, 4.9, H + 2.2, H + 3.3, 0.05, 0.3);
}

// ---- stone: a wall round a polygon, its foot sloping out, a moulding, teeth
function fort(b, lot, lod, g, H, o) {
    const n = lot.p.length / 2, y0 = lot.y - 0.4, m = g + (H - g) * 0.52, C = o.col || RUB;
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, y0); if (F.w < 0.3) continue; const s = o.slope || 0;
        if (s) { face(b, at(F, -s * 0.6, y0, s), at(F, F.w + s * 0.6, y0, s), at(F, F.w, m, 0), at(F, 0, m, 0), F.nx, 0.2, F.nz, [C[0] * 0.92 | 0, C[1] * 0.9 | 0, C[2] * 0.86 | 0], 216, L.cobble, 0, 0.36); face(b, at(F, 0, m, 0), at(F, F.w, m, 0), at(F, F.w, H, 0), at(F, 0, H, 0), F.nx, 0, F.nz, o.up || C, 236, o.up ? L.plaster : L.cobble, 0, o.up ? 0.5 : 0.36); }
        else face(b, at(F, 0, y0, 0), at(F, F.w, y0, 0), at(F, F.w, H, 0), at(F, 0, H, 0), F.nx, 0, F.nz, C, 232, L.cobble, 0, 0.36);
        if (F.w > 2) { if (!lod) boxOn(b, F, 0, F.w, H - 1.3, H - 1.12, 0, 0.14, COP, L.plaster); const w = 1.35, k = Math.max(1, Math.round(F.w / 2.15)), u = F.w / k; for (let j = 0; j < k; j++) { const a = (j + 0.5) * u - w / 2; boxOn(b, F, a, a + w, H, H + 0.95, -0.7, 0, o.up || COP, L.plaster2); if (!lod) wall(b, F, a, a + w, H, H + 0.95, -0.7, COP, 200, L.plaster2, 0, 0, 0); } }
    }
    roof(b, lot, rng(o.seed), lot.p, H + 0.02, H - 0.1, COP, 1, true);
}
// 37 Borj en-Naam: the battery over the strait, a tower of brown stone at its end
function naam(b, bA, lot, lod, g) {
    const H = g + 6.4; fort(b, lot, lod, g, H, { seed: 37 }); const c = [-268.5, -941.5], ux = 0.968, uz = 0.252; block(b, c[0], c[1], ux, uz, 5.2, 5.2, lot.y, g + 10.8, [186, 152, 106], L.cobble);
    for (let k = 0; k < 4; k++) { const a = [ux, -uz, -ux, uz][k], e = [uz, ux, -uz, -ux][k], f = line(c[0] + e * 5.2 - a * 5.2, c[1] - a * 5.2 - e * 5.2, a, e, 10.4, g); merlons(b, f, 0, 10.4, g + 10.8, 0.8, 0.45, 0.9, -0.35, 0, [186, 152, 106], lod); if (!lod) oval(b, f, 5.2, 0.4, g + 7.6, g + 9.1, 0); }
}
// 38 the bastion before Bab Kasbah, two old guns between its teeth
function bastion(b, bA, lot, lod, g) { const H = g + 8.8; fort(b, lot, lod, g, H, { slope: 1.3, up: [200, 192, 172], seed: 38 }); if (!lod) for (const [x, z, a] of [[-314.5, -888.5, 2.5], [-309.5, -885.4, 1.9]]) bronzeCannon(b, x, H + 0.35, z, a); }

// ---- what stands there (src/world/landmarks.js KIT)
const THINGS = [];
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); };
    T('p', [[-47.6, -880], [-48, -876.4], [-48.9, -865.6]]);                                            // the palms before the palace
    T('j', [[-25.6, -875.7, 0.3], [-29.2, -869, 0.3], [-28.9, -864, 0.3]]); T('b', [[-25.4, -879.5, 1.8], [-28.4, -872, 1.8], [-31.6, -866.4, 1.8]]);
    T('c', [[-37.8, -911, -1.5708], [-40.6, -911.4, -1.5708]]);                                            // two old guns by Bab el Bahr
    T('P', [[-283.5, -908, 0], [-287, -914, 0], [-279.5, -938, 0]]); T('b', [[-279, -899.5, 1.1], [-274.5, -908.5, 1.1], [-269.5, -918.5, 1.1]]);   // Place du Tabor
    T('T', [[-318, -866.5], [-308.2, -870.6]]); T('g', [[-323, -868, 1], [-312, -870, 1], [-301, -871.5, 1], [-296, -867]]); T('j', [[-42.5, -822.5, 0], [-24, -823, 0]]); T('g', [[-39.5, -823.5], [-21.5, -821]]);
}
const FENCE = [[-45.9, -881.8], [-46.6, -874.8]], FENCE2 = [[-46.9, -871.2], [-47.6, -862.4], [-51.6, -862.2]], WHITEW = [[-325.6, -871.9], [-298, -875.3]];
export const kasbah = {
    // (0.85.0) up Rue de la Kasbah from Rue d'Italie, along the ramparts and out over the Marchan
    livelyBox: [-1150, -1110, -160, -560], lively: ['Rue de la Kasbah', 'Rue Assad Ibn Al Farrat', 'Avenue Hadj Mohamed Tazi', 'Avenue A Imam Malik', 'Avenue Ibn Al Abbar'],
    id: 'kasbah', box: [-338, -1000, 10, -800], things: THINGS, draw: { 30: palace, 31: keep, 32: museum, 33: mosque, 34: minaret, 35: york, 36: arcade, 37: naam, 38: bastion },
    chunk(b, bA, sb, ux, uz, ground, here) {
        if (ux < -40 && ux + 64 > -60 && uz < -855 && uz + 64 > -890) for (const l of [FENCE, FENCE2]) wallRun(sb, l, ground, here, { h: 0.9, t: 0.35, col: WHITE, rail: 0.75, bA, side: 1 });
        if (ux < -290 && ux + 64 > -330 && uz < -865 && uz + 64 > -880) wallRun(sb, WHITEW, ground, here, { h: 2.3, t: 0.4, col: WHITE, side: -1 });
    }
};
