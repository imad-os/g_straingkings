// (step 9 of docs/XBOX_TV_PLAN.md) The real names over the shops of the whole city: assets/city/names.json (tools/city-names.mjs, from OpenStreetMap, ODbL) -> a painted sheet
// for every 512 m of the map that has any (src/world/sheets.js: there only while he is near). Signs drawn by us, by the kind of shop; no logo copied.
import { newSheet, board, txt } from './sheets.js';
const C = 512, H = 50, KINDS = {      // [colours: board, letters, edge], the generic word in Arabic, in French (for a name known in one of the two only)
    0: [[['#3b2416', '#f3dfb6'], ['#f2e8d2', '#5a3418', '#5a3418'], ['#17392e', '#efe3c4'], ['#7a1f1d', '#f6ead0']], 'مقهى', 'Café'], 1: [[['#8c1c18', '#fff3d6'], ['#f7efe0', '#8c1c18', '#8c1c18'], ['#1d1c1a', '#f0b63c'], ['#1f5a3a', '#fff6de']], 'مطعم', 'Restaurant'],
    2: [[['#16294a', '#f1dda4'], ['#f5f2ea', '#22365c', '#22365c']], 'فندق', 'Hôtel'], 3: [[['#f7faf7', '#12714a', '#12714a']], 'صيدلية', 'Pharmacie'], 4: [[['#f3f5f8', '#1d3f70', '#1d3f70'], ['#1d3f70', '#f6f8fb']], 'بنك', 'Banque'],
    5: [[['#eef1f0', '#24507a', '#24507a'], ['#f4eedd', '#7a4a1c', '#7a4a1c']], 'مدرسة', 'École'], 6: [[['#f6f8fa', '#1b5f8c', '#1b5f8c']], 'مصحة', 'Clinique'], 8: [[['#f4c934', '#1c3566', '#1c3566']], 'البريد', 'Poste'], 9: [[['#c9281f', '#ffffff'], ['#1d7a3c', '#ffffff'], ['#f5f5f2', '#c9281f', '#c9281f']], 'بقالة', 'Marché'],
    10: [[['#f5e6c6', '#7b3f14', '#7b3f14'], ['#7b3f14', '#f9e9c8']], 'مخبزة', 'Boulangerie'], 11: [[['#f4f3ef', '#26262a', '#26262a'], ['#26262a', '#f0efe9'], ['#205c86', '#ffffff'], ['#b98a2c', '#1d1a14']], 'متجر', 'Magasin'], 12: [[['#efece2', '#3c3a34', '#3c3a34']], 'مصلحة عمومية', 'Service public'], 13: [[['#1d1a22', '#e9c56a']], 'ثقافة', 'Culture']
};
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
function cell(id, w, k, big, small) {
    const Q = KINDS[k], P = Q[0][hash(big) % Q[0].length]; if (k !== 3) return [id, w, H, (c, W, h) => board(c, W, h, P[0], P[1], big, small, P[2])];
    return [id, w, H, (c, W, h) => { board(c, W, h, P[0], P[1], '', '', P[2]); txt(c, big, W / 2, h * 0.36, 24, P[1], W - 74); txt(c, small, W / 2, h * 0.78, 19, P[1], W - 74, 700); c.fillStyle = '#1aa05f'; for (const x of [20, W - 20]) { c.fillRect(x - 4, h / 2 - 12, 8, 24); c.fillRect(x - 12, h / 2 - 4, 24, 8); } }];
}
let made = false;
export function setNames(list) {
    if (made || !list) return; made = true; const by = new Map();
    for (const q of list) { if (!KINDS[q[2]]) continue; const k = Math.floor(q[0] / C) + ',' + Math.floor(q[1] / C); let l = by.get(k); if (!l) by.set(k, l = []); l.push(q); }
    for (const [k, l] of by) {
        const [i, j] = k.split(',').map(Number), cells = [], shops = [], seen = new Set(); let x = 0, rows = 1;
        for (const q of l) {
            const big = (q[3] || q[4]).toUpperCase(), small = q[3] ? q[4] || KINDS[q[2]][1] : KINDS[q[2]][2], w = Math.max(150, Math.min(380, 60 + big.length * 12 + (q[2] === 3 ? 30 : 0))), id = q[2] + big;
            if (!seen.has(id)) { if (x + w + 4 > 1024) { if ((rows + 1) * (H + 4) > 1024) continue; rows++; x = 0; } x += w + 4; seen.add(id); cells.push(cell(id, w, q[2], big, small)); }
            shops.push([q[0], q[1], id, q[5] || w / 60, 3.15, q[2] === 5 || q[2] === 6 || q[2] === 2 || q[2] > 11 ? 0 : 1]);
        }
        newSheet({ x: (i + 0.5) * C, z: (j + 0.5) * C, near: C / 2 + 130, cells, shops, box: [i * C - 9, j * C - 9, i * C + C + 9, j * C + C + 9], nh: rows * (H + 4) <= 256 ? 256 : rows * (H + 4) <= 512 ? 512 : 1024 });
    }
}
