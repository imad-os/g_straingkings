// (0.45.0, docs/ULTRA60.md) triangle order for the graphics chip's vertex cache: Tom Forsyth's "Linear-speed vertex cache
// optimisation" (2006), the method engines use. The same triangles in an order where the corners just shaded are used again
// before they leave the chip's small cache of recent vertices, so each vertex is shaded about once instead of 1.5-2 times.
// The people's meshes (tools/people.mjs) were in the order they were built: 1.3-1.7 vertices shaded a triangle, ~0.7 possible.
// Run once at load (allocates there, never per frame). In place: idx[a .. a + n) reordered.
const CACHE = 32, DECAY = 1.5, LAST = 0.75, VBS = 2.0, VBP = 0.5;
export function vcacheOptimize(idx, a, n, nv) {
    const nt = n / 3; if (nt < 2) return;
    const deg = new Int32Array(nv), off = new Int32Array(nv + 1), live = new Int32Array(nv), pos = new Int32Array(nv).fill(-1), score = new Float32Array(nv);
    for (let i = 0; i < n; i++) deg[idx[a + i]]++;
    for (let v = 0; v < nv; v++) off[v + 1] = off[v] + deg[v];
    const adj = new Int32Array(n), fill = new Int32Array(nv);
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const v = idx[a + t * 3 + k]; adj[off[v] + fill[v]++] = t; }
    for (let v = 0; v < nv; v++) live[v] = deg[v];
    const vs = (v) => {
        if (live[v] === 0) return -1;
        let s = 0; const p = pos[v];
        if (p >= 0) s = p < 3 ? LAST : Math.pow(1 - (p - 3) / (CACHE - 3), DECAY);
        return s + VBS * Math.pow(live[v], -VBP);
    };
    for (let v = 0; v < nv; v++) score[v] = vs(v);
    const tScore = new Float32Array(nt), done = new Uint8Array(nt);
    for (let t = 0; t < nt; t++) tScore[t] = score[idx[a + t * 3]] + score[idx[a + t * 3 + 1]] + score[idx[a + t * 3 + 2]];
    const out = new Uint32Array(n), cache = new Int32Array(CACHE + 3).fill(-1), next = new Int32Array(CACHE + 3);
    let best = 0, scan = 0;
    for (let t = 1; t < nt; t++) if (tScore[t] > tScore[best]) best = t;
    for (let o = 0; o < nt; o++) {
        if (best < 0) {                                      // nothing in the cache left: the best triangle anywhere
            let bs = -1e9; for (let t = 0; t < nt; t++) if (!done[t] && tScore[t] > bs) { bs = tScore[t]; best = t; }
        }
        const t = best; done[t] = 1;
        const v0 = idx[a + t * 3], v1 = idx[a + t * 3 + 1], v2 = idx[a + t * 3 + 2];
        out[o * 3] = v0; out[o * 3 + 1] = v1; out[o * 3 + 2] = v2;
        // this triangle's corners to the front of the cache, the rest pushed back
        let m = 0; next[m++] = v0; next[m++] = v1; next[m++] = v2;
        for (let k = 0; k < CACHE; k++) { const v = cache[k]; if (v < 0 || v === v0 || v === v1 || v === v2) continue; next[m++] = v; }
        for (const v of [v0, v1, v2]) {                       // one triangle fewer left for each corner
            const e = off[v + 1]; for (let j = off[v]; j < e; j++) if (adj[j] === t) { adj[j] = adj[off[v] + live[v] - 1]; adj[off[v] + live[v] - 1] = t; live[v]--; break; }
        }
        for (let k = 0; k < m; k++) { const v = next[k]; pos[v] = k < CACHE ? k : -1; }
        for (let k = 0; k < CACHE; k++) cache[k] = k < m ? next[k] : -1;
        best = -1; let bs = -1e9;
        for (let k = 0; k < m; k++) {                         // scores again for every vertex that moved, and their triangles'
            const v = next[k]; score[v] = vs(v);
            const e = off[v] + live[v];
            for (let j = off[v]; j < e; j++) {
                const u = adj[j]; const s = score[idx[a + u * 3]] + score[idx[a + u * 3 + 1]] + score[idx[a + u * 3 + 2]];
                tScore[u] = s; if (k < CACHE && s > bs) { bs = s; best = u; }
            }
        }
        scan = o;
    }
    for (let i = 0; i < n; i++) idx[a + i] = out[i];
    return scan;
}
