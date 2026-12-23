// (0.82.0) Where the boats of the marina lie: node tools/marina-boats.mjs [city folder] -> src/world/places/marina-boats.js
// Along both sides of every pontoon of 25 m or more (OpenStreetMap's piers) a boat in every berth that is free: clear of the pontoons' fingers, of the quays, of
// each other and of the place his own boat comes to (src/sim/boat.js). Run it again when the marina's ground changes (tools/lib/real-seafront.mjs).
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { toXY, ORIGIN } from './lib/city-common.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), CITY = process.argv[2] || path.join(ROOT, 'assets/city'), BOX = [560, -780, 1420, 60], ST = 0.25;
const BOAT_L = [11, 10.5, 6.4, 12.5], BOAT_W = [3.4, 3.5, 2.3, 7], KEEP = [[873.7, -294.4, 15]];
const NX = Math.ceil((BOX[2] - BOX[0]) / ST), NZ = Math.ceil((BOX[3] - BOX[1]) / ST), G = new Uint8Array(NX * NZ);      // 1 = something is there
const fill = (a, b, c) => { const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - BOX[0]) / ST)), x1 = Math.min(NX - 1, Math.ceil((Math.max(a[0], b[0], c[0]) - BOX[0]) / ST)), z0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - BOX[1]) / ST)), z1 = Math.min(NZ - 1, Math.ceil((Math.max(a[1], b[1], c[1]) - BOX[1]) / ST));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = BOX[0] + (i + 0.5) * ST, z = BOX[1] + (j + 0.5) * ST, s = (p, q) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]), u = s(a, b), v = s(b, c), w = s(c, a); if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) G[j * NX + i] = 1; } };
const I = JSON.parse(fs.readFileSync(path.join(CITY, 'index.json')));
for (const [ti, tj] of I.tiles) {
    const b = zlib.gunzipSync(fs.readFileSync(path.join(CITY, 't', ti + '_' + tj + '.bin'))); let k = 8; const cx = b.readFloatLE(k), cz = b.readFloatLE(k + 4); k += 8; if (cx + 130 < BOX[0] || cx - 130 > BOX[2] || cz + 130 < BOX[1] || cz - 130 > BOX[3]) continue;
    for (let n = b.readUInt8(k++); n > 0; n--) { const kind = b.readUInt8(k++), nv = b.readUInt32LE(k), ni = b.readUInt32LE(k + 4); k += 8; const v = []; for (let i = 0; i < nv; i++, k += 6) v.push([cx + b.readInt16LE(k) / 100, cz + b.readInt16LE(k + 4) / 100]); const t = []; for (let i = 0; i < ni; i++, k += 2) t.push(b.readUInt16LE(k)); void kind; for (let i = 0; i < ni; i += 3) fill(v[t[i]], v[t[i + 1]], v[t[i + 2]]); }
}
const E = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/osm/extra.json'))), piers = [];
for (const k in E) if (Array.isArray(E[k])) for (const w of E[k]) { const g = w.g || w.q || w.p; if (!g || !/pier/i.test(JSON.stringify(w).slice(0, 200))) continue; const q = []; if (typeof g[0] === 'number') for (let i = 0; i < g.length; i += 2) q.push(toXY(g[i], g[i + 1])); else for (const c of g) q.push(toXY(c[0], c[1])); // (the mapped lines bend a little every few metres: straight runs of 25 m and more, cut where they really turn)
    for (let i = 0; i < q.length - 1;) { let j = i + 1; const at = (u, v) => Math.atan2(q[v][1] - q[u][1], q[v][0] - q[u][0]); let h = at(i, j); while (j < q.length - 1) { const t = at(j, j + 1) - h; if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.4) break; j++; h = at(i, j); } piers.push([q[i][0] - ORIGIN[0], q[i][1] - ORIGIN[1], q[j][0] - ORIGIN[0], q[j][1] - ORIGIN[1]]); i = j; } }
let sd = 8201; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
// is the boat's place free (its rectangle and a little round it)?
const free = (x, z, tx, tz, l, w, put) => { const M = put ? 0 : 0.3; for (let a = -l / 2 - M; a <= l / 2 + M; a += ST * 0.8) for (let c = -w / 2 - M; c <= w / 2 + M; c += ST * 0.8) { const i = Math.floor((x + tx * a - tz * c - BOX[0]) / ST), j = Math.floor((z + tz * a + tx * c - BOX[1]) / ST); if (i < 0 || j < 0 || i >= NX || j >= NZ) return false; if (put) G[j * NX + i] = 1; else if (G[j * NX + i]) return false; } return true; };
const out = [], seen = [0, 0, 0, 0];
for (const [ax, az, bx, bz] of piers) {
    const w = Math.hypot(bx - ax, bz - az); if (w < 25 || Math.min(ax, bx) < BOX[0] + 15 || Math.max(ax, bx) > BOX[2] - 15 || Math.min(az, bz) < BOX[1] + 15 || Math.max(az, bz) > BOX[3] - 15) continue; const tx = (bx - ax) / w, tz = (bz - az) / w, big = Math.min(1, Math.max(0, ((ax + bx) / 2 - 740) / 330));          // (the bigger boats lie further out)
    for (const s of [-1, 1]) for (let a = 1; a < w - 1;) {
        const r = R(), kind = r < 0.03 + 0.05 * big && (a > w - 9 || a < 9) ? 3 : r < 0.2 + 0.35 * big ? 0 : r < 0.42 + 0.4 * big ? 1 : 2, L = BOAT_L[kind], W = BOAT_W[kind], d = s * (1.15 + L / 2 + 0.35), x = ax + tx * (a + W / 2) - tz * d, z = az + tz * (a + W / 2) + tx * d;
        let ux = -tz * s, uz = tx * s; if (R() < 0.45) { ux = -ux; uz = -uz; }
        if (KEEP.some(k => Math.hypot(x - k[0], z - k[1]) < k[2]) || !free(x, z, ux, uz, L, W)) { a += 0.4; continue; } if (R() < 0.16) { a += W + 0.8; continue; }           // (an empty berth now and then)
        free(x, z, ux, uz, L, W, true); out.push([Math.round(x * 10), Math.round(z * 10), Math.round((Math.atan2(uz, ux) + (R() - 0.5) * 0.05) * 100), kind, R() * 900 | 0]); seen[kind]++; a += W + 0.5 + R() * 0.5;
    }
}
fs.writeFileSync(path.join(ROOT, 'src/world/places/marina-boats.js'), '// made by tools/marina-boats.mjs: x, z (0.1 m), the way the bow looks (0.01 rad), kind, seed of every moored boat\nexport const BOATS = [' + out.map(q => q.join(',')).join(', ') + '];\nexport const BOATS_N = 5;\n');
console.log(out.length, 'boats:', seen.join(' '), '(sailing, motor yachts, small, catamarans)');
