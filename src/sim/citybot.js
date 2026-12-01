// The city bot (docs/TODO.md 1; dev only: ?dev, run by tools/citybot.mjs). It looks over the whole city with the game's own
// code (the same heights, streets and props the game draws and drives on) and lists what is wrong, each finding with its
// type, how bad, where (x, z), the street's name and the dev address to stand there:
//  - things on the asphalt: street lamps, palms, trees (with a margin), or inside a building's lot, or floating / sunk
//  - the surface along every street, both lanes every 0.5 m: a step over 6 cm, a bump (the second difference over 8 cm in
//    1 m), a cross-slope over 8 %
//  - the zebra crossings: their bars must reach both kerbs (the asphalt across at that point) and lie on the asphalt
//  - the street network: streets cut off from the rest, one-way streets that lead nowhere
// Props come from each tile as the streaming reads it (world.onTileData): the bot moves the camera over every tile.
import { world, heightAt, groundAt, terrainAt, onStreet, streetAt, crossingPlace, roadsNear } from '../world/world.js';

export const bot = { on: false, found: [], count: {}, tiles: 0, roads: 0, props: 0, crossings: 0, done: false };
const CAP = 1500;                                             // findings kept per type (all are counted)
export function add(type, sev, x, z, info) {
    bot.count[type] = (bot.count[type] || 0) + 1;
    if (bot.count[type] > CAP) return;
    const s = streetAt(x, z, 40);
    bot.found.push({ type, sev, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, info, street: s ? s.name || '' : '' });
}
function inPoly(x, z, p) {                                    // p: [x, z, x, z, ...]
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
}
// ---------------------------------------------------------------- props, per tile (from src/world/world.js startTile)
// the tile's drawn ground (its triangles by kind: 0 asphalt ... 7 quays) in 8 m cells: the height drawn under a point
let GJ = null; const GC = 8, GCELL = new Map(), GY = new Float64Array(1);
function groundGrid(job) {
    GJ = job; GCELL.clear();
    job.ground.forEach((g, m) => { const P = g.pos, I = g.idx;
        for (let i = 0; i < I.length; i += 3) {
            const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
            const x0 = Math.floor(Math.min(P[a], P[b], P[c]) / GC), x1 = Math.floor(Math.max(P[a], P[b], P[c]) / GC), z0 = Math.floor(Math.min(P[a + 2], P[b + 2], P[c + 2]) / GC), z1 = Math.floor(Math.max(P[a + 2], P[b + 2], P[c + 2]) / GC);
            for (let u = x0; u <= x1; u++) for (let v = z0; v <= z1; v++) { const k = u * 65536 + v; let L = GCELL.get(k); if (!L) GCELL.set(k, L = []); L.push(m, i); }
        } });
}
// the drawn ground's height at (x, z) closest to y (layers can lie over each other); false where nothing is drawn
function drawnY(x, z, y) {
    const L = GCELL.get(Math.floor(x / GC) * 65536 + Math.floor(z / GC)); if (!L) return false;
    let best = 1e9, found = false;
    for (let q = 0; q < L.length; q += 2) {
        const g = GJ.ground[L[q]], P = g.pos, I = g.idx, i = L[q + 1], a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        const d = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(d) < 1e-9) continue;
        const u = ((P[b + 2] - P[c + 2]) * (x - P[c]) + (P[c] - P[b]) * (z - P[c + 2])) / d, v = ((P[c + 2] - P[a + 2]) * (x - P[c]) + (P[a] - P[c]) * (z - P[c + 2])) / d, w = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        const gy = P[a + 1] * u + P[b + 1] * v + P[c + 1] * w; if (Math.abs(gy - y) < Math.abs(best - y)) { best = gy; found = true; }
    }
    GY[0] = best; return found;
}
const SEEN = new Set();
export function tileData(job) {
    if (!bot.on || SEEN.has(job.t.ti * 1000 + job.t.tj)) return;   // (a tile read again after it was unloaded: once is enough)
    SEEN.add(job.t.ti * 1000 + job.t.tj);
    bot.tiles++;
    groundGrid(job);
    const lots = []; for (const c of job.ch) for (const L of c.lots) lots.push(L);
    for (const c of job.ch) {
        for (const p of c.lamps) prop('lamp', p[0], p[1], p[2], 0.3, lots);
        for (const p of c.palms) prop('palm', p[0], p[1], p[2], 0.5, lots);
        for (const p of c.trees) prop('tree', p[0], p[1], p[2], 0.6, lots);
    }
    roadsIn(job); crossingsIn(job);
    // the asphalt drawn vs the surface the car drives on (src/sim/drive.js: heightAt): at each asphalt triangle's middle
    const A = job.ground.find(g => g.kind === 0);
    if (A) { const P = A.pos, I = A.idx; for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3;
        bot.asphalt = (bot.asphalt || 0) + 1;
        const d = groundAt(x, z) - y;                          // (what the car's wheels query: src/sim/drive.js)
        if (Math.abs(d) > 0.08 && pathFar(x, z)) add('drawnDriven', Math.abs(d) > 0.3 ? 3 : 2, x, z, 'the car drives ' + Math.round(Math.abs(d) * 100) + ' cm ' + (d > 0 ? 'over' : 'under') + ' the asphalt drawn');
    } }
}
function prop(kind, x, y, z, margin, lots) {
    bot.props++;
    if (onStreet(x, z, margin)) { add('onAsphalt', 3, x, z, kind + (onStreet(x, z, 0) ? ' on the asphalt' : ' within ' + margin + ' m of it')); return; }
    for (let i = 0; i < lots.length; i++) if (inPoly(x, z, lots[i].p)) { add('inBuilding', 2, x, z, kind + ' inside a building’s lot'); return; }
    // props stand on the ground drawn under them (a pavement, a lawn); where no tile ground is drawn, the terrain's
    const m = drawnY(x, z, y) ? y - GY[0] : y - terrainAt(x, z);
    if (m > -0.3 && m < 0.35) return;
    if (m > 0) add('floating', 2, x, z, kind + ' ' + m.toFixed(2) + ' m over the ground');
    else add('sunk', 2, x, z, kind + ' ' + (-m).toFixed(2) + ' m under the ground');
}
// ---------------------------------------------------------------- the surface along every street, as the car feels it
// (src/world/world.js groundAt: the drawn ground), sampled while each tile is loaded: the points inside it
const RN = [];
function roadsIn(job) {
    const T = world.T, x0 = job.cx - T / 2, z0 = job.cz - T / 2, x1 = x0 + T, z1 = z0 + T, R = world.area.roads, m = 2.5;   // (m: off the tile's edge, where the next tile may not be read yet)
    for (const rd of R) {
        if (rd.steps || rd.hw < 1.5 || rd.x1 < x0 || rd.x0 > x1 || rd.z1 < z0 || rd.z0 > z1) continue;
        const p = rd.p, n = p.length / 3;
        for (const side of rd.one || rd.hw < 3 ? [0] : [-1, 1]) {
            for (let i = 1; i < n; i++) {
                const ax = p[i * 3 - 3], az = p[i * 3 - 1], bx = p[i * 3], bz = p[i * 3 + 2], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
                const dx = (bx - ax) / L, dz = (bz - az) / L, o = side * rd.hw * 0.5, H = (t) => groundAt(ax + dx * t - dz * o, az + dz * t + dx * o);
                for (let s = 0; s < L; s += 0.5) {
                    const x = ax + dx * s - dz * o, z = az + dz * s + dx * o; if (x < x0 + m || x >= x1 - m || z < z0 + m || z >= z1 - m) continue;
                    bot.samples = (bot.samples || 0) + 1;
                    // a step: the rise over 0.5 m against the street's own slope here (Tangier's hills are steep, not steps);
                    // a bump: the bend over 1 m
                    const y0 = H(s), y1 = H(s + 0.5), grad = (H(s + 2) - H(s - 1.5)) / 3.5, st = Math.abs(y1 - y0 - grad * 0.5), bp = Math.abs(H(s + 1) - 2 * y0 + H(s - 1));
                    if (st > 0.06) { if (pathFar(x, z)) add('step', st > 0.15 ? 3 : 2, x, z, Math.round(st * 100) + ' cm step'); }
                    else if (bp > 0.08 && pathFar(x, z)) add('bump', bp > 0.2 ? 3 : 1, x, z, Math.round(bp * 100) + ' cm bump in 1 m');
                }
                const mx = (ax + bx) / 2, mz = (az + bz) / 2, e = Math.max(0.5, rd.hw - 0.6);
                if (side >= 0 && L > 3 && mx >= x0 && mx < x1 && mz >= z0 && mz < z1) {
                    const ya = groundAt(mx - dz * e, mz + dx * e), yb = groundAt(mx + dz * e, mz - dx * e), cs = Math.abs(ya - yb) / (2 * e);
                    if (cs > 0.08) add('crossSlope', cs > 0.15 ? 3 : 1, mx, mz, Math.round(cs * 100) + ' % across the street');
                }
            }
        }
    }
}
export function scanRoads() { bot.roads = world.area.roads.length; }   // (now per tile, above)
const LAST = new Float32Array(2); LAST[0] = LAST[1] = 1e9;
function pathFar(x, z) { if ((x - LAST[0]) ** 2 + (z - LAST[1]) ** 2 < 25) return false; LAST[0] = x; LAST[1] = z; return true; }   // (one finding per 5 m)
// ---------------------------------------------------------------- zebra crossings (placed as src/world/world.js roadPaint does)
// per tile (the drawn ground loaded): main streets' ends whose crossing lies in it; a crossing with no place is counted; each
// half-bar is laid end to end on the asphalt drawn: the drawn ground must not bend away under its middle
const CXP = new Float32Array(6), NEAR = [];
function crossingsIn(job) {
    const T = world.T, x0 = job.cx - T / 2, z0 = job.cz - T / 2, x1 = x0 + T, z1 = z0 + T, m = 3;
    for (const r of world.area.roads) {
        if (!(r.cls <= 3 && r.hw >= 2.5) || r.x1 < x0 || r.x0 > x1 || r.z1 < z0 || r.z0 > z1) continue;
        const p = r.p, n = p.length / 3;
        for (let end = 0; end < 2; end++) {
            const k = end ? n - 1 : 0, ex = p[k * 3], ez = p[k * 3 + 2]; if (ex < x0 || ex >= x1 || ez < z0 || ez >= z1) continue;
            bot.crossings++;
            if (!crossingPlace(r, end, roadsNear(ex, ez, NEAR), CXP)) { bot.noPlace = (bot.noPlace || 0) + 1; continue; }
            const cx = CXP[0], cz = CXP[1], dx = CXP[2], dz = CXP[3], a = CXP[4], b = CXP[5];
            if (cx < x0 + m || cx >= x1 - m || cz < z0 + m || cz >= z1 - m) continue;
            if (a >= 24 || b >= 24) add('crossingOver', 2, cx, cz, 'no kerb within 24 m across');
            let worst = 0;
            for (let o = -b + 0.45; o < a - 0.4; o += 1) for (const h of [-0.75, 0.75]) {
                const sx = cx - dz * o + dx * h, sz = cz + dx * o + dz * h;
                worst = Math.max(worst, Math.abs(groundAt(sx, sz) - (groundAt(sx - dx * 0.75, sz - dz * 0.75) + groundAt(sx + dx * 0.75, sz + dz * 0.75)) / 2));
            }
            if (worst > 0.05) add('crossingHeight', 2, cx, cz, 'the asphalt bends ' + Math.round(worst * 100) + ' cm under a bar');
        }
    }
}
export function scanCrossings() {}                             // (now per tile, above)
// ---------------------------------------------------------------- the network (the drivable streets: world.cars.drive)
export function scanNetwork() {
    const D = world.cars.drive, key = (x, z) => Math.round(x * 2) + ':' + Math.round(z * 2), nodes = new Map(), par = D.map((_, i) => i);
    const find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    D.forEach((r, i) => { const p = r.p, n = p.length / 3; for (const k of [0, n - 1]) { const q = key(p[k * 3], p[k * 3 + 2]); let L = nodes.get(q); if (!L) nodes.set(q, L = []); L.push([i, k === 0 ? 0 : 1]); } });
    for (const L of nodes.values()) for (let k = 1; k < L.length; k++) { const a = find(L[0][0]), b = find(L[k][0]); if (a !== b) par[a] = b; }
    const size = new Map(); D.forEach((_, i) => { const c = find(i); size.set(c, (size.get(c) || 0) + 1); });
    let big = 0, bigC = -1; for (const [c, s] of size) if (s > big) { big = s; bigC = c; }
    bot.components = size.size;
    D.forEach((r, i) => {
        const c = find(i); if (c === bigC) return;
        const p = r.p, m = (p.length / 3 >> 1) * 3, n = p.length / 3;
        let gap = 1e9, gi = -1;                                    // the nearest point of the main network to either end: how far, which street
        for (const k of [0, n - 1]) for (let j = 0; j < D.length; j++) { if (find(j) !== bigC) continue; const q = D[j].p; for (let u = 0; u < q.length; u += 3) { const d = Math.hypot(q[u] - p[k * 3], q[u + 2] - p[k * 3 + 2]); if (d < gap) { gap = d; gi = j; } } }
        add('cutOff', size.get(c) > 3 ? 3 : 2, p[m], p[m + 2], 'a street cut off from the network (' + size.get(c) + ' streets in its group; ' + gap.toFixed(1) + ' m from the main network' + (gi >= 0 ? ', street ' + D[gi].id : '') + '; one-way ' + (r.one ? 'yes' : 'no') + ')');
    });
    // a one-way street whose far end meets no street it may drive on
    for (const [q, L] of nodes) {
        if (L.length !== 1) continue;
        const [i, e] = L[0], r = D[i]; if (!r.one) continue;
        if (e === 1) { const p = r.p, n = p.length / 3; add('deadEnd', 2, p[n * 3 - 3], p[n * 3 - 1], 'a one-way street that ends nowhere'); }
    }
}
