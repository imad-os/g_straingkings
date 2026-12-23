// (0.76.0) the shore: the city's ground ends where OpenStreetMap's coastline runs, cut straight into the water. While a tile loads
// (world.js startTile) the edges of its sand and of its lawns that lie at the sea are found, and a slope is added to the tile's ground there:
// sand running down under the water (a beach), rocks (a lawn). It is ground like any other, drawn and walked on. Where the waves
// break, foam lies on the water (src/engine/shaders.js: shoreSand, the foam in CUT_FS). No city data changes.
const STEP = 0.05;                                                // (a step lower than this stays open: nobody sees it)
const open = (k) => k >= 12 && k < 14;                                // (open paving: a square, a terrace; 14, a harbour's yard, is ground like any other)
const LAND = 8;                                                    // (the far hills' map is coarse: metres of land where the sea is drawn; from here up holes are filled as land: world.js. Only for sand that lies at the water; a lawn's holes inland are courtyards)
const FAN = 4, SAND = 5, GREEN = 4, UNDER = 1.3;                            // (the slope ends this far under the water)
const hash = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

// ground: the tile's meshes [{ kind, pos, idx }]; gAt(x, z) = the height drawn there or null; terAt = the far hills' height; the tile's
// middle and half size; the sea. Returns { mesh: [ground meshes to add], foam: [[ax, az, bx, bz, nax, naz, nbx, nbz, from, to at a, from, to at b, rocks, metres along, its length if not that of a -> b] ...] }
export function shoreOf(ground, gAt, terAt, cx, cz, half, sea) {
    let wet = false;                                                // (most tiles are inland: nothing to look for)
    for (let j = 0; j <= 8 && !wet; j++) for (let i = 0; i <= 8; i++) if (terAt(cx + (i - 4) * half / 3.6, cz + (j - 4) * half / 3.6) < sea + LAND) { wet = true; break; }
    if (!wet) return null;
    const ids = new Map(), V = [], E = new Map();
    for (const g of ground) {
        if (g.kind !== SAND && g.kind !== GREEN) continue;
        const P = g.pos, I = g.idx, k = g.kind === SAND ? 0 : 1;
        const id = (v) => { const key = ((Math.round((P[v * 3] - cx) * 100) + 20000) * 40001 + Math.round((P[v * 3 + 2] - cz) * 100) + 20000) * 2 + k; let n = ids.get(key); if (n === undefined) { ids.set(key, n = V.length); V.push({ x: P[v * 3], y: P[v * 3 + 1], z: P[v * 3 + 2], nx: 0, nz: 0, e: 0, k }); } return n; };
        for (let i = 0; i < I.length; i += 3) {
            const t = [id(I[i]), id(I[i + 1]), id(I[i + 2])];
            for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if (a === b) continue; const key = a < b ? a * 1e6 + b : b * 1e6 + a, q = E.get(key); if (q) q[3]++; else E.set(key, [a, b, t[(e + 2) % 3], 1]); }
        }
    }
    const out = [];
    for (const [a, b, c, n] of E.values()) {
        if (n > 1) continue;                                        // (inside)
        const A = V[a], B = V[b], C = V[c]; let dx = B.x - A.x, dz = B.z - A.z; const l = Math.sqrt(dx * dx + dz * dz); if (l < 0.02) continue;
        if (Math.abs(A.x - cx) > half - 0.06 && Math.abs(B.x - cx) > half - 0.06 && Math.abs(A.x - B.x) < 0.1 || Math.abs(A.z - cz) > half - 0.06 && Math.abs(B.z - cz) > half - 0.06 && Math.abs(A.z - B.z) < 0.1) continue;   // the tile's own border
        let nx = dz / l, nz = -dx / l; const s = nx * (C.x - A.x) + nz * (C.z - A.z) > 0 ? -1 : 1; nx *= s; nz *= s;
        const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
        if (gAt(mx + nx * 0.4, mz + nz * 0.4) !== null || gAt(mx + nx * 3, mz + nz * 3) !== null || terAt(mx + nx * 9, mz + nz * 9) > sea + (A.k || Math.max(A.y, B.y) - sea > 1.5 ? 3 : LAND)) continue;
        if (Math.max(A.y, B.y) - sea > (A.k ? 7 : 5)) continue;     // (a cliff keeps its wall)
        A.nx += nx * l; A.nz += nz * l; B.nx += nx * l; B.nz += nz * l; A.e++; B.e++;
        out.push(s < 0 ? [b, a] : [a, b]);                          // the sea on the right of a -> b
    }
    if (!out.length) return null;
    for (const v of V) if (v.e) { const l = Math.sqrt(v.nx * v.nx + v.nz * v.nz) || 1; v.nx /= l; v.nz /= l; }
    const sp = [], sc = [], rp = [], rc = [], foam = [];
    // how far along the shore each edge begins: the foam's pattern runs on from one to the next
    const from = new Map(), into = new Set(), S = new Float64Array(out.length); out.forEach((e, i) => { from.set(e[0], i); into.add(e[1]); });
    const seen = new Uint8Array(out.length), run = (i) => { let s = 0; while (i !== undefined && !seen[i]) { seen[i] = 1; S[i] = s; const A = V[out[i][0]], B = V[out[i][1]]; s += Math.sqrt((B.x - A.x) ** 2 + (B.z - A.z) ** 2); i = from.get(out[i][1]); } };
    out.forEach((e, i) => { if (!into.has(e[0])) run(i); }); out.forEach((e, i) => run(i));
    const tri = (P, Q, a, b, c, qa, qb, qc) => { P.push(...a, ...b, ...c); Q.push(qa, qb, qc); };
    for (let oi = 0; oi < out.length; oi++) {
        const A = V[out[oi][0]], B = V[out[oi][1]];
        if (!A.k) {                                                 // ---- a beach: down to the wash, the wash itself, under the water
            // (at the still water's edge a step of 5 cm: on a slope this flat a chip's few mm of error in the sea's depth, one quad 18 km wide, drew the
            // sea's edge up to 20 cm beside the end of the film on the sand: a blue band)
            // the slope's corners on the way out from a corner of the sand: along its own way, or along (x, z) with the lengths times k
            const row = (v, x = v.nx, z = v.nz, k = 1) => { const t = v.y - sea, yw = Math.min(t, 0.1), d1 = (2 + Math.max(0, t - 0.1) * 5.5) * k, d2 = d1 + 3.5 * k, d3 = d2 + 9 * k; return [[v.x, v.y, v.z, 0], [v.x + x * d1, sea + yw, v.z + z * d1, 0.4], [v.x + x * d2, sea + 0.02, v.z + z * d2, 0.5], [v.x + x * (d2 + 0.03), sea - 0.03, v.z + z * (d2 + 0.03), 0.502], [v.x + x * d3, sea - UNDER, v.z + z * d3, 1], d2]; };
            const p = row(A), q = row(B), pt = (r, k) => [r[k][0], r[k][1], r[k][2]];
            const strip = (p, q) => {
                for (let k = 0; k < 4; k++) {
                    const a0 = pt(p, k), a1 = pt(p, k + 1), b0 = pt(q, k), b1 = pt(q, k + 1), c0 = p[k][3], c1 = p[k + 1][3];
                    if (k || p[0][0] !== q[0][0] || p[0][2] !== q[0][2]) tri(sp, sc, a0, b0, b1, c0, c0, c1);
                    tri(sp, sc, a0, b1, a1, c0, c1, c1);
                }
            };
            strip(p, q);
            // where the coast goes on as a wall the sand lies round the corner and runs down along the wall's foot (cut off straight, its side
            // showed through the water); not at the tile's border: the next tile goes on with it
            for (let e = 0; e < 2; e++) {
                const v = e ? B : A, w = e ? A : B; if (v.e > 1 || Math.abs(v.x - cx) > half - 0.06 || Math.abs(v.z - cz) > half - 0.06) continue;
                const l = Math.sqrt((v.x - w.x) ** 2 + (v.z - w.z) ** 2), tx = (v.x - w.x) / l, tz = (v.z - w.z) / l; let r = e ? q : p, len = 0;
                for (let i = 1; i <= FAN; i++) {
                    const h = i / FAN * Math.PI / 2, c = Math.cos(h), s = Math.sin(h), k = 1 - 0.55 * i / FAN, n = row(v, v.nx * c + tx * s, v.nz * c + tz * s, k); let dry = true;
                    for (let j = 1; j <= 4; j++) for (const f of [0.5, 1]) { const x = n[j - 1][0] + (n[j][0] - n[j - 1][0]) * f, z = n[j - 1][2] + (n[j][2] - n[j - 1][2]) * f; if (gAt(x + v.nx * 0.05, z + v.nz * 0.05) !== null) dry = false; }
                    if (!dry) break;
                    const st = (n[5] + 6) * h / i, g = [v.x, v.z, v.x, v.z], ra = r[5], rb = n[5], na = [(r[4][0] - v.x) / (r[5] + 9 * (1 - 0.55 * (i - 1) / FAN)), (r[4][2] - v.z) / (r[5] + 9 * (1 - 0.55 * (i - 1) / FAN))], nb = [v.nx * c + tx * s, v.nz * c + tz * s], wa = 13 * (1 - 0.55 * (i - 1) / FAN), wb = 13 * k;
                    if (e) { strip(r, n); foam.push([...g, ...na, ...nb, ra + 0.1, ra + wa, rb + 0.1, rb + wb, 0, S[oi] + l + len, st]); } else { strip(n, r); foam.push([...g, ...nb, ...na, rb + 0.1, rb + wb, ra + 0.1, ra + wa, 0, S[oi] - len - st, st]); }
                    len += st; r = n;
                }
                tri(sp, sc, pt(r, 0), pt(r, 4), [v.x, sea - UNDER, v.z], 0, 1, 0.3);
            }
            foam.push([A.x, A.z, B.x, B.z, A.nx, A.nz, B.nx, B.nz, p[5] + 0.1, p[5] + 13, q[5] + 0.1, q[5] + 13, 0, S[oi]]);
        } else {                                                    // ---- a lawn's end: a bank of rocks, 2.6 m pieces, every corner moved a little
            const l = Math.sqrt((B.x - A.x) ** 2 + (B.z - A.z) ** 2), n = Math.max(1, Math.ceil(l / 2.6)), R = [];
            for (let i = 0; i <= n; i++) {
                const f = i / n, x = A.x + (B.x - A.x) * f, z = A.z + (B.z - A.z) * f, y = A.y + (B.y - A.y) * f; let nx = A.nx + (B.nx - A.nx) * f, nz = A.nz + (B.nz - A.nz) * f; const m = Math.sqrt(nx * nx + nz * nz) || 1; nx /= m; nz /= m;
                const D = (y - sea + 1.2) * 0.95 + 1, h = (k) => hash(Math.round(x * 10), Math.round(z * 10), k), d1 = D * (0.28 + 0.2 * h(1)), d2 = D * (0.62 + 0.2 * h(2)), j = (h(3) - 0.5) * 1.3;
                R.push([[x, y, z], [x + nx * d1 - nz * j, sea - 1.2 + (y - sea + 1.2) * (0.62 + 0.22 * h(4)), z + nz * d1 + nx * j], [x + nx * d2 + nz * j, sea - 1.2 + (y - sea + 1.2) * (0.3 + 0.26 * h(5)), z + nz * d2 - nx * j], [x + nx * D, sea - 1.2, z + nz * D]]);
            }
            for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
                const a = R[i], b = R[i + 1], c = 0.72 + 0.4 * hash(Math.round(a[k][0] * 7), Math.round(a[k][2] * 7), 9), e = 0.72 + 0.4 * hash(Math.round(b[k + 1][0] * 7), Math.round(b[k + 1][2] * 7), 11);
                tri(rp, rc, a[k], b[k], b[k + 1], c, c, c); tri(rp, rc, a[k], b[k + 1], a[k + 1], e, e, e);
            }
            const dA = (A.y - sea) * 0.95 * 0.75 + 0.6, dB = (B.y - sea) * 0.95 * 0.75 + 0.6;
            foam.push([A.x, A.z, B.x, B.z, A.nx, A.nz, B.nx, B.nz, dA, dA + 2.4, dB, dB + 2.4, 1, S[oi]]);
        }
    }
    const mesh = [], add = (kind, P, C) => { if (!P.length) return; const n = P.length / 3, idx = new Uint16Array(n); for (let i = 0; i < n; i++) idx[i] = i; mesh.push({ kind, pos: new Float32Array(P), idx, code: new Float32Array(C) }); };
    add(9, sp, sc); add(10, rp, rc);
    // an old sea wall where the beach now runs on into the water is gone (five places along it, most of them at a slope's edge)
    const sl = out.filter(e => !V[e[0]].k).map(e => [V[e[0]], V[e[1]]]);
    const gone = (w) => {
        let n = 0;
        for (let i = 0; i < 5; i++) {
            const f = (i + 0.5) / 5, x = w[0] + (w[3] - w[0]) * f, z = w[2] + (w[5] - w[2]) * f;
            for (const [A, B] of sl) { const dx = B.x - A.x, dz = B.z - A.z, t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1))), ex = A.x + dx * t - x, ez = A.z + dz * t - z; if (ex * ex + ez * ez < 0.3) { n++; break; } }
        }
        return n > 2;
    };
    return { mesh, foam, gone: sl.length ? gone : null };
}
// where one piece of ground ends above the next one (a lawn over a pavement, a promenade over the beach) nothing closed the step: one looked in
// under the pavement, down to the sea. The missing upright faces of one 64 m chunk: [ax, ay, az, bx, by, bz, foot at a, foot at b, kind] ... (the kerbs of the
// streets have theirs). tris: [mesh, first index] ... as the chunk's list has them
export function risersOf(ground, tris, gAt, terAt, cx, cz, half, sea) {
    const out = []; let E = null, ids = null, m = -1, P = null, I = null, kind = 0;
    const id = (v) => { const k = Math.round((P[v * 3] - cx) * 100) * 65536 + Math.round((P[v * 3 + 2] - cz) * 100); let n = ids.get(k); if (n === undefined) ids.set(k, n = v); return n; };
    const close = () => {
        if (!E) return;
        for (const e of E.values()) {
            if (e[3] > 1) continue;
            const a = e[0] * 3, b = e[1] * 3, c = e[2] * 3, ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)); if (l < 0.05) continue;
            if (Math.abs(ax - cx) > half - 0.1 && Math.abs(bx - cx) > half - 0.1 || Math.abs(az - cz) > half - 0.1 && Math.abs(bz - cz) > half - 0.1) continue;
            let nx = (bz - az) / l, nz = -(bx - ax) / l, s = 1; if (nx * (P[c] - ax) + nz * (P[c + 2] - az) > 0) { nx = -nx; nz = -nz; s = -1; }
            const mx = (ax + bx) / 2 + nx * 0.06, mz = (az + bz) / 2 + nz * 0.06, ya = P[a + 1], yb = P[b + 1], my = (ya + yb) / 2, h = gAt(mx, mz); let fa, fb;
            if (h === null) { const y = terAt(mx, mz); if (!(y > sea + 8)) continue; fa = Math.min(y, ya) - 0.7; fb = Math.min(y, yb) - 0.7; }      // (open earth beyond: world.js fillHoles; the sea has its wall)
            else {
                const pl = open(kind) || open(gAt.kind) || kind === 14 || gAt.kind === 14, st = pl ? 0.008 : STEP;           // (step 8: on a square's open paving and a harbour's yard the small steps show too)
                if ((kind === 1 || open(kind)) && my - h < 0.35 && (gAt.kind === 0 || gAt.kind === 11)) continue;                             // a street's kerb: there already
                const q1 = gAt(ax + (bx - ax) * 0.04 + nx * 0.06, az + (bz - az) * 0.04 + nz * 0.06), q2 = gAt(ax + (bx - ax) * 0.96 + nx * 0.06, az + (bz - az) * 0.96 + nz * 0.06);
                const h1 = q1 === null ? ya + h - my : q1, h2 = q2 === null ? yb + h - my : q2;
                if (my - h < st && ya - h1 < st && yb - h2 < st) continue;
                const dip = Math.max(0, (Math.min(h1, ya) + Math.min(h2, yb)) / 2 - h) + 0.08; fa = Math.min(h1, ya) - dip; fb = Math.min(h2, yb) - dip;
            }
            if (s > 0) out.push(ax, ya, az, bx, yb, bz, fa, fb, kind); else out.push(bx, yb, bz, ax, ya, az, fb, fa, kind);
        }
    };
    for (let q = 0; q < tris.length; q += 2) {
        if (tris[q] !== m) { close(); m = tris[q]; const g = ground[m]; P = g.pos; I = g.idx; kind = g.kind; E = kind === 0 || (kind > 8 && kind !== 12 && kind !== 14) ? null : new Map(); ids = new Map(); }
        if (!E) continue;
        const i = tris[q + 1], t0 = id(I[i]), t1 = id(I[i + 1]), t2 = id(I[i + 2]);
        for (let e = 0; e < 3; e++) { const a = e === 0 ? t0 : e === 1 ? t1 : t2, b = e === 0 ? t1 : e === 1 ? t2 : t0; if (a === b) continue; const k = a < b ? a * 65536 + b : b * 65536 + a, w = E.get(k); if (w) w[3]++; else E.set(k, [a, b, e === 0 ? t2 : e === 1 ? t0 : t1, 1]); }
    }
    close();
    return out;
}
// foam on the water: a strip from d0 to d1 m out of the edge a -> b (uv.x metres along; uv.y 0 .. 1)
export function foamStrip(b, f, sea, K) {
    const y = sea + 0.035, s0 = f[13] || 0, l = f[14] || Math.sqrt((f[2] - f[0]) ** 2 + (f[3] - f[1]) ** 2), z = f[12] ? 1 : 0;
    const v = (x, w, nx, nz, d, u, t) => b.v(x + nx * d, y, w + nz * d, 0, 1, 0, u, t, 236, 240, 240, 250, 0, K.cut, z, 4);
    const i0 = v(f[0], f[1], f[4], f[5], f[8], s0, 0), i1 = v(f[2], f[3], f[6], f[7], f[10], s0 + l, 0), i2 = v(f[2], f[3], f[6], f[7], f[11], s0 + l, 1), i3 = v(f[0], f[1], f[4], f[5], f[9], s0, 1);
    b.quad(i0, i1, i2, i3);
}
