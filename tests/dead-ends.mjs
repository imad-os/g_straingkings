// Street ends from which a car can go nowhere although another junction lies within 20 m: the map's gaps, closed by tools/lib/links.mjs (a car stands there and the queue behind it).
// node tests/dead-ends.mjs [city] (no browser, ~1 s). A few stay: slip roads whose only way on would be a turn no car can take.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const D = process.argv[2] || path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'assets/city'), raw = fs.readFileSync(D + '/roads.bin'), b = raw[0] === 0x1f ? zlib.gunzipSync(raw) : raw, n = b.readUInt32LE(4), R = [];
let k = 8, all = 0;
for (let r = 0; r < n; r++) {
    const np = b.readUInt16LE(k), cls = b.readUInt8(k + 2), fl = b.readUInt8(k + 4); k += 8; let x = Math.round(b.readFloatLE(k) * 10), z = Math.round(b.readFloatLE(k + 8) * 10); k += 12; const p = [[x / 10, z / 10]];
    for (let i = 1; i < np; i++, k += 6) { x += b.readInt16LE(k); z += b.readInt16LE(k + 2); p.push([x / 10, z / 10]); }
    let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (cls <= 4 && !(fl & 8)) { R.push({ one: fl & 1, p, l }); all++; }
}
const E = [], G = new Map(), C = 24, cell = v => Math.floor(v / C); R.forEach((q, i) => { E.push([i, 0, ...q.p[0]]); E.push([i, 1, ...q.p[q.p.length - 1]]); });
for (const e of E) { const c = cell(e[2]) + ',' + cell(e[3]); if (!G.has(c)) G.set(c, []); G.get(c).push(e); }
const near = (x, z, m) => { const o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const e of G.get((cell(x) + i) + ',' + (cell(z) + j)) || []) if (Math.hypot(e[2] - x, e[3] - z) < m) o.push(e); return o; };
const back = (q, e) => { const p = q.p, a = e ? p[p.length - 1] : p[0], c = e ? p[p.length - 2] : p[1], w = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / w, (c[1] - a[1]) / w]; };      // from its end back along the street
const mayTake = e => !(R[e[0]].one && e[1] === 1);
let dead = 0; const L = [];
for (const e of E) {
    const q = R[e[0]]; if (q.one && e[1] === 0 || q.l < 25) continue; const o = back(q, e[1]);
    if (near(e[2], e[3], 4).some(g => R[g[0]] !== q && mayTake(g) && back(R[g[0]], g[1])[0] * -o[0] + back(R[g[0]], g[1])[1] * -o[1] > -0.57)) continue;
    dead++; if (near(e[2], e[3], 20).some(g => Math.hypot(g[2] - e[2], g[3] - e[3]) >= 4 && R[g[0]] !== q && mayTake(g))) L.push([Math.round(e[2]), Math.round(e[3])].join(','));
}
const ok = all > 2000 && L.length <= 12; console.log((ok ? 'ok   ' : 'FAIL ') + `no street stops short of the next junction (${L.length} of ${dead} dead ends, ${all} streets for cars) ${L.slice(0, 20).join(' ')}`); console.log(ok ? 'all passed' : '1 failed'); process.exit(ok ? 0 : 1);
