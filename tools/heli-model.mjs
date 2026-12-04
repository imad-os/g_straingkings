// (0.21.0, owner 2026-12-04: "add a small helicopter that can be driven by the player ... get a 3d model and audio for it")
// The player's helicopter: "Lowpoly Helicopter 3D Model" by Omkar_suryavanshi (Sketchfab, CC Attribution 4.0, credited in
// assets/LICENSES/heli-model.txt; fetched through the Objaverse set, kept in raw/heli/light.glb, not committed), made for
// the game: put in its frame (y up, z the nose, metres, the skids on the ground, the main mast at z 0), scaled to a light
// helicopter (main rotor 10.2 m), the two rotors taken apart round their hubs (they spin in the game), each material a flat
// colour in the vertices (CAR_FS parts: 1 glass, 3 dark, 14 gloss paint in the vertex colour), two levels of detail.
//   node tools/heli-model.mjs     -> assets/heli/light.bin (gzip)
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url); const { MeshoptSimplifier: S } = req('meshoptimizer');
await S.ready; S.useExperimentalFeatures = true;
const b = fs.readFileSync('raw/heli/light.glb'), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
const mul = (a, c) => { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * c[j * 4 + k]; return r; };
const mat = (nd) => {
    if (nd.matrix) return nd.matrix;
    const [x, y, z, w] = nd.rotation || [0, 0, 0, 1], s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + w * z) * s[0], 2 * (x * z - w * y) * s[0], 0, 2 * (x * y - w * z) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + w * x) * s[1], 0,
        2 * (x * z + w * y) * s[2], 2 * (y * z - w * x) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
};
function read(ai) {
    const a = g.accessors[ai], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    const size = T.BYTES_PER_ELEMENT, stride = v.byteStride || n * size, base = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * n);
    const dv = new DataView(bin.buffer, bin.byteOffset);
    const get = { 5126: (o) => dv.getFloat32(o, true), 5125: (o) => dv.getUint32(o, true), 5123: (o) => dv.getUint16(o, true), 5121: (o) => dv.getUint8(o) }[a.componentType];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = get(base + i * stride + c * size);
    return out;
}
// ---- the model's own frame (y up, the nose +z): the main rotor's hub, the tail rotor's, the skids' bottom
const K = 0.52, Y0 = 0.43, MAIN = [0.0, 5.76, -0.7], TAIL = [0.385, 3.6, -11.99];
const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const PART = { rotor_white: 3, rotor_black: 3, col_master: 14, glass: 1, bottom_design: 14, landing_part: 3, border: 14, handle: 3, top_design: 14, inside_design: 14 };
const groups = [new Map(), new Map(), new Map()];              // 0 the body, 1 the main rotor, 2 the tail rotor: by material
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function walk(i, M, grp) {
    const nd = g.nodes[i], W = mul(M, mat(nd)), name = nd.name || '';
    if (/^baling baling/.test(name)) grp = 1; else if (/^baling-baling/.test(name)) grp = 2;
    if (nd.mesh !== undefined) for (const p of g.meshes[nd.mesh].primitives) {
        const P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), X = read(p.indices);
        let G = groups[grp].get(p.material); if (!G) groups[grp].set(p.material, G = { P: [], N: [], I: [] });
        const base = G.P.length / 3, O = grp === 1 ? MAIN : grp === 2 ? TAIL : [0, Y0, MAIN[2]];
        for (let v = 0; v < P.length; v += 3) {
            for (let j = 0; j < 3; j++) G.P.push((W[j] * P[v] + W[4 + j] * P[v + 1] + W[8 + j] * P[v + 2] + W[12 + j] - O[j]) * K);
            const n = [0, 1, 2].map(j => W[j] * N[v] + W[4 + j] * N[v + 1] + W[8 + j] * N[v + 2]), l = Math.hypot(...n) || 1; G.N.push(n[0] / l, n[1] / l, n[2] / l);
        }
        for (const x of X) G.I.push(base + x);
    }
    for (const c of nd.children || []) walk(c, W, grp);
}
for (const r of g.scenes[g.scene || 0].nodes) walk(r, I4, 0);
// ---- one mesh per group and level: welded (place + normal), each material simplified by itself
function build(grp, keep) {
    const pos = [], nor = [], col = [], ind = [];
    for (const [m, G] of groups[grp]) {
        const M = g.materials[m], f = (M.pbrMetallicRoughness || {}).baseColorFactor || [1, 1, 1, 1], rgb = [srgb(f[0]), srgb(f[1]), srgb(f[2])], part = PART[M.name];
        if (part === undefined) throw new Error('material ' + M.name);
        const key = new Map(), P = [], N = [], I = new Uint32Array(G.I.length);
        G.I.forEach((v, q) => {
            const k = [0, 1, 2].map(j => Math.round(G.P[v * 3 + j] * 1000) + ',' + Math.round(G.N[v * 3 + j] * 8)).join();
            let w = key.get(k); if (w === undefined) { w = P.length / 3; key.set(k, w); for (let j = 0; j < 3; j++) { P.push(G.P[v * 3 + j]); N.push(G.N[v * 3 + j]); } }
            I[q] = w;
        });
        const PF = new Float32Array(P), NF = new Float32Array(N), want = Math.max(12, Math.floor(I.length / 3 * keep)) * 3;
        const out = want >= I.length ? I : S.simplifyWithAttributes(I, PF, 3, NF, 3, [0.4, 0.4, 0.4], null, want, 0.05, [])[0];
        const used = new Map();
        for (const v of out) { let w = used.get(v); if (w === undefined) { w = pos.length / 3; used.set(v, w); for (let j = 0; j < 3; j++) { pos.push(PF[v * 3 + j]); nor.push(Math.round(NF[v * 3 + j] * 127)); } nor.push(0); col.push(rgb[0], rgb[1], rgb[2], part); } ind.push(w); }
    }
    if (pos.length / 3 > 65535) throw new Error('too many vertices');
    return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), ind: new Uint16Array(ind) };
}
const M = [build(0, 0.16), build(0, 0.05), build(1, 0.4), build(2, 0.5)];      // body near, body far, main rotor, tail rotor
const bound = (m) => { const a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i += 3) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], m.pos[i + j]); z[j] = Math.max(z[j], m.pos[i + j]); } return [a, z].map(v => v.map(x => +x.toFixed(2))); };
const head = {
    main: [(MAIN[0]) * K, (MAIN[1] - Y0) * K, 0], tail: [TAIL[0] * K, (TAIL[1] - Y0) * K, (TAIL[2] - MAIN[2]) * K],
    rotorR: +bound(M[2])[1][0].toFixed(2), box: bound(M[0]), meshes: M.map(m => ({ nv: m.pos.length / 3, ni: m.ind.length }))
};
const hs = Buffer.from(JSON.stringify(head)), pad = (n) => (4 - n % 4) % 4, len = Buffer.alloc(4); len.writeUInt32LE(hs.length + pad(hs.length));
const parts = [len, hs, Buffer.alloc(pad(hs.length), 32)];
for (const m of M) for (const a of [m.pos, m.nor, m.col, m.ind]) { const x = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(x, Buffer.alloc(pad(x.length))); }
fs.mkdirSync('assets/heli', { recursive: true });
fs.writeFileSync('assets/heli/light.bin', zlib.gzipSync(Buffer.concat(parts), { level: 9 }));
console.log(JSON.stringify(head), '\ntriangles', M.map(m => m.ind.length / 3).join(' '), '\nsize', (fs.statSync('assets/heli/light.bin').size / 1024).toFixed(0), 'KB');
