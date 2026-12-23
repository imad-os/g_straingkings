// (step 8 of docs/XBOX_TV_PLAN.md, group 3) The port of the town, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real outlines (OpenStreetMap): the port's
// mosque with its arcades, its green roofs and its tall minaret, the ferry terminal under its shell of white arches with the long gallery to the ships, the white tower, the fishing
// boats at their jetties, a ferry. The mosque is shown with respect: nothing of the story happens there. The ferry is nobody's: no company's colours, no name.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, roof } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand, archFill, hipRoof, lathe, merlons, TILE } from '../realfront.js';
import { newSheet, quadsOf, put, txt, lozenge, star } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, line, block, around, middle, panes, funnelLamp } from '../placekit.js';
import { boatAt } from '../moored.js';

const SEA = -57.6, PALE = [242, 241, 236], GOLD = [206, 170, 104];
const net = (c, x, y, w, h, st, ink) => { c.fillStyle = ink; for (let j = 0; j * st * 0.5 < h; j++) for (let i = 0; i * st < w; i++) { lozenge(c, x + i * st + (j & 1 ? st / 2 : 0), y + j * st * 0.5, st * 0.3, st * 0.3); c.fill(); } };
const CELLS = [
    // the mosque: gold carving over its arches, the door, the panels of the minaret
    ['gold', 240, 40, (c, w, h) => { c.fillStyle = '#c9a468'; c.fillRect(0, 0, w, h); net(c, 0, 0, w, h, 12, '#8a6a3a'); net(c, 6, 0, w, h, 12, '#e6cf9a'); c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, 4); c.fillStyle = '#3c6a52'; for (let i = 0; i < w; i += 8) c.fillRect(i, 5, 5, 3); }],
    ['door', 110, 170, (c, w, h) => { c.fillStyle = '#7a4526'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8683a'; c.lineWidth = 2; for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) { const x = 6 + i * 52, y = 6 + j * 27; c.strokeRect(x, y, 46, 23); star(c, x + 23, y + 11.5, 9, 8); c.stroke(); } c.fillStyle = '#4e2a16'; c.fillRect(w / 2 - 2, 0, 4, h); c.fillStyle = '#d2ae62'; c.fillRect(w / 2 - 9, h * 0.55, 5, 8); c.fillRect(w / 2 + 4, h * 0.55, 5, 8); }],
    ['crown', 130, 44, (c, w, h) => { c.fillStyle = '#efece2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4beac'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const x = 20 + i * 30; c.beginPath(); c.moveTo(x - 11, h - 6); c.lineTo(x - 11, 24); c.quadraticCurveTo(x - 11, 10, x, 7); c.quadraticCurveTo(x + 11, 10, x + 11, 24); c.lineTo(x + 11, h - 6); c.stroke(); } c.strokeRect(2, 2, w - 4, h - 4); }],
    ['mpanel', 56, 400, (c, w, h) => { c.fillStyle = '#caa566'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1efe8'; c.fillRect(8, 8, w - 16, h - 16); net(c, 10, 12, w - 20, h - 24, 12, '#6b7470'); c.strokeStyle = '#a47e44'; c.lineWidth = 2; c.strokeRect(9, 9, w - 18, h - 18); }],
    ['win', 40, 110, (c, w, h) => { c.fillStyle = '#efece2'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9a468'; c.fillRect(3, 3, w - 6, h - 6); c.fillStyle = '#2c3234'; c.fillRect(8, 8, w - 16, h - 16); net(c, 8, 8, w - 16, h - 16, 9, '#7b7a6c'); }],
    // the ferry terminal
    ['gare', 420, 44, (c, w, h) => { c.fillStyle = '#eff0f0'; c.fillRect(0, 0, w, h); txt(c, 'GARE MARITIME', w * 0.29, h / 2 + 2, 34, '#1d4a94', w * 0.54, 800); txt(c, 'المحطة البحرية', w * 0.78, h / 2 + 1, 33, '#1d4a94', w * 0.38, 700); }],
    ['doors', 220, 56, (c, w, h) => { c.fillStyle = '#1d4a94'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9eef6'; c.fillRect(w / 2 - 1, 0, 2, h); txt(c, 'الوصول', w * 0.25, 13, 18, '#fff', w * 0.4, 700); txt(c, 'ARRIVÉE', w * 0.25, 31, 13, '#fff', w * 0.4, 700); txt(c, 'ARRIVAL', w * 0.25, 46, 13, '#fff', w * 0.4, 700); txt(c, 'المغادرة', w * 0.75, 13, 18, '#fff', w * 0.4, 700); txt(c, 'DÉPART', w * 0.75, 31, 13, '#fff', w * 0.4, 700); txt(c, 'DEPARTURE', w * 0.75, 46, 13, '#fff', w * 0.4, 700); }],
    ['film', 200, 110, (c, w, h) => { c.fillStyle = '#8fb3bc'; c.fillRect(0, 0, w, h); const R = rng(77); for (let i = 0; i < 60; i++) { const x = R() * w, y = h * 0.3 + R() * h * 0.7; star(c, x, y, 7 + R() * 7, 8); c.fillStyle = R() < 0.5 ? '#c3d9dd' : '#a9c8cf'; c.fill(); } c.strokeStyle = '#e4eaea'; c.lineWidth = 2; for (let x = 0; x <= w; x += 25) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 36) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }]
];
const SH = newSheet({ x: 520, z: -970, near: 380, cells: CELLS, shops: [], box: [380, -1060, 680, -900] });
const rest = (b, lot, H, g, col, n, skip) => { for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3 && !(skip && skip(f))) winwall(b, f, H, g, f.w > 5 ? n : 0, col, 230, L.plaster, 7, 0); } };

// ---- 56 the port's mosque: a white house with arcades to both sides of a high gate, green pyramids over the gate, the corners and the hall
const TX = -0.9927, TZ = 0.1204, NX = TZ, NZ = -TX;                                  // (its front looks south; along it to the left of who stands before it)
function mosque(b, bA, lot, lod, g) {
    const l = quadsOf(SH, 'mosque'), c = middle(lot), H = g + 8.4, A = g + 5.7; rest(b, lot, H, g, PALE, 0, f => f.nx * NX + f.nz * NZ > 0.9); roof(b, lot, rng(56), lot.p, H, H - 0.6, PALE, 1, true);
    for (const [ax, az, w, gate] of [[443.5, -960.9, 20.85, 1], [414.7, -964.9, 22.75, 0]]) {                                                 // the wing to the right of the gate, the one to its left; 5.2 m by the gate have no arcade
        const F = line(ax, az, TX, TZ, w, g), a = gate ? 0 : 5.2, e = gate ? w - 5.2 : w, n = Math.round((e - a) / 3), q = (e - a) / n, B = line(ax - NX * 3.2, az - NZ * 3.2, TX, TZ, w, g), s0 = gate ? e : 0, s1 = gate ? w : a;
        wall(b, F, s0, s1, g - 1, H, 0, PALE, 242, L.plaster, 0, 0, 0); wall(b, F, a, e, g - 1, g + 0.05, 0, PALE, 215, L.plaster, 0, 0, 0); wall(b, B, a, e, A - 0.1, H, 0, PALE, 240, L.plaster, 0, 0, 0); flat(b, F, a, e, -3.2, 0, A, true, [214, 210, 202], 236, L.plaster, 0); side(b, F, gate ? e : a, A, H, -3.2, 0, gate ? -1 : 1, PALE, 212, L.plaster, 0);
        if (lod) { wall(b, F, a, e, g, A, 0, PALE, 236, L.plaster, 0, 0, 0); for (let k = 0; k < n; k++) archFill(b, F, archPts(a + (k + 0.5) * q, q / 2 - 0.3, g + 2.6, g + 2.9, 0.25, 3), g, 0.03, [92, 88, 82], 0, 0); }
        else {
            wall(b, B, a, e, g, A, 0, [226, 222, 212], 190, L.plaster, 0, 0, 0); flat(b, F, a, e, -3.2, 0, A - 0.12, false, PALE, 140, L.plaster, 0); for (let k = 0; k < n; k += 2) wall(b, B, a + (k + 0.5) * q - 0.6, a + (k + 0.5) * q + 0.6, g + 0.1, g + 2.9, 0.04, k % 4 ? [96, 62, 38] : [46, 52, 54], 220, L.shutter, 0, 0, 0);
            for (let k = 0; k < n; k++) { const P = archPts(a + (k + 0.5) * q, q / 2 - 0.27, g + 2.62, g + 2.9, 0.25, 7); archWall(b, F, a + k * q, a + k * q + q, g, A, P, 0, 0.45, PALE, L.plaster); archBand(b, F, P, 0.2, 0.05, WHITE, L.plaster); }
            for (let k = 0; k <= n; k++) { const s = Math.min(e - 0.3, Math.max(a + 0.3, a + k * q)); boxOn(b, F, s - 0.33, s + 0.33, g + 2.3, g + 2.62, -0.5, 0.07, GOLD, L.plaster); }
            put(l, 'gold', F, a + 0.1, a + (e - a) / 2, g + 4.35, g + 5.1, 0.06, 0.08); put(l, 'gold', F, a + (e - a) / 2, e - 0.1, g + 4.35, g + 5.1, 0.06, 0.08); ledge(b, F, a, e, A - 0.45, 0.4, 0.2, WHITE, false, false);
            for (const [y0, y1] of [[0.9, 2.9], [4.6, 7.2]]) put(l, 'win', F, (s0 + s1) / 2 - 0.5, (s0 + s1) / 2 + 0.5, g + y0, g + y1, 0.05, 0.3); for (let k = 0; k < n; k += 2) put(l, 'win', B, a + (k + 0.5) * q - 0.3, a + (k + 0.5) * q + 0.3, A + 0.6, A + 1.8, 0.05, 0.3);
        }
        for (const f of [F, B]) ledge(b, f, f === F ? s0 : a, f === F ? s1 : e, H - 0.55, 0.3, 0.16, WHITE, false, false);
        // the pavilion at the far corner
        const p = at(F, gate ? 3.6 : w - 3.6, 0, -3.7); block(b, p[0], p[2], TX, TZ, 3.55, 3.55, A, g + 9.6, PALE, L.plaster); hipRoof(b, p[0], p[2], TX, TZ, 3.55, 3.55, 0.75, g + 9.75, 2.7, TILE, [150, 104, 56]);
    }
    // the gate: a great horseshoe in a gold band, the carved door deep in it
    const G = line(422, -956, TX, TZ, 8.26, g), m = 4.13, T = g + 12, P = archPts(m, 2.15, g + 4.0, g + 5.0, 0.12, lod ? 4 : 11), q = at(G, m, 0, -4.1);
    if (lod) { wall(b, G, 0, 8.26, g - 1, T, 0, PALE, 244, L.plaster, 0, 0, 0); archFill(b, G, P, g, 0.03, [104, 66, 40], 0, 0); }
    else { wall(b, G, 0, 8.26, g - 1, g + 0.05, 0, PALE, 220, L.plaster, 0, 0, 0); archWall(b, G, 0, 8.26, g, T, P, 0, 1.6, PALE, L.plaster); archBand(b, G, P, 0.62, 0.07, GOLD, L.plaster); wall(b, G, m - 2.2, m + 2.2, g, g + 7.6, -1.6, [230, 226, 216], 200, L.plaster, 0, 0, 0); put(l, 'door', G, m - 1.55, m + 1.55, g + 0.1, g + 4.9, -1.55, 0.05); }
    put(l, 'crown', G, m - 2.4, m + 2.4, g + 8.6, g + 10.3, 0.05, 0.1); for (const k of [0, 1]) { const w = 8.4; side(b, G, k ? 8.26 : 0, g - 1, T, -w, 0, k ? 1 : -1, PALE, 225, L.plaster, 0); } wall(b, line(G.bx - NX * 8.4, G.bz - NZ * 8.4, -TX, -TZ, 8.26, g), 0, 8.26, H, T, 0, PALE, 225, L.plaster, 0, 0, 0);
    boxOn(b, G, -0.25, 8.5, T - 0.75, T, -0.4, 0.28, [150, 104, 56], L.plaster); hipRoof(b, q[0], q[2], TX, TZ, 4.13, 4.2, 0.85, T, 3.4, TILE, [150, 104, 56]); tube(b, q[0], T + 3.3, q[2], q[0], T + 4.6, q[2], 0.05, 0.03, 5, [196, 160, 84], 230, 240, K.paint);
    for (const [s, d, h] of [[-5, -8, 4.2], [4, -10, 4.6], [13, -8, 4.2], [-9, -18, 3], [4, -20, 3.4], [16, -18, 3]]) { const o = at(line(c[0], c[1], TX, TZ, 1, g), s - 4, 0, d + 14); block(b, o[0], o[2], TX, TZ, h * 0.9, h * 0.9, H - 0.6, H + 0.7, PALE, L.plaster); hipRoof(b, o[0], o[2], TX, TZ, h * 0.9, h * 0.9, 0.4, H + 0.75, h * 0.55, TILE, [150, 104, 56]); }
}
// ---- 57 its minaret: gold edges, a tall panel of carved stone in each half of each side, teeth, the lantern with its balls
function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), T = g + 27, l = quadsOf(SH, 'mmin'), W = [240, 236, 226]; let F0 = null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y), w = F.w; F0 = F0 || F; wall(b, F, 0, w, lot.y - 0.5, g + 3.4, 0, GOLD, 236, L.plaster, 0, 0, 0); wall(b, F, 0, w, g + 3.4, T, 0, W, 242, L.plaster, 0, 0, 0); for (const s of [0, w - 0.35]) wall(b, F, s, s + 0.35, g + 3.4, T - 0.6, 0.02, GOLD, 238, L.plaster, 0, 0, 0);
        for (const s of [0.55, w / 2 + 0.15]) put(l, 'mpanel', F, s, s + w / 2 - 0.7, g + 4.4, T - 1.6, 0.04, 0.16); boxOn(b, F, -0.1, w + 0.1, T - 0.5, T, 0, 0.14, WHITE, L.plaster); merlons(b, F, 0, w, T, 0.55, 0.28, 0.85, -0.3, 0.1, WHITE, 1);
    }
    flat(b, F0, 0, F0.w, -F0.w, 0, T + 0.02, true, W, 235, L.plaster, 0); const S = around(c[0], c[1], F0.tx, F0.tz, 1.5, 1.5, T); block(b, c[0], c[1], F0.tx, F0.tz, 1.5, 1.5, T, T + 4.9, WHITE, L.plaster); for (const f of S) { put(l, 'mpanel', f, 0.75, 2.25, T + 0.9, T + 4.2, 0.03, 0.2); merlons(b, f, 0, 3, T + 4.9, 0.4, 0.24, 0.6, -0.25, 0, WHITE, 1); }
    lathe(b, c[0], T + 4.9, c[1], [1.05, 0, 1.1, 0.4, 0.9, 1.1, 0.4, 1.6, 0.05, 1.75], 10, GOLD, L.plaster, 0, 238); tube(b, c[0], T + 6.6, c[1], c[0], T + 9.6, c[1], 0.05, 0.03, 5, [196, 160, 84], 230, 240, K.paint); if (!lod) for (const [y, r] of [[6.9, 0.3], [7.7, 0.23], [8.35, 0.16]]) lathe(b, c[0], T + y, c[1], [0.02, 0, r, r, 0.02, r * 2], 8, [204, 168, 90], 0, K.paint, 240);
}

// ---- 54 the ferry terminal: a shell of white arches round a peak, glass in every arch
function terminal(b, bA, lot, lod, g) {
    const c = middle(lot), n = 9, h0 = g + 5, rise = 5.4, peak = g + 14.6, GL = [128, 190, 190], P = []; rest(b, lot, h0, g, [236, 238, 238], 0, () => !lod);
    // (the outline seen from its middle: as far as it goes at n angles)
    const R = a => { const x = Math.cos(a), z = Math.sin(a); let t = 0; for (let i = 0, m = lot.p.length / 2; i < m; i++) { const j = (i + 1) % m, ax = lot.p[i * 2] - c[0], az = lot.p[i * 2 + 1] - c[1], bx = lot.p[j * 2] - c[0], bz = lot.p[j * 2 + 1] - c[1], dx = bx - ax, dz = bz - az, d = x * dz - z * dx; if (Math.abs(d) < 1e-6) continue; const r = (ax * dz - az * dx) / d, u = (ax * z - az * x) / d; if (r > 0 && u >= 0 && u <= 1) t = Math.max(t, r); } return t; };
    for (let i = 0; i < n; i++) { const a = 0.2 - i / n * Math.PI * 2, r = R(a); P.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
    const k = lod ? 4 : 8;
    for (let i = 0; i < n; i++) {
        const p = P[i], q = P[(i + 1) % n], w = Math.hypot(q[0] - p[0], q[1] - p[1]); let F = line(p[0], p[1], (q[0] - p[0]) / w, (q[1] - p[1]) / w, w, g); if (F.nx * (p[0] - c[0]) + F.nz * (p[1] - c[1]) < 0) F = line(q[0], q[1], (p[0] - q[0]) / w, (p[1] - q[1]) / w, w, g);
        const top = u => h0 + 0.2 + rise * 4 * u * (1 - u), E = (u, o) => { const s = at(F, u * w, top(u), o || 0); return [c[0] + (s[0] - c[0]) * 1.07, s[1] + (o ? 0 : 0), c[1] + (s[2] - c[1]) * 1.07]; };
        b.two = true; for (let j = 0; j < k; j++) { const u = j / k, v = (j + 1) / k, e = E(u), f = E(v), t = 0.42, m = (x) => [c[0] + (x[0] - c[0]) * t, x[1] + (peak - x[1]) * (1 - t) * 0.86, c[1] + (x[2] - c[1]) * t], me = m(e), mf = m(f), C = [240, 241, 240]; face(b, e, f, mf, me, 0, 1, 0, C, 240, L.plaster, 0); face(b, me, mf, [c[0], peak, c[1]], [c[0], peak, c[1]], 0, 1, 0, C, 242, L.plaster, 0); face(b, [e[0], e[1] - 0.35, e[2]], [f[0], f[1] - 0.35, f[2]], f, e, F.nx, 0, F.nz, WHITE, 245, L.plaster, 0); } b.two = false;
        for (let j = 0; j < k; j++) { const u = j / k, v = (j + 1) / k; if (lod) face(b, at(F, u * w, h0, 0), at(F, v * w, h0, 0), at(F, v * w, top(v), 0), at(F, u * w, top(u), 0), F.nx, 0, F.nz, [98, 146, 150], 232, L.plaster, 0); else panes(b, F, u * w, v * w, h0, top(u), top(v), 0, GL, 1.5, 1.6, 11 + i * 7); }
        if (lod) continue;
        wall(b, F, 0, w, h0 - 0.5, h0 + 0.1, 0.06, WHITE, 240, L.plaster, 0, 0, 0); wall(b, F, 0, w, g - 0.6, g + 0.3, 0.02, [206, 206, 202], 215, L.plaster, 0, 0, 0); panes(b, F, 0, w, g + 0.3, h0 - 0.5, h0 - 0.5, 0, [104, 128, 132], 1.5, 2.1, 60 + i); const m = Math.max(2, Math.round(w / 5)); for (let j = 0; j < m; j++) wall(b, F, (j + 0.2) * w / m, (j + 0.8) * w / m, g + 0.05, g + 3.0, 0.05, [52, 58, 62], 235, 0, K.glass, 214 + j * 3, 0.4, 1);
        tube(b, p[0], g - 0.3, p[1], p[0] + (p[0] - c[0]) * 0.06, h0 + 0.3, p[1] + (p[1] - c[1]) * 0.06, 0.34, 0.5, 10, WHITE, 190, 240, K.tex);
    }
}
// ---- 55 the long gallery beside it: glass with a film of stars, the white band with the name, a strip of windows, the thin roof on its columns
function gallery(b, bA, lot, lod, g) {
    const l = quadsOf(SH, 'gal'), front = f => f.nx * -0.83 + f.nz * 0.55 > 0.8 && f.w > 20, H = g + 8.7, W = [240, 241, 241]; roof(b, lot, rng(55), lot.p, H, H - 0.1, W, 1, true);
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; if (!front(f)) { winwall(b, f, H, g, 0, W, 232, L.plaster, 7, 0); boxOn(b, f, 0, f.w, H - 0.2, H + 0.25, 0, 0.8, W, L.plaster); continue; }
        wall(b, f, 0, f.w, g - 1, g + 0.2, 0, W, 215, L.plaster, 0, 0, 0); boxOn(b, f, 0, f.w, g + 4.3, g + 6.2, 0, 1.3, W, L.plaster); boxOn(b, f, -0.4, f.w + 0.4, H - 0.15, H + 0.3, -0.5, 2.3, W, L.plaster);
        if (lod) { winwall(b, line(f.ax, f.az, f.tx, f.tz, f.w, g + 0.2), g + 4.3, g, 9, [120, 160, 168], 232, L.plaster, 255, 0); wall(b, f, 0, f.w, g + 6.2, H - 0.1, 0.02, [96, 128, 138], 225, L.plaster, 0, 0, 0); }
        else { const n = Math.round(f.w / 8), q = f.w / n; for (let k = 0; k < n; k++) if (k % 3 === 1) put(l, 'film', f, k * q, k * q + q, g + 0.2, g + 4.3, 0.03, 0.35); panes(b, f, 0, f.w, g + 0.2, g + 4.3, g + 4.3, 0, [124, 164, 172], 1.6, 2.05, 31 + i); panes(b, f, 0, f.w, g + 6.2, H - 0.1, H - 0.1, 0.02, [104, 140, 150], 1.2, 2.4, 77 + i); for (let s = 4; s < f.w; s += 8) { const p = at(f, s, 0, 2.0); tube(b, p[0], g + 6.2, p[2], p[0], H - 0.1, p[2], 0.1, 0.1, 6, W, 220, 235, K.paint); } }
        if (f.w > 40) { put(l, 'gare', f, f.w / 2 - 10, f.w / 2 + 10, g + 4.4, g + 6.1, 1.34, 0.8); put(l, 'doors', f, f.w / 2 - 4, f.w / 2 + 4, g + 2.75, g + 4.25, 0.08, 0.6); }
    }
}
// ---- 58 the port's white tower: a broad house under it, long slits up its sides
function tower(b, bA, lot, lod, g) {
    const c = middle(lot), H = g + 8.6, T = g + 37, W = [236, 232, 224]; rest(b, lot, H, g, W, 2); roof(b, lot, rng(58), lot.p, H, H - 0.5, W, 1, true); const F0 = frame(lot.p, 0, lot.y); block(b, c[0], c[1], F0.tx, F0.tz, 4.6, 4.6, H - 0.2, T, W, L.plaster);
    for (const f of around(c[0], c[1], F0.tx, F0.tz, 4.6, 4.6, g)) { for (let k = 0; k < 4; k++) { const s = 1.2 + k * 1.9; wall(b, f, s, s + 1.1, H + 3, T - 6.2, 0.03, [150, 150, 146], 215, L.plaster, 0, 0, 0); } wall(b, f, 0.7, 8.5, T - 5.2, T - 1.2, 0.03, [96, 112, 120], 225, L.plaster, 0, 0, 0); for (let k = 0; k < 6; k++) boxOn(b, f, 0.7 + k * 1.46, 1.0 + k * 1.46, T - 5.6, T - 0.6, 0, 0.3, WHITE, L.plaster); boxOn(b, f, -0.3, 9.5, T - 0.6, T + 0.2, 0, 0.35, WHITE, L.plaster); }
    tube(b, c[0], T, c[1], c[0], T + 7, c[1], 0.12, 0.04, 6, [200, 60, 50], 230, 240, K.paint);
}

// ---- a ferry at the long pier: hull, three white decks with their windows, a funnel; nobody's ship
const FERRY = [794, -970.5, 0.968, -0.246];
function ferry(b, sb) {
    const [x, z, ux, uz] = FERRY, L2 = 36, W2 = 6.8, NAVY = [34, 52, 86], WH = [240, 240, 238], P = (a, c, y) => [x + ux * a - uz * c, SEA + y, z + uz * a + ux * c];
    // the hull in ten pieces a side: narrower to the bow and to the keel
    const half = a => a < 14 ? W2 : W2 * Math.sqrt(Math.max(0, 1 - Math.pow((a - 14) / 23, 2))), n = 14;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = -L2 + (2 * L2 + 0.9) * i / n, c = -L2 + (2 * L2 + 0.9) * (i + 1) / n, r = half(a) * s, q = half(c) * s; for (const [y0, y1, k0, k1, col] of [[-0.6, 1.2, 0.86, 0.94, [120, 44, 40]], [1.2, 3.6, 0.94, 1, NAVY], [3.6, 6.4, 1, 1, WH]]) face(sb, P(a - (1 - k0) * 3, r * k0, y0), P(c - (1 - k0) * 3, q * k0, y0), P(c, q * k1, y1), P(a, r * k1, y1), -uz * s, 0, ux * s, col, 236, L.plaster, 0); if (s > 0) face(sb, P(a, -half(a), 6.4), P(c, -half(c), 6.4), P(c, half(c), 6.4), P(a, half(a), 6.4), 0, 1, 0, [146, 168, 156], 236, L.plaster, 0); }
    face(sb, P(-L2, -W2, -0.5), P(-L2, W2, -0.5), P(-L2, W2, 6.4), P(-L2, -W2, 6.4), -ux, 0, -uz, WH, 225, L.plaster, 0); face(sb, P(-L2 - 0.05, -W2 + 1.4, 1.4), P(-L2 - 0.05, W2 - 1.4, 1.4), P(-L2 - 0.05, W2 - 1.4, 5.6), P(-L2 - 0.05, -W2 + 1.4, 5.6), -ux, 0, -uz, [70, 76, 84], 200, L.rolling, 0);
    const o = P(0, 0, 0); let a0 = -30, a1 = 15; for (let d = 0; d < 3; d++) { const y = SEA + 6.4 + d * 2.8, hw = (a1 - a0) / 2, m = P((a0 + a1) / 2, 0, 0), S = around(m[0], m[2], ux, uz, hw, W2 - 0.4 - d * 0.7, y); block(sb, m[0], m[2], ux, uz, hw, W2 - 0.4 - d * 0.7, y, y + 2.8, WH, L.plaster); for (const f of S) { wall(sb, f, 0.8, f.w - 0.8, y + 1.0, y + 1.95, 0.03, [58, 78, 96], 225, L.plaster, 0, 0, 0); } block(sb, m[0], m[2], ux, uz, hw + 0.5, W2 - 0.1 - d * 0.7, y + 2.72, y + 2.9, WH, L.plaster); a0 += 5; a1 -= 3.5; }
    const f = P(-14, 0, 0); block(sb, f[0], f[2], ux, uz, 3, 1.8, SEA + 14.8, SEA + 19.4, NAVY, L.plaster); block(sb, f[0], f[2], ux, uz, 3.05, 1.85, SEA + 16.6, SEA + 17.8, WH, L.plaster); const r = P(4, 0, 0); tube(b, r[0], SEA + 14.8, r[2], r[0], SEA + 22, r[2], 0.16, 0.06, 6, [230, 230, 228], 225, 240, K.paint); void o;
}
// ---- the fishing boats: two deep along the three jetties
const JET = [[144, -1281, 121.7, -1150], [207.4, -1290, 183.5, -1143], [268.6, -1290, 244, -1134]], FLEET = [];
{ const R = rng(5601); for (const [ax, az, bx, bz] of JET) { const w = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / w, tz = (bz - az) / w; for (const s of [-1, 1]) for (let a = 8; a < w - 14; a += 6.2 + R() * 3.5) for (let k = 0; k < 2; k++) { if (R() < (k ? 0.55 : 0.18)) continue; const d = s * (4.4 + 5.6 + k * 11 + R()), n = [-tz * s, tx * s]; FLEET.push([ax + tx * a - tz * d, az + tz * a + tx * d, Math.atan2(n[1], n[0]) + (R() - 0.5) * 0.2, 4, R() * 1000 | 0]); } } }

const things = [];
for (let i = 0; i < 6; i++) { things.push(['p', 394.5 + i * 3.6, -960.6 + i * 0.45, 0]); if (i < 5) things.push(['p', 427.5 + i * 3.6, -956.4 + i * 0.43, 0]); }
for (const [x, z, a] of [[404, -956, 0], [420.5, -950.5, 0], [438, -952.5, 0]]) things.push(['L', x, z, a]);
for (const [x, z] of [[470, -960], [500, -950], [530, -960], [560, -940], [590, -950], [600, -925], [500, -985], [540, -990], [580, -980], [420, -1024], [460, -1030], [518.6, -1041.6], [350, -1040], [280, -1052], [220, -1064]]) things.push(['u', x, z, 0]);
for (let i = 0; i < 7; i++) things.push(['j', 606 - i * 5.2, -1000.5 - i * 4.9, 0.7]);
export default {
    id: 'port', box: [60, -1320, 900, -860], draw: { 54: terminal, 55: gallery, 56: mosque, 57: minaret, 58: tower }, things,
    kit: { u: (b, bA, x, y, z, a, i, glow) => { funnelLamp(b, x, y, z, glow, 7); return 0.16; } },
    chunk(b, bA, sb, ux, uz, ground, here) { for (const q of FLEET) if (here(q[0], q[1])) boatAt(sb, b, q[0], SEA, q[1], q[2], q[3], q[4]); if (here(FERRY[0], FERRY[1])) ferry(b, sb); }
};
