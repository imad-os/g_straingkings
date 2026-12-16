// (0.71.0) packs: many small files in one (tools/lib/pack.mjs), so the game stays under My PC's 4000 files for the USB copy.
// 'SKP1': u32 magic, u32 n, n x (u8 name length, name, u32 offset, u32 length), then the files. A cache keeps the last few
// packs fetched (most recently used last); get() answers a copy of one file (decodeAudioData and unpack may take it over).
const MAGIC = 0x31504B53;
export function packIndex(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 8 || dv.getUint32(0, true) !== MAGIC) throw new Error('not a pack');
    const n = dv.getUint32(4, true), m = new Map(), td = new TextDecoder();
    let o = 8;
    for (let k = 0; k < n; k++) {
        const L = dv.getUint8(o), name = td.decode(new Uint8Array(buf, o + 1, L)); o += 1 + L;
        m.set(name, [dv.getUint32(o, true), dv.getUint32(o + 4, true)]); o += 8;
    }
    return m;
}
export function packCache(max) {
    const M = new Map();
    return {
        get(url, name) {
            let e = M.get(url);
            if (e) M.delete(url);
            else {
                e = fetch(url).then((r) => { if (!r.ok) throw new Error('pack ' + r.status); return r.arrayBuffer(); }).then((buf) => ({ buf, idx: packIndex(buf) }));
                const e0 = e; e.catch(() => { if (M.get(url) === e0) M.delete(url); });     // a failed pack is fetched again next time
            }
            M.set(url, e);
            while (M.size > max) M.delete(M.keys().next().value);
            return e.then(({ buf, idx }) => { const x = idx.get(name); if (!x || x[0] + x[1] > buf.byteLength) throw new Error('not in the pack: ' + name); return buf.slice(x[0], x[0] + x[1]); });
        },
        clear() { M.clear(); }
    };
}
