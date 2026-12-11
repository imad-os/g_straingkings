// (0.44.0, owner 2026-12-10: "use the new 3D models we added, they have multiple police car models") the police's cars from the
// owner's model pack, made by tools/police-cars.mjs (assets/cars/police.bin): 0 the saloon, 1 the SUV, 2 the muscle car, 3 the
// coupé, each at three levels; the white body is paint (CAR_FS part 0) so the Sûreté Nationale's livery (CAR_FS copLivery) is
// drawn on it in the instance's colour. A car record's `mdl` = 1 + which (the police style, 3, is the saloon when none is set);
// their wheels are the game's own (car.js carWheel) where the model had them.
import { Builder } from '../engine/gl.js';
import { unpack } from './world.js';
import { carWheel } from './car.js';

export const PCARS = { ready: false, err: '', cars: [] };
export const PMODELS = 4;
async function readCars(base, V, file, into) {
    const buf = await unpack(await (await fetch(base + file + V)).arrayBuffer());
    const u8 = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0), ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length), dv = new DataView(ab);
    const L = dv.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, L))); let o = 4 + L;
    const al = (n) => { const r = o; o += n + ((4 - n % 4) % 4); return r; };
    for (const m of meta.cars) {
        const lv = m.nv.map((nv, k) => ({ pos: new Float32Array(ab, al(nv * 12), nv * 3), nor: new Int8Array(ab, al(nv * 4), nv * 4), col: new Uint8Array(ab, al(nv * 4), nv * 4), ind: new Uint16Array(ab, al(m.ni[k] * 2), m.ni[k]) }));
        into.cars.push({ name: m.name, lv, wheel: m.wheel, box: m.box });   // (0.44.1: each level its own vertices)
    }
    into.ready = true;
}
export async function loadPolice(base, V) {
    try { await readCars(base, V, 'assets/cars/police.bin', PCARS); }
    catch (e) { PCARS.ready = false; PCARS.cars.length = 0; PCARS.err = String(e && e.message || e).slice(0, 100); console.warn('police cars', e); }
}
// (0.49.0, owner 2026-12-11) the Tesla from the owner's roadster model, tools/tesla-car.mjs (assets/cars/tesla.bin): its paint is
// CAR_FS part 0 in the instance's colour; the style 'tesla' builds from it (car.js buildCar) while it is loaded, else the old shape
export const TCAR = { ready: false, err: '', cars: [] };
export async function loadTesla(base, V) {
    try { await readCars(base, V, 'assets/cars/tesla.bin', TCAR); }
    catch (e) { TCAR.ready = false; TCAR.cars.length = 0; TCAR.err = String(e && e.message || e).slice(0, 100); console.warn('tesla model', e); }
}
// model m (0..3) at a level of detail (0 near .. 2 far); noWheels: the driven car's body (its wheels turn apart)
export function buildPolice(m, lod, noWheels, q) { return buildModel(PCARS.cars[m], lod, noWheels, q); }
export function buildTesla(lod, noWheels, q) { return buildModel(TCAR.cars[0], lod, noWheels, q); }
function buildModel(M, lod, noWheels, q) {
    const V = M && M.lv[Math.min(lod, M.lv.length - 1)], b = new Builder(V ? V.pos.length / 3 + 2000 : 8);
    if (!V) return b;
    const base = b.n, n = V.pos.length / 3;
    for (let i = 0; i < n; i++) {
        const p = i * 3, c = i * 4;
        b.v(V.pos[p], V.pos[p + 1], V.pos[p + 2], V.nor[c] / 127, V.nor[c + 1] / 127, V.nor[c + 2] / 127, 0, 0, V.col[c], V.col[c + 1], V.col[c + 2], 255, 0, V.col[c + 3], 0, 0);
    }
    const I = V.ind;
    for (let k = 0; k < I.length; k += 3) b.tri(base + I[k], base + I[k + 1], base + I[k + 2]);
    const W = M.wheel;
    if (!noWheels) for (const z of [W.zf, W.zr]) for (const sg of [1, -1]) carWheel(b, sg * W.x, W.r, z, W.r, sg, lod === 2 ? 8 : lod ? 12 : [16, 24, 32][q || 0], lod, q > 0);
    return b;
}
// which model a car record shows: 0 none (its style's own), 1..4
export const mdlOf = (c) => c.mdl || (c.si === 3 ? 1 : 0);
