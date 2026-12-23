// Everything that stands on the ground of the places made by hand (step 8: palms, lamps, benches, planters ...), against every house of the map: nothing stands in one.
// node tests/things.mjs [city] (no browser; ~3 s). Prints a free spot for each that is wrong.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), D = process.argv[2] || path.join(ROOT, 'assets/city');
const any = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any, set: () => true });
globalThis.document ??= any; globalThis.window ??= globalThis; globalThis.location ??= { search: '', hostname: '' }; globalThis.localStorage ??= any;
const { THINGS } = await import('../src/world/landmarks.js');
const G = new Map(), C = 32; let lots = 0;
for (const f of fs.readdirSync(D + '/t')) { const r = fs.readFileSync(D + '/t/' + f), b = r[0] === 0x1f ? zlib.gunzipSync(r) : r; let k = 8; const cx = b.readFloatLE(k), cz = b.readFloatLE(k + 4); k += 8;
    for (let n = b.readUInt8(k++); n > 0; n--) { k++; const nv = b.readUInt32LE(k), ni = b.readUInt32LE(k + 4); k += 8 + nv * 6 + ni * 2; } k += 4 + b.readUInt32LE(k) * 12;
    let n = b.readUInt32LE(k); k += 4; for (; n > 0; n--, lots++) { const c = b.readUInt8(k), fr = b.readUInt8(k + 1), p = []; k += 2; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < c; i++, k += 4) { const x = cx + b.readInt16LE(k) / 100, z = cz + b.readInt16LE(k + 2) / 100; p.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } k += fr * 3 + 12;
        for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const q = i + ',' + j; if (!G.has(q)) G.set(q, []); G.get(q).push(p); } } }
const inside = (x, z) => (G.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []).some(q => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; });
const clear = (x, z, m) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, c]) => inside(x + a, z + c)), bad = [];
for (const [k, x, z] of THINGS) if (inside(x, z)) { let to = ''; for (let r = 0.5; r < 14 && !to; r += 0.5) for (let a = 0; a < 6.28 && !to; a += 0.26) if (clear(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.9)) to = (x + Math.cos(a) * r).toFixed(1) + ',' + (z + Math.sin(a) * r).toFixed(1); bad.push(`${k} ${x},${z} -> ${to}`); }
const ok = lots > 1000 && THINGS.length > 500 && !bad.length; console.log((ok ? 'ok   ' : 'FAIL ') + `nothing stands in a house (${THINGS.length} things, ${lots} houses)` + (bad.length ? ' ' + bad.length + ':\n     ' + bad.join('\n     ') : '')); console.log(ok ? 'all passed' : '1 failed'); process.exit(ok ? 0 : 1);
