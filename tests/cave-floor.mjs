// (0.85.0) The Caves of Hercules as built, against the line the rock is drawn along (src/world/places/cave-line.js). node tests/cave-floor.mjs [city] (no browser; ~1 s). After every city build.
//  - the floor of both halls is there, whole, at the line's own height (up to 0.84.0 the map's coastline ran through the first hall: no floor and no solid wall beyond it, and a quay wall across it)
//  - solid rock stands along both sides of both halls, but for the doorway between them and the opening on the sea
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { CAVE, HALL, caveSide, hallSide } from '../src/world/places/cave-line.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), D = process.argv[2] || path.join(ROOT, 'assets/city'), gz = f => { const r = fs.readFileSync(f); return r[0] === 0x1f ? zlib.gunzipSync(r) : r; };
let fails = 0; const check = (name, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + ' ' + (info || '')); if (!ok) fails++; };
const X = -11530, Z = 2330, R = 50, tri = [], lots = [];
for (const f of fs.readdirSync(path.join(D, 't'))) {
    const b = gz(path.join(D, 't', f)), cx = b.readFloatLE(8), cz = b.readFloatLE(12); if (Math.abs(cx - X) > 128 + R || Math.abs(cz - Z) > 128 + R) continue; let k = 16;
    for (let n = b.readUInt8(k++); n > 0; n--) { k++; const nv = b.readUInt32LE(k), ni = b.readUInt32LE(k + 4); k += 8; const V = i => { const o = k + b.readUInt16LE(k + nv * 6 + i * 2) * 6; return [cx + b.readInt16LE(o) / 100, b.readInt16LE(o + 2) / 100, cz + b.readInt16LE(o + 4) / 100]; };
        for (let i = 0; i < ni; i += 3) { const p = [V(i), V(i + 1), V(i + 2)]; if (p.some(q => Math.abs(q[0] - X) < R + 20 && Math.abs(q[2] - Z) < R + 20)) tri.push(p); } k += nv * 6 + ni * 2; }
    k += 4 + b.readUInt32LE(k) * 12; for (let n = b.readUInt32LE(k), z = k += 4; n > 0; n--) { const c = b.readUInt8(k), fr = b.readUInt8(k + 1), p = []; k += 2; for (let i = 0; i < c; i++, k += 4) p.push([cx + b.readInt16LE(k) / 100, cz + b.readInt16LE(k + 2) / 100]); k += fr * 3 + 12; if (p.some(a => Math.abs(a[0] - X) < R && Math.abs(a[1] - Z) < R)) lots.push(p); }
}
// the highest ground at a place, or null
const at = (x, z) => { let y = null; for (const [a, b, c] of tri) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < -1e-3 || v < -1e-3 || 1 - u - v < -1e-3) continue; const h = a[1] * u + b[1] * v + c[1] * (1 - u - v); if (y === null || h > y) y = h; } return y; };
const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
const inside = (q, p) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const rock = p => Math.min(...lots.map(q => inside(q, p) ? 0 : Math.min(...q.map((a, i) => segD(p, a, q[(i + 1) % q.length])))));
const past = (L, x, z, cut) => { const B = L[L.length - 1], A = L[L.length - 2], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz); return ((x - B[0]) * dx + (z - B[1]) * dz) / l > -cut; };      // beyond the line's end (less cut metres)
const within = (L, x, z, g) => { for (let i = 0; i < L.length - 1; i++) { const A = L[i], B = L[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], r = ((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz), t = Math.max(0, Math.min(1, r)); if (i === 0 && r < 0 || i === L.length - 2 && r > 1) continue; if (Math.hypot(A[0] + dx * t - x, A[1] + dz * t - z) < A[2] + (B[2] - A[2]) * t + g) return true; } return false; };
// from = the first point of the line that is a hall (the first hall's line starts with steps); its last 3 m are the opening on the sea
for (const [name, L, side, other, from, open] of [['first hall', CAVE, caveSide, HALL, 2, 3], ['second hall', HALL, hallSide, CAVE, 0, 0]]) {
    const hole = [], bare = []; let n = 0, m = 0;
    for (let i = from; i < L.length - 1; i++) {
        const A = L[i], B = L[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, end = i === L.length - 2 ? l - open : l;
        for (let s = 0.2; s < end; s += 0.5) { const t = s / l, w = A[2] + (B[2] - A[2]) * t, y = A[3] + (B[3] - A[3]) * t;
            for (let o = -w + 0.3; o <= w - 0.3; o += 0.45) { const x = A[0] + dx * s - dz * o, z = A[1] + dz * s + dx * o, g = at(x, z); n++; if (g === null || Math.abs(g - y) > 1) hole.push(x.toFixed(1) + ',' + z.toFixed(1) + (g === null ? ' nothing' : ' ' + (g - y).toFixed(1) + ' m')); }
            for (const k of [-1, 1]) { const a = side(i, k, 0.5), b = side(i + 1, k, 0.5), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (within(other, p[0], p[1], 1)) continue; m++; const d = rock(p); if (d > 0.6) bare.push(p.map(v => v.toFixed(1)).join(',')); } }
    }
    check(name + ': the floor is whole', !hole.length, n - hole.length + ' of ' + n + ' places ' + hole.slice(0, 5).join(' | ')); check(name + ': solid rock on both sides', !bare.length, m - bare.length + ' of ' + m + ' places ' + bare.slice(0, 6).join(' | '));
}
// nobody on the terrace over them can fall in: wherever the ground lies as low as a hall's floor outside the halls, a solid wall is nearer than he can come to one (he is 0.3 m round)
const slot = []; let m = 0; for (let x = -11556; x < -11496; x += 0.3) for (let z = 2325; z < 2354; z += 0.3) { if (within(CAVE, x, z, 0) || within(HALL, x, z, 0) && !past(HALL, x, z, 0.45)) continue;      // (its last 45 cm lie behind its end wall)
        const g = at(x, z); if (g === null || g > -48) continue; m++; if (rock([x, z]) > 0.25) slot.push(x.toFixed(1) + ',' + z.toFixed(1)); }
check('no way to fall in from the terrace', !slot.length, m + ' low places outside the halls ' + slot.slice(0, 8).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
