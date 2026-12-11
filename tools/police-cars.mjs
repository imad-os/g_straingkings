// (0.44.0, owner 2026-12-10: "use the new 3D models we added, they have multiple police car models") the four police cars of the
// owner's model pack (raw/police/*.glb from his 3dmodels.zip, flat-coloured low-poly GLBs), made the game's police cars:
//  - scaled to real sizes, each axis apart (the pack's cars are toy-wide: 2.3 m bodies on a 3.2 m wheelbase): the wheelbase,
//    the body's width and the roof's height of a real saloon / SUV / coupé;
//  - the game's frame: x across (+ = the car's left), y up from the ground, z forward, the axles at +/- wb / 2 - 0.05;
//  - their wheels taken off (the game's own turn in their place: src/world/car.js carWheel at the positions kept here);
//  - what each piece is from its colour and place (the pack's material names are merged): the white body = paint (CAR_FS part 0,
//    the instance's colour: the Sûreté Nationale's livery is drawn on it), black = trim (part 3) or the SUV's paint, the windows =
//    glass (1), grey at the front = head lights (4), dark red low at the back = tail lights (5), the roof's red and blue lenses =
//    the light bar (8), grey elsewhere = chrome (2);
//  - three levels (0.44.1: all, ~50 %, ~22 %: corners welded by place and part, meshoptimizer, then flat-shaded again; each level
//    its own vertices).
// node tools/police-cars.mjs  -> assets/cars/police.bin (gzip)
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
import { readGlb } from './lib/glb.mjs';
const req = createRequire(import.meta.url); const { MeshoptSimplifier: S } = req('meshoptimizer'); await S.ready;
//            file           wheelbase  half width  roof (m)  roof in the model (cm)  black = paint
const CARS = [['Police Sedan', 2.70, 0.90, 1.46, 194, false], ['Police SUV', 2.74, 0.94, 1.76, 204, true],
              ['Police Muscle', 2.72, 0.93, 1.34, 184, false], ['Police Sports', 2.66, 0.94, 1.26, 173, false]];
const out = [], meta = { cars: [] };
const near = (c, r, g, b) => Math.abs(c[0] - r) < 0.04 && Math.abs(c[1] - g) < 0.04 && Math.abs(c[2] - b) < 0.04;
for (const [name, wb, hw, roof, roofM, blackPaint] of CARS) {
    const parts = await readGlb('raw/police/' + name + '-optimized.glb');
    const body = parts.filter((p) => !/wheel/.test(p.node)), wheels = parts.filter((p) => /wheel_front_left/.test(p.node));
    let bw = 0; for (const p of body) for (let i = 0; i < p.pos.length; i += 3) bw = Math.max(bw, Math.abs(p.pos[i]));
    let wmn = [1e9, 1e9, 1e9], wmx = [-1e9, -1e9, -1e9]; for (const p of wheels) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { wmn[k] = Math.min(wmn[k], p.pos[i + k]); wmx[k] = Math.max(wmx[k], p.pos[i + k]); }
    const wz = (wmn[2] + wmx[2]) / 2, wy = (wmn[1] + wmx[1]) / 2, wx = (wmn[0] + wmx[0]) / 2, gy = wmn[1];
    const sz = wb / (2 * wz), sx = hw / bw, sy = (roof) / (roofM - gy);
    const X = (x) => x * sx, Y = (y) => (y - gy) * sy, Z = (z) => z * sz - 0.05;
    const P = [], N = [], C = [], I = [];
    for (const p of body) {
        const base = P.length / 3, c = p.col;
        for (let i = 0; i < p.pos.length; i += 3) {
            const x = p.pos[i], y = p.pos[i + 1], z = p.pos[i + 2];
            let nx = p.nor[i] / sx, ny = p.nor[i + 1] / sy, nz = p.nor[i + 2] / sz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;   // (normals under a stretch)
            let part = 3, col = [8, 8, 9];
            if (near(c, 1, 0.88, 1)) { part = 0; col = [255, 255, 255]; }
            else if (Math.abs(c[2] - 0.03) < 0.008 && Math.abs(c[0] - 0.01) < 0.008) part = 1;   // (0.46.3: the windows first: within near()'s 0.04 of black they were taken for the black panels, painted white)
            else if (near(c, 0, 0, 0)) { if (blackPaint || Y(y) > 0.2) { part = 0; col = [255, 255, 255]; } else col = [9, 9, 10]; }   // (the pack's American black panels: one colour as in Morocco; only the lowest strip trim)
            else if (near(c, 0.01, 0.01, 0.03)) part = 1;
            else if (near(c, 0.09, 0, 0)) part = y > roofM - 4 ? 8 : z < 0 ? 5 : 3;
            else if (near(c, 0, 0, 0.22)) part = 8;
            else if (near(c, 0.39, 0.35, 0.59)) part = z > 0 && Y(y) > 0.45 ? 4 : 2;
            P.push(X(x), Y(y), Z(z)); N.push(nx, ny, nz); C.push(col[0], col[1], col[2], part);
        }
        for (let k = 0; k < p.ind.length; k++) I.push(base + p.ind[k]);
    }
    const pos0 = Float32Array.from(P), ind0 = Uint32Array.from(I);
    const levels = [flat(pos0, Float32Array.from(N), Uint8Array.from(C), ind0, false)];
    for (const share of [0.5, 0.22]) levels.push(reduce(pos0, Uint8Array.from(C), ind0, share));
    const pos = levels[0].pos;
    const m = { name, nv: levels.map((l) => l.pos.length / 3), wheel: { x: +X(wx).toFixed(3), y: +Y(wy).toFixed(3), zf: +Z(wz).toFixed(3), zr: +Z(-wz).toFixed(3), r: +((wmx[1] - wmn[1]) / 2 * sy).toFixed(3) }, ni: levels.map((l) => l.ind.length) };
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
    m.box = [mn, mx].map((v) => v.map((q) => +q.toFixed(2)));
    meta.cars.push(m);
    for (const l of levels) {
        const n = l.pos.length / 3, nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(l.nor[i * 3 + k] * 127);
        const u = Buffer.from(Uint16Array.from(l.ind).buffer);
        out.push(Buffer.from(l.pos.buffer), Buffer.from(nor.buffer), Buffer.from(l.col.buffer), u, Buffer.alloc((4 - u.length % 4) % 4));
    }
    console.log(name.padEnd(14), 'triangles', levels.map((l) => l.ind.length / 3).join(' / '), 'size', m.box[1].map((v, k) => (v - m.box[0][k]).toFixed(2)).join(' x '), 'wheel', JSON.stringify(m.wheel));
}
const js = Buffer.from(JSON.stringify(meta)), pad = Buffer.alloc((4 - (js.length + 4) % 4) % 4, 32), head = Buffer.alloc(4); head.writeUInt32LE(js.length + pad.length);
fs.writeFileSync('assets/cars/police.bin', zlib.gzipSync(Buffer.concat([head, js, pad, ...out]), { level: 9 }));
console.log('assets/cars/police.bin', fs.statSync('assets/cars/police.bin').size, 'bytes');

// a level as drawn: its own vertices (normals as given, or each triangle's own: flat)
function flat(pos, nor, col, ind, faces) {
    if (!faces) return { pos, nor, col, ind };
    const n = ind.length, P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), Cc = new Uint8Array(n * 4), I = new Uint32Array(n);
    for (let t = 0; t < n; t += 3) {
        const a = ind[t] * 3, b = ind[t + 1] * 3, c = ind[t + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let k = 0; k < 3; k++) { const v = ind[t + k]; for (let j = 0; j < 3; j++) P[(t + k) * 3 + j] = pos[v * 3 + j]; Nn[(t + k) * 3] = nx; Nn[(t + k) * 3 + 1] = ny; Nn[(t + k) * 3 + 2] = nz; for (let j = 0; j < 4; j++) Cc[(t + k) * 4 + j] = col[v * 4 + j]; I[t + k] = t + k; }
    }
    return { pos: P, nor: Nn, col: Cc, ind: I };
}
// fewer triangles: corners at one place with one part welded, simplified (borders between parts kept), flat again
function reduce(pos, col, ind, share) {
    const key = new Map(), remap = new Uint32Array(pos.length / 3), WP = [], WC = [];
    for (let i = 0; i < pos.length / 3; i++) {
        const k = Math.round(pos[i * 3] * 500) + ',' + Math.round(pos[i * 3 + 1] * 500) + ',' + Math.round(pos[i * 3 + 2] * 500) + ',' + col[i * 4 + 3] + ',' + col[i * 4];
        let w = key.get(k); if (w === undefined) { w = WP.length / 3; key.set(k, w); WP.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); WC.push(col[i * 4], col[i * 4 + 1], col[i * 4 + 2], col[i * 4 + 3]); }
        remap[i] = w;
    }
    const wi = []; for (let t = 0; t < ind.length; t += 3) { const a = remap[ind[t]], b = remap[ind[t + 1]], c = remap[ind[t + 2]]; if (a !== b && b !== c && a !== c) wi.push(a, b, c); }
    const wp = Float32Array.from(WP), wc = Uint8Array.from(WC), target = Math.floor(wi.length * share / 3) * 3;
    let [r] = S.simplify(Uint32Array.from(wi), wp, 3, target, 0.02, []);
    if (r.length > target * 1.25) { const q = S.simplifySloppy(Uint32Array.from(wi), wp, 3, null, target, 0.02)[0]; if (q.length < r.length) r = q; }   // (0.46.3: the smaller of the two)
    return flat(wp, null, wc, r, true);
}
