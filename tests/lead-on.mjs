// The traffic's street network (src/world/streets.js), on the map as built: no car may turn into a street that leads nowhere, and Tangier's busy small streets lead on at both ends.
// node tests/lead-on.mjs [city] (no browser, ~2 s)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), D = process.argv[2] || path.join(ROOT, 'assets/city');
const any = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any, set: () => true });
globalThis.document ??= any; globalThis.window ??= globalThis; globalThis.location ??= { search: '', hostname: '' }; globalThis.localStorage ??= any;
const { lively } = await import('../src/world/landmarks.js'), { cutAtJoins, connect, leadOn } = await import('../src/world/streets.js');
const I = JSON.parse(fs.readFileSync(D + '/index.json')), raw = fs.readFileSync(D + '/roads.bin'), b = raw[0] === 0x1f ? zlib.gunzipSync(raw) : raw, roads = [];
let k = 8, fails = 0; const check = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) fails++; };
for (let r = 0, n = b.readUInt32LE(4); r < n; r++) {
    const np = b.readUInt16LE(k), cls = b.readUInt8(k + 2), hw = b.readUInt8(k + 3) / 10, fl = b.readUInt8(k + 4), nm = I.names[b.readUInt16LE(k + 6)]; k += 8;
    let x = Math.round(b.readFloatLE(k) * 10), z = Math.round(b.readFloatLE(k + 8) * 10); const p = new Float32Array(np * 3); p[0] = x / 10; p[1] = b.readFloatLE(k + 4); p[2] = z / 10; k += 12;
    for (let i = 1; i < np; i++, k += 6) { x += b.readInt16LE(k); z += b.readInt16LE(k + 2); p[i * 3] = x / 10; p[i * 3 + 1] = b.readInt16LE(k + 4) / 100; p[i * 3 + 2] = z / 10; }
    const q = { p, hw, cls, one: fl & 1, ra: fl >> 1 & 1, steps: fl >> 2 & 1, lane: fl >> 3 & 1, name: Array.isArray(nm) ? nm[0] : nm || '', idx: r, busy: 0, len: 0, conn: null, on: 0, at: 0, cut: 0, tail: null };
    q.x0 = q.z0 = 1e9; q.x1 = q.z1 = -1e9; for (let i = 0; i < p.length; i += 3) { q.x0 = Math.min(q.x0, p[i]); q.x1 = Math.max(q.x1, p[i]); q.z0 = Math.min(q.z0, p[i + 2]); q.z1 = Math.max(q.z1, p[i + 2]); } roads.push(q);
}
for (const r of roads) r.busy = lively(r) ? 1 : 0;
const before = roads.length, total = l => l.reduce((s, r) => { for (let i = 3; i < r.p.length; i += 3) s += Math.hypot(r.p[i] - r.p[i - 3], r.p[i + 2] - r.p[i - 1]); return s; }, 0), m0 = total(roads), t0 = performance.now(), cuts = cutAtJoins(roads), tc = performance.now(), m1 = total(roads);
const drive = roads.filter(r => (r.cls <= 4 || r.busy) && r.p.length >= 6); const td = performance.now(); connect(drive); const t1 = performance.now(), shut = leadOn(drive), t2 = performance.now();
check(cuts > 0 && cuts < 60 && roads.length === before + cuts && Math.abs(m1 - m0) < cuts * 0.3, `streets cut where a busy small one runs into their middle: ${cuts} (length ${m0.toFixed(0)} -> ${m1.toFixed(0)} m, ${(tc - t0).toFixed(0)} ms; the ends joined in ${(t1 - td).toFixed(0)} ms)`);
check(roads.slice(0, before).every((r, i) => r.idx === i), 'every street kept its number');
const why = (r, e) => r.conn[e].some((q, i, c) => i % 2 === 0 && q !== r && !(c[i + 1] === 1 && q.one));                  // (0.84.0's question: is there any street at that end)
let held = 0; for (const r of drive) for (let e = 0; e < 2; e++) if (!(r.one && e === 0) && why(r, e) && !(r.on >> e & 1)) held++;
console.log(`     ${drive.length} streets for cars; ends that looked open and led nowhere: ${held} (${shut} ends shut, ${(t2 - t1).toFixed(0)} ms)`);
const bad = []; for (const r of drive) for (let e = 0; e < 2; e++) if (r.on >> e & 1 && !r.conn[e].some((q, i, c) => i % 2 === 0 && q !== r && q.on >> (1 - c[i + 1]) & 1 && !(c[i + 1] === 1 && q.one))) bad.push(r.idx);
check(!bad.length, 'wherever a car may go on, it can go on from there too ' + bad.slice(0, 5).join(' '));
for (const [name, min] of [['Rue Portugal', 320], ['Rue de la Kasbah', 640], ["Rue Assad Ibn Al Farrat", 320], ["Rue d'Italie", 200], ['Rue de la Plage', 200]]) {
    const L = drive.filter(r => r.busy && r.name === name), on = L.filter(r => r.one ? r.on & 2 : r.on), len = on.reduce((s, r) => s + r.len, 0);
    check(len >= min, `${name}: ${len.toFixed(0)} m with traffic that finds its way on (${L.map(r => r.idx + (r.one ? '>' : '') + ':' + r.on).join(' ')})`);
}
const off = drive.filter(r => r.busy && !(r.one ? r.on & 2 : r.on)); check(!off.some(r => r.len > 60), 'busy small streets with no way on: ' + (off.map(r => `${r.idx} ${r.name || '-'} ${r.len.toFixed(0)} m`).join(', ') || 'none'));
if (process.argv.includes('--cuts')) for (const r of roads) if (r.cut & 1) console.log('     cut', r.p[0].toFixed(0), r.p[2].toFixed(0), r.name, 'c' + r.cls);
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
