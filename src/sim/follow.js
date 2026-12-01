// A street follower (the benchmark route, DESIGN.md 12): moves along the street network from a start point, and at each
// street's end goes on along the street that continues straightest (never down steps; lanes only if allowed), so the same
// start always gives the same route. Positions are read with followPos (no allocation after makeFollower).
const ENDS = new Map(), EC = 6;
let built = null;
function connect(roads) {                          // street ends within 5 m of each other (6 m cells), once
    if (built === roads) return;
    built = roads; ENDS.clear();
    for (let i = 0; i < roads.length; i++) {
        const r = roads[i], n = r.p.length / 3;
        let len = 0; for (let k = 1; k < n; k++) len += Math.hypot(r.p[k * 3] - r.p[k * 3 - 3], r.p[k * 3 + 2] - r.p[k * 3 - 1]);
        r.flen = len;
        for (let e = 0; e < 2; e++) {
            const k = e ? (n - 1) * 3 : 0, key = Math.floor(r.p[k] / EC) * 100000 + Math.floor(r.p[k + 2] / EC);
            let l = ENDS.get(key); if (!l) ENDS.set(key, l = []); l.push(i, e);
        }
    }
}
export function makeFollower(roads, lanes) { connect(roads); return { roads, lanes: !!lanes, r: 0, s: 0, dir: 1, x: 0, y: 0, z: 0, dx: 0, dz: 1, visits: null, plan: false, nr: -1, ne: 0, cr: -1, ce: 0, uturn: 0 }; }
// start on the street nearest (x, z), going the way closest to heading
export function startFollow(F, x, z, heading) {
    const R = F.roads, hx = Math.sin(heading), hz = Math.cos(heading);
    let best = 1e18;
    for (let i = 0; i < R.length; i++) {
        const r = R[i]; if (r.steps || (r.lane && !F.lanes) || x < r.x0 - 40 || x > r.x1 + 40 || z < r.z0 - 40 || z > r.z1 + 40) continue;
        const p = r.p; let acc = 0;
        for (let k = 3; k < p.length; k += 3) {
            const ax = p[k - 3], az = p[k - 1], dx = p[k] - ax, dz = p[k + 2] - az, l2 = dx * dx + dz * dz || 1e-9, l = Math.sqrt(l2);
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
            if (d < best) { best = d; F.r = i; F.s = acc + t * l; F.dir = (dx * hx + dz * hz) >= 0 ? 1 : -1; }
            acc += l;
        }
    }
    followPos(F);
}
// at a street's end: the street that continues straightest (U-turn only at a dead end)
// (0.10.9, the city bot's drive mode) F.visits (a count per street) makes it take the street driven least at each end,
// straightest among equals; F.plan keeps that choice ahead (F.nr / F.ne) so a look-ahead copy goes the same way
function next(F) {
    if (F.nr >= 0) { const bi = F.nr, be = F.ne; F.nr = -1; F.r = bi; F.dir = be === 0 ? 1 : -1; F.s = be === 0 ? 0 : F.roads[bi].flen; entered(F); return; }
    choose(F, F.r, F.dir);
    if (F.cr < 0) { const r = F.roads[F.r]; F.dir = -F.dir; F.s = F.dir > 0 ? 0 : r.flen; F.uturn++; entered(F); return; }
    const bi = F.cr, be = F.ce; F.r = bi; F.dir = be === 0 ? 1 : -1; F.s = be === 0 ? 0 : F.roads[bi].flen; entered(F);
}
function entered(F) {
    if (!F.visits) return;
    F.visits[F.r]++;
    if (F.plan) { choose(F, F.r, F.dir); F.nr = F.cr; F.ne = F.ce; }
}
// the street to take at the end of street ri going dir: into F.cr / F.ce (-1: none, a dead end)
function choose(F, ri, dir) {
    const R = F.roads, r = R[ri], n = r.p.length / 3, end = dir > 0 ? 1 : 0, k = end ? (n - 1) * 3 : 0, k2 = end ? (n - 2) * 3 : 3;
    const ex = r.p[k], ez = r.p[k + 2]; let ix = ex - r.p[k2], iz = ez - r.p[k2 + 2]; const il = Math.hypot(ix, iz) || 1; ix /= il; iz /= il;
    const ci = Math.floor(ex / EC), cj = Math.floor(ez / EC);
    let best = -1e9, bi = -1, be = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = ENDS.get((ci + a) * 100000 + cj + b); if (!l) continue;
        for (let q = 0; q < l.length; q += 2) {
            const j = l[q], e = l[q + 1], o = R[j]; if (j === ri || o.steps || (o.lane && !F.lanes) || (e === 1 && o.one)) continue;
            const m = o.p.length / 3, s0 = e ? (m - 1) * 3 : 0, s1 = e ? (m - 2) * 3 : 3;
            if ((o.p[s0] - ex) ** 2 + (o.p[s0 + 2] - ez) ** 2 > 25) continue;
            let ox = o.p[s1] - o.p[s0], oz = o.p[s1 + 2] - o.p[s0 + 2]; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
            const dot = ox * ix + oz * iz;
            if (!F.visits && dot < -2) continue;
            const sc = F.visits ? dot - 3 * Math.min(20, F.visits[j]) - (dot < -0.2 ? 2.5 : 0) : dot;   // (the bot: the least driven; no hairpin unless it must)
            if (sc > best) { best = sc; bi = j; be = e; }
        }
    }
    F.cr = bi; F.ce = be;
}
export function stepFollow(F, ds) {
    F.s += ds * F.dir;
    for (let guard = 0; guard < 8; guard++) {
        const r = F.roads[F.r];
        if (F.dir > 0 && F.s > r.flen) { const over = F.s - r.flen; next(F); F.s += over * F.dir; }
        else if (F.dir < 0 && F.s < 0) { const over = -F.s; next(F); F.s += over * F.dir; }
        else break;
    }
    followPos(F);
}
// position (centre line) and direction of travel at the follower's distance
export function followPos(F) {
    const r = F.roads[F.r], p = r.p, n = p.length / 3, s = Math.max(0, Math.min(r.flen, F.s));
    let acc = 0;
    for (let k = 1; k < n; k++) {
        const ax = p[k * 3 - 3], az = p[k * 3 - 1], dx = p[k * 3] - ax, dz = p[k * 3 + 2] - az, l = Math.hypot(dx, dz);
        if (acc + l >= s || k === n - 1) {
            const t = l > 0 ? Math.max(0, Math.min(1, (s - acc) / l)) : 0;
            F.x = ax + dx * t; F.z = az + dz * t; F.y = p[k * 3 - 2] + (p[k * 3 + 1] - p[k * 3 - 2]) * t;
            F.dx = dx / (l || 1) * F.dir; F.dz = dz / (l || 1) * F.dir;
            return;
        }
        acc += l;
    }
}
