// Heights from the AWS Terrain Tiles (terrarium, zoom 14, public domain / open data: Mapzen, USGS, SRTM), asked for by the builders' data jobs (tools/ground-west.mjs)
import zlib from 'node:zlib';
export const Z = 14; const tiles = new Map();
function unfilter(raw, w, h, bpp) {                         // PNG scanline filters -> pixels
    const out = Buffer.alloc(w * h * bpp), stride = w * bpp;
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[dst + x - bpp] : 0, b = y ? out[dst - stride + x] : 0, c = y && x >= bpp ? out[dst - stride + x - bpp] : 0;
            let v = raw[src + x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
            out[dst + x] = v & 255;
        }
    }
    return out;
}
function decodePng(buf) {
    let p = 8, w = 0, h = 0, ct = 0; const idat = [];
    while (p < buf.length) {
        const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
        if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
        else if (type === 'IDAT') idat.push(d);
        p += 12 + len;
    }
    const bpp = ct === 6 ? 4 : 3;
    return { w, h, bpp, px: unfilter(zlib.inflateSync(Buffer.concat(idat)), w, h, bpp) };
}
async function tile(tx, ty) {
    const k = tx + '_' + ty;
    if (!tiles.has(k)) {
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`);
        if (!r.ok) throw new Error('terrain ' + k + ' ' + r.status);
        tiles.set(k, decodePng(Buffer.from(await r.arrayBuffer())));
    }
    return tiles.get(k);
}
export async function heightAt(lat, lon) {                          // bilinear in the tile's pixels
    const n = 2 ** Z, fx = (lon + 180) / 360 * n * 256;
    const s = Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), fy = (1 - s / Math.PI) / 2 * n * 256;
    const px = Math.floor(fx - 0.5), py = Math.floor(fy - 0.5), ax = fx - 0.5 - px, ay = fy - 0.5 - py;
    const v = async (X, Y) => { const T = await tile(Math.floor(X / 256), Math.floor(Y / 256)), i = ((Y & 255) * 256 + (X & 255)) * T.bpp;
        return T.px[i] * 256 + T.px[i + 1] + T.px[i + 2] / 256 - 32768; };
    return ((await v(px, py)) * (1 - ax) + (await v(px + 1, py)) * ax) * (1 - ay) + ((await v(px, py + 1)) * (1 - ax) + (await v(px + 1, py + 1)) * ax) * ay;
}
