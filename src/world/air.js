// (0.28.0) The airplane's and the RC vehicles' shapes: downloaded models (CC Attribution: assets/LICENSES/air-models.txt),
// made ready by tools/air-models.mjs into assets/air/<kind>.bin. Per kind: the body near and far, then each propeller round
// its own hub. Drawn with the cars' shader as the helicopter is.
import { Builder } from '../engine/gl.js';
import { unpack } from './world.js';

export const AIR = ['plane', 'quad', 'rcplane', 'rccar'];
export const AIRM = { err: '', kinds: AIR.map((id, i) => ({ id, ready: false, hubs: [], meshes: [], n: [3, 6, 3, 2][i] })) };
export async function loadAir(base, V) {
    for (const K of AIRM.kinds) {
        K.meshes.length = 0; K.ready = false;
        try {
            const ab = await unpack(await (await fetch(base + 'assets/air/' + K.id + '.bin' + V)).arrayBuffer());
            const u8 = new Uint8Array(ab), L = new DataView(ab).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + L)));
            let o = 4 + L; const al = (n) => { const r = o; o += n + ((4 - n % 4) % 4); return r; };
            for (const m of H.meshes) {
                const pos = new Float32Array(ab, al(m.nv * 12), m.nv * 3), nor = new Int8Array(ab, al(m.nv * 4), m.nv * 4), col = new Uint8Array(ab, al(m.nv * 4), m.nv * 4), ind = new Uint16Array(ab, al(m.ni * 2), m.ni);
                const b = new Builder(m.nv + 4);
                for (let i = 0; i < m.nv; i++) b.v(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127, 0, 0, col[i * 4], col[i * 4 + 1], col[i * 4 + 2], 235, 0, col[i * 4 + 3], 0, 0);
                for (let i = 0; i < m.ni; i += 3) b.tri(ind[i], ind[i + 1], ind[i + 2]);
                K.meshes.push(b);
            }
            K.hubs = H.hubs; K.ready = true;
        } catch (e) { AIRM.err = String(e && e.message || e).slice(0, 100); K.meshes.length = 0; console.warn('air', K.id, e); }
        while (K.meshes.length < K.n) K.meshes.push(new Builder(4));       // (the keys keep their places)
    }
}
