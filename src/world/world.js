// The look-test street (DESIGN.md 11b): one real area of Tangier built from assets/area/<name>.json.
// 64 m chunks; each has a base mesh (ground, curbs, road paint, lamps, palms: always drawn), a simple building mesh
// (LOD1, built at load) and a detailed one (LOD0, built near the camera a few at a time, dropped when far).
import { Builder, mesh, freeMesh } from '../engine/gl.js';
import { rng } from '../engine/math.js';
import { L, K } from './materials.js';
import { buildLot } from './facade.js';
import { lamp, palm } from './props.js';
import { buildCar, PAINTS, TAXI } from './car.js';

export const CH = 64;
export const world = { area: null, chunks: [], far: [], glow: null, cars: null, tour: null, half: 0 };

export async function loadArea(url, progress) {
    const A = await (await fetch(url)).json();
    world.area = A; world.half = A.half;
    const n = Math.ceil(A.half * 2 / CH);
    const chunks = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const cx = -A.half + (i + 0.5) * CH, cz = -A.half + (j + 0.5) * CH;
        chunks.push({ i, j, cx, cz, lots: [], base: new Builder(2048), baseA: new Builder(512), lod1: null, m0: null, m0a: null, mBase: null, mBaseA: null, has0: false });
    }
    const at = (x, z) => chunks[Math.max(0, Math.min(n - 1, Math.floor((z + A.half) / CH))) * n + Math.max(0, Math.min(n - 1, Math.floor((x + A.half) / CH)))];
    world.chunks = chunks; world.n = n; world.at = at;
    // ground: asphalt, sidewalks, yards (cut in 16 m cells by tools/build-area.mjs: small UVs)
    const ground = (G, layer, col) => {
        for (let t = 0; t < G.idx.length; t += 3) {
            const a = G.idx[t], c = G.idx[t + 1], d = G.idx[t + 2];
            const ch = at((G.pos[a * 3] + G.pos[c * 3] + G.pos[d * 3]) / 3, (G.pos[a * 3 + 2] + G.pos[c * 3 + 2] + G.pos[d * 3 + 2]) / 3);
            const b = ch.base, i0 = b.n;
            for (const k of [a, c, d]) b.v(G.pos[k * 3], G.pos[k * 3 + 1], G.pos[k * 3 + 2], 0, 1, 0, G.uv[k * 2], G.uv[k * 2 + 1], col[0], col[1], col[2], 245, layer, K.tex, 0, 0);
            b.tri(i0, i0 + 1, i0 + 2);
        }
    };
    ground(A.asphalt, L.asphalt, [150, 150, 152]); ground(A.sidewalk, L.paving, [222, 216, 204]); ground(A.yard, L.curb, [176, 170, 160]);
    progress(0.2);
    // curbs: a 15 cm step from the asphalt (on its left) up to the sidewalk
    const C = A.curbs;
    for (let k = 0; k < C.length; k += 6) {
        const ax = C[k], ay = C[k + 1], az = C[k + 2], bx = C[k + 3], by = C[k + 4], bz = C[k + 5];
        const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
        const b = at((ax + bx) / 2, (az + bz) / 2).base, u = l / 2;
        const i0 = b.v(ax, ay, az, nx, 0, nz, 0, 0, 200, 198, 192, 170, L.curb, K.tex, 0, 0), i1 = b.v(bx, by, bz, nx, 0, nz, u, 0, 200, 198, 192, 170, L.curb, K.tex, 0, 0);
        const i2 = b.v(bx, by + 0.16, bz, nx, 0, nz, u, 0.08, 214, 212, 206, 235, L.curb, K.tex, 0, 0), i3 = b.v(ax, ay + 0.16, az, nx, 0, nz, 0, 0.08, 214, 212, 206, 235, L.curb, K.tex, 0, 0);
        b.quad(i0, i1, i2, i3);
    }
    roadPaint(A, at);
    // lamps and palms
    const glow = [];
    for (const p of A.lamps) lamp(at(p[0], p[2]).base, p[0], p[1], p[2], p[3], p[4], glow);
    for (let k = 0; k < A.palms.length; k++) { const p = A.palms[k]; const ch = at(p[0], p[2]); palm(ch.base, ch.baseA, p[0], p[1], p[2], k + 1); }
    world.glow = glowMesh(glow);
    // buildings: lots by their centre
    for (const l of A.lots) { let x = 0, z = 0; const nv = l.p.length / 2; for (let i = 0; i < nv; i++) { x += l.p[i * 2]; z += l.p[i * 2 + 1]; } at(x / nv, z / nv).lots.push(l); }
    progress(0.35);
    let done = 0;
    for (const ch of chunks) {
        ch.mBase = mesh(ch.base); ch.mBaseA = mesh(ch.baseA); ch.base = ch.baseA = null;
        const b = new Builder(4096);
        for (const l of ch.lots) buildLot(b, null, l, 1);
        ch.lod1 = mesh(b);
        if (++done % 12 === 0) { progress(0.35 + 0.35 * done / chunks.length); await new Promise(r => setTimeout(r, 0)); }
    }
    farCity(A);
    progress(0.8);
    cars(A);
    world.tour = tourPath(A);
    return world;
}

// detailed buildings near the camera: built a few lots per frame (time-sliced), dropped when far. No allocation
// once the shared builders have grown (they are reused for every chunk).
const shared = new Builder(65536), sharedA = new Builder(8192);
let pend = null, pendI = 0;
export function updateDetail(cx, cz, near, far, budgetMs) {
    const t0 = performance.now(), C = world.chunks;
    for (let i = 0; i < C.length; i++) {
        const ch = C[i]; if (!ch.has0 || ch === pend) continue;
        const dx = ch.cx - cx, dz = ch.cz - cz;
        if (dx * dx + dz * dz > far * far) { freeMesh(ch.m0); freeMesh(ch.m0a); ch.m0 = ch.m0a = null; ch.has0 = false; }
    }
    while (performance.now() - t0 < budgetMs) {
        if (!pend) {
            let best = null, bd = near * near;
            for (let i = 0; i < C.length; i++) { const ch = C[i]; if (ch.has0 || !ch.lots.length) continue; const dx = ch.cx - cx, dz = ch.cz - cz, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = ch; } }
            if (!best) return;
            pend = best; pendI = 0; shared.reset(); sharedA.reset();
        }
        const lots = pend.lots;
        while (pendI < lots.length && performance.now() - t0 < budgetMs) buildLot(shared, sharedA, lots[pendI++], 0);
        if (pendI >= lots.length) { pend.m0 = mesh(shared); pend.m0a = mesh(sharedA); pend.has0 = true; pend = null; }
    }
}

function roadPaint(A, at) {
    const J = A.junctions;
    const nearJ = (x, z, m) => { for (const j of J) if ((j[0] - x) ** 2 + (j[2] - z) ** 2 < (j[3] + m) ** 2) return true; return false; };
    const W = [236, 234, 226];
    const stripe = (x0, y0, z0, x1, y1, z1, w) => {
        const l = Math.hypot(x1 - x0, z1 - z0) || 1, px = -(z1 - z0) / l * w / 2, pz = (x1 - x0) / l * w / 2;
        const b = at((x0 + x1) / 2, (z0 + z1) / 2).base;
        const i0 = b.v(x0 - px, y0 + 0.025, z0 - pz, 0, 1, 0, 0, 0, W[0], W[1], W[2], 235, 0, K.mark, 0, 0), i1 = b.v(x0 + px, y0 + 0.025, z0 + pz, 0, 1, 0, 0, 0, W[0], W[1], W[2], 235, 0, K.mark, 0, 0);
        const i2 = b.v(x1 + px, y1 + 0.025, z1 + pz, 0, 1, 0, 0, 0, W[0], W[1], W[2], 235, 0, K.mark, 0, 0), i3 = b.v(x1 - px, y1 + 0.025, z1 - pz, 0, 1, 0, 0, 0, W[0], W[1], W[2], 235, 0, K.mark, 0, 0);
        b.quad(i0, i3, i2, i1);
    };
    const inside = (x, z) => Math.abs(x) < A.half - 1 && Math.abs(z) < A.half - 1;
    for (const r of A.roads) {
        const p = r.p, n = p.length / 3;
        let acc = 0;
        for (let i = 1; i < n; i++) {
            const x0 = p[i * 3 - 3], y0 = p[i * 3 - 2], z0 = p[i * 3 - 1], x1 = p[i * 3], y1 = p[i * 3 + 1], z1 = p[i * 3 + 2];
            const l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.01) continue;
            const dx = (x1 - x0) / l, dz = (z1 - z0) / l;
            for (let s = 0; s < l; s += 1) {               // dashes: 3 m on, 5 m off (centre line of two-way streets)
                const a = acc + s, on = (a % 8) < 3;
                const xa = x0 + dx * s, za = z0 + dz * s, ya = y0 + (y1 - y0) * s / l;
                const sl = Math.min(1, l - s), xb = xa + dx * sl, zb = za + dz * sl, yb = ya + (y1 - y0) * sl / l;
                if (!inside(xa, za) || nearJ(xa, za, 2)) continue;
                if (!r.one && r.hw >= 3.5 && on) stripe(xa, ya, za, xb, yb, zb, 0.12);
                if (r.cls <= 3 && r.hw >= 4.5) for (const sg of [1, -1]) {     // edge lines on the main streets
                    const o = (r.hw - 0.45) * sg;
                    stripe(xa - dz * o, ya, za + dx * o, xb - dz * o, yb, zb + dx * o, 0.12);
                }
            }
            acc += l;
        }
        // zebra crossings at both ends of main streets, before the junction
        if (r.cls <= 3) for (const end of [0, 1]) {
            const k = end ? n - 1 : 0, k2 = end ? n - 2 : 1; if (k2 < 0 || k2 >= n) continue;
            let jr = 6; for (const j of J) if ((j[0] - p[k * 3]) ** 2 + (j[2] - p[k * 3 + 2]) ** 2 < 4) jr = j[3];
            const ex = p[k * 3], ez = p[k * 3 + 2], ey = p[k * 3 + 1];
            let dx = p[k2 * 3] - ex, dz = p[k2 * 3 + 2] - ez; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            const cx = ex + dx * (jr + 3), cz = ez + dz * (jr + 3);
            if (!inside(cx, cz) || nearJ(cx, cz, -0.5) || r.hw < 2.5) continue;
            // no crossing where another street's asphalt is (crowded junctions): it would overlap
            let clash = false;
            for (const o of A.roads) { if (o === r || clash) continue; const q = o.p; for (let m = 0; m < q.length; m += 3) { const ddx = q[m] - cx, ddz = q[m + 2] - cz; if (ddx * ddx + ddz * ddz < (o.hw + r.hw + 1.5) ** 2 && Math.abs(ddx * dx + ddz * dz) < 3) { clash = true; break; } } }
            if (clash) continue;
            for (let o = -r.hw + 0.6; o < r.hw - 0.5; o += 1.0) {
                const sx = cx - dz * o, sz = cz + dx * o;
                stripe(sx - dx * 1.5, ey, sz - dz * 1.5, sx + dx * 1.5, ey, sz + dz * 1.5, 0.5);
            }
        }
    }
}

// the pools of light under street lamps at night (additive quads on the ground)
function glowMesh(list) {
    const b = new Builder(list.length / 7 * 4 + 4);
    for (let k = 0; k < list.length; k += 7) {
        const x = list[k], y = list[k + 1], z = list[k + 2], r = list[k + 3];
        const i0 = b.v(x - r, y + 0.04, z - r, 0, 1, 0, -1, -1, list[k + 4], list[k + 5], list[k + 6], 255, 0, 0, 0, 0);
        const i1 = b.v(x + r, y + 0.04, z - r, 0, 1, 0, 1, -1, list[k + 4], list[k + 5], list[k + 6], 255, 0, 0, 0, 0);
        const i2 = b.v(x + r, y + 0.04, z + r, 0, 1, 0, 1, 1, list[k + 4], list[k + 5], list[k + 6], 255, 0, 0, 0, 0);
        const i3 = b.v(x - r, y + 0.04, z + r, 0, 1, 0, -1, 1, list[k + 4], list[k + 5], list[k + 6], 255, 0, 0, 0, 0);
        b.quad(i0, i3, i2, i1);
    }
    return mesh(b);
}

// beyond the area: the rest of the city as simple hulls (windows drawn by the shader), the hills and the sea
function farCity(A) {
    const groups = new Map();
    const R = rng(99);
    for (const f of A.far) {
        const p = f.p, key = Math.floor(p[0][0] / 250) + ',' + Math.floor(p[0][1] / 250);     // 250 m groups: skipped when out of view or range
        if (!groups.has(key)) groups.set(key, new Builder(8192));
        const b = groups.get(key), n = p.length;
        let area = 0; for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
        const ccw = area > 0, top = f.y + f.h;
        const tone = 205 + R() * 45 | 0, col = [tone, tone - 8 - R() * 20 | 0, tone - 20 - R() * 40 | 0];
        for (let i = 0; i < n; i++) {
            const a = p[i], c = p[(i + 1) % n];
            const l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 0.3) continue;
            let nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; if (!ccw) { nx = -nx; nz = -nz; }
            const i0 = b.v(a[0], f.y, a[1], nx, 0, nz, 0, 0, col[0], col[1], col[2], 220, L.plaster, K.winwall, i & 255, 1);
            const i1 = b.v(c[0], f.y, c[1], nx, 0, nz, l / 2, 0, col[0], col[1], col[2], 220, L.plaster, K.winwall, i & 255, 1);
            const i2 = b.v(c[0], top, c[1], nx, 0, nz, l / 2, f.h / 2, col[0], col[1], col[2], 245, L.plaster, K.winwall, i & 255, 1);
            const i3 = b.v(a[0], top, a[1], nx, 0, nz, 0, f.h / 2, col[0], col[1], col[2], 245, L.plaster, K.winwall, i & 255, 1);
            b.quad(i0, i1, i2, i3);
        }
        const base = b.n;
        for (let i = 0; i < n; i++) b.v(p[i][0], top, p[i][1], 0, 1, 0, 0, 0, 190, 186, 178, 230, L.roof, K.tex, 0, 0);
        for (let i = 1; i < n - 1; i++) b.tri(base, base + i + 1, base + i);
    }
    for (const b of groups.values()) world.far.push(mesh(b));
    // terrain (every other point of the 40 m grid: 80 m), skipping the area itself; below the sea it sinks so the sea plane stays clean
    const T0 = A.terrain, tb = new Builder(T0.n * T0.n), sea = A.seaY;
    const T = { n: Math.floor((T0.n - 1) / 2) + 1, step: T0.step * 2, x0: T0.x0 };
    for (let j = 0; j < T.n; j++) for (let i = 0; i < T.n; i++) {
        const x = T.x0 + i * T.step, z = T.x0 + j * T.step;
        let h = T0.h[(j * 2) * T0.n + i * 2]; if (h < sea + 0.6) h = sea - 4;
        const green = Math.max(0, Math.min(1, (h - sea) / 60));
        tb.v(x, h - (Math.abs(x) < A.half - 30 && Math.abs(z) < A.half - 30 ? 6 : 0), z, 0, 1, 0, x / 400, z / 400, 150 + 40 * (1 - green) | 0, 150 + 10 * green | 0, 120 | 0, 230, 0, K.far, 0, 0);
    }
    for (let j = 0; j < T.n - 1; j++) for (let i = 0; i < T.n - 1; i++) { const a = j * T.n + i; tb.quad(a, a + T.n, a + T.n + 1, a + 1); }
    world.far.push(mesh(tb));
    const sb = new Builder(8), S = 6000;
    const s0 = sb.v(-S, sea, -S, 0, 1, 0, -S / 50, -S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0), s1 = sb.v(S, sea, -S, 0, 1, 0, S / 50, -S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0);
    const s2 = sb.v(S, sea, S, 0, 1, 0, S / 50, S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0), s3 = sb.v(-S, sea, S, 0, 1, 0, -S / 50, S / 50, 255, 255, 255, 255, 0, K.sea, 0, 0);
    sb.quad(s0, s3, s2, s1);
    world.far.push(mesh(sb));
}

// cars: parked along the curbs, and a few driving on the main streets
function cars(A) {
    const R = rng(4242);
    const styles = ['hatch', 'sedan', 'van'];
    const C = { styles, meshes: {}, parked: [], moving: [] };
    for (const s of styles) C.meshes[s] = [buildCar(s, 0), buildCar(s, 1), buildCar(s, 2)];
    for (const p of A.parked) {
        const st = R() < 0.48 ? 'hatch' : R() < 0.85 ? 'sedan' : 'van';
        const taxi = st === 'hatch' && R() < 0.22, c = taxi ? TAXI : PAINTS[Math.floor(R() * PAINTS.length)];
        C.parked.push({ style: st, si: styles.indexOf(st), x: p[0], y: p[1], z: p[2], h: p[3], c, lights: 0 });
    }
    const main = A.roads.filter(r => r.cls <= 3 && r.p.length >= 6);
    for (let k = 0; k < 26 && main.length; k++) {
        const st = R() < 0.55 ? 'hatch' : R() < 0.9 ? 'sedan' : 'van';
        const taxi = st === 'hatch' && R() < 0.45;
        C.moving.push({ style: st, si: styles.indexOf(st), road: Math.floor(R() * main.length), s: R() * 100, dir: R() < 0.5 ? 1 : -1, v: 7 + R() * 5,
            c: taxi ? TAXI : PAINTS[Math.floor(R() * PAINTS.length)], x: 0, y: 0, z: 0, h: 0, lights: 1 });
    }
    C.main = main;
    // road lengths
    for (const r of main) { let l = 0; for (let i = 3; i < r.p.length; i += 3) l += Math.hypot(r.p[i] - r.p[i - 3], r.p[i + 2] - r.p[i - 1]); r.len = l; }
    world.cars = C;
}
// moving cars along their street, on the right; at the end, another main street
export function updateCars(dt) {
    const C = world.cars; if (!C) return;
    for (let k = 0; k < C.moving.length; k++) {
        const m = C.moving[k];
        let r = C.main[m.road];
        m.s += m.v * dt;
        if (m.s > r.len) { m.road = (m.road * 7 + 3) % C.main.length; r = C.main[m.road]; m.s = 0; m.dir = (m.road & 1) ? 1 : -1; if (r.one) m.dir = 1; }
        const p = r.p, n = p.length / 3;
        let s = m.dir > 0 ? m.s : r.len - m.s, acc = 0;
        for (let i = 1; i < n; i++) {
            const x0 = p[i * 3 - 3], z0 = p[i * 3 - 1], x1 = p[i * 3], z1 = p[i * 3 + 2];
            const l = Math.hypot(x1 - x0, z1 - z0);
            if (acc + l >= s || i === n - 1) {
                const t = l > 0 ? Math.min(1, (s - acc) / l) : 0, dx = (x1 - x0) / (l || 1) * m.dir, dz = (z1 - z0) / (l || 1) * m.dir;
                const lane = r.one ? 0 : r.hw * 0.48;
                m.x = x0 + (x1 - x0) * t - dz * lane; m.z = z0 + (z1 - z0) * t + dx * lane;
                m.y = p[i * 3 - 2] + (p[i * 3 + 1] - p[i * 3 - 2]) * t;
                m.h = Math.atan2(dx, dz);
                break;
            }
            acc += l;
        }
    }
}

// the tour: along Boulevard Pasteur from Place de France and back: its street pieces chained end to end
function tourPath(A) {
    const segs = A.roads.filter(r => /pasteur/i.test(r.name)).map(r => { const q = []; for (let i = 0; i < r.p.length; i += 3) q.push([r.p[i], r.p[i + 1], r.p[i + 2]]); return q; });
    if (!segs.length) return null;
    segs.sort((a, b) => b.length - a.length);
    let path = segs.shift();
    const close = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 2;
    for (let grow = true; grow;) {
        grow = false;
        for (let k = 0; k < segs.length; k++) {
            const s = segs[k], h = path[0], e = path[path.length - 1];
            if (close(e, s[0])) path = path.concat(s.slice(1));
            else if (close(e, s[s.length - 1])) path = path.concat(s.slice(0, -1).reverse());
            else if (close(h, s[s.length - 1])) path = s.slice(0, -1).concat(path);
            else if (close(h, s[0])) path = s.slice(1).reverse().concat(path);
            else continue;
            segs.splice(k, 1); grow = true; break;
        }
    }
    if (path[0][0] > path[path.length - 1][0]) path.reverse();          // Place de France (west) first
    // smooth the corners a little
    const sm = path.map((p, i) => { if (i === 0 || i === path.length - 1) return p; const a = path[i - 1], c = path[i + 1]; return [(a[0] + p[0] * 2 + c[0]) / 4, (a[1] + p[1] * 2 + c[1]) / 4, (a[2] + p[2] * 2 + c[2]) / 4]; });
    let len = 0; const cum = [0];
    for (let i = 1; i < sm.length; i++) { len += Math.hypot(sm[i][0] - sm[i - 1][0], sm[i][2] - sm[i - 1][2]); cum.push(len); }
    return { path: sm, cum, len };
}
export function tourAt(T, s, out) {          // position on the tour at distance s (ping-pong), smoothed
    const L = T.len, m = s % (2 * L), d = m < L ? m : 2 * L - m;
    let i = 1; while (i < T.cum.length - 1 && T.cum[i] < d) i++;
    const a = T.path[i - 1], b = T.path[i], t = (d - T.cum[i - 1]) / ((T.cum[i] - T.cum[i - 1]) || 1);
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t;
    out[3] = m < L ? 1 : -1;
}
