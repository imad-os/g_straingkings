// (0.21.0) The player's helicopter's shape: a downloaded light helicopter (CC Attribution: assets/LICENSES/heli-model.txt),
// made ready by tools/heli-model.mjs into assets/heli/light.bin. Four meshes as the cars' (CAR_FS parts: 1 glass, 3 dark,
// 14 gloss paint in the vertex colour): the body near and far, the main rotor and the tail rotor round their own hubs.
import { Builder } from '../engine/gl.js';
import { unpack } from './world.js';

export const CHOP = { ready: false, err: '', main: [0, 2.77, 0], tail: [0.2, 1.65, -5.87], rotorR: 5.13, meshes: [] };
export async function loadChopper(base, V) {
    CHOP.meshes.length = 0;
    try {
        const ab0 = await unpack(await (await fetch(base + 'assets/heli/light.bin' + V)).arrayBuffer());
        const u8 = new Uint8Array(ab0), L = new DataView(ab0).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + L)));
        let o = 4 + L; const al = (n) => { const r = o; o += n + ((4 - n % 4) % 4); return r; };
        for (const m of H.meshes) {
            const pos = new Float32Array(ab0, al(m.nv * 12), m.nv * 3), nor = new Int8Array(ab0, al(m.nv * 4), m.nv * 4), col = new Uint8Array(ab0, al(m.nv * 4), m.nv * 4), ind = new Uint16Array(ab0, al(m.ni * 2), m.ni);
            const b = new Builder(m.nv + 4);
            for (let i = 0; i < m.nv; i++) b.v(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127, 0, 0, col[i * 4], col[i * 4 + 1], col[i * 4 + 2], 235, 0, col[i * 4 + 3], 0, 0);
            for (let i = 0; i < m.ni; i += 3) b.tri(ind[i], ind[i + 1], ind[i + 2]);
            CHOP.meshes.push(b);
        }
        CHOP.main = H.main; CHOP.tail = H.tail; CHOP.rotorR = H.rotorR; CHOP.ready = true;
    } catch (e) { CHOP.err = String(e && e.message || e).slice(0, 100); CHOP.meshes.length = 0; console.warn('chopper', e); }
    while (CHOP.meshes.length < 4) CHOP.meshes.push(new Builder(4));       // (the keys keep their places)
}
