// (step 8 of docs/XBOX_TV_PLAN.md) The Grand Socco (Place du Grand 9 Avril 1947), shaped from photos (Wikimedia Commons; looked at, nothing copied) on its
// real outlines (OpenStreetMap): the mosque of Sidi Bou Abib with its clock tower, arcade and minaret, the gate Bab Al Fahs, Cinema Rif, the fountain, the
// Mendoubia, St Andrew's church; and what stands on the square. The places of worship are shown with respect, as they are; nothing of the game ever happens in them.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { packLook, REAL } from '../real.js';
import { frame, wall, side, flat, ledge, winwall, wallWithOpenings, roof, windowIn, balcony } from '../facade.js';
import { face, at, boxOn, archPts, archWall, archIn, archBand, archFill, tileEave, hipRoof, lathe, merlons, TILE, TILE_D, WOOD } from '../realfront.js';
import { newSheet, quadsOf, put, txt, board, lozenge, arch, star, carve } from '../sheets.js';
import { tube } from '../props.js';
import { sideTo, middle, line, back, block, disc, cloth, WHITE, STONE, CREAM, RED, GOLD, BROWN, MARBLE } from '../placekit.js';

// the signs round the Grand Socco: a point inside the shop's house by its front (from OpenStreetMap), cell, width on the wall, height of its foot over the pavement
const SHOPS = [
    [-161, -355, 'caferif', 4.4, 3.2], [-96.5, -380, 'moderne', 4.6, 3.2], [-88, -392, 'saham', 3.6, 3.2], [-80, -441.5, 'gourmet', 5.2, 3.25], [-69, -416, 'mustafa', 4.4, 3.25], [-110, -465, 'charaf', 3.6, 3.2],
    [-94, -458, 'hariri', 3.4, 3.2], [-114, -474, 'dahab', 3.2, 2.95], [-150, -441.5, 'jawda', 3.6, 3.0], [-181, -313.6, 'darna', 2.6, 2.9], [-24, -402, 'epices', 5, 3.1], [-228, -330, 'bouabid', 5.4, 3.1], [-245, -345, 'miloud', 3.4, 3.0]
];
const CELLS = [
    // the minaret's four sides: a red frame, bands of small arches, two great lozenges filled with grey and white tiles
    ['minaret', 192, 496, (c, w, h) => {
        c.fillStyle = '#b4544c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8d3a36'; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14);
        const band = (y) => { c.fillStyle = '#e6ddd0'; c.fillRect(18, y, w - 36, 52); for (let i = 0; i < 5; i++) { arch(c, 34 + i * 31, y + 48, 21, 40); c.fillStyle = i & 1 ? '#8d3a36' : '#5b6d70'; c.fill(); } };
        band(18); band(h - 74);
        for (const y0 of [84, 254]) {
            c.fillStyle = '#d9cfc2'; c.fillRect(18, y0, w - 36, 158); c.save(); c.beginPath(); c.rect(18, y0, w - 36, 158); c.clip();
            for (let j = 0; j < 14; j++) for (let i = 0; i < 13; i++) { lozenge(c, 18 + i * 13 + (j & 1 ? 6.5 : 0), y0 + j * 12.2, 5.4, 5.6); c.fillStyle = (i + j) % 3 ? '#77807f' : '#a34a44'; c.fill(); }
            lozenge(c, w / 2, y0 + 79, 66, 76); c.fillStyle = '#b4544c'; c.fill(); lozenge(c, w / 2, y0 + 79, 54, 62); c.fillStyle = '#efe8dc'; c.fill(); lozenge(c, w / 2, y0 + 79, 42, 48); c.fillStyle = '#3f4d50'; c.fill();
            lozenge(c, w / 2, y0 + 79, 28, 32); c.fillStyle = '#efe8dc'; c.fill(); lozenge(c, w / 2, y0 + 79, 14, 17); c.fillStyle = '#b4544c'; c.fill(); c.restore();
        }
    }],
    // the clock tower's front over its door: carved stone, a gallery of little columns, the round dial in gold
    ['clock', 288, 296, (c, w, h) => {
        c.fillStyle = '#c39c66'; c.fillRect(0, 0, w, h); carve(c, 0, 0, w, h, 15, '#9a7443', '#d8b684'); c.fillStyle = '#c9a36d'; c.fillRect(34, 0, w - 68, h); carve(c, 40, 88, w - 80, h - 92, 12, '#a47d4b', '#dcbc8c');
        c.fillStyle = '#7a5630'; c.fillRect(44, 8, w - 88, 74); for (let i = 0; i < 6; i++) { arch(c, 66 + i * 31.4, 80, 23, 66); c.fillStyle = '#4c3520'; c.fill(); c.strokeStyle = '#e0c090'; c.lineWidth = 3; c.stroke(); }
        const x = w / 2, y = 186; c.fillStyle = '#c9a36d'; c.beginPath(); c.arc(x, y, 74, 0, 7); c.fill(); c.strokeStyle = '#e8c65a'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, 64, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 50, 0, 7); c.stroke();
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.save(); c.translate(x + Math.sin(a) * 56, y - Math.cos(a) * 56); c.rotate(a); c.fillStyle = '#e8c65a'; c.fillRect(-2, -6, 4, 12); c.restore(); }
        c.strokeStyle = '#33261a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 22, y - 22); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y + 34); c.stroke();
    }],
    ['frieze', 384, 56, (c, w, h) => { c.fillStyle = '#efeadf'; c.fillRect(0, 0, w, h); c.fillStyle = '#d3cab8'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); for (let i = 0; i < 16; i++) { star(c, 12 + i * 24, h / 2, 15, 8); c.fillStyle = i & 1 ? '#cfc4ae' : '#bfb298'; c.fill(); star(c, 12 + i * 24, h / 2, 7, 8); c.fillStyle = '#f7f4ec'; c.fill(); } }],
    ['rose', 88, 88, (c, w, h) => { c.fillStyle = '#f2efe8'; c.fillRect(0, 0, w, h); for (const [r, n, k] of [[42, 16, '#cdc3b0'], [32, 12, '#efe9dc'], [25, 10, '#bcae94'], [14, 8, '#f6f2ea'], [7, 6, '#b3a384']]) { star(c, 44, 44, r, n); c.fillStyle = k; c.fill(); } }],
    // Cinema Rif: the big panel's front (red frames, the pierced screen, the name in both languages) and what hangs below
    ['cinema', 296, 372, (c, w, h) => {
        c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3332f'; for (const x of [8, 22, w - 28, w - 14]) c.fillRect(x, 24, 7, h - 40);
        c.fillStyle = '#b3332f'; c.fillRect(50, 34, w - 100, h - 56); c.fillStyle = '#e9e6dc'; c.fillRect(58, 42, w - 116, h - 72); c.fillStyle = '#7d8f8a'; c.fillRect(66, 50, w - 132, h - 88);
        c.fillStyle = '#eceae2'; for (let x = 66; x <= w - 66; x += 16) c.fillRect(x - 2, 50, 5, h - 88); for (let y = 50; y <= h - 38; y += 16) c.fillRect(66, y - 2, w - 132, 5); for (let y = 58; y < h - 46; y += 16) for (let x = 74; x < w - 70; x += 16) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
        c.fillStyle = '#b3332f'; c.fillRect(34, 26, w - 68, 58); c.fillStyle = '#ffd98a'; c.fillRect(39, 31, w - 78, 48); txt(c, 'CINEMA RIF', w / 2, 57, 47, '#a92a26', w - 90);
        c.fillStyle = '#b3332f'; c.fillRect(34, 172, w - 68, 74); c.fillStyle = '#ffd98a'; c.fillRect(39, 177, w - 78, 64); txt(c, 'سينما الريف', w / 2, 208, 50, '#a92a26', w - 96);
    }],
    ['marquee', 400, 44, (c, w, h) => { c.fillStyle = '#fdfaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9c5b8'; for (const y of [14, 29]) c.fillRect(0, y, w, 1); txt(c, 'CINEMATHEQUE DE TANGER   ·   سينما الريف', w / 2, h / 2 + 1, 25, '#1d1c1a', w - 14, 700); }],
    ['poster1', 72, 104, (c, w, h) => { c.fillStyle = '#e8a33c'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3362c'; c.beginPath(); c.arc(36, 44, 24, 0, 7); c.fill(); c.fillStyle = '#1f2b3a'; c.beginPath(); c.moveTo(0, 76); c.lineTo(20, 52); c.lineTo(38, 70); c.lineTo(56, 48); c.lineTo(72, 68); c.lineTo(72, 104); c.lineTo(0, 104); c.fill(); c.fillStyle = '#f6ead0'; c.fillRect(10, 86, 52, 6); c.fillRect(20, 95, 32, 3); }],
    ['poster2', 72, 104, (c, w, h) => { c.fillStyle = '#173a52'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9dcc0'; for (let i = 0; i < 6; i++) c.fillRect(8 + i * 10, 14 + i * 7, 5, 62 - i * 8); c.fillStyle = '#d9563a'; c.beginPath(); c.arc(52, 26, 11, 0, 7); c.fill(); c.fillStyle = '#e9dcc0'; c.fillRect(8, 86, 56, 7); c.fillRect(8, 97, 30, 3); }],
    // the Mendoubia's windows: a pointed arch behind an iron grille, a frame of blue and green tiles
    ['grille', 96, 144, (c, w, h) => {
        c.fillStyle = '#e9ece8'; c.fillRect(0, 0, w, h); for (let y = 3; y < h; y += 9) for (let x = 3; x < w; x += 9) { c.fillStyle = ['#3e7f86', '#8fb0ac', '#2f5e74', '#6f9a94'][(x * 7 + y * 3) % 4]; c.fillRect(x, y, 7, 7); }
        c.fillStyle = '#f7f6f1'; c.fillRect(13, 13, w - 26, h - 22); arch(c, w / 2, h - 12, 62, 112); c.fillStyle = '#58191c'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#8d6a66'; c.lineWidth = 1.3; for (let i = -12; i < 20; i++) { c.beginPath(); c.moveTo(i * 10, 0); c.lineTo(i * 10 + h, h); c.moveTo(i * 10 + h, 0); c.lineTo(i * 10, h); c.stroke(); } c.restore();
    }],
    ['sebka', 96, 128, (c, w, h) => { c.fillStyle = '#ecebe5'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f9088'; for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) { lozenge(c, 6 + i * 13 + (j & 1 ? 6.5 : 0), 8 + j * 11.4, 4.2, 5); c.fill(); } c.strokeStyle = '#f7f6f2'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); }],
    ['lancets', 128, 72, (c, w, h) => { c.fillStyle = '#f1f0ea'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { arch(c, 20 + i * 29.3, h - 8, 22, 56); c.fillStyle = '#d6d4cb'; c.fill(); arch(c, 20 + i * 29.3, h - 8, 11, 34); c.fillStyle = '#5c5d58'; c.fill(); } }],
    ['zellige', 128, 128, (c, w, h) => { c.fillStyle = '#e8ebe4'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { star(c, 16 + i * 32, 16 + j * 32, 15, 8); c.fillStyle = (i + j) & 1 ? '#2f6f8c' : '#2f7d5c'; c.fill(); star(c, 16 + i * 32, 16 + j * 32, 7, 8); c.fillStyle = '#efe9d6'; c.fill(); lozenge(c, i * 32, j * 32, 6, 6); c.fillStyle = '#b9793a'; c.fill(); } }],
    // the shops' signs
    ['caferif', 288, 56, (c, w, h) => board(c, w, h, '#f4efe2', '#a92a26', 'CAFÉ RIF', 'مقهى الريف', '#a92a26')],
    ['moderne', 304, 56, (c, w, h) => { board(c, w, h, '#f7faf7', '#12714a', 'PHARMACIE MODERNE', 'صيدلية العصرية', '#12714a'); c.fillStyle = '#1aa05f'; for (const x of [22, w - 22]) { c.fillRect(x - 4, h / 2 - 13, 8, 26); c.fillRect(x - 13, h / 2 - 4, 26, 8); } }],
    ['saham', 232, 56, (c, w, h) => board(c, w, h, '#24463c', '#f2f5ee', 'SAHAM BANK', 'سهام بنك')], ['gourmet', 304, 52, (c, w, h) => board(c, w, h, '#26231f', '#efe2c4', 'ART & GOURMET', 'مطعم - مقهى')],
    ['mustafa', 272, 52, (c, w, h) => board(c, w, h, '#1f5a86', '#ffffff', 'CHEZ MUSTAFA', 'عند مصطفى')], ['charaf', 232, 52, (c, w, h) => board(c, w, h, '#6e2424', '#f5e7c9', 'CAFÉ CHARAF', 'مقهى الشرف')],
    ['hariri', 232, 52, (c, w, h) => board(c, w, h, '#efe7d6', '#5a3a22', 'HARIRI PERFUMES', 'عطور الحريري', '#b08b4f')], ['dahab', 208, 52, (c, w, h) => board(c, w, h, '#3b2a1c', '#e9c46a', 'CAFÉ DAHAB', 'مقهى الذهب')],
    ['jawda', 232, 52, (c, w, h) => board(c, w, h, '#f3f7e8', '#3c7a2a', 'JAWDA FRUITS', 'فواكه الجودة', '#d9822b')], ['darna', 168, 52, (c, w, h) => board(c, w, h, '#f5f1e6', '#1f5f7a', 'DARNA', 'دارنا', '#1f5f7a')],
    ['epices', 304, 52, (c, w, h) => board(c, w, h, '#8c4a1e', '#fbe7bd', 'MARCHÉ AUX ÉPICES', 'سوق التوابل')], ['bouabid', 320, 52, (c, w, h) => board(c, w, h, '#1d6b49', '#ffffff', 'MARCHÉ SIDI BOUABID', 'سوق سيدي بوعبيد')],
    ['miloud', 216, 52, (c, w, h) => board(c, w, h, '#e9e2cf', '#7a2d22', '3AND MILOUD', 'عند ميلود - بيصارة', '#7a2d22')]
];
const SH = newSheet({ x: -150, z: -420, near: 460, cells: CELLS, shops: SHOPS, box: [-320, -600, 10, -290] });

// ---- the mosque of Sidi Bou Abib
function clockTower(b, bA, lot, lod, g) {
    const H = g + 8.7, D = sideTo(lot, 0.9656, -0.26), n = lot.p.length / 2, m = middle(lot);
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 0.3) continue;
        if (i !== D.i) { wall(b, F, 0, F.w, lot.y, H, 0, STONE, 235, L.plaster, 0, 0, 0); continue; }
        const P = archPts(F.w / 2, 0.98, g + 1.95, g + 2.3, 0.3, lod ? 3 : 6);
        wall(b, F, 0, F.w, lot.y, g + 0.006, 0, STONE, 190, L.plaster, 0, 0, 0); archWall(b, F, 0, F.w, g, H, P, 0, 0.5, STONE, L.plaster);
        archFill(b, F, P, g, -0.48, [66, 48, 36], L.shutter, 0); archBand(b, F, P, 0.22, 0.05, [224, 194, 146], L.plaster);
        boxOn(b, F, 0, 0.42, g, H - 0.3, 0, 0.1, [216, 182, 130], L.plaster); boxOn(b, F, F.w - 0.42, F.w, g, H - 0.3, 0, 0.1, [216, 182, 130], L.plaster);
        if (lod) put(quadsOf(SH, 'clock'), 'clock', F, F.w / 2 - 2.32, F.w / 2 + 2.32, g + 3.66, g + 8.42, 0.06, 0.06);
    }
    if (!lod) for (let i = 0; i < n; i++) { const F = frame(lot.p, i, lot.y), k = Math.round(F.w / 0.8); for (let j = 0; j < k; j++) boxOn(b, F, (j + 0.5) * F.w / k - 0.09, (j + 0.5) * F.w / k + 0.09, H - 0.42, H - 0.14, 0, 0.55, WOOD, L.plaster); }
    hipRoof(b, m[0], m[1], D.tx, D.tz, 3.5, 3.5, 0.8, H, 1.35);
}
const ARC = line(-191.1, -395.13, 0.26, 0.9656, 14.6, 0), BAY = 14.6 / 7;         // the arcade: seven arches from its north end to the tower
function mosqueHall(b, bA, lot, lod, g) {
    const H = g + 5.25, n = lot.p.length / 2, N = sideTo(lot, -0.5, -0.86);
    for (let i = 0; i < n; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 0.3) continue;
        const inner = F.nx > 0.9;                                                     // (its wall under the arcade)
        wall(b, F, 0, F.w, lot.y, g + 1.2, 0, [52, 176, 134], 225, L.plaster, 0, 0, 0);
        if (i === N.i) {
            const P = archPts(F.w / 2, 0.85, g + 1.9, g + 2.2, 0.2, lod ? 3 : 6); wall(b, F, 0, F.w, g + 1.19, H, 0, WHITE, 240, L.plaster, 0, 0, 0);
            boxOn(b, F, F.w / 2 - 1.5, F.w / 2 + 1.5, g - 0.3, g + 3.9, 0, 0.18, WHITE, L.plaster); archFill(b, F, P, g, 0.2, [38, 116, 84], L.shutter, 0); if (!lod) archBand(b, F, P, 0.2, 0.22, [70, 150, 116], L.plaster);
            tileEave(b, F, F.w / 2 - 1.7, F.w / 2 + 1.7, g + 3.95, 0.8, 0, 0.5, false, false);
        } else wall(b, F, 0, F.w, g + 1.19, H, 0, WHITE, 240, L.plaster, 0, 0, 0);
        const k = Math.floor(F.w / 3.9); for (let j = 0; j < k; j++) { const s = (j + 0.5) * F.w / k; if (i === N.i && Math.abs(s - F.w / 2) < 2.3) continue; wall(b, F, s - 0.42, s + 0.42, g + 2.7, g + 3.6, 0.012, inner ? [70, 66, 60] : [52, 92, 78], 225, L.shutter, 0, 0, 0); }
        if (!inner) tileEave(b, F, 0, F.w, H - 0.35, 0.55, 0.9, 0.75, true, true);
    }
    roof(b, lot, rng(5), lot.p, H, H - 0.5, WHITE, lod, true);
    const F = { ...ARC, base: g }, f0 = g - 0.7, top = g + 4.35, A = back(F, -0.45);
    for (let k = 0; k < 7; k++) {
        const s = k * BAY, P = archPts(s + BAY / 2, 0.8, g + 1.95, g + 2.3, 0.22, lod ? 3 : 6);
        archWall(b, F, s, s + BAY, f0, top, P, 0, 0.45, STONE, L.plaster);
        if (!lod) { archBand(b, F, P, 0.13, 0.04, [226, 198, 150], L.plaster); archWall(b, A, s, s + BAY, f0, top, P, 0, 0, [218, 200, 168], L.plaster); boxOn(b, F, s - 0.1, s + 0.1, g + 3.2, top - 0.05, 0, 0.5, WOOD, L.plaster); }
    }
    side(b, F, 0, f0, top, -0.45, 0, -1, STONE, 215, L.plaster, 0);
    flat(b, F, 0, 14.6, -3.05, -0.45, top - 0.02, false, [224, 216, 200], 150, L.plaster, 0);
    face(b, at(F, -0.4, top, 0.85), at(F, 14.6, top, 0.85), at(F, 14.6, g + 5.4, -3.1), at(F, -0.4, g + 5.4, -3.1), F.nx, 2, F.nz, TILE, 240, L.rolling, 0, 0.5, true);
    wall(b, F, -0.4, 14.6, top - 0.16, top, 0.85, TILE_D, 230, L.plaster, 0, 0, 0); flat(b, F, -0.4, 14.6, 0, 0.85, top - 0.16, false, WOOD, 150, L.plaster, 0);
}
function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), F0 = sideTo(lot, 1, 0), H = g + 16.3, PINK = [190, 92, 84], l = lod ? quadsOf(SH, 'minaret') : null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 1) continue; wall(b, F, 0, F.w, lot.y, H, 0, PINK, 240, L.plaster, 0, 0, 0);
        if (l) put(l, 'minaret', F, 0.16, F.w - 0.16, g + 5.9, g + 15.95, 0.05, 0.05);
        ledge(b, F, 0, F.w, H, 0.25, 0.16, TILE_D, true, true);
        if (!lod) merlons(b, F, 0, F.w, H + 0.25, 0.42, 0.18, 0.7, -0.22, 0, [222, 214, 202], 1); else wall(b, F, 0, F.w, H, H + 0.7, 0, [214, 200, 188], 240, L.plaster, 0, 0, 0);
    }
    face(b, [lot.p[0], H + 0.2, lot.p[1]], [lot.p[2], H + 0.2, lot.p[3]], [lot.p[4], H + 0.2, lot.p[5]], [lot.p[6] || lot.p[4], H + 0.2, lot.p[7] || lot.p[5]], 0, 1, 0, [206, 200, 190], 235, L.roof, 0);
    block(b, c[0], c[1], F0.tx, F0.tz, 0.82, 0.82, H, H + 3.7, PINK, L.plaster);
    for (let k = 0; k < 4; k++) { const a = k & 1 ? F0.tx : F0.nx, d = k & 1 ? F0.tz : F0.nz, q = k & 2 ? -1 : 1, W = line(c[0] + a * q * 0.83 + d * q * 0.35, c[1] + d * q * 0.83 - a * q * 0.35, -d * q, a * q, 0.7, g); wall(b, W, 0, 0.7, H + 0.9, H + 2.9, 0, [78, 74, 70], 230, L.plaster, 0, 0, 0); }
    hipRoof(b, c[0], c[1], F0.tx, F0.tz, 0.82, 0.82, 0.22, H + 3.75, 0.9);
    if (!lod) { lathe(b, c[0], H + 4.6, c[1], [0.05, 0, 0.05, 1.7, 0, 1.8], 6, GOLD, 0, K.paint); for (let k = 0; k < 3; k++) { const r = 0.26 - k * 0.06; lathe(b, c[0], H + 4.75 + k * 0.5, c[1], [0, -r, r * 0.8, -r * 0.6, r, 0, r * 0.8, r * 0.6, 0, r], 8, GOLD, 0, K.paint); } }
}

// ---- Cinema Rif (Cinémathèque de Tanger)
function cinema(b, bA, lot, lod, g) {
    const D = sideTo(lot, 0.133, -0.991), H = g + 14.2, R = rng(31);
    for (let i = 0; i < lot.p.length / 2; i++) { const F = frame(lot.p, i, lot.y); if (F.w < 0.3 || i === D.i) continue; winwall(b, F, H, g, 0, [226, 223, 214], 228, L.plaster, 6, 0); ledge(b, F, 0, F.w, H - 0.3, 0.3, 0.12, WHITE, false, false); }
    const F = D, w = F.w, m = Math.min(9.3, w - 3.5), cr = [240, 218, 160];
    wall(b, F, 0, w, lot.y, g + 0.05, 0, [150, 140, 126], 190, L.plaster, 0, 0, 0);
    if (lod) { wall(b, F, 0, m, g, g + 4.2, 0, cr, 235, L.plaster, 0, 0, 0); wall(b, F, 0, w, g + 4.19, H, 0, WHITE, 245, L.plaster, 0, 0, 0); wall(b, F, m, w, g, g + 4.2, 0, WHITE, 235, L.plaster, 0, 0, 0); }
    else {
        const a = m / 2 - 1.7, c = m / 2 + 1.7;                                                     // the doors: three pairs of glass leaves in red
        wallWithOpenings(b, F, 0, m, g, g + 4.2, [[a, c, g + 0.02, g + 2.6]], 0.4, cr, L.plaster); wall(b, F, a, c, g + 0.02, g + 2.6, -0.38, RED, 255, 0, K.glass, 210, 0, 1);
        for (let k = 0; k <= 3; k++) { const s = a + (c - a) * k / 3; boxOn(b, F, s - 0.05, s + 0.05, g, g + 2.6, -0.38, -0.3, RED, 0, K.paint); }
        for (const s of [0.55, a - 0.55, c + 0.55, m - 0.55]) { disc(b, F, s, g + 3.1, 0.34, 0.02, RED, 14); disc(b, F, s, g + 3.1, 0.25, 0.035, [40, 48, 54], 14); }
        wall(b, F, 0, m, g, g + 0.5, 0.02, RED, 220, L.plaster, 0, 0, 0);
        for (const s of [(0.2 + a) / 2, (c + m - 0.2) / 2]) boxOn(b, F, s - 0.75, s + 0.75, g + 0.75, g + 2.65, 0, 0.06, [70, 40, 34], 0, K.paint);
        // the narrow wing at its left: three small windows up it, a door below
        const wm = (m + w) / 2; wallWithOpenings(b, F, m, w, g, g + 4.2, [[wm - 0.9, wm + 0.9, g + 0.02, g + 2.7]], 0.25, WHITE, L.plaster); wall(b, F, wm - 0.9, wm + 0.9, g + 0.02, g + 2.7, -0.23, [60, 60, 62], 255, 0, K.glass, 170, 1, 1);
        for (let f = 0; f < 3; f++) { const h = g + 4.19 + f * 3.3, h1 = f === 2 ? H : h + 3.3, op = [wm - 0.55, wm + 0.55, h + 1.0, h + 2.4]; wallWithOpenings(b, F, m, w, h, h1, [op], 0.2, WHITE, L.plaster); windowIn(b, bA, F, op, 0.2, [96, 74, 60], [122, 72, 50], R, f + 1, false); balcony(b, bA, F, op[0] - 0.3, op[1] + 0.3, h + 0.05, WHITE); }
        wall(b, F, 0, m, g + 4.19, H, 0, WHITE, 245, L.plaster, 0, 0, 0);
        for (let k = 0; k < 16; k++) flat(b, F, 0.5 + k * (m - 0.8) / 15 - 0.09, 0.5 + k * (m - 0.8) / 15 + 0.09, 1.55, 1.73, g + 4.19, false, [255, 224, 168], 255, 0, K.light);
    }
    ledge(b, F, m, w, H - 0.3, 0.3, 0.14, WHITE, false, false);
    boxOn(b, F, 0.25, m - 0.2, g + 5.1, g + 15.75, 0, 0.36, WHITE); boxOn(b, F, 0.9, m - 0.85, g + 15.74, g + 16.3, 0, 0.28, WHITE); wall(b, back(F, 0), w - m + 0.2, w - 0.25, H - 0.1, g + 15.75, 0, WHITE, 225, L.plaster, 0, 0, 0);
    boxOn(b, F, -0.05, m + 0.35, g + 4.2, g + 5.15, 0, 2.0, [232, 226, 210]);
    if (lod) {
        const l = quadsOf(SH, 'cinema'); put(l, 'cinema', F, 0.45, m - 0.4, g + 5.2, g + 5.2 + (m - 0.85) * 1.2567, 0.41, 0.75); put(l, 'marquee', F, 0.15, m + 0.15, g + 4.22, g + 5.12, 2.05, 0.95);
        const a = m / 2 - 1.7, c = m / 2 + 1.7, p = (0.2 + a) / 2, q = (c + m - 0.2) / 2; put(l, 'poster1', F, p - 0.62, p + 0.62, g + 0.82, g + 2.58, 0.1, 0.6); put(l, 'poster2', F, q - 0.62, q + 0.62, g + 0.82, g + 2.58, 0.1, 0.6);
    }
    roof(b, lot, R, lot.p, H, H - 0.8, WHITE, lod);
}

// ---- the fountain: marble steps, the round basin, three bowls one over the other, water running down between them
function fountain(b, bA, lot, lod, g) {
    const c = middle(lot), n = lod ? 14 : 28, y = g - 0.05, WATER = [92, 138, 148];
    lathe(b, c[0], y - 0.6, c[1], [9.0, 0, 9.0, 0.78, 8.15, 0.78, 8.15, 0.98, 7.3, 0.98, 7.3, 1.32, 7.42, 1.42, 7.42, 1.52, 6.6, 1.52, 6.6, 1.3], n, MARBLE, L.plaster, 0);
    lathe(b, c[0], y + 0.74, c[1], [6.62, 0, 0, 0.001], n, WATER, lod ? L.plaster : 0, lod ? 0 : K.paint, 250);
    lathe(b, c[0], y + 0.3, c[1], [1.0, 0, 0.95, 0.6, 0.5, 0.8, 0.42, 1.7, 0.75, 1.95, 1.95, 2.35, 2.1, 2.55, 1.95, 2.52, 0.35, 2.4, 0.3, 3.3, 0.5, 3.45, 1.25, 3.75, 1.36, 3.92, 1.22, 3.9, 0.22, 3.8, 0.2, 4.5, 0.62, 4.75, 0.7, 4.88, 0.55, 4.88, 0.12, 4.9, 0.1, 5.2, 0, 5.4], lod ? 8 : 16, MARBLE, L.plaster, 0);
    if (lod) return;
    const w = [206, 226, 232]; for (const [r, h, k, dn] of [[2.08, 2.84, 14, 2.05], [1.33, 4.2, 10, 1.35]]) for (let i = 0; i < k; i++) { const a = i / k * 6.2832, x = Math.cos(a), z = Math.sin(a), q = r + 0.22; tube(b, c[0] + x * r, y + h, c[1] + z * r, c[0] + x * q, y + h - 0.35, c[1] + z * q, 0.03, 0.028, 4, w, 250, 250, K.paint); tube(b, c[0] + x * q, y + h - 0.35, c[1] + z * q, c[0] + x * (q + 0.1), y + h - dn, c[1] + z * (q + 0.1), 0.028, 0.02, 4, w, 250, 250, K.paint); }
}

// ---- Bab Al Fahs, the white gate between the square and Rue d'Italie; its arch a little wider than the real one: the game's street passes through
const GATE = { x: -115.5, z: -457.2, tx: 0.925, tz: 0.38, hd: 1.2 };
function gate(b, bA, lot, lod, g) {
    const w = 9.2, h = w / 2, T = g + 9.0, G = GATE, n = lod ? 4 : 8, l = lod ? quadsOf(SH, 'gate') : null, y = g - 1.2;
    const S = line(G.x + G.tx * h - G.tz * G.hd, G.z + G.tz * h + G.tx * G.hd, -G.tx, -G.tz, w, g), N = line(G.x - G.tx * h + G.tz * G.hd, G.z - G.tz * h - G.tx * G.hd, G.tx, G.tz, w, g);
    const P = archPts(h, 3.95, g + 2.6, g + 3.0, 0.5, n);
    for (const F of [S, N]) {
        archWall(b, F, 0, w, y, T, P, 0, 0, WHITE, L.plaster); archBand(b, F, P, 0.5, 0.06, [250, 249, 245], L.plaster); if (!lod) archBand(b, F, archPts(h, 4.5, g + 2.55, g + 3.0, 0.5, n), 0.1, 0.1, [214, 206, 190], L.plaster);
        wall(b, F, 0, 0.6, y, g + 1.0, 0.03, [214, 210, 200], 215, L.plaster, 0, 0, 0); wall(b, F, w - 0.6, w, y, g + 1.0, 0.03, [214, 210, 200], 215, L.plaster, 0, 0, 0);
        ledge(b, F, 0, w, T - 0.2, 0.2, 0.14, WHITE, true, true);
        if (l) { put(l, 'frieze', F, 0.7, 4.5, g + 8.05, g + 8.62, 0.03, 0.1); put(l, 'frieze', F, 4.7, 8.5, g + 8.05, g + 8.62, 0.03, 0.1); put(l, 'rose', F, 0.5, 1.55, g + 6.7, g + 7.75, 0.03, 0.05); put(l, 'rose', F, w - 1.55, w - 0.5, g + 6.7, g + 7.75, 0.03, 0.05); }
        else for (const s of [0.3, w - 0.3]) { boxOn(b, F, s - 0.05, s + 0.05, g + 3.65, g + 3.72, 0, 0.5, BROWN, 0, K.paint); const q = at(F, s, 0, 0.45); lathe(b, q[0], g + 2.95, q[2], [0.03, 0, 0.14, 0.12, 0.17, 0.5], 6, [255, 206, 140], 0, K.light); lathe(b, q[0], g + 3.45, q[2], [0.2, 0, 0.03, 0.25], 6, BROWN, 0, K.paint); }
    }
    archIn(b, S, P, y, 0, -2 * G.hd, [236, 234, 228], L.plaster);
    side(b, S, 0, y, T, -2 * G.hd, 0, -1, WHITE, 230, L.plaster, 0); side(b, S, w, y, T, -2 * G.hd, 0, 1, WHITE, 230, L.plaster, 0);
    hipRoof(b, G.x, G.z, G.tx, G.tz, h, G.hd, 0.5, T + 0.02, 1.25);
    // the low walls at its sides, toothed along the top, a small arch in each for the pavement
    for (const [k, e] of [[-1, 2.9], [1, 2.6]]) for (const F of [S, N]) {
        const q = (F === S ? 1 : -1) * k > 0 ? 1 : -1, A = q > 0 ? line(F.ax - F.tx * e, F.az - F.tz * e, F.tx, F.tz, e, g) : line(F.bx, F.bz, F.tx, F.tz, e, g), c = q > 0 ? e - 1.0 : 1.0, O = archPts(c, 0.82, g + 1.9, g + 2.15, 0.2, lod ? 3 : 5);
        for (const v of ['ax', 'bx']) A[v] -= F.nx * 0.85; for (const v of ['az', 'bz']) A[v] -= F.nz * 0.85;
        archWall(b, A, 0, e, y, g + 4.1, O, 0, F === S ? 0.7 : 0, WHITE, L.plaster); if (!lod) archBand(b, A, O, 0.14, 0.03, [226, 220, 206], L.plaster);
        if (F === S) { flat(b, A, 0, e, -0.7, 0, g + 4.1, true, WHITE, 235, L.plaster, 0); merlons(b, A, 0.1, e - 0.1, g + 4.1, 0.5, 0.28, 0.7, -0.45, -0.12, WHITE, lod); }
    }
}

// ---- the Mendoubia: a white palace, two wings and between them a terrace behind small arches, over the horseshoe door with its porch of tiles
function palace(b, bA, lot, lod, g) {
    const D = sideTo(lot, 0.304, 0.953), H = g + 8.0, U = g + 9.4, w = D.w, l = lod ? quadsOf(SH, 'palace') : null;
    for (let i = 0; i < lot.p.length / 2; i++) { const F = frame(lot.p, i, lot.y); if (F.w < 0.3 || i === D.i) continue; winwall(b, F, H, g, 2, WHITE, 236, L.plaster, 11 + 45, 0); ledge(b, F, 0, F.w, H - 0.25, 0.25, 0.12, WHITE, true, true); }
    const F = D, a = w * 0.31, c = w * 0.69, m = w / 2, T = g + 5.1;                      // (seen from the garden: s runs from the right wing to the left one)
    wall(b, F, 0, w, lot.y, g + 0.5, 0.03, [214, 212, 204], 200, L.plaster, 0, 0, 0);
    wall(b, F, 0, a, g + 0.49, U, 0, WHITE, 245, L.plaster, 0, 0, 0);
    side(b, F, 0, H, U, -9, 0, -1, WHITE, 225, L.plaster, 0); side(b, F, a, H, U, -9, 0, 1, WHITE, 225, L.plaster, 0); wall(b, back(F, -9), w - a, w, H, U, 0, WHITE, 225, L.plaster, 0, 0, 0); flat(b, F, 0, a, -9, 0, U, true, [204, 200, 190], 235, L.roof, 0);   // (the right wing is the taller one)
    wall(b, F, c, w, g + 0.49, H, 0, WHITE, 245, L.plaster, 0, 0, 0);
    const P = archPts(m, 0.95, g + 2.0, g + 2.35, 0.25, lod ? 3 : 7); archWall(b, F, a, c, g + 0.4, T, P, 0, 0.45, WHITE, L.plaster); archFill(b, F, P, g, -0.43, [78, 46, 34], L.shutter, 0); if (!lod) archBand(b, F, P, 0.26, 0.05, [222, 218, 204], L.plaster);
    tileEave(b, F, m - 2.1, m + 2.1, g + 4.15, 1.0, 0, 0.55, false, false); ledge(b, F, a, c, T - 0.12, 0.18, 0.1, WHITE, false, false);
    const k = 6, q = (c - a) / k, B = back(F, -0.3); for (let i = 0; i < k; i++) { const O = archPts(a + (i + 0.5) * q, q / 2 - 0.22, g + 6.1, g + 6.25, 0.12, lod ? 3 : 5); archWall(b, F, a + i * q, a + (i + 1) * q, T, g + 7.5, O, 0, 0.3, WHITE, L.plaster); if (!lod) archWall(b, B, w - a - (i + 1) * q, w - a - i * q, T, g + 7.5, archPts(w - a - (i + 0.5) * q, q / 2 - 0.22, g + 6.1, g + 6.25, 0.12, 5), 0, 0, WHITE, L.plaster); }
    flat(b, F, a, c, -5, 0, T + 0.02, true, [206, 196, 178], 230, L.paving, 0); flat(b, F, a, c, -0.3, 0, g + 7.5, true, WHITE, 240, L.plaster, 0); wall(b, F, a, c, T, H, -5, [236, 234, 226], 232, L.plaster, 0, 0, 0);
    side(b, F, a, T, H, -5, 0, 1, WHITE, 222, L.plaster, 0); side(b, F, c, T, H, -5, 0, -1, WHITE, 222, L.plaster, 0); ledge(b, F, 0, a, U - 0.25, 0.25, 0.12, WHITE, true, true); ledge(b, F, c, w, H - 0.25, 0.25, 0.12, WHITE, false, true);
    if (l) { const put2 = (s, h) => put(l, 'grille', F, s - 0.68, s + 0.68, h, h + 2.04, 0.04, 0.25); for (const s of [a * 0.28, a * 0.72, c + (w - c) * 0.28, c + (w - c) * 0.72]) { put2(s, g + 1.1); put2(s, s < a ? g + 6.1 : g + 5.1); } put2((a + m) / 2 - 0.3, g + 1.1); put2((c + m) / 2 + 0.3, g + 1.1); }
    // its roof: everywhere but over the terrace
    const p = (s, d) => at(F, s, H - 0.05, d); let deep = 0; for (let i = 0; i < lot.p.length; i += 2) deep = Math.min(deep, (lot.p[i] - F.ax) * F.nx + (lot.p[i + 1] - F.az) * F.nz);
    face(b, p(0, -5), p(w, -5), p(w, deep), p(0, deep), 0, 1, 0, [204, 200, 190], 232, L.roof, 0); face(b, p(c, 0), p(w, 0), p(w, -5), p(c, -5), 0, 1, 0, [204, 200, 190], 232, L.roof, 0);
}

// ---- St Andrew's church: white walls, roofs of green tiles in two steps, a row of small round-headed windows between them; its square tower apart
function church(b, bA, lot, lod, g) {
    let F = null; for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (!F || f.w > F.w) F = f; wall(b, f, 0, f.w, lot.y, g + 3.9, 0, WHITE, 240, L.plaster, 0, 0, 0); if (!lod && f.w > 6) for (let k = 0, n = Math.floor(f.w / 3); k < n; k++) { const s = (k + 0.5) * f.w / n; archFill(b, f, archPts(s, 0.3, g + 2.2, g + 2.2, 0, 4), g + 1.3, 0.02, [58, 62, 66], L.plaster, 0); } }
    const c = middle(lot), hw = F.w / 2 - 0.2; let hd = 0; for (let i = 0; i < lot.p.length; i += 2) hd = Math.max(hd, Math.abs((lot.p[i] - c[0]) * F.nx + (lot.p[i + 1] - c[1]) * F.nz)); hd -= 0.3;
    const iw = hw - 2.6, id = hd - 3.6, P = (s, d, h) => [c[0] + F.tx * s + F.nx * d, h, c[1] + F.tz * s + F.nz * d], e = 0.6, o = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let k = 0; k < 4; k++) {
        const p = o[k], q = o[(k + 1) % 4], rx = F.tx * (p[0] + q[0]) + F.nx * (p[1] + q[1]), rz = F.tz * (p[0] + q[0]) + F.nz * (p[1] + q[1]), O = (v, h) => P(v[0] * (hw + e), v[1] * (hd + e), h), I = (v, h) => P(v[0] * iw, v[1] * id, h);
        face(b, O(p, g + 3.8), O(q, g + 3.8), I(q, g + 5.7), I(p, g + 5.7), rx, 3, rz, TILE, 240, L.rolling, 0, 0.5, true); face(b, O(p, g + 3.64), O(q, g + 3.64), O(q, g + 3.8), O(p, g + 3.8), rx, 0, rz, TILE_D, 225, L.plaster, 0);
        face(b, I(p, g + 5.6), I(q, g + 5.6), I(q, g + 8.0), I(p, g + 8.0), rx, 0, rz, WHITE, 242, L.plaster, 0);
        const a = I(p, 0), z = I(q, 0), lw = Math.hypot(z[0] - a[0], z[2] - a[2]), W = line(a[0], a[2], (z[0] - a[0]) / lw, (z[2] - a[2]) / lw, lw, g); if (W.nx * rx + W.nz * rz < 0) { W.ax = z[0]; W.az = z[2]; W.tx *= -1; W.tz *= -1; W.nx *= -1; W.nz *= -1; }
        for (let j = 0, n = Math.floor(lw / 1.9); j < n; j++) archFill(b, W, archPts((j + 0.5) * lw / n, 0.24, g + 7.0, g + 7.0, 0, lod ? 2 : 4), g + 6.2, 0.02, [66, 68, 70], L.plaster, 0);
    }
    hipRoof(b, c[0], c[1], F.tx, F.tz, iw, id, 0.7, g + 8.05, 2.6, TILE, WHITE);
    const D = sideTo(lot, 0.336, 0.942), O = archPts(D.w / 2, 0.95, g + 2.0, g + 2.3, 0.25, lod ? 3 : 6);                         // its door, under a small porch of tiles
    archFill(b, D, O, g, 0.04, [74, 50, 36], L.shutter, 0); if (!lod) archBand(b, D, O, 0.24, 0.08, [226, 222, 210], L.plaster); tileEave(b, D, D.w / 2 - 1.8, D.w / 2 + 1.8, g + 3.45, 0.9, 0, 0.5, false, false);
}
function churchTower(b, bA, lot, lod, g) {
    const c = middle(lot), H = g + 14.6, l = lod ? quadsOf(SH, 'ctower') : null;
    for (let i = 0; i < lot.p.length / 2; i++) {
        const F = frame(lot.p, i, lot.y); if (F.w < 1.5) continue; wall(b, F, 0, F.w, lot.y, H, 0, WHITE, 244, L.plaster, 0, 0, 0); ledge(b, F, 0, F.w, g + 10.4, 0.18, 0.12, WHITE, true, true); ledge(b, F, 0, F.w, H - 0.2, 0.2, 0.12, WHITE, true, true);
        merlons(b, F, 0, F.w, H, 0.55, 0.22, 0.8, -0.3, 0, WHITE, lod); const m = F.w / 2;
        if (l) { put(l, 'sebka', F, m - 1.45, m + 1.45, g + 6.1, g + 9.95, 0.04, 0.03); put(l, 'lancets', F, m - 1.8, m + 1.8, g + 11.2, g + 13.3, 0.04, 0.03); }
    }
    roof(b, lot, rng(3), lot.p, H + 0.02, H - 0.2, WHITE, 1, true);
    if (!lod) { tube(b, c[0], H, c[1], c[0], H + 4.2, c[1], 0.05, 0.035, 6, [226, 226, 222], 230, 240, K.paint); cloth(b, c[0], H + 4.1, c[1], 0.8, 0.6, 1.5, 0.95, [238, 238, 234], RED); }
}

// ---- what stands on the square: [what, x, z, turn] (src/world/placekit.js KIT)
// [what, x, z, turn]: p palm, c cannon, a araucaria, l lantern, f flag, b bench, j planter, t a cafe table
const THINGS = [];
{
    const T = (k, l) => { for (const q of l) THINGS.push([k, q[0], q[1], q[2] || 0]); }, C = [-124.7, -413];
    T('p', [[-164, -416], [-157, -427], [-141, -428.5], [-137, -422], [-165.5, -404], [-160, -392.5], [-151, -386.5], [-142, -385.5], [-131, -388], [-118, -391.5], [-107.5, -396], [-100.5, -403.5], [-98.5, -412.5], [-105.5, -418], [-111, -427], [-118.5, -430.5], [-146.5, -397], [-134, -397.5]]);
    T('a', [[-153, -420.5], [-155, -412.5], [-150, -392], [-138.5, -391.8], [-103.5, -408], [-104, -400.5], [-163.5, -398.5]]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + 0.2; T('b', [[C[0] + Math.cos(a) * 11.6, C[1] + Math.sin(a) * 11.6, a + 1.5708]]); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.9; T('l', [[C[0] + Math.cos(a) * 14.2, C[1] + Math.sin(a) * 14.2, a]]); }
    T('l', [[-157, -409, 0], [-171.5, -399, 0], [-128, -363, 0], [-150, -364.5, 0], [-177, -401, 0], [-172, -436, 0]]);
    T('c', [[-196.4, -457.6, 1.26], [-186.6, -460.8, 1.26]]);
    T('f', [[-151, -403.5, 0.5], [-133, -384.5, 0.5], [-168.5, -409, 0.5], [-108, -390.5, 0.5]]);
    for (let i = 0; i < 6; i++) T('j', [[-118 - i * 5.4, -366.5 + i * 0.35, 0.1]]);
    T('t', [[-129.2, -359.2, 0], [-132.6, -359.7, 0], [-139.5, -360.3, 0], [-143, -360.6, 0], [-146.5, -360.9, 0], [-150, -361.2, 0]]);
}
const inRing = (x, z) => x > -190 && x < -78 && z > -452 && z < -352;
// the gate's own lots: two piers and the ends of its side walls, solid; the first one draws it all
function gateLots(lots, ux, uz, ground) {
    const G = GATE; if (G.x < ux || G.x >= ux + 64 || G.z < uz || G.z >= uz + 64 || lots.some(l => l.gate)) return;
    const gy = Math.max(ground(G.x - G.tx * 4.2, G.z - G.tz * 4.2), ground(G.x + G.tx * 4.2, G.z + G.tz * 4.2)), nx = -G.tz, nz = G.tx;
    for (const [a, c, n, id] of [[-4.6, -3.86, 2, 4], [3.86, 4.6, 2, 0], [-7.5, -6.4, 0, 0], [6.4, 7.2, 0, 0]]) {
        const p = []; for (const [s, d] of [[a, -1.2], [c, -1.2], [c, 1.2], [a, 1.2]]) p.push(G.x + G.tx * s + nx * d, G.z + G.tz * s + nz * d);
        lots.push({ p, f: [0], fy: [gy], n, y: gy - (n ? 0.75 : -1.9), s: 0, c: 7, d: REAL, k: packLook({ own: 1, v: id }), b: 0, x0: Math.min(p[0], p[2], p[4], p[6]), z0: Math.min(p[1], p[3], p[5], p[7]), x1: Math.max(p[0], p[2], p[4], p[6]), z1: Math.max(p[1], p[3], p[5], p[7]), gate: 1 });
    }
}
function posts(here, P) { for (let k = 0; k <= 7; k++) { const x = ARC.ax + ARC.tx * k * BAY - ARC.nx * 0.22, z = ARC.az + ARC.tz * k * BAY - ARC.nz * 0.22; if (here(x, z)) P.push(x, z, 0.3); } }   // the arcade's piers

export const socco = {
    id: 'grand-socco', box: [-384, -640, 64, -256], things: THINGS, posts, gates: gateLots,
    draw: { 1: clockTower, 2: cinema, 3: fountain, 4: gate, 5: palace, 6: church, 7: mosqueHall, 8: minaret, 9: churchTower },
    // the streets to, round and from the square: small ones on the map, full of cars in real life. The traffic drives there too (world.js `busy`)
    livelyBox: [-900, -760, 420, 60], lively: ['Place du 9 Avril', 'Rue de la liberté', 'Rue de la Liberté', "Rue d'Angleterre", "Rue d'Italie", 'Rue de la Plage', 'Rue San Francisco', 'Avenue Msallah', 'Avenue Ibn Al Abbar', 'Rue Chakib Arsalane', 'Rue Salah Eddine Al Ayoubi', 'Rue Portugal'],
    slips: [[280, -436, 345, -408]],                                       // (0.85.0) Rue Portugal's lanes on to Avenue Mohammed VI, by the port
    lamp: (x, z) => inRing(x, z) || (Math.abs(x + 116) < 16 && Math.abs(z + 466) < 24),                         // where the street lamps are the square's lanterns
    // the streets of the square carry no paint (they are cobbled)
    setts: (x, z) => x > -222 && x < -60 && z > -487 && z < -346 && (inRing(x, z) || (x > -124 && x < -96 && z < -452) || (x < -186 && z < -384) || (x > -84 && z > -418))
};
