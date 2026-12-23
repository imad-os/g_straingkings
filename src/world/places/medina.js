// (step 8 of docs/XBOX_TV_PLAN.md, group 2) The medina under the Kasbah, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real outlines
// (OpenStreetMap): the Petit Socco with its cafes and Palais Zahia, Rue Siaghine with the Spanish church's bell tower, the Grand Mosque's door and minaret on Rue de la Marine,
// Hotel Continental over the port, the white house with the arches and the round tower at the walls' foot. The places of worship are shown with respect: nothing of the story happens there.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, side, flat, ledge, winwall, roof, balcony } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archBand, archFill, merlons, tileEave, lathe, railing, TILE, TILE_D } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, lozenge, arch, star } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, IRON, sideTo, middle, line, block, windows, inPoly, lantern } from '../placekit.js';

// the shops: a point inside the house by its front (OpenStreetMap), cell, width on the wall, height of its foot over the pavement
const SHOPS = [[88, -546.4, 'central', 5, 3.2], [99, -532.5, 'tingis', 4.6, 3.2], [121, -541, 'fuentes', 4.4, 6.9], [111, -548.6, 'bazar', 3.2, 3.1], [55, -533.4, 'manara', 4, 3.2], [31, -515, 'change', 3, 3.1]];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const GREEN = '#2f7a5a', DGREEN = '#1f5a42';
const tiles = (c, x, y, w, h, st, a, b) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = a; c.fillRect(x, y, w, h); c.fillStyle = b; for (let j = 0; j * st < h + st; j++) for (let i = 0; i * st < w + st; i++) if ((i * 7 + j * 5) % 4 === 0) c.fillRect(x + i * st, y + j * st, st - 1, st - 1); c.restore(); };
const net = (c, x, y, w, h, st, ink) => { c.fillStyle = ink; for (let j = 0; j * st * 0.5 < h; j++) for (let i = 0; i * st < w; i++) { lozenge(c, x + i * st + (j & 1 ? st / 2 : 0), y + j * st * 0.5, st * 0.33, st * 0.33); c.fill(); } };
const CELLS = [
    B('central', 290, '#f0ead8', '#5a2c1c', 'GRAN CAFÉ CENTRAL', 'مقهى', '#5a2c1c'), B('tingis', 270, '#efc552', '#33231a', 'CAFÉ TINGIS', 'مقهى'), B('fuentes', 260, '#f2eee2', '#5b4a3a', 'HÔTEL FUENTES', 'فندق', '#a08c70'),
    B('bazar', 200, '#7a3524', '#f3e2bd', 'BAZAR', 'منتوجات تقليدية'), B('manara', 240, '#e9e6dc', '#33485a', 'AL MANARA', 'مقهى المنارة'), B('change', 190, '#22324e', '#f4e6b4', 'CHANGE', 'صرف'),
    ['zahia', 300, 36, (c, w, h) => { c.fillStyle = '#8fc0b0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4d7f70'; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, h - 4); txt(c, 'Palais Zahia', w * 0.27, h / 2 + 1, 24, '#26463c', w * 0.44, 600); txt(c, 'قصر الزاهية', w * 0.74, h / 2 + 1, 25, '#26463c', w * 0.4, 700); star(c, w / 2 + 2, h / 2, 10, 8); c.fillStyle = '#7a3a26'; c.fill(); }],
    // Palais Zahia: the big red window of carved wood on its first floor
    ['zwin', 190, 130, (c, w, h) => {
        c.fillStyle = '#8f2f2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9b9a4'; for (let x = 4; x < w; x += 9) { c.fillRect(x, 4, 5, 5); c.fillRect(x, 13, 5, 4); } c.fillStyle = '#6d2220'; c.fillRect(14, 22, w - 28, h - 26); c.fillStyle = '#4a2a28'; c.fillRect(40, 26, w - 80, 58);
        c.fillStyle = '#7a4a44'; for (let y = 30; y < 82; y += 5) c.fillRect(40, y, w - 80, 2); c.strokeStyle = '#b5564e'; c.lineWidth = 2; for (let x = 18; x < w - 18; x += 12) for (let y = 90; y < h - 8; y += 12) c.strokeRect(x, y, 9, 9);
    }],
    // the Grand Mosque: the green carved tiles round its door (the arch itself is a shape before them)
    ['portal', 200, 210, (c, w, h) => {
        tiles(c, 0, 0, w, h, 7, '#3d6b58', '#5f8a74'); const x = w / 2, y = 118; for (let i = 0; i < 25; i++) for (const [r, k] of [[74, '#d9d2bd'], [88, '#24493b']]) { const a = Math.PI + (i + (r > 80 ? 0.5 : 0)) / 24 * Math.PI; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 7, 0, 7); c.fillStyle = k; c.fill(); }
        net(c, 6, 6, w - 12, 30, 15, '#d9d2bd'); c.fillStyle = '#efeadb'; c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h); c.fillStyle = '#8b8f86'; c.fillRect(6, 136, 34, h - 136); c.fillRect(w - 40, 136, 34, h - 136); c.strokeStyle = '#5c615a'; c.lineWidth = 2; for (const q of [10, w - 36]) c.strokeRect(q, 142, 26, h - 150);
    }],
    ['carved', 220, 60, (c, w, h) => { c.fillStyle = '#5e2a22'; c.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { arch(c, 8 + i * 15.7, h - 4, 13, 30); c.fillStyle = i & 1 ? '#7c3c30' : '#46201a'; c.fill(); } c.fillStyle = '#8a4638'; for (let i = 0; i < 28; i++) c.fillRect(i * 8, 6, 5, 12); c.fillStyle = '#a4604a'; c.fillRect(0, 22, w, 2); }],
    // its minaret: a frame of green tiles, a net of white stone, a lozenge of small tiles; two pointed arches over it
    ['mmain', 130, 330, (c, w, h) => {
        c.fillStyle = '#eef0ea'; c.fillRect(0, 0, w, h); tiles(c, 5, 5, w - 10, h - 10, 6, '#3c7c62', '#5b9479'); c.fillStyle = '#e9eae2'; c.fillRect(20, 20, w - 40, h - 40); c.fillStyle = '#4b8069'; c.fillRect(26, 26, w - 52, h - 52); net(c, 26, 26, w - 52, h - 52, 13, '#eeefe8');
        arch(c, w / 2, h - 36, 58, 210); c.fillStyle = '#eceee6'; c.fill(); arch(c, w / 2, h - 42, 42, 184); c.fillStyle = '#7d8f8c'; c.fill(); c.save(); c.clip(); for (let j = 0; j < 26; j++) for (let i = 0; i < 8; i++) { lozenge(c, 38 + i * 9 + (j & 1 ? 4.5 : 0), 100 + j * 8, 4, 3.6); c.fillStyle = ['#c79a5a', '#e9e4d2', '#3e6a7a', '#b9854a'][(i + j * 3) % 4]; c.fill(); } c.restore();
    }],
    ['mtop', 130, 92, (c, w, h) => { c.fillStyle = '#eef0ea'; c.fillRect(0, 0, w, h); for (const x of [36, 94]) { arch(c, x, h - 6, 52, 78); c.save(); c.clip(); tiles(c, x - 26, 4, 52, h, 6, '#2f7a5c', '#5b9479'); c.restore(); arch(c, x, h - 6, 52, 78); c.strokeStyle = '#d5d8cf'; c.lineWidth = 4; c.stroke(); } }],
    ['mlant', 60, 110, (c, w, h) => { for (let y = 0; y < h; y += 8) { c.fillStyle = (y / 8) & 1 ? '#a8574a' : '#e9e0d2'; c.fillRect(0, y, w, 8); } arch(c, w / 2, h - 10, 28, 80); c.fillStyle = '#e9e7de'; c.fill(); arch(c, w / 2, h - 14, 20, 66); c.fillStyle = '#4d6f7a'; c.fill(); }],
    // the Spanish church: its dial in a red ring, the painted stage under it
    ['dial', 96, 96, (c, w, h) => { c.fillStyle = '#f1ece4'; c.fillRect(0, 0, w, h); c.beginPath(); c.arc(48, 48, 41, 0, 7); c.fillStyle = '#b2433c'; c.fill(); c.beginPath(); c.arc(48, 48, 34, 0, 7); c.fillStyle = '#d6cfc0'; c.fill(); c.strokeStyle = '#5a5148'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(48 + Math.cos(a) * 12, 48 + Math.sin(a) * 12); c.lineTo(48 + Math.cos(a) * 32, 48 + Math.sin(a) * 32); c.stroke(); } c.beginPath(); c.arc(48, 48, 11, 0, 7); c.fillStyle = '#4c6a74'; c.fill(); }],
    ['belfry', 150, 96, (c, w, h) => { c.fillStyle = '#efe2d8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#cf7f78'; c.lineWidth = 4; for (const x of [27, w - 27]) { c.beginPath(); c.arc(x, 46, 15, 0, 7); c.stroke(); c.beginPath(); c.arc(x, 46, 7, 0, 7); c.stroke(); } for (const x of [59, 91]) { arch(c, x, h - 8, 25, 72); c.fillStyle = '#3a302c'; c.fill(); c.strokeStyle = '#b2433c'; c.lineWidth = 3; c.stroke(); } c.fillStyle = '#cf7f78'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 5, w, 5); }],
    ['conti', 400, 44, (c, w, h) => { c.fillStyle = '#f3f0e6'; c.fillRect(0, 0, w, h); txt(c, 'HOTEL  CONTINENTAL', w / 2, h / 2 + 2, 38, '#b3282c', w * 0.96); }]
];
const SH = newSheet({ x: 140, z: -600, near: 380, cells: CELLS, shops: SHOPS, box: [-60, -625, 215, -500] });
const PLAIN = [240, 240, 235];
const rest = (b, lot, F, H, g, col, code, n) => { for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 0.3 && i !== F.i) winwall(b, f, H, g, f.w > 5 ? n || 0 : 0, col, 226, L.plaster, code || 0, 0); } };

// ---- 40 the Grand Mosque: white walls under a coping of green tiles; the great door in green carved tiles under a porch of dark red wood
function mosque(b, bA, lot, lod, g) {
    const F = sideTo(lot, -0.585, -0.811), w = F.w, H = g + 6.6, m = w * 0.7, P = 3.2; rest(b, lot, F, H, g, PLAIN);
    wall(b, F, 0, w, lot.y, H, 0, PLAIN, 242, L.plaster, 0, 0, 0); for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 3) tileEave(b, f, 0, f.w, H - 0.05, 0.3, 0.7, 0.55, false, false); } roof(b, lot, rng(40), lot.p, H, H - 0.1, PLAIN, 1, true);
    // the door: two white piers with columns of dark red, between them the tiles, the horseshoe in a white band
    for (const k of [-1, 1]) { const s = m + k * (P + 0.35); boxOn(b, F, s - 0.45, s + 0.45, g - 0.3, g + 7.4, 0, 1.0, PLAIN, L.plaster); boxOn(b, F, s - 0.52, s + 0.52, g - 0.3, g + 3.1, 0.9, 1.12, [96, 34, 30], L.plaster); }
    wall(b, F, m - P, m + P, H - 0.1, g + 7.4, 0.02, PLAIN, 230, L.plaster, 0, 0, 0); const l = quadsOf(SH, 'mosque'); put(l, 'portal', F, m - P + 0.05, m + P - 0.05, g + 0.35, g + 6.6, 0.08, 0.16);
    const A = archPts(m, 1.75, g + 3.0, g + 3.65, 0, lod ? 3 : 9), G = line(F.ax + F.nx * 0.12, F.az + F.nz * 0.12, F.tx, F.tz, w, g);
    if (lod) archFill(b, F, A, g + 0.3, 0.12, [36, 40, 36], 0, 0); else { archFill(b, G, A, g + 0.3, 0.02, [38, 42, 38], L.shutter, 0); archBand(b, G, A, 0.42, 0.1, WHITE, L.plaster); for (const k of [-1, 1]) boxOn(b, G, m + k * 1.95 - 0.25, m + k * 1.95 + 0.25, g + 0.3, g + 3.0, 0, 0.18, [96, 34, 30], L.plaster); for (let k = 0; k < 8; k++) boxOn(b, F, m - P, m + P, g - 2.4, g + 0.3 - k * 0.16, 0, 0.85 + k * 0.3, [150, 152, 146], L.curb); }
    // the porch: carved wood on both sides, its green roof
    boxOn(b, F, m - P - 0.9, m + P + 0.9, g + 6.7, g + 7.9, 0, 1.9, [94, 42, 34], L.plaster); put(l, 'carved', F, m - P - 0.85, m + P + 0.85, g + 6.75, g + 7.85, 1.93, 0.1); tileEave(b, F, m - P - 1.2, m + P + 1.2, g + 7.9, 2.35, 0.7, 1.5, false, false);
    face(b, at(F, m - P - 1.2, g + 7.9, 2.35), at(F, m - P - 1.2, g + 7.9, -0.7), at(F, m - P - 1.2, g + 9.4, -0.7), at(F, m - P - 1.2, g + 9.4, -0.72), -F.tx, 0, -F.tz, PLAIN, 210, L.plaster, 0); face(b, at(F, m + P + 1.2, g + 7.9, 2.35), at(F, m + P + 1.2, g + 7.9, -0.7), at(F, m + P + 1.2, g + 9.4, -0.7), at(F, m + P + 1.2, g + 9.4, -0.72), F.tx, 0, F.tz, PLAIN, 210, L.plaster, 0);
    if (!lod) { const c = [m - P - 6, m - P - 11]; for (const s of c) if (s > 6) { const D = archPts(s, 0.6, g + 1.9, g + 2.1, 0, 6); archFill(b, F, D, g + 0.05, 0.02, [92, 62, 42], L.shutter, 0); archBand(b, F, D, 0.16, 0.05, [226, 224, 214], L.plaster); } }
}
// ---- 41 its minaret: four white sides with green tiles, teeth, a small striped lantern
function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), T = g + 24, l = quadsOf(SH, 'mminaret'); let F0 = null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y), w = F.w; F0 = F0 || F; wall(b, F, 0, w, lot.y, T, 0, PLAIN, 240, L.plaster, 0, 0, 0); put(l, 'mmain', F, 0.45, w - 0.45, g + 8.2, g + 19.2, 0.04, 0.14); put(l, 'mtop', F, 0.45, w - 0.45, g + 19.7, g + 23.2, 0.04, 0.14);
        merlons(b, F, 0, w, T, 0.62, 0.3, 0.95, -0.35, 0, PLAIN, lod);
    }
    flat(b, F0, -0.05, F0.w + 0.05, -F0.w - 0.1, 0, T + 0.02, true, [214, 212, 204], 235, L.plaster, 0); block(b, c[0], c[1], F0.tx, F0.tz, 1.15, 1.15, T, T + 4.6, [196, 132, 116], L.plaster);
    for (let k = 0; k < 4; k++) { const a = [F0.tx, F0.nx, -F0.tx, -F0.nx][k], e = [F0.tz, F0.nz, -F0.tz, -F0.nz][k], f = line(c[0] + e * 1.15 - a * 1.15, c[1] - a * 1.15 - e * 1.15, a, e, 2.3, T); put(l, 'mlant', f, 0.06, 2.24, T + 0.1, T + 4.4, 0.03, 0.16); tileEave(b, f, -0.15, 2.45, T + 4.6, 0.3, 1.15, 1.3, false, false); }
    tube(b, c[0], T + 5.7, c[1], c[0], T + 8.6, c[1], 0.04, 0.03, 5, [150, 128, 70], 230, 240, K.paint); if (!lod) for (const [y, r] of [[6.2, 0.26], [6.8, 0.2], [7.35, 0.14]]) lathe(b, c[0], T + y, c[1], [0.02, 0, r, r, 0.02, r * 2], 8, [96, 122, 106], 0, K.paint, 235);
}

// ---- 42 the bell tower of the Spanish church on Rue Siaghine: a plain foot, the open stage with its bells, the dial, a red dome under a cross
function bells(b, bA, lot, lod, g) {
    const c = middle(lot), l = quadsOf(SH, 'bells'), C = [240, 232, 220], RD = [178, 76, 66], h1 = g + 13.4, h2 = g + 17.2, h3 = g + 21.4; let F = null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        F = frame(lot.p, i, lot.y); const w = F.w; wall(b, F, 0, w, lot.y, h2, 0, C, 240, L.plaster, 0, 0, 0); put(l, 'belfry', F, 0.15, w - 0.15, h1, h2 - 0.3, 0.03, 0.14); ledge(b, F, 0, w, h1 - 0.2, 0.16, 0.14, RD, true, true); shelfRed(b, F, h2);
        if (F.nz < -0.7) { const D = archPts(w / 2, 1.05, g + 2.6, g + 2.6, 0.1, lod ? 3 : 7); archFill(b, F, D, g + 0.05, 0.03, [84, 54, 38], lod ? 0 : L.shutter, 0); if (!lod) { archBand(b, F, D, 0.26, 0.08, WHITE, L.plaster); const O = archPts(w / 2, 0.7, g + 8.0, g + 8.0, 0, 6); archFill(b, F, O, g + 6.4, 0.03, [70, 78, 84], 0, K.glass, 120); archBand(b, F, O, 0.18, 0.06, WHITE, L.plaster); } }
        const q = 0.55, f = line(F.ax + F.tx * q - F.nx * q, F.az + F.tz * q - F.nz * q, F.tx, F.tz, w - 2 * q, g); wall(b, f, 0, f.w, h2, h3, 0, WHITE, 244, L.plaster, 0, 0, 0); put(l, 'dial', f, f.w / 2 - 1.35, f.w / 2 + 1.35, h2 + 0.75, h2 + 3.45, 0.04, 0.25); ledge(b, f, 0, f.w, h3 - 0.2, 0.2, 0.18, WHITE, true, true); if (!lod) for (const s of [0.18, f.w - 0.18]) { const p = at(f, s, 0, -0.18); lathe(b, p[0], h3, p[2], [0.16, 0, 0.18, 0.1, 0.04, 0.75], 6, WHITE, L.plaster, 0, 240); }
        flat(b, F, 0, w, -q - 0.05, 0.05, h2 + 0.02, true, [214, 178, 160], 232, L.plaster, 0); if (bA && !lod) railing(bA, F, 0, w, h2, h2 + 0.95, 0.14, [150, 50, 44]);
    }
    flat(b, F, 0.5, F.w - 0.5, -F.w + 0.5, -0.5, h3 - 0.02, true, WHITE, 236, L.plaster, 0); lathe(b, c[0], h3 - 0.05, c[1], [1.95, 0, 1.95, 0.35, 1.8, 0.95, 1.4, 1.55, 0.8, 1.98, 0.1, 2.15], lod ? 8 : 14, RD, L.plaster, 0, 236);
    tube(b, c[0], h3 + 2, c[1], c[0], h3 + 4.2, c[1], 0.055, 0.05, 5, IRON, 230, 240, K.paint); block(b, c[0], c[1], F.tx, F.tz, 0.5, 0.05, h3 + 3.35, h3 + 3.47, IRON, 0, K.paint);
}
const shelfRed = (b, F, h) => boxOn(b, F, -0.18, F.w + 0.18, h - 0.28, h, 0, 0.22, [184, 84, 74], L.plaster);

// ---- 43 Palais Zahia on the Petit Socco: white, a great red window, green tiles, the name in two languages
function zahia(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0, 1), w = F.w, H = g + 11.4, R = rng(43), l = quadsOf(SH, 'zahia'), RW = [130, 48, 44], lefty = w * 0.46;               // (+s runs to the viewer's left: the big window and the shop are there)
    rest(b, lot, F, H, g, WHITE, 11 + 45, 3); wall(b, F, 0, w, lot.y, H, 0, WHITE, 243, L.plaster, 0, 0, 0); roof(b, lot, R, lot.p, H, H - 0.1, WHITE, 1, true);
    put(l, 'zwin', F, lefty + 0.45, w - 0.5, g + 4.5, g + 7.1, 0.14, 0.12); put(l, 'zahia', F, lefty + 0.1, w - 0.15, g + 3.05, g + 3.6, 0.3, 0.7); if (lod) return;
    boxOn(b, F, lefty + 0.35, w - 0.4, g + 4.4, g + 7.2, 0, 0.12, RW, L.plaster); tileEave(b, F, lefty, w, g + 3.62, 0.7, 0, 0.42, false, false); boxOn(b, F, lefty + 0.05, w - 0.1, g + 3.0, g + 3.62, 0, 0.28, [64, 112, 96], L.plaster);
    wall(b, F, lefty + 0.3, lefty + (w - lefty) * 0.5, g + 0.1, g + 2.95, 0.02, [214, 216, 214], 235, L.rolling, 0, 0, 0); wall(b, F, lefty + (w - lefty) * 0.55, w - 0.25, g + 0.3, g + 2.95, 0.02, [70, 66, 62], 240, 0, K.glass, 170, 0, 1);
    for (let k = 0; k < 3; k++) { const q = (w - lefty) / 3, s = lefty + (k + 0.5) * q; boxOn(b, F, s - q * 0.38, s + q * 0.38, g + 7.75, g + 9.75, 0, 0.09, WHITE, L.plaster); wall(b, F, s - q * 0.28, s + q * 0.28, g + 7.9, g + 9.6, 0.11, k === 1 ? [168, 52, 46] : [104, 66, 58], 236, L.rolling, 0, 0, 0); }
    { const s = w * 0.24, D = archPts(s, 0.85, g + 2.05, g + 2.3, 0.12, 8); wall(b, F, s - 1.35, s + 1.35, g + 0.1, g + 4.0, 0.03, [70, 104, 96], 235, L.plaster, 0, 0, 0); const G = line(F.ax + F.nx * 0.05, F.az + F.nz * 0.05, F.tx, F.tz, w, g); archFill(b, G, D, g + 0.1, 0, [98, 58, 38], L.shutter, 0); archBand(b, G, D, 0.4, 0.06, WHITE, L.plaster);
      const O = archPts(s, 0.36, g + 5.5, g + 5.5, 0.1, 6); archFill(b, F, O, g + 4.6, 0.03, [150, 48, 44], L.rolling, 0); const Q = archPts(s, 0.75, g + 5.7, g + 5.7, 0.5, 7); archBand(b, F, Q, 0.16, 0.1, WHITE, L.plaster); if (bA) balcony(b, bA, F, s - 1.2, s + 1.2, g + 7.6, 0.75, [150, 54, 48]); wall(b, F, s - 0.55, s + 0.55, g + 7.65, g + 9.7, 0.02, [66, 72, 76], 240, 0, K.glass, 120, 0, 1); }
    tileEave(b, F, 0, w, H - 1.2, 0.45, 0, 0.35, false, false); put(l, 'zahia', F, lefty + 0.4, w - 0.4, H - 1.0 - 0.75, H - 1.0 - 0.3, 0.06, 0.3); for (const s of [lefty, 0.3]) { const p = at(F, s, 0, 0.35); lathe(b, p[0], g + 4.6, p[2], [0.05, 0, 0.13, 0.08, 0.17, 0.42, 0.02, 0.6], 6, [255, 206, 130], 0, K.light, 250); }
    if (bA) railing(bA, F, 0.1, w - 0.1, H, H + 0.9, -0.3, IRON);
}

// ---- 44 Hotel Continental: long white fronts over the port, dark green windows in rows, yellow bands, its name in red, the terrace with its arches
function continental(b, bA, lot, lod, g) {
    const C = [243, 238, 222], Y = [226, 196, 120], n = 4, H = g + 14.6, R = rng(44), GR = [46, 66, 56]; const F = sideTo(lot, 0.81, 0.584);
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; const front = f.nx * 0.81 + f.nz * 0.3 > 0.3 && f.w > 5;
        if (!front || lod) winwall(b, f, H, g, f.w > 4 ? n : 0, C, 234, L.plaster, 11 + 45, 0);
        else { const o = { ...f, base: f.base }; wall(b, f, 0, f.w, lot.y, g + 0.6, 0, C, 220, L.plaster, 0, 0, 0); windows(b, bA, o, g + 0.6, n, 3.35, 3.0, 1.15, 0.85, 2.65, C, GR, [70, 84, 74], R); for (let k = 1; k < n; k++) ledge(b, f, 0, f.w, g + 0.5 + k * 3.35, 0.16, 0.1, Y, true, true); wall(b, f, 0, f.w, g + 0.6 + n * 3.35, H, 0, C, 240, L.plaster, 0, 0, 0); }
        ledge(b, f, 0, f.w, H - 0.4, 0.3, 0.25, Y, true, true);
    }
    roof(b, lot, R, lot.p, H, H - 0.1, C, 1, true); put(quadsOf(SH, 'conti'), 'conti', F, F.w / 2 - 8.5, F.w / 2 + 8.5, g + 13.0 - 1.95, g + 13.0 - 0.05 - 0.05, 0.07, 0.5);
    // the terrace before it: an arcade on the ground floor, a white balustrade round its roof
    const w = Math.min(20, F.w - 6), a = (F.w - w) / 2, T = g + 4.0, Q = line(F.ax + F.tx * a + F.nx * 3.6, F.az + F.tz * a + F.nz * 3.6, F.tx, F.tz, w, g), k = 6, q = w / k;
    for (let i = 0; i < k; i++) { const A = archPts((i + 0.5) * q, q / 2 - 0.42, g + 2.2, g + 2.4, 0, lod ? 3 : 7); archWall(b, Q, i * q, i * q + q, g - 0.6, T, A, 0, lod ? 0 : 0.4, C, L.plaster); if (!lod) archBand(b, Q, A, 0.16, 0.05, Y, L.plaster); }
    for (const [s, d] of [[0, -1], [w, 1]]) side(b, Q, s, g - 0.6, T, 0, -3.6, d, C, 226, L.plaster, 0); flat(b, Q, 0, w, -3.6, 0, T, true, [196, 160, 130], 236, L.paving, 0); boxOn(b, Q, -0.1, w + 0.1, T, T + 0.16, -0.28, 0.12, Y, L.plaster);
    boxOn(b, Q, 0, w, T + 0.85, T + 1.0, -0.22, 0.02, C, L.plaster); if (!lod) for (let s = 0.2; s < w; s += 0.42) { const p = at(Q, s, 0, -0.1); lathe(b, p[0], T + 0.15, p[2], [0.06, 0, 0.09, 0.25, 0.05, 0.5, 0.07, 0.7], 5, C, L.plaster, 0, 236); }
}
// ---- 45 the white house at the foot of the wall, five arches to the port
function arches(b, bA, lot, lod, g) {
    const F = sideTo(lot, 0.98, 0.17), w = F.w, H = g + 5.6, q = w / 5; rest(b, lot, F, H, g, WHITE, 0); wall(b, F, 0, w, lot.y, g + 0.1, 0, WHITE, 215, L.plaster, 0, 0, 0);
    for (let k = 0; k < 5; k++) { const m = (k + 0.5) * q, r = q / 2 - 0.5, A = archPts(m, r, g + 2.4, g + 2.6, 0, lod ? 3 : 8); if (lod) { wall(b, F, k * q, k * q + q, g + 0.09, H, 0, WHITE, 242, L.plaster, 0, 0, 0); archFill(b, F, A, g + 0.1, 0.03, [60, 62, 64], 0, 0); } else { archWall(b, F, k * q, k * q + q, g + 0.09, H, A, 0, 0.7, WHITE, L.plaster); wall(b, F, m - r - 0.05, m + r + 0.05, g + 0.1, g + 2.65 + r, -0.65, [74, 80, 84], 245, 0, K.glass, 70 + k * 30, 1, 1); archBand(b, F, A, 0.2, 0.06, [232, 232, 228], L.plaster); } }
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > 4) merlons(b, f, 0, f.w, H, 0.6, 0.35, 0.6, -0.28, 0, WHITE, 1); } roof(b, lot, rng(45), lot.p, H, H - 0.1, WHITE, 1, true);
}
// ---- 46 the old round tower on the slope, broken at its top, in a square bastion with teeth
function roundTower(b, bA, lot, lod, g) {
    const c = middle(lot), S = [204, 178, 136], D = [184, 158, 118]; lathe(b, c[0], lot.y - 1, c[1], [3.5, 0, 3.4, g - lot.y + 1, 3.2, g - lot.y + 6.6, 3.2, g - lot.y + 7.0], lod ? 10 : 18, S, L.cobble, 0, 232); lathe(b, c[0], g + 5.2, c[1], [3.25, 0, 3.42, 0.12, 3.42, 0.3, 3.2, 0.42], lod ? 10 : 18, D, L.plaster, 0, 232);
    lathe(b, c[0], g + 5.95, c[1], [3.25, 0, 2.6, 0.05, 0.05, 0.1], lod ? 10 : 18, D, L.plaster, 0, 215); if (!lod) for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; if (i % 4 === 3) continue; block(b, c[0] + Math.cos(a) * 2.8, c[1] + Math.sin(a) * 2.8, -Math.sin(a), Math.cos(a), 0.7, 0.42, g + 5.9, g + 6.9 + (i * 37 % 10) * 0.05, S, L.cobble); }
}

const THINGS = [];
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); };
    T('t', [[91.5, -543.6], [95.4, -543.4], [87.4, -543.0], [100, -537.2], [96, -536.4], [104.4, -537.6]]);                     // the cafes' tables on the Petit Socco
    T('P', [[254, -766], [252, -753], [249, -739], [268, -753], [267, -741], [264, -728], [261, -694], [242, -697], [239, -672], [259, -683], [277, -696], [276, -682]]);      // the palms of the esplanade before the walls (OpenStreetMap's trees)
}
// the medina's lanes: small lanterns instead of the city's street lamps
const IN = [[-289, -852], [-262, -826], [-184, -706], [-139, -638], [-76, -543], [-62.8, -521.5], [-63.6, -486], [-34, -427], [6, -388], [66, -326], [106, -345], [185, -403], [240, -452], [262, -502], [246, -536], [256, -596], [250, -604], [234, -637], [198, -646], [196, -735], [240, -787], [276, -838], [240, -889], [110, -908], [-60, -923], [-205, -936], [-292, -900]];
export const medina = {
    id: 'medina', box: [-292, -940, 280, -320], things: THINGS, draw: { 40: mosque, 41: minaret, 42: bells, 43: zahia, 44: continental, 45: arches, 46: roundTower },
    lamp: (x, z) => x > -292 && x < 280 && z > -940 && z < -320 && inPoly(IN, x, z) ? lantern : null
};
