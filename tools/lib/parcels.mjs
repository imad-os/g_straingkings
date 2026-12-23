// (step 9) A detected outline often holds a whole group of houses built wall to wall (the open footprints are read off pictures from the air). parcels() cuts such a group into houses: again and
// again across its longer side until a piece is a house's size; a piece no side of which is on the outline (the middle of a deep group) stays whole: nobody sees it. All in metres, no library.
const areaOf = p => { let a = 0; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; a += c[0] * d[1] - d[0] * c[1]; } return a / 2; };
// the smallest rectangle round it: its axis along the longer side, from - to along it, the two sides, its area
export function around(p) {
    let best = null; for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
        for (const q of p) { const s = q[0] * ux + q[1] * uz, t = q[1] * ux - q[0] * uz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
        const A = (s1 - s0) * (t1 - t0); if (!best || A < best.A - 0.01) best = s1 - s0 >= t1 - t0 ? { A, u: [ux, uz], s0, s1, L: s1 - s0, W: t1 - t0 } : { A, u: [-uz, ux], s0: t0, s1: t1, L: t1 - t0, W: s1 - s0 };
    }
    return best;
}
// is this outline a group of houses? (most: the biggest house of its quarter, m2; 0: sheds and halls, never cut)
export function isGroup(p, a, most, r = around(p)) { if (!most || !r || a < most * 1.7) return false; return a / r.A < 0.8 || p.length > 12 || r.W > 17 && r.L > 26; }
// cut(p, axis, at) -> [pieces on this side, pieces on the other] is the caller's (it has the clipping library)
export function parcels(p, most, seed, cut) {
    const out = [], E = p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0], a[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; });
    let h = (seed * 2654435761 + 97) >>> 0 || 1; const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    const outer = (q) => { let m = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) continue; const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; for (const e of E) { const s = (x - e[0]) * e[2] + (z - e[1]) * e[3]; if (s > 0 && s < e[4] && Math.abs((z - e[1]) * e[2] - (x - e[0]) * e[3]) < 0.12) { m += l; break; } } } return m; };
    const go = (q, deep) => {
        const a = Math.abs(areaOf(q)), r = around(q); if (!r || deep > 9 || a <= most || r.L < 12 || deep > 1 && outer(q) < 3) { out.push(q); return; }
        for (const side of cut(q, r.u, r.s0 + r.L * (0.43 + rnd() * 0.14))) for (const c of side) { const b = Math.abs(areaOf(c)); if (b > 14) go(c, deep + 1); }
    };
    go(p, 0); return out;
}
