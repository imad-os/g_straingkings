// (step 8 of docs/XBOX_TV_PLAN.md, group 5) The rows of covered stalls of Souk Casabarata and round Souk Bni Makada, read by the builder (tools/lib/real-east.mjs: each row is a solid house
// of one floor) and by the game (suburbs.js: the sheets stretched over the lanes between them). Areas: polygon, the way the rows run, metres kept off the edge.
const AREAS = [
    [[[-1090, 1700], [-1016, 1675], [-986, 1727], [-982, 1770], [-922, 1908], [-903, 1926], [-878, 1964], [-868, 1998], [-931, 1989], [-978, 2001], [-1028, 1876], [-1071, 1752]], [0.342, 0.94], 7],
    [[[-1005, 1672], [-872, 1638], [-843, 1697], [-974, 1748], [-984, 1717]], [0.932, -0.362], 6.5],
    [[[-970, 1759], [-943, 1753], [-883, 1889], [-906, 1904]], [0.405, 0.914], 6.5],
    [[[-934, 1748], [-862, 1718], [-815, 1846], [-806, 1884], [-872, 1884]], [0.4, 0.917], 7]
];
export const DEEP = 5.2, GAP = 4.4, LONG = 25, CROSS = 3.6;
const pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const off = (q, x, z) => { let d = 1e9; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const ux = q[j][0] - q[i][0], uz = q[j][1] - q[i][1], t = Math.max(0, Math.min(1, ((x - q[i][0]) * ux + (z - q[i][1]) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(q[i][0] + ux * t - x, q[i][1] + uz * t - z)); } return d; };
// [x, z, ux, uz, long]: the middle of a row's start, the way it runs, its length; ROWS[k + 1] beside ROWS[k] where `next` says so
const inPark = (x, z) => { const a = (x + 1059) * 0.94 - (z - 1771.8) * 0.342, b = (x + 1059) * 0.342 + (z - 1771.8) * 0.94; return a > -20 && a < 10.5 && Math.abs(b) < 13.5; };      // (the market's car park, src/world/parkings.js pk_casabarata, and its way in)
export const ROWS = [];
for (const [q, [ux, uz], in0] of AREAS) {
    const vx = -uz, vz = ux; let s0 = 1e9, s1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of q) { const s = x * ux + z * uz, v = x * vx + z * vz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    for (let v = v0 + in0 + DEEP / 2; v < v1 - in0; v += DEEP + GAP) {
        const ok = s => [-1, 1].every(k => { const x = s * ux + (v + k * DEEP / 2) * vx, z = s * uz + (v + k * DEEP / 2) * vz; return pip(q, x, z) && off(q, x, z) > in0 - 2 && !inPark(x, z); });
        for (let a = s0; a < s1;) { while (a < s1 && !ok(a)) a += 1; let e = a; while (e < s1 && ok(e) && e - a < LONG) e += 1; e -= 1; if (e - a >= 6) ROWS.push([Math.round((a * ux + v * vx) * 10) / 10, Math.round((a * uz + v * vz) * 10) / 10, ux, uz, e - a]); a = Math.max(e, a) + CROSS; }
    }
}
export const rowPts = ([x, z, ux, uz, l]) => { const h = DEEP / 2, X = -uz * h, Z = ux * h; return [[x - X, z - Z], [x + ux * l - X, z + uz * l - Z], [x + ux * l + X, z + uz * l + Z], [x + X, z + Z]]; };
