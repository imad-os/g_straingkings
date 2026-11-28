// The visibility table (DESIGN.md 4.1): for every 64 m chunk of the city, which chunks around it (13 x 13, out to ~400 m)
// can be seen from it at street level. Offline: every building (the lots in assets/city/t, as tall as their floors) and
// the ground go into a 2 m height map; from points on a 16 m grid in each chunk (not inside buildings or the sea), at 3.5 m (above a
// walker's and a car camera's eye: a higher eye sees more), 540 rays out to 416 m keep the highest angle seen so far: a
// cell whose top rises above it is visible, and so is its chunk. Then every visible chunk's neighbours are added (a margin
// for gaps between the rays), and the chunk itself and the 8 around it always are. The game skips the hidden chunks while
// the camera is below the roofs (src/main.js collect); above them it draws everything.
//   node tools/build-pvs.mjs [--workers 4]   -> assets/city/pvs.bin (gzip: the game unpacks it with DecompressionStream)
// pvs.bin: u32 'SKV1', u16 cols, u16 rows (chunks of the city's box), u8 R (6), u8 bytes per chunk; then per chunk
// (row by row): u8 the highest roof around it (m above its lowest ground, 255 = no data), and (2R+1)^2 bits (row by row)
import fs from 'node:fs';
import zlib from 'node:zlib';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const CH = 64, R = 6, W = 2 * R + 1, NB = Math.ceil(W * W / 8), HC = 2, GRID = 16, EYE = 3.5, RANGE = (R + 0.5) * CH, RAYS = 540, STEP = 2;

if (isMainThread) {
    const t0 = Date.now();
    const I = JSON.parse(fs.readFileSync('assets/city/index.json', 'utf8'));
    const [bx, bz, NXT, NZT] = I.box, T = I.T, COLS = NXT * T / CH, ROWS = NZT * T / CH;
    const HX = Math.ceil(NXT * T / HC), HZ = Math.ceil(NZT * T / HC);
    // the ground: g_taxi's 12 m grid (carved under the streets), in the game frame
    const gb = fs.readFileSync('data/taxi/ground.bin'), gh = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + 20));
    const GX0 = gh[0], GZ0 = gh[1], GC = gh[2], GNX = gh[3] | 0, GNZ = gh[4] | 0, GI = new Int16Array(gb.buffer.slice(gb.byteOffset + 20, gb.byteOffset + 20 + GNX * GNZ * 2));
    const [OX, Y0, OZ] = I.origin;
    const ground = (x, z) => {
        const fx = (x + OX - GX0) / GC, fz = (z + OZ - GZ0) / GC;
        const i = Math.max(0, Math.min(GNX - 2, Math.floor(fx))), j = Math.max(0, Math.min(GNZ - 2, Math.floor(fz)));
        const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j)), g = (ii, jj) => GI[jj * GNX + ii] / 10;
        return Math.max(I.seaY, (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b - Y0);
    };
    const sab = new SharedArrayBuffer(HX * HZ * 4), H = new Float32Array(sab), sabB = new SharedArrayBuffer(HX * HZ), BLD = new Uint8Array(sabB);
    for (let j = 0; j < HZ; j++) for (let i = 0; i < HX; i++) H[j * HX + i] = ground(bx + (i + 0.5) * HC, bz + (j + 0.5) * HC);
    // every building: its footprint filled at the height of its floors (simple shapes are a little lower than drawn: safe)
    let nl = 0;
    for (const [ti, tj] of I.tiles) {
        let buf = fs.readFileSync('assets/city/t/' + ti + '_' + tj + '.bin'); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
        const dv = new DataView(buf.buffer, buf.byteOffset, buf.length);
        let o = 8; const cx = dv.getFloat32(o, true), cz = dv.getFloat32(o + 4, true); o = 16;
        const nm = dv.getUint8(o); o += 1;
        for (let m = 0; m < nm; m++) { const nv = dv.getUint32(o + 1, true), ni = dv.getUint32(o + 5, true); o += 9 + nv * 6 + ni * 2; }
        o += 4 + dv.getUint32(o, true) * 12;                                   // curbs
        const n = dv.getUint32(o, true); o += 4;
        for (let k = 0; k < n; k++) {
            const np = dv.getUint8(o), nf = dv.getUint8(o + 1); o += 2;
            const px = [], pz = [];
            for (let q = 0; q < np; q++, o += 4) { px.push(cx + dv.getInt16(o, true) / 100); pz.push(cz + dv.getInt16(o + 2, true) / 100); }
            o += nf * 3;
            const floors = dv.getUint8(o), y0 = dv.getInt16(o + 1, true) / 100; o += 12;
            const top = y0 + 0.6 + floors * 3.0;
            // scanline fill at the 2 m cells' centres
            let z0 = 1e9, z1 = -1e9; for (const z of pz) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
            for (let j = Math.max(0, Math.ceil((z0 - bz) / HC - 0.5)); j <= Math.min(HZ - 1, Math.floor((z1 - bz) / HC - 0.5)); j++) {
                const z = bz + (j + 0.5) * HC, xs = [];
                for (let a = 0, b = np - 1; a < np; b = a++) if ((pz[a] > z) !== (pz[b] > z)) xs.push(px[a] + (z - pz[a]) * (px[b] - px[a]) / (pz[b] - pz[a]));
                xs.sort((p, q) => p - q);
                for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] - bx) / HC - 0.5)); i <= Math.min(HX - 1, Math.floor((xs[q + 1] - bx) / HC - 0.5)); i++) {
                    const c = j * HX + i; if (top > H[c]) H[c] = top; BLD[c] = 1;
                }
            }
            nl++;
        }
    }
    console.log('height map', HX + ' x ' + HZ, nl, 'buildings', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
    const NW = process.argv.includes('--workers') ? +process.argv[process.argv.indexOf('--workers') + 1] : Math.max(1, os.cpus().length);
    const out = new Uint8Array(COLS * ROWS * (1 + NB)), sabO = new SharedArrayBuffer(out.length), O = new Uint8Array(sabO);
    let done = 0;
    await new Promise(res => {
        let alive = NW;
        for (let w = 0; w < NW; w++) {
            const wk = new Worker(new URL(import.meta.url), { workerData: { sab, sabB, sabO, HX, HZ, bx, bz, COLS, ROWS, SEAY: I.seaY, r0: Math.floor(ROWS * w / NW), r1: Math.floor(ROWS * (w + 1) / NW) } });
            wk.on('message', m => { done += m; if (done % 500 < m) console.log('  ' + done + '/' + COLS * ROWS + ' chunks', ((Date.now() - t0) / 1000).toFixed(0) + ' s'); });
            wk.on('error', e => { console.log('FAILED', e); });
            wk.on('exit', () => { if (--alive === 0) res(); });
        }
    });
    out.set(O);
    let vis = 0, tot = 0;
    for (let c = 0; c < COLS * ROWS; c++) if (out[c * (1 + NB)] !== 255) { tot++; for (let b = 0; b < NB; b++) { let v = out[c * (1 + NB) + 1 + b]; while (v) { vis += v & 1; v >>= 1; } } }
    const head = Buffer.alloc(10); head.writeUInt32LE(0x31564B53, 0); head.writeUInt16LE(COLS, 4); head.writeUInt16LE(ROWS, 6); head.writeUInt8(R, 8); head.writeUInt8(NB, 9);
    const gz = zlib.gzipSync(Buffer.concat([head, Buffer.from(out)]), { level: 9 });
    fs.writeFileSync('assets/city/pvs.bin', gz);
    console.log('chunks with data', tot, 'of', COLS * ROWS, '· visible on average', (vis / Math.max(1, tot)).toFixed(1), 'of', W * W,
        '· pvs.bin', (gz.length / 1024).toFixed(0) + ' KB (gzip)', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
} else {
    const { sab, sabB, sabO, HX, HZ, bx, bz, COLS, ROWS, r0, r1, SEAY } = workerData;
    const H = new Float32Array(sab), BLD = new Uint8Array(sabB), O = new Uint8Array(sabO);
    const CS = new Float32Array(RAYS), SN = new Float32Array(RAYS);
    for (let a = 0; a < RAYS; a++) { CS[a] = Math.cos(a / RAYS * Math.PI * 2); SN[a] = Math.sin(a / RAYS * Math.PI * 2); }
    const vis = new Uint8Array(W * W), dil = new Uint8Array(W * W);
    for (let cj = r0; cj < r1; cj++) {
        for (let ci = 0; ci < COLS; ci++) {
            vis.fill(0);
            let points = 0, lo = 1e9, roof = -1e9;
            const X0 = bx + ci * CH, Z0 = bz + cj * CH;
            for (let gz = GRID / 2; gz < CH; gz += GRID) for (let gx = GRID / 2; gx < CH; gx += GRID) {
                const x = X0 + gx, z = Z0 + gz, hi = Math.floor((x - bx) / HC), hj = Math.floor((z - bz) / HC);
                if (hi < 0 || hj < 0 || hi >= HX || hj >= HZ) continue;
                const c0 = hj * HX + hi;
                if (BLD[c0] || H[c0] < SEAY + 0.5) continue;                     // inside a building or on the water: nobody stands there
                points++;
                const ey = H[c0] + EYE;
                if (H[c0] < lo) lo = H[c0];
                for (let a = 0; a < RAYS; a++) {
                    const dx = CS[a], dz = SN[a];
                    let maxT = -1e9;
                    for (let d = STEP; d < RANGE; d += STEP) {
                        const px = x + dx * d, pz = z + dz * d, i = Math.floor((px - bx) / HC), j = Math.floor((pz - bz) / HC);
                        if (i < 0 || j < 0 || i >= HX || j >= HZ) break;
                        const t = (H[j * HX + i] - ey) / d;
                        if (t >= maxT) {                                        // this cell's top shows over everything nearer
                            maxT = t;
                            const kx = Math.floor((px - bx) / CH) - ci + R, kz = Math.floor((pz - bz) / CH) - cj + R;
                            if (kx >= 0 && kz >= 0 && kx < W && kz < W) vis[kz * W + kx] = 1;
                        }
                    }
                }
            }
            // the highest roof within 64 m (the camera above it: no table)
            for (let j = Math.max(0, Math.floor((Z0 - 64 - bz) / HC)); j < Math.min(HZ, Math.ceil((Z0 + CH + 64 - bz) / HC)); j++)
                for (let i = Math.max(0, Math.floor((X0 - 64 - bx) / HC)); i < Math.min(HX, Math.ceil((X0 + CH + 64 - bx) / HC)); i++) if (H[j * HX + i] > roof) roof = H[j * HX + i];
            const base = (cj * COLS + ci) * (1 + NB);
            if (!points) { O[base] = 255; for (let b = 0; b < NB; b++) O[base + 1 + b] = 255; parentPort.postMessage(1); continue; }
            O[base] = Math.max(0, Math.min(254, Math.ceil(roof - lo)));
            // a margin: every visible chunk's neighbours; the chunk itself and the 8 around it always
            dil.fill(0);
            for (let kz = 0; kz < W; kz++) for (let kx = 0; kx < W; kx++) {
                if (!vis[kz * W + kx] && !(Math.abs(kx - R) <= 1 && Math.abs(kz - R) <= 1)) continue;
                for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = kx + a, z = kz + b; if (x >= 0 && z >= 0 && x < W && z < W) dil[z * W + x] = 1; }
            }
            for (let k = 0; k < W * W; k++) if (dil[k]) O[base + 1 + (k >> 3)] |= 1 << (k & 7);
            parentPort.postMessage(1);
        }
    }
}
