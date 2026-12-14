// A town's road network (tools/lib/towns.mjs) from its OpenStreetMap data (data/osm/towns/<id>.json, tools/osm-towns.mjs),
// in the same form as Tangier's (tools/import-roads.mjs -> data/city): pieces between junctions, smoothed, a sample every
// ~4 m, heights from the town's ground (data/osm/towns/<id>-ground.bin) blurred, the height profiles smoothed the same way.
//   node tools/import-town.mjs <id>   -> data/towns/<id>/net.json + net.bin (the town's frame: x east, z south, m from its centre)
// net.json edges: [id, off, n, a, b, hw, cls, one, ra, lim, name, br, pv, fl, osm]; junctions [x, z, r, y] (as data/city);
// cls 0 trunk .. 5 residential, 6 living street / service / track, 7 lane (no cars). Data (c) OpenStreetMap contributors, ODbL 1.0.
import fs from 'node:fs';
import { TOWNS, frameOf, boxOf } from './lib/towns.mjs';

const id = process.argv[2], T = TOWNS.find(q => q.id === id);
if (!T) { console.log('usage: node tools/import-town.mjs <' + TOWNS.map(q => q.id).join('|') + '>'); process.exit(1); }
const t0 = Date.now();
const osm = JSON.parse(fs.readFileSync(`data/osm/towns/${id}.json`, 'utf8'));
const F = frameOf({ c: osm.c }), [BX0, BZ0, BX1, BZ1] = boxOf(T);
const inBox = (x, z, m) => x > BX0 + m && x < BX1 - m && z > BZ0 + m && z < BZ1 - m;
// (0.60.0) the countryside's places inside the map (tools/lib/towns.mjs spots: the douar): [x, z, r] in the town's frame
const SPOTS = (T.spots || []).map(q => { const [x, z] = F.toXZ(q.c[0], q.c[1]); return { ...q, x, z }; });
const PAVE_BASE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3 };

// ---------------------------------------------------------------- the ground (16 m) blurred
const gb = fs.readFileSync(`data/osm/towns/${id}-ground.bin`), gh = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + 20));
const GX0 = gh[0], GZ0 = gh[1], GC = gh[2], GNX = gh[3] | 0, GNZ = gh[4] | 0;
const GI = new Int16Array(gb.buffer.slice(gb.byteOffset + 20, gb.byteOffset + 20 + GNX * GNZ * 2));
let HF = new Float32Array(GNX * GNZ);
for (let i = 0; i < HF.length; i++) HF[i] = Math.max(1.2, GI[i] / 10);
function blur(src, r) {
    const k = []; let s = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * (r / 2) ** 2)); k.push(v); s += v; }
    for (let i = 0; i < k.length; i++) k[i] /= s;
    const t = new Float32Array(src.length), o = new Float32Array(src.length);
    for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) { let a = 0; for (let q = -r; q <= r; q++) a += src[j * GNX + Math.max(0, Math.min(GNX - 1, i + q))] * k[q + r]; t[j * GNX + i] = a; }
    for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) { let a = 0; for (let q = -r; q <= r; q++) a += t[Math.max(0, Math.min(GNZ - 1, j + q)) * GNX + i] * k[q + r]; o[j * GNX + i] = a; }
    return o;
}
HF = blur(blur(HF, 2), 2);
function field(x, z) {
    const fx = (x - GX0) / GC, fz = (z - GZ0) / GC;
    const i = Math.max(0, Math.min(GNX - 2, Math.floor(fx))), j = Math.max(0, Math.min(GNZ - 2, Math.floor(fz)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j)), g = (ii, jj) => HF[jj * GNX + ii];
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}

// ---------------------------------------------------------------- names, the old town (medina: lanes kept, narrow streets)
const names = [['', '']], nameIdx = new Map([['|', 0]]);
const nameOf = (fr, ar) => { if (!fr && !ar) return 0; const k = (fr || '') + '|' + (ar || ''); if (!nameIdx.has(k)) { nameIdx.set(k, names.length); names.push([fr || '', ar || '']); } return nameIdx.get(k); };
const MEDINA = [];
const MED_RE = /m[ée]dina|kasbah|qasba|المدينة|القصبة/i;
for (const a of osm.areas) if (a.g && MED_RE.test(a.n + ' ' + a.nar) && /residential|square|historic|^$/.test(a.k)) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let k = 0; k < a.g.length; k += 2) { const [x, z] = F.toXZ(a.g[k], a.g[k + 1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 - x0 < 1500 && z1 - z0 < 1500) MEDINA.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(x1 - x0, z1 - z0) / 2 + 20 });
}
for (const p of osm.pois) if (/^(p:(quarter|neighbourhood|suburb)|h:)/.test(p.k) && MED_RE.test(p.n + ' ' + p.nar)) { const [x, z] = F.toXZ(p.p[0], p.p[1]); if (!MEDINA.some(m => Math.hypot(m.x - x, m.z - z) < m.r)) MEDINA.push({ x, z, r: 220 }); }
const inMedina = (x, z) => MEDINA.some(m => Math.hypot(m.x - x, m.z - z) < m.r);
console.log(id, 'old town zones', MEDINA.map(m => [m.x | 0, m.z | 0, m.r | 0].join(',')).join(' ') || 'none');

// ---------------------------------------------------------------- ways -> node graph -> pieces between junctions
const STREET = { residential: 5, living_street: 6, unclassified: 4, tertiary: 3, tertiary_link: 3, secondary: 2, secondary_link: 2, primary: 1, primary_link: 1,
    trunk: 0, trunk_link: 0, motorway: 0, motorway_link: 1, service: 6, track: 6, road: 5 };
const LANE = { footway: 1, path: 1, pedestrian: 1, steps: 1 };
const ways = [];
// (0.60.0) a track is kept inside a spot (the douar's lanes) and on the shortest way by road and track from the town's centre to
// each spot (so a car gets there), the rest of the tracks into the fields are left out
const ONPATH = new Set();
if (SPOTS.length) {
    const G = new Map(), node = (k) => { let n = G.get(k); if (!n) G.set(k, n = { k, e: [] }); return n; };
    for (const w of osm.roads) {
        if (w.tu || w.a || STREET[w.h] == null || w.h === 'motorway' || w.h === 'motorway_link') continue;
        const cost = w.h === 'track' ? 1.6 : /^(residential|service|living_street|road)$/.test(w.h) ? 1.15 : 1;
        for (let k = 2; k < w.g.length; k += 2) {
            const a = w.g[k - 2].toFixed(6) + ',' + w.g[k - 1].toFixed(6), b = w.g[k].toFixed(6) + ',' + w.g[k + 1].toFixed(6);
            const [ax, az] = F.toXZ(w.g[k - 2], w.g[k - 1]), [bx, bz] = F.toXZ(w.g[k], w.g[k + 1]); if (!inBox(ax, az, 30) || !inBox(bx, bz, 30)) continue;
            const A = node(a), B = node(b); A.x = ax; A.z = az; B.x = bx; B.z = bz;
            const L = Math.hypot(bx - ax, bz - az) * cost; A.e.push([B, L, w.id]); if (w.o !== 1) B.e.push([A, L, w.id]); else B.e.push([A, L * 3, w.id]);
        }
    }
    const nearest = (x, z) => { let best = null, bd = 1e9; for (const n of G.values()) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } } return best; };
    const start = nearest(0, 0);
    // Dijkstra from the centre (a binary heap)
    const dist = new Map([[start, 0]]), from = new Map(), H = [[0, start]];
    const push = (v) => { H.push(v); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return top; };
    while (H.length) { const [d, n] = pop(); if (d > dist.get(n)) continue; for (const [m, L, wid] of n.e) { const nd = d + L; if (nd < (dist.has(m) ? dist.get(m) : 1e18)) { dist.set(m, nd); from.set(m, [n, wid]); push([nd, m]); } } }
    for (const q of SPOTS) {
        let best = null, bd = 1e18;   // the reachable node nearest the spot's pin
        for (const [n] of dist) { const d = Math.hypot(n.x - q.x, n.z - q.z); if (d < bd) { bd = d; best = n; } }
        let n = best, km = 0; while (n && from.has(n)) { const [p, wid] = from.get(n); ONPATH.add(wid); km += Math.hypot(n.x - p.x, n.z - p.z); n = p; }
        console.log(id, q.id, 'reached by road from the centre:', (km / 1000).toFixed(1) + ' km, the nearest street', bd.toFixed(0) + ' m from the pin');
    }
}
function keepTrack(w) {
    if (ONPATH.has(w.id)) return true;
    for (let k = 0; k < w.g.length; k += 2) { const [x, z] = F.toXZ(w.g[k], w.g[k + 1]); if (SPOTS.some(q => Math.hypot(q.x - x, q.z - z) < q.r)) return true; }
    return false;
}
for (const w of osm.roads) {
    if (w.tu || w.a) continue;
    if (STREET[w.h] != null) {
        if (w.h === 'service' && /parking_aisle|driveway|drive-through|emergency_access/.test(w.s)) continue;
        if (w.h === 'track' && !w.n && !keepTrack(w)) continue;                     // (tracks into the fields; a douar's own lanes are tracks)
        ways.push({ ...w, lane: false });
    } else if (LANE[w.h]) ways.push({ ...w, o: 0, lane: true });
}
const nodes = new Map(), runs = [];
for (const w of ways) {
    let run = [];
    const flush = () => { if (run.length > 1) runs.push({ w, keys: run }); run = []; };
    for (let k = 0; k < w.g.length; k += 2) {
        const key = w.g[k].toFixed(6) + ',' + w.g[k + 1].toFixed(6), [x, z] = F.toXZ(w.g[k], w.g[k + 1]);
        if (!inBox(x, z, 30)) { flush(); continue; }
        if (!nodes.has(key)) nodes.set(key, { x, z, links: new Set(), ways: new Set() });
        if (run.length && run[run.length - 1] === key) continue;
        run.push(key);
    }
    flush();
}
for (const R of runs) for (let k = 0; k < R.keys.length; k++) {
    const n = nodes.get(R.keys[k]); n.ways.add(R.w);
    if (k > 0) { n.links.add(R.keys[k - 1]); nodes.get(R.keys[k - 1]).links.add(R.keys[k]); }
}
const isJ = n => n.links.size !== 2 || n.ways.size > 1;
let parts = [];
for (const R of runs) {
    let cur = [R.keys[0]];
    for (let k = 1; k < R.keys.length; k++) {
        cur.push(R.keys[k]);
        if (isJ(nodes.get(R.keys[k])) || k === R.keys.length - 1) { if (cur.length > 1) parts.push({ w: R.w, ka: cur[0], kb: cur[cur.length - 1], pts: cur.map(q => ({ x: nodes.get(q).x, z: nodes.get(q).z })) }); cur = [R.keys[k]]; }
    }
}
const len = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return l; };
// classes and widths (a medina's streets are narrow; lanes only in the medina, plus pedestrian streets and steps)
for (const e of parts) {
    const w = e.w, mid = e.pts[e.pts.length >> 1], med = inMedina(mid.x, mid.z);
    if (!w.lane) {
        e.cls = STREET[w.h];
        const lanes = w.l || 0;
        e.hw = e.cls === 5 ? (med ? 2.4 : w.n ? 3.6 : 3.0) : e.cls === 6 ? (w.h === 'track' ? 2.4 : med ? 2.0 : 2.6) : e.cls === 4 ? 3.4 : [6, 5.6, 5, 4.2][e.cls];
        if (lanes >= 4 && e.cls <= 2) e.hw = Math.max(e.hw, 7);
        e.pv = e.cls <= 3 ? PAVE_BASE[e.cls] - (e.cls <= 1 ? 1 : 0) : e.cls === 4 ? 2.2 : e.cls === 5 ? (med ? 0.9 : 1.6) : w.h === 'track' ? 0.4 : 0.9;
        e.fl = 4; e.one = w.o ? 1 : 0;
        if (w.o === -1) e.pts.reverse(), [e.ka, e.kb] = [e.kb, e.ka];
        e.lim = [80, 60, 60, 50, 40, 30, 20][e.cls];
        e.ra = w.j === 'roundabout' ? 1 : 0;
        if (w.h === 'track' && SPOTS.length && keepTrack(w)) { e.cls = 4; e.lim = 30; }   // (0.61.0: the way to a douar and its lanes on the GPS's and the traffic's network (cls <= 4), still a track's width)
        // (0.62.0, owner: "the village has only one asphalt road, the one going through the whole village; the other routes are not
        // asphalt and a vehicle rarely goes in them") the way in from the paved roads, on through the douar, is its one asphalt road;
        // its other lanes are dirt (flag 16: no asphalt, no pavement, drawn as earth; the traffic rarely turns in)
        if (w.h === 'track' && SPOTS.length && keepTrack(w)) { if (ONPATH.has(w.id)) { e.hw = 2.9; e.pv = 0.6; e.lim = 40; } else { e.hw = 2.0; e.pv = 0.8; e.fl |= 16; e.lim = 20; } }
    } else {
        if (!med && w.h !== 'pedestrian' && w.h !== 'steps') { e.drop = true; continue; }
        e.cls = 7; e.hw = w.h === 'pedestrian' ? 2.6 : w.h === 'steps' ? 1.3 : 1.5; e.pv = 0; e.fl = 4 | 2 | (w.h === 'steps' ? 1 : 0); e.one = 0; e.lim = 0; e.ra = 0;
    }
}
parts = parts.filter(e => !e.drop);
// islands and stubs: a group of pieces joined nowhere and under 300 m goes; dead-end stubs under 10 m go
for (let pass = 0; pass < 2; pass++) {
    const deg = new Map();
    for (const e of parts) for (const k of [e.ka, e.kb]) deg.set(k, (deg.get(k) || 0) + 1);
    parts = parts.filter(e => len(e.pts) >= 10 || !(deg.get(e.ka) === 1 || deg.get(e.kb) === 1));
}
{
    const up = new Map(), find = k => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; };
    for (const e of parts) for (const k of [e.ka, e.kb]) if (!up.has(k)) up.set(k, k);
    for (const e of parts) up.set(find(e.ka), find(e.kb));
    const grp = new Map();
    for (const e of parts) { const r = find(e.ka); grp.set(r, (grp.get(r) || 0) + len(e.pts)); }
    let main = null, best = 0; for (const [k, L] of grp) if (L > best) { best = L; main = k; }
    const before = parts.length;
    parts = parts.filter(e => { const r = find(e.ka); return r === main || grp.get(r) >= 300; });
    console.log('islands left out:', before - parts.length, 'pieces; main network', (best / 1000).toFixed(1), 'km');
}

// ---------------------------------------------------------------- shape (smoothed, resampled), heights, junctions
function resample(pts, step) {
    let L = 0; const cum = [0];
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); cum.push(L); }
    const n = Math.max(1, Math.round(L / step)), out = [];
    let j = 0;
    for (let k = 0; k <= n; k++) {
        const s = L * k / n;
        while (j < pts.length - 2 && cum[j + 1] < s) j++;
        const seg = cum[j + 1] - cum[j] || 1, t = Math.max(0, Math.min(1, (s - cum[j]) / seg));
        out.push({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * t, z: pts[j].z + (pts[j + 1].z - pts[j].z) * t });
    }
    return out;
}
function smooth(p, r, it) {
    for (let k = 0; k < it; k++) {
        const q = p.map(o => ({ ...o }));
        for (let i = 1; i < p.length - 1; i++) {
            const rr = Math.min(r, i, p.length - 1 - i);
            let sx = 0, sz = 0, n = 0;
            for (let j = -rr; j <= rr; j++) { sx += p[i + j].x; sz += p[i + j].z; n++; }
            q[i].x = sx / n; q[i].z = sz / n;
        }
        p = q;
    }
    return p;
}
const E = [], J = [], JK = new Map();
function junctionAt(key, x, z) { if (!JK.has(key)) { JK.set(key, J.length); J.push({ x, z, r: 0, y: field(x, z), edges: [] }); } return JK.get(key); }
for (const e of parts) {
    let p = resample(e.pts, 1);
    p = e.cls === 7 ? smooth(p, 2, 2) : smooth(p, 3, 3);
    p = resample(p, e.cls === 7 ? 3 : 4);
    if (p.length < 2) continue;
    for (const q of p) q.y = field(q.x, q.z);
    const a = junctionAt(e.ka, p[0].x, p[0].z), b = junctionAt(e.kb, p[p.length - 1].x, p[p.length - 1].z);
    if (a === b && len(p) < 30) continue;
    const ei = E.length; J[a].edges.push(ei); J[b].edges.push(ei);
    E.push({ osm: e.w.id, g: -1, a, b, hw: +e.hw.toFixed(2), cls: e.cls, one: e.one, ra: e.ra, lim: e.lim, name: nameOf(e.w.n, e.w.nar), br: e.w.br ? 1 : 0, pv: e.pv, fl: e.fl, pts: p });
}
// the junctions' ends sit exactly on the junction (resampling keeps the ends)
for (const j of J) {
    const st = j.edges.map(i => E[i]).filter(e => e.cls !== 7);
    j.r = j.edges.length >= 3 && st.length ? Math.max(...st.map(e => e.hw)) + 1.2 : 0;
}
// the height profiles smoothed (as tools/import-roads.mjs 0.10.10)
{
    const PROF_R = 14;
    const arc = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return c; };
    const smoothY = (e, it) => {
        const p = e.pts, n = p.length; if (n < 3) return;
        const c = e.cum || (e.cum = arc(p)), y = new Float64Array(n);
        for (let k = 0; k < it; k++) {
            for (let i = 0; i < n; i++) y[i] = p[i].y;
            for (let i = 0; i < n; i++) {
                let sw = 0, sy = 0;
                for (let j = i; j >= 0 && c[i] - c[j] <= PROF_R; j--) { const w = 1 - (c[i] - c[j]) / (PROF_R + 1e-9) + 0.05; sw += w; sy += w * y[j]; }
                for (let j = i + 1; j < n && c[j] - c[i] <= PROF_R; j++) { const w = 1 - (c[j] - c[i]) / (PROF_R + 1e-9) + 0.05; sw += w; sy += w * y[j]; }
                p[i].y = sy / sw;
            }
        }
    };
    for (const e of E) e.cum = arc(e.pts);
    for (let round = 0; round < 3; round++) {
        for (const e of E) smoothY(e, 2);
        for (let ji = 0; ji < J.length; ji++) {
            const j = J[ji]; if (!j.edges.length) continue;
            let sy = 0, n = 0; for (const ei of j.edges) { const e = E[ei]; if (e.a === ji) { sy += e.pts[0].y; n++; } if (e.b === ji) { sy += e.pts[e.pts.length - 1].y; n++; } }
            if (n) j.y = sy / n;
        }
        for (const e of E) {
            const p = e.pts, c = e.cum, L = c[c.length - 1], B = Math.min(16, L / 2);
            for (const end of [0, 1]) {
                const q0 = p[end ? p.length - 1 : 0], dy = J[end ? e.b : e.a].y - q0.y; if (!dy) continue;
                for (let i = 0; i < p.length; i++) { const sd = end ? L - c[i] : c[i]; if (sd < B) { const k = 1 - sd / B; p[i].y += dy * k * k * (3 - 2 * k); } }
            }
        }
    }
    for (const e of E) delete e.cum;
}
// traffic lights: OpenStreetMap's signals within 18 m of a junction of 3+ streets
const lights = [];
for (const p of osm.pois) if (p.k === 'hw:traffic_signals') {
    const [x, z] = F.toXZ(p.p[0], p.p[1]); let bj = -1, bd = 18;
    J.forEach((j, ji) => { if (j.edges.length >= 3) { const d = Math.hypot(j.x - x, j.z - z); if (d < bd) { bd = d; bj = ji; } } });
    if (bj >= 0 && !lights.some(l => l.j === bj)) lights.push({ j: bj, off: (lights.length * 7) % 30 });
}
// named areas (districts, places to go): the town's neighbourhoods [x, z, name index, weight]
const areas = [];
for (const p of osm.pois) if (/^p:(suburb|neighbourhood|quarter|village|hamlet|locality)$/.test(p.k) && (p.n || p.nar)) {   // (0.60.0: and the villages round)
    const [x, z] = F.toXZ(p.p[0], p.p[1]); if (inBox(x, z, 0) && !SPOTS.some(q => Math.hypot(q.x - x, q.z - z) < q.r)) areas.push([+x.toFixed(1), +z.toFixed(1), nameOf(p.n, p.nar), 1]);
}
for (const q of SPOTS) areas.push([+q.x.toFixed(1), +q.z.toFixed(1), nameOf(q.fr, q.ar), 2]);   // (the douar: the owner's pin)

fs.mkdirSync(`data/towns/${id}`, { recursive: true });
let nS = 0; for (const e of E) nS += e.pts.length;
const bin = new Float32Array(nS * 3), rows = [];
let o = 0;
for (let i = 0; i < E.length; i++) {
    const e = E[i];
    rows.push([100000 + i, o / 3, e.pts.length, e.a, e.b, e.hw, e.cls, e.one, e.ra, e.lim, e.name, e.br, e.pv, e.fl, e.osm]);
    for (const q of e.pts) { bin[o++] = +q.x.toFixed(2); bin[o++] = +q.y.toFixed(2); bin[o++] = +q.z.toFixed(2); }
}
fs.writeFileSync(`data/towns/${id}/net.bin`, Buffer.from(bin.buffer));
fs.writeFileSync(`data/towns/${id}/net.json`, JSON.stringify({
    license: 'Streets: (c) OpenStreetMap contributors, ODbL 1.0. Heights: AWS Terrain Tiles.', town: id, c: osm.c,
    box: { x0: BX0, x1: BX1, z0: BZ0, z1: BZ1 }, step: 4, frame: 'x east, z south (m) from the town centre c (lat, lon)',
    edges: rows, junctions: J.map(j => [+j.x.toFixed(2), +j.z.toFixed(2), +j.r.toFixed(2), +j.y.toFixed(2)]),
    lights, areas, names, medina: MEDINA.map(m => [+m.x.toFixed(1), +m.z.toFixed(1), +m.r.toFixed(1)])
}));
const km = (f) => (E.filter(f).reduce((s, e) => s + len(e.pts), 0) / 1000).toFixed(1);
console.log(id, 'streets', E.length, '(' + km(() => true) + ' km, lanes', km(e => e.cls === 7) + ' km)', 'junctions', J.length, 'lights', lights.length, 'samples', nS, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
