// His own car (0.16.28, owner 2026-12-03): a photogrammetry scan of a Citroën C3 (2016) from Sketchfab, CC Attribution (credited in
// assets/LICENSES/c3-scan.txt and the game's credits), cleaned for the game:
//  - set level on its ground and centred (x across, y up from the ground, z forward; the axles at the game's +/- wb/2 - 0.05);
//  - the ground it was scanned on, the scan's stray bits (small loose pieces) and anything outside the body cut away;
//  - the wheels cut out (the game's own wheels turn in their place);
//  - everything above the waist line cut away: the scan's glass and roof are holes and smears; the game builds the cabin itself
//    (src/world/c3.js: clean glass, the roof in its colour, the pillars) on the waist line kept here;
//  - three levels of detail (30k, 15k and 6k triangles; meshoptimizer, the texture's seams kept), and the photo texture at 2048
//    and 1024 pixels.
// node tools/c3.mjs   (raw/c3/c3.gltf + c3.bin + c3.jpg, not committed) -> assets/cars/c3.bin (gzip), c3_2048.jpg, c3_1024.jpg
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url); const { MeshoptSimplifier: S } = req('meshoptimizer'); const sharp = req('sharp');
await S.ready; S.useExperimentalFeatures = true;
const RAW = 'raw/c3/', OUT = 'assets/cars/'; fs.mkdirSync(OUT, { recursive: true });
const g = JSON.parse(fs.readFileSync(RAW + 'c3.gltf')), bin = fs.readFileSync(RAW + 'c3.bin'), dv = new DataView(bin.buffer, bin.byteOffset);
const A = g.accessors, V = g.bufferViews, nv = A[0].count, st = V[A[0].bufferView].byteStride || 32;
const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) { P[i * 3 + j] = dv.getFloat32(i * st + j * 4, true); N[i * 3 + j] = dv.getFloat32(i * st + 12 + j * 4, true); }
for (let i = 0; i < nv; i++) { U[i * 2] = dv.getFloat32(i * st + 24, true); U[i * 2 + 1] = dv.getFloat32(i * st + 28, true); }
const iv = V[A[3].bufferView], I0 = new Uint16Array(bin.buffer.slice(bin.byteOffset + (iv.byteOffset || 0), bin.byteOffset + (iv.byteOffset || 0) + A[3].count * 2));
console.log('scan:', I0.length / 3, 'triangles,', nv, 'vertices');

// ---- the ground's plane (the pavement round the tyres: low, facing up), the car set level on it
let sx = 0, sz = 0, sy = 0, szz = 0, szy = 0, n = 0;
for (let i = 0; i < nv; i++) { const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 0.0 && N[i * 3 + 1] > 0.8) { sz += z; sy += y; szz += z * z; szy += z * y; n++; } }
const gb = (n * szy - sz * sy) / (n * szz - sz * sz), ga = (sy - gb * sz) / n;
console.log('ground: y =', ga.toFixed(4), '+', gb.toFixed(4), 'z (', n, 'points)');
// ---- what stays (scan coordinates, before levelling): the body below its waist line, the mirrors
const AX = [1.2, -1.35], WR = 0.37;                                  // the axles (z) found in the scan; a wheel's cut radius
const belt = (z) => z > 0.95 ? 9 : z > 0.55 ? 1.02 + (z - 0.55) * 0.05 : z < -1.5 ? 1.0 + Math.min(1, (-1.5 - z) / 0.3) * 0.07 : 1.0;   // (the waist line; the rear window starts higher)
const mirror = (x, y, z) => Math.abs(x) > 0.845 && z > 0.28 && z < 0.7 && y > 0.86 && y < 1.16;
const keep = new Uint8Array(I0.length / 3);
for (let t = 0; t < keep.length; t++) {
    let cx = 0, cy = 0, cz = 0, ymax = -9, gy = 0;
    for (let k = 0; k < 3; k++) { const i = I0[t * 3 + k]; cx += P[i * 3] / 3; cy += P[i * 3 + 1] / 3; cz += P[i * 3 + 2] / 3; ymax = Math.max(ymax, P[i * 3 + 1] - (ga + gb * P[i * 3 + 2])); }
    gy = cy - (ga + gb * cz);
    if (ymax < 0.07) continue;                                        // the ground, the tyres' bottoms
    if (cz > 1.98 || cz < -1.98) continue;                            // the ground's ends
    if (Math.abs(cx) > 0.9 && !mirror(cx, cy, cz)) continue;          // beside the body
    if ((cz < -1.7 && gy < 0.27) || (cz < -1.52 && gy < 0.21) || (cz > 1.84 && gy < 0.16) || (cz > 1.58 && gy < 0.13)) continue;   // (the bumpers' ragged undersides: the scan's ground smeared up into them)
    if (gy < 0.13 && Math.abs(cx) > 0.45 && (Math.abs(cz - AX[0]) < 0.6 || Math.abs(cz - AX[1]) < 0.6)) continue;   // (scan smears under the arches)
    let wheel = false; for (const a of AX) if (Math.abs(cx) > 0.5 && Math.hypot(cz - a, gy - 0.31) < WR) wheel = true;
    if (wheel) continue;                                              // the wheels: the game's turn here
    if (cy > belt(cz) && !mirror(cx, cy, cz)) continue;               // the cabin: built by the game
    keep[t] = 1;
}
// ---- loose pieces: connected parts of fewer than 120 triangles (scan specks) go
const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
// (the scan's vertices are split along the texture's seams: join by position first)
const pk = new Map(), pid = new Int32Array(nv);
for (let i = 0; i < nv; i++) { const k = Math.round(P[i * 3] * 2000) + ',' + Math.round(P[i * 3 + 1] * 2000) + ',' + Math.round(P[i * 3 + 2] * 2000); if (!pk.has(k)) pk.set(k, i); pid[i] = pk.get(k); }
for (let t = 0; t < keep.length; t++) if (keep[t]) { const a = find(pid[I0[t * 3]]), b = find(pid[I0[t * 3 + 1]]), c = find(pid[I0[t * 3 + 2]]); par[b] = a; par[find(c)] = a; }
const cnt = new Map(); for (let t = 0; t < keep.length; t++) if (keep[t]) { const r = find(pid[I0[t * 3]]); cnt.set(r, (cnt.get(r) || 0) + 1); }
let loose = 0; for (let t = 0; t < keep.length; t++) if (keep[t] && cnt.get(find(pid[I0[t * 3]])) < 120) { keep[t] = 0; loose++; }
const kept = []; for (let t = 0; t < keep.length; t++) if (keep[t]) kept.push(I0[t * 3], I0[t * 3 + 1], I0[t * 3 + 2]);
console.log('kept:', kept.length / 3, 'triangles (loose pieces removed:', loose + ')');
// ---- smooth normals (the scan's are lumpy: the clear coat showed every bump): face normals summed on the welded vertices, then
// averaged with their neighbours eight times (0.16.30: a black body showed every bump)
{
    const W = new Float64Array(nv * 3), nb = new Map();
    for (let q = 0; q < kept.length; q += 3) {
        const a = kept[q], b = kept[q + 1], c = kept[q + 2];
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const i of [a, b, c]) { const w = pid[i]; W[w * 3] += nx; W[w * 3 + 1] += ny; W[w * 3 + 2] += nz; }
        for (const [i, j] of [[a, b], [b, c], [c, a]]) { const pi = pid[i], pj = pid[j]; if (!nb.has(pi)) nb.set(pi, new Set()); if (!nb.has(pj)) nb.set(pj, new Set()); nb.get(pi).add(pj); nb.get(pj).add(pi); }
    }
    // (the face normals' sum must agree with the scan's own: its winding is not always the same)
    for (let i = 0; i < nv; i++) { const w = pid[i]; if (W[w * 3] * N[i * 3] + W[w * 3 + 1] * N[i * 3 + 1] + W[w * 3 + 2] * N[i * 3 + 2] < 0 && i === w) { W[w * 3] *= -1; W[w * 3 + 1] *= -1; W[w * 3 + 2] *= -1; } }
    const norm = (A) => { for (const w of nb.keys()) { const l = Math.hypot(A[w * 3], A[w * 3 + 1], A[w * 3 + 2]) || 1; A[w * 3] /= l; A[w * 3 + 1] /= l; A[w * 3 + 2] /= l; } };
    norm(W);
    for (let it = 0; it < 8; it++) {
        const T = new Float64Array(W);
        for (const [w, S] of nb) { for (const o of S) { const d = W[o * 3] * W[w * 3] + W[o * 3 + 1] * W[w * 3 + 1] + W[o * 3 + 2] * W[w * 3 + 2]; if (d > 0.5) { T[w * 3] += W[o * 3]; T[w * 3 + 1] += W[o * 3 + 1]; T[w * 3 + 2] += W[o * 3 + 2]; } } }   // (not across sharp edges)
        W.set(T); norm(W);
    }
    for (let i = 0; i < nv; i++) { const w = pid[i]; if (!nb.has(w)) continue; N[i * 3] = W[w * 3]; N[i * 3 + 1] = W[w * 3 + 1]; N[i * 3 + 2] = W[w * 3 + 2]; }
}
// ---- level, centre: y from the ground, the axles at +/- 1.275 - 0.05 (src/world/car.js STYLES.c3 wb 2.55)
const DZ = (2.55 / 2 - 0.05) - AX[0];
let x0 = 9, x1 = -9; for (const i of kept) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); }
const DX = -(x0 + x1) / 2;
for (let i = 0; i < nv; i++) { const z = P[i * 3 + 2]; P[i * 3 + 1] -= ga + gb * z; P[i * 3 + 2] = z + DZ; P[i * 3] += DX; }
console.log('moved: x', DX.toFixed(3), 'z', DZ.toFixed(3));
// ---- the levels of detail; each written with only its own vertices
const parts = [], meta = [];
for (const target of [30000, 15000, 6000]) {
    const idx = Uint32Array.from(kept);
    const [out] = target * 3 >= idx.length ? [idx] : S.simplifyWithAttributes(idx, P, 3, U, 2, [1.5, 1.5], null, target * 3, 1.0, []);
    const used = new Int32Array(nv).fill(-1); let k = 0; for (const i of out) if (used[i] < 0) used[i] = k++;
    const pos = new Float32Array(k * 3), nor = new Int8Array(k * 4), uv = new Uint16Array(k * 2), ind = new Uint16Array(out.length);
    for (let i = 0; i < nv; i++) { const j = used[i]; if (j < 0) continue;
        for (let c = 0; c < 3; c++) { pos[j * 3 + c] = P[i * 3 + c]; nor[j * 4 + c] = Math.round(Math.max(-1, Math.min(1, N[i * 3 + c])) * 127); }
        uv[j * 2] = Math.round(Math.min(1, Math.max(0, U[i * 2])) * 65535); uv[j * 2 + 1] = Math.round(Math.min(1, Math.max(0, U[i * 2 + 1])) * 65535); }
    for (let q = 0; q < out.length; q++) ind[q] = used[out[q]];
    meta.push({ nv: k, ni: ind.length }); parts.push(pos, nor, uv, ind);
    console.log('level:', ind.length / 3, 'triangles,', k, 'vertices');
}
const head = Buffer.from(JSON.stringify({ levels: meta }).padEnd(1020, ' ')), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const body = Buffer.concat([len, head, ...parts.map(a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; return Buffer.concat([b, Buffer.alloc(pad)]); })]);
fs.writeFileSync(OUT + 'c3.bin', zlib.gzipSync(body, { level: 9 }));
for (const s of [2048, 1024]) await sharp(RAW + 'c3.jpg').resize(s, s).jpeg({ quality: 86, mozjpeg: true }).toFile(OUT + 'c3_' + s + '.jpg');
for (const f of fs.readdirSync(OUT)) console.log(OUT + f, (fs.statSync(OUT + f).size / 1024).toFixed(0), 'KB');
