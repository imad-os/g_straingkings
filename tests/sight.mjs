// The line of sight (world.js sightBlocked, 0.82.0) on made-up houses against a sampling every 2 cm: node tests/sight.mjs
const CH = 64; let R = 7; const rnd = () => (R = (R * 16807) % 2147483647) / 2147483647;
const world = { bx: -256, bz: -256, chunks: [] }, CHM = new Map(), HIT = new Float32Array(3);
const src = (await import('node:fs')).readFileSync('src/world/world.js', 'utf8');
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const body = cut('const WIDE = []', 'function inLots(').replace(/export /g, '').replace(/const HIT = [^;]*;/, '');
const { sightBlocked, setReach } = new Function('world', 'CH', 'HIT', body + 'return { sightBlocked, setReach };')(world, CH, HIT);
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const ch = { cx: -256 + 64 * i + 32, cz: -256 + 64 * j + 32, gi: i, gj: j, lots: [], lx0: 1e9, lz0: 1e9, lx1: -1e9, lz1: -1e9 };
  for (let k = 0; k < 7; k++) { const x = ch.cx + (rnd() - 0.5) * 64, z = ch.cz + (rnd() - 0.5) * 64, a = rnd() * 3, w = 3 + rnd() * (k ? 8 : 40), d = 3 + rnd() * 8, c = Math.cos(a), s = Math.sin(a), p = []; for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) p.push(x + u * c - v * s, z + u * s + v * c);
    const xs = p.filter((_, q) => !(q & 1)), zs = p.filter((_, q) => q & 1); ch.lots.push({ p, y: rnd() * 3, n: 1 + (rnd() * 4 | 0), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }); }
  setReach(ch); world.chunks.push(ch); CHM.set(i * 4096 + j, ch); }
const inside = (x, y, z, all) => { for (const ch of world.chunks) { if (!all && ch !== CHM.get(Math.floor((x + 256) / 64) * 4096 + Math.floor((z + 256) / 64))) continue; for (const L of ch.lots) { if (y > L.y + 5.3 + (L.n - 1) * 3.1) continue; const q = L.p; let ins = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) ins = !ins; if (ins) return true; } } return false; };
let N = 4000, wrong = 0, thin = 0, far = 0, oldWrong = 0, blocked = 0; const rays = [];
for (let k = 0; k < N; k++) { const a = [(rnd() - 0.5) * 400, rnd() * 22, (rnd() - 0.5) * 400], h = rnd() * 6.28, l = 1 + rnd() * 70, b = [a[0] + Math.cos(h) * l, rnd() * 22, a[2] + Math.sin(h) * l]; rays.push([a, b]);
  const n = Math.max(1, Math.ceil(l / 0.8)); let t0 = -1, old = false; if (n > 1) for (let t = 1 / n; t <= 1 - 1 / n + 1e-12; t += 0.02 / l) if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, true)) { t0 = t; break; }
  for (let s = 1; s < n; s++) { const t = s / n; if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, false)) { old = true; break; } }
  const r = sightBlocked(...a, ...b); if (t0 >= 0) blocked++; if (old !== t0 >= 0) oldWrong++; if (r !== t0 >= 0) { if (r) thin++; else wrong++; } else if (r && Math.hypot(HIT[0] - a[0] - (b[0] - a[0]) * t0, HIT[2] - a[2] - (b[2] - a[2]) * t0) > 0.06) far++; }
let t = performance.now(); for (let q = 0; q < 50; q++) for (const [a, b] of rays) sightBlocked(...a, ...b); t = (performance.now() - t) / 50 / N * 1000;
console.log('rays', N, 'blocked', blocked, '| new: missed', wrong, 'extra (a corner under 2 cm)', thin, 'hit spot off', far, '| old wrong', oldWrong, '| new us a call', t.toFixed(2));
const ok = !wrong && thin <= 4 && !far; console.log((ok ? 'ok   ' : 'FAIL ') + 'the line of sight stops where the wall is'); console.log(ok ? 'all passed' : '1 failed'); process.exit(ok ? 0 : 1);
