// (0.44.0) a GLB read into plain triangle lists: meshopt-compressed buffers (EXT_meshopt_compression) and quantized attributes
// (KHR_mesh_quantization) decoded, every node's transform applied. Returns [{ node, mat, pos: Float32Array, nor: Float32Array, ind }]
import fs from 'node:fs'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url); const { MeshoptDecoder: D } = req('meshoptimizer');
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
export async function readGlb(file) {
    await D.ready;
    const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString());
    const bin = b.slice(20 + jl + 8);
    const views = j.bufferViews.map((v) => {
        const ext = v.extensions && v.extensions.EXT_meshopt_compression;
        if (!ext) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
        const out = new Uint8Array(ext.count * ext.byteStride), src = bin.subarray(ext.byteOffset || 0, (ext.byteOffset || 0) + ext.byteLength);
        D.decodeGltfBuffer(out, ext.count, ext.byteStride, src, ext.mode, ext.filter || 'NONE');
        return out;
    });
    const read = (ai) => {
        const a = j.accessors[ai], v = j.bufferViews[a.bufferView], buf = views[a.bufferView], n = SIZE[a.type], T = CT[a.componentType];
        const stride = (v.extensions && v.extensions.EXT_meshopt_compression ? v.extensions.EXT_meshopt_compression.byteStride : v.byteStride) || n * T.BYTES_PER_ELEMENT;
        const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = new Float32Array(a.count * n), sz = T.BYTES_PER_ELEMENT;
        const get = { 1: (o) => T === Int8Array ? dv.getInt8(o) : dv.getUint8(o), 2: (o) => T === Int16Array ? dv.getInt16(o, true) : dv.getUint16(o, true), 4: (o) => T === Float32Array ? dv.getFloat32(o, true) : dv.getUint32(o, true) }[sz];
        for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) { let x = get((a.byteOffset || 0) + i * stride + k * sz); if (a.normalized) x = Math.max(-1, x / NORM[a.componentType]); out[i * n + k] = x; }
        return out;
    };
    const mul = (A, B) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[c * 4 + r] += A[k * 4 + r] * B[c * 4 + k]; return o; };
    const local = (n) => {
        if (n.matrix) return n.matrix;
        const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
        return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
            2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1];
    };
    const out = [];
    const walk = (ni, M) => {
        const n = j.nodes[ni], W = mul(M, local(n));
        if (n.mesh !== undefined) for (const p of j.meshes[n.mesh].primitives) {
            const P = read(p.attributes.POSITION), N = p.attributes.NORMAL !== undefined ? read(p.attributes.NORMAL) : null, I = p.indices !== undefined ? read(p.indices) : null, UV = p.attributes.TEXCOORD_0 !== undefined ? read(p.attributes.TEXCOORD_0) : null;
            const nv = P.length / 3, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
            for (let i = 0; i < nv; i++) {
                const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
                for (let r = 0; r < 3; r++) pos[i * 3 + r] = W[r] * x + W[4 + r] * y + W[8 + r] * z + W[12 + r];
                if (N) { const a = N[i * 3], c = N[i * 3 + 1], d = N[i * 3 + 2]; let q = [0, 1, 2].map((r) => W[r] * a + W[4 + r] * c + W[8 + r] * d); const l = Math.hypot(...q) || 1; for (let r = 0; r < 3; r++) nor[i * 3 + r] = q[r] / l; }
            }
            const ind = I ? Uint32Array.from(I) : Uint32Array.from({ length: nv }, (_, i) => i);
            const m = p.material !== undefined ? j.materials[p.material] : null;
            const bt = m && m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture, img = bt ? j.textures[bt.index].source : -1;   // (0.49.0: the UVs and the base colour's image, for a model painted by a texture)
            out.push({ node: n.name || '', mat: m ? m.name : '', uv: UV, img, alpha: m ? m.alphaMode || 'OPAQUE' : 'OPAQUE', col: m && m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorFactor || [1, 1, 1, 1], pos, nor, ind });
        }
        for (const c of n.children || []) walk(c, W);
    };
    for (const r of j.scenes[j.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return out;
}
