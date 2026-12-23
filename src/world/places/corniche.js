// (step 8 of docs/XBOX_TV_PLAN.md, group 3) The Corniche along the town beach, from the marina's roundabout to the railway station's avenue: the broad pale promenade with its rows of
// palms, its benches and lamps, the real names over the hotels and restaurants (OpenStreetMap). The houses are described in tools/lib/real-seafront.mjs and drawn by realfront.js.
import { newSheet, board, txt } from '../sheets.js';
import { funnelLamp } from '../placekit.js';

const SHOPS = [
    [997, 291, 'sheherazade', 6.4, 9.5], [1047, 329, 'barcelo', 7, 12.8], [1271, 466, 'kenzi', 8, 12.8], [1096, 444, 'oumnia', 6.4, 6.4], [1024, 212, 'blockhouse', 5, 3.15], [927, 145, 'windmill', 4.4, 3.15],
    [973, 578, 'madison', 4.6, 3.15], [984, 439, 'istanbul', 4.4, 3.15], [1134, 372, 'geletaria', 4.2, 3.15], [1146, 375, 'tangerino', 4.8, 3.15], [1158, 368, 'dimare', 4.8, 3.15], [1136, 364, 'texas', 4.4, 3.15], [1111, 402, 'boca', 4.2, 3.15], [1184, 396, 'yonko', 4, 3.15],
    [1080, 420, 'galopea', 4, 3.15], [1062, 441, 'swiss', 4.4, 3.15], [1041, 499, 'hekayh', 4, 3.15], [1038, 510, 'puerto', 4.6, 3.15], [1140, 540, 'tarik', 4.2, 3.15], [1198, 517, 'achab', 4.6, 3.15], [1166, 546, 'sanmarino', 4.4, 3.15], [1190, 635, 'cote', 4.2, 3.15], [1226, 647, 'metioui', 4.6, 3.15],
    [1329, 449, 'rainbow', 4.6, 3.15], [1395, 474, 'ruche', 4.6, 3.15], [1458, 512, 'jurjura', 4, 3.15], [1481, 593, 'aida', 4.4, 3.15], [908, 541, 'andalous', 4.6, 3.15], [1220, 683, 'mozart', 4, 3.15], [1060, 618, 'telecom', 4.4, 3.15]
];
const B = (id, w, bg, ink, big, small, edge) => [id, w, 50, (c, W, h) => board(c, W, h, bg, ink, big, small, edge)];
const PH = (id, w, big, small) => [id, w, 50, (c, W, h) => { board(c, W, h, '#f7faf7', '#12714a', '', '', '#12714a'); txt(c, big, W / 2, h * 0.36, 25, '#12714a', W - 74); txt(c, small, W / 2, h * 0.78, 19, '#12714a', W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
const CELLS = [
    B('sheherazade', 300, '#f5f1e8', '#8c2f2a', 'HÔTEL SHEHERAZADE', 'فندق', '#8c2f2a'), B('barcelo', 280, '#f4f3f0', '#23344f', 'BARCELÓ', 'فندق', '#23344f'), B('kenzi', 320, '#f5f4ef', '#1f4f86', 'KENZI SOLAZUR', 'فندق', '#1f4f86'), B('oumnia', 300, '#f5f2ea', '#1b6a72', 'EL OUMNIA PUERTO', 'فندق', '#1b6a72'),
    B('blockhouse', 240, '#17181c', '#e4c27a', 'BLOCK HOUSE LOUNGE', ''), B('windmill', 230, '#224a3a', '#f2e6c6', 'THE WINDMILL', ''), B('madison', 230, '#2a1a14', '#efd3a2', 'CAFÉ MADISON', 'مقهى مديسون'), B('istanbul', 230, '#8b1d22', '#fbe7b8', 'ISTANBUL GRILL', 'إسطنبول غرل'),
    B('geletaria', 230, '#f8efe8', '#b0446c', 'LA GELETARIA', 'مثلجات', '#b0446c'), B('tangerino', 240, '#1e4a72', '#f6efdc', 'EL TANGERINO', 'مطعم التانجرينو'), B('dimare', 260, '#f3f5f4', '#17566e', 'IL RISTORANTE DI MARE', 'مطعم', '#17566e'), B('texas', 220, '#6d2a18', '#f6d79a', 'RIO DO TEXAS', 'مطعم'),
    B('boca', 220, '#1a1a1a', '#f0f0ec', 'LA BOCA NEGRA', 'مطعم'), B('yonko', 210, '#c2321f', '#fff2d0', 'PIZZERIA YONKO', 'مطعم'), B('galopea', 210, '#f6f3ee', '#2489a0', 'GALOPEA ICE', 'مثلجات', '#2489a0'), B('swiss', 240, '#f6f3ee', '#b3262b', 'SWISS LOUNGE', 'مطعم', '#b3262b'), B('hekayh', 210, '#3a2a20', '#f0dfc0', 'HEKAYH COFFEE', 'مقهى'),
    B('puerto', 240, '#17426a', '#ffffff', 'PUERTO MARINA', 'مطعم'), B('tarik', 210, '#f3ead6', '#7a3a1c', 'RESTAURANT TARIK', 'مطعم', '#7a3a1c'), B('achab', 240, '#24503c', '#f0e2b6', 'DAR EL ACHAB', 'مطعم'), B('sanmarino', 230, '#f5f5f0', '#1d6a3e', 'SAN MARINO', 'سان مارينو مطعم إيطالي', '#a92a2a'), B('cote', 220, '#e9f1f3', '#1f5d7c', 'CAFÉ LA CÔTE', 'مقهى', '#1f5d7c'),
    PH('metioui', 250, 'PHARMACIE METIOUI', 'صيدلية المتيوي'), B('rainbow', 230, '#16607c', '#fdf3d4', 'SEA RAINBOW', 'مطعم'), B('ruche', 240, '#f4d486', '#5a3412', 'MAISON LA RUCHE', 'مقهى', '#5a3412'), B('jurjura', 210, '#2d2320', '#e8cf9c', 'JURJURA', 'مقهى'), PH('aida', 230, 'PHARMACIE AIDA', 'صيدلية عايدة'),
    PH('andalous', 250, 'PHARMACIE AL ANDALOUS', 'صيدلية الأندلس'), B('mozart', 210, '#f6efe2', '#6b4a1a', 'MOZART', 'موزارت', '#b78a3c'), B('telecom', 240, '#f4f5f7', '#1a4f9c', 'MAROC TELECOM', 'اتصالات المغرب', '#e2662a')
];
newSheet({ x: 1180, z: 430, near: 560, cells: CELLS, shops: SHOPS, box: [880, 130, 1520, 720] });

// the promenade's two edges: along the sand and along the avenue
const SAND = [[930, 166], [1180, 266], [1500, 400], [1700, 482], [2050, 530]], ROAD = [[1010, 246], [1100, 300], [1200, 355], [1330, 405], [1500, 468], [1700, 537], [1800, 548], [1955, 549]], things = [], OFF = [[1236, 364, 12], [1423, 435, 18], [1608, 500, 15]];      // (OFF: where a building reaches the avenue)
const T = k => (x, z, a) => { if (!OFF.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2])) things.push([k, x, z, a]); };
const along = (pts, step, from, off, put) => { let a = from; for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], w = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / w, tz = (z1 - z0) / w; for (; a < w; a += step) put(Math.round((x0 + tx * a - tz * off) * 10) / 10, Math.round((z0 + tz * a + tx * off) * 10) / 10, Math.atan2(-tz, tx)); a -= w; } };
along(SAND, 16, 4, 5, T('p')); along(SAND, 32, 12, 5, T('u')); along(SAND, 32, 28, 5.2, T('b')); along(ROAD, 16, 8, -4.5, T('p')); along(ROAD, 48, 16, -4.5, T('b'));
export default {
    id: 'corniche', box: [880, 130, 2080, 720], draw: {}, things,
    kit: { u: (b, bA, x, y, z, a, i, glow) => { funnelLamp(b, x, y, z, glow, 5.6); return 0.14; } }
};
