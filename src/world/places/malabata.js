// (step 8 of docs/XBOX_TV_PLAN.md, group 5) Malabata: Villa Harris in its park, shaped from a photo (Wikimedia Commons; looked at, nothing copied) on its real outline (OpenStreetMap), and the
// names of the big hotels along the avenue. The other houses: tools/lib/real-east.mjs.
import { L } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, ledge, winwall, roof } from '../facade.js';
import { boxOn, archPts, archBand, archFill, merlons } from '../realfront.js';
import { newSheet, board, txt } from '../sheets.js';
import { WHITE } from '../placekit.js';

const DOOR = [186, 112, 58], GLASS = [58, 70, 78], B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const SHOPS = [[4306, -470, 'moven', 13, 27], [4256, -376, 'casino', 9, 4.6], [4150, -302, 'palais', 15, 8.5], [4088, -290, 'tarik', 9, 12.4], [4528, -334, 'capp', 5, 3.2], [4530, -452, 'sushi', 4.2, 3.2], [4530, -446, 'vicio', 3.6, 3.2]];
const CELLS = [B('moven', 330, '#f7f7f5', '#1d2a44', 'MÖVENPICK', 'فندق'), B('casino', 270, '#1d2a44', '#f0d9a0', 'CASINO MALABATA', ''), B('palais', 420, '#f7f5ef', '#7a4a1c', 'PALAIS DES ARTS ET DE LA CULTURE', ''), B('tarik', 260, '#f5f3ec', '#1f5a8a', 'HÔTEL TARIK', 'فندق'), B('capp', 230, '#3a2418', '#f0dfc0', 'CAPPUCCINO', 'مطعم'),
    ['sushi', 220, 50, (c, W, h) => { c.fillStyle = '#17181b'; c.fillRect(0, 0, W, h); txt(c, 'SUSHI BOX', W * 0.32, h / 2, 26, '#f2f2ee', W * 0.56); txt(c, 'سوشي بوكس', W * 0.79, h / 2, 22, '#d8433a', W * 0.36, 700); }], B('vicio', 170, '#c8442e', '#fff3dc', 'VICIO', 'مطعم')];
newSheet({ x: 4300, z: -340, near: 480, cells: CELLS, shops: SHOPS, box: [3950, -760, 4640, 60] });

// ---- 70 Villa Harris: a long white house of two floors, doors of warm wood below, small groups of three horseshoe windows above, teeth in steps along the top
function harris(b, bA, lot, lod, g) {
    const H = g + 7.4; for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, 0, WHITE, 242, L.plaster, 7, 0); wall(b, f, 0, f.w, H, H + 0.55, 0, WHITE, 242, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, g + 3.7, 0.18, 0.09, WHITE, true, true);
        merlons(b, f, 0, f.w, H + 0.5, 0.5, 0.42, 0.62, -0.3, 0.02, WHITE, 1); if (!lod) for (let s = 0.25; s < f.w - 0.2; s += 0.92) wall(b, f, s - 0.12, s + 0.12, H + 1.1, H + 1.35, 0.02, WHITE, 240, L.plaster, 0, 0, 0); if (f.w < 3.4) continue;
        const n = Math.max(1, Math.round(f.w / 4.4)), q = f.w / n; for (let k = 0; k < n; k++) { const s = (k + 0.5) * q;
            if (k % 3 === 1 || n === 1) { const P = archPts(s, 1.0, g + 2.0, g + 2.2, 0.1, lod ? 3 : 5); archFill(b, f, P, g + 0.05, 0.03, DOOR, 0, 0); if (!lod) archBand(b, f, P, 0.24, 0.07, [226, 222, 210], L.plaster); } else { boxOn(b, f, s - 0.85, s + 0.85, g + 0.1, g + 2.7, 0, 0.05, DOOR, L.shutter); if (!lod) wall(b, f, s - 0.02, s + 0.02, g + 0.1, g + 2.7, 0.07, [120, 70, 34], 220, L.plaster, 0, 0, 0); }
            for (const d of [-0.72, 0, 0.72]) { const P = archPts(s + d, 0.27, g + 5.9, g + 6.0, 0.06, lod ? 2 : 4); archFill(b, f, P, g + 4.6, 0.03, GLASS, 0, 0); } }
    }
    roof(b, lot, rng(70), lot.p, H + 0.2, H, WHITE, 1, true);
}
const things = []; { const R = rng(1907), P = (k, x, z, a) => { if (Math.hypot(x - 4323, z + 214) > 2.5 && Math.hypot(x - 4301, z + 235) > 2.5) things.push([k, Math.round(x * 10) / 10, Math.round(z * 10) / 10, a || 0]); };      // (two would stand in a house)
    for (let i = 0; i < 9; i++) { P('p', 4279 - (i % 3) * 7 + R() * 3, -236 + i * 6.4 + R() * 3); P('p', 4322 + (i % 3) * 8 + R() * 3, -252 + i * 6 + R() * 3); } for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 38 + R() * 60; P(R() < 0.45 ? 'F' : R() < 0.5 ? 'P' : 'T', 4304 + Math.cos(a) * r * 1.1, -196 + Math.sin(a) * r * 0.8); } for (let i = 0; i < 12; i++) P('g', 4272 + (i % 6) * 3.4, -214 + (i / 6 | 0) * 12, 0); for (const [x, z] of [[4284, -205], [4298, -196], [4330, -236]]) P('b', x, z, 0.5); }
export default { id: 'malabata', box: [4130, -330, 4440, -80], draw: { 70: harris }, things };
