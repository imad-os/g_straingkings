// His own car (0.16.28, owner 2026-12-03: "add my real car, a Citroën C3, so I can recognise it"; the owner's own exception to the
// fictional brands, like Glovo / inDrive). The body is a photogrammetry scan he chose (Sketchfab, CC Attribution: credited in
// assets/LICENSES/c3-scan.txt), cleaned by tools/c3.mjs (assets/cars/c3.bin: three levels, 27.5k / 15k / 6k triangles, the body
// below its waist line with its photo texture, CAR_FS part 13). On it the game builds what the scan could not hold cleanly: the
// cabin (clean glass all round, part 1; the roof in his colour, red, part 14 = gloss paint in the vertex colour; black pillars and
// seals, part 3) and the wheels (src/world/car.js wheel). Local frame as every car: x across, y up from the ground, z forward.
import { Builder, gl } from '../engine/gl.js';
import { unpack } from './world.js';
import { carWheel } from './car.js';
import { tube } from './bike.js';

export const C3 = { ready: false, err: '', lv: [], tex: null, roof: [196, 14, 20] };
// the cabin's lines (metres, the car's frame), from the scan: the waist, the roof, the windscreen, the rear window, the widths
const ZR = -1.79, ZWR = -1.47, ZWF = 0.43, ZF = 0.97;                   // rear window foot, roof's rear end, roof's front end (windscreen top), windscreen foot
const BELT = (z) => z > 0.6 ? 1.03 + (z - 0.6) * 0.06 : z < -1.45 ? 1.03 + Math.min(1, (-1.45 - z) / 0.34) * 0.06 : 1.03;
const ROOF = (z) => z < -1.47 ? 1.395 : z < 0 ? 1.395 + (z + 1.47) / 1.47 * 0.06 : 1.455 - z / 0.43 * 0.02;
function topY(z) {                                                       // the cabin's top line along the car
    if (z > ZWF) return ROOF(ZWF) + (BELT(ZF) - ROOF(ZWF)) * Math.min(1, (z - ZWF) / (ZF - ZWF));
    if (z < ZWR) return ROOF(ZWR) + (BELT(ZR) - ROOF(ZWR)) * Math.min(1, (ZWR - z) / (ZWR - ZR));
    return ROOF(z);
}
const WB = 0.79, WT = 0.61, AXLES = [2.55 / 2 - 0.05, -2.55 / 2 - 0.05];                                              // half width at the waist, at the roof's edge

export async function loadC3(base, V, hi) {
    // (0.17.13: the owner's TV never had it, `c3` false in his reports, the error swallowed: now each step is tried apart, the photo
    // at 2048 then 1024 (a smaller one where the bigger one fails to load, decode or upload), and the error kept for bug reports)
    try {
        const buf = await unpack(await (await fetch(base + 'assets/cars/c3.bin' + V)).arrayBuffer());
        const dv = new DataView(buf.buffer || buf, buf.byteOffset || 0), u8 = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0);
        const L = dv.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + L))); let o = 4 + L;
        const ab = (u8.buffer).slice(u8.byteOffset, u8.byteOffset + u8.length), al = (n) => { const r = o; o += n + ((4 - n % 4) % 4); return r; };
        for (const m of meta.levels) {
            const pos = new Float32Array(ab, al(m.nv * 12), m.nv * 3), nor = new Int8Array(ab, al(m.nv * 4), m.nv * 4), uv = new Uint16Array(ab, al(m.nv * 4), m.nv * 2), ind = new Uint16Array(ab, al(m.ni * 2), m.ni);
            C3.lv.push({ pos, nor, uv, ind });
        }
    } catch (e) { C3.lv.length = 0; C3.err = 'bin: ' + String(e && e.message || e).slice(0, 100); console.warn('c3', e); return; }
    for (const size of hi ? [2048, 1024] : [1024]) {
        try {
            const img = new Image();
            await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('load ' + size)); img.src = base + 'assets/cars/c3_' + size + '.jpg' + V; });
            if (img.decode) await img.decode().catch(() => {});        // (decode() refused on some browsers: the loaded image is used anyway)
            for (let g = gl.getError(); g; g = gl.getError()) if (!C3.pre) C3.pre = g;   // (an older error is not this one's: kept, bug reports `c3pre`)
            const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            const ge = gl.getError(); gl.bindTexture(gl.TEXTURE_2D, null);
            if (ge) { gl.deleteTexture(t); throw new Error('gl ' + ge + ' at ' + size); }
            if (!img.naturalWidth) { gl.deleteTexture(t); throw new Error('empty ' + size); }
            C3.tex = t; C3.ready = true; C3.size = size; return;
        } catch (e) { C3.err += (C3.err ? '; ' : '') + String(e && e.message || e).slice(0, 80); console.warn('c3', e); }
    }
}
// the car at a level of detail (0 near .. 2 far); noWheels: the driven car's body (its wheels turn apart)
export function buildC3(lod, noWheels, q) {
    const b = new Builder(lod ? 24000 : 40000);
    const L = C3.lv[Math.min(lod, C3.lv.length - 1)];
    if (L) {                                                             // the scanned body (part 13: its photo)
        const base = b.n;
        for (let i = 0; i < L.pos.length / 3; i++) {
            const x = L.pos[i * 3], y = L.pos[i * 3 + 1], z = L.pos[i * 3 + 2];
            let k = 255;                                                 // the wheel arches' liners: the scan photographed the street through them (beige): black
            for (const az of AXLES) { const d = Math.hypot(z - az, y - 0.31), rd = (L.nor[i * 4 + 2] * (z - az) + L.nor[i * 4 + 1] * (y - 0.31)) / 127 / (d || 1); if (d < 0.5 && rd < -0.25) k = 36; }   // (facing the axle: the liner)
            b.v(x, y, z, L.nor[i * 4] / 127, L.nor[i * 4 + 1] / 127, L.nor[i * 4 + 2] / 127, L.uv[i * 2] / 65535, L.uv[i * 2 + 1] / 65535, k, k, k, 255, 0, 13, 0, 0);
        }
        for (let k = 0; k < L.ind.length; k += 3) b.tri(base + L.ind[k], base + L.ind[k + 1], base + L.ind[k + 2]);
    }
    cabin(b, lod, q || 0);
    if (lod < 2) plates(b);
    if (!noWheels) for (const az of [2.55 / 2 - 0.05, -2.55 / 2 - 0.05]) for (const sg of [1, -1]) carWheel(b, sg * (0.86 - 0.12), 0.31, az, 0.31, sg, lod === 2 ? 8 : lod ? 12 : [16, 24, 32][q || 0], lod, q > 0);
    return b;
}
// the cabin: a skin from the waist up and over, station by station along the car; what each piece is by where it is
function cabin(b, lod, q) {
    const NZ = lod === 2 ? 10 : lod ? 18 : [30, 38, 48][q], NA = lod === 2 ? 6 : lod ? 10 : 14;
    const TRIM = [18, 18, 20];
    const zs = []; for (let i = 0; i <= NZ; i++) zs.push(ZR + (ZF - ZR) * (0.5 - 0.5 * Math.cos(i / NZ * Math.PI)));
    for (const z of [ZWR, ZWR + 0.06, ZWF - 0.06, ZWF, -0.33, -0.21, -1.24, -1.18]) zs.push(z);   // (the pillars' edges and the glass's on a station)
    zs.sort((p, q2) => p - q2);
    // a section at z: points from the left waist up the side, over the roof, down to the right waist (a = 0..1)
    const pt = (z, a) => {
        const yb = BELT(z), yt = topY(z), h = Math.max(0.001, yt - yb), side = 0.36;
        if (a < side || a > 1 - side) {                                  // the sides: glass leaning in
            const t = a < side ? a / side : (1 - a) / side, s = a < side ? -1 : 1;
            const w = WB + (WT - WB) * t, y = yb + (h - Math.min(0.05, h * 0.3)) * t;
            return [s * w, y, z];
        }
        const t = (a - side) / (1 - 2 * side), w = WT * Math.cos((t - 0.5) * Math.PI) * 0 + WT * (1 - 2 * Math.abs(t - 0.5) * 0) ;   // (across the roof)
        const x = -WT + 2 * WT * t, y = yt - Math.min(0.05, h * 0.3) + Math.min(0.05, h * 0.3) * Math.sin(t * Math.PI);
        return [x * (0.995 + 0.005 * Math.sin(t * Math.PI)) + 0 * w, y, z];
    };
    const as = []; for (let k = 0; k <= NA * 2; k++) as.push(k / (NA * 2));
    as.push(0.36, 0.64); as.sort((p, q2) => p - q2);
    const ring = [];
    for (const z of zs) { const r = []; for (const a of as) { const p = pt(z, a); r.push(p); } ring.push(r); }
    // smooth normals at the grid's points (the glass and the roof reflect without facets); outward from the cabin's middle
    const NI = zs.length, NA2 = as.length, nrm = [];
    for (let i = 0; i < NI; i++) for (let k = 0; k < NA2; k++) {
        const A = ring[Math.min(NI - 1, i + 1)][k], B = ring[Math.max(0, i - 1)][k], C = ring[i][Math.min(NA2 - 1, k + 1)], D = ring[i][Math.max(0, k - 1)];
        const ux = A[0] - B[0], uy = A[1] - B[1], uz = A[2] - B[2], vx = C[0] - D[0], vy = C[1] - D[1], vz = C[2] - D[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const P = ring[i][k]; if (nx * P[0] + ny * (P[1] - 0.8) + nz * (P[2] + 0.5) * 0.3 < 0) { nx = -nx; ny = -ny; nz = -nz; }
        nrm.push([nx, ny, nz]);
    }
    for (let i = 0; i < NI - 1; i++) for (let k = 0; k < NA2 - 1; k++) {
        // part 15: which piece (glass, its black seals, the body's paint round the windows, the red roof) is found per pixel in CAR_FS
        // from where it is (the window shapes after the owner's picture: paint between the rear door's glass and the rear window,
        // the rear window set in the tailgate); the vertex colour carries the place round the section (a), the roof's colour in b
        const id = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([ii, kk]) => { const p = ring[ii][kk], n = nrm[ii * NA2 + kk]; return b.v(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, Math.round(as[kk] * 255), 0, 0, 238, 0, 15, 0, 0); });
        b.quad(id[0], id[1], id[2], id[3]);                              // (one face: no culling here; a second face at the same place fought it)
    }
    // the seals along the waist (black, a little proud of the body): both sides, over the windscreen's foot and the rear window's
    const seal = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1]; const id = [[A[0], A[1] - 0.012, A[2]], [B[0], B[1] - 0.012, B[2]], [B[0], B[1] + 0.016, B[2]], [A[0], A[1] + 0.016, A[2]]].map(p => b.v(p[0], p[1], p[2], Math.sign(p[0]) || 0, 0.3, 0, 0, 0, TRIM[0], TRIM[1], TRIM[2], 220, 0, 3, 0, 0)); b.quad(id[0], id[1], id[2], id[3]); } };
    for (const s of [-1, 1]) { const L = []; for (const z of zs) L.push([s * (WB + 0.004), BELT(z), z]); seal(L); }
    if (lod < 2) spoiler(b, lod);
}
// the number plates (white, a black rim) over the scan's blurred ones, and the black panel under the rear bumper the scan left open
function plates(b) {
    const box = (x0, x1, y0, y1, z, nz, col) => { const id = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => b.v(p[0], p[1], z, 0, 0, nz, 0, 0, col[0], col[1], col[2], 235, 0, 3, 0, 0)); b.quad(id[0], id[1], id[2], id[3]); };
    box(-0.46, 0.46, 0.33, 0.56, -1.95, -1, [14, 14, 15]);              // (rear: the lower bumper's black, behind the hole)
    box(-0.27, 0.27, 0.585, 0.715, -1.97, -1, [12, 12, 12]); box(-0.255, 0.255, 0.597, 0.703, -1.974, -1, [232, 232, 228]);
    box(-0.27, 0.27, 0.44, 0.565, 2.035, 1, [12, 12, 12]); box(-0.255, 0.255, 0.452, 0.553, 2.039, 1, [232, 232, 228]);
}
// (0.16.35, owner's photos) the roof's spoiler over the rear window: a lip in the roof's colour (CAR_FS part 15 with g = 255), the third
// brake light set in its trailing edge (b = 255: lit with the brakes), the rear wiper lying on the glass
function spoiler(b, lod) {
    const NX = lod ? 8 : 16, W = 0.6, z0 = -1.4, z1 = -1.585, cr = (x) => 0.05 * (1 - Math.cos(Math.min(1, Math.abs(x) / 0.61) * Math.PI / 2));
    const top = (x, z) => 1.418 - cr(x) - (z0 - z) * 0.12, bot = (x, z) => top(x, z) - 0.03 - (z0 - z) * 0.05;
    const wAt = (z) => W - (z0 - z) * 0.25;
    const V = (x, y, z, nx, ny, nz, g, bl) => b.v(x, y, z, nx, ny, nz, 0, 0, 128, g, bl, 238, 0, 15, 0, 0);
    for (let i = 0; i < NX; i++) {                       // the top and the underside, across
        const xa = -1 + 2 * i / NX, xb = -1 + 2 * (i + 1) / NX;
        const P = [[xa * wAt(z0), z0], [xb * wAt(z0), z0], [xb * wAt(z1), z1], [xa * wAt(z1), z1]];
        const T = P.map(p => V(p[0], top(p[0], p[1]), p[1], 0, 1, -0.1, 255, 0)); b.quad(T[0], T[1], T[2], T[3]); b.quad(T[0], T[3], T[2], T[1]);
        const U = P.map(p => V(p[0], bot(p[0], p[1]), p[1], 0, -1, 0, 255, 0)); b.quad(U[0], U[3], U[2], U[1]); b.quad(U[0], U[1], U[2], U[3]);
        const E = [[xa * wAt(z1), top(xa * wAt(z1), z1)], [xb * wAt(z1), top(xb * wAt(z1), z1)], [xb * wAt(z1), bot(xb * wAt(z1), z1)], [xa * wAt(z1), bot(xa * wAt(z1), z1)]];
        const mid = Math.abs((xa + xb) / 2) * wAt(z1) < 0.11;                    // the trailing edge (the brake light in its middle)
        const Ei = E.map(p => V(p[0], p[1], z1, 0, 0, -1, 255, 0)); b.quad(Ei[0], Ei[1], Ei[2], Ei[3]); b.quad(Ei[0], Ei[3], Ei[2], Ei[1]);
        if (mid) { const L = E.map((p, k) => V(p[0], k < 2 ? p[1] - 0.008 : p[1] + 0.008, z1 - 0.003, 0, 0, -1, 0, 255)); b.quad(L[0], L[1], L[2], L[3]); b.quad(L[0], L[3], L[2], L[1]); }
    }
    for (const sg of [-1, 1]) {                          // its ends
        const x0 = sg * wAt(z0), x1 = sg * wAt(z1), I = [[x0, top(x0, z0), z0], [x1, top(x1, z1), z1], [x1, bot(x1, z1), z1], [x0, bot(x0, z0), z0]].map(p => V(p[0], p[1], p[2], sg, 0, 0, 255, 0));
        b.quad(I[0], I[1], I[2], I[3]); b.quad(I[0], I[3], I[2], I[1]);
    }
    // the wiper: its arm from the hinge at the glass's foot, lying along the glass to the left (from behind), just above it
    const gl = (x, ym) => { const z = -1.47 - ym / 1.37, yt = 1.395 + (1.09 - 1.395) * Math.min(1, ym / 0.44); return [x, yt - cr(x) + 0.012, z]; };
    tube(b, [gl(0.0, 0.37), gl(0.18, 0.33), gl(0.4, 0.28)], 0.008, 5, [14, 14, 16], 3, 220);
    tube(b, [gl(0.0, 0.37), gl(0.0, 0.4)], 0.016, 6, [14, 14, 16], 3, 220);
}
