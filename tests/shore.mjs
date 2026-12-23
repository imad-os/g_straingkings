// (0.76.0) the shore and the steps of the ground, worked out for every tile of the city (src/world/shore.js), no browser:
//   node tests/shore.mjs            every slope starts on drawn ground and ends under the sea, none lies over drawn ground, foam only on water,
//                                   no upright face taller than a cliff, no number that is not one; and how long a tile takes
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { shoreOf, risersOf } from '../src/world/shore.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LIST = process.argv.includes('--list');
let failed = 0; const ok = (n, c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (m ? ' (' + m + ')' : '')); if (!c) failed++; };
const src = fs.readFileSync(path.join(ROOT, 'src/world/world.js'), 'utf8');
const fn = (n) => { const a = src.indexOf('function ' + n + '('); let d = 0, i = src.indexOf('{', a); for (;; i++) { if (src[i] === '{') d++; if (src[i] === '}' && !--d) return src.slice(a, i + 1); } };
const { groundIndex, drawnAt, kind } = new Function('let drawnKind = 0;' + fn('groundIndex') + fn('drawnAt') + 'return { groundIndex, drawnAt, kind: () => drawnKind };')();
const file = (f) => { const b = fs.readFileSync(f), r = b[0] === 0x1f ? zlib.gunzipSync(b) : b; return r.buffer.slice(r.byteOffset, r.byteOffset + r.length); };
const DIR = process.env.CITY || path.join(ROOT, 'assets/city'), sea = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')).seaY;
const td = new DataView(file(path.join(DIR, 'terrain.bin'))), tx0 = td.getFloat32(0, true), tz0 = td.getFloat32(4, true), ts = td.getFloat32(8, true), nx = td.getUint16(12, true), nz = td.getUint16(14, true);
const th = (i, j) => td.getInt16(16 + (Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))) * 2, true) / 10;
const terAt = (x, z) => { const a = (x - tx0) / ts, b = (z - tz0) / ts, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (th(i, j) * (1 - u) + th(i + 1, j) * u) * (1 - v) + (th(i, j + 1) * (1 - u) + th(i + 1, j + 1) * u) * v; };
// (0.84.0) the open country: what is not drawn there is the sea (fieldIn in world.js)
const WILD = (JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')).wild || []).flat(), wildIn = (x, z) => { for (let i = 0; i < WILD.length; i += 4) if (x > WILD[i] && z > WILD[i + 1] && x < WILD[i + 2] && z < WILD[i + 3]) return true; return false; }, fieldIn = (cx, cz) => (x, z) => wildIn(x, z) && Math.abs(x - cx) < 128 && Math.abs(z - cz) < 128 ? sea : terAt(x, z);
// the boats' places (src/sim/boat.js): deep water under the boat and on its way out; [mooring][metres along the quay]
const MOORS = new Function('return ' + /MOORS = (\[\[.*?\]\]);/.exec(fs.readFileSync(path.join(ROOT, 'src/sim/boat.js'), 'utf8'))[1])();
const moorPts = (m, along) => { const l = Math.hypot(m[2], m[3]), a = m[2] / l, c = m[3] / l, r = []; for (const d of [1.6, 3, 5, 9, 14, 20]) for (const s of [-4, 0, 4]) r.push([m[0] - c * (along + s) + a * d, m[1] + a * (along + s) + c * d]); return r; };
const inTri = (P, i, x, z) => { const ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], cx = P[i + 6], cz = P[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return null; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; return u < 0 || v < 0 || w < 0 ? null : P[i + 1] * u + P[i + 4] * v + P[i + 7] * w; };
const ALONG = [-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24], shallow = MOORS.map(() => ALONG.map(() => 0));
const T = 256, R = { tiles: 0, coast: 0, sand: 0, rock: 0, foam: 0, ris: 0, bad: 0, over: 0, dry: 0, high: 0, tris: 0, ms: 0, worst: 0, rms: 0, rworst: 0, tall: 0, up: 0 }, RK = {}, spots = [];
for (const f of fs.readdirSync(path.join(DIR, 't'))) {
    const buf = file(path.join(DIR, 't', f)), dv = new DataView(buf); let o = 8; const cx = dv.getFloat32(o, true), cz = dv.getFloat32(o + 4, true); o = 16;
    const G = [], nm = dv.getUint8(o); o++;
    for (let m = 0; m < nm; m++) {
        const k = dv.getUint8(o), nv = dv.getUint32(o + 1, true), ni = dv.getUint32(o + 5, true); o += 9; const pos = new Float32Array(nv * 3);
        for (let i = 0; i < nv; i++, o += 6) { pos[i * 3] = cx + dv.getInt16(o, true) / 100; pos[i * 3 + 1] = dv.getInt16(o + 2, true) / 100; pos[i * 3 + 2] = cz + dv.getInt16(o + 4, true) / 100; }
        const idx = new Uint16Array(buf.slice(o, o + ni * 2)); o += ni * 2; G.push({ kind: k, pos, idx });
    }
    R.tiles++;
    const g = groundIndex(G, cx - T / 2, cz - T / 2), at = (x, z) => { const h = drawnAt(g, x, z); at.kind = kind(); return h; };
    let t0 = performance.now(); const sh = shoreOf(G, at, fieldIn(cx, cz), cx, cz, T / 2, sea); let dt = performance.now() - t0; R.ms += dt; R.worst = Math.max(R.worst, dt);
    MOORS.forEach((m, i) => { if (Math.abs(m[0] - cx) < 220 && Math.abs(m[1] - cz) < 220) ALONG.forEach((al, j) => { for (const [x, z] of moorPts(m, al)) { if (at(x, z) !== null) { shallow[i][j]++; continue; } if (sh) for (const q of sh.mesh) { let hit = false; for (let k = 0; k < q.pos.length; k += 9) { const y = inTri(q.pos, k, x, z); if (y !== null && y > sea - 1.05) { hit = true; break; } } if (hit) { shallow[i][j]++; break; } } } }); });
    if (sh) {
        R.coast++;
        for (const m of sh.mesh) {
            const P = m.pos; if (m.kind === 9) R.sand += P.length / 9; else R.rock += P.length / 9;
            if (m.kind === 10 && spots.length < 4000) spots.push([P[0], P[2]]);
            for (let i = 0; i < P.length; i += 9) {
                if (![...P.subarray(i, i + 9)].every(Number.isFinite)) R.bad++;
                const x = (P[i] + P[i + 3] + P[i + 6]) / 3, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3, h = at(x, z), y = (P[i + 1] + P[i + 4] + P[i + 7]) / 3; if (h !== null && y > h + 0.02) R.over++;
                if (Math.max(P[i + 1], P[i + 4], P[i + 7]) > sea + 7.1) R.high++;
            }
        }
        for (const q of sh.foam) { R.foam++; if (!q.every(Number.isFinite)) R.bad++; const x = (q[0] + q[2]) / 2 + (q[4] + q[6]) / 2 * (q[8] + 1), z = (q[1] + q[3]) / 2 + (q[5] + q[7]) / 2 * (q[8] + 1); if (at(x, z) !== null) R.dry++; }
    }
    const tris = []; G.forEach((m, i) => { for (let k = 0; k < m.idx.length; k += 3) tris.push(i, k); });
    t0 = performance.now(); const r = risersOf(G, tris, at, fieldIn(cx, cz), cx, cz, T / 2, sea); dt = performance.now() - t0; R.rms += dt; R.rworst = Math.max(R.rworst, dt); R.ris += r.length / 9; R.rmax = Math.max(R.rmax || 0, r.length / 9);
    for (let q = 0; q < r.length; q += 9) {
        for (let k = 0; k < 8; k++) if (!Number.isFinite(r[q + k])) R.bad++;
        const h = Math.max(r[q + 1] - r[q + 6], r[q + 4] - r[q + 7]); if (h > 14) R.tall++; if (r[q + 6] > r[q + 1] || r[q + 7] > r[q + 4]) R.up++;
        const key = r[q + 8] + (h < 0.14 ? 'a' : h < 0.35 ? 'b' : h < 1 ? 'c' : 'd'); RK[key] = (RK[key] || 0) + 1;
    }
}
console.log(JSON.stringify(R, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
if (LIST) { console.log('upright faces by kind and height (a < 14 cm, b < 35, c < 1 m, d):', JSON.stringify(RK)); const seen = new Set(); for (const [x, z] of spots) { const k = Math.round(x / 300) + ',' + Math.round(z / 300); if (!seen.has(k)) { seen.add(k); console.log('rocks near', x.toFixed(0), z.toFixed(0), spots.filter(p => Math.round(p[0] / 300) + ',' + Math.round(p[1] / 300) === k).length); } } }
if (LIST) MOORS.forEach((m, i) => console.log('mooring', i, ALONG.map((a, j) => a + ':' + shallow[i][j]).join('  ')));
ok('boats moored in deep water, the way out free', shallow.every(q => q[ALONG.indexOf(0)] === 0), shallow.map(q => q[ALONG.indexOf(0)]).join(', '));
ok('beaches found', R.coast > 5 && R.sand > 500, R.coast + ' tiles, ' + R.sand + ' triangles of sand');
ok('every number is one', R.bad === 0, R.bad);
ok('slopes start no higher than a low bank, no upright face upside down', R.high === 0 && R.up === 0, R.high + ', ' + R.up);
ok('slopes lie beside the drawn ground, not over it', R.over < (R.sand + R.rock) * 0.03, R.over);
ok('foam lies on water', R.dry < R.foam * 0.05 + 1, R.dry + ' of ' + R.foam);
ok('upright faces: enough, none taller than a cliff', R.ris > 5000 && R.tall < 60, R.ris + ', tall ' + R.tall);
ok('cheap', R.ms / R.tiles < 3 && R.rms / R.tiles < 6, (R.ms / R.tiles).toFixed(2) + ' + ' + (R.rms / R.tiles).toFixed(2) + ' ms a tile, worst ' + R.worst.toFixed(1) + ' / ' + R.rworst.toFixed(1));
console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
