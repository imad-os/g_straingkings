// (0.85.0) The traffic's street network, worked out once when a city is loaded (no DOM, no WebGL: tests/lead-on.mjs runs it in node).
//  - cutAtJoins: a busy small street (world.js `busy`) that runs into the MIDDLE of a bigger one: that one is cut there, so that the traffic,
//    which goes from street end to street end, can turn. Rue Portugal's lanes meet Avenue Mohammed VI so: no car could ever leave it.
//  - leadOn: per street and end, can a car that leaves it there go on for ever? `exits` in world.js looked one street ahead: a street whose only
//    way on is a street that ends against a one-way let a car in and held it, and the queue behind it.
const isCar = (r) => (r.cls <= 4 || r.busy) && !r.lane && !r.steps && r.p.length >= 6;
const JOIN = 3.5;                                        // how near an end lies to the other street's centre line to be its junction (m)

function bounds(r) {
    r.x0 = r.z0 = 1e9; r.x1 = r.z1 = -1e9;
    for (let k = 0; k < r.p.length; k += 3) { r.x0 = Math.min(r.x0, r.p[k]); r.x1 = Math.max(r.x1, r.p[k]); r.z0 = Math.min(r.z0, r.p[k + 2]); r.z1 = Math.max(r.z1, r.p[k + 2]); }
}
// street r cut at segment k (from point k to k + 1), part t of it: r keeps its first piece and its number, the rest is a street of its own at the
// end of the list. `cut`: bit 1 = its start, bit 2 = its end is such a cut (no zebra there); `tail` = where its old far end went (signals.js)
function cutRoad(roads, r, k, t) {
    const p = r.p, n = p.length / 3, m = [0, 1, 2].map(c => p[k * 3 + c] + (p[k * 3 + 3 + c] - p[k * 3 + c]) * t);
    const a = new Float32Array((k + 2) * 3), b = new Float32Array((n - k) * 3);
    a.set(p.subarray(0, (k + 1) * 3)); a.set(m, (k + 1) * 3); b.set(m, 0); b.set(p.subarray((k + 1) * 3), 3);
    const q = Object.assign({}, r, { p: b, idx: roads.length, tail: null, cut: (r.cut & 2) | 1 });
    r.p = a; r.cut = (r.cut & 1) | 2; r.tail = q; bounds(r); bounds(q); roads.push(q); return q;
}
export function cutAtJoins(roads) {
    const E = [], cars = roads.filter(isCar); let n = 0;                             // the busy streets' ends as the map has them, before anything is cut
    for (const r of cars) if (r.busy) E.push(r, r.p[0], r.p[2], r, r.p[r.p.length - 3], r.p[r.p.length - 1]);
    for (let i = 0; i < E.length; i += 3) {
        const s = E[i], x = E[i + 1], z = E[i + 2]; let best = null, bk = 0, bt = 0, bd = JOIN * JOIN, meets = false;
        for (let j = 0; j < cars.length && !meets; j++) {
            const r = cars[j]; if (r.x0 > x + 4 || r.x1 < x - 4 || r.z0 > z + 4 || r.z1 < z - 4 || r === s || r === s.tail) continue;
            const p = r.p, m = p.length - 3;
            if ((p[0] - x) ** 2 + (p[2] - z) ** 2 < 16 || (p[m] - x) ** 2 + (p[m + 2] - z) ** 2 < 16) { meets = true; break; }     // another street's end: joined already (connect)
            for (let k = 0; k < m; k += 3) {
                const ax = p[k], az = p[k + 2], dx = p[k + 3] - ax, dz = p[k + 5] - az, l2 = dx * dx + dz * dz; if (l2 < 1e-6) continue;
                const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
                if (d < bd) { bd = d; best = r; bk = k / 3; bt = t; }
            }
        }
        if (meets || !best) continue;
        // (a point almost on one of the street's own: moved off it a little, or a piece would have a side of no length)
        const o = bk * 3, l = Math.hypot(best.p[o + 3] - best.p[o], best.p[o + 5] - best.p[o + 2]), m = Math.min(0.4, 0.1 / l); bt = Math.max(m, Math.min(1 - m, bt));
        cars.push(cutRoad(roads, best, bk, bt)); n++;
    }
    return n;
}
// every street of the traffic: its length, and the streets that meet at each of its ends: conn[end] = [street, its end, ...]
export function connect(drive) {
    for (const r of drive) {
        let l = 0; for (let i = 3; i < r.p.length; i += 3) l += Math.sqrt((r.p[i] - r.p[i - 3]) * (r.p[i] - r.p[i - 3]) + (r.p[i + 2] - r.p[i - 1]) * (r.p[i + 2] - r.p[i - 1]));
        r.len = l; r.conn = [[], []];
    }
    // the junctions: road ends within 4 m of each other (6 m cells)
    const ends = new Map(), key = (x, z) => Math.floor(x / 6) * 100000 + Math.floor(z / 6);
    for (const r of drive) for (let e = 0; e < 2; e++) {
        const k = e ? r.p.length - 3 : 0, x = r.p[k], z = r.p[k + 2];
        const kk = key(x, z); let l = ends.get(kk); if (!l) ends.set(kk, l = []); l.push(r, e, x, z);
    }
    for (const r of drive) for (let e = 0; e < 2; e++) {
        const k = e ? r.p.length - 3 : 0, x = r.p[k], z = r.p[k + 2], ci = Math.floor(x / 6), cj = Math.floor(z / 6);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
            const l = ends.get((ci + a) * 100000 + cj + b); if (!l) continue;
            for (let q = 0; q < l.length; q += 4) if (l[q] !== r && (l[q + 2] - x) ** 2 + (l[q + 3] - z) ** 2 < 16) r.conn[e].push(l[q], l[q + 1]);
        }
    }
}
// `drive` = the traffic's streets with `conn`: sets r.on, bit e = a car leaving r at its end e finds a way on, and from there another, for ever.
// The turns are chooseNext's (world.js): never against a one-way, never back on itself (more than ~125 degrees; on or off a ring ~160).
// Every way out of an end is counted once; an end with none left is shut, and takes one from each end that led to it
export function leadOn(drive) {
    const n = drive.length * 2, left = new Int32Array(n), dx = new Float32Array(n), dz = new Float32Array(n), from = [], to = [], shut = [];
    for (let i = 0; i < drive.length; i++) {
        const r = drive[i], p = r.p, m = p.length; r.at = i; r.on = 3;
        for (let e = 0; e < 2; e++) {                    // the way a car goes there, leaving the street
            const a = e ? m - 6 : 3, b = e ? m - 3 : 0, x = p[b] - p[a], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + z * z) || 1; dx[i * 2 + e] = x / l; dz[i * 2 + e] = z / l;
        }
    }
    for (let i = 0; i < n; i++) {
        const r = drive[i >> 1], e = i & 1, c = r.conn[e];
        for (let k = 0; k < c.length; k += 2) {
            const q = c[k], f = c[k + 1], j = q.at * 2 + f; if (q === r || (f === 1 && q.one) || !q.len) continue;
            if (-(dx[i] * dx[j] + dz[i] * dz[j]) < (q.ra !== r.ra ? -0.95 : -0.57)) continue;
            if (q.len < 12) {                            // so short that both its ends touch the junction: only in from its nearer end
                const o = e ? r.p.length - 3 : 0, x = r.p[o], z = r.p[o + 2], u = f ? q.p.length - 3 : 0, v = f ? 0 : q.p.length - 3;
                if ((q.p[v] - x) ** 2 + (q.p[v + 2] - z) ** 2 < (q.p[u] - x) ** 2 + (q.p[u + 2] - z) ** 2) continue;
            }
            left[i]++; from.push(i); to.push(j ^ 1);     // (in at its end f, out at the other)
        }
        if (!left[i]) shut.push(i);
    }
    // who leads to each end: a list per end, in one array
    const at = new Int32Array(n + 1), who = new Int32Array(to.length); for (const j of to) at[j + 1]++; for (let i = 0; i < n; i++) at[i + 1] += at[i];
    const put = at.slice(); for (let k = 0; k < to.length; k++) who[put[to[k]]++] = from[k];
    for (let k = 0; k < shut.length; k++) {
        const j = shut[k]; drive[j >> 1].on &= ~(1 << (j & 1));
        for (let a = at[j]; a < at[j + 1]; a++) if (--left[who[a]] === 0) shut.push(who[a]);
    }
    return shut.length;
}
