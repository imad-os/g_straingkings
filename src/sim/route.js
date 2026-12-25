// The GPS (Phase 2, DESIGN.md 7): the shortest way along the drivable streets from one point to another (A* on the street
// graph: a node is one end of a street, joined to the streets meeting there; one-way streets kept when he drives). The way
// is written as a polyline (x, z pairs) for the minimap. Typed arrays made once: a search allocates nothing.
// 0.13.1 (owner: "the GPS: routes that fail, and walking paths"): the drivable streets' graph is split into its connected parts
// and each end of a way snaps to the city's main part (an island of streets cut off in the map data no longer leaves no way);
// when the place itself cannot be reached, the way goes to the nearest point that can, then straight on (`reach` < 1 says how
// much was reachable). Walking has its own graph (walkRoute below): every street, lane, square path and flight of steps, their
// points as nodes, joined where they meet (ends within 2.5 m, and an end that touches another street's middle).
import { world, driveRoadAt } from '../world/world.js';

let N = 0, D = null, dist = null, prev = null, mark = null, stamp = 0, hk = null, hv = null, hn = 0, path = null, MAIN = 1;
const A = new Float32Array(2), B = new Float32Array(2), A2 = new Float32Array(2);
export const routeInfo = { reach: 1, snapped: false };     // the last way: 1 = to the place itself, < 1 = to the nearest reachable point
function init() {
    D = world.cars.drive; for (let i = 0; i < D.length; i++) { D[i].di = i; D[i].comp = 0; }
    N = D.length * 2 + 1;
    dist = new Float32Array(N); prev = new Int32Array(N); mark = new Uint32Array(N); hk = new Float32Array(N * 6); hv = new Int32Array(N * 6); path = new Int32Array(N);
    // the connected parts (both ways, one-way streets too): the biggest by length is the city's main part
    let c = 0, bestLen = 0; const stack = [];
    for (const r0 of D) {
        if (r0.comp) continue; c++; let len = 0; r0.comp = c; stack.push(r0);
        while (stack.length) { const r = stack.pop(); len += r.len || 0; for (let e = 0; e < 2; e++) { const L = r.conn[e]; for (let i = 0; i < L.length; i += 2) { const q = L[i]; if (q.di >= 0 && !q.comp) { q.comp = c; stack.push(q); } } } }
        if (len > bestLen) { bestLen = len; MAIN = c; }
    }
}
let bestN = -1, bestH = 1e18;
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
    const h = Math.hypot(B[0] - tx, B[1] - tz); if (h < bestH) { bestH = h; bestN = n; }
    push(d + h, n);
}
// the way from (ax, az) to (bx, bz) into out (x, z pairs, at most max points); oneWay: keep one-way streets (they run from
// their first point to their last). Returns the number of points (0: no way found)
let tEnd = 0;
function target(d, from, end) {                         // reaching the target street at its end `end` with cost d so far
    const T = N - 1; if (mark[T] === stamp && dist[T] <= d) return;
    mark[T] = stamp; dist[T] = d; prev[T] = from; tEnd = end; push(d, T);
}
export function findRoute(ax, az, bx, bz, out, max, oneWay, walk) {
    if (walk) return walkRoute(ax, az, bx, bz, out, max, false);
    if (!world.cars || !world.cars.drive) return 0;
    if (!D) init();
    routeInfo.reach = 1; routeInfo.snapped = false;
    let r0 = driveRoadAt(ax, az, A); if (!r0) return 0; let s0 = A[0];
    if (r0.comp !== MAIN) { const m = driveRoadAt(ax, az, A2, MAIN); if (m && A2[1] < 150) { r0 = m; s0 = A2[0]; routeInfo.snapped = true; } }   // (an island: from the nearest street of the main part)
    let r1 = driveRoadAt(bx, bz, A); if (!r1) return 0; let s1 = A[0];
    if (r1.comp !== r0.comp) { const m = driveRoadAt(bx, bz, A2, r0.comp); if (m) { r1 = m; s1 = A2[0]; routeInfo.snapped = true; } }
    const back1 = !oneWay || !r1.one;                      // the target street may be driven from its last point back
    if (r0 === r1 && (s1 >= s0 || !oneWay || !r0.one)) return fill(r0, s0, s1, out, max, 0);   // the same street: straight there
    stamp++; hn = 0; bestN = -1; bestH = 1e18;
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
            const q = c[i], f = c[i + 1]; if (q.di < 0) continue;
            if (q === r1) { if (f === 0) target(d0 + s1, n, 0); else if (back1) target(d0 + r1.len - s1, n, 1); }
            if (oneWay && q.one && f === 1) continue;           // against a one-way street
            relax(q.di * 2 + (1 - f), d0 + q.len, n, bx, bz);
        }
    }
    if (!found && bestN < 0) return 0;
    let k = 0; for (let n = found ? prev[T] : bestN; n >= 0 && k < N; n = prev[n]) path[k++] = n;
    const e0 = path[k - 1] & 1;                             // the start: along its street to the end it left by
    let m = fill(r0, s0, e0 ? r0.len : 0, out, max, 0);
    for (let i = k - 2; i >= 0; i--) { const q = D[path[i] >> 1], e2 = path[i] & 1; m = fill(q, e2 ? 0 : q.len, e2 ? q.len : 0, out, max, m); }
    if (!found) {                                           // (no way there: to the nearest point reached, then straight on)
        const q = D[bestN >> 1], e2 = bestN & 1; m = fill(q, e2 ? 0 : q.len, e2 ? q.len : 0, out, max, m);
        routeInfo.reach = 0; if (m < max) { out[m * 2] = bx; out[m * 2 + 1] = bz; m++; } return m;
    }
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
// (0.8.4, the police: src/sim/police.js) at end e (0 / 1) of street r, the next street to take toward (bx, bz) on the shortest
// way (one-way streets ignored: the police use them both ways), written into NEXT: { road, dir } (dir +1: driven from its
// first point). A bounded search (guard): false when none found in time (the caller falls back on the nearest end)
export const NEXT = { road: null, dir: 1 };
export function nextRoad(r, e, bx, bz, guardMax) {
    if (!world.cars || !world.cars.drive) return false;
    if (!D) init();
    if (r.di < 0) return false;
    const r1 = driveRoadAt(bx, bz, A); if (!r1) return false; const s1 = A[0];
    stamp++; hn = 0;
    const T = N - 1, n0 = r.di * 2 + e;
    mark[n0] = stamp; dist[n0] = 0; prev[n0] = -1; push(0, n0);
    let found = false, guard = 0; const gm = guardMax || 20000;
    while (hn > 0 && guard++ < gm) {
        const n = pop();
        if (n === T) { found = true; break; }
        const d0 = dist[n], q0 = D[n >> 1], e0 = n & 1;
        const c = q0.conn[e0];
        for (let i = 0; i < c.length; i += 2) {
            const q = c[i], f = c[i + 1]; if (q.di < 0) continue;
            if (q === r1) target(d0 + (f === 0 ? s1 : r1.len - s1), n, f);
            relax(q.di * 2 + (1 - f), d0 + q.len, n, bx, bz);
        }
    }
    if (!found) return false;
    // walk back to the node after the start: the street travelled first
    let n = prev[T], after = -1;
    while (n >= 0 && n !== n0) { after = n; n = prev[n]; }
    if (after < 0) { NEXT.road = r1; NEXT.dir = tEnd === 0 ? 1 : -1; return true; }   // (the target's street meets this end)
    const q = D[after >> 1]; NEXT.road = q; NEXT.dir = (after & 1) === 1 ? 1 : -1;     // (arriving at its end 1 = driven from end 0)
    return true;
}

// ---------------------------------------------------------------- walking (0.13.1): every street, lane, path and flight of steps
// Nodes: the streets' points (those within 2.5 m merged: where streets meet); edges: along each street, and from a street's end
// to the street whose middle it touches (within 4 m). Built once on the first walking way (~81 000 points); A* over it with
// typed arrays. Each end snaps to the nearest piece of street of the main connected part; a place that cannot be reached:
// to the nearest point reached, then straight on.
let WG = null, wDist = null, wPrev = null, wMark = null, wStamp = 0, wHk = null, wHv = null, wHn = 0, wPath = null;
const SA = { a: 0, b: 0, x: 0, z: 0, da: 0, db: 0, d: 1e9 }, SB = { a: 0, b: 0, x: 0, z: 0, da: 0, db: 0, d: 1e9 };
function buildWalk() {
    const R = world.area.roads, C = 3, SC = 16;
    let nv = 0; for (const r of R) nv += r.p.length / 3;
    const X = new Float32Array(nv), Z = new Float32Array(nv), root = new Int32Array(nv), rs = new Int32Array(R.length + 1);
    let k = 0;
    for (let i = 0; i < R.length; i++) { rs[i] = k; const p = R[i].p; for (let q = 0; q < p.length; q += 3) { X[k] = p[q]; Z[k] = p[q + 2]; root[k] = k; k++; } }
    rs[R.length] = k;
    const find = (a) => { while (root[a] !== a) { root[a] = root[root[a]]; a = root[a]; } return a; };
    const key = (i, j) => (i + 8192) * 16384 + (j + 8192);           // (0.47.0: under 2^28, a small integer: no number boxed per look-up; cells of 3 m and 16 m, the city's |x|, |z| < 10.4 km: |i|, |j| < 3500)
    const vg = new Map();
    for (let v = 0; v < nv; v++) {                                     // merge the points within 2.5 m (junctions)
        const i = Math.floor(X[v] / C), j = Math.floor(Z[v] / C);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = vg.get(key(i + a, j + b)); if (L) for (const u of L) { const dx = X[u] - X[v], dz = Z[u] - Z[v]; if (dx * dx + dz * dz < 6.25) { const ru = find(u), rv = find(v); if (ru !== rv) root[rv] = ru; } } }
        const kk = key(i, j); let L = vg.get(kk); if (!L) vg.set(kk, L = []); L.push(v);
    }
    const node = new Int32Array(nv); let nn = 0; const idOf = new Map();
    for (let v = 0; v < nv; v++) { const r = find(v); let id = idOf.get(r); if (id === undefined) { id = nn++; idOf.set(r, id); } node[v] = id; }
    const NX = new Float32Array(nn), NZ = new Float32Array(nn); for (let v = 0; v < nv; v++) { NX[node[v]] = X[v]; NZ[node[v]] = Z[v]; }
    const ea = [], eb = [], el = [], ef = [];                            // ef: 1 a car may go a -> b, 2 b -> a (0.13.1: the GPS's driving ways too)
    const edge = (a, b, l, f) => { if (a !== b) { ea.push(a); eb.push(b); el.push(l); ef.push(f); } };
    const carOk = (r) => !r.lane && !r.steps && r.cls <= 5;
    const sg = new Map();                                                // the segments by 16 m cell (for the T-joins and the snapping)
    const roadOf = new Int32Array(nv); for (let i = 0; i < R.length; i++) for (let v = rs[i]; v < rs[i + 1]; v++) roadOf[v] = i;
    for (let i = 0; i < R.length; i++) { const r = R[i], f = carOk(r) ? (r.one ? 1 : 3) : 0; for (let v = rs[i]; v < rs[i + 1] - 1; v++) {
        edge(node[v], node[v + 1], Math.hypot(X[v + 1] - X[v], Z[v + 1] - Z[v]), f);
        const x0 = Math.min(X[v], X[v + 1]), x1 = Math.max(X[v], X[v + 1]), z0 = Math.min(Z[v], Z[v + 1]), z1 = Math.max(Z[v], Z[v + 1]);
        for (let a = Math.floor(x0 / SC); a <= Math.floor(x1 / SC); a++) for (let b = Math.floor(z0 / SC); b <= Math.floor(z1 / SC); b++) { const kk = key(a, b); let L = sg.get(kk); if (!L) sg.set(kk, L = []); L.push(v); }
    } }
    const seg = (v, x, z, o) => { const ax = X[v], az = Z[v], ex = X[v + 1] - ax, ez = Z[v + 1] - az, l2 = ex * ex + ez * ez; const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0; o[0] = ax + ex * t; o[1] = az + ez * t; o[2] = t; return Math.hypot(o[0] - x, o[1] - z); };
    const P3 = [0, 0, 0];
    for (let i = 0; i < R.length; i++) for (const v of [rs[i], rs[i + 1] - 1]) {   // an end touching another street's middle
        if (rs[i + 1] - rs[i] < 2) continue;
        const ci = Math.floor(X[v] / SC), cj = Math.floor(Z[v] / SC); let bd = 4, bv = -1, bx = 0, bz = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = sg.get(key(ci + a, cj + b)); if (L) for (const u of L) { if (u >= rs[i] && u < rs[i + 1]) continue; if (node[u] === node[v] || node[u + 1] === node[v]) continue; const d = seg(u, X[v], Z[v], P3); if (d < bd) { bd = d; bv = u; bx = P3[0]; bz = P3[1]; } } }
        if (bv >= 0) { const f = carOk(R[i]) && carOk(R[roadOf[bv]]) ? 3 : 0; edge(node[v], node[bv], bd + Math.hypot(bx - X[bv], bz - Z[bv]), f); edge(node[v], node[bv + 1], bd + Math.hypot(bx - X[bv + 1], bz - Z[bv + 1]), f); }
    }
    const ne = ea.length, deg = new Int32Array(nn + 1);                 // the edges both ways, by node (CSR)
    for (let e = 0; e < ne; e++) { deg[ea[e] + 1]++; deg[eb[e] + 1]++; }
    for (let i = 0; i < nn; i++) deg[i + 1] += deg[i];
    const adj = new Int32Array(ne * 2), len = new Float32Array(ne * 2), car = new Uint8Array(ne * 2), fillN = deg.slice(0, nn);
    for (let e = 0; e < ne; e++) { let o = fillN[ea[e]]++; adj[o] = eb[e]; len[o] = el[e]; car[o] = ef[e] & 1; o = fillN[eb[e]]++; adj[o] = ea[e]; len[o] = el[e]; car[o] = (ef[e] >> 1) & 1; }
    const segCar = new Uint8Array(nv); for (let v = 0; v < nv; v++) segCar[v] = carOk(R[roadOf[v]]) ? 1 : 0;   // (a piece of street a car can be on: for the snapping)
    const comp = new Int32Array(nn); let c = 0, main = 1, bestN = 0; const st = new Int32Array(nn);   // the connected parts: the biggest is the main one
    for (let s0 = 0; s0 < nn; s0++) {
        if (comp[s0]) continue; c++; let sp = 0, cnt = 0; st[sp++] = s0; comp[s0] = c;
        while (sp) { const n = st[--sp]; cnt++; for (let o = deg[n]; o < deg[n + 1]; o++) { const q = adj[o]; if (!comp[q]) { comp[q] = c; st[sp++] = q; } } }
        if (cnt > bestN) { bestN = cnt; main = c; }
    }
    // the parts a car can reach (the edges a car may take, either way): the biggest is the driving main part
    const up = new Int32Array(nn); for (let i = 0; i < nn; i++) up[i] = i;
    const fu = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
    const hasCar = new Uint8Array(nn);
    for (let e = 0; e < ne; e++) if (ef[e]) { hasCar[ea[e]] = hasCar[eb[e]] = 1; const x = fu(ea[e]), y = fu(eb[e]); if (x !== y) up[y] = x; }
    const ccomp = new Int32Array(nn), csize = new Int32Array(nn); let cmain = 0, cbest = 0;
    for (let i = 0; i < nn; i++) if (hasCar[i]) { const r = fu(i); ccomp[i] = r + 1; if (++csize[r] > cbest) { cbest = csize[r]; cmain = r + 1; } }
    WG = { X, Z, node, NX, NZ, deg, adj, len, car, segCar, comp, ccomp, cmain, main, sg, key, nn, SC, nv };
    wDist = new Float32Array(nn + 1); wPrev = new Int32Array(nn + 1); wMark = new Uint32Array(nn + 1); wHk = new Float32Array(ne * 2 + nn + 8); wHv = new Int32Array(ne * 2 + nn + 8); wPath = new Int32Array(nn + 1);
}
// the nearest piece of street to (x, z) of the main part (else any), into S: its two nodes, the point, the lengths to each
function snap(x, z, S, want, carMode) {
    const G = WG, ci = Math.floor(x / G.SC), cj = Math.floor(z / G.SC); S.d = 1e9;
    for (let rad = 1; rad <= 10 && S.d > rad * G.SC; rad += 3) {
        for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) {
            const L = G.sg.get(G.key(ci + a, cj + b)); if (!L) continue;
            for (const u of L) {
                const na = G.node[u], nb = G.node[u + 1]; if (carMode ? (!G.segCar[u] || (want && G.ccomp[na] !== want)) : (want && G.comp[na] !== want)) continue;
                const ax = G.X[u], az = G.Z[u], ex = G.X[u + 1] - ax, ez = G.Z[u + 1] - az, l2 = ex * ex + ez * ez, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0;
                const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px - x, pz - z);
                if (d < S.d) { S.d = d; S.a = na; S.b = nb; S.x = px; S.z = pz; const l = Math.sqrt(l2); S.da = l * t; S.db = l * (1 - t); }
            }
        }
    }
    return S.d < 1e9;
}
function wPush(k, v) { if (wHn >= wHk.length) return; let i = wHn++; while (i > 0) { const p = (i - 1) >> 1; if (wHk[p] <= k) break; wHk[i] = wHk[p]; wHv[i] = wHv[p]; i = p; } wHk[i] = k; wHv[i] = v; }
function wPop() { const v = wHv[0], k = wHk[--wHn], x = wHv[wHn]; let i = 0; while (true) { let c = i * 2 + 1; if (c >= wHn) break; if (c + 1 < wHn && wHk[c + 1] < wHk[c]) c++; if (wHk[c] >= k) break; wHk[i] = wHk[c]; wHv[i] = wHv[c]; i = c; } wHk[i] = k; wHv[i] = x; return v; }
let wBest = -1, wBestH = 1e18;
function wRelax(n, d, from, tx, tz) {
    if (wMark[n] === wStamp && wDist[n] <= d) return;
    wMark[n] = wStamp; wDist[n] = d; wPrev[n] = from;
    const h = n === WG.nn ? 0 : Math.hypot(WG.NX[n] - tx, WG.NZ[n] - tz); if (n !== WG.nn && h < wBestH) { wBestH = h; wBest = n; }
    wPush(d + h, n);
}
export function walkRoute(ax, az, bx, bz, out, max, carMode) {
    if (!world.area || !world.area.roads) return 0;
    if (!WG) buildWalk();
    const G = WG, T = G.nn; routeInfo.reach = 1; routeInfo.snapped = false;
    if (carMode) { if (!snap(ax, az, SA, G.cmain, true)) { if (!snap(ax, az, SA, 0, true)) return 0; } if (!snap(bx, bz, SB, G.ccomp[SA.a], true)) return 0; }
    else { if (!snap(ax, az, SA, G.main)) { if (!snap(ax, az, SA, 0)) return 0; } if (!snap(bx, bz, SB, G.comp[SA.a])) return 0; }
    wStamp++; wHn = 0; wBest = -1; wBestH = 1e18;
    wRelax(SA.a, SA.da, -1, SB.x, SB.z); wRelax(SA.b, SA.db, -1, SB.x, SB.z);
    let found = false, guard = 0;
    while (wHn > 0 && guard++ < 300000) {
        const n = wPop();
        if (n === T) { found = true; break; }
        const d0 = wDist[n];
        if (n === SB.a) wRelax(T, d0 + SB.da, n, SB.x, SB.z); if (n === SB.b) wRelax(T, d0 + SB.db, n, SB.x, SB.z);
        for (let o = G.deg[n]; o < G.deg[n + 1]; o++) { if (carMode && !G.car[o]) continue; wRelax(G.adj[o], d0 + G.len[o], n, SB.x, SB.z); }
    }
    let k = 0; for (let n = found ? wPrev[T] : wBest; n >= 0 && k < T; n = wPrev[n]) wPath[k++] = n;
    if (!k) return 0;
    let m = 0, lx = ax, lz = az;
    const put = (x, z, force) => { if (m >= max) return; if (!force && m && Math.abs(x - lx) + Math.abs(z - lz) < 5) return; out[m * 2] = x; out[m * 2 + 1] = z; m++; lx = x; lz = z; };
    put(SA.x, SA.z, true);
    for (let i = k - 1; i >= 0; i--) put(G.NX[wPath[i]], G.NZ[wPath[i]], i === 0);
    if (found) put(SB.x, SB.z, true); else { routeInfo.reach = 0; put(bx, bz, true); }
    if (SB.d > 30) routeInfo.snapped = true;
    return m;
}
// (0.16.20, the story) the nearest point to (x, z) that a car can reach (car: the main driving part) or that one can walk to,
// into out[0], out[1]; returns its distance (1e9: none)
export function snapTo(x, z, car, out) {
    if (!world.area || !world.area.roads) return 1e9;
    if (!WG) buildWalk();
    if (!(car ? snap(x, z, SB, WG.cmain, true) : snap(x, z, SB, WG.main))) return 1e9;
    out[0] = SB.x; out[1] = SB.z; return SB.d;
}
// (0.85.0) the walking map made now, behind a loading screen: it was made at the first route asked for, a stop of a third of a second on a PC in the middle of play
export function walkReady() { if (!WG && world.area && world.area.roads) buildWalk(); }
// the length of a route of n points in out
export function routeReset() { D = null; WG = null; }              // (0.58.0: another town's streets: the graphs made again when next asked)
export function routeLen(out, n) { let l = 0; for (let i = 1; i < n; i++) l += Math.hypot(out[i * 2] - out[i * 2 - 2], out[i * 2 + 1] - out[i * 2 - 1]); return l; }
// dev / the city bot: is (bx, bz) reachable from (ax, az)? 1 yes, 0 only near it (the nearest reachable point), -1 no street at all
// the GPS's driving way (0.13.1): the same network, a car's streets only (no lanes, steps or footpaths), one-way streets kept
export function carRoute(ax, az, bx, bz, out, max) { return walkRoute(ax, az, bx, bz, out, max, true); }
export function reachable(ax, az, bx, bz, walk, out) { const n = walk ? walkRoute(ax, az, bx, bz, out, out.length >> 1, false) : carRoute(ax, az, bx, bz, out, out.length >> 1); return n < 2 ? -1 : routeInfo.reach; }
