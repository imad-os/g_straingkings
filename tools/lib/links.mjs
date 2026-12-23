// (step 9 of docs/XBOX_TV_PLAN.md) The short pieces the street data leaves out where two junctions of one crossing lie 4 to 20 m apart with nothing between them (the gaps of a roundabout's
// ring, a gate, a slip road that ends beside the avenue): a car that comes to such an end can go nowhere and stands there with the queue behind it.
// roads: [{ pts: [[x, y, z] ...], cls, hw, one, lane, ja, jb }] -> [{ a: [x, y, z], b: [x, y, z], ja, jb (the junctions it joins), cls, hw, one (from a to b), ra (a piece of a roundabout's ring) }]
export function links(roads, reach = 20) {
    const R = roads.filter(r => !r.lane && r.cls <= 4 && r.pts.length > 1), C = 24, G = new Map(), E = [];
    R.forEach((r, i) => { for (const e of [0, 1]) { const p = r.pts[e ? r.pts.length - 1 : 0]; E.push({ i, e, x: p[0], y: p[1], z: p[2], j: e ? r.jb : r.ja }); } });
    for (const q of E) { const k = Math.floor(q.x / C) + ',' + Math.floor(q.z / C); if (!G.has(k)) G.set(k, []); G.get(k).push(q); }
    const near = (x, z, m) => { const o = [], w = Math.ceil(m / C); for (let i = -w; i <= w; i++) for (let j = -w; j <= w; j++) for (const q of G.get((Math.floor(x / C) + i) + ',' + (Math.floor(z / C) + j)) || []) if (Math.hypot(q.x - x, q.z - z) < m) o.push(q); return o; };
    const dir = (r, e) => { const p = r.pts, a = e ? p[p.length - 1] : p[0], b = e ? p[p.length - 2] : p[1], w = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / w, (b[2] - a[2]) / w]; };          // (from its end back along the street)
    const leave = (q, me, hx, hz) => { const r = R[q.i]; if (q.i === me || r.one && q.e === 1) return false; const o = dir(r, q.e); return o[0] * hx + o[1] * hz > -0.57; };      // (a turn of 125 degrees at most, as the game's traffic)
    const out = [], done = new Set();
    for (const q of E) {
        const r = R[q.i]; if (r.one && q.e === 0) continue; const o = dir(r, q.e), hx = -o[0], hz = -o[1]; if (near(q.x, q.z, 4).some(g => leave(g, q.i, hx, hz))) continue;
        // the nearest junction ahead (never back past his own kerb) that a car may leave by another street
        let best = null, bd = reach; for (const g of near(q.x, q.z, reach)) { const dx = g.x - q.x, dz = g.z - q.z, d = Math.hypot(dx, dz); if (d < 4 || d >= bd || g.i === q.i || (dx * hx + dz * hz) / d < -0.35) continue; if (!leave(g, q.i, dx / d, dz / d)) continue; best = g; bd = d; }
        if (!best) continue; const k = [q, best].map(p => Math.round(p.x / 3) + ',' + Math.round(p.z / 3)).sort().join(' '); if (done.has(k)) continue; done.add(k);
        out.push({ a: [q.x, q.y, q.z], b: [best.x, best.y, best.z], ja: q.j, jb: best.j, cls: Math.max(r.cls, R[best.i].cls), hw: Math.min(4.2, r.hw, R[best.i].hw), one: !!(r.one && R[best.i].one), ra: !!(r.ra && R[best.i].ra) });
    }
    return out;
}
