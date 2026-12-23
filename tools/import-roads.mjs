// Our road network (DESIGN.md 2): g_taxi's network (data/taxi: the main and named streets, already fixed by its road
// bot) + the streets and lanes it left out, from OpenStreetMap (ODbL):
//   - data/osm/roads.json: the unnamed residential streets and the living streets (and any street piece g_taxi dropped)
//   - data/osm/extra.json (tools/osm-extra.mjs): lanes = the medina's footways, paths, pedestrian streets and steps;
//     elsewhere only pedestrian streets and steps (footways there are park paths and pavements)
// with the edits of data/road-edits.json. A street already in the network (within 3.5 m of its centre line) is not added
// twice; a new street that meets one ends on its centre line ("attached"); paths that run along a street (pavements
// mapped on their own), islands (< 300 m, attached nowhere) and dead-end stubs under 10 m are left out.
//   node tools/import-roads.mjs   -> data/city/net.json + net.bin (g_taxi's frame: x east, z south; a sample every ~4 m)
// net.json edges: [id, off, n, a, b, hw, cls, one, ra, lim, name, br, pv, fl, osm]; junctions [x, z, r, y];
// cls 0 trunk .. 5 residential, 6 living street, 7 lane (no cars: paved, no kerb); pv = pavement width each side (m);
// fl: 1 steps, 2 lane, 4 new (not in g_taxi), 8 attached at its start, 16 attached at its end.
import fs from 'node:fs';
import { toXY, ORIGIN, districts, inLand, CITY_BOX, loadGround } from './lib/city-common.mjs';

const t0 = Date.now();
const base = JSON.parse(fs.readFileSync('data/taxi/city.json', 'utf8'));
const nb = fs.readFileSync('data/taxi/net.bin'), NET = new Float32Array(nb.buffer.slice(nb.byteOffset, nb.byteOffset + nb.length));
const osm = JSON.parse(fs.readFileSync('data/osm/roads.json', 'utf8'));
const extra = JSON.parse(fs.readFileSync('data/osm/extra.json', 'utf8'));
const edits = fs.existsSync('data/road-edits.json') ? JSON.parse(fs.readFileSync('data/road-edits.json', 'utf8')) : {};
const districtAt = districts(base);                                   // game frame
const dist = (x, z) => districtAt(x - ORIGIN[0], z - ORIGIN[1]);
const BOX = CITY_BOX;                                                  // 0.9.0: g_taxi's box + the south-west (city-common LAND_RECTS)
const inBox = (x, z, m) => inLand(x, z, m);
const PAVE_BASE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3 };
const TOL = 3.5;                                                       // within this of a known street = the same street

// ---------------------------------------------------------------- the height field: the ground (12 m) blurred, the sea at 1.2 m
const gb = fs.readFileSync('data/taxi/ground.bin'), gh = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + 20));
const GX0 = gh[0], GZ0 = gh[1], GC = gh[2]; let GNX = gh[3] | 0, GNZ = gh[4] | 0;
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
HF = blur(blur(HF, 3), 2);
// outside g_taxi's grid: the south-west grid, blurred the same way (city-common loadGround); inside it exactly as before
const blurG = (G) => { const sv = [GNX, GNZ]; GNX = G.nx; GNZ = G.nz; const o = blur(blur(G.h, 3), 2); [GNX, GNZ] = sv; return o; };
const fieldSW = loadGround(fs, v => Math.max(1.2, v), blurG);
function field(x, z) {
    if (x < GX0 || z < GZ0 || x > GX0 + (GNX - 1) * GC || z > GZ0 + (GNZ - 1) * GC) return fieldSW(x, z);
    const fx = (x - GX0) / GC, fz = (z - GZ0) / GC;
    const i = Math.max(0, Math.min(GNX - 2, Math.floor(fx))), j = Math.max(0, Math.min(GNZ - 2, Math.floor(fz)));
    const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j)), g = (ii, jj) => HF[jj * GNX + ii];
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}

// ---------------------------------------------------------------- g_taxi's network (minus the edits' drops)
const names = base.names.map(n => Array.isArray(n) ? n : [n || '', '']);
const nameIdx = new Map(names.map((n, i) => [n[0] + '|' + n[1], i]));
const nameOf = (fr, ar) => { if (!fr && !ar) return 0; const k = (fr || '') + '|' + (ar || ''); if (!nameIdx.has(k)) { nameIdx.set(k, names.length); names.push([fr || '', ar || '']); } return nameIdx.get(k); };
const dropBase = new Set((edits.dropBase || []).map(d => d.edge));
const setBase = new Map((edits.set || []).filter(s => s.edge != null).map(s => [s.edge, s]));
const E = [];
for (const row of base.edges) {
    const [id, off, n, a, b, hw, cls, one, ra, lim, name, br] = row;
    if (dropBase.has(id)) continue;
    const pts = [];
    for (let k = 0; k < n; k++) pts.push({ x: NET[(off + k) * 3], y: NET[(off + k) * 3 + 1], z: NET[(off + k) * 3 + 2] });
    const e = { osm: 0, g: id, a, b, hw, cls, one, ra, lim, name, br, pv: PAVE_BASE[cls], fl: 0, pts };
    const s = setBase.get(id); if (s) Object.assign(e, s.cls != null ? { cls: s.cls } : {}, s.hw != null ? { hw: s.hw } : {}, s.one != null ? { one: s.one } : {});
    E.push(e);
}
const J = base.junctions.map(j => ({ x: j[0], z: j[1], r: j[2], y: j[3] }));
console.log('g_taxi:', E.length, 'streets,', J.length, 'junctions');

// segments of known streets in 8 m cells: the nearest point of the network (distance, edge, segment, t)
const SC = 8, SG = new Map();
function addSegs(e, ei) {
    const p = e.pts;
    for (let k = 1; k < p.length; k++) {
        const i0 = Math.floor(Math.min(p[k - 1].x, p[k].x) / SC), i1 = Math.floor(Math.max(p[k - 1].x, p[k].x) / SC);
        const j0 = Math.floor(Math.min(p[k - 1].z, p[k].z) / SC), j1 = Math.floor(Math.max(p[k - 1].z, p[k].z) / SC);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = i * 100000 + j; let l = SG.get(key); if (!l) SG.set(key, l = []); l.push(ei, k); }
    }
}
E.forEach(addSegs);
const NEAR = { d: 0, ei: -1, k: 0, t: 0, x: 0, z: 0, y: 0, dx: 0, dz: 0 };
function nearest(x, z, maxD, list) {
    NEAR.d = 1e9; NEAR.ei = -1;
    const r = Math.ceil(maxD / SC), ci = Math.floor(x / SC), cj = Math.floor(z / SC);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        const l = SG.get(i * 100000 + j); if (!l) continue;
        for (let q = 0; q < l.length; q += 2) {
            const e = (list || E)[l[q]], k = l[q + 1], a = e.pts[k - 1], b = e.pts[k];
            const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
            const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(px - x, pz - z);
            if (d < NEAR.d) { const L = Math.sqrt(l2); Object.assign(NEAR, { d, ei: l[q], k, t, x: px, z: pz, y: a.y + (b.y - a.y) * t, dx: dx / L, dz: dz / L }); }
        }
    }
    return NEAR.d <= maxD;
}

// ---------------------------------------------------------------- OpenStreetMap: ways -> node graph -> pieces between junctions
const STREET = { residential: 5, living_street: 6, unclassified: 4, tertiary: 3, tertiary_link: 3, secondary: 2, secondary_link: 2, primary: 1, primary_link: 1, trunk: 0, trunk_link: 0 };
const LANE = { footway: 1, path: 1, pedestrian: 1, steps: 1 };
const dropOsm = new Set((edits.drop || []).map(d => d.osm));
const setOsm = new Map((edits.set || []).filter(s => s.osm != null).map(s => [s.osm, s]));
const ways = [];
for (const w of osm.ways) if (STREET[w.h] != null && !w.tu && !dropOsm.has(w.id)) ways.push({ id: w.id, h: w.h, n: w.n, nar: w.nar, o: w.o, l: w.l, br: w.br, g: w.g, lane: false });
for (const w of edits.add || []) ways.push({ id: w.id, h: w.h, n: w.n || '', nar: '', o: 0, l: 0, br: 0, g: w.g, lane: false });        // (0.84.0: streets the open map does not have)
for (const w of extra.lanes) if (LANE[w.h] && !w.a && !w.tu && !dropOsm.has(w.id)) ways.push({ id: w.id, h: w.h, n: w.n, nar: w.nar, o: 0, l: 0, br: w.br, g: w.g, lane: true });
const nodes = new Map(), runs = [];
for (const w of ways) {
    let run = [];
    const flush = () => { if (run.length > 1) runs.push({ w, keys: run }); run = []; };
    for (let k = 0; k < w.g.length; k += 2) {
        const key = w.g[k].toFixed(5) + ',' + w.g[k + 1].toFixed(5), [x, z] = toXY(w.g[k], w.g[k + 1]);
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
const pieces = [];
for (const R of runs) {
    let cur = [R.keys[0]];
    for (let k = 1; k < R.keys.length; k++) {
        cur.push(R.keys[k]);
        if (isJ(nodes.get(R.keys[k])) || k === R.keys.length - 1) { if (cur.length > 1) pieces.push({ w: R.w, keys: cur }); cur = [R.keys[k]]; }
    }
}
console.log('OpenStreetMap:', ways.length, 'ways,', pieces.length, 'pieces between junctions');

// ---------------------------------------------------------------- the parts not in the network yet
function densify(pts, step) {           // [{x, z}] -> points no more than step apart
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / step));
        for (let s = 1; s <= n; s++) out.push({ x: a.x + (b.x - a.x) * s / n, z: a.z + (b.z - a.z) * s / n, node: s === n ? i : -1 });
    }
    out[0].node = 0;
    return out;
}
const len = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return l; };
const NEW = [];
let covered = 0;
for (const pc of pieces) {
    const pts = pc.keys.map(k => nodes.get(k)), S = densify(pts, 2);
    const cov = S.map(s => nearest(s.x, s.z, TOL));
    if (cov.every(Boolean)) { covered++; continue; }
    for (let i = 0; i < S.length;) {
        if (cov[i]) { i++; continue; }
        let j = i; while (j + 1 < S.length && !cov[j + 1]) j++;
        const seg = S.slice(i, j + 1).map(s => ({ x: s.x, z: s.z }));
        const e = { w: pc.w, pts: seg, ka: null, kb: null, attA: null, attB: null };
        if (i > 0) { nearest(S[i - 1].x, S[i - 1].z, TOL + 1); e.attA = { ...NEAR }; seg.unshift({ x: NEAR.x, z: NEAR.z }); } else e.ka = pc.keys[0];
        if (j < S.length - 1) { nearest(S[j + 1].x, S[j + 1].z, TOL + 1); e.attB = { ...NEAR }; seg.push({ x: NEAR.x, z: NEAR.z }); } else e.kb = pc.keys[pc.keys.length - 1];
        if (len(seg) >= 6) NEW.push(e);
        i = j + 1;
    }
}
console.log('already in the network:', covered, 'pieces; new parts:', NEW.length);

// streets first (classes, widths), then the lanes: a footway or path running along a street is its pavement, mapped apart
const isLane = e => e.w.lane;
for (const e of NEW) {
    const w = e.w, mid = e.pts[e.pts.length >> 1], d = dist(mid.x, mid.z), med = d === 'medina';
    e.district = d;
    if (!isLane(e)) {
        e.cls = STREET[w.h];
        e.hw = e.cls === 5 ? (med ? 2.4 : w.n ? 3.6 : 3.0) : e.cls === 6 ? (med ? 2.0 : 2.5) : e.cls === 4 ? 3.6 : [6, 5.6, 5, 4.2][e.cls];
        e.pv = e.cls <= 3 ? PAVE_BASE[e.cls] : e.cls === 4 ? 2.5 : e.cls === 5 ? (med ? 0.9 : 1.6) : 1.0;
        e.fl = 4; e.one = w.o ? 1 : 0;
        e.lim = [80, 60, 60, 50, 40, 30, 20][e.cls];
    } else {
        e.cls = 7; e.hw = w.h === 'pedestrian' ? 2.6 : w.h === 'steps' ? 1.3 : 1.5; e.pv = 0; e.fl = 4 | 2 | (w.h === 'steps' ? 1 : 0); e.one = 0; e.lim = 0;
    }
    const s = setOsm.get(w.id); if (s) { if (s.cls != null) e.cls = s.cls; if (s.hw != null) e.hw = s.hw; if (s.one != null) e.one = s.one; }
}
// lanes: medina = every kind; elsewhere pedestrian streets and steps only; none along a street (parallel, within its width + 8 m)
const streetsNew = NEW.filter(e => !isLane(e));
const ALL = E.concat(streetsNew.map(e => ({ hw: e.hw, pts: e.pts })));
SG.clear(); ALL.forEach(addSegs);
let alongDropped = 0, outsideDropped = 0;
const lanes = NEW.filter(e => {
    if (!isLane(e)) return false;
    if (e.district !== 'medina' && e.w.h !== 'pedestrian' && e.w.h !== 'steps') { outsideDropped++; return false; }
    if (e.w.h === 'steps' || e.w.h === 'pedestrian') return true;
    const S = densify(e.pts, 2);
    let along = 0;
    for (let i = 1; i < S.length; i++) {
        const dx = S[i].x - S[i - 1].x, dz = S[i].z - S[i - 1].z, l = Math.hypot(dx, dz) || 1;
        if (nearest(S[i].x, S[i].z, 16, ALL) && NEAR.d < ALL[NEAR.ei].hw + 8 && Math.abs((dx * NEAR.dx + dz * NEAR.dz) / l) > 0.85) along++;
    }
    if (along > (S.length - 1) * 0.5) { alongDropped++; return false; }
    return true;
});
console.log('lanes kept', lanes.length, '(left out:', alongDropped, 'along a street,', outsideDropped, 'outside the medina)');
let parts = streetsNew.concat(lanes);

// islands and stubs: pieces joined by their OpenStreetMap nodes; a group attached nowhere and under 300 m goes; dead-end
// stubs under 10 m go (twice: a stub can hide behind another)
for (let pass = 0; pass < 2; pass++) {
    const deg = new Map();
    for (const e of parts) for (const k of [e.ka, e.kb]) if (k) deg.set(k, (deg.get(k) || 0) + 1);
    parts = parts.filter(e => { const L = len(e.pts); if (L >= 10) return true; const fa = e.ka && deg.get(e.ka) === 1, fb = e.kb && deg.get(e.kb) === 1; return !(fa || fb); });
}
{
    const up = new Map(), find = k => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; };
    const keyOf = (e, i) => e[i ? 'kb' : 'ka'] || ('#' + parts.indexOf(e) + ':' + i);
    for (const e of parts) for (let i = 0; i < 2; i++) { const k = keyOf(e, i); if (!up.has(k)) up.set(k, k); }
    for (const e of parts) up.set(find(keyOf(e, 0)), find(keyOf(e, 1)));
    const grp = new Map();
    for (const e of parts) { const r = find(keyOf(e, 0)); let g = grp.get(r); if (!g) grp.set(r, g = { L: 0, att: false }); g.L += len(e.pts); if (e.attA || e.attB) g.att = true; }
    const before = parts.length;
    parts = parts.filter(e => { const g = grp.get(find(keyOf(e, 0))); return g.att || g.L >= 300; });
    console.log('islands left out:', before - parts.length, 'pieces');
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
const JK = new Map();                                  // OpenStreetMap node -> junction id
function junctionAt(key, x, z) { if (!JK.has(key)) { JK.set(key, J.length); J.push({ x, z, r: 0, y: field(x, z), edges: [] }); } return JK.get(key); }
for (const e of parts) {
    let p = resample(e.pts, 1);
    p = e.cls === 7 ? smooth(p, 2, 2) : smooth(p, 3, 3);
    p = resample(p, e.cls === 7 ? 3 : 4);
    if (p.length < 2) continue;
    const L = len(p);
    for (const q of p) q.y = field(q.x, q.z);
    // an attached end meets its street at the street's height, blended in over up to 40 m
    let acc = 0;
    const cum = p.map((q, i) => (acc += i ? Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0));
    const B = Math.min(40, L / 2);
    for (const [att, end] of [[e.attA, 0], [e.attB, 1]]) {
        if (!att) continue;
        const q0 = p[end ? p.length - 1 : 0], dy = att.y - q0.y;
        for (let i = 0; i < p.length; i++) { const s = end ? L - cum[i] : cum[i]; if (s < B) { const k = 1 - s / B; p[i].y += dy * k * k * (3 - 2 * k); } }
        q0.y = att.y;
    }
    const w = e.w, id = E.length;
    let a, b;
    if (e.attA) { a = J.length; J.push({ x: p[0].x, z: p[0].z, r: 0, y: p[0].y, edges: [] }); } else a = junctionAt(e.ka, p[0].x, p[0].z);
    if (e.attB) { b = J.length; J.push({ x: p[p.length - 1].x, z: p[p.length - 1].z, r: 0, y: p[p.length - 1].y, edges: [] }); } else b = junctionAt(e.kb, p[p.length - 1].x, p[p.length - 1].z);
    J[a].edges && J[a].edges.push(id); J[b].edges && J[b].edges.push(id);
    E.push({ osm: w.id, g: -1, a, b, hw: +e.hw.toFixed(2), cls: e.cls, one: e.one, ra: 0, lim: e.lim, name: nameOf(w.n, w.nar), br: w.br ? 1 : 0, pv: e.pv,
        fl: e.fl | (e.attA ? 8 : 0) | (e.attB ? 16 : 0), pts: p });
}
// new junctions of 3+ streets get a small rounded plaza (kerb corners); lanes and dead ends none
for (const j of J) if (j.edges) {
    const st = j.edges.map(i => E[i]).filter(e => e.cls !== 7);
    j.r = j.edges.length >= 3 && st.length ? Math.max(...st.map(e => e.hw)) + 1.2 : 0;
}

// 0.10.10 (the city bot's drive mode, bot_log/drive): the streets' height profiles smoothed. Each sample took the terrain's
// height under it (field), and the terrain is noisy at 4 m: 2,000 places where the slope jumped by over 10 % from one sample
// to the next (up to -57 % then +52 %), where the car crested and flew. Three rounds: each street's inner samples become a
// weighted mean of those within PROF_R m along it (its ends held at its junctions' heights), then each junction moves halfway
// to the mean of its streets' heights 8 m out. Then the ends attached mid-street take that street's new height, blended in
// over up to 40 m as before. Only heights change (no street moves: the layout and its ids stay).
{
    const PROF_R = 14;
    const arc = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); return c; };
    const smoothY = (e, it) => {                          // every sample (the ends too, from one side) the weighted mean within PROF_R m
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
    let before = 0, after = 0;
    const kinks = () => { let n = 0, ends = 0, lane = 0; for (const e of E) { const p = e.pts, c = e.cum || (e.cum = arc(p)); for (let i = 1; i < p.length - 1; i++) { const l1 = c[i] - c[i - 1], l2 = c[i + 1] - c[i]; if (l1 > 0.5 && l2 > 0.5 && Math.abs((p[i + 1].y - p[i].y) / l2 - (p[i].y - p[i - 1].y) / l1) > 0.1) { n++; if (i <= 2 || i >= p.length - 3) ends++; if (e.cls === 7) lane++; } } } return n + ' (near ends ' + ends + ', lanes ' + lane + ')'; };
    before = kinks();
    for (let round = 0; round < 3; round++) {
        for (const e of E) smoothY(e, 2);
        for (let ji = 0; ji < J.length; ji++) {                // a junction: the mean of its streets' ends
            const j = J[ji]; if (!j.edges || !j.edges.length) continue;
            let sy = 0, n = 0; for (const ei of j.edges) { const e = E[ei]; if (!e) continue; if (e.a === ji) { sy += e.pts[0].y; n++; } if (e.b === ji) { sy += e.pts[e.pts.length - 1].y; n++; } }
            if (n) j.y = sy / n;
        }
        for (const e of E) {                                  // each end eased onto its junction over its last 16 m
            const p = e.pts, c = e.cum, L = c[c.length - 1], B = Math.min(16, L / 2);
            for (const end of [0, 1]) {
                const q0 = p[end ? p.length - 1 : 0], dy = J[end ? e.b : e.a].y - q0.y; if (!dy) continue;
                for (let i = 0; i < p.length; i++) { const sd = end ? L - c[i] : c[i]; if (sd < B) { const k = 1 - sd / B; p[i].y += dy * k * k * (3 - 2 * k); } }
            }
        }
    }
    // the ends attached mid-street: that street's height there now (the nearest sample of another street within 4 m)
    const G = new Map(), gk = (x, z) => Math.floor(x / 8) * 100000 + Math.floor(z / 8);
    E.forEach((e, ei) => e.pts.forEach((q, i) => { const k = gk(q.x, q.z); let l = G.get(k); if (!l) G.set(k, l = []); l.push(ei, i); }));
    for (let ei = 0; ei < E.length; ei++) {
        const e = E[ei];
        for (const end of [0, 1]) {
            if (!(e.fl & (end ? 16 : 8))) continue;
            const p = e.pts, q0 = p[end ? p.length - 1 : 0]; let best = 16, by = null;
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = G.get(gk(q0.x, q0.z) + a * 100000 + b); if (!l) continue;
                for (let k = 0; k < l.length; k += 2) { if (l[k] === ei) continue; const q = E[l[k]].pts[l[k + 1]], d = (q.x - q0.x) ** 2 + (q.z - q0.z) ** 2; if (d < best) { best = d; by = q.y; } } }
            if (by === null) continue;
            const c = e.cum, L = c[c.length - 1], B = Math.min(40, L / 2), dy = by - q0.y;
            for (let i = 0; i < p.length; i++) { const sd = end ? L - c[i] : c[i]; if (sd < B) { const k = 1 - sd / B; p[i].y += dy * k * k * (3 - 2 * k); } }
            q0.y = by; J[end ? e.b : e.a].y = by;
        }
    }
    after = kinks();
    for (const e of E) delete e.cum;
    console.log('height profiles smoothed: slope jumps over 10 %', before, '->', after);
}

// 0.9.0: the streets that were there keep their order and ids (data/city/edges-ref.json, the network before the south-west):
// the city's props are placed street by street with one random sequence per tile, so the order is part of the layout
if (fs.existsSync('data/city/edges-ref.json')) {
    const f = v => Math.round(Math.fround(+v.toFixed(2)) * 10) / 10, key = e => { const p = e.pts, q = p[p.length - 1]; return f(p[0].x) + ',' + f(p[0].z) + ',' + f(q.x) + ',' + f(q.z) + ',' + p.length; };
    const list = JSON.parse(fs.readFileSync('data/city/edges-ref.json', 'utf8')), ref = new Map();
    list.forEach((k, i) => { if (!ref.has(k)) ref.set(k, []); ref.get(k).push(i); });       // (a few streets share their ends: in turn)
    const at = new Array(list.length).fill(null), rest = [];
    for (const e of E) { const q = ref.get(key(e)); if (q && q.length) at[q.shift()] = e; else rest.push(e); }
    const kept = at.filter(Boolean).length, order = new Map();
    // (an old street that is gone leaves its place empty: filled by the first new ones, so no id moves)
    const out = []; for (const e of at) out.push(e || rest.shift() || null);
    while (out.length && !out[out.length - 1]) out.pop();
    const all = out.concat(rest).filter(Boolean);
    all.forEach((e, i) => order.set(e, i));
    for (const j of J) if (j.edges) j.edges = j.edges.map(i => order.get(E[i]));
    E.length = 0; E.push(...all);
    console.log('streets kept in place', kept, 'of', list.length, '; new', all.length - kept);
}

// ---------------------------------------------------------------- write
fs.mkdirSync('data/city', { recursive: true });
let nS = 0; for (const e of E) nS += e.pts.length;
const bin = new Float32Array(nS * 3), rows = [];
let o = 0;
for (let i = 0; i < E.length; i++) {
    const e = E[i];
    rows.push([e.g >= 0 ? e.g : 100000 + i, o / 3, e.pts.length, e.a, e.b, e.hw, e.cls, e.one, e.ra, e.lim, e.name, e.br, e.pv, e.fl, e.osm]);
    for (const q of e.pts) { bin[o++] = +q.x.toFixed(2); bin[o++] = +q.y.toFixed(2); bin[o++] = +q.z.toFixed(2); }
}
fs.writeFileSync('data/city/net.bin', Buffer.from(bin.buffer));
fs.writeFileSync('data/city/net.json', JSON.stringify({
    license: 'Streets: (c) OpenStreetMap contributors, ODbL 1.0 (main and named streets through imad-os/g_taxi). Heights: AWS Terrain Tiles.',
    box: BOX, step: 4, frame: 'g_taxi: x east, z south (m) from 35.765 N 5.84 W; the game = minus ORIGIN',
    edges: rows, junctions: J.map(j => [+j.x.toFixed(2), +j.z.toFixed(2), +j.r.toFixed(2), +j.y.toFixed(2)]),
    lights: base.lights, areas: base.areas, names
}));
const km = (f) => (E.filter(f).reduce((s, e) => s + len(e.pts), 0) / 1000).toFixed(0);
console.log('streets', E.length, '(' + km(() => true) + ' km: g_taxi', km(e => !(e.fl & 4)), 'km, new streets', km(e => (e.fl & 4) && e.cls !== 7), 'km, lanes', km(e => e.cls === 7) + ' km)',
    'junctions', J.length, 'samples', nS, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
