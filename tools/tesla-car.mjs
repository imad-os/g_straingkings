// (0.49.0, owner 2026-12-11: "replace the existing tesla model with this uploaded one, but you need to optimize it ... max 10k
// triangles, and the interiors should not be seen from outside") the Tesla's model, made from the owner's roadster.glb
// (raw/tesla/roadster.glb, 43 k triangles, 14 MB, with a 4096 px interior texture: never committed):
//  - dropped: the seats, the steering wheel, the wheels (the game's own turn at the places kept here) and, by a visibility pass,
//    every triangle no view from outside ever sees (the cabin, the battery and suspension, the underbody, the engine bay):
//    the model is drawn from ~480 directions round it (a depth buffer of 1400 x 1400 pixels each, the game's wheels as occluders,
//    the glass as opaque as the game draws it) and only what wins a pixel in one of them stays; the windows are dark glass in
//    the game (CAR_FS part 1 does not blend), so nothing behind them can show;
//  - scaled evenly (the roadster keeps its own shape) so the wheelbase is the game's Tesla's 2.875 m, in the game's frame (x across,
//    + the car's left; y up from the ground; z forward, the axles at +/- wb / 2 - 0.05);
//  - what each piece is: the paint (CAR_FS part 0, the instance's colour) and the black trim are read from the model's base-colour
//    texture at each triangle (white = paint, black = trim), the glass = 1, the head lights = 4, the tail lights = 5, grey metal = 2;
//  - three levels (as the police cars, 0.44.1): the near one at most 10 000 triangles together with the game's four wheels (800 at the standard quality: the body 9 200), ~50 % and
//    ~22 % of it for mid and far: corners welded by place and part, meshoptimizer, then smooth normals again (creases kept).
// node tools/tesla-car.mjs [--preview folder]  -> assets/cars/tesla.bin (gzip)
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { createRequire } from 'node:module';
import { readGlb } from './lib/glb.mjs';
const req = createRequire(import.meta.url); const { MeshoptSimplifier: S } = req('meshoptimizer'); await S.ready; const sharp = req('sharp');
const FILE = 'raw/tesla/roadster.glb', WB = 2.875, MAXTRI = +(process.env.MAXTRI || 10000), WHEELTRI = +(process.env.WHEELTRI || 800);
const preview = process.argv.includes('--preview') ? process.argv[process.argv.indexOf('--preview') + 1] : null;
// the base colour image (T_RoadsterBase: white paint panels and black trim in one atlas)
const glb = fs.readFileSync(FILE), jl = glb.readUInt32LE(12), J = JSON.parse(glb.slice(20, 20 + jl).toString()), bin = glb.slice(20 + jl + 8);
const imgOf = async (i) => { const v = J.bufferViews[J.images[i].bufferView]; const r = await sharp(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: r.info.width, h: r.info.height, d: r.data }; };
const ATLAS = await imgOf(J.images.findIndex((im) => /RoadsterBase/.test(im.name)));
const texel = (u, v) => { u -= Math.floor(u); v -= Math.floor(v); const x = Math.min(ATLAS.w - 1, Math.floor(u * ATLAS.w)), y = Math.min(ATLAS.h - 1, Math.floor(v * ATLAS.h)), o = (y * ATLAS.w + x) * 4; return [ATLAS.d[o], ATLAS.d[o + 1], ATLAS.d[o + 2]]; };

// ---- the model in the game's frame
const all = await readGlb(FILE);
const isWheel = (p) => /^LF_/.test(p.node), isInterior = (p) => /^(Asientos|Steering)/.test(p.node);
const wheels = all.filter(isWheel), parts = all.filter((p) => !isWheel(p) && !isInterior(p));
const bb = (ps, f) => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of ps) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.pos[i + k]); mx[k] = Math.max(mx[k], p.pos[i + k]); } return [mn, mx]; };
const [wmn, wmx] = bb(wheels), [bmn, bmx] = bb(parts);
// the wheels: the front ones are the high x, the roadster's front (the head lights at x 4.3); the car's middle across: the wheels'
const cxm = (wmn[2] + wmx[2]) / 2, gy = wmn[1], rM = (wmx[1] - wmn[1]) / 2, ywM = (wmn[1] + wmx[1]) / 2;
const wf = wheels.filter((p) => p.pos[0] > 2), wr = wheels.filter((p) => p.pos[0] < 2);
const xc = (ps) => { const [a, b] = bb(ps); return (a[0] + b[0]) / 2; };
const xf = xc(wf), xr = xc(wr), sc = WB / (xf - xr), xmid = (xf + xr) / 2;
const X = (zm) => -(zm - cxm) * sc, Y = (ym) => (ym - gy) * sc, Z = (xm) => (xm - xmid) * sc - 0.05;
const wheel = { x: +((wmx[2] - cxm) * sc - 0.1).toFixed(3), y: +(rM * sc).toFixed(3), zf: +Z(xf).toFixed(3), zr: +Z(xr).toFixed(3), r: +(rM * sc).toFixed(3) };
console.log('scale', sc.toFixed(4), 'wheel', JSON.stringify(wheel));

// triangles: corners (game frame), part, colour
const T = [];   // { p:[3 corners x3], part, nodeIdx }
const PAINT = [255, 255, 255], DARK = [9, 9, 10], CHR = [200, 202, 206];
const lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
for (const p of parts) {
    for (let t = 0; t < p.ind.length; t += 3) {
        const c = [0, 1, 2].map((k) => { const v = p.ind[t + k]; return [X(p.pos[v * 3 + 2]), Y(p.pos[v * 3 + 1]), Z(p.pos[v * 3])]; });
        let part = 3, u = 0, v = 0;
        if (p.uv) for (let k = 0; k < 3; k++) { u += p.uv[p.ind[t + k] * 2] / 3; v += p.uv[p.ind[t + k] * 2 + 1] / 3; }
        const cy = (c[0][1] + c[1][1] + c[2][1]) / 3, cz = (c[0][2] + c[1][2] + c[2][2]) / 3;
        if (p.mat === 'blinn1') part = 1;
        else if (p.mat === 'LightW') part = 4;
        else if (p.mat === 'LightR') part = 5;
        else if (p.mat === 'blinn3') part = cz > 1.2 && cy > 0.3 ? 4 : 2;
        else if (p.mat === 'lambert1') part = 3;
        else if (p.mat === 'blinn2') part = 3;
        else if (p.img >= 0 && p.uv) part = lum(texel(u, v)) > 0.5 ? 0 : 3;
        T.push({ c, part, node: p.node });
    }
}
console.log('model triangles (no wheels, no interior)', T.length);

// ---- what is seen from outside: a depth buffer from many directions
const RES = 1400, R = 3.2, NV = +(process.env.VIEWS || 420);
const occ = [];   // the game's wheels as prisms
for (const z of [wheel.zf, wheel.zr]) for (const sg of [1, -1]) {
    const n = 16, xo = sg * wheel.x + 0.1, xi = sg * wheel.x - 0.1;
    for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, P = (x, a) => [x, wheel.y + Math.sin(a) * wheel.r, z + Math.cos(a) * wheel.r];
        occ.push([P(xo, a0), P(xo, a1), P(xi, a1)], [P(xo, a0), P(xi, a1), P(xi, a0)]);
        occ.push([[xo, wheel.y, z], P(xo, a0), P(xo, a1)], [[xi, wheel.y, z], P(xi, a1), P(xi, a0)]);
    }
}
const tris = T.map((t) => t.c).concat(occ), NT = T.length, vis = new Uint8Array(NT);
const zb = new Float32Array(RES * RES), idb = new Int32Array(RES * RES), face = new Uint8Array(tris.length);
const px = new Float32Array(tris.length * 9);
const dirs = []; {   // the sphere: the upper part dense, below the car sparse
    const g = Math.PI * (3 - Math.sqrt(5)), nU = Math.floor(NV * 0.86), nD = NV - nU;
    for (let i = 0; i < nU; i++) { const y = -0.12 + 1.12 * (i + 0.5) / nU, r = Math.sqrt(Math.max(0, 1 - y * y)); dirs.push([Math.cos(g * i) * r, y, Math.sin(g * i) * r]); }
    for (let i = 0; i < nD; i++) { const y = -1 + 0.88 * (i + 0.5) / nD, r = Math.sqrt(Math.max(0, 1 - y * y)); dirs.push([Math.cos(g * i) * r, y, Math.sin(g * i) * r]); }
}
for (const d of dirs) {
    const up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let ux = d[1] * 0 - d[2] * up[1] + 0, uy = 0, uz = 0;   // u = up x d
    ux = up[1] * d[2] - up[2] * d[1]; uy = up[2] * d[0] - up[0] * d[2]; uz = up[0] * d[1] - up[1] * d[0]; let l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    const vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux;   // v = d x u
    zb.fill(-1e9); idb.fill(-1);
    const k = RES / (2 * R);
    for (let t = 0; t < tris.length; t++) {
        const c = tris[t], A = [], D = [];
        for (let q = 0; q < 3; q++) { const p = c[q]; A.push((p[0] * ux + p[1] * uy + p[2] * uz + R) * k, (p[0] * vx + p[1] * vy + p[2] * vz + R) * k); D.push(p[0] * d[0] + p[1] * d[1] + p[2] * d[2]); }
        const e1 = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], e2 = [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]];
        const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const fr = nx * d[0] + ny * d[1] + nz * d[2] > 0 ? 1 : 0;
        const x0 = Math.max(0, Math.floor(Math.min(A[0], A[2], A[4]))), x1 = Math.min(RES - 1, Math.ceil(Math.max(A[0], A[2], A[4])));
        const y0 = Math.max(0, Math.floor(Math.min(A[1], A[3], A[5]))), y1 = Math.min(RES - 1, Math.ceil(Math.max(A[1], A[3], A[5])));
        const den = (A[3] - A[5]) * (A[0] - A[4]) + (A[4] - A[2]) * (A[1] - A[5]); if (Math.abs(den) < 1e-9) continue;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const sx = x + 0.5, sy = y + 0.5;
            const w0 = ((A[3] - A[5]) * (sx - A[4]) + (A[4] - A[2]) * (sy - A[5])) / den, w1 = ((A[5] - A[1]) * (sx - A[4]) + (A[0] - A[4]) * (sy - A[5])) / den, w2 = 1 - w0 - w1;
            if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
            const z = w0 * D[0] + w1 * D[1] + w2 * D[2], o = y * RES + x;
            if (z > zb[o]) { zb[o] = z; idb[o] = t; }
        }
        face[t] = fr;
    }
    for (let o = 0; o < RES * RES; o++) { const t = idb[o]; if (t >= 0 && t < NT && face[t]) vis[t] = 1; }
}
let seen = 0; for (let t = 0; t < NT; t++) seen += vis[t];
console.log('seen from outside', seen, 'of', NT);

// ---- the kept triangles, welded by place and part
const kept = []; for (let t = 0; t < NT; t++) if (vis[t]) kept.push(T[t]);
const key = new Map(), WP = [], WPart = [], tri0 = [];
const wv = (p, part) => { const k = Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500) + ',' + part; let w = key.get(k); if (w === undefined) { w = WP.length / 3; key.set(k, w); WP.push(p[0], p[1], p[2]); WPart.push(part); } return w; };
for (const t of kept) { const a = wv(t.c[0], t.part), b = wv(t.c[1], t.part), c = wv(t.c[2], t.part); if (a !== b && b !== c && a !== c) tri0.push(a, b, c); }
console.log('welded: vertices', WP.length / 3, 'triangles', tri0.length / 3);
const wp = Float32Array.from(WP);

function simplify(ind, target) {
    if (ind.length <= target * 3) return Uint32Array.from(ind);
    const tgt = Math.floor(target) * 3;
    let [r] = S.simplify(Uint32Array.from(ind), wp, 3, tgt, 0.05, []);
    if (r.length > tgt * 1.1) { const q = S.simplifySloppy ? S.simplifySloppy(Uint32Array.from(ind), wp, 3, null, tgt, 0.05)[0] : r; if (q.length < r.length) r = q; }
    return r;
}
// smooth normals again: a corner takes the faces round its place that lie within the crease angle of its own face
function level(ind) {
    const nT = ind.length / 3, fn = new Float32Array(nT * 3), byPos = new Map(), at = [];
    for (let t = 0; t < nT; t++) {
        const a = ind[t * 3] * 3, b = ind[t * 3 + 1] * 3, c = ind[t * 3 + 2] * 3;
        const ux = wp[b] - wp[a], uy = wp[b + 1] - wp[a + 1], uz = wp[b + 2] - wp[a + 2], vx = wp[c] - wp[a], vy = wp[c + 1] - wp[a + 1], vz = wp[c + 2] - wp[a + 2];
        fn[t * 3] = uy * vz - uz * vy; fn[t * 3 + 1] = uz * vx - ux * vz; fn[t * 3 + 2] = ux * vy - uy * vx;
        for (let k = 0; k < 3; k++) { const v = ind[t * 3 + k] * 3, kk = Math.round(wp[v] * 500) + ',' + Math.round(wp[v + 1] * 500) + ',' + Math.round(wp[v + 2] * 500); let l = byPos.get(kk); if (!l) byPos.set(kk, l = []); l.push(t); at.push(kk); }
    }
    const P = [], N = [], C = [], I = [], seenV = new Map(), COS = Math.cos(38 * Math.PI / 180);
    for (let t = 0; t < nT; t++) {
        const m = Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1, f = [fn[t * 3] / m, fn[t * 3 + 1] / m, fn[t * 3 + 2] / m];
        for (let k = 0; k < 3; k++) {
            const v = ind[t * 3 + k]; let nx = 0, ny = 0, nz = 0;
            for (const q of byPos.get(at[t * 3 + k])) {
                const mq = Math.hypot(fn[q * 3], fn[q * 3 + 1], fn[q * 3 + 2]) || 1;
                if ((fn[q * 3] * f[0] + fn[q * 3 + 1] * f[1] + fn[q * 3 + 2] * f[2]) / mq > COS) { nx += fn[q * 3]; ny += fn[q * 3 + 1]; nz += fn[q * 3 + 2]; }
            }
            const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            const qk = v + ',' + Math.round(nx * 60) + ',' + Math.round(ny * 60) + ',' + Math.round(nz * 60); let w = seenV.get(qk);
            if (w === undefined) { w = P.length / 3; seenV.set(qk, w); P.push(wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]); N.push(nx, ny, nz); const part = WPart[v]; const c = part === 0 ? PAINT : part === 2 ? CHR : DARK; C.push(c[0], c[1], c[2], part); }
            I.push(w);
        }
    }
    return { pos: Float32Array.from(P), nor: Float32Array.from(N), col: Uint8Array.from(C), ind: Uint32Array.from(I) };
}
const wheelTris = WHEELTRI;   // (the game's four wheels at the near level, set by --wheels; counted in the report below)
const t0 = Math.min(tri0.length / 3, MAXTRI - wheelTris);
const levels = [level(simplify(tri0, t0))];
for (const share of [0.5, 0.22]) levels.push(level(simplify(tri0, Math.floor(t0 * share))));
for (const l of levels) if (l.pos.length / 3 > 65000) throw new Error('too many vertices');

// ---- numbers for src/world/car.js STYLES.tesla, and the file
const pos = levels[0].pos; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
const gl = kept.filter((t) => t.part === 1); const gb = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (const t of gl) for (const c of t.c) for (let k = 0; k < 3; k++) { gb[0][k] = Math.min(gb[0][k], c[k]); gb[1][k] = Math.max(gb[1][k], c[k]); }
console.log('body box', mn.map((v) => v.toFixed(2)).join(' '), '|', mx.map((v) => v.toFixed(2)).join(' '), 'glass box', gb.map((b) => b.map((v) => v.toFixed(2)).join(' ')).join(' | '));
const meta = { cars: [{ name: 'Tesla', nv: levels.map((l) => l.pos.length / 3), ni: levels.map((l) => l.ind.length), wheel, box: [mn, mx].map((v) => v.map((q) => +q.toFixed(2))) }] };
const out = [];
for (const l of levels) {
    const n = l.pos.length / 3, nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(l.nor[i * 3 + k] * 127);
    const u = Buffer.from(Uint16Array.from(l.ind).buffer);
    out.push(Buffer.from(l.pos.buffer), Buffer.from(nor.buffer), Buffer.from(l.col.buffer), u, Buffer.alloc((4 - u.length % 4) % 4));
}
const js = Buffer.from(JSON.stringify(meta)), pad = Buffer.alloc((4 - (js.length + 4) % 4) % 4, 32), head = Buffer.alloc(4); head.writeUInt32LE(js.length + pad.length);
fs.writeFileSync('assets/cars/tesla.bin', zlib.gzipSync(Buffer.concat([head, js, pad, ...out]), { level: 9 }));
console.log('triangles', levels.map((l) => l.ind.length / 3).join(' / '), 'vertices', levels.map((l) => l.pos.length / 3).join(' / '), 'assets/cars/tesla.bin', fs.statSync('assets/cars/tesla.bin').size, 'bytes');

// ---- a software preview of each level (parts coloured, lit from above): for the tool's own checks
if (preview) {
    fs.mkdirSync(preview, { recursive: true });
    const COL = { 0: [200, 30, 30], 1: [20, 30, 50], 2: [190, 190, 200], 3: [30, 30, 32], 4: [255, 255, 160], 5: [255, 40, 40] };
    const W = 900, H = 420;
    for (const [name, az, el] of [['side', 90, 8], ['front', 0, 10], ['back', 180, 10], ['threeq', 35, 20], ['top', 90, 80], ['under', 90, -70]]) for (let li = 0; li < 3; li++) {
        const l = levels[li], a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
        const up = [0, 1, 0]; let ux = up[1] * d[2], uy = up[2] * d[0] - up[0] * d[2], uz = -up[1] * d[0]; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
        const vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux, k = 150;
        const img = Buffer.alloc(W * H * 3, 235), z = new Float32Array(W * H).fill(-1e9);
        const proj = (i) => [(l.pos[i * 3] * ux + l.pos[i * 3 + 1] * uy + l.pos[i * 3 + 2] * uz) * k + W / 2, H * 0.62 - (l.pos[i * 3] * vx + l.pos[i * 3 + 1] * vy + l.pos[i * 3 + 2] * vz) * k, l.pos[i * 3] * d[0] + l.pos[i * 3 + 1] * d[1] + l.pos[i * 3 + 2] * d[2]];
        for (let t = 0; t < l.ind.length; t += 3) {
            const i0 = l.ind[t], i1 = l.ind[t + 1], i2 = l.ind[t + 2], a0 = proj(i0), a1 = proj(i1), a2 = proj(i2);
            const area = (a1[0] - a0[0]) * (a2[1] - a0[1]) - (a2[0] - a0[0]) * (a1[1] - a0[1]); if (area >= 0) continue;   // (the game culls the back faces)
            const part = l.col[i0 * 4 + 3], base = COL[part] || [255, 0, 255];
            const x0 = Math.max(0, Math.floor(Math.min(a0[0], a1[0], a2[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a0[0], a1[0], a2[0]))), y0 = Math.max(0, Math.floor(Math.min(a0[1], a1[1], a2[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a0[1], a1[1], a2[1])));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const sx = x + 0.5, sy = y + 0.5, w0 = ((a1[0] - sx) * (a2[1] - sy) - (a2[0] - sx) * (a1[1] - sy)) / area, w1 = ((a2[0] - sx) * (a0[1] - sy) - (a0[0] - sx) * (a2[1] - sy)) / area, w2 = 1 - w0 - w1;
                if (w0 < 0 || w1 < 0 || w2 < 0) continue;
                const dz = w0 * a0[2] + w1 * a1[2] + w2 * a2[2], o = y * W + x; if (dz <= z[o]) continue; z[o] = dz;
                const n = [0, 1, 2].map((q) => w0 * l.nor[i0 * 3 + q] + w1 * l.nor[i1 * 3 + q] + w2 * l.nor[i2 * 3 + q]), nl = Math.hypot(...n) || 1, sh = 0.25 + 0.75 * Math.max(0, (n[0] * 0.3 + n[1] * 0.8 + n[2] * 0.5) / nl);
                for (let q = 0; q < 3; q++) img[o * 3 + q] = Math.min(255, base[q] * sh);
            }
        }
        await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(path.join(preview, name + '_L' + li + '.png'));
    }
}
