// (step 9 of docs/XBOX_TV_PLAN.md) the houses of a built city, read from its tiles (the format: tools/build-city.mjs): [{p, n, y0, d, seed, f: the street sides, fy: their street's height}]
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
export function readLots(dir) {
    const lots = [];
    for (const f of fs.readdirSync(path.join(dir, 't')).sort()) {
        let b = fs.readFileSync(path.join(dir, 't', f)); if (b[0] === 0x1f) b = zlib.gunzipSync(b);
        let k = 8; const cx = b.readFloatLE(k), cz = b.readFloatLE(k + 4); k += 8;
        for (let n = b.readUInt8(k++); n > 0; n--) { k++; const nv = b.readUInt32LE(k), ni = b.readUInt32LE(k + 4); k += 8 + nv * 6 + ni * 2; }      // the ground
        k += 4 + b.readUInt32LE(k) * 12;
        let n = b.readUInt32LE(k); k += 4;
        for (; n > 0; n--) {
            const c = b.readUInt8(k), fr = b.readUInt8(k + 1), p = [], fs2 = [], fy = []; k += 2;
            for (let i = 0; i < c; i++, k += 4) p.push([cx + b.readInt16LE(k) / 100, cz + b.readInt16LE(k + 2) / 100]);
            for (let i = 0; i < fr; i++, k += 3) { fs2.push(b.readUInt8(k)); fy.push(b.readInt16LE(k + 1) / 100); }
            lots.push({ p, n: b.readUInt8(k), y0: b.readInt16LE(k + 1) / 100, d: b.readUInt8(k + 3) >> 4, seed: b.readUInt32LE(k + 4), f: fs2, fy }); k += 12;
        }
    }
    return lots;
}
