// (step 8 of docs/XBOX_TV_PLAN.md, group 5) A mosque of a district nobody has a photo of: its real outline (OpenStreetMap), white walls with arched windows, an eave of green tiles, a small
// green roof in the middle, and a square minaret beside it. Shown with respect, from outside; nothing of the story happens there. 75 the hall, 76 the minaret: used for every such mosque.
import { L, K } from '../materials.js';
import { rng } from '../../engine/math.js';
import { frame, wall, ledge, winwall, roof } from '../facade.js';
import { face, at, boxOn, archPts, archBand, archFill, hipRoof, lathe, merlons, TILE } from '../realfront.js';
import { tube } from '../props.js';
import { WHITE, block, around, middle } from '../placekit.js';

const PALE = [243, 242, 236], WOOD = [150, 104, 56], NET = [[92, 146, 112], [170, 142, 106], [206, 188, 150], [120, 158, 150]];
export function hall(b, bA, lot, lod, g) {
    const H = g + 3.4 * Math.max(1, lot.n - 1) + 2.4, c = middle(lot); let door = -1, far = 0, in0 = 1e9;
    for (let i = 0; i < lot.p.length / 2; i++) { const f = frame(lot.p, i, lot.y); if (f.w > far && lot.f && lot.f.includes(i)) { far = f.w; door = i; } in0 = Math.min(in0, Math.abs((c[0] - f.ax) * f.nx + (c[1] - f.az) * f.nz)); }
    for (let i = 0; i < lot.p.length / 2; i++) {
        const f = frame(lot.p, i, lot.y); if (f.w < 0.3) continue; winwall(b, f, H, g, 0, PALE, 238, L.plaster, 7, 0); wall(b, f, 0, f.w, H, H + 0.7, 0, PALE, 238, L.plaster, 0, 0, 0); ledge(b, f, 0, f.w, H - 0.5, 0.26, 0.16, WHITE, true, true); if (f.w < 4) continue;
        b.two = true; { const a = at(f, 0, H - 0.05, 0.7), e = at(f, f.w, H - 0.05, 0.7), u = at(f, f.w, H + 0.75, -0.1), v = at(f, 0, H + 0.75, -0.1); face(b, a, e, u, v, f.nx, 1, f.nz, TILE, 236, L.rolling, 0, f.w * 0.5, true); } b.two = false;
        const n = Math.max(1, Math.round(f.w / 3.8)), q = f.w / n; for (let k = 0; k < n; k++) { const s = (k + 0.5) * q, D = i === door && k === n >> 1, P = D ? archPts(s, 1.15, g + 2.5, g + 2.8, 0.2, lod ? 3 : 8) : archPts(s, 0.55, H - 2.0, H - 1.9, 0.12, lod ? 3 : 6); archFill(b, f, P, D ? g : H - 3.5, 0.03, D ? [104, 66, 40] : [66, 84, 88], 0, 0); if (!lod) archBand(b, f, P, D ? 0.36 : 0.18, 0.06, D ? [206, 188, 150] : WHITE, L.plaster); }
    }
    roof(b, lot, rng(75), lot.p, H + 0.4, H, [222, 220, 212], 1, true); const r = Math.min(4.6, in0 * 0.6); if (r > 1.4) { const F = frame(lot.p, 0, lot.y); block(b, c[0], c[1], F.tx, F.tz, r, r, H, H + 2, PALE, L.plaster); hipRoof(b, c[0], c[1], F.tx, F.tz, r, r, 0.5, H + 2.05, r * 0.75, TILE, WOOD); }
}
export function minaret(b, bA, lot, lod, g) {
    const c = middle(lot), f0 = frame(lot.p, 0, lot.y), hw = f0.w / 2, T = g + lot.n * 2.05, C = NET[Math.abs(Math.round(c[0] * 3 + c[1] * 7)) % 4], D = C.map(v => v * 0.72 | 0);
    for (const f of around(c[0], c[1], f0.tx, f0.tz, hw, hw, g)) {
        const w = f.w; wall(b, f, 0, w, lot.y - 0.5, T, 0, PALE, 242, L.plaster, 0, 0, 0); for (const [a, e] of [[0.34, 0.6], [0.66, 0.93]]) { const y0 = g + (T - g) * a, y1 = g + (T - g) * e; wall(b, f, w * 0.17, w * 0.83, y0, y1, 0.03, C, 236, L.plaster, 0, 0, 0); if (lod) continue;
            // a net of lozenges in low relief
            for (let y = y0 + 0.3; y < y1 - 1.2; y += 0.86) for (const k of [0.3, 0.5, 0.7]) { const p = at(f, w * k, y, 0.055), q = at(f, w * k + w * 0.09, y + 0.43, 0.055), r = at(f, w * k, y + 0.86, 0.055), s = at(f, w * k - w * 0.09, y + 0.43, 0.055); face(b, p, q, r, s, f.nx, 0, f.nz, D, 236, L.plaster, 0); } archFill(b, f, archPts(w / 2, w * 0.1, y1 - 1.0, y1 - 1.0, 0.08, 5), y1 - 1.9, 0.07, [44, 46, 48], 0, 0); }
        ledge(b, f, 0, w, T - 0.2, 0.3, 0.14, WHITE, true, true); merlons(b, f, 0, w, T + 0.1, 0.55, 0.36, 0.75, -0.28, 0.06, PALE, 1);
    }
    const h = hw * 0.52, t = T + 0.1; block(b, c[0], c[1], f0.tx, f0.tz, hw - 0.1, hw - 0.1, T - 0.3, t, PALE, L.plaster); block(b, c[0], c[1], f0.tx, f0.tz, h, h, t, t + hw * 1.7, PALE, L.plaster); hipRoof(b, c[0], c[1], f0.tx, f0.tz, h, h, 0.18, t + hw * 1.7, h * 1.1, TILE, WOOD); const y = t + hw * 1.7 + h * 1.05;
    tube(b, c[0], y, c[1], c[0], y + 1.9, c[1], 0.05, 0.025, 5, [196, 160, 84], 230, 240, K.paint); if (!lod) for (const [d, r] of [[0.35, 0.22], [0.85, 0.16], [1.25, 0.11]]) lathe(b, c[0], y + d, c[1], [0.02, 0, r, r, 0.02, r * 2], 7, [196, 160, 84], 0, K.paint, 238);
}
export default { id: 'mosques', box: [0, 0, 0, 0], draw: { 75: hall, 76: minaret }, things: [] };
