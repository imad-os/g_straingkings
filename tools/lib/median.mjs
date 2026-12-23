// (step 9 of docs/XBOX_TV_PLAN.md, item 4) The planted strip in the middle of an avenue: what lies between two one-way carriageways that run side by side in opposite
// directions (the other one is on a driver's left). roads: [{ one, cls, ra, lane, hw, name, pts: [[x, y, z] ...] }] in any frame -> { quads: [[[x, z] x 4] ...], spots: [[x, z, width, road] ...] }
// quads: the ground between the two kerbs, piece by piece (they overlap at bends: unite them); spots: every `gap` metres along its middle, for a tree or a palm.
export function medians(roads, gap = 13, wide = 26) {
    const C = 24, G = new Map(), R = roads.filter(r => r.one && !r.ra && !r.lane && r.cls <= 3 && r.pts.length > 1), quads = [], spots = [];
    R.forEach((r, n) => { for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; for (let u = Math.floor(Math.min(a[0], b[0]) / C); u <= Math.floor(Math.max(a[0], b[0]) / C); u++) for (let v = Math.floor(Math.min(a[2], b[2]) / C); v <= Math.floor(Math.max(a[2], b[2]) / C); v++) { const k = u + ',' + v; if (!G.has(k)) G.set(k, []); G.get(k).push(n, i); } } });
    // from (x, z), its street going (dx, dz): straight to its left, the other carriageway's nearest kerb: [metres from here to its middle, that street's number], or null
    const across = (n, x, z, dx, dz) => {
        const lx = dz, lz = -dx, seen = new Set(); let best = null;
        for (let t = 0; t <= wide; t += C / 2) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) seen.add((Math.floor((x + lx * t) / C) + u) + ',' + (Math.floor((z + lz * t) / C) + v));
        for (const k of seen) { const l = G.get(k); if (l) for (let q = 0; q < l.length; q += 2) {
            if (l[q] === n) continue; const s = R[l[q]], a = s.pts[l[q + 1] - 1], b = s.pts[l[q + 1]], ex = b[0] - a[0], ez = b[2] - a[2], w = Math.hypot(ex, ez) || 1; if ((ex * dx + ez * dz) / w > -0.94) continue;
            const d = lx * ez - lz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((a[0] - x) * ez - (a[2] - z) * ex) / d, f = ((a[0] - x) * lz - (a[2] - z) * lx) / d; if (t < 1 || t > wide || f < -0.02 || f > 1.02) continue; if (!best || t < best[0]) best = [t, l[q]];
        } }
        return best;
    };
    R.forEach((r, n) => {
        let last = null, acc = gap * 0.5; for (let i = 0; i < r.pts.length; i++) {
            const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], w = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, dx = (b[0] - a[0]) / w, dz = (b[2] - a[2]) / w, [x, , z] = r.pts[i], o = across(n, x, z, dx, dz);
            const s0 = r.hw, s1 = o ? o[0] - R[o[1]].hw : 0; if (!o || s1 - s0 < 0.6) { last = null; acc = Math.max(acc, gap * 0.5); continue; }
            const me = [[x + dz * s0, z - dx * s0], [x + dz * s1, z - dx * s1], s1 - s0, x, z];
            if (last) { quads.push([last[0], me[0], me[1], last[1]]); if (n < o[1]) { acc += Math.hypot(x - last[3], z - last[4]); if (acc >= gap) { acc -= gap; spots.push([(me[0][0] + me[1][0]) / 2, (me[0][1] + me[1][1]) / 2, me[2], r]); } } }
            last = me;
        }
    });
    return { quads, spots };
}
