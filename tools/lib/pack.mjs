// (0.71.0) packs: many small files in one, so the game stays under My PC's 4000 files for the USB copy (GUIDE sections 27 / 28:
// a whole-app zip of more files is refused, and a TV that missed the last 10 versions then never updates; owner 2026-12-16:
// "every time I open the game it starts to update from 0.55.2"). Read by src/engine/pack.js.
// Format 'SKP1': u32 magic, u32 n, n x (u8 name length, name utf8, u32 offset from the file's start, u32 length), then the files.
import fs from 'node:fs';
import path from 'node:path';

export const PACK_MAGIC = 0x31504B53;
export function packBytes(entries) {                                  // entries: [[name, Buffer]]
    let head = 8;
    const names = entries.map(([n]) => { const b = Buffer.from(n, 'utf8'); if (b.length > 255) throw new Error('pack name too long: ' + n); head += 1 + b.length + 8; return b; });
    const out = Buffer.alloc(head + entries.reduce((s, e) => s + e[1].length, 0));
    out.writeUInt32LE(PACK_MAGIC, 0); out.writeUInt32LE(entries.length, 4);
    let o = 8, at = head;
    entries.forEach(([, data], k) => {
        out.writeUInt8(names[k].length, o); names[k].copy(out, o + 1); o += 1 + names[k].length;
        out.writeUInt32LE(at, o); out.writeUInt32LE(data.length, o + 4); o += 8;
        data.copy(out, at); at += data.length;
    });
    return out;
}
export function readPack(buf) {                                        // -> Map name -> Buffer (checks)
    if (buf.readUInt32LE(0) !== PACK_MAGIC) throw new Error('not a pack');
    const n = buf.readUInt32LE(4), m = new Map();
    let o = 8;
    for (let k = 0; k < n; k++) {
        const L = buf.readUInt8(o), name = buf.toString('utf8', o + 1, o + 1 + L); o += 1 + L;
        const at = buf.readUInt32LE(o), len = buf.readUInt32LE(o + 4); o += 8;
        m.set(name, buf.subarray(at, at + len));
    }
    return m;
}

// a town's tiles (tools/build-town.mjs writes t/<i>_<j>.bin): grouped in blocks of B x B tiles, p/<I>_<J>.bin, I = floor(i / B);
// index.json gets "pack": B (src/world/world.js fetchTile). t/ goes. Tangier's own tiles (assets/city/t) are not packed.
export const TILE_PACK = 4;
export function packTown(dir, B = TILE_PACK) {
    const I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), groups = new Map();
    for (const [i, j] of I.tiles) {
        const k = Math.floor(i / B) + '_' + Math.floor(j / B);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push([i + '_' + j, fs.readFileSync(path.join(dir, 't', i + '_' + j + '.bin'))]);
    }
    fs.rmSync(path.join(dir, 'p'), { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'p'), { recursive: true });
    for (const [k, e] of groups) fs.writeFileSync(path.join(dir, 'p', k + '.bin'), packBytes(e));
    I.pack = B;
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(I));
    fs.rmSync(path.join(dir, 't'), { recursive: true, force: true });
    return { tiles: I.tiles.length, packs: groups.size };
}

// the people's and Salma's lines (tools/voices.py writes talk/<lang>_<who>_<line>.ogg): N lines a pack in the order of index.json's
// talk[lang][who], talk/p/<lang>_<who>_<n>.bin, n = floor(line's place / N); index.json gets "tpack": N (src/audio/voice.js)
export const TALK_PACK = 32;
export function packTalk(dir, N = TALK_PACK) {
    const ix = path.join(dir, 'index.json'), I = JSON.parse(fs.readFileSync(ix, 'utf8')), T = path.join(dir, 'talk');
    fs.rmSync(path.join(T, 'p'), { recursive: true, force: true });
    fs.mkdirSync(path.join(T, 'p'), { recursive: true });
    let packs = 0, lines = 0;
    for (const lang in I.talk) for (const who in I.talk[lang]) {
        const L = I.talk[lang][who];
        for (let c = 0; c * N < L.length; c++) {
            const e = L.slice(c * N, (c + 1) * N).map((k) => [k, fs.readFileSync(path.join(T, lang + '_' + who + '_' + k + '.ogg'))]);
            fs.writeFileSync(path.join(T, 'p', lang + '_' + who + '_' + c + '.bin'), packBytes(e));
            packs++; lines += e.length;
        }
    }
    for (const f of fs.readdirSync(T)) if (f.endsWith('.ogg')) fs.rmSync(path.join(T, f));
    I.tpack = N;
    fs.writeFileSync(ix, JSON.stringify(I));
    return { lines, packs };
}
