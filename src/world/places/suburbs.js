// (step 8 of docs/XBOX_TV_PLAN.md, group 5) Casabarata's market (its arcades from a photo, Wikimedia Commons; looked at, nothing copied), Bni Makada and its market, the way into town by the
// Rabat road with its big shops. Outlines and names: OpenStreetMap; the houses: tools/lib/real-east.mjs.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, flat, ledge, roof } from '../facade.js';
import { at, boxOn, archPts, archWall, archBand, archFill } from '../realfront.js';
import { newSheet, board, txt } from '../sheets.js';
import { tube } from '../props.js';
import { sideTo, line } from '../placekit.js';
import { ROWS, DEEP, GAP } from './souk-rows.js';

const SAND = [224, 196, 152], SAND_L = [238, 218, 180], B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 24, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
newSheet({ x: -960, z: 1850, near: 430, box: [-1330, 1480, -480, 2300], cells: [PH('bouwafi', 270, 'PHARMACIE SIDI BOUWAFI', 'صيدلية سيدي بوافي'), PH('casab', 270, 'PHARMACIE CASABARATA', 'صيدلية كازاباراتا'), PH('imam', 280, 'PHARMACIE AL IMAM MALIK', 'صيدلية إمام مالك'), PH('amal', 250, 'PHARMACIE AL AMAL', 'صيدلية الأمل'), PH('rabea', 290, 'PHARMACIE RABEA EL ADAOUIA', 'صيدلية رابعة العدوية'), PH('branes', 280, 'GRANDE PHARMACIE BRANES', 'صيدلية برانص الكبرى'), B('chaabi', 260, '#f4f1ea', '#a5562a', 'BANQUE CHAABI', 'بنك', '#a5562a'), B('attijari', 260, '#f2b632', '#5a2a14', 'ATTIJARIWAFA BANK', 'التجاري وفا بنك'), B('bmce', 220, '#f5f7fa', '#1c4f9c', 'BMCE', 'بنك', '#1c4f9c'), B('chabou', 230, '#7a1f3a', '#ffeec8', 'CHABOU DÉCOR', ''), B('ibiza', 220, '#1f6a4a', '#fff3d0', 'PIZZA IBIZA', 'مطعم')],
    shops: [[-1073, 1739, 'bouwafi', 4.6, 3.1], [-1050, 1755, 'chabou', 4.4, 3.1], [-873, 1516, 'casab', 4.6, 3.15], [-956, 2061, 'imam', 4.6, 3.15], [-703, 2047, 'amal', 4.6, 3.15], [-1186, 1709, 'rabea', 4.8, 3.15], [-1206, 1979, 'branes', 4.8, 3.15], [-1213, 1977, 'chaabi', 5, 3.15], [-861, 2173, 'attijari', 5, 3.15], [-542, 1819, 'attijari', 5, 3.15], [-948, 2078, 'bmce', 4.6, 3.15], [-1265, 1614, 'ibiza', 4, 3.15]] });
newSheet({ x: 330, z: 2980, near: 430, box: [-100, 2540, 900, 3400], cells: [PH('rif', 260, 'GRANDE PHARMACIE RIF', 'صيدلية الريف الكبرى'), PH('afriq', 260, 'PHARMACIE AFRIQUIA', 'صيدلية إفريقيا'), PH('bouhout', 260, 'PHARMACIE HAY BOUHOUT', 'صيدلية حي بوحوت'), PH('tafil', 260, 'PHARMACIE TAFILALET', 'صيدلية تافيلالت'), PH('benal', 260, 'PHARMACIE BENALLAL', 'صيدلية ابن علال'), PH('salam', 260, 'PHARMACIE ASSALAM', 'صيدلية السلام'), B('attijari', 260, '#f2b632', '#5a2a14', 'ATTIJARIWAFA BANK', 'التجاري وفا بنك'), B('snack', 220, '#c8442e', '#fff3dc', 'SNACK ORIENTALE', 'مطعم'), B('souk', 320, '#1f6a4a', '#ffffff', 'SOUK BENI MAKADA', 'سوق')],
    shops: [[145, 2972, 'rif', 4.6, 3.15], [416, 3122, 'afriq', 4.6, 3.15], [546, 2815, 'bouhout', 4.6, 3.15], [120, 2614, 'tafil', 4.6, 3.15], [862, 2804, 'benal', 4.6, 3.15], [1, 3206, 'salam', 4.6, 3.15], [227, 3307, 'attijari', 5, 3.15], [363, 3129, 'snack', 4.2, 3.15], [337, 2895, 'souk', 8, 3.3]] });
newSheet({ x: -2900, z: 3800, near: 520, box: [-3260, 3380, -2280, 4040], cells: [B('marjane', 380, '#f7f8fa', '#17427f', 'MARJANE', 'سوبر ماركت', '#d8372e'), B('waikiki', 330, '#17427f', '#ffffff', 'LC WAIKIKI', ''), B('deca', 330, '#1c6fc0', '#ffffff', 'DECATHLON', ''), B('electro', 300, '#f2f4f7', '#d4322c', 'ELECTROPLANET', ''), B('cih', 220, '#f4f7fa', '#1a86c8', 'CIH BANK', 'بنك', '#ee7d22'), B('ahlen', 240, '#f5f1e6', '#7a4a1c', 'HÔTEL AHLEN', 'فندق'), PH('kaoutar', 250, 'PHARMACIE AL KAOUTAR', 'صيدلية الكوثر'), PH('ahlan', 240, 'PHARMACIE AHLAN', 'صيدلية أهلا'), B('paname', 250, '#2a211c', '#f0d9a0', 'PANAME STATION', 'مطعم'), B('bleue', 260, '#2a5c9a', '#ffffff', 'CAFÉ LA FLEUR BLEUE', 'مقهى')],
    shops: [[-2905.4, 3790.9, 'marjane', 17, 6.2], [-2945, 3764, 'marjane', 17, 6.2], [-2888, 3706, 'waikiki', 12, 5.6], [-2784, 3722, 'deca', 14, 5.6], [-3174, 3866, 'electro', 10, 5.4], [-2625, 3672, 'cih', 4.6, 3.15], [-2551, 3814, 'ahlen', 6, 4], [-2501, 3961, 'kaoutar', 4.6, 3.15], [-2600, 3677, 'ahlan', 4.6, 3.15], [-2868, 3478, 'paname', 4.6, 3.15], [-2429, 3777, 'bleue', 4.8, 3.15]] });

// ---- 74 the market's arcades: sand-coloured, a high pointed arch in every bay, square pillars, a heavy ledge along the top
function arcade(b, bA, lot, lod, g) {
    const F = sideTo(lot, -0.96, 0.28), w = F.w, n = Math.round(w / 4.6), q = w / n, H = g + 7.6, V = line(F.ax - F.nx * 3.4, F.az - F.nz * 3.4, F.tx, F.tz, w, g); for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (i !== F.i) { wall(b, f, 0, f.w, lot.y - 0.5, H, 0, SAND, 232, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, H - 0.4, 0.3, 0.2, SAND_L, true, true); } }
    roof(b, lot, rng(74), lot.p, H, H - 0.1, SAND, 1, true); wall(b, F, 0, w, lot.y - 0.5, g + 0.05, 0, SAND, 210, L.plaster, 0, 0, 0); for (const [y, h, o] of [[H - 0.45, 0.45, 0.42], [H - 0.95, 0.22, 0.2]]) boxOn(b, F, -0.2, w + 0.2, y, y + h, 0, o, SAND_L, L.plaster);
    if (lod) { wall(b, F, 0, w, g, H, 0, SAND, 236, L.plaster, 0, 0, 0); for (let k = 0; k < n; k++) archFill(b, F, archPts((k + 0.5) * q, q / 2 - 0.5, g + 3.4, g + 3.9, 0.35, 3), g, 0.03, [84, 72, 60], 0, 0); return; }
    wall(b, V, 0, w, g, H, 0, [204, 178, 138], 176, L.plaster, 0, 0, 0); flat(b, F, 0, w, -3.4, 0, g + 0.05, true, [196, 176, 146], 220, L.curb, 0); flat(b, F, 0, w, -3.4, 0, g + 6.4, false, SAND, 130, L.plaster, 0);
    for (let k = 0; k < n; k++) { const P = archPts((k + 0.5) * q, q / 2 - 0.45, g + 3.4, g + 3.9, 0.35, 9); archWall(b, F, k * q, k * q + q, g + 0.05, H, P, 0, 0.55, SAND, L.plaster); archBand(b, F, P, 0.22, 0.06, SAND_L, L.plaster); boxOn(b, V, k * q + 0.7, k * q + q - 0.7, g + 0.05, g + 3.1, 0, 0.05, k % 3 ? [70, 96, 128] : [104, 88, 70], L.rolling, 0); }
    for (let k = 0; k <= n; k++) { const s = Math.min(w - 0.42, Math.max(0.42, k * q)); boxOn(b, F, s - 0.42, s + 0.42, g, g + 0.9, 0, 0.16, SAND_L, L.plaster); boxOn(b, F, s - 0.4, s + 0.4, g + 3.0, g + 3.4, -0.5, 0.14, SAND_L, L.plaster); }
}

// the sheets over the lanes between the stalls: plastic and cloth on ropes, sagging, every colour gone pale
const SHEET = [[92, 128, 164], [206, 200, 186], [120, 142, 108], [186, 172, 142], [226, 224, 216], [156, 96, 78], [84, 108, 124]];
const things = []; for (let i = 0; i < 8; i++) { const a = i * 0.7854; things.push(['p', Math.round((-2677.3 + Math.cos(a) * 13) * 10) / 10, Math.round((3666.2 + Math.sin(a) * 13) * 10) / 10, 0]); things.push(['g', Math.round((-2677.3 + Math.cos(a + 0.39) * 8) * 10) / 10, Math.round((3666.2 + Math.sin(a + 0.39) * 8) * 10) / 10, i & 1]); } for (const [x, z] of [[112, 2978], [114.5, 2982.5], [117.5, 2986]]) things.push(['p', x, z, 0]);
export default {
    id: 'suburbs', box: [-3200, 1480, 900, 4100], draw: { 74: arcade }, things,
    chunk(b, bA, sb, ux, uz, ground, here) {
        if (ux > -770 || ux < -1160 || uz < 1560 || uz > 2060) return;
        for (let k = 0; k < ROWS.length; k++) { const [x, z, dx, dz, l] = ROWS[k], vx = -dz, vz = dx, R = rng(k * 31 + 5); for (let s = 0.6; s < l - 2; s += 2.9 + R() * 1.6) { const w = 2.2 + R() * 0.9, keep = R() < 0.72, c = SHEET[R() * 7 | 0], cx = x + dx * (s + w / 2) + vx * (DEEP + GAP) / 2, cz = z + dz * (s + w / 2) + vz * (DEEP + GAP) / 2; if (!keep || !here(cx, cz)) continue;
            // (only where another row stands on the other side)
            const ox = x + dx * (s + w / 2) + vx * (DEEP + GAP), oz = z + dz * (s + w / 2) + vz * (DEEP + GAP); if (!ROWS.some(r => { const a = (ox - r[0]) * r[2] + (oz - r[1]) * r[3], e = Math.abs(-(ox - r[0]) * r[3] + (oz - r[1]) * r[2]); return a > 0 && a < r[4] && e < 1; })) continue;
            const y = ground(cx, cz) + 2.95, n = 4, V = (i, j) => { const t = i / n, h = y - Math.sin(t * Math.PI) * 0.34 + (j ? 0.05 : 0); return b.v(x + dx * (s + j * w) + vx * (DEEP / 2 + t * GAP), h, z + dz * (s + j * w) + vz * (DEEP / 2 + t * GAP), 0, 1, 0, t * 2, j, c[0], c[1], c[2], 232, L.plaster, K.tex, 0, 0); };
            b.two = true; for (let i = 0; i < n; i++) b.quad(V(i, 0), V(i + 1, 0), V(i + 1, 1), V(i, 1)); b.two = false; if (R() < 0.3) { const p = [x + dx * s + vx * (DEEP / 2 + 0.2), z + dz * s + vz * (DEEP / 2 + 0.2)]; tube(b, p[0], y - 2.95, p[1], p[0], y + 0.05, p[1], 0.03, 0.03, 5, [120, 112, 100], 210, 230, K.paint); } } }
        void at;
    }
};
