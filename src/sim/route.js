// The GPS (Phase 2, DESIGN.md 7): the shortest way along the drivable streets from one point to another (A* on the street
// graph: a node is one end of a street, joined to the streets meeting there; one-way streets kept when he drives). The way
// is written as a polyline (x, z pairs) for the minimap. Typed arrays made once: a search allocates nothing.
import { world, driveRoadAt } from '../world/world.js';

let N = 0, D = null, dist = null, prev = null, mark = null, stamp = 0, hk = null, hv = null, hn = 0, path = null;
const A = new Float32Array(2), B = new Float32Array(2);
function init() {
    D = world.cars.drive; for (let i = 0; i < D.length; i++) D[i].di = i;
    N = D.length * 2 + 1;
    dist = new Float32Array(N); prev = new Int32Array(N); mark = new Uint32Array(N); hk = new Float32Array(N * 6); hv = new Int32Array(N * 6); path = new Int32Array(N);
}
function push(k, v) {                                   // a binary heap of (cost + estimate, node)
    if (hn >= hk.length) return;
    let i = hn++;
    while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
    hk[i] = k; hv[i] = v;
}
function pop() {
    const v = hv[0], k = hk[--hn], x = hv[hn]; let i = 0;
    while (true) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; }
    hk[i] = k; hv[i] = x;
    return v;
}
function endXZ(r, e, o) { const p = r.p, k = e ? p.length - 3 : 0; o[0] = p[k]; o[1] = p[k + 2]; }
function relax(n, d, from, tx, tz) {
    if (mark[n] === stamp && dist[n] <= d) return;
    mark[n] = stamp; dist[n] = d; prev[n] = from;
    const r = D[n >> 1]; endXZ(r, n & 1, B);
    push(d + Math.hypot(B[0] - tx, B[1] - tz), n);
}
// the way from (ax, az) to (bx, bz) into out (x, z pairs, at most max points); oneWay: keep one-way streets (they run from
// their first point to their last). Returns the number of points (0: no way found)
let tEnd = 0;
function target(d, from, end) {                         // reaching the target street at its end `end` with cost d so far
    const T = N - 1; if (mark[T] === stamp && dist[T] <= d) return;
    mark[T] = stamp; dist[T] = d; prev[T] = from; tEnd = end; push(d, T);
}
export function findRoute(ax, az, bx, bz, out, max, oneWay) {
    if (!world.cars || !world.cars.drive) return 0;
    if (!D) init();
    const r0 = driveRoadAt(ax, az, A); if (!r0) return 0; const s0 = A[0];
    const r1 = driveRoadAt(bx, bz, A); if (!r1) return 0; const s1 = A[0];
    const back1 = !oneWay || !r1.one;                      // the target street may be driven from its last point back
    if (r0 === r1 && (s1 >= s0 || !oneWay || !r0.one)) return fill(r0, s0, s1, out, max, 0);   // the same street: straight there
    stamp++; hn = 0;
    const T = N - 1;
    relax(r0.di * 2 + 1, r0.len - s0, -1, bx, bz);
    if (!oneWay || !r0.one) relax(r0.di * 2, s0, -1, bx, bz);
    let found = false, guard = 0;
    while (hn > 0 && guard++ < 400000) {
        const n = pop();
        if (n === T) { found = true; break; }
        const d0 = dist[n], r = D[n >> 1], e = n & 1;
        if (r === r1) { if (e === 0) target(d0 + s1, n, 0); else if (back1) target(d0 + r1.len - s1, n, 1); }
        const c = r.conn[e];                                // the streets meeting at this end: in at their end f, out at the other
        for (let i = 0; i < c.length; i += 2) {
            const q = c[i], f = c[i + 1]; if (q.di === undefined) continue;
            if (q === r1) { if (f === 0) target(d0 + s1, n, 0); else if (back1) target(d0 + r1.len - s1, n, 1); }
            if (oneWay && q.one && f === 1) continue;           // against a one-way street
            relax(q.di * 2 + (1 - f), d0 + q.len, n, bx, bz);
        }
    }
    if (!found) return 0;
    let k = 0; for (let n = prev[T]; n >= 0 && k < N; n = prev[n]) path[k++] = n;
    const e0 = path[k - 1] & 1;                             // the start: along its street to the end it left by
    let m = fill(r0, s0, e0 ? r0.len : 0, out, max, 0);
    for (let i = k - 2; i >= 0; i--) { const q = D[path[i] >> 1], e2 = path[i] & 1; m = fill(q, e2 ? 0 : q.len, e2 ? q.len : 0, out, max, m); }
    return fill(r1, tEnd ? r1.len : 0, s1, out, max, m);
}
// points of street r from s = a to s = b (either way), every ~8 m, appended to out from point m; returns the new count
function fill(r, a, b, out, max, m) {
    const p = r.p, n = p.length / 3, dir = b >= a ? 1 : -1;
    let acc = 0;
    if (m < max) { at(r, a, out, m); m++; }
    if (dir > 0) { for (let i = 1; i < n && m < max; i++) { acc += Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]); if (acc > a && acc < b) { out[m * 2] = p[i * 3]; out[m * 2 + 1] = p[i * 3 + 2]; m++; } } }
    else { const cum = r.len; let s = cum; for (let i = n - 2; i >= 0 && m < max; i--) { s -= Math.hypot(p[i * 3 + 3] - p[i * 3], p[i * 3 + 5] - p[i * 3 + 2]); if (s < a && s > b) { out[m * 2] = p[i * 3]; out[m * 2 + 1] = p[i * 3 + 2]; m++; } } }
    if (m < max) { at(r, b, out, m); m++; }
    return m;
}
function at(r, s, out, m) {                             // the point at distance s along street r
    const p = r.p, n = p.length / 3; let acc = 0;
    for (let i = 1; i < n; i++) {
        const l = Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]);
        if (acc + l >= s || i === n - 1) { const t = l > 0 ? Math.max(0, Math.min(1, (s - acc) / l)) : 0; out[m * 2] = p[i * 3 - 3] + (p[i * 3] - p[i * 3 - 3]) * t; out[m * 2 + 1] = p[i * 3 - 1] + (p[i * 3 + 2] - p[i * 3 - 1]) * t; return; }
        acc += l;
    }
}
