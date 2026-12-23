// (step 8 of docs/XBOX_TV_PLAN.md, group 3) The marina and the end of Avenue Mohammed VI above it, shaped from photos (Wikimedia Commons; looked at, nothing copied) on the real quays and
// piers (OpenStreetMap): the boats at their berths, the broad steps up to the avenue with their palms, the lamps along the quays, the names over the restaurants on the breakwater.
import { L, K } from '../materials.js';
import { boxOn } from '../realfront.js';
import { newSheet, board, txt } from '../sheets.js';
import { tube } from '../props.js';
import { WHITE, line, funnelLamp } from '../placekit.js';
import { boatAt } from '../moored.js';
import { BOATS, BOATS_N } from './marina-boats.js';

const SEA = -57.6;
const SHOPS = [
    [1290, -279, 'venezia', 5, 3.15], [1219, -236, 'boutique', 5, 3.15], [1172, -211, 'safran', 4.4, 3.15], [1128, -197, 'anzar', 4.4, 3.15], [522, 18, 'djenina', 4.6, 3.15], [543, 9, 'wafacash', 4, 3.15], [552, 14, 'cashplus', 4, 3.15], [546, 34, 'palmiers', 4.6, 3.15],
    [558, 30, 'smash', 4, 3.15], [745, 131, 'marinabay', 6.4, 6.4], [792, 157, 'anji', 4.2, 3.15], [826, 185, 'miramar', 5.4, 6.4], [820, 197, 'exchange', 4, 3.15], [821, 208, 'plage', 4.6, 3.15], [879, 210, 'bmci', 5, 3.15], [824, 242, 'vienna', 4, 3.15], [825, 251, 'maro', 4.4, 3.15], [826, 260, 'maximo', 4, 3.15]
];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 25, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
const CELLS = [
    B('venezia', 250, '#f7f4ee', '#1b5f8c', 'VENEZIA ICE', 'مثلجات', '#1b5f8c'), B('boutique', 250, '#1d1c1b', '#f1e6cf', 'LA BOUTIQUE', 'مقهى'), B('safran', 220, '#5a1f2c', '#f0c066', 'SAFRAN', 'مطعم'), B('anzar', 230, '#f3efe6', '#23403c', 'ANZAR', 'مطعم', '#23403c'),
    B('djenina', 240, '#f6f1e6', '#7a3326', 'HÔTEL EL DJENINA', 'فندق', '#7a3326'), B('wafacash', 220, '#f3c21f', '#20201e', 'WAFACASH', 'وفاكاش'), B('cashplus', 220, '#0f7f86', '#ffffff', 'CASH PLUS', 'تحويل الأموال'), PH('palmiers', 260, 'PHARMACIE LES PALMIERS', 'صيدلية النخيل'),
    B('smash', 210, '#1c1c1e', '#f29a2e', 'SMASH & BUN', 'مطعم'), B('marinabay', 300, '#f5f5f2', '#1f3f6c', 'HÔTEL MARINA BAY', 'فندق', '#1f3f6c'), B('anji', 220, '#7c1c20', '#f6e3b4', 'ANJI', 'مطعم'), B('miramar', 270, '#f4f2ec', '#1f5e8e', 'HÔTEL MIRAMAR', 'فندق', '#1f5e8e'),
    B('exchange', 220, '#17406e', '#ffffff', 'MARINA EXCHANGE', 'صرف العملات'), PH('plage', 260, 'PHARMACIE DE LA PLAGE', 'صيدلية الشاطئ'), B('bmci', 290, '#f5f8f4', '#0c7a4d', 'BMCI', 'البنك المغربي للتجارة والصناعة', '#0c7a4d'),
    B('vienna', 210, '#2b1c16', '#ecd2a0', 'VIENNA', 'مطعم'), B('maro', 230, '#f2f5f6', '#15627c', 'MARO DEL MAR', 'مطعم', '#15627c'), B('maximo', 220, '#f6ead2', '#7b4418', 'JEAN MAXIMO', 'مخبزة', '#c48a44')
];
newSheet({ x: 880, z: -20, near: 560, cells: CELLS, shops: SHOPS, box: [480, -330, 1340, 290] });

// along a line of points: every `step` metres from `from`, `off` metres to its right
const along = (pts, step, from, off, put) => { let a = from; for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], w = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / w, tz = (z1 - z0) / w; for (; a < w; a += step) put(Math.round((x0 + tx * a - tz * off) * 10) / 10, Math.round((z0 + tz * a + tx * off) * 10) / 10, Math.atan2(-tz, tx)); a -= w; } };
const UP = [[536.5, -53], [567, -33.5], [611.8, -6.7], [646.3, 13.8], [691, 40.6], [763.5, 83.7]], things = [], T = (k) => (x, z, a) => { things.push([k, x, z, a]); };
along(UP, 14, 5, 4.6, T('p')); along(UP, 14, 12, 4.6, T('u')); along(UP, 28, 8.5, 2.6, T('b'));
along([[776, 14], [1260, -341]], 26, 6, 4.2, T('u'));                                          // the quay by the restaurants
along([[1189, -561], [640, -160]], 30, 10, 4.6, T('u'));                                       // the mole
along([[616, -112], [660, -62], [760, 14]], 26, 8, 4.4, T('u'));                               // the head of the basin
along([[792, 40], [1000, -110]], 11, 6, 0, T('p'));                                            // the palms along the lawn

// the white poles in the water that hold the floating piers: at both ends of every pontoon with boats
const POLES = [[738.7, -69.1], [760.3, -84.7], [781.1, -100.3], [802.7, -115.8], [825.3, -132.5], [846.9, -148.1], [874, -169.2], [904.7, -191.5], [934.5, -212.6], [968.7, -238.2], [1011.1, -268.2], [1066.2, -308.2], [785.5, -2.5], [807, -18], [829.5, -34.5], [852, -50], [873, -66], [895, -82.5], [922.5, -103], [952.5, -125.5], [982.5, -147.5], [1017.5, -173], [1060, -204],
    [801.8, -260.4], [736, -210.4], [661.1, -157], [715.2, -99.2], [752.2, -125.9], [787.4, -151.4], [849.6, -200.4], [845.1, -291.5], [935.4, -357.1], [1039.1, -432.8], [983.2, -292.6], [907.4, -242.6], [1065.3, -357.1]];
export default {
    id: 'marina', box: [460, -600, 1420, 300], draw: {}, things,
    kit: { u: (b, bA, x, y, z, a, i, glow) => { funnelLamp(b, x, y, z, glow, 5.2); return 0.14; } },
    chunk(b, bA, sb, ux, uz, ground, here) {
        for (let i = 0; i < BOATS.length; i += BOATS_N) { const x = BOATS[i] / 10, z = BOATS[i + 1] / 10; if (here(x, z)) boatAt(sb, b, x, SEA, z, BOATS[i + 2] / 100, BOATS[i + 3], BOATS[i + 4]); }
        for (const [x, z] of POLES) if (here(x, z)) { tube(sb, x, SEA - 1, z, x, SEA + 2.9, z, 0.16, 0.16, 6, WHITE, 215, 240, K.tex); const f = line(x - 0.2, z, 1, 0, 0.4, SEA); boxOn(b, f, 0, 0.4, SEA + 2.8, SEA + 3.0, -0.2, 0.2, WHITE, L.plaster); }
    }
};
