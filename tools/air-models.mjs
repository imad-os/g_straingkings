// (0.28.0, owner 2026-12-07: "a small airplane with a front propeller ... new drones: quadcopter, plane and car RC")
// Their shapes: four downloaded models (CC Attribution: assets/LICENSES/air-models.txt; the GLBs in raw/air/, not
// committed), made ready for the game: put in its frame (y up, z the nose, x to the left, metres, standing on y = 0), the
// propellers taken apart round their hubs (they spin in the game), textures turned into vertex colours (the triangles cut
// finer first, so the paint's edges stay), two levels of detail. Same file layout as the helicopter's (tools/heli-model.mjs).
//   node tools/air-models.mjs     -> assets/air/{plane,quad,rcplane,rccar}.bin (gzip)
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url); const { MeshoptSimplifier: S } = req('meshoptimizer'); const sharp = req('sharp');
await S.ready; S.useExperimentalFeatures = true;

const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const mul = (a, c) => { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * c[j * 4 + k]; return r; };
const mat = (nd) => {
    if (nd.matrix) return nd.matrix;
    const [x, y, z, w] = nd.rotation || [0, 0, 0, 1], s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + w * z) * s[0], 2 * (x * z - w * y) * s[0], 0, 2 * (x * y - w * z) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + w * x) * s[1], 0,
        2 * (x * z + w * y) * s[2], 2 * (y * z - w * x) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
};
// the model's nose, as it comes: turned to +z (a rotation about y, never a mirror)
const TURN = { '+z': (x, y, z) => [x, y, z], '-z': (x, y, z) => [-x, y, -z], '+x': (x, y, z) => [-z, y, x], '-x': (x, y, z) => [z, y, -x] };

const MODELS = {
    // part: CAR_FS (1 glass, 3 dark, 14 gloss paint in the vertex colour). size: [which axis, metres]
    plane: { src: 'cessna', nose: '-x', size: [0, 10.9], keep: [0.45, 0.12], propKeep: 0.6, edge: 0.22,
        drop: (m) => (m >= 1 && m <= 10) || (m >= 12 && m <= 15) || m === 17 || (m >= 19 && m !== 21 && m !== 23), part: (m) => m === 21 || m === 23 ? 1 : m === 0 ? 3 : 14,
        // the propeller: the loose pieces standing wholly ahead of the cowling
        propOf: (name, box, B) => box[0][2] > B[1][2] - 0.52 ? 0 : -1 },
    quad: { src: 'quad', nose: '-x', size: [0, 0.85], keep: [0.8, 0.25], propKeep: 0.5, edge: 9, part: (m) => m === 2 || m === 7 ? 14 : 3, props: 4,
        propOf: (name) => { const q = /Prop00(\d)/.exec(name); return q ? +q[1] - 3 : -1; } },
    rcplane: { src: 'rcplane', nose: '-z', size: [0, 1.8], keep: [0.14, 0.04], propKeep: 0.25, edge: 9, part: (m) => m === 5 || m === 6 || m === 7 || m === 8 ? 3 : 14,
        propOf: (name) => /^Prop|Spinner/.test(name) ? 0 : -1 },
    rccar: { src: 'rccar', nose: '+z', size: [2, 0.85], keep: [0.5, 0.15], edge: 0.025, drop: (m) => m === 1, part: () => 14, propOf: () => -1 }
};

for (const [id, C] of Object.entries(MODELS)) {
    const b = fs.readFileSync('raw/air/' + C.src + '.glb'), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
    const read = (ai) => {
        const a = g.accessors[ai], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
        const size = T.BYTES_PER_ELEMENT, stride = v.byteStride || n * size, base = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset);
        const get = { 5126: (o) => dv.getFloat32(o, true), 5125: (o) => dv.getUint32(o, true), 5123: (o) => dv.getUint16(o, true), 5121: (o) => dv.getUint8(o) }[a.componentType];
        for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = get(base + i * stride + c * size);
        return out;
    };
    // the textures, decoded and softened a little (a vertex colour cannot hold a texel's grain)
    const TEX = new Map();
    const texOf = async (m) => {
        const t = g.materials[m]?.pbrMetallicRoughness?.baseColorTexture; if (!t) return null;
        const src = g.textures[t.index].source; if (TEX.has(src)) return TEX.get(src);
        const im = g.images[src], v = g.bufferViews[im.bufferView];
        const r = await sharp(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)).resize(512, 512, { fit: 'fill' }).removeAlpha().raw().toBuffer();
        TEX.set(src, r); return r;
    };
    // every primitive in the world, turned
    const prims = [];
    const walk = (i, M, names) => {
        const nd = g.nodes[i], W = mul(M, mat(nd)), nm = names + ' ' + (nd.name || '');
        if (nd.mesh !== undefined) for (const p of g.meshes[nd.mesh].primitives) {
            if (C.drop && C.drop(p.material)) continue;
            const P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), X = p.indices !== undefined ? read(p.indices) : Uint32Array.from({ length: P.length / 3 }, (_, k) => k);
            const U = p.attributes.TEXCOORD_0 !== undefined ? read(p.attributes.TEXCOORD_0) : null, Q = [], NN = [];
            for (let v = 0; v < P.length; v += 3) {
                Q.push(...TURN[C.nose](...[0, 1, 2].map(j => W[j] * P[v] + W[4 + j] * P[v + 1] + W[8 + j] * P[v + 2] + W[12 + j])));
                const n = TURN[C.nose](...[0, 1, 2].map(j => W[j] * N[v] + W[4 + j] * N[v + 1] + W[8 + j] * N[v + 2])), l = Math.hypot(...n) || 1; NN.push(n[0] / l, n[1] / l, n[2] / l);
            }
            prims.push({ name: nm, m: p.material, P: Q, N: NN, U, I: Array.from(X) });
        }
        for (const c of nd.children || []) walk(c, W, nm);
    };
    for (const r of g.scenes[g.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], '');
    const boxOf = (list) => { const a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9]; for (const [P, ids] of list) for (const v of ids) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], P[v * 3 + j]); z[j] = Math.max(z[j], P[v * 3 + j]); } return [a, z]; };
    const all = boxOf(prims.map(p => [p.P, p.I])), K = C.size[1] / (all[1][C.size[0]] - all[0][C.size[0]]);
    const O = [(all[0][0] + all[1][0]) / 2, all[0][1], (all[0][2] + all[1][2]) / 2];
    for (const p of prims) for (let v = 0; v < p.P.length; v += 3) for (let j = 0; j < 3; j++) p.P[v + j] = (p.P[v + j] - O[j]) * K;
    const B = boxOf(prims.map(p => [p.P, p.I]));
    // split into the body and each propeller: loose piece by loose piece (welded by place)
    const nProp = C.props || (prims.some(p => C.propOf(p.name, [[0, 0, 1e9], [0, 0, 0]], B) === 0) ? 1 : 0);
    const groups = Array.from({ length: 1 + nProp }, () => []);
    for (const p of prims) {
        const key = new Map(), id = [];
        for (let v = 0; v < p.P.length / 3; v++) { const k = [0, 1, 2].map(j => Math.round(p.P[v * 3 + j] * 2000)).join(); if (!key.has(k)) key.set(k, v); id[v] = key.get(k); }
        const up = id.slice(), find = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
        for (let t = 0; t < p.I.length; t += 3) { const a = find(id[p.I[t]]); up[find(id[p.I[t + 1]])] = a; up[find(id[p.I[t + 2]])] = a; }
        const pieces = new Map();
        for (let t = 0; t < p.I.length; t += 3) { const r = find(id[p.I[t]]); let l = pieces.get(r); if (!l) pieces.set(r, l = []); l.push(p.I[t], p.I[t + 1], p.I[t + 2]); }
        const into = new Map();
        for (const l of pieces.values()) { const q = C.propOf(p.name, boxOf([[p.P, l]]), B), grp = q >= 0 && q < nProp ? q + 1 : 0; let L = into.get(grp); if (!L) into.set(grp, L = []); for (const v of l) L.push(v); }
        for (const [grp, I] of into) groups[grp].push({ ...p, I });
    }
    const hubs = [];
    for (let k = 1; k < groups.length; k++) {
        if (!groups[k].length) throw new Error(id + ': propeller ' + k + ' not found');
        const bb = boxOf(groups[k].map(p => [p.P, p.I])), hub = [0, 1, 2].map(j => +((bb[0][j] + bb[1][j]) / 2).toFixed(3));
        hubs.push(hub);
        for (const p of groups[k]) { const seen = new Set(p.I), P = p.P.slice(); for (const v of seen) for (let j = 0; j < 3; j++) P[v * 3 + j] -= hub[j]; p.P = P; }
    }
    // coloured vertices: textured triangles cut until their edges are short, each corner taking the texture's colour there
    async function coloured(p) {
        const M = g.materials[p.m] || {}, f = M.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1], T = p.U ? await texOf(p.m) : null;
        const V = [], key = new Map();
        const add = (pos, nor, uv) => {
            let rgb;
            if (T) { const u = Math.min(511, Math.floor((uv[0] - Math.floor(uv[0])) * 512)), w = Math.min(511, Math.floor((uv[1] - Math.floor(uv[1])) * 512)), o = (w * 512 + u) * 3; rgb = [T[o], T[o + 1], T[o + 2]]; }
            else rgb = [srgb(f[0]), srgb(f[1]), srgb(f[2])];
            if (C.part(p.m) === 1) rgb = [70, 96, 120];
            const k = pos.map(x => Math.round(x * 2000)).join() + ',' + nor.map(x => Math.round(x * 6)).join() + ',' + rgb.map(x => x >> 4).join();
            let i = key.get(k); if (i === undefined) { i = V.length; key.set(k, i); V.push({ pos, nor, rgb }); }
            return i;
        };
        const I = [], mid = (a, c) => a.map((x, j) => (x + c[j]) / 2), len = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
        const cut = (a, c, d, depth) => {
            const l = [len(a.p, c.p), len(c.p, d.p), len(d.p, a.p)], m = Math.max(...l);
            if (T && m > C.edge && depth < 12) {
                const i = l.indexOf(m), [x, y, z] = i === 0 ? [a, c, d] : i === 1 ? [c, d, a] : [d, a, c], h = { p: mid(x.p, y.p), n: mid(x.n, y.n), u: mid(x.u, y.u) };
                cut(x, h, z, depth + 1); cut(h, y, z, depth + 1); return;
            }
            for (const v of [a, c, d]) { const nl = Math.hypot(...v.n) || 1; I.push(add(v.p, v.n.map(x => x / nl), v.u)); }
        };
        const at = (v) => ({ p: [p.P[v * 3], p.P[v * 3 + 1], p.P[v * 3 + 2]], n: [p.N[v * 3], p.N[v * 3 + 1], p.N[v * 3 + 2]], u: p.U ? [p.U[v * 2], p.U[v * 2 + 1]] : [0, 0] });
        for (let t = 0; t < p.I.length; t += 3) cut(at(p.I[t]), at(p.I[t + 1]), at(p.I[t + 2]), 0);
        return { V, I, part: C.part(p.m) };
    }
    async function build(list, keep) {
        const pos = [], nor = [], col = [], ind = [];
        for (const p of list) {
            const Q = await coloured(p), PF = new Float32Array(Q.V.length * 3), AT = new Float32Array(Q.V.length * 6);
            Q.V.forEach((v, i) => { PF.set(v.pos, i * 3); AT.set([...v.nor, ...v.rgb.map(c => c / 255)], i * 6); });
            const I = new Uint32Array(Q.I), want = Math.max(12, Math.floor(p.I.length / 3 * keep)) * 3;
            const out = want >= I.length ? I : S.simplifyWithAttributes(I, PF, 3, AT, 6, [0.25, 0.25, 0.25, 0.7, 0.7, 0.7], null, want, 0.03, [])[0];
            const used = new Map();
            for (const v of out) { let w = used.get(v); if (w === undefined) { w = pos.length / 3; used.set(v, w); const q = Q.V[v]; pos.push(...q.pos); nor.push(...q.nor.map(x => Math.round(x * 127)), 0); col.push(...q.rgb, Q.part); } ind.push(w); }
        }
        if (pos.length / 3 > 65535) throw new Error(id + ': too many vertices ' + pos.length / 3);
        return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), ind: new Uint16Array(ind) };
    }
    const meshes = [await build(groups[0], C.keep[0]), await build(groups[0], C.keep[1])];
    for (let k = 1; k < groups.length; k++) meshes.push(await build(groups[k], C.propKeep || 0.5));
    const head = { hubs, box: B.map(v => v.map(x => +x.toFixed(2))), meshes: meshes.map(m => ({ nv: m.pos.length / 3, ni: m.ind.length })) };
    const hs = Buffer.from(JSON.stringify(head)), pad = (n) => (4 - n % 4) % 4, len = Buffer.alloc(4); len.writeUInt32LE(hs.length + pad(hs.length));
    const parts = [len, hs, Buffer.alloc(pad(hs.length), 32)];
    for (const m of meshes) for (const a of [m.pos, m.nor, m.col, m.ind]) { const x = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(x, Buffer.alloc(pad(x.length))); }
    fs.mkdirSync('assets/air', { recursive: true });
    fs.writeFileSync('assets/air/' + id + '.bin', zlib.gzipSync(Buffer.concat(parts), { level: 9 }));
    console.log(id, JSON.stringify(head.box), 'hubs', JSON.stringify(hubs), 'tris', meshes.map(m => m.ind.length / 3).join(' '), (fs.statSync('assets/air/' + id + '.bin').size / 1024).toFixed(0), 'KB');
}
