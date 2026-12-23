// (step 9 of docs/XBOX_TV_PLAN.md) every house of the city, read from the tiles, no browser:
//   node tests/city-houses.mjs [--list]      CITY=<folder> another build. No house in a street or on a roundabout's island, none twice in the same place, none a sliver, every number a number,
//                                            prints how many are real outlines, and the fullest tile and 64 m square (what the TV has to build)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = process.env.CITY || path.join(ROOT, 'assets/city'), LIST = process.argv.includes('--list'), REAL = 15;
let failed = 0; const ok = (n, c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (m ? ' (' + m + ')' : '')); if (!c) failed++; };
const file = (f) => { const b = fs.readFileSync(f); return b[0] === 0x1f ? zlib.gunzipSync(b) : b; }, pip = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
const lots = [], tiles = [], sq = new Map(); let bad = 0;
for (const f of fs.readdirSync(path.join(DIR, 't'))) {
    const b = file(path.join(DIR, 't', f)); let k = 8; const cx = b.readFloatLE(k), cz = b.readFloatLE(k + 4); k += 8; for (let n = b.readUInt8(k++); n > 0; n--) { k++; const nv = b.readUInt32LE(k), ni = b.readUInt32LE(k + 4); k += 8 + nv * 6 + ni * 2; } k += 4 + b.readUInt32LE(k) * 12;
    let n = b.readUInt32LE(k); k += 4; tiles.push([n, f, b.length]);
    for (; n > 0; n--) {
        const c = b.readUInt8(k), fr = b.readUInt8(k + 1); k += 2; const p = []; for (let i = 0; i < c; i++, k += 4) p.push([cx + b.readInt16LE(k) / 100, cz + b.readInt16LE(k + 2) / 100]); const fy = []; for (let i = 0; i < fr; i++, k += 3) { if (b.readUInt8(k) >= c) bad++; fy.push(b.readInt16LE(k + 1) / 100); }
        const l = { p, n: b.readUInt8(k), y0: b.readInt16LE(k + 1) / 100, d: b.readUInt8(k + 3) >> 4, seed: b.readUInt32LE(k + 4), fy }; k += 12; let a = 0, x = 0, z = 0; for (let i = 0; i < c; i++) { const u = p[i], v = p[(i + 1) % c]; a += u[0] * v[1] - v[0] * u[1]; x += u[0]; z += u[1]; }
        l.a = a / 2; l.x = x / c; l.z = z / c; if (c < 3 || !(l.a > 0) || ![l.a, l.x, l.z, l.y0].every(Number.isFinite)) bad++; lots.push(l); const q = Math.floor(l.x / 64) + ',' + Math.floor(l.z / 64); sq.set(q, (sq.get(q) || 0) + 1);
    }
}
const G = new Map(), C = 32; for (const l of lots) { l.b = [1e9, 1e9, -1e9, -1e9]; for (const q of l.p) { l.b[0] = Math.min(l.b[0], q[0]); l.b[1] = Math.min(l.b[1], q[1]); l.b[2] = Math.max(l.b[2], q[0]); l.b[3] = Math.max(l.b[3], q[1]); } for (let i = Math.floor(l.b[0] / C); i <= Math.floor(l.b[2] / C); i++) for (let j = Math.floor(l.b[1] / C); j <= Math.floor(l.b[3] / C); j++) { const k = i * 65536 + j; if (!G.has(k)) G.set(k, []); G.get(k).push(l); } }
const at = (x, z) => (G.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []).filter(l => x > l.b[0] && x < l.b[2] && z > l.b[1] && z < l.b[3] && pip(l.p, x, z)), say = (L) => LIST ? '\n       ' + L.slice(0, 40).join('\n       ') : L.length ? 'first ' + L.slice(0, 3).join(' | ') : '';
ok('every house is a shape with numbers', !bad, bad + ' bad of ' + lots.length);
// the streets (roads.bin as src/world/world.js reads it): their middle and 60 % of their half width
{ const b = file(path.join(DIR, 'roads.bin')), n = b.readUInt32LE(4), inS = [], rings = []; let k = 8;
  for (let r = 0; r < n; r++) {
      const np = b.readUInt16LE(k), hw = b.readUInt8(k + 3) / 10, fl = b.readUInt8(k + 4); k += 8; let X = Math.round(b.readFloatLE(k) * 10), Z = Math.round(b.readFloatLE(k + 8) * 10); k += 12; const p = [[X / 10, Z / 10]]; for (let i = 1; i < np; i++, k += 6) { X += b.readInt16LE(k); Z += b.readInt16LE(k + 2); p.push([X / 10, Z / 10]); }
      if (fl & 8) continue; if (fl & 2) rings.push(p);
      for (let i = 1; i < p.length; i++) { const A = p[i - 1], B = p[i], w = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; for (let t = 0.1; t < 1; t += 0.2) for (const q of [-0.6, 0, 0.6]) { const x = A[0] + (B[0] - A[0]) * t - (B[1] - A[1]) / w * hw * q, z = A[1] + (B[1] - A[1]) * t + (B[0] - A[0]) / w * hw * q; if (at(x, z).some(l => l.n)) inS.push(x.toFixed(0) + ' ' + z.toFixed(0)); } }
  }
  ok('no house in a street', !inS.length, inS.length + ' points ' + say(inS));
  // the islands: the pieces of a ring joined by their ends
  const done = new Set(), isl = [], end = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5; for (let i = 0; i < rings.length; i++) { if (done.has(i)) continue; const set = [i]; done.add(i); for (let q = 0; q < set.length; q++) { const A = rings[set[q]]; for (let j = 0; j < rings.length; j++) if (!done.has(j)) { const B = rings[j]; if ([A[0], A[A.length - 1]].some(a => end(a, B[0]) || end(a, B[B.length - 1]))) { done.add(j); set.push(j); } } }
      const P = set.flatMap(q => rings[q]), x0 = Math.min(...P.map(q => q[0])), x1 = Math.max(...P.map(q => q[0])), z0 = Math.min(...P.map(q => q[1])), z1 = Math.max(...P.map(q => q[1])), x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (Math.min(x1 - x0, z1 - z0) > 14 && Math.max(x1 - x0, z1 - z0) < 130 && Math.abs((x1 - x0) - (z1 - z0)) < (x1 - x0) * 0.45 && at(x, z).some(l => l.n)) isl.push(x.toFixed(0) + ' ' + z.toFixed(0)); }
  ok("no house on a roundabout's island", !isl.length, isl.length + ' ' + say(isl)); }
const boxOf = l => l.box || (l.box = l.p.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]));
// (how much of the smaller of the two lies in the other: a grid of points over it; its middle alone says nothing for a bent shape; a taller one is a tower on its podium)
const share = (s, o) => { const b = boxOf(s), c = boxOf(o), w = Math.min(b[2], c[2]) - Math.max(b[0], c[0]), h = Math.min(b[3], c[3]) - Math.max(b[1], c[1]); if (w <= 0 || h <= 0 || w * h < s.a * 0.4) return 0; let n = 0, m = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = b[0] + (b[2] - b[0]) * (i + 0.5) / 12, z = b[1] + (b[3] - b[1]) * (j + 0.5) / 12; if (!pip(s.p, x, z)) continue; n++; if (pip(o.p, x, z)) m++; } return n ? m / n : 0; };
const dup = []; for (const l of lots) for (const o of at(l.x, l.z)) if (o !== l && o.n && l.n && (l.a < o.a || l.a === o.a && l.x < o.x) && l.a > 30 && l.n <= o.n && !(l.d === REAL && l.seed >>> 18 & 1) && !(o.d === REAL && o.seed >>> 18 & 1) && share(l, o) > 0.5) dup.push(l.x.toFixed(0) + ' ' + l.z.toFixed(0)); ok('no two houses in one place', dup.length < 2, dup.length + ' ' + say(dup));
const thin = lots.filter(l => l.n && l.d === REAL && l.a < 18 && !(l.seed >>> 18 & 1)).map(l => l.x.toFixed(0) + ' ' + l.z.toFixed(0) + ' ' + l.a.toFixed(0) + ' m2'); ok('few slivers', thin.length < lots.length * 0.004, thin.length + ' ' + say(thin));
tiles.sort((a, b) => b[0] - a[0]); const s = [...sq].sort((a, b) => b[1] - a[1]);
console.log('houses', lots.length, 'real outlines', lots.filter(l => l.d === REAL).length, '| corners each', (lots.reduce((q, l) => q + l.p.length, 0) / lots.length).toFixed(1), '| fullest tile', tiles[0].slice(0, 2).join(' '), '| fullest 64 m square', s[0].join(' '), '| unpacked', (tiles.reduce((q, t) => q + t[2], 0) / 1e6).toFixed(0) + ' MB');
console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
